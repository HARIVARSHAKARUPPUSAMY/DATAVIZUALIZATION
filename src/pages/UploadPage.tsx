import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Database, FileSpreadsheet, Upload } from 'lucide-react';
import { formatBytes, MAX_FILE_SIZE_BYTES } from '../lib/analytics/dataLoader';
import { DatasetState } from '../lib/analytics/types';
import { PageId } from './HomePage';

interface UploadPageProps {
  dataset: DatasetState | null;
  onUploadCsvText: (csvText: string, filename: string, sizeBytes: number) => Promise<void>;
  onLoadDemo: (which: 'online-retail' | 'tips', nextPage?: PageId) => Promise<void>;
  onNavigate: (page: PageId) => void;
  loading: boolean;
}

export const UploadPage: React.FC<UploadPageProps> = ({
  dataset,
  onUploadCsvText,
  onLoadDemo,
  onNavigate,
  loading,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setErrorMsg('Invalid file format. Please upload a .csv file.');
      return;
    }
    if (file.size === 0) {
      setErrorMsg('The selected file is empty (0 bytes).');
      return;
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setErrorMsg(
        `File size (${formatBytes(file.size)}) exceeds the ${formatBytes(MAX_FILE_SIZE_BYTES)} maximum limit.`
      );
      return;
    }

    try {
      const text = await file.text();
      await onUploadCsvText(text, file.name, file.size);
      setSuccessMsg(`Loaded '${file.name}' (${formatBytes(file.size)}) successfully.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to parse CSV file.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dataset Upload & Ingestion</h1>
          <p className="mt-1 text-sm text-slate-600">
            Upload any structured CSV file up to 25 MB or switch between built-in benchmark datasets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => onLoadDemo('online-retail')}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Database className="w-3.5 h-3.5 text-cyan-400" />
            <span>Load Online Retail Demo</span>
          </button>
          <button
            onClick={() => onLoadDemo('tips')}
            disabled={loading}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-violet-600" />
            <span>Load Seaborn Tips Demo</span>
          </button>
        </div>
      </div>

      {/* Drag & Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        className={`rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
          dragOver
            ? 'border-blue-600 bg-blue-50/70'
            : 'border-slate-300 bg-white hover:border-slate-400'
        }`}
      >
        <div className="mx-auto w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center text-blue-700 mb-4">
          <Upload className="w-6 h-6" />
        </div>
        <h2 className="text-base font-semibold text-slate-900">
          Drag and drop your CSV dataset here
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Supports UTF-8 comma-separated files up to 25 MB. Files are validated and stored safely in session memory.
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <button
          onClick={() => inputRef.current?.click()}
          disabled={loading}
          className="mt-5 px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          {loading ? 'Processing Dataset...' : 'Browse CSV File'}
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
          <button
            onClick={() => onNavigate('cleaning')}
            className="text-xs font-semibold text-emerald-800 underline hover:text-emerald-950 cursor-pointer"
          >
            Proceed to Data Cleaning
          </button>
        </div>
      )}

      {/* Dataset Inspection Summary */}
      {dataset && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Filename</div>
              <div className="mt-1 text-sm font-semibold text-slate-900 truncate" title={dataset.name}>
                {dataset.name}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Dimensions</div>
              <div className="mt-1 text-base font-bold text-slate-900 tabular-nums font-mono">
                {dataset.rows.length.toLocaleString()} × {dataset.columns.length}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Dataset Size</div>
              <div className="mt-1 text-base font-bold text-slate-900 tabular-nums font-mono">
                {formatBytes(dataset.sizeBytes)}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Missing Values</div>
              <div className="mt-1 text-base font-bold text-amber-700 tabular-nums font-mono">
                {dataset.totalMissingCells.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Duplicate Records</div>
              <div className="mt-1 text-base font-bold text-rose-700 tabular-nums font-mono">
                {dataset.duplicateRowCount.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-slate-200 p-4">
              <div className="text-xs text-slate-500">Quality Score</div>
              <div className="mt-1 text-base font-bold text-blue-700 tabular-nums font-mono">
                {dataset.quality.overallScore}/100
              </div>
            </div>
          </div>

          {/* First 5 Rows Preview */}
          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">First Five Rows Preview</h3>
                <p className="text-xs text-slate-500">
                  {dataset.hasDerivedRevenue
                    ? 'Includes automatically derived Revenue = Quantity × UnitPrice column.'
                    : 'Showing raw parsed values.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onNavigate('cleaning')}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                >
                  Clean Dataset
                </button>
                <button
                  onClick={() => onNavigate('eda')}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Run EDA
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold">#</th>
                    {dataset.columns.map((col) => (
                      <th key={col} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.rows.slice(0, 5).map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-mono text-slate-400 tabular-nums">{rIdx + 1}</td>
                      {dataset.columns.map((col) => (
                        <td
                          key={col}
                          className={`px-4 py-2.5 whitespace-nowrap ${
                            typeof row[col] === 'number' ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                          }`}
                        >
                          {row[col] === null ? (
                            <span className="text-amber-600 italic">null</span>
                          ) : (
                            String(row[col])
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Column Names & Data Types */}
          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Column Schema & Data Types</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="px-4 py-2.5 font-semibold">Column Name</th>
                    <th className="px-4 py-2.5 font-semibold">Detected Type</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Non-Null</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Missing</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Unique</th>
                    <th className="px-4 py-2.5 font-semibold">Sample Values</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dataset.profiles.map((p) => (
                    <tr key={p.name} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-700 capitalize">{p.kind}</td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {p.nonNullCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {p.missingCount.toLocaleString()} ({p.missingPct.toFixed(1)}%)
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-800">
                        {p.uniqueCount.toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 max-w-xs truncate">
                        {p.sampleValues.join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
