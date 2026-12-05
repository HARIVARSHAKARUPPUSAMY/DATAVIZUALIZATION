import { DatasetState, SalesAnalyticsSummary, SalesFilterState } from './types';

function findCol(columns: string[], candidates: string[]): string | undefined {
  const lowerMap = new Map(columns.map((c) => [c.toLowerCase(), c]));
  for (const cand of candidates) {
    const match = lowerMap.get(cand.toLowerCase());
    if (match) return match;
  }
  return undefined;
}

export function computeSalesAnalytics(
  dataset: DatasetState,
  filters: SalesFilterState
): SalesAnalyticsSummary | null {
  const cols = dataset.columns;
  const invCol = findCol(cols, ['InvoiceNo', 'Invoice', 'OrderID', 'TransactionID']);
  const descCol = findCol(cols, ['Description', 'Product', 'Item', 'StockCode']);
  const qtyCol = findCol(cols, ['Quantity', 'Qty', 'Units']);
  const priceCol = findCol(cols, ['UnitPrice', 'Price', 'Unit_Price']);
  const dateCol = findCol(cols, ['InvoiceDate', 'Date', 'OrderDate', 'Timestamp']);
  const custCol = findCol(cols, ['CustomerID', 'Customer', 'ClientID']);
  const countryCol = findCol(cols, ['Country', 'Region', 'Market']);
  const revCol = findCol(cols, ['Revenue', 'Sales', 'Amount', 'total_bill']);

  if (!revCol && !(qtyCol && priceCol)) {
    return null;
  }

  const countriesSet = new Set<string>();
  const productsSet = new Set<string>();
  let minDate = '';
  let maxDate = '';

  for (const row of dataset.rows) {
    if (countryCol && row[countryCol]) countriesSet.add(String(row[countryCol]));
    if (descCol && row[descCol]) productsSet.add(String(row[descCol]));
    if (dateCol && row[dateCol]) {
      const d = new Date(String(row[dateCol]));
      if (!Number.isNaN(d.getTime())) {
        const iso = d.toISOString().slice(0, 10);
        if (!minDate || iso < minDate) minDate = iso;
        if (!maxDate || iso > maxDate) maxDate = iso;
      }
    }
  }

  let grossRevenue = 0;
  let returnedRevenue = 0;
  let cancelledTransactions = 0;
  let totalUnitsSold = 0;

  const invoiceTotals = new Map<string, number>();
  const invoiceCancelled = new Set<string>();
  const customerTotals = new Map<string, number>();
  const productMap = new Map<string, { revenue: number; quantity: number; invoices: Set<string> }>();
  const countryMap = new Map<string, { revenue: number; invoices: Set<string> }>();
  const monthlyMap = new Map<string, { revenue: number; invoices: Set<string> }>();
  const quarterMap = new Map<string, { revenue: number; invoices: Set<string> }>();

  let rowIdx = 0;
  for (const row of dataset.rows) {
    rowIdx++;
    const countryVal = countryCol ? String(row[countryCol] ?? 'Unspecified') : 'All Markets';
    const productVal = descCol ? String(row[descCol] ?? 'Unspecified') : 'All Items';

    let isoDate = '';
    let ym = '';
    let qtr = '';
    if (dateCol && row[dateCol]) {
      const d = new Date(String(row[dateCol]));
      if (!Number.isNaN(d.getTime())) {
        isoDate = d.toISOString().slice(0, 10);
        ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const qNum = Math.floor(d.getMonth() / 3) + 1;
        qtr = `${d.getFullYear()} Q${qNum}`;
      }
    }

    if (filters.startDate && isoDate && isoDate < filters.startDate) continue;
    if (filters.endDate && isoDate && isoDate > filters.endDate) continue;
    if (filters.countries.length > 0 && !filters.countries.includes(countryVal)) continue;
    if (filters.products.length > 0 && !filters.products.includes(productVal)) continue;

    const invId = invCol ? String(row[invCol] ?? `ROW-${rowIdx}`) : `ROW-${rowIdx}`;
    const qty = qtyCol && typeof row[qtyCol] === 'number' ? (row[qtyCol] as number) : 1;
    const price = priceCol && typeof row[priceCol] === 'number' ? (row[priceCol] as number) : 0;
    const lineRevenue =
      revCol && typeof row[revCol] === 'number' ? (row[revCol] as number) : qty * price;

    const isCancelled =
      invId.toUpperCase().startsWith('C') || qty < 0 || lineRevenue < 0;

    if (isCancelled) {
      invoiceCancelled.add(invId);
      returnedRevenue += Math.abs(lineRevenue);
      if (filters.excludeCancelled) continue;
    } else {
      grossRevenue += lineRevenue;
    }

    totalUnitsSold += qty;

    invoiceTotals.set(invId, (invoiceTotals.get(invId) ?? 0) + lineRevenue);

    if (custCol && row[custCol] !== null && row[custCol] !== '') {
      const custId = String(row[custCol]);
      customerTotals.set(custId, (customerTotals.get(custId) ?? 0) + lineRevenue);
    }

    if (!productMap.has(productVal)) {
      productMap.set(productVal, { revenue: 0, quantity: 0, invoices: new Set() });
    }
    const prodEntry = productMap.get(productVal)!;
    prodEntry.revenue += lineRevenue;
    prodEntry.quantity += qty;
    prodEntry.invoices.add(invId);

    if (!countryMap.has(countryVal)) {
      countryMap.set(countryVal, { revenue: 0, invoices: new Set() });
    }
    const cEntry = countryMap.get(countryVal)!;
    cEntry.revenue += lineRevenue;
    cEntry.invoices.add(invId);

    if (ym) {
      if (!monthlyMap.has(ym)) monthlyMap.set(ym, { revenue: 0, invoices: new Set() });
      const mEntry = monthlyMap.get(ym)!;
      mEntry.revenue += lineRevenue;
      mEntry.invoices.add(invId);
    }

    if (qtr) {
      if (!quarterMap.has(qtr)) quarterMap.set(qtr, { revenue: 0, invoices: new Set() });
      const qEntry = quarterMap.get(qtr)!;
      qEntry.revenue += lineRevenue;
      qEntry.invoices.add(invId);
    }
  }

  cancelledTransactions = invoiceCancelled.size;
  const totalRevenue = filters.excludeCancelled ? grossRevenue : grossRevenue - returnedRevenue;
  const totalTransactions = invoiceTotals.size;
  const orderValues = Array.from(invoiceTotals.values()).filter((v) => v > 0);
  const averageOrderValue =
    orderValues.length > 0
      ? orderValues.reduce((a, b) => a + b, 0) / orderValues.length
      : 0;

  const topProducts = Array.from(productMap.entries())
    .map(([name, val]) => ({
      name,
      revenue: Math.round(val.revenue * 100) / 100,
      quantity: val.quantity,
      orders: val.invoices.size,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 10);

  const revenueByCountry = Array.from(countryMap.entries())
    .map(([country, val]) => ({
      country,
      revenue: Math.round(val.revenue * 100) / 100,
      orders: val.invoices.size,
      sharePct: totalRevenue > 0 ? (val.revenue / totalRevenue) * 100 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 12);

  const monthlyTrend = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, val]) => ({
      month,
      revenue: Math.round(val.revenue * 100) / 100,
      orders: val.invoices.size,
      aov: val.invoices.size > 0 ? Math.round((val.revenue / val.invoices.size) * 100) / 100 : 0,
    }));

  const seasonalPerformance = Array.from(quarterMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([quarter, val]) => ({
      quarter,
      revenue: Math.round(val.revenue * 100) / 100,
      orders: val.invoices.size,
      aov: val.invoices.size > 0 ? Math.round((val.revenue / val.invoices.size) * 100) / 100 : 0,
    }));

  // Customer spend distribution buckets
  const customerSpends = Array.from(customerTotals.values()).filter((v) => v > 0);
  const buckets = [
    { label: '$0 – $100', min: 0, max: 100, customers: 0, totalSpend: 0 },
    { label: '$100 – $500', min: 100, max: 500, customers: 0, totalSpend: 0 },
    { label: '$500 – $1.5k', min: 500, max: 1500, customers: 0, totalSpend: 0 },
    { label: '$1.5k – $5k', min: 1500, max: 5000, customers: 0, totalSpend: 0 },
    { label: '$5k+', min: 5000, max: Infinity, customers: 0, totalSpend: 0 },
  ];
  for (const spend of customerSpends) {
    const b = buckets.find((x) => spend >= x.min && spend < x.max) ?? buckets[buckets.length - 1];
    b.customers++;
    b.totalSpend += spend;
  }

  const sortedCust = [...customerSpends].sort((a, b) => b - a);
  const top20N = Math.max(1, Math.ceil(sortedCust.length * 0.2));
  const sumAllCust = sortedCust.reduce((a, b) => a + b, 0);
  const sumTop20 = sortedCust.slice(0, top20N).reduce((a, b) => a + b, 0);
  const topCustomerSharePct = sumAllCust > 0 ? (sumTop20 / sumAllCust) * 100 : 0;

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    grossRevenue: Math.round(grossRevenue * 100) / 100,
    returnedRevenue: Math.round(returnedRevenue * 100) / 100,
    totalTransactions,
    cancelledTransactions,
    averageOrderValue: Math.round(averageOrderValue * 100) / 100,
    totalCustomers: customerSpends.length,
    totalUnitsSold,
    topProducts,
    revenueByCountry,
    monthlyTrend,
    seasonalPerformance,
    customerDistribution: buckets.map((b) => ({
      bucket: b.label,
      customers: b.customers,
      totalSpend: Math.round(b.totalSpend * 100) / 100,
    })),
    topCustomerSharePct,
    orderValueDistribution: orderValues,
    availableCountries: Array.from(countriesSet).sort(),
    availableProducts: Array.from(productsSet).sort(),
    minDate,
    maxDate,
  };
}
