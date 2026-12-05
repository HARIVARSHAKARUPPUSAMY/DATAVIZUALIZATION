import { computeCorrelationMatrix } from './correlation';
import { ChartRecommendation, DatasetState, InsightItem } from './types';

export function generateInsights(dataset: DatasetState): InsightItem[] {
  const insights: InsightItem[] = [];
  const numericProfiles = dataset.profiles.filter((p) => p.kind === 'numeric');
  const categoricalProfiles = dataset.profiles.filter((p) => p.kind === 'categorical');
  const datetimeProfiles = dataset.profiles.filter((p) => p.kind === 'datetime');

  // 1. Key dataset scale & quality finding
  insights.push({
    id: 'dataset-overview',
    category: 'Key Finding',
    title: `Dataset spans ${dataset.rows.length.toLocaleString()} records across ${dataset.columns.length} fields`,
    detail: `Data quality scored ${dataset.quality.overallScore}/100 (${dataset.quality.grade}), with ${dataset.totalMissingCells.toLocaleString()} missing cells and ${dataset.duplicateRowCount.toLocaleString()} duplicate records detected.`,
    metricHighlight: `${dataset.quality.overallScore}/100 Quality`,
  });

  // 2. Category dominance (e.g. Country or Day/Category)
  const meaningfulCat =
    categoricalProfiles.find((c) => !c.name.toLowerCase().includes('id') && !c.name.toLowerCase().includes('invoice') && c.uniqueCount > 1 && c.uniqueCount <= 60) ??
    categoricalProfiles[0];

  if (meaningfulCat && meaningfulCat.topValues && meaningfulCat.topValues.length >= 2) {
    const top3 = meaningfulCat.topValues.slice(0, 3);
    const top3Share = top3.reduce((acc, item) => acc + item.pct, 0);
    const top1 = top3[0];
    insights.push({
      id: 'category-concentration',
      category: 'Category Pattern',
      title: `Top ${top3.length} ${meaningfulCat.name} categories represent ${top3Share.toFixed(1)}% of records`,
      detail: `'${top1.value}' leads '${meaningfulCat.name}' with ${top1.count.toLocaleString()} records (${top1.pct.toFixed(1)}%), followed by ${top3.slice(1).map((t) => `'${t.value}' (${t.pct.toFixed(1)}%)`).join(' and ')}.`,
      metricHighlight: `${top3Share.toFixed(1)}% Top-3 Share`,
    });
  }

  // 3. Pareto customer / entity concentration if CustomerID & Revenue exist
  const lowerCols = new Map(dataset.columns.map((c) => [c.toLowerCase(), c]));
  const custCol = lowerCols.get('customerid');
  const revCol = lowerCols.get('revenue') ?? lowerCols.get('total_bill');

  if (custCol && revCol) {
    const spendByCust = new Map<string, number>();
    let totalPosRev = 0;
    for (const row of dataset.rows) {
      const cust = row[custCol];
      const rev = row[revCol];
      if (cust !== null && cust !== '' && typeof rev === 'number' && rev > 0) {
        const key = String(cust);
        spendByCust.set(key, (spendByCust.get(key) ?? 0) + rev);
        totalPosRev += rev;
      }
    }
    if (spendByCust.size >= 5 && totalPosRev > 0) {
      const sortedSpends = Array.from(spendByCust.values()).sort((a, b) => b - a);
      const top20Count = Math.max(1, Math.ceil(sortedSpends.length * 0.2));
      const top20Rev = sortedSpends.slice(0, top20Count).reduce((a, b) => a + b, 0);
      const top20Share = (top20Rev / totalPosRev) * 100;
      insights.push({
        id: 'pareto-customers',
        category: 'Key Finding',
        title: `Top 20% of customers (${top20Count}) drive ${top20Share.toFixed(1)}% of positive ${revCol}`,
        detail: `Across ${spendByCust.size.toLocaleString()} identified customers generating ${totalPosRev.toLocaleString(undefined, { maximumFractionDigits: 2 })} in positive ${revCol}, spending is concentrated among top repeat buyers.`,
        metricHighlight: `${top20Share.toFixed(1)}% Revenue Share`,
      });
    }
  }

  // 4. Temporal trend insight if datetime & numeric target exist
  if (datetimeProfiles.length > 0 && numericProfiles.length > 0) {
    const dtCol = datetimeProfiles[0].name;
    const metricCol = revCol ?? numericProfiles[0].name;
    const monthlyTotals = new Map<string, number>();
    for (const row of dataset.rows) {
      const rawDate = row[dtCol];
      const val = row[metricCol];
      if (!rawDate || typeof val !== 'number') continue;
      const parsed = new Date(String(rawDate));
      if (Number.isNaN(parsed.getTime())) continue;
      const ym = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
      monthlyTotals.set(ym, (monthlyTotals.get(ym) ?? 0) + val);
    }
    if (monthlyTotals.size >= 3) {
      const entries = Array.from(monthlyTotals.entries()).sort((a, b) => a[1] - b[1]);
      const lowest = entries[0];
      const highest = entries[entries.length - 1];
      const avg = entries.reduce((acc, [, v]) => acc + v, 0) / entries.length;
      const liftPct = avg > 0 ? ((highest[1] - avg) / avg) * 100 : 0;
      insights.push({
        id: 'seasonal-peak',
        category: 'Key Finding',
        title: `${metricCol} peaks in ${highest[0]} (+${liftPct.toFixed(1)}% above monthly average)`,
        detail: `Monthly ${metricCol} ranged from ${lowest[1].toLocaleString(undefined, { maximumFractionDigits: 2 })} in ${lowest[0]} to ${highest[1].toLocaleString(undefined, { maximumFractionDigits: 2 })} in ${highest[0]}.`,
        metricHighlight: `Peak: ${highest[0]}`,
      });
    }
  }

  // 5. Correlation intelligence
  const corr = computeCorrelationMatrix(dataset);
  if (corr.strongestPositive && corr.strongestPositive.absR >= 0.25) {
    const p = corr.strongestPositive;
    insights.push({
      id: 'corr-pos',
      category: 'Correlation',
      title: `${p.strength} positive correlation between ${p.colA} and ${p.colB} (r = ${p.r.toFixed(3)})`,
      detail: `As ${p.colA} increases, ${p.colB} tends to increase linearly across observed records.`,
      metricHighlight: `r = +${p.r.toFixed(3)}`,
      causationNote:
        'Statistical note: Correlation measures linear association only and does not prove that one variable causes changes in the other.',
    });
  }
  if (corr.strongestNegative && corr.strongestNegative.absR >= 0.2) {
    const p = corr.strongestNegative;
    insights.push({
      id: 'corr-neg',
      category: 'Correlation',
      title: `${p.strength} inverse relationship between ${p.colA} and ${p.colB} (r = ${p.r.toFixed(3)})`,
      detail: `Higher values of ${p.colA} are associated with lower values of ${p.colB} (Pearson r = ${p.r.toFixed(3)}).`,
      metricHighlight: `r = ${p.r.toFixed(3)}`,
      causationNote:
        'Statistical note: Negative correlation may reflect pricing tiers, bulk discounts, or confounding variables rather than direct causation.',
    });
  }

  // 6. Distribution & skewness insight
  const skewedCol = [...numericProfiles].sort(
    (a, b) => Math.abs(b.skewness ?? 0) - Math.abs(a.skewness ?? 0)
  )[0];
  if (skewedCol && skewedCol.mean !== undefined && skewedCol.median !== undefined) {
    const skew = skewedCol.skewness ?? 0;
    const direction = skew > 0.5 ? 'right-skewed' : skew < -0.5 ? 'left-skewed' : 'approximately symmetric';
    insights.push({
      id: 'distribution-skew',
      category: 'Distribution',
      title: `${skewedCol.name} follows a ${direction} distribution (mean ${skewedCol.mean.toFixed(2)} vs median ${skewedCol.median.toFixed(2)})`,
      detail: `Values span from ${skewedCol.min?.toLocaleString(undefined, { maximumFractionDigits: 2 })} to ${skewedCol.max?.toLocaleString(undefined, { maximumFractionDigits: 2 })} with standard deviation ${skewedCol.stdDev?.toFixed(2)}.`,
      metricHighlight: `Skew = ${skew.toFixed(2)}`,
    });
  }

  // 7. Outlier observation (IQR method)
  const outlierCol = [...numericProfiles].sort(
    (a, b) => (b.outlierCount ?? 0) - (a.outlierCount ?? 0)
  )[0];
  if (outlierCol && (outlierCol.outlierCount ?? 0) > 0) {
    const outPct = ((outlierCol.outlierCount ?? 0) / Math.max(1, outlierCol.nonNullCount)) * 100;
    insights.push({
      id: 'iqr-outliers',
      category: 'Outliers',
      title: `${outlierCol.outlierCount?.toLocaleString()} IQR outliers identified in ${outlierCol.name} (${outPct.toFixed(1)}%)`,
      detail: `Observations fall outside the 1.5×IQR fence [${outlierCol.lowerFence?.toFixed(2)}, ${outlierCol.upperFence?.toFixed(2)}]. Review whether these represent legitimate bulk events or data entry anomalies.`,
      metricHighlight: `${outlierCol.outlierCount} Outliers`,
    });
  }

  // 8. Data-backed recommendations
  if (dataset.totalMissingCells > 0 || dataset.duplicateRowCount > 0) {
    insights.push({
      id: 'rec-cleaning',
      category: 'Recommendation',
      title: 'Standardize records before executive reporting',
      detail: `Resolve ${dataset.duplicateRowCount.toLocaleString()} duplicate rows and ${dataset.totalMissingCells.toLocaleString()} missing cells in Data Cleaning to lift the quality score above 95/100.`,
    });
  }

  if (dataset.isTransactionDataset) {
    const invCol = lowerCols.get('invoiceno');
    const qtyCol = lowerCols.get('quantity');
    const cancelledCount = dataset.rows.filter(
      (r) =>
        (invCol && String(r[invCol] ?? '').toUpperCase().startsWith('C')) ||
        (qtyCol && typeof r[qtyCol] === 'number' && (r[qtyCol] as number) <= 0)
    ).length;

    if (cancelledCount > 0) {
      insights.push({
        id: 'rec-returns',
        category: 'Recommendation',
        title: `Audit ${cancelledCount.toLocaleString()} cancelled/returned line items separately from gross sales`,
        detail: `Separating negative return quantities from fulfilled orders prevents understating Average Order Value and clarifies net vs gross revenue.`,
      });
    }
  }

  return insights;
}

