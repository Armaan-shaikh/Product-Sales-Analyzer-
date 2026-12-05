export type ModuleId =
  | 'import'
  | 'product-info'
  | 'product-sales'
  | 'product-contribution'
  | 'product-concentration'
  | 'product-comparison'
  | 'top-of-store'
  | 'price-discount'
  | 'bundles-basket'
  | 'timing-analysis'
  | 'data-checks';

export interface SchemaValidationResult {
  matchedColumns: string[];
  missingRequired: string[];
  missingOptional: string[];
  extraColumns: string[];
  matchesBaseline: boolean;
  baselineMismatchDetails: string[];
  columnMapping: Record<string, string>;
}

export interface UploadedFileSummary {
  fileId: string;
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  uploadedAt: string;
  rowCount: number;
  orderCount: number;
  storeCount: number;
  productCount: number;
  regions: string[];
  dateRange: { min: string; max: string } | null;
  totalRevenue: number;
  isDuplicate: boolean;
  duplicateReason: string | null;
  schemaValidation: SchemaValidationResult;
  isSample?: boolean;
}

export type JobStatus =
  | 'queued'
  | 'validating'
  | 'parsing'
  | 'aggregating'
  | 'completed'
  | 'failed';

export interface IngestJob {
  jobId: string;
  fileName: string;
  fileSizeBytes: number;
  status: JobStatus;
  progressPct: number;
  rowsProcessed: number;
  message: string;
  error?: string;
  fileSummary?: UploadedFileSummary;
  createdAt: string;
  completedAt?: string;
}

export interface StoreOption {
  storeKey: string;
  storeCode: string;
  storeName: string;
  region: string;
  revenue: number;
  orders: number;
}

export interface WorkspaceOverview {
  hasData: boolean;
  files: UploadedFileSummary[];
  regions: string[];
  stores: StoreOption[];
  categories: string[];
  subCategories: string[];
  brands: string[];
  units: string[];
  dateRange: { min: string; max: string } | null;
  totals: {
    rows: number;
    orders: number;
    stores: number;
    products: number;
    revenue: number;
    quantity: number;
    discount: number;
    voidAmount: number;
    voidCount: number;
    bundleRevenue: number;
  };
  regionSummaries: Array<{
    region: string;
    stores: number;
    products: number;
    orders: number;
    revenue: number;
    quantity: number;
    discount: number;
    voidAmount: number;
  }>;
}

export interface ProductListItem {
  productId: string;
  name: string;
  category: string;
  subCategory: string;
  brand: string;
  unit: string;
  size: string;
  barcode: string;
  hsn: string;
  avgMrp: number;
  totalQuantity: number;
  totalRevenue: number;
  totalDiscount: number;
  discountRatePct: number;
  voidCount: number;
  voidAmount: number;
  orderCount: number;
  storeCount: number;
  avgPricePerUnit: number;
  revenueSharePct: number;
  rankByRevenue: number;
}

export interface ProductDetailResponse {
  product: ProductListItem;
  overallPercentile: number;
  totalCatalogProducts: number;
  totalActiveStores: number;
  storeCoveragePct: number;
  topStore: {
    storeKey: string;
    storeCode: string;
    storeName: string;
    region: string;
    revenue: number;
    quantity: number;
    orders: number;
    discount: number;
  } | null;
  leastStore: {
    storeKey: string;
    storeCode: string;
    storeName: string;
    region: string;
    revenue: number;
    quantity: number;
    orders: number;
    discount: number;
  } | null;
  storeBreakdown: Array<{
    storeKey: string;
    storeCode: string;
    storeName: string;
    region: string;
    revenue: number;
    quantity: number;
    orders: number;
    discount: number;
    voidAmount: number;
    sharePct: number;
  }>;
  regionBreakdown: Array<{
    region: string;
    revenue: number;
    quantity: number;
    orders: number;
    stores: number;
    sharePct: number;
  }>;
  dailyTrend: Array<{
    date: string;
    revenue: number;
    quantity: number;
    orders: number;
  }>;
}

