import React from 'react';

export const AboutPage: React.FC = () => {
  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-slate-900">About InsightForge</h1>
        <p className="mt-2 text-base text-slate-600 leading-relaxed">
          InsightForge – Smart Data Visualization & Analytics Platform converts raw CSV datasets
          into verifiable statistical summaries, exploratory graphics, and executive analytical reports.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">01. Project Overview & Problem Statement</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Analysts and business teams frequently receive raw CSV exports containing missing customer
            identifiers, duplicate entries, cancelled transactions, and extreme outliers. Turning
            these raw sheets into trustworthy conclusions typically requires writing repetitive
            scripts for cleaning, exploratory analysis, plotting, and reporting.
          </p>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-2.5">
          <h2 className="text-base font-bold text-slate-900">02. Proposed Solution</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            InsightForge unifies ingestion, non-destructive preprocessing, statistical profiling,
            ten core visualization types, Pearson correlation intelligence, automated insight
            synthesis, and e-commerce revenue analytics inside a single cohesive SaaS workspace with
            one-click PDF, PNG, and CSV export.
          </p>
        </div>
      </div>

      <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <h2 className="text-base font-bold text-slate-900">03. Architecture & Technology Stack</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div>
            <div className="font-semibold text-slate-900">Live Web Platform</div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              React 19, TypeScript, Tailwind CSS, Express.js session API, high-DPI SVG/Canvas
              rendering, PapaParse CSV engine, and jsPDF report generator.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900">Python & Streamlit Suite</div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              Modular Python 3.10+ reference implementation in{' '}
              <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">insightforge/</code>{' '}
              powered by Pandas, NumPy, Matplotlib, Seaborn, Plotly, and Scikit-learn.
            </p>
          </div>
          <div>
            <div className="font-semibold text-slate-900">Statistical Rigor</div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              1.5×IQR outlier detection, Pearson correlation matrices, OLS linear trendlines,
              Gaussian KDE density curves, and invoice-level transaction aggregation.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">04. Analytical Workflow</h2>
          <ol className="space-y-2 text-sm text-slate-600 list-decimal list-inside">
            <li>Upload CSV data or select the UCI Online Retail / Seaborn Tips benchmark dataset.</li>
            <li>Audit missing values, duplicates, and IQR fences via a transparent Data Quality Score.</li>
            <li>Preview and apply non-destructive cleaning operations without overwriting raw data.</li>
            <li>Explore univariate, bivariate, and multivariate charts in the Visualization Studio.</li>
            <li>Review Insight Intelligence findings and export 150+ DPI PNGs and PDF reports.</li>
          </ol>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900">05. Applications & Future Enhancements</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Designed for retail sales intelligence, customer cohort audits, operational KPI tracking,
            and academic data science demonstrations. Planned extensions include automated K-Means
            customer RFM segmentation, seasonal time-series forecasting, and multi-sheet Excel
            ingestion.
          </p>
        </div>
      </div>
    </div>
  );
};
