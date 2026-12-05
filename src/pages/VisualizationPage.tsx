import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';
import { ChartCanvas } from '../components/charts/ChartCanvas';
import { computeCorrelationMatrix, computeLinearRegression } from '../lib/analytics/correlation';
import { recommendCharts } from '../lib/analytics/insightEngine';
import { extractNumericValues } from '../lib/analytics/statistics';
import { ChartConfig, ChartType, DatasetState, PaletteId } from '../lib/analytics/types';
import { downloadSvgAsPng } from '../lib/charts/exportUtils';
import { CHART_PALETTES } from '../lib/charts/palettes';

interface VisualizationPageProps {
  dataset: DatasetState | null;
}

const CHART_TYPES: { id: ChartType; label: string }[] = [
  { id: 'histogram', label: 'Histogram' },
  { id: 'bar', label: 'Bar Chart' },
  { id: 'scatter', label: 'Scatter Plot' },
  { id: 'box', label: 'Box Plot' },
  { id: 'heatmap', label: 'Correlation Heatmap' },
  { id: 'line', label: 'Line Chart' },
  { id: 'countplot', label: 'Count Plot' },
  { id: 'violin', label: 'Violin Plot' },
  { id: 'pairplot', label: 'Pair Plot' },
  { id: 'distribution', label: 'Distribution + KDE' },
];

export function computeChartTakeaway(dataset: DatasetState, config: ChartConfig): string {
  if (config.chartType === 'histogram' || config.chartType === 'distribution') {
    const prof = dataset.profiles.find((p) => p.name === config.xCol);
    if (prof && prof.mean !== undefined && prof.median !== undefined) {
      const skewDir =
        (prof.skewness ?? 0) > 0.4
          ? 'right-skewed with upper-tail values'
          : (prof.skewness ?? 0) < -0.4
            ? 'left-skewed'
            : 'fairly symmetric';
      return `Takeaway: '${prof.name}' is ${skewDir} (mean ${prof.mean.toFixed(2)}, median ${prof.median.toFixed(2)}, ${prof.outlierCount ?? 0} IQR outliers).`;
    }
  }
  if (config.chartType === 'bar' || config.chartType === 'countplot') {
    const groups = new Map<string, number>();
    for (const row of dataset.rows) {
      const cat = String(row[config.xCol] ?? 'Missing');
      const add =
        config.chartType === 'countplot' || config.aggregation === 'count' || !config.yCol
          ? 1
          : typeof row[config.yCol] === 'number'
            ? (row[config.yCol] as number)
            : 0;
      groups.set(cat, (groups.get(cat) ?? 0) + add);
    }
    const sorted = Array.from(groups.entries()).sort((a, b) => b[1] - a[1]);
    if (sorted.length >= 2) {
      return `Takeaway: '${sorted[0][0]}' leads '${config.xCol}' at ${sorted[0][1].toLocaleString(undefined, { maximumFractionDigits: 1 })}, ahead of '${sorted[1][0]}' (${sorted[1][1].toLocaleString(undefined, { maximumFractionDigits: 1 })}).`;
    }
  }
  if (config.chartType === 'scatter') {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const r of dataset.rows) {
      if (typeof r[config.xCol] === 'number' && typeof r[config.yCol] === 'number') {
        xs.push(r[config.xCol] as number);
        ys.push(r[config.yCol] as number);
      }
    }
    const reg = computeLinearRegression(xs, ys);
    const dir = reg.slope >= 0 ? 'positive' : 'negative';
    return `Takeaway: '${config.xCol}' and '${config.yCol}' exhibit a ${dir} linear fit (OLS R² = ${reg.r2.toFixed(3)}; correlation does not establish causation).`;
  }
  if (config.chartType === 'box' || config.chartType === 'violin') {
    const target = config.yCol || config.xCol;
    const prof = dataset.profiles.find((p) => p.name === target);
    if (prof) {
      return `Takeaway: '${target}' spans IQR [${prof.q1?.toFixed(2)}, ${prof.q3?.toFixed(2)}] with median ${prof.median?.toFixed(2)} and ${prof.outlierCount ?? 0} values beyond 1.5×IQR.`;
    }
  }
  if (config.chartType === 'heatmap') {
    const corr = computeCorrelationMatrix(dataset, 8);
    if (corr.strongestPositive) {
      return `Takeaway: Strongest positive correlation is ${corr.strongestPositive.colA} × ${corr.strongestPositive.colB} (r = ${corr.strongestPositive.r.toFixed(3)})${corr.strongestNegative ? `; strongest negative is ${corr.strongestNegative.colA} × ${corr.strongestNegative.colB} (r = ${corr.strongestNegative.r.toFixed(3)})` : ''}.`;
    }
  }
  if (config.chartType === 'line') {
    return `Takeaway: Temporal trend tracks aggregated '${config.yCol}' across ordered '${config.xCol}' periods to surface seasonal peaks and contractions.`;
  }
  if (config.chartType === 'pairplot') {
    const vals = extractNumericValues(dataset.rows, config.xCol);
    return `Takeaway: Pair matrix compares distributions and bivariate scatter structure across ${vals.length.toLocaleString()} records.`;
  }
  return `Takeaway: Visualization reflects real computed values across ${dataset.rows.length.toLocaleString()} active records.`;
}