export interface ProductSalesResponse {
  items: ProductListItem[];
  totalMatched: number;
  dailyTrend: Array<{
    date: string;
    revenue: number;
    quantity: number;
    orders: number;
  }>;
  regionComparison: Array<{
    region: string;
    revenue: number;
    quantity: number;
    orders: number;
    avgOrderValue: number;
  }>;
}

export interface ContributionResponse {
  totalRevenue: number;
  totalQuantity: number;
  totalOrders: number;
  scopeLabel: string;
  byCategory: Array<{
    name: string;
    revenue: number;
    quantity: number;
    orders: number;
    productCount: number;
    revenueSharePct: number;
    quantitySharePct: number;
  }>;
  bySubCategory: Array<{
    name: string;
    category: string;
    revenue: number;
    quantity: number;
    orders: number;
    revenueSharePct: number;
    quantitySharePct: number;
  }>;
  byProduct: Array<{
    productId: string;
    name: string;
    category: string;
    subCategory: string;
    unit: string;
    revenue: number;
    quantity: number;
    orders: number;
    revenueSharePct: number;
    quantitySharePct: number;
    cumulativeRevenuePct: number;
  }>;
}

export interface ConcentrationResponse {
  totalProducts: number;
  totalRevenue: number;
  totalQuantity: number;
  hhiIndex: number;
  hhiLabel: 'Low Concentration' | 'Moderate Concentration' | 'High Concentration';
  productsFor50Pct: number;
  productsFor80Pct: number;
  productsFor90Pct: number;
  topBuckets: Array<{
    label: string;
    count: number;
    revenue: number;
    revenueSharePct: number;
    quantitySharePct: number;
  }>;
  paretoCurve: Array<{
    rank: number;
    productPct: number;
    cumulativeRevenuePct: number;
    cumulativeQuantityPct: number;
    productName: string;
  }>;
  categoryConcentration: Array<{
    category: string;
    totalProducts: number;
    top5SharePct: number;
    top10SharePct: number;
    revenue: number;
  }>;
}

export interface ProductComparisonResponse {
  mode: 'products' | 'locations';
  products: Array<{
    productId: string;
    name: string;
    category: string;
    subCategory: string;
    brand: string;
    unit: string;
    size: string;
    avgMrp: number;
    revenue: number;
    quantity: number;
    orders: number;
    orderReachPct: number;
    avgPricePerUnit: number;
    mrpRealizationPct: number;
    discount: number;
    discountRatePct: number;
    voidCount: number;
    voidAmount: number;
    voidRatePct: number;
    storeCount: number;
    revenuePerStore: number;
  }>;
  locationBreakdown?: Array<{
    location: string;
    subLabel: string;
    revenue: number;
    quantity: number;
    orders: number;
    orderReachPct: number;
    avgPricePerUnit: number;
    discount: number;
    discountRatePct: number;
    voidCount: number;
    voidAmount: number;
    voidRatePct: number;
  }>;
  unitWarning: string | null;
}

export interface TopOfStoreResponse {
  scopeLabel: string;
  totalProductsInScope: number;
  totalRevenueInScope: number;
  topProducts: ProductListItem[];
  bottomProducts: ProductListItem[];
}

export interface PriceDiscountResponse {
  summary: {
    grossRevenue: number;
    totalDiscount: number;
    overallDiscountRatePct: number;
    discountedLineSharePct: number;
    avgMrpRealizationPct: number;
    voidAmount: number;
    voidLineCount: number;
  };
  byDiscountType: Array<{
    type: string;
    lines: number;
    discountAmount: number;
    grossSales: number;
    avgDiscountPct: number;
  }>;
  byCategory: Array<{
    category: string;
    grossSales: number;
    discountAmount: number;
    discountRatePct: number;
    voidAmount: number;
  }>;
  byPaymentMode: Array<{
    mode: string;
    lines: number;
    revenue: number;
    sharePct: number;
  }>;
  mostDiscountedProducts: Array<{
    productId: string;
    name: string;
    category: string;
    unit: string;
    avgMrp: number;
    avgPricePerUnit: number;
    grossSales: number;
    discountAmount: number;
    discountRatePct: number;
    voidAmount: number;
  }>;
}

