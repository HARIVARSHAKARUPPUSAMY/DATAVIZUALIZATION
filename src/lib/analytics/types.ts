export type ColumnKind = 'numeric' | 'categorical' | 'datetime';

export type DataRow = Record<string, string | number | null>;

export interface ColumnProfile {
  name: string;
  kind: ColumnKind;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  invalidNumericCount: number;
  sampleValues: string[];
  // Numeric metrics
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  stdDev?: number;
  q1?: number;
  q3?: number;
  iqr?: number;
  lowerFence?: number;
  upperFence?: number;
  outlierCount?: number;
  skewness?: number;
  // Categorical metrics
  topValues?: { value: string; count: number; pct: number }[];
}

export interface DataQualityBreakdown {
  overallScore: number; // 0 - 100
  completenessScore: number; // /40
  uniquenessScore: number; // /25
  consistencyScore: number; // /20
  outlierStabilityScore: number; // /15
  grade: 'Excellent' | 'Good' | 'Fair' | 'Needs Cleaning';
  explanation: string[];
}

export interface DatasetState {
  id: string;
  name: string;
  source: 'demo-retail' | 'demo-tips' | 'upload';
  sizeBytes: number;
  columns: string[];
  rows: DataRow[];
  profiles: ColumnProfile[];
  duplicateRowCount: number;
  totalMissingCells: number;
  quality: DataQualityBreakdown;
  hasDerivedRevenue: boolean;
  isTransactionDataset: boolean;
  loadedAt: string;
}

export type MissingValueStrategy =
  | 'keep'
  | 'drop_rows'
  | 'fill_mean'
  | 'fill_median'
  | 'fill_mode_unknown';

export type OutlierStrategy = 'keep' | 'cap_iqr' | 'remove_iqr';

export interface CleaningOptions {
  removeDuplicates: boolean;
  missingStrategy: MissingValueStrategy;
  outlierStrategy: OutlierStrategy;
  excludeCancelledAndReturns: boolean;
  excludeZeroOrNegativePrice: boolean;
  selectedNumericCols: string[];
  selectedCategoricalCols: string[];
}

export interface CleaningSummary {
  originalRows: number;
  cleanedRows: number;
  duplicatesRemoved: number;
  missingCellsHandled: number;
  rowsDroppedForMissing: number;
  outliersAffected: number;
  cancelledOrReturnsRemoved: number;
  invalidPriceRemoved: number;
  operationsApplied: string[];
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  r: number;
  absR: number;
  strength: 'Very Strong' | 'Strong' | 'Moderate' | 'Weak' | 'Negligible';
  direction: 'Positive' | 'Negative';
}

export interface CorrelationResult {
  columns: string[];
  matrix: number[][];
  pairs: CorrelationPair[];
  strongestPositive: CorrelationPair | null;
  strongestNegative: CorrelationPair | null;
}

export interface InsightItem {
  id: string;
  category:
    | 'Key Finding'
    | 'Distribution'
    | 'Correlation'
    | 'Outliers'
    | 'Category Pattern'
    | 'Recommendation'
    | 'Data Quality';
  title: string;
  detail: string;
  metricHighlight?: string;
  causationNote?: string;
}

export interface ChartRecommendation {
  chartType: ChartType;
  title: string;
  reason: string;
  xCol?: string;
  yCol?: string;
  colorCol?: string;
}

export type ChartType =
  | 'histogram'
  | 'bar'
  | 'scatter'
  | 'box'
  | 'heatmap'
  | 'line'
  | 'countplot'
  | 'violin'
  | 'pairplot'
  | 'distribution';

export type PaletteId = 'ocean' | 'cyan' | 'violet' | 'emerald' | 'amber';

export interface ChartConfig {
  chartType: ChartType;
  palette: PaletteId;
  title: string;
  xLabel: string;
  yLabel: string;
  xCol: string;
  yCol: string;
  colorCol: string;
  bins: number;
  topN: number;
  sortOrder: 'desc' | 'asc' | 'alpha';
  aggregation: 'count' | 'sum' | 'mean' | 'median';
  showTrendline: boolean;
  showMeanMedian: boolean;
  aspectWidth: number;
  aspectHeight: number;
}

export interface SalesFilterState {
  startDate: string;
  endDate: string;
  countries: string[];
  products: string[];
  excludeCancelled: boolean;
}

export interface SalesAnalyticsSummary {
  totalRevenue: number;
  grossRevenue: number;
  returnedRevenue: number;
  totalTransactions: number;
  cancelledTransactions: number;
  averageOrderValue: number;
  totalCustomers: number;
  totalUnitsSold: number;
  topProducts: { name: string; revenue: number; quantity: number; orders: number }[];
  revenueByCountry: { country: string; revenue: number; orders: number; sharePct: number }[];
  monthlyTrend: { month: string; revenue: number; orders: number; aov: number }[];
  seasonalPerformance: { quarter: string; revenue: number; orders: number; aov: number }[];
  customerDistribution: { bucket: string; customers: number; totalSpend: number }[];
  topCustomerSharePct: number;
  orderValueDistribution: number[];
  availableCountries: string[];
  availableProducts: string[];
  minDate: string;
  maxDate: string;
}
