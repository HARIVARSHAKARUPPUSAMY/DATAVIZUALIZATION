import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Download, Eye, RotateCcw, ShieldCheck } from 'lucide-react';
import { serializeToCSV } from '../lib/analytics/dataLoader';
import { previewAndCleanDataset } from '../lib/analytics/preprocessing';
import {
  CleaningOptions,
  CleaningSummary,
  DatasetState,
  MissingValueStrategy,
  OutlierStrategy,
} from '../lib/analytics/types';
import { downloadCsvFile } from '../lib/charts/exportUtils';

interface CleaningPageProps {
  rawDataset: DatasetState | null;
  activeDataset: DatasetState | null;
  lastSummary: CleaningSummary | null;
  onApplyCleaned: (cleaned: DatasetState, summary: CleaningSummary) => void;
  onResetToOriginal: () => void;
}

export const CleaningPage: React.FC<CleaningPageProps> = ({
  rawDataset,
  activeDataset,
  lastSummary,
  onApplyCleaned,
  onResetToOriginal,
}) => {
  const numericCols = useMemo(
    () => (rawDataset?.profiles.filter((p) => p.kind === 'numeric').map((p) => p.name) ?? []),
    [rawDataset]
  );
  const categoricalCols = useMemo(
    () => (rawDataset?.profiles.filter((p) => p.kind === 'categorical').map((p) => p.name) ?? []),
    [rawDataset]
  );

  const [options, setOptions] = useState<CleaningOptions>({
    removeDuplicates: true,
    missingStrategy: 'fill_median',
    outlierStrategy: 'keep',
    excludeCancelledAndReturns: true,
    excludeZeroOrNegativePrice: true,
    selectedNumericCols: numericCols,
    selectedCategoricalCols: categoricalCols,
  });

  const [previewResult, setPreviewResult] = useState<{
    cleanedDataset: DatasetState;
    summary: CleaningSummary;
  } | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  useEffect(() => {
    setOptions((prev) => ({
      ...prev,
      selectedNumericCols: numericCols,
      selectedCategoricalCols: categoricalCols,
    }));
    setPreviewResult(null);
    setAppliedBanner(null);
  }, [rawDataset?.id, numericCols, categoricalCols]);

  if (!rawDataset || !activeDataset) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        Load or upload a dataset first to inspect data quality and configure cleaning rules.
      </div>
    );
  }

  const handlePreview = () => {
    setAppliedBanner(null);
    const res = previewAndCleanDataset(rawDataset, options);
    setPreviewResult(res);
  };

  const handleConfirmApply = () => {
    const res = previewResult ?? previewAndCleanDataset(rawDataset, options);
    setPreviewResult(res);
    onApplyCleaned(res.cleanedDataset, res.summary);
    setAppliedBanner(
      `Applied cleaning pipeline cleanly. Original dataset (${rawDataset.rows.length.toLocaleString()} rows) remains preserved; active workspace updated to ${res.cleanedDataset.rows.length.toLocaleString()} rows.`
    );
  };

  const handleDownloadCleaned = () => {
    const target = previewResult?.cleanedDataset ?? activeDataset;
    const csv = serializeToCSV(target.columns, target.rows);
    const safeName = target.name.replace(/\.csv$/i, '') + '_cleaned.csv';
    downloadCsvFile(csv, safeName);
  };

  const toggleCol = (col: string, kind: 'numeric' | 'categorical') => {
    setPreviewResult(null);
    if (kind === 'numeric') {
      setOptions((prev) => ({
        ...prev,
        selectedNumericCols: prev.selectedNumericCols.includes(col)
          ? prev.selectedNumericCols.filter((c) => c !== col)
          : [...prev.selectedNumericCols, col],
      }));
    } else {
      setOptions((prev) => ({
        ...prev,
        selectedCategoricalCols: prev.selectedCategoricalCols.includes(col)
          ? prev.selectedCategoricalCols.filter((c) => c !== col)
          : [...prev.selectedCategoricalCols, col],
      }));
    }
  };

  const numericProfiles = rawDataset.profiles.filter((p) => p.kind === 'numeric');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Cleaning & Preprocessing</h1>
          <p className="mt-1 text-sm text-slate-600">
            Original data is never altered silently. Preview every transformation and confirm before applying.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              onResetToOriginal();
              setPreviewResult(null);
              setAppliedBanner('Restored active workspace to original unmodified dataset.');
            }}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Original</span>
          </button>
          <button
            onClick={handleDownloadCleaned}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-cyan-400" />
            <span>Download Cleaned CSV</span>
          </button>
        </div>
      </div>

      {/* Diagnostic KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Original Rows</div>
          <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {rawDataset.rows.length.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Active Rows</div>
          <div className="mt-1 text-xl font-bold text-blue-700 tabular-nums font-mono">
            {activeDataset.rows.length.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Missing Cells (Raw)</div>
          <div className="mt-1 text-xl font-bold text-amber-700 tabular-nums font-mono">
            {rawDataset.totalMissingCells.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Duplicate Rows (Raw)</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums font-mono">
            {rawDataset.duplicateRowCount.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Active Quality Score</div>
          <div className="mt-1 text-xl font-bold text-emerald-700 tabular-nums font-mono">
            {activeDataset.quality.overallScore}/100
          </div>
        </div>
      </div>

      {appliedBanner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{appliedBanner}</span>
        </div>
      )}

      {/* Configuration & Column Selector Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 space-y-5">
          <h2 className="text-base font-bold text-slate-900">Preprocessing Rules</h2>

          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={options.removeDuplicates}
                onChange={(e) => {
                  setPreviewResult(null);
                  setOptions((p) => ({ ...p, removeDuplicates: e.target.checked }));
                }}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
              />
              <div>
                <div className="text-sm font-semibold text-slate-900">Remove exact duplicate records</div>
                <div className="text-xs text-slate-500">
                  Detected {rawDataset.duplicateRowCount.toLocaleString()} exact duplicate rows in the original upload.
                </div>
              </div>
            </label>

            {rawDataset.isTransactionDataset && (
              <>
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.excludeCancelledAndReturns}
                    onChange={(e) => {
                      setPreviewResult(null);
                      setOptions((p) => ({ ...p, excludeCancelledAndReturns: e.target.checked }));
                    }}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Exclude cancelled invoices (&apos;C&apos; prefix) and negative return quantities
                    </div>
                    <div className="text-xs text-slate-500">
                      Filters credit/cancellation records so net sales distributions reflect fulfilled orders.
                    </div>
                  </div>
                </label>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={options.excludeZeroOrNegativePrice}
                    onChange={(e) => {
                      setPreviewResult(null);
                      setOptions((p) => ({ ...p, excludeZeroOrNegativePrice: e.target.checked }));
                    }}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      Exclude invalid zero or negative UnitPrice rows
                    </div>
                    <div className="text-xs text-slate-500">
                      Removes promotional adjustments or damaged-stock write-offs priced at 0.
                    </div>
                  </div>
                </label>
              </>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Missing Value Handling
                </label>
                <select
                  value={options.missingStrategy}
                  onChange={(e) => {
                    setPreviewResult(null);
                    setOptions((p) => ({
                      ...p,
                      missingStrategy: e.target.value as MissingValueStrategy,
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="keep">Keep missing values as-is</option>
                  <option value="drop_rows">Drop rows with missing values</option>
                  <option value="fill_mean">Impute Mean (numeric) + Mode (categorical)</option>
                  <option value="fill_median">Impute Median (numeric) + Mode (categorical)</option>
                  <option value="fill_mode_unknown">Fill categorical with Mode / Unknown</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  IQR Outlier Handling (1.5 × IQR)
                </label>
                <select
                  value={options.outlierStrategy}
                  onChange={(e) => {
                    setPreviewResult(null);
                    setOptions((p) => ({
                      ...p,
                      outlierStrategy: e.target.value as OutlierStrategy,
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="keep">Keep all outliers (recommended for audit)</option>
                  <option value="cap_iqr">Winsorize (cap to IQR lower/upper fences)</option>
                  <option value="remove_iqr">Remove rows outside IQR fences</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center gap-3">
            <button
              onClick={handlePreview}
              className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-blue-600" />
              <span>Preview Cleaning Changes</span>
            </button>

            <button
              onClick={handleConfirmApply}
              className="px-5 py-2 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Confirm & Apply to Workspace</span>
            </button>
          </div>
        </div>

        {/* Column Selection Panel */}
        <div className="lg:col-span-5 rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <h2 className="text-base font-bold text-slate-900">Column Scope Selection</h2>
          <p className="text-xs text-slate-500">
            Select which numerical and categorical columns to retain in the cleaned dataset.
          </p>

          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Numerical Columns ({options.selectedNumericCols.length}/{numericCols.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {numericCols.map((col) => {
                const active = options.selectedNumericCols.includes(col);
                return (
                  <button
                    key={col}
                    onClick={() => toggleCol(col, 'numeric')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2">
            <div className="text-xs font-semibold text-slate-700 mb-2">
              Categorical Columns ({options.selectedCategoricalCols.length}/{categoricalCols.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {categoricalCols.map((col) => {
                const active = options.selectedCategoricalCols.includes(col);
                return (
                  <button
                    key={col}
                    onClick={() => toggleCol(col, 'categorical')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {col}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Diff & Cleaned Data Table */}
      {(previewResult || lastSummary) && (() => {
        const sum = previewResult?.summary ?? lastSummary!;
        const target = previewResult?.cleanedDataset ?? activeDataset;
        return (
          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {previewResult ? 'Cleaning Preview (Pending Confirmation)' : 'Applied Cleaning Summary'}
                </h3>
                <p className="text-xs text-slate-500">
                  Rows: {sum.originalRows.toLocaleString()} → {sum.cleanedRows.toLocaleString()} · New
                  Quality Score: {target.quality.overallScore}/100
                </p>
              </div>
              {previewResult && (
                <button
                  onClick={handleConfirmApply}
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  Confirm Changes
                </button>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50/70 border-b border-slate-200">
              {sum.operationsApplied.length > 0 ? (
                <ul className="space-y-1 text-xs text-slate-700 list-disc list-inside">
                  {sum.operationsApplied.map((op, i) => (
                    <li key={i}>{op}</li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-slate-500">No rows or cells required modification under the current configuration.</div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    {target.columns.map((c) => (
                      <th key={c} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {target.rows.slice(0, 8).map((row, idx) => (
                    <tr key={idx}>
                      {target.columns.map((c) => (
                        <td
                          key={c}
                          className={`px-4 py-2 whitespace-nowrap ${
                            typeof row[c] === 'number' ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {row[c] === null ? <span className="text-amber-600 italic">null</span> : String(row[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* IQR Outlier Audit Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">IQR Outlier Detection Audit</h3>
          <p className="text-xs text-slate-500">
            Observations outside [Q1 − 1.5 × IQR, Q3 + 1.5 × IQR] flagged across numerical columns.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Column</th>
                <th className="px-4 py-2.5 font-semibold text-right">Q1 (25%)</th>
                <th className="px-4 py-2.5 font-semibold text-right">Median</th>
                <th className="px-4 py-2.5 font-semibold text-right">Q3 (75%)</th>
                <th className="px-4 py-2.5 font-semibold text-right">IQR</th>
                <th className="px-4 py-2.5 font-semibold text-right">Lower Fence</th>
                <th className="px-4 py-2.5 font-semibold text-right">Upper Fence</th>
                <th className="px-4 py-2.5 font-semibold text-right">Outliers Found</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {numericProfiles.map((p) => (
                <tr key={p.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.q1?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.median?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.q3?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.iqr?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.lowerFence?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.upperFence?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-rose-700">
                    {(p.outlierCount ?? 0).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
