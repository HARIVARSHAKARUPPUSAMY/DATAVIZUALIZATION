import React, { useMemo, useRef, useState } from 'react';
import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { ChartCanvas } from '../components/charts/ChartCanvas';
import { computeCorrelationMatrix } from '../lib/analytics/correlation';
import { serializeToCSV } from '../lib/analytics/dataLoader';
import { generateInsights } from '../lib/analytics/insightEngine';
import { ChartConfig, CleaningSummary, DatasetState } from '../lib/analytics/types';
import {
  downloadCsvFile,
  downloadSvgAsPng,
  generateAnalyticalPdfReport,
  svgElementToPngDataUrl,
} from '../lib/charts/exportUtils';
import { computeChartTakeaway } from './VisualizationPage';

interface ReportsPageProps {
  dataset: DatasetState | null;
  cleaningSummary: CleaningSummary | null;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ dataset, cleaningSummary }) => {
  const chart1Ref = useRef<SVGSVGElement | null>(null);
  const chart2Ref = useRef<SVGSVGElement | null>(null);
  const chart3Ref = useRef<SVGSVGElement | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const insights = useMemo(() => (dataset ? generateInsights(dataset) : []), [dataset]);
  const correlation = useMemo(
    () => (dataset ? computeCorrelationMatrix(dataset, 8) : null),
    [dataset]
  );

  const defaultConclusion = useMemo(() => {
    if (!dataset) return '';
    const topInsight = insights[1]?.title ?? insights[0]?.title ?? '';
    return `Analysis of ${dataset.name} (${dataset.rows.length.toLocaleString()} records, ${dataset.columns.length} columns) achieved a Data Quality Score of ${dataset.quality.overallScore}/100 (${dataset.quality.grade}). ${topInsight}. Key numerical distributions, IQR outlier boundaries, and Pearson correlation patterns have been documented for stakeholder review.`;
  }, [dataset, insights]);

  const [conclusionText, setConclusionText] = useState('');
  const activeConclusion = conclusionText || defaultConclusion;

  if (!dataset || !correlation) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center text-sm text-slate-600">
        Load or upload a dataset to generate analytical storytelling reports.
      </div>
    );
  }

  const numCols = dataset.profiles.filter((p) => p.kind === 'numeric');
  const catCols = dataset.profiles.filter((p) => p.kind === 'categorical' && p.uniqueCount <= 40);
  const primaryNum = numCols.find((c) => c.name.toLowerCase().includes('revenue'))?.name ?? numCols[0]?.name ?? '';
  const primaryCat = catCols.find((c) => c.name.toLowerCase().includes('country'))?.name ?? catCols[0]?.name ?? '';

  const c1Config: ChartConfig = {
    chartType: 'histogram',
    palette: 'ocean',
    title: `Distribution of ${primaryNum || dataset.columns[0]}`,
    xLabel: primaryNum,
    yLabel: 'Frequency',
    xCol: primaryNum,
    yCol: '',
    colorCol: '',
    bins: 15,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: true,
    aspectWidth: 780,
    aspectHeight: 420,
  };

  const c2Config: ChartConfig = {
    chartType: primaryCat && primaryNum ? 'bar' : 'box',
    palette: 'cyan',
    title: primaryCat && primaryNum ? `Top ${primaryCat} by ${primaryNum}` : `Outlier Profile of ${primaryNum}`,
    xLabel: primaryCat || 'Group',
    yLabel: primaryNum,
    xCol: primaryCat,
    yCol: primaryNum,
    colorCol: '',
    bins: 10,
    topN: 8,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 780,
    aspectHeight: 420,
  };

  const c3Config: ChartConfig = {
    chartType: 'heatmap',
    palette: 'violet',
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
    aspectWidth: 780,
    aspectHeight: 420,
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const chartImages: { title: string; takeaway: string; dataUrl: string }[] = [];
      const pairs: [SVGSVGElement | null, ChartConfig][] = [
        [chart1Ref.current, c1Config],
        [chart2Ref.current, c2Config],
        [chart3Ref.current, c3Config],
      ];

      for (const [svg, cfg] of pairs) {
        if (!svg) continue;
        const { dataUrl } = await svgElementToPngDataUrl(svg, 2.0);
        chartImages.push({
          title: cfg.title,
          takeaway: computeChartTakeaway(dataset, cfg),
          dataUrl,
        });
      }

      await generateAnalyticalPdfReport({
        dataset,
        cleaningSummary,
        correlation,
        insights,
        chartImages,
        conclusionText: activeConclusion,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Storytelling & Export Center</h1>
          <p className="mt-1 text-sm text-slate-600">
            Compile dataset dimensions, cleaning audit, statistical findings, and high-DPI charts into an executive PDF report.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              const csv = serializeToCSV(dataset.columns, dataset.rows);
              downloadCsvFile(csv, dataset.name.replace(/\.csv$/i, '') + '_export.csv');
            }}
            className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Download Cleaned CSV</span>
          </button>

          <button
            onClick={handleExportPdf}
            disabled={exportingPdf}
            className="px-5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-4 h-4" />
            <span>{exportingPdf ? 'Generating PDF...' : 'Export Complete PDF Report'}</span>
          </button>
        </div>
      </div>

      {/* Report Document Preview */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="bg-slate-900 text-white px-8 py-6">
          <div className="text-xs font-semibold text-cyan-400">Executive Analytical Report</div>
          <h2 className="mt-1 text-xl font-bold">
            InsightForge Findings — {dataset.name}
          </h2>
          <div className="mt-2 text-xs text-slate-300 flex flex-wrap gap-4">
            <span>Records: {dataset.rows.length.toLocaleString()}</span>
            <span>Columns: {dataset.columns.length}</span>
            <span>Quality Score: {dataset.quality.overallScore}/100 ({dataset.quality.grade})</span>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Section 1 & 2 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">1. Dataset Description & Scope</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                This report evaluates <span className="font-semibold text-slate-800">{dataset.name}</span> containing{' '}
                {dataset.rows.length.toLocaleString()} rows across {numCols.length} numerical and{' '}
                {catCols.length} categorical features. Total missing cells: {dataset.totalMissingCells.toLocaleString()};
                exact duplicate rows: {dataset.duplicateRowCount.toLocaleString()}.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900">2. Data Cleaning Summary</h3>
              {cleaningSummary && cleaningSummary.operationsApplied.length > 0 ? (
                <ul className="text-xs text-slate-600 space-y-1 list-disc list-inside">
                  {cleaningSummary.operationsApplied.map((op, i) => (
                    <li key={i}>{op}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-600">
                  Dataset analyzed in current workspace state without destructive edits.
                </p>
              )}
            </div>
          </div>

          {/* Section 3: Key Takeaways & Correlations */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">3. Statistical & Correlation Findings</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {insights.slice(0, 4).map((ins) => (
                <div key={ins.id} className="rounded-lg bg-slate-50 border border-slate-200 p-4">
                  <div className="text-xs font-semibold text-blue-700">{ins.category}</div>
                  <div className="mt-1 text-sm font-bold text-slate-900">{ins.title}</div>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{ins.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Section 4: Report Charts with Individual PNG Downloads */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-slate-900">4. Report Visualizations (Individual PNG Downloads)</h3>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[
                { ref: chart1Ref, cfg: c1Config, fname: 'report_histogram.png' },
                { ref: chart2Ref, cfg: c2Config, fname: 'report_comparison.png' },
                { ref: chart3Ref, cfg: c3Config, fname: 'report_heatmap.png' },
              ].map((item, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <ChartCanvas dataset={dataset} config={item.cfg} svgRef={item.ref} compact />
                  <p className="text-xs text-slate-600">{computeChartTakeaway(dataset, item.cfg)}</p>
                  <button
                    onClick={() => {
                      if (item.ref.current) {
                        downloadSvgAsPng(item.ref.current, item.fname, 2.5);
                      }
                    }}
                    className="w-full py-1.5 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PNG</span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Editable Final Conclusion */}
          <div className="space-y-2">
            <label className="block text-sm font-bold text-slate-900">
              5. Final Analytical Conclusion (Included in PDF)
            </label>
            <textarea
              rows={3}
              value={activeConclusion}
              onChange={(e) => setConclusionText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3 text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
