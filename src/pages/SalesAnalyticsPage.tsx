import React, { useEffect, useMemo, useState } from 'react';
import { Info } from 'lucide-react';
import { ChartCanvas } from '../components/charts/ChartCanvas';
import { parseAndProfileCSV } from '../lib/analytics/dataLoader';
import { computeSalesAnalytics } from '../lib/analytics/salesAnalysis';
import { ChartConfig, DatasetState, SalesFilterState } from '../lib/analytics/types';

interface SalesAnalyticsPageProps {
  dataset: DatasetState | null;
  onLoadRetailDemo: () => Promise<void>;
}

export const SalesAnalyticsPage: React.FC<SalesAnalyticsPageProps> = ({
  dataset,
  onLoadRetailDemo,
}) => {
  const [filters, setFilters] = useState<SalesFilterState>({
    startDate: '',
    endDate: '',
    countries: [],
    products: [],
    excludeCancelled: true,
  });

  useEffect(() => {
    setFilters({
      startDate: '',
      endDate: '',
      countries: [],
      products: [],
      excludeCancelled: true,
    });
  }, [dataset?.id]);

  const summary = useMemo(
    () => (dataset ? computeSalesAnalytics(dataset, filters) : null),
    [dataset, filters]
  );

  // Build synthetic mini-datasets for clean ChartCanvas rendering of aggregated sales summaries
  const monthlyDataset = useMemo(() => {
    if (!summary || summary.monthlyTrend.length === 0) return null;
    const csv = [
      'Month,Revenue,Orders,AOV',
      ...summary.monthlyTrend.map((m) => `${m.month},${m.revenue},${m.orders},${m.aov}`),
    ].join('\n');
    return parseAndProfileCSV(csv, { id: 'monthly-agg', name: 'Monthly Sales', source: 'upload' });
  }, [summary]);

  const topProductsDataset = useMemo(() => {
    if (!summary || summary.topProducts.length === 0) return null;
    const csv = [
      'Product,Revenue,Quantity,Orders',
      ...summary.topProducts.map(
        (p) => `"${p.name.replace(/"/g, '""')}",${p.revenue},${p.quantity},${p.orders}`
      ),
    ].join('\n');
    return parseAndProfileCSV(csv, { id: 'top-prod', name: 'Top Products', source: 'upload' });
  }, [summary]);

  const countryDataset = useMemo(() => {
    if (!summary || summary.revenueByCountry.length === 0) return null;
    const csv = [
      'Country,Revenue,Orders,SharePct',
      ...summary.revenueByCountry.map(
        (c) => `"${c.country.replace(/"/g, '""')}",${c.revenue},${c.orders},${c.sharePct.toFixed(2)}`
      ),
    ].join('\n');
    return parseAndProfileCSV(csv, { id: 'country-agg', name: 'Country Revenue', source: 'upload' });
  }, [summary]);

  const customerBucketDataset = useMemo(() => {
    if (!summary || summary.customerDistribution.length === 0) return null;
    const csv = [
      'SpendTier,Customers,TotalSpend',
      ...summary.customerDistribution.map(
        (b) => `"${b.bucket}",${b.customers},${b.totalSpend}`
      ),
    ].join('\n');
    return parseAndProfileCSV(csv, { id: 'cust-dist', name: 'Customer Spend Tiers', source: 'upload' });
  }, [summary]);

  if (!dataset || !summary) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900">E-Commerce & Transaction Dataset Required</h2>
        <p className="text-sm text-slate-600 max-w-lg mx-auto">
          The active dataset does not contain transaction revenue columns (Quantity, UnitPrice, or Revenue).
          Load the UCI Online Retail demonstration dataset to explore customer and sales analytics.
        </p>
        <button
          onClick={onLoadRetailDemo}
          className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
        >
          Load UCI Online Retail Dataset
        </button>
      </div>
    );
  }

  const monthlyConfig: ChartConfig = {
    chartType: 'line',
    palette: 'ocean',
    title: 'Monthly Revenue Trend',
    xLabel: 'Month',
    yLabel: 'Revenue ($)',
    xCol: 'Month',
    yCol: 'Revenue',
    colorCol: '',
    bins: 12,
    topN: 12,
    sortOrder: 'alpha',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 420,
  };

  const productConfig: ChartConfig = {
    chartType: 'bar',
    palette: 'cyan',
    title: 'Top 10 Revenue-Generating Products',
    xLabel: 'Product Description',
    yLabel: 'Revenue ($)',
    xCol: 'Product',
    yCol: 'Revenue',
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

  const countryConfig: ChartConfig = {
    chartType: 'bar',
    palette: 'violet',
    title: 'Revenue by Country / Market',
    xLabel: 'Country',
    yLabel: 'Revenue ($)',
    xCol: 'Country',
    yCol: 'Revenue',
    colorCol: '',
    bins: 10,
    topN: 10,
    sortOrder: 'desc',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 420,
  };

  const custConfig: ChartConfig = {
    chartType: 'bar',
    palette: 'emerald',
    title: 'Customer Purchase Spend Distribution',
    xLabel: 'Cumulative Spend Tier',
    yLabel: 'Number of Customers',
    xCol: 'SpendTier',
    yCol: 'Customers',
    colorCol: '',
    bins: 10,
    topN: 6,
    sortOrder: 'alpha',
    aggregation: 'sum',
    showTrendline: false,
    showMeanMedian: false,
    aspectWidth: 760,
    aspectHeight: 420,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Advanced Customer & Sales Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Invoice-level transaction aggregation, regional revenue performance, product rankings, and buyer cohort patterns.
          </p>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 bg-white border border-slate-200 px-3.5 py-2 rounded-lg cursor-pointer">
          <input
            type="checkbox"
            checked={filters.excludeCancelled}
            onChange={(e) => setFilters((f) => ({ ...f, excludeCancelled: e.target.checked }))}
          />
          <span>Exclude Cancelled Invoices (&apos;C&apos;) & Returns</span>
        </label>
      </div>

      {/* Transparent Returns Handling Disclosure */}
      <div className="rounded-xl bg-slate-900 text-slate-200 p-4 text-xs flex items-start gap-3">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold text-white">Cancelled Invoices & Returns Accounting:</span>{' '}
          {summary.cancelledTransactions.toLocaleString()} cancelled/credit invoices (negative quantities totaling{' '}
          <span className="font-mono text-cyan-300">
            ${summary.returnedRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </span>
          ) were identified.{' '}
          {filters.excludeCancelled
            ? 'Currently excluded from net KPIs so Average Order Value reflects completed purchases.'
            : 'Currently netted against gross revenue ($' +
              summary.grossRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 }) +
              ' gross).'}
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl bg-white border border-slate-200 p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
          <input
            type="date"
            value={filters.startDate}
            min={summary.minDate}
            max={summary.maxDate}
            onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
          <input
            type="date"
            value={filters.endDate}
            min={summary.minDate}
            max={summary.maxDate}
            onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))}
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Country Filter</label>
          <select
            value={filters.countries[0] ?? ''}
            onChange={(e) =>
              setFilters((f) => ({ ...f, countries: e.target.value ? [e.target.value] : [] }))
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Countries ({summary.availableCountries.length})</option>
            {summary.availableCountries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product Filter</label>
          <select
            value={filters.products[0] ?? ''}
            onChange={(e) =>
              setFilters((f) => ({ ...f, products: e.target.value ? [e.target.value] : [] }))
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
          >
            <option value="">All Products ({summary.availableProducts.length})</option>
            {summary.availableProducts.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Business KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Total Revenue</div>
          <div className="mt-1 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            ${summary.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalUnitsSold.toLocaleString()} net units sold
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Total Transactions</div>
          <div className="mt-1 text-2xl font-bold text-blue-700 font-mono tabular-nums">
            {summary.totalTransactions.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Unique invoice records
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Average Order Value (AOV)</div>
          <div className="mt-1 text-2xl font-bold text-cyan-700 font-mono tabular-nums">
            ${summary.averageOrderValue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Aggregated at invoice level
          </div>
        </div>

        <div className="rounded-xl bg-white border border-slate-200 p-5">
          <div className="text-xs text-slate-500">Unique Customers</div>
          <div className="mt-1 text-2xl font-bold text-violet-700 font-mono tabular-nums">
            {summary.totalCustomers.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Top 20% generate {summary.topCustomerSharePct.toFixed(1)}% of revenue
          </div>
        </div>
      </div>

      {/* Primary Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {monthlyDataset && (
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <ChartCanvas dataset={monthlyDataset} config={monthlyConfig} />
            <p className="text-xs text-slate-600 font-medium">
              Takeaway: Monthly sales track across {summary.monthlyTrend.length} active months, identifying peak demand periods and order-volume shifts.
            </p>
          </div>
        )}

        {topProductsDataset && (
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <ChartCanvas dataset={topProductsDataset} config={productConfig} />
            <p className="text-xs text-slate-600 font-medium">
              Takeaway: Top product &apos;{summary.topProducts[0]?.name}&apos; generated $
              {summary.topProducts[0]?.revenue.toLocaleString()} across{' '}
              {summary.topProducts[0]?.orders.toLocaleString()} orders.
            </p>
          </div>
        )}

        {countryDataset && (
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <ChartCanvas dataset={countryDataset} config={countryConfig} />
            <p className="text-xs text-slate-600 font-medium">
              Takeaway: &apos;{summary.revenueByCountry[0]?.country}&apos; accounts for{' '}
              {summary.revenueByCountry[0]?.sharePct.toFixed(1)}% of filtered revenue.
            </p>
          </div>
        )}

        {customerBucketDataset && (
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3">
            <ChartCanvas dataset={customerBucketDataset} config={custConfig} />
            <p className="text-xs text-slate-600 font-medium">
              Takeaway: Top 20% of buyers contribute {summary.topCustomerSharePct.toFixed(1)}% of total customer spend, illustrating wholesale concentration.
            </p>
          </div>
        )}
      </div>

      {/* Seasonal & Quarterly Performance Table */}
      {summary.seasonalPerformance.length > 0 && (
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-sm font-bold text-slate-900">Seasonal & Quarterly Performance Comparison</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="px-4 py-2.5 font-semibold">Quarter</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Revenue</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Orders</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Average Order Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.seasonalPerformance.map((q) => (
                  <tr key={q.quarter}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{q.quarter}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      ${q.revenue.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">{q.orders.toLocaleString()}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                      ${q.aov.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
