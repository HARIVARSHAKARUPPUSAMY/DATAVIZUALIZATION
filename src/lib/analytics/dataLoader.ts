import Papa from 'papaparse';
import { ColumnKind, ColumnProfile, DataRow, DatasetState } from './types';
import { buildColumnProfiles, computeQualityScore } from './statistics';

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export function parseAndProfileCSV(
  csvText: string,
  options: {
    id: string;
    name: string;
    source: 'demo-retail' | 'demo-tips' | 'upload';
    sizeBytes?: number;
  }
): DatasetState {
  if (!csvText || !csvText.trim()) {
    throw new Error('The uploaded CSV file is empty.');
  }

  const sizeBytes = options.sizeBytes ?? new Blob([csvText]).size;
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error('File exceeds the 25 MB maximum upload size limit.');
  }

  const parsed = Papa.parse<Record<string, string>>(csvText.trim(), {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });

  if (parsed.errors && parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new Error(`CSV parsing failed: ${parsed.errors[0].message}`);
  }

  const rawHeaders = (parsed.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
  if (rawHeaders.length === 0) {
    throw new Error('No valid column headers were found in the CSV file.');
  }
  if (parsed.data.length === 0) {
    throw new Error('The CSV file contains headers but zero data rows.');
  }

  // Normalize rows and infer numeric conversion carefully
  let rows: DataRow[] = parsed.data.map((raw) => {
    const cleanRow: DataRow = {};
    for (const col of rawHeaders) {
      const val = raw[col];
      if (val === undefined || val === null) {
        cleanRow[col] = null;
      } else {
        const trimmed = String(val).trim();
        cleanRow[col] = trimmed === '' || trimmed.toLowerCase() === 'nan' || trimmed.toLowerCase() === 'null'
          ? null
          : trimmed;
      }
    }
    return cleanRow;
  });

  // Detect column kinds
  const columnKinds = detectColumnKinds(rawHeaders, rows);

  // Convert numeric columns to numbers where valid
  let columns = [...rawHeaders];
  for (const col of columns) {
    if (columnKinds[col] === 'numeric') {
      for (const row of rows) {
        const v = row[col];
        if (v !== null && v !== '') {
          const num = Number(String(v).replace(/,/g, ''));
          row[col] = Number.isFinite(num) ? num : String(v);
        }
      }
    }
  }

  // Auto-derive Revenue = Quantity * UnitPrice if transaction columns exist and Revenue doesn't
  let hasDerivedRevenue = false;
  const lowerMap = new Map(columns.map((c) => [c.toLowerCase(), c]));
  const qtyCol = lowerMap.get('quantity');
  const priceCol = lowerMap.get('unitprice') ?? lowerMap.get('unit_price') ?? lowerMap.get('price');
  if (qtyCol && priceCol && !lowerMap.has('revenue')) {
    columns = [...columns, 'Revenue'];
    columnKinds['Revenue'] = 'numeric';
    rows = rows.map((row) => {
      const q = typeof row[qtyCol] === 'number' ? (row[qtyCol] as number) : Number(row[qtyCol]);
      const p = typeof row[priceCol] === 'number' ? (row[priceCol] as number) : Number(row[priceCol]);
      const rev = Number.isFinite(q) && Number.isFinite(p) ? Math.round(q * p * 100) / 100 : null;
      return { ...row, Revenue: rev };
    });
    hasDerivedRevenue = true;
  }

  const isTransactionDataset = Boolean(
    qtyCol && priceCol && (lowerMap.has('invoiceno') || lowerMap.has('invoicedate'))
  );

  const profiles: ColumnProfile[] = buildColumnProfiles(columns, rows, columnKinds);
  const duplicateRowCount = countDuplicateRows(columns, rows);
  const totalMissingCells = profiles.reduce((acc, p) => acc + p.missingCount, 0);
  const quality = computeQualityScore(rows.length, columns.length, profiles, duplicateRowCount);

  return {
    id: options.id,
    name: options.name,
    source: options.source,
    sizeBytes,
    columns,
    rows,
    profiles,
    duplicateRowCount,
    totalMissingCells,
    quality,
    hasDerivedRevenue,
    isTransactionDataset,
    loadedAt: new Date().toISOString(),
  };
}

