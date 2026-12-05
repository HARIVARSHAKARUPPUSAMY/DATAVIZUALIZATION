import React, { useMemo, useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { computeCorrelationMatrix } from '../lib/analytics/correlation';
import { generateInsights } from '../lib/analytics/insightEngine';
import { DatasetState, InsightItem } from '../lib/analytics/types';

interface InsightsPageProps {
  dataset: DatasetState | null;
}

const CATEGORIES: ('All' | InsightItem['category'])[] = [
  'All',
  'Key Finding',
  'Category Pattern',
  'Correlation',
  'Distribution',
  'Outliers',
  'Recommendation',
];

export const InsightsPage: React.FC<InsightsPageProps> = ({ dataset }) => {
  const [filterCat, setFilterCat] = useState<'All' | InsightItem['category']>('All');

  const insights = useMemo(() => (dataset ? generateInsights(dataset) : []), [dataset]);
  const correlation = useMemo(
    () => (dataset ? computeCorrelationMatrix(dataset, 8) : null),
    [dataset]
  );

  if (!dataset) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        Load or upload a dataset to run Insight Intelligence.
      </div>
    );
  }

  const visibleInsights =
    filterCat === 'All' ? insights : insights.filter((i) => i.category === filterCat);

  const numericProfiles = dataset.profiles.filter((p) => p.kind === 'numeric');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Insight Intelligence</h1>
          <p className="mt-1 text-sm text-slate-600">
            Automated observations, extreme value profiles, correlation diagnostics, and data-backed recommendations computed from{' '}
            <span className="font-semibold text-slate-900">{dataset.name}</span>.
          </p>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCat(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              filterCat === cat
                ? 'bg-slate-900 text-white'
                : 'text-slate-700 hover:bg-white/80'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Insight Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleInsights.map((item) => (
          <div key={item.id} className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-blue-700">{item.category}</span>
              {item.metricHighlight && (
                <span className="font-mono tabular-nums font-semibold text-slate-700">
                  {item.metricHighlight}
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 leading-snug">{item.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{item.detail}</p>
            {item.causationNote && (
              <div className="pt-2 border-t border-slate-100 text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
                <span>{item.causationNote}</span>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Highest & Lowest Values + Correlation Intelligence Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">Highest & Lowest Numerical Extremes</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Variable</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Lowest</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Median</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Highest</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Outliers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {numericProfiles.map((p) => (
                  <tr key={p.name}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.min?.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.median?.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{p.max?.toFixed(2)}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-rose-700 font-semibold">
                      {p.outlierCount ?? 0}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Correlation Intelligence Ranking</h3>
            <p className="text-xs text-slate-500">
              Pairwise Pearson coefficients ranked by absolute strength (correlation ≠ causation).
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Variable Pair</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Pearson r</th>
                  <th className="px-4 py-2.5 font-semibold">Strength</th>
                  <th className="px-4 py-2.5 font-semibold">Direction</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(correlation?.pairs ?? []).slice(0, 8).map((pair) => (
                  <tr key={`${pair.colA}-${pair.colB}`}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {pair.colA} × {pair.colB}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono tabular-nums font-bold ${
                        pair.r >= 0 ? 'text-blue-700' : 'text-rose-700'
                      }`}
                    >
                      {pair.r >= 0 ? `+${pair.r.toFixed(3)}` : pair.r.toFixed(3)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{pair.strength}</td>
                    <td className="px-4 py-2.5 text-slate-700">{pair.direction}</td>
                  </tr>
                ))}
                {(!correlation || correlation.pairs.length === 0) && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-slate-500">
                      At least two numeric columns are required to rank correlations.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
