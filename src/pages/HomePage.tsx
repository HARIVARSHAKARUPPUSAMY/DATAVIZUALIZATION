import React from 'react';
import {
  ArrowRight,
  BarChart3,
  Database,
  FileSpreadsheet,
  Layers,
  LineChart,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { ChartCanvas } from '../components/charts/ChartCanvas';
import { DatasetState } from '../lib/analytics/types';

export type PageId =
  | 'home'
  | 'upload'
  | 'cleaning'
  | 'eda'
  | 'studio'
  | 'insights'
  | 'sales'
  | 'dashboard'
  | 'reports'
  | 'about';

interface HomePageProps {
  dataset: DatasetState | null;
  onNavigate: (page: PageId) => void;
  onLoadDemo: (which: 'online-retail' | 'tips', nextPage?: PageId) => Promise<void>;
  loadingDemo: boolean;
}

export const HomePage: React.FC<HomePageProps> = ({
  dataset,
  onNavigate,
  onLoadDemo,
  loadingDemo,
}) => {
  const previewConfig = React.useMemo(() => {
    if (!dataset) return null;
    const catCol =
      dataset.profiles.find((p) => p.name.toLowerCase() === 'country')?.name ??
      dataset.profiles.find((p) => p.kind === 'categorical' && p.uniqueCount <= 30)?.name ??
      '';
    const numCol =
      dataset.profiles.find((p) => p.name.toLowerCase() === 'revenue')?.name ??
      dataset.profiles.find((p) => p.kind === 'numeric')?.name ??
      '';
    if (!catCol || !numCol) return null;
    return {
      chartType: 'bar' as const,
      palette: 'ocean' as const,
      title: `Top ${catCol} Segments by ${numCol}`,
      xLabel: catCol,
      yLabel: `Total ${numCol}`,
      xCol: catCol,
      yCol: numCol,
      colorCol: '',
      bins: 14,
      topN: 6,
      sortOrder: 'desc' as const,
      aggregation: 'sum' as const,
      showTrendline: false,
      showMeanMedian: true,
      aspectWidth: 720,
      aspectHeight: 380,
    };
  }, [dataset]);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-[#0B1120]/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <button
            onClick={() => onNavigate('home')}
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 flex items-center gap-2.5 cursor-pointer"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="12" width="4" height="9" rx="1" fill="#38BDF8" />
              <rect x="10" y="7" width="4" height="14" rx="1" fill="#3B82F6" />
              <rect x="18" y="3" width="4" height="18" rx="1" fill="#8B5CF6" />
            </svg>
            <span>InsightForge</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a href="#top" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <button
              onClick={() => onNavigate('about')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              About
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              onClick={() => onNavigate('dashboard')}
              className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="bg-[#0B1120] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-22 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <p className="text-sm font-medium text-cyan-400 tracking-wide">
              InsightForge Analytics Suite
            </p>
            <h1
              className="font-display font-bold tracking-tight text-white leading-[1.12]"
              style={{ fontSize: 'clamp(2.25rem, 4vw, 3.5rem)', textWrap: 'balance' }}
            >
              Turn Raw Data Into Powerful Insights
            </h1>
            <p className="text-base lg:text-lg text-slate-300 leading-relaxed max-w-xl">
              Explore your data, discover hidden patterns and transform complex information into
              meaningful visual stories.
            </p>

            {/* Three required primary actions */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onLoadDemo('online-retail', 'dashboard')}
                disabled={loadingDemo}
                className="px-5 py-3 text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60"
              >
                <Database className="w-4 h-4" />
                <span>Explore Demo Dataset</span>
              </button>

              <button
                onClick={() => onNavigate('upload')}
                className="px-5 py-3 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>Upload Your Dataset</span>
              </button>

              <button
                onClick={() => onNavigate('dashboard')}
                className="px-5 py-3 text-sm font-semibold bg-transparent hover:bg-slate-800/80 text-slate-200 border border-slate-700 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 text-violet-400" />
                <span>Open Analytics Dashboard</span>
              </button>
            </div>

            {dataset && (
              <div className="pt-2 text-xs text-slate-400 flex flex-wrap items-center gap-2">
                <span>Active dataset: {dataset.name}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono text-slate-300">
                  {dataset.rows.length.toLocaleString()} rows
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono text-slate-300">
                  {dataset.columns.length} columns
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums font-mono text-cyan-300">
                  Quality {dataset.quality.overallScore}/100
                </span>
              </div>
            )}
          </div>

          {/* Live Analytics Dashboard Preview */}
          <div className="lg:col-span-6">
            <div className="rounded-xl bg-slate-900 border border-slate-800 p-5 shadow-2xl">
              <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
                <div>
                  <h2 className="text-sm font-semibold text-white">
                    Live Analytics Preview
                  </h2>
                  <p className="text-xs text-slate-400">
                    {dataset ? `${dataset.name} · Computed in real time` : 'Loading demonstration dataset'}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate('studio')}
                  className="text-xs font-medium text-cyan-400 hover:text-cyan-300 flex items-center gap-1 cursor-pointer"
                >
                  <span>Open Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {dataset && previewConfig ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                      <div className="text-xs text-slate-400">Records</div>
                      <div className="mt-1 text-lg font-bold text-white tabular-nums font-mono">
                        {dataset.rows.length.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                      <div className="text-xs text-slate-400">Variables</div>
                      <div className="mt-1 text-lg font-bold text-cyan-300 tabular-nums font-mono">
                        {dataset.columns.length}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3">
                      <div className="text-xs text-slate-400">Quality Score</div>
                      <div className="mt-1 text-lg font-bold text-violet-300 tabular-nums font-mono">
                        {dataset.quality.overallScore}/100
                      </div>
                    </div>
                  </div>
                  <div className="rounded-lg overflow-hidden border border-slate-800 bg-white">
                    <ChartCanvas dataset={dataset} config={previewConfig} compact />
                  </div>
                </div>
              ) : (
                <div className="h-72 flex items-center justify-center text-sm text-slate-400">
                  Preparing analytics preview...
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities / Features Bento */}
      <section id="features" className="max-w-7xl mx-auto px-6 py-20">
        <div className="max-w-2xl mb-12">
          <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
            End-to-End Statistical & Business Intelligence
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Every view calculates real distributions, correlations, outliers, and segment rankings
            directly from your uploaded CSV or the built-in UCI Online Retail dataset.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-blue-700 font-semibold text-sm mb-3">
                <LineChart className="w-4 h-4" />
                <span>01. Visualization Studio & Correlation Intelligence</span>
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Ten Publication-Ready Statistical Charts with Instant Customization
              </h3>
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
                Build Histograms with mean and median reference lines, Bar Charts, Scatter Plots with
                OLS trendlines, IQR Box Plots, Annotated Pearson Correlation Heatmaps, Violin Plots,
                Pair Matrices, and Distribution KDE curves. Export any chart at 150+ DPI PNG.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>Histogram · Box · Scatter · Heatmap · Violin · Pair Plot</span>
              <button
                onClick={() => onNavigate('studio')}
                className="font-semibold text-blue-700 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
              >
                <span>Launch Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-cyan-700 font-semibold text-sm mb-3">
                <ShieldCheck className="w-4 h-4" />
                <span>02. Non-Destructive Cleaning</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Preview Before Modifying Data
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Detect missing cells, exact duplicates, invalid numeric entries, cancelled invoices,
                and 1.5×IQR outliers. Inspect diffs before applying and download cleaned CSVs.
              </p>
            </div>
            <button
              onClick={() => onNavigate('cleaning')}
              className="mt-6 text-xs font-semibold text-cyan-700 hover:text-cyan-800 flex items-center gap-1 cursor-pointer"
            >
              <span>Open Data Cleaning</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-violet-700 font-semibold text-sm mb-3">
                <Sparkles className="w-4 h-4" />
                <span>03. Insight Intelligence</span>
              </div>
              <h3 className="text-lg font-bold text-slate-900">
                Automated Analytical Findings
              </h3>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Generates plain-language findings from real computed metrics—highlighting Pareto
                concentration, seasonal peaks, skewness, and correlation-vs-causation boundaries.
              </p>
            </div>
            <button
              onClick={() => onNavigate('insights')}
              className="mt-6 text-xs font-semibold text-violet-700 hover:text-violet-800 flex items-center gap-1 cursor-pointer"
            >
              <span>View Insights</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-900 text-white p-7 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-cyan-400 font-semibold text-sm mb-3">
                <Layers className="w-4 h-4" />
                <span>04. Customer, Sales & Executive Reporting</span>
              </div>
              <h3 className="text-xl font-bold text-white">
                E-Commerce Transaction Intelligence & PDF Report Generation
              </h3>
              <p className="mt-2.5 text-sm text-slate-300 leading-relaxed max-w-2xl">
                Aggregates invoice-level transactions to compute Average Order Value, monthly
                seasonality, top products, country revenue share, and customer spend tiers—then
                compiles charts and takeaways into a downloadable PDF report.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-800 flex flex-wrap gap-6 text-xs">
              <button
                onClick={() => onNavigate('sales')}
                className="font-semibold text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer"
              >
                <span>Customer & Sales Analytics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="font-semibold text-violet-300 hover:text-violet-200 flex items-center gap-1 cursor-pointer"
              >
                <span>Export PDF & PNG Reports</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-slate-50 border-t border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl lg:text-3xl font-bold tracking-tight text-slate-900">
              How InsightForge Works
            </h2>
            <p className="mt-2.5 text-base text-slate-600">
              A structured four-stage workflow from raw CSV ingestion to executive storytelling.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              {
                num: '01. Upload & Profile',
                desc: 'Ingest CSV files up to 25 MB or load the UCI Online Retail and Seaborn Tips datasets with instant schema and quality scoring.',
              },
              {
                num: '02. Clean & Validate',
                desc: 'Preview duplicate removal, missing value imputation, cancelled invoice filtering, and IQR outlier handling before applying.',
              },
              {
                num: '03. Explore & Visualize',
                desc: 'Run summary statistics, correlation heatmaps, scatter trendlines, box plots, and interactive 2×2 analytics dashboards.',
              },
              {
                num: '04. Synthesize & Export',
                desc: 'Review automated Insight Intelligence findings and export high-DPI PNG charts, cleaned CSVs, and complete PDF reports.',
              },
            ].map((step) => (
              <div key={step.num} className="rounded-xl bg-white border border-slate-200 p-6">
                <div className="text-sm font-bold text-blue-700 font-display">{step.num}</div>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0B1120] text-slate-400">
        <div className="max-w-7xl mx-auto px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4 text-sm">
          <div className="flex items-center gap-2 text-white font-semibold">
            <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
            <span>InsightForge – Smart Data Visualization & Analytics Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <button onClick={() => onNavigate('upload')} className="hover:text-white cursor-pointer">
              Upload Data
            </button>
            <button onClick={() => onNavigate('dashboard')} className="hover:text-white cursor-pointer">
              Dashboard
            </button>
            <button onClick={() => onNavigate('reports')} className="hover:text-white cursor-pointer">
              Reports
            </button>
            <button onClick={() => onNavigate('about')} className="hover:text-white cursor-pointer">
              About
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