export function detectColumnKinds(columns: string[], rows: DataRow[]): Record<string, ColumnKind> {
  const kinds: Record<string, ColumnKind> = {};
  const sampleSize = Math.min(rows.length, 300);

  for (const col of columns) {
    const lower = col.toLowerCase();
    // Explicit ID columns that look numeric (like CustomerID, InvoiceNo, StockCode, Zip)
    const isLikelyId =
      lower.includes('id') ||
      lower.includes('code') ||
      lower.includes('invoiceno') ||
      lower.includes('zip') ||
      lower.includes('phone');

    let nonNull = 0;
    let numericHits = 0;
    let dateHits = 0;

    for (let i = 0; i < sampleSize; i++) {
      const v = rows[i][col];
      if (v === null || v === '') continue;
      nonNull++;
      const str = String(v).trim();
      const cleanedNum = Number(str.replace(/,/g, ''));
      if (str !== '' && Number.isFinite(cleanedNum)) {
        numericHits++;
      } else if (
        (lower.includes('date') || lower.includes('time') || /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(str)) &&
        !Number.isNaN(Date.parse(str))
      ) {
        dateHits++;
      }
    }

    if (nonNull === 0) {
      kinds[col] = 'categorical';
    } else if (dateHits / nonNull >= 0.75 || (lower.includes('date') && dateHits > 0)) {
      kinds[col] = 'datetime';
    } else if (numericHits / nonNull >= 0.8 && !isLikelyId) {
      kinds[col] = 'numeric';
    } else {
      kinds[col] = 'categorical';
    }
  }

  return kinds;
}

export function countDuplicateRows(columns: string[], rows: DataRow[]): number {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of rows) {
    const key = columns.map((c) => String(row[c] ?? '')).join('\u0001');
    if (seen.has(key)) {
      duplicates++;
    } else {
      seen.add(key);
    }
  }
  return duplicates;
}

export function rebuildDatasetState(
  prev: DatasetState,
  newColumns: string[],
  newRows: DataRow[],
  newName?: string
): DatasetState {
  const kinds = detectColumnKinds(newColumns, newRows);
  for (const col of newColumns) {
    if (kinds[col] === 'numeric') {
      for (const row of newRows) {
        const v = row[col];
        if (v !== null && v !== '' && typeof v !== 'number') {
          const num = Number(String(v).replace(/,/g, ''));
          if (Number.isFinite(num)) row[col] = num;
        }
      }
    }
  }
  const profiles = buildColumnProfiles(newColumns, newRows, kinds);
  const duplicateRowCount = countDuplicateRows(newColumns, newRows);
  const totalMissingCells = profiles.reduce((acc, p) => acc + p.missingCount, 0);
  const quality = computeQualityScore(newRows.length, newColumns.length, profiles, duplicateRowCount);
  const csvSize = new Blob([serializeToCSV(newColumns, newRows.slice(0, 100))]).size *
    Math.max(1, newRows.length / Math.max(1, Math.min(100, newRows.length)));

  return {
    ...prev,
    name: newName ?? prev.name,
    sizeBytes: Math.round(csvSize),
    columns: newColumns,
    rows: newRows,
    profiles,
    duplicateRowCount,
    totalMissingCells,
    quality,
    loadedAt: new Date().toISOString(),
  };
}

export function serializeToCSV(columns: string[], rows: DataRow[]): string {
  const plainRows = rows.map((r) => {
    const out: Record<string, string | number> = {};
    for (const col of columns) {
      out[col] = r[col] === null || r[col] === undefined ? '' : (r[col] as string | number);
    }
    return out;
  });
  return Papa.unparse(plainRows, { columns });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
