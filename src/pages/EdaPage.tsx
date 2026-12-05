import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { generateInsights } from '../lib/analytics/insightEngine';
import { DatasetState } from '../lib/analytics/types';

interface EdaPageProps {
  dataset: DatasetState | null;
}

export const EdaPage: React.FC<EdaPageProps> = ({ dataset }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCatCol, setSelectedCatCol] = useState<string>('');

  const numericProfiles = useMemo(
    () => dataset?.profiles.filter((p) => p.kind === 'numeric') ?? [],
    [dataset]
  );
  const categoricalProfiles = useMemo(
    () => dataset?.profiles.filter((p) => p.kind === 'categorical') ?? [],
    [dataset]
  );
  const insights = useMemo(() => (dataset ? generateInsights(dataset) : []), [dataset]);

  if (!dataset) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        No dataset loaded yet. Please upload a CSV or load a demonstration dataset.
      </div>
    );
  }

  const activeCatProfile =
    categoricalProfiles.find((c) => c.name === selectedCatCol) ??
    categoricalProfiles.find((c) => c.uniqueCount > 1 && c.uniqueCount <= 40) ??
    categoricalProfiles[0];

  const filteredRows = dataset.rows
    .filter((row) => {
      if (!searchTerm.trim()) return true;
      const q = searchTerm.toLowerCase();
      return dataset.columns.some((col) => String(row[col] ?? '').toLowerCase().includes(q));
    })
    .slice(0, 25);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Exploratory Data Analysis (EDA)</h1>
        <p className="mt-1 text-sm text-slate-600">
          Statistical overview, frequency distributions, quality diagnostics, and computed observations for{' '}
          <span className="font-semibold text-slate-900">{dataset.name}</span>.
        </p>
      </div>

      {/* 6 Required KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Records</div>
          <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {dataset.rows.length.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Total Columns</div>
          <div className="mt-1 text-xl font-bold text-slate-900 tabular-nums font-mono">
            {dataset.columns.length}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Numerical Columns</div>
          <div className="mt-1 text-xl font-bold text-blue-700 tabular-nums font-mono">
            {numericProfiles.length}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Categorical Columns</div>
          <div className="mt-1 text-xl font-bold text-violet-700 tabular-nums font-mono">
            {categoricalProfiles.length}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Missing Values</div>
          <div className="mt-1 text-xl font-bold text-amber-700 tabular-nums font-mono">
            {dataset.totalMissingCells.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Duplicate Records</div>
          <div className="mt-1 text-xl font-bold text-rose-700 tabular-nums font-mono">
            {dataset.duplicateRowCount.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Data Quality Score Explanation + Automatic Observations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-xl bg-slate-900 text-white p-6 space-y-4">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="text-base font-bold text-white">Data Quality Score</h2>
              <p className="text-xs text-slate-400">Transparent 100-point rubric</p>
            </div>
            <div className="text-3xl font-bold font-mono tabular-nums text-cyan-300">
              {dataset.quality.overallScore}
              <span className="text-base text-slate-400">/100</span>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {dataset.quality.explanation.map((line, i) => (
              <div key={i} className="text-xs text-slate-300 leading-relaxed">
                {line}
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">Automated Statistical Observations</h2>
          <div className="divide-y divide-slate-100">
            {insights.slice(0, 4).map((ins) => (
              <div key={ins.id} className="py-3 first:pt-1 last:pb-0">
                <div className="flex items-center justify-between gap-4">
                  <div className="text-sm font-semibold text-slate-900">{ins.title}</div>
                  {ins.metricHighlight && (
                    <span className="text-xs font-mono tabular-nums font-semibold text-blue-700 shrink-0">
                      {ins.metricHighlight}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{ins.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Numerical Summary Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-sm font-bold text-slate-900">Numerical Statistical Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="px-4 py-2.5 font-semibold">Column</th>
                <th className="px-4 py-2.5 font-semibold text-right">Count</th>
                <th className="px-4 py-2.5 font-semibold text-right">Unique</th>
                <th className="px-4 py-2.5 font-semibold text-right">Min</th>
                <th className="px-4 py-2.5 font-semibold text-right">Mean</th>
                <th className="px-4 py-2.5 font-semibold text-right">Median</th>
                <th className="px-4 py-2.5 font-semibold text-right">Max</th>
                <th className="px-4 py-2.5 font-semibold text-right">Std Dev</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {numericProfiles.map((p) => (
                <tr key={p.name} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.nonNullCount.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.uniqueCount.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.min?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-blue-700 font-semibold">
                    {p.mean?.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                    {p.median?.toFixed(2)}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.max?.toFixed(2)}</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.stdDev?.toFixed(2)}</td>
                </tr>
              ))}
              {numericProfiles.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    No numerical columns found in this dataset.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Categorical Frequency Distribution */}
      {categoricalProfiles.length > 0 && activeCatProfile && (
        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Categorical Frequency Distribution</h2>
              <p className="text-xs text-slate-500">
                {activeCatProfile.uniqueCount.toLocaleString()} unique categories in {activeCatProfile.name}
              </p>
            </div>
            <select
              value={activeCatProfile.name}
              onChange={(e) => setSelectedCatCol(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800"
            >
              {categoricalProfiles.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.uniqueCount} unique)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2.5">
            {(activeCatProfile.topValues ?? []).slice(0, 10).map((item) => (
              <div key={item.value} className="grid grid-cols-12 items-center gap-3 text-xs">
                <div className="col-span-4 sm:col-span-3 truncate font-medium text-slate-800" title={item.value}>
                  {item.value}
                </div>
                <div className="col-span-6 sm:col-span-7 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${Math.max(2, item.pct)}%` }}
                  />
                </div>
                <div className="col-span-2 text-right font-mono tabular-nums text-slate-700">
                  {item.count.toLocaleString()} ({item.pct.toFixed(1)}%)
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Searchable Dataset Preview */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Dataset Explorer (Top 25 Matching Rows)</h2>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter rows..."
              className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                {dataset.columns.map((c) => (
                  <th key={c} className="px-4 py-2.5 font-semibold whitespace-nowrap">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  {dataset.columns.map((c) => (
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
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={dataset.columns.length} className="px-4 py-8 text-center text-slate-500">
                    No rows match your search filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
