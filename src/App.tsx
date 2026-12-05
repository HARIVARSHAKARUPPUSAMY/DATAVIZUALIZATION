import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Database,
  FileText,
  Home,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { parseAndProfileCSV } from './lib/analytics/dataLoader';
import { CleaningSummary, DatasetState } from './lib/analytics/types';
import { AboutPage } from './pages/AboutPage';
import { CleaningPage } from './pages/CleaningPage';
import { DashboardPage } from './pages/DashboardPage';
import { EdaPage } from './pages/EdaPage';
import { HomePage, PageId } from './pages/HomePage';
import { InsightsPage } from './pages/InsightsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SalesAnalyticsPage } from './pages/SalesAnalyticsPage';
import { UploadPage } from './pages/UploadPage';
import { VisualizationPage } from './pages/VisualizationPage';

const NAV_ITEMS: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Landing Home', icon: Home },
  { id: 'upload', label: 'Dataset Upload', icon: Upload },
  { id: 'cleaning', label: 'Data Cleaning', icon: ShieldCheck },
  { id: 'eda', label: 'Exploratory EDA', icon: Database },
  { id: 'studio', label: 'Visualization Studio', icon: BarChart3 },
  { id: 'insights', label: 'Insight Intelligence', icon: Sparkles },
  { id: 'sales', label: 'Customer & Sales', icon: TrendingUp },
  { id: 'dashboard', label: 'Analytics Dashboard', icon: LayoutDashboard },
  { id: 'reports', label: 'Reports & Export', icon: FileText },
  { id: 'about', label: 'About InsightForge', icon: BookOpen },
];

function getOrCreateSessionId(): string {
  const existing = sessionStorage.getItem('insightforge_session_id');
  if (existing && existing.length >= 8) return existing;
  const created = `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`;
  sessionStorage.setItem('insightforge_session_id', created);
  return created;
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [rawDataset, setRawDataset] = useState<DatasetState | null>(null);
  const [activeDataset, setActiveDataset] = useState<DatasetState | null>(null);
  const [cleaningSummary, setCleaningSummary] = useState<CleaningSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const loadDemoDataset = useCallback(
    async (which: 'online-retail' | 'tips', nextPage?: PageId) => {
      setLoading(true);
      setErrorBanner(null);
      try {
        const res = await fetch(`/api/datasets/demo/${which}`);
        if (!res.ok) throw new Error(`Failed to fetch ${which} demonstration dataset.`);
        const payload = await res.json();
        const parsed = parseAndProfileCSV(payload.csvText, {
          id: `${which}-${Date.now()}`,
          name: payload.name,
          source: which === 'online-retail' ? 'demo-retail' : 'demo-tips',
          sizeBytes: payload.sizeBytes,
        });
        setRawDataset(parsed);
        setActiveDataset(parsed);
        setCleaningSummary(null);
        if (nextPage) setCurrentPage(nextPage);
      } catch (err) {
        setErrorBanner(err instanceof Error ? err.message : 'Unable to load demonstration dataset.');
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const handleUploadCsvText = useCallback(
    async (csvText: string, filename: string, sizeBytes: number) => {
      setLoading(true);
      setErrorBanner(null);
      try {
        const parsed = parseAndProfileCSV(csvText, {
          id: `upload-${Date.now()}`,
          name: filename,
          source: 'upload',
          sizeBytes,
        });
        // Persist in session backend storage
        const sessionId = getOrCreateSessionId();
        await fetch('/api/session/dataset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId, name: filename, csvText }),
        }).catch(() => undefined);

        setRawDataset(parsed);
        setActiveDataset(parsed);
        setCleaningSummary(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    // Load default UCI Online Retail demo dataset on initial boot
    loadDemoDataset('online-retail');
  }, [loadDemoDataset]);

  const navigate = (page: PageId) => {
    setCurrentPage(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (currentPage === 'home') {
    return (
      <HomePage
        dataset={activeDataset}
        onNavigate={navigate}
        onLoadDemo={loadDemoDataset}
        loadingDemo={loading}
      />
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === currentPage);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#0B1120] text-slate-300 border-r border-slate-800 shrink-0 sticky top-0 h-screen">
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <button
            onClick={() => navigate('home')}
            className="text-lg font-bold tracking-tight text-white flex items-center gap-2.5 cursor-pointer whitespace-nowrap"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="12" width="4" height="9" rx="1" fill="#38BDF8" />
              <rect x="10" y="7" width="4" height="14" rx="1" fill="#3B82F6" />
              <rect x="18" y="3" width="4" height="18" rx="1" fill="#8B5CF6" />
            </svg>
            <span>InsightForge</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Dataset Quick Switcher */}
        <div className="p-4 border-t border-slate-800 space-y-2.5">
          <div className="text-xs font-semibold text-slate-400">Quick Dataset Switch</div>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => loadDemoDataset('online-retail')}
              disabled={loading}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer truncate"
            >
              Online Retail
            </button>
            <button
              onClick={() => loadDemoDataset('tips')}
              disabled={loading}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer truncate"
            >
              Seaborn Tips
            </button>
          </div>
          {activeDataset && (
            <div className="text-xs text-slate-400 truncate">
              {activeDataset.name} · {activeDataset.rows.length.toLocaleString()} rows
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 bg-[#0B1120] text-slate-200 flex flex-col h-full z-10">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <span className="text-base font-bold text-white">InsightForge</span>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = currentPage === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      active ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Workspace Top Header */}
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 truncate">
              <button
                onClick={() => navigate('home')}
                className="font-semibold text-slate-800 hover:text-blue-700 cursor-pointer whitespace-nowrap"
              >
                InsightForge
              </button>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-slate-900 truncate">
                {currentNav?.label ?? 'Workspace'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {activeDataset && (
              <div className="hidden md:flex items-center gap-2 text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{activeDataset.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeDataset.rows.length.toLocaleString()} × {activeDataset.columns.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-blue-700 font-semibold">
                  Quality {activeDataset.quality.overallScore}/100
                </span>
              </div>
            )}
            <button
              onClick={() => navigate('upload')}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Upload CSV
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {errorBanner && (
            <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorBanner}
            </div>
          )}

          {currentPage === 'upload' && (
            <UploadPage
              dataset={activeDataset}
              onUploadCsvText={handleUploadCsvText}
              onLoadDemo={loadDemoDataset}
              onNavigate={navigate}
              loading={loading}
            />
          )}

          {currentPage === 'cleaning' && (
            <CleaningPage
              rawDataset={rawDataset}
              activeDataset={activeDataset}
              lastSummary={cleaningSummary}
              onApplyCleaned={(cleaned, summary) => {
                setActiveDataset(cleaned);
                setCleaningSummary(summary);
              }}
              onResetToOriginal={() => {
                setActiveDataset(rawDataset);
                setCleaningSummary(null);
              }}
            />
          )}

          {currentPage === 'eda' && <EdaPage dataset={activeDataset} />}

          {currentPage === 'studio' && <VisualizationPage dataset={activeDataset} />}

          {currentPage === 'insights' && <InsightsPage dataset={activeDataset} />}

          {currentPage === 'sales' && (
            <SalesAnalyticsPage
              dataset={activeDataset}
              onLoadRetailDemo={() => loadDemoDataset('online-retail')}
            />
          )}

          {currentPage === 'dashboard' && <DashboardPage dataset={activeDataset} />}

          {currentPage === 'reports' && (
            <ReportsPage dataset={activeDataset} cleaningSummary={cleaningSummary} />
          )}

          {currentPage === 'about' && <AboutPage />}
        </main>
      </div>
    </div>
  );
}
