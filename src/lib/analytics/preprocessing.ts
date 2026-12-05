import { rebuildDatasetState } from './dataLoader';
import { CleaningOptions, CleaningSummary, DataRow, DatasetState } from './types';

export function previewAndCleanDataset(
  original: DatasetState,
  options: CleaningOptions
): { cleanedDataset: DatasetState; summary: CleaningSummary } {
  const selectedSet = new Set([...options.selectedNumericCols, ...options.selectedCategoricalCols]);
  // Preserve datetime columns automatically if not excluded
  for (const p of original.profiles) {
    if (p.kind === 'datetime') selectedSet.add(p.name);
  }
  const activeColumns = original.columns.filter((c) => selectedSet.size === 0 || selectedSet.has(c));

  // Deep clone rows limited to active columns
  let workingRows: DataRow[] = original.rows.map((row) => {
    const copy: DataRow = {};
    for (const col of activeColumns) {
      copy[col] = row[col];
    }
    return copy;
  });

  const operationsApplied: string[] = [];
  let duplicatesRemoved = 0;
  let cancelledOrReturnsRemoved = 0;
  let invalidPriceRemoved = 0;
  let rowsDroppedForMissing = 0;
  let missingCellsHandled = 0;
  let outliersAffected = 0;

  // 1. Exclude cancelled invoices & negative return quantities (if transaction dataset)
  if (options.excludeCancelledAndReturns && original.isTransactionDataset) {
    const lowerMap = new Map(activeColumns.map((c) => [c.toLowerCase(), c]));
    const invCol = lowerMap.get('invoiceno');
    const qtyCol = lowerMap.get('quantity');
    const before = workingRows.length;
    workingRows = workingRows.filter((row) => {
      if (invCol && String(row[invCol] ?? '').toUpperCase().startsWith('C')) return false;
      if (qtyCol && typeof row[qtyCol] === 'number' && (row[qtyCol] as number) <= 0) return false;
      return true;
    });
    cancelledOrReturnsRemoved = before - workingRows.length;
    if (cancelledOrReturnsRemoved > 0) {
      operationsApplied.push(
        `Removed ${cancelledOrReturnsRemoved.toLocaleString()} cancelled invoices ('C' prefix) and negative return quantities.`
      );
    }
  }

  // 2. Exclude zero or negative unit prices
  if (options.excludeZeroOrNegativePrice) {
    const lowerMap = new Map(activeColumns.map((c) => [c.toLowerCase(), c]));
    const priceCol = lowerMap.get('unitprice') ?? lowerMap.get('unit_price') ?? lowerMap.get('price');
    if (priceCol) {
      const before = workingRows.length;
      workingRows = workingRows.filter((row) => {
        const val = row[priceCol];
        return typeof val === 'number' ? val > 0 : true;
      });
      invalidPriceRemoved = before - workingRows.length;
      if (invalidPriceRemoved > 0) {
        operationsApplied.push(
          `Excluded ${invalidPriceRemoved.toLocaleString()} rows with zero or negative UnitPrice.`
        );
      }
    }
  }

  // 3. Remove duplicate rows
  if (options.removeDuplicates) {
    const seen = new Set<string>();
    const deduped: DataRow[] = [];
    for (const row of workingRows) {
      const key = activeColumns.map((c) => String(row[c] ?? '')).join('\u0001');
      if (seen.has(key)) {
        duplicatesRemoved++;
      } else {
        seen.add(key);
        deduped.push(row);
      }
    }
    workingRows = deduped;
    if (duplicatesRemoved > 0) {
      operationsApplied.push(`Removed ${duplicatesRemoved.toLocaleString()} exact duplicate rows.`);
    }
  }

  // 4. Handle missing values
  if (options.missingStrategy === 'drop_rows') {
    const before = workingRows.length;
    workingRows = workingRows.filter((row) =>
      activeColumns.every((col) => row[col] !== null && row[col] !== '')
    );
    rowsDroppedForMissing = before - workingRows.length;
    if (rowsDroppedForMissing > 0) {
      operationsApplied.push(
        `Dropped ${rowsDroppedForMissing.toLocaleString()} rows containing missing values.`
      );
    }
  } else if (options.missingStrategy !== 'keep') {
    const numericFillValues: Record<string, number> = {};
    const categoricalFillValues: Record<string, string> = {};

    for (const p of original.profiles) {
      if (!activeColumns.includes(p.name)) continue;
      if (p.kind === 'numeric') {
        numericFillValues[p.name] =
          options.missingStrategy === 'fill_mean'
            ? Math.round((p.mean ?? 0) * 100) / 100
            : Math.round((p.median ?? 0) * 100) / 100;
      } else {
        categoricalFillValues[p.name] =
          options.missingStrategy === 'fill_mode_unknown' && p.topValues && p.topValues[0]
            ? p.topValues[0].value
            : 'Unknown';
      }
    }

    for (const row of workingRows) {
      for (const col of activeColumns) {
        if (row[col] === null || row[col] === '') {
          if (col in numericFillValues) {
            row[col] = numericFillValues[col];
            missingCellsHandled++;
          } else {
            row[col] = categoricalFillValues[col] ?? 'Unknown';
            missingCellsHandled++;
          }
        }
      }
    }

    if (missingCellsHandled > 0) {
      const label =
        options.missingStrategy === 'fill_mean'
          ? 'column mean (numeric) and mode (categorical)'
          : options.missingStrategy === 'fill_median'
            ? 'column median (numeric) and mode (categorical)'
            : 'column mode / Unknown';
      operationsApplied.push(
        `Imputed ${missingCellsHandled.toLocaleString()} missing cells using ${label}.`
      );
    }
  }

  // 5. Outlier handling via IQR fences
  if (options.outlierStrategy !== 'keep') {
    const numericCols = original.profiles.filter(
      (p) => p.kind === 'numeric' && activeColumns.includes(p.name) && (p.iqr ?? 0) > 0
    );

    if (options.outlierStrategy === 'cap_iqr') {
      for (const p of numericCols) {
        const lo = p.lowerFence ?? -Infinity;
        const hi = p.upperFence ?? Infinity;
        for (const row of workingRows) {
          const val = row[p.name];
          if (typeof val === 'number') {
            if (val < lo) {
              row[p.name] = Math.round(lo * 100) / 100;
              outliersAffected++;
            } else if (val > hi) {
              row[p.name] = Math.round(hi * 100) / 100;
              outliersAffected++;
            }
          }
        }
      }
      if (outliersAffected > 0) {
        operationsApplied.push(
          `Winsorized (capped) ${outliersAffected.toLocaleString()} IQR outlier values to [Q1 - 1.5×IQR, Q3 + 1.5×IQR].`
        );
      }
    } else if (options.outlierStrategy === 'remove_iqr') {
      const before = workingRows.length;
      workingRows = workingRows.filter((row) =>
        numericCols.every((p) => {
          const val = row[p.name];
          if (typeof val !== 'number') return true;
          return val >= (p.lowerFence ?? -Infinity) && val <= (p.upperFence ?? Infinity);
        })
      );
      outliersAffected = before - workingRows.length;
      if (outliersAffected > 0) {
        operationsApplied.push(
          `Removed ${outliersAffected.toLocaleString()} rows exceeding IQR outlier fences.`
        );
      }
    }
  }

  // Recalculate derived Revenue if Quantity and UnitPrice exist and Revenue exists
  const lowerMap = new Map(activeColumns.map((c) => [c.toLowerCase(), c]));
  const qtyCol = lowerMap.get('quantity');
  const priceCol = lowerMap.get('unitprice') ?? lowerMap.get('unit_price') ?? lowerMap.get('price');
  const revCol = lowerMap.get('revenue');
  if (qtyCol && priceCol && revCol) {
    for (const row of workingRows) {
      const q = row[qtyCol];
      const p = row[priceCol];
      if (typeof q === 'number' && typeof p === 'number') {
        row[revCol] = Math.round(q * p * 100) / 100;
      }
    }
  }

  const cleanedDataset = rebuildDatasetState(original, activeColumns, workingRows);

  const summary: CleaningSummary = {
    originalRows: original.rows.length,
    cleanedRows: workingRows.length,
    duplicatesRemoved,
    missingCellsHandled,
    rowsDroppedForMissing,
    outliersAffected,
    cancelledOrReturnsRemoved,
    invalidPriceRemoved,
    operationsApplied,
  };

  return { cleanedDataset, summary };
}
