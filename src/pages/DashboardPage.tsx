import React, { useMemo, useRef, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import { ChartCanvas } from '../components/charts/ChartCanvas';
import { generateInsights } from '../lib/analytics/insightEngine';
import { ChartConfig, DataRow, DatasetState, PaletteId } from '../lib/analytics/types';
import { rebuildDatasetState } from '../lib/analytics/dataLoader';
import { exportDashboardCompositePng } from '../lib/charts/exportUtils';
import { CHART_PALETTES } from '../lib/charts/palettes';
import { computeChartTakeaway } from './VisualizationPage';

interface DashboardPageProps {
  dataset: DatasetState | null;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ dataset }) => {
  const histRef = useRef<SVGSVGElement | null>(null);
  const boxRef = useRef<SVGSVGElement | null>(null);
  const scatterRef = useRef<SVGSVGElement | null>(null);
  const heatmapRef = useRef<SVGSVGElement | null>(null);

  const numericCols = useMemo(
    () => dataset?.profiles.filter((p) => p.kind === 'numeric').map((p) => p.name) ?? [],
    [dataset]
  );
  const categoricalCols = useMemo(
    () =>
      dataset?.profiles
        .filter((p) => p.kind === 'categorical' && p.uniqueCount >= 2 && p.uniqueCount <= 40)
        .map((p) => p.name) ?? [],
    [dataset]
  );

  const [palette, setPalette] = useState<PaletteId>('ocean');
  const [primaryNum, setPrimaryNum] = useState<string>('');
  const [secondaryNum, setSecondaryNum] = useState<string>('');
  const [groupCol, setGroupCol] = useState<string>('');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [exporting, setExporting] = useState(false);

  const activeNum1 = primaryNum && numericCols.includes(primaryNum)
    ? primaryNum
    : numericCols.find((c) => c.toLowerCase().includes('revenue')) ?? numericCols[0] ?? '';

  const activeNum2 = secondaryNum && numericCols.includes(secondaryNum)
    ? secondaryNum
    : numericCols.find((c) => c !== activeNum1) ?? activeNum1;

  const activeGroup = groupCol && categoricalCols.includes(groupCol)
    ? groupCol
    : categoricalCols.find((c) => c.toLowerCase().includes('country')) ?? categoricalCols[0] ?? '';

  const availableCategoryValues = useMemo(() => {
    if (!dataset || !activeGroup) return [];
    const prof = dataset.profiles.find((p) => p.name === activeGroup);
    return (prof?.topValues ?? []).map((v) => v.value);
  }, [dataset, activeGroup]);

  const filteredDataset = useMemo(() => {
    if (!dataset) return null;
    if (!activeGroup || filterCategory === 'ALL') return dataset;
    const rows: DataRow[] = dataset.rows.filter((r) => String(r[activeGroup] ?? '') === filterCategory);
    if (rows.length === 0) return dataset;
    return rebuildDatasetState(dataset, dataset.columns, rows, `${dataset.name} (${filterCategory})`);
  }, [dataset, activeGroup, filterCategory]);

  const insights = useMemo(
    () => (filteredDataset ? generateInsights(filteredDataset) : []),
    [filteredDataset]
  );

  if (!dataset || !filteredDataset) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        Load or upload a dataset to generate the consolidated analytics dashboard.
      </div>
    );
  }

  const histConfig: ChartConfig = {
    chartType: 'histogram',
    palette,
    title: `Distribution of ${activeNum1}`,
    xLabel: activeNum1,
    yLabel: 'Frequency',
    xCol: activeNum1,
    yCol: '',
    colorCol: '',
    bins: 16,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: true,
    aspectWidth: 760,
    aspectHeight: 440,
  };

  const boxConfig: ChartConfig = {
    chartType: 'box',
    palette,
    title: `${activeNum1} Quartiles & Outliers by ${activeGroup || 'Dataset'}`,
    xLabel: activeGroup || 'Dataset',
    yLabel: activeNum1,
    xCol: activeGroup,
    yCol: activeNum1,
    colorCol: '',
    bins: 12,
    topN: 8,
    sortOrder: 'desc',
    aggregation: 'median',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 440,
  };

  const scatterConfig: ChartConfig = {
    chartType: 'scatter',
    palette,
    title: `${activeNum2} vs ${activeNum1}`,
    xLabel: activeNum1,
    yLabel: activeNum2,
    xCol: activeNum1,
    yCol: activeNum2,
    colorCol: activeGroup,
    bins: 12,
    topN: 8,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: true,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 440,
  };

  const heatmapConfig: ChartConfig = {
    chartType: 'heatmap',
    palette,
    title: 'Correlation Matrix Heatmap',
    xLabel: '',
    yLabel: '',
    xCol: '',
    yCol: '',
    colorCol: '',
    bins: 10,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 440,
  };

  const barConfig: ChartConfig = {
    chartType: 'bar',
    palette,
    title: `Top ${activeGroup || 'Category'} Comparison by ${activeNum1}`,
    xLabel: activeGroup || 'Category',
    yLabel: `Total ${activeNum1}`,
    xCol: activeGroup,
    yCol: activeNum1,
    colorCol: '',
    bins: 10,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 1120,
    aspectHeight: 420,
  };

  const handleAutoReset = () => {
    setPrimaryNum('');
    setSecondaryNum('');
    setGroupCol('');
    setFilterCategory('ALL');
  };

  const handleExport150Dpi = async () => {
    const svgs = [histRef.current, boxRef.current, scatterRef.current, heatmapRef.current].filter(
      (s): s is SVGSVGElement => Boolean(s)
    );
    if (svgs.length === 0) return;
    setExporting(true);
    try {
      await exportDashboardCompositePng(
        svgs,
        `${filteredDataset.name} — 2×2 Analytics Dashboard`,
        `insightforge_dashboard_150dpi.png`
      );
    } finally {
      setExporting(false);
    }
  };

  const primaryProf = filteredDataset.profiles.find((p) => p.name === activeNum1);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Consolidated Analytics Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Interactive 2×2 statistical grid updating live with column selections and segment filters.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleAutoReset}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>One-Click Auto-Configure</span>
          </button>

          <button
            onClick={handleExport150Dpi}
            disabled={exporting}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <Download className="w-4 h-4 text-cyan-400" />
            <span>{exporting ? 'Rendering 150+ DPI...' : 'Export 2×2 Dashboard PNG (150+ DPI)'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Filter Strip */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Primary Numeric</label>
          <select
            value={activeNum1}
            onChange={(e) => setPrimaryNum(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            {numericCols.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Secondary Numeric</label>
          <select
            value={activeNum2}
            onChange={(e) => setSecondaryNum(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            {numericCols.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Category Group</label>
          <select
            value={activeGroup}
            onChange={(e) => {
              setGroupCol(e.target.value);
              setFilterCategory('ALL');
            }}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            {categoricalCols.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Slice Category</label>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Categories</option>
            {availableCategoryValues.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Color Palette</label>
          <select
            value={palette}
            onChange={(e) => setPalette(e.target.value as PaletteId)}
            className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          >
            {Object.values(CHART_PALETTES).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Filtered Records</div>
          <div className="mt-1 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {filteredDataset.rows.length.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">{activeNum1} Mean</div>
          <div className="mt-1 text-xl font-bold text-blue-700 font-mono tabular-nums">
            {(primaryProf?.mean ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">{activeNum1} Median</div>
          <div className="mt-1 text-xl font-bold text-cyan-700 font-mono tabular-nums">
            {(primaryProf?.median ?? 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl bg-white border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Data Quality Score</div>
          <div className="mt-1 text-xl font-bold text-violet-700 font-mono tabular-nums">
            {filteredDataset.quality.overallScore}/100
          </div>
        </div>
      </div>

      {/* 2 x 2 Primary Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <ChartCanvas dataset={filteredDataset} config={histConfig} svgRef={histRef} compact />
          <p className="text-xs text-slate-600 font-medium px-1">
            {computeChartTakeaway(filteredDataset, histConfig)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <ChartCanvas dataset={filteredDataset} config={boxConfig} svgRef={boxRef} compact />
          <p className="text-xs text-slate-600 font-medium px-1">
            {computeChartTakeaway(filteredDataset, boxConfig)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <ChartCanvas dataset={filteredDataset} config={scatterConfig} svgRef={scatterRef} compact />
          <p className="text-xs text-slate-600 font-medium px-1">
            {computeChartTakeaway(filteredDataset, scatterConfig)}
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-4 space-y-2.5">
          <ChartCanvas dataset={filteredDataset} config={heatmapConfig} svgRef={heatmapRef} compact />
          <p className="text-xs text-slate-600 font-medium px-1">
            {computeChartTakeaway(filteredDataset, heatmapConfig)}
          </p>
        </div>
      </div>

      {/* Additional Bar Comparison & Key Takeaways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {activeGroup && activeNum1 && (
          <div className="lg:col-span-8 rounded-xl bg-white border border-slate-200 p-5 space-y-2.5">
            <ChartCanvas dataset={filteredDataset} config={barConfig} />
            <p className="text-xs text-slate-600 font-medium">
              {computeChartTakeaway(filteredDataset, barConfig)}
            </p>
          </div>
        )}

        <div
          className={`${
            activeGroup && activeNum1 ? 'lg:col-span-4' : 'lg:col-span-12'
          } rounded-xl bg-slate-900 text-white p-6 space-y-4`}
        >
          <h2 className="text-base font-bold">Executive Findings</h2>
          <div className="space-y-3">
            {insights.slice(0, 4).map((ins) => (
              <div key={ins.id} className="pb-3 border-b border-slate-800 last:border-0 last:pb-0">
                <div className="text-xs font-semibold text-cyan-300">{ins.category}</div>
                <div className="mt-0.5 text-sm font-semibold text-white">{ins.title}</div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">{ins.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