export function recommendCharts(dataset: DatasetState): ChartRecommendation[] {
  const numCols = dataset.profiles.filter((p) => p.kind === 'numeric');
  const catCols = dataset.profiles.filter(
    (p) => p.kind === 'categorical' && p.uniqueCount >= 2 && p.uniqueCount <= 40
  );
  const dtCols = dataset.profiles.filter((p) => p.kind === 'datetime');

  const recs: ChartRecommendation[] = [];

  if (numCols.length >= 1) {
    const target =
      numCols.find((c) => c.name.toLowerCase().includes('revenue') || c.name.toLowerCase().includes('tip')) ??
      numCols[0];
    recs.push({
      chartType: 'histogram',
      title: `Distribution of ${target.name}`,
      reason: `Inspect skewness, spread, and mean-median divergence for continuous variable '${target.name}'.`,
      xCol: target.name,
    });
  }

  if (catCols.length >= 1 && numCols.length >= 1) {
    const cat =
      catCols.find((c) => c.name.toLowerCase().includes('country') || c.name.toLowerCase().includes('day')) ??
      catCols[0];
    const num =
      numCols.find((c) => c.name.toLowerCase().includes('revenue') || c.name.toLowerCase().includes('bill')) ??
      numCols[0];
    recs.push({
      chartType: 'bar',
      title: `${num.name} by ${cat.name}`,
      reason: `Compare top-performing '${cat.name}' segments ranked by aggregated '${num.name}'.`,
      xCol: cat.name,
      yCol: num.name,
    });
  }

  if (numCols.length >= 2) {
    recs.push({
      chartType: 'scatter',
      title: `${numCols[0].name} vs ${numCols[1].name}`,
      reason: `Evaluate linear trend and segment clustering between '${numCols[0].name}' and '${numCols[1].name}'.`,
      xCol: numCols[0].name,
      yCol: numCols[1].name,
      colorCol: catCols[0]?.name,
    });
  }

  if (numCols.length >= 1 && catCols.length >= 1) {
    recs.push({
      chartType: 'box',
      title: `Outlier & Quartile Profile of ${numCols[0].name}`,
      reason: `Surface 1.5×IQR outliers and quartile spread across '${catCols[0].name}'.`,
      xCol: catCols[0].name,
      yCol: numCols[0].name,
    });
  }

  if (numCols.length >= 2) {
    recs.push({
      chartType: 'heatmap',
      title: 'Numeric Variable Correlation Matrix',
      reason: `Quantify pairwise Pearson coefficients across all ${numCols.length} numerical features.`,
    });
  }

  if (dtCols.length >= 1 && numCols.length >= 1) {
    const rev = numCols.find((c) => c.name.toLowerCase().includes('revenue')) ?? numCols[0];
    recs.push({
      chartType: 'line',
      title: `${rev.name} Over Time`,
      reason: `Track monthly temporal trajectory and seasonal peaks using '${dtCols[0].name}'.`,
      xCol: dtCols[0].name,
      yCol: rev.name,
    });
  }

  return recs;
}