export const VisualizationPage: React.FC<VisualizationPageProps> = ({ dataset }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const numericCols = useMemo(
    () => dataset?.profiles.filter((p) => p.kind === 'numeric').map((p) => p.name) ?? [],
    [dataset]
  );
  const categoricalCols = useMemo(
    () =>
      dataset?.profiles
        .filter((p) => p.kind === 'categorical' && p.uniqueCount <= 60)
        .map((p) => p.name) ?? [],
    [dataset]
  );
  const dateCols = useMemo(
    () => dataset?.profiles.filter((p) => p.kind === 'datetime').map((p) => p.name) ?? [],
    [dataset]
  );
  const allCols = dataset?.columns ?? [];

  const recommendations = useMemo(
    () => (dataset ? recommendCharts(dataset) : []),
    [dataset]
  );

  const [config, setConfig] = useState<ChartConfig>({
    chartType: 'histogram',
    palette: 'ocean',
    title: 'Distribution Analysis',
    xLabel: '',
    yLabel: '',
    xCol: numericCols[0] ?? '',
    yCol: numericCols[1] ?? numericCols[0] ?? '',
    colorCol: '',
    bins: 16,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: true,
    showMeanMedian: true,
    aspectWidth: 880,
    aspectHeight: 500,
  });

  useEffect(() => {
    if (!dataset) return;
    const defaultNum =
      numericCols.find((c) => c.toLowerCase().includes('revenue')) ?? numericCols[0] ?? '';
    const secondNum = numericCols.find((c) => c !== defaultNum) ?? defaultNum;
    setConfig((prev) => ({
      ...prev,
      xCol: defaultNum || allCols[0] || '',
      yCol: secondNum || '',
      colorCol: categoricalCols[0] ?? '',
      title: defaultNum ? `Distribution of ${defaultNum}` : 'Dataset Distribution',
      xLabel: defaultNum,
      yLabel: 'Frequency (Records)',
    }));
  }, [dataset?.id]);

  if (!dataset) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        Load or upload a dataset to open the Data Visualization Studio.
      </div>
    );
  }

  const switchChartType = (nextType: ChartType) => {
    let xCol = config.xCol;
    let yCol = config.yCol;
    let title = config.title;
    let xLabel = '';
    let yLabel = '';

    if (nextType === 'histogram' || nextType === 'distribution') {
      xCol = numericCols.includes(xCol) ? xCol : numericCols[0] ?? allCols[0] ?? '';
      title = `${nextType === 'distribution' ? 'Density Distribution' : 'Histogram'} of ${xCol}`;
      xLabel = xCol;
      yLabel = 'Frequency (Records)';
    } else if (nextType === 'bar' || nextType === 'countplot') {
      xCol = categoricalCols.includes(xCol) ? xCol : categoricalCols[0] ?? allCols[0] ?? '';
      yCol = numericCols.includes(yCol) ? yCol : numericCols[0] ?? '';
      title =
        nextType === 'countplot'
          ? `Category Frequency of ${xCol}`
          : `${config.aggregation.toUpperCase()} ${yCol} by ${xCol}`;
      xLabel = xCol;
      yLabel = nextType === 'countplot' ? 'Record Count' : yCol;
    } else if (nextType === 'scatter') {
      xCol = numericCols[0] ?? '';
      yCol = numericCols[1] ?? numericCols[0] ?? '';
      title = `${yCol} vs ${xCol}`;
      xLabel = xCol;
      yLabel = yCol;
    } else if (nextType === 'box' || nextType === 'violin') {
      xCol = categoricalCols[0] ?? '';
      yCol = numericCols[0] ?? '';
      title = `${nextType === 'violin' ? 'Violin' : 'Box'} Distribution of ${yCol} by ${xCol || 'Dataset'}`;
      xLabel = xCol || 'Group';
      yLabel = yCol;
    } else if (nextType === 'heatmap') {
      title = 'Pearson Correlation Matrix';
    } else if (nextType === 'line') {
      xCol = dateCols[0] ?? categoricalCols[0] ?? allCols[0] ?? '';
      yCol = numericCols.find((c) => c.toLowerCase().includes('revenue')) ?? numericCols[0] ?? '';
      title = `${yCol} Trajectory Over ${xCol}`;
      xLabel = xCol;
      yLabel = yCol;
    } else if (nextType === 'pairplot') {
      title = 'Multivariate Pair Plot Matrix';
    }

    setConfig((prev) => ({ ...prev, chartType: nextType, xCol, yCol, title, xLabel, yLabel }));
  };

  const takeaway = computeChartTakeaway(dataset, config);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Visualization Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure statistical distributions, category comparisons, regression scatter plots, and correlation matrices.
          </p>
        </div>

        <button
          onClick={() => {
            if (svgRef.current) {
              downloadSvgAsPng(svgRef.current, `insightforge_${config.chartType}.png`, 2.5);
            }
          }}
          className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-2 self-start cursor-pointer"
        >
          <Download className="w-4 h-4 text-cyan-400" />
          <span>Export Chart PNG (150+ DPI)</span>
        </button>
      </div>

      {/* Smart Chart Recommendations */}
      {recommendations.length > 0 && (
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-3">
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
            <span>Smart Chart Recommendations (One-Click Apply)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recommendations.map((rec, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setConfig((prev) => ({
                    ...prev,
                    chartType: rec.chartType,
                    xCol: rec.xCol ?? prev.xCol,
                    yCol: rec.yCol ?? prev.yCol,
                    colorCol: rec.colorCol ?? '',
                    title: rec.title,
                    xLabel: rec.xCol ?? '',
                    yLabel: rec.yCol ?? (rec.chartType === 'histogram' ? 'Frequency' : ''),
                  }));
                }}
                title={rec.reason}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-800 transition-colors cursor-pointer"
              >
                {rec.title}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chart Type Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-200/70 rounded-xl">
        {CHART_TYPES.map((ct) => (
          <button
            key={ct.id}
            onClick={() => switchChartType(ct.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              config.chartType === ct.id
                ? 'bg-slate-900 text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            {ct.label}
          </button>
        ))}
      </div>

      {/* Studio Layout: Controls + Main Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900">Chart Controls</h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Chart Title</label>
            <input
              type="text"
              value={config.title}
              onChange={(e) => setConfig((p) => ({ ...p, title: e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
            />
          </div>

          {config.chartType !== 'heatmap' && config.chartType !== 'pairplot' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {config.chartType === 'histogram' || config.chartType === 'distribution'
                    ? 'Numeric Column'
                    : config.chartType === 'box' || config.chartType === 'violin'
                      ? 'Grouping Category (X-Axis)'
                      : 'X-Axis Column'}
                </label>
                <select
                  value={config.xCol}
                  onChange={(e) => setConfig((p) => ({ ...p, xCol: e.target.value, xLabel: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                >
                  {(config.chartType === 'histogram' ||
                  config.chartType === 'distribution' ||
                  config.chartType === 'scatter'
                    ? numericCols
                    : allCols
                  ).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {config.chartType !== 'histogram' &&
                config.chartType !== 'distribution' &&
                config.chartType !== 'countplot' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Y-Axis Numeric Column
                    </label>
                    <select
                      value={config.yCol}
                      onChange={(e) => setConfig((p) => ({ ...p, yCol: e.target.value, yLabel: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                    >
                      {numericCols.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
            </>
          )}

          {(config.chartType === 'histogram' || config.chartType === 'distribution') && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Histogram Bins ({config.bins})
                </label>
                <input
                  type="range"
                  min={6}
                  max={36}
                  value={config.bins}
                  onChange={(e) => setConfig((p) => ({ ...p, bins: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showMeanMedian}
                  onChange={(e) => setConfig((p) => ({ ...p, showMeanMedian: e.target.checked }))}
                />
                <span>Show Mean & Median Reference Lines</span>
              </label>
            </>
          )}

          {(config.chartType === 'bar' || config.chartType === 'countplot') && (
            <div className="grid grid-cols-2 gap-3">
              {config.chartType === 'bar' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Aggregation</label>
                  <select
                    value={config.aggregation}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        aggregation: e.target.value as ChartConfig['aggregation'],
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  >
                    <option value="sum">Sum</option>
                    <option value="mean">Mean</option>
                    <option value="median">Median</option>
                    <option value="count">Count</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sort Order</label>
                <select
                  value={config.sortOrder}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      sortOrder: e.target.value as ChartConfig['sortOrder'],
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                >
                  <option value="desc">Highest First</option>
                  <option value="asc">Lowest First</option>
                  <option value="alpha">Alphabetical</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Top Categories ({config.topN})
                </label>
                <input
                  type="range"
                  min={3}
                  max={18}
                  value={config.topN}
                  onChange={(e) => setConfig((p) => ({ ...p, topN: Number(e.target.value) }))}
                  className="w-full"
                />
              </div>
            </div>
          )}

          {config.chartType === 'scatter' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Color Grouping (Optional)
                </label>
                <select
                  value={config.colorCol}
                  onChange={(e) => setConfig((p) => ({ ...p, colorCol: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                >
                  <option value="">None</option>
                  {categoricalCols.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.showTrendline}
                  onChange={(e) => setConfig((p) => ({ ...p, showTrendline: e.target.checked }))}
                />
                <span>Display OLS Linear Trendline (with R²)</span>
              </label>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">X-Axis Label</label>
              <input
                type="text"
                value={config.xLabel}
                onChange={(e) => setConfig((p) => ({ ...p, xLabel: e.target.value }))}
                placeholder={config.xCol}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Y-Axis Label</label>
              <input
                type="text"
                value={config.yLabel}
                onChange={(e) => setConfig((p) => ({ ...p, yLabel: e.target.value }))}
                placeholder={config.yCol}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Color Palette</label>
              <select
                value={config.palette}
                onChange={(e) => setConfig((p) => ({ ...p, palette: e.target.value as PaletteId }))}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                {Object.values(CHART_PALETTES).map((pal) => (
                  <option key={pal.id} value={pal.id}>
                    {pal.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Aspect Ratio</label>
              <select
                value={`${config.aspectWidth}x${config.aspectHeight}`}
                onChange={(e) => {
                  const [w, h] = e.target.value.split('x').map(Number);
                  setConfig((p) => ({ ...p, aspectWidth: w, aspectHeight: h }));
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              >
                <option value="880x500">16:9 Wide (880×500)</option>
                <option value="800x560">4:3 Standard (800×560)</option>
                <option value="720x640">Square Matrix (720×640)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200 p-5 space-y-4">
          <ChartCanvas dataset={dataset} config={config} svgRef={svgRef} />
          <div className="pt-3 border-t border-slate-100 text-xs text-slate-700 leading-relaxed font-medium">
            {takeaway}
          </div>
        </div>
      </div>
    </div>
  );
};