export interface BasketAnalysisResponse {
  totalOrdersAnalyzed: number;
  multiItemOrders: number;
  avgItemsPerOrder: number;
  avgBasketValue: number;
  pairs: Array<{
    productAId: string;
    productAName: string;
    productACategory: string;
    productBId: string;
    productBName: string;
    productBCategory: string;
    coOccurrences: number;
    supportPct: number;
    confidenceAtoBPct: number;
    confidenceBtoAPct: number;
    lift: number;
    combinedRevenue: number;
  }>;
  bundles: Array<{
    bundleName: string;
    orders: number;
    lines: number;
    quantity: number;
    revenue: number;
    discount: number;
    shareOfTotalRevenuePct: number;
    topComponents: Array<{ name: string; count: number; revenue: number }>;
  }>;
}

export interface TimingAnalysisResponse {
  dateRange: { min: string; max: string } | null;
  peakDate: { date: string; revenue: number; orders: number } | null;
  peakWeekday: { weekday: string; revenue: number; orders: number } | null;
  peakHour: { hour: number; label: string; revenue: number; orders: number } | null;
  byDate: Array<{
    date: string;
    weekday: string;
    revenue: number;
    quantity: number;
    orders: number;
    avgOrderValue: number;
  }>;
  byWeekday: Array<{
    weekdayIndex: number;
    weekday: string;
    revenue: number;
    quantity: number;
    orders: number;
    avgDailyRevenue: number;
  }>;
  byHour: Array<{
    hour: number;
    label: string;
    revenue: number;
    quantity: number;
    orders: number;
  }>;
  heatmap: Array<{
    weekdayIndex: number;
    weekday: string;
    hour: number;
    revenue: number;
    orders: number;
  }>;
}

export type DataIssueSeverity = 'critical' | 'warning' | 'info';

export interface DataIssueCategorySummary {
  issueCode: string;
  label: string;
  description: string;
  severity: DataIssueSeverity;
  count: number;
  affectedRevenue: number;
}

export interface DataIssueSample {
  issueCode: string;
  severity: DataIssueSeverity;
  fileName: string;
  rowNumber: number;
  region: string;
  storeName: string;
  orderId: string;
  productId: string;
  productName: string;
  detail: string;
  observedValue: string;
}

export interface DataChecksResponse {
  totalRowsAudited: number;
  totalIssuesFound: number;
  criticalCount: number;
  warningCount: number;
  infoCount: number;
  cleanRowRatePct: number;
  discountThresholdPct: number;
  categories: DataIssueCategorySummary[];
  inconsistentProducts: Array<{
    productId: string;
    issueType: string;
    values: string[];
    occurrences: number;
  }>;
  samples: DataIssueSample[];
}

export interface AnalysisSettings {
  currencySymbol: string;
  defaultTopN: number;
  defaultBottomN: number;
  discountOutlierThresholdPct: number;
  flagScientificBarcodes: boolean;
}

export type ExportListId =
  | 'loaded-datasets'
  | 'product-catalog'
  | 'product-store-breakdown'
  | 'ranked-product-sales'
  | 'contribution-products'
  | 'contribution-categories'
  | 'contribution-subcategories'
  | 'concentration-buckets'
  | 'concentration-pareto'
  | 'concentration-categories'
  | 'comparison-products'
  | 'comparison-locations'
  | 'top-of-store-top'
  | 'top-of-store-bottom'
  | 'price-discount-types'
  | 'price-discount-categories'
  | 'price-discount-products'
  | 'basket-bundles'
  | 'basket-pairs'
  | 'timing-by-date'
  | 'timing-by-weekday'
  | 'timing-by-hour'
  | 'data-checks-inconsistent'
  | 'data-checks-flagged';

