import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Cpu, DollarSign, Search, Sigma, X } from 'lucide-react';

interface TechSpecsModalProps {
  open: boolean;
  onClose: () => void;
}

type SpecTab = 'tools' | 'apis' | 'formulas';

interface ToolItem {
  name: string;
  version: string;
  layer: 'Frontend UI' | 'Backend & Ingestion' | 'Build & Tooling' | 'Pre-Installed (Inactive)';
  status: 'Active' | 'Inactive';
  purpose: string;
  whereUsed: string;
}

interface ApiEndpointItem {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  group: 'System & Upload' | 'Workspace & Jobs' | 'Analytics Modules' | 'Export';
  purpose: string;
  params: string;
  costPerUse: string;
}

interface ExternalServiceItem {
  name: string;
  provider: string;
  status: 'Active' | 'Installed / Unused';
  purpose: string;
  pricingModel: string;
  costPerUse: string;
}

interface FormulaItem {
  name: string;
  expression: string;
  notes: string;
}

interface ModuleFormulaGroup {
  index: string;
  module: string;
  endpoint: string;
  sourceFile: string;
  summary: string;
  formulas: FormulaItem[];
}

const TOOLS_CATALOG: ToolItem[] = [
  {
    name: 'React & React DOM',
    version: '^19.0.1',
    layer: 'Frontend UI',
    status: 'Active',
    purpose: 'Declarative SPA component architecture, hooks-driven state management, and scoped filter synchronization across all 11 modules.',
    whereUsed: 'src/App.tsx, src/components/*',
  },
  {
    name: 'Tailwind CSS & @tailwindcss/vite',
    version: '^4.3.3',
    layer: 'Frontend UI',
    status: 'Active',
    purpose: 'Utility-first layout and design token system (warm paper #F6F5F0 palette, tabular numerals, responsive sidebar/drawer, print-clean tables).',
    whereUsed: 'src/index.css, vite.config.ts',
  },
  {
    name: 'Recharts',
    version: '^3.11.3',
    layer: 'Frontend UI',
    status: 'Active',
    purpose: 'Composable SVG charting library rendering daily sales trends, Pareto concentration curves, category share bars, discount breakdowns, and timing charts.',
    whereUsed: 'ProductInfo, ProductSales, Contribution, Concentration, Comparison, PriceDiscount, Timing modules',
  },
  {
    name: 'Lucide React',
    version: '^0.546.0',
    layer: 'Frontend UI',
    status: 'Active',
    purpose: 'Consistent stroke-aligned SVG iconography strictly for interactive affordances (navigation, filters, uploads, alerts, Excel exports).',
    whereUsed: 'src/App.tsx, src/components/*',
  },
  {
    name: 'Google Fonts (Plus Jakarta Sans, DM Sans, JetBrains Mono)',
    version: 'CSS2 Webfonts',
    layer: 'Frontend UI',
    status: 'Active',
    purpose: 'Display headings (Plus Jakarta Sans), dense UI body prose (DM Sans), and tabular numeric/formula alignment (JetBrains Mono).',
    whereUsed: 'index.html, src/index.css',
  },
  {
    name: 'Express',
    version: '^4.21.2',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'HTTP REST server on port 3000 handling 25 API routes, raw binary chunk streams, JSON responses, static production bundles, and Vite dev middleware.',
    whereUsed: 'server.ts',
  },
  {
    name: 'Multer & @types/multer',
    version: '^2.5.0',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'Disk-backed multipart/form-data upload middleware supporting up to 12 simultaneous .csv/.xlsx files (used directly for files <= 4 MB; larger files stream via 4 MB binary chunks).',
    whereUsed: 'server.ts (/api/upload)',
  },
  {
    name: 'csv-parse',
    version: '^7.0.3',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'Streaming RFC-4180 CSV parser configured with 256 KB read buffers, BOM stripping, relaxed quotes, and empty-line skipping for 50–250 MB files without RAM spikes.',
    whereUsed: 'server/ingest.ts',
  },
  {
    name: 'ExcelJS',
    version: '^4.4.0',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'Dual-purpose Excel engine: (1) streaming WorkbookReader for low-memory .xlsx ingestion and (2) formatted .xlsx workbook generation with frozen headers, auto-width columns, and formula-injection escaping across 24 exportable lists.',
    whereUsed: 'server/ingest.ts, server/exportXlsx.ts',
  },
  {
    name: 'Node.js Built-in Runtime (crypto, fs, os, path)',
    version: 'Node 22 LTS',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'Streaming SHA-256 duplicate detection, cryptographic UUIDs for jobs/sessions, OS temp-directory storage with path-traversal guards, and non-blocking event-loop yields.',
    whereUsed: 'server.ts, server/ingest.ts, server/sampleData.ts',
  },
  {
    name: 'In-Memory Columnar & Indexed Analytics Store',
    version: 'Custom Engine',
    layer: 'Backend & Ingestion',
    status: 'Active',
    purpose: 'Zero-database analytical engine maintaining pre-aggregated Map indexes (Store, Product, Product×Store, Daily, Timing, Discount, Payment, Bundle) plus Uint32Array dictionary-encoded baskets for fast scoped queries.',
    whereUsed: 'server/store.ts, server/schema.ts',
  },
  {
    name: 'Vite & @vitejs/plugin-react',
    version: '^8.3.0 / ^6.1.1',
    layer: 'Build & Tooling',
    status: 'Active',
    purpose: 'ESM development server middleware mounted inside Express and production frontend bundler.',
    whereUsed: 'vite.config.ts, server.ts',
  },
  {
    name: 'TypeScript',
    version: '^7.0.2',
    layer: 'Build & Tooling',
    status: 'Active',
    purpose: 'End-to-end strict static typing across shared DTO contracts (src/types/pio.ts), React components, and Express backend modules.',
    whereUsed: 'tsconfig.json, src/*, server/*',
  },
  {
    name: 'tsx & esbuild',
    version: '^4.21.0 / ^0.25.0',
    layer: 'Build & Tooling',
    status: 'Active',
    purpose: 'Direct TypeScript execution of server.ts in development (npm run dev) and fast bundling/transpilation.',
    whereUsed: 'package.json scripts',
  },
  {
    name: '@google/genai',
    version: '^2.4.0',
    layer: 'Pre-Installed (Inactive)',
    status: 'Inactive',
    purpose: 'Google Gemini TypeScript SDK present in package.json template. Not imported or invoked by any route or UI feature in PIO Analyser.',
    whereUsed: 'Not active in runtime code',
  },
  {
    name: 'motion',
    version: '^12.23.24',
    layer: 'Pre-Installed (Inactive)',
    status: 'Inactive',
    purpose: 'Animation library present in package.json template. UI transitions currently rely on lightweight CSS transitions.',
    whereUsed: 'Not active in runtime code',
  },
  {
    name: 'dotenv',
    version: '^17.2.3',
    layer: 'Pre-Installed (Inactive)',
    status: 'Inactive',
    purpose: 'Environment variable loader available for external service keys if configured later.',
    whereUsed: 'Not active in runtime code',
  },
];

const API_ENDPOINTS: ApiEndpointItem[] = [
  {
    method: 'GET',
    path: '/api/health',
    group: 'System & Upload',
    purpose: 'Returns server readiness, max per-file size limit (250 MB), and chunk size (4 MB).',
    params: 'None',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/upload',
    group: 'System & Upload',
    purpose: 'Multipart upload via Multer (up to 12 files, used by client for files <= 4 MB). Enqueues async parsing jobs (HTTP 202).',
    params: 'FormData: files[] (.csv, .xlsx)',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/upload/init',
    group: 'System & Upload',
    purpose: 'Starts a chunked binary upload session for files > 4 MB (up to 250 MB) to stay safely under reverse-proxy body limits.',
    params: 'JSON: fileName, totalSizeBytes',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/upload/chunk',
    group: 'System & Upload',
    purpose: 'Appends one sequential binary chunk (application/octet-stream, max 10 MB) to the session temp file.',
    params: 'Headers: x-upload-id, x-chunk-index; Body: binary',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/upload/complete',
    group: 'System & Upload',
    purpose: 'Closes chunked transfer and launches background streaming CSV/XLSX ingestion job (HTTP 202).',
    params: 'JSON: uploadId',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/upload/abort',
    group: 'System & Upload',
    purpose: 'Aborts an incomplete chunk session and deletes temporary bytes from disk.',
    params: 'JSON: uploadId',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/sample',
    group: 'Workspace & Jobs',
    purpose: 'Generates and indexes the built-in 4-region sample dataset (104 stores, 71 SKUs across Bangalore, Chennai/Coimbatore, Hyderabad, North).',
    params: 'None',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/jobs',
    group: 'Workspace & Jobs',
    purpose: 'Returns the 20 most recent ingestion jobs (polled every 350 ms by client while any job is running).',
    params: 'None',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/jobs/:jobId',
    group: 'Workspace & Jobs',
    purpose: 'Returns granular progress percentage, stage, and row count for a single ingestion job.',
    params: 'Path: jobId',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/overview',
    group: 'Workspace & Jobs',
    purpose: 'Returns workspace totals, date span, available filter facets (regions, stores, categories, brands, units), and regional summaries.',
    params: 'Query: region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'DELETE',
    path: '/api/files/:fileId',
    group: 'Workspace & Jobs',
    purpose: 'Removes a specific loaded regional file slice from in-memory indexes.',
    params: 'Path: fileId',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'POST',
    path: '/api/reset',
    group: 'Workspace & Jobs',
    purpose: 'Clears all loaded dataset slices and frees workspace memory.',
    params: 'None',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/products',
    group: 'Analytics Modules',
    purpose: 'Returns filtered, searched, and sorted product catalog list for Product Info and product pickers.',
    params: 'Query: region, store, category, subCategory, brand, unit, search, sortBy, limit',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/products/:productId',
    group: 'Analytics Modules',
    purpose: 'Returns single-SKU deep dive: percentile rank, store coverage %, top/least stores, region breakdown, and daily sales trend.',
    params: 'Path: productId; Query: region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/sales',
    group: 'Analytics Modules',
    purpose: 'Returns ranked product sales table, daily sales/order time series, and regional AOV comparison.',
    params: 'Query: region, store, category, sortBy, limit',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/contribution',
    group: 'Analytics Modules',
    purpose: 'Returns revenue and quantity contribution shares by category, sub-category, and individual SKU with running cumulative curve.',
    params: 'Query: region, store, viewMode (revenue | quantity)',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/concentration',
    group: 'Analytics Modules',
    purpose: 'Returns HHI score, Top-N dependency cohorts (10/20/30/50/100), 50%/80%/90% Pareto thresholds, sampled Pareto curve, and category concentration.',
    params: 'Query: region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/comparison',
    group: 'Analytics Modules',
    purpose: 'Runs unit-aware side-by-side comparison for up to 6 SKUs or compares 1 SKU across up to 40 regions/stores.',
    params: 'Query: mode (products | locations), productIds, locationDimension, region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/top-of-store',
    group: 'Analytics Modules',
    purpose: 'Returns Top-N best-selling and Bottom-N slowest active SKUs for a scoped store or region.',
    params: 'Query: region, store, topN (10–50), bottomN (5–25), metric (revenue | quantity | orders)',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/price-discount',
    group: 'Analytics Modules',
    purpose: 'Computes discount leakage, MRP realization %, promo-type effectiveness, category discounting, payment mode split, and top discounted SKUs.',
    params: 'Query: region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/basket',
    group: 'Analytics Modules',
    purpose: 'Performs order-grouped market basket mining (Support, Confidence, Lift) and explicit Bundle Name component reporting.',
    params: 'Query: region, store, minCoOccurrences (1–500)',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/timing',
    group: 'Analytics Modules',
    purpose: 'Returns intra-month date trends, weekday averages, 24-hour distribution, 7×24 weekday-hour heatmap, and peak markers.',
    params: 'Query: region, store',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/data-checks',
    group: 'Analytics Modules',
    purpose: 'Evaluates 14 automated data-hygiene rules, cross-file metadata conflicts, Clean Row Rate %, and flagged row samples.',
    params: 'Query: region, store, discountThresholdPct (1–95), flagScientificBarcodes',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/analytics/data-checks/export',
    group: 'Export',
    purpose: 'Streams a formula-injection-sanitized CSV download (pio-data-checks.csv) of flagged quality audit records.',
    params: 'Query: region, store, discountThresholdPct, flagScientificBarcodes',
    costPerUse: '$0.00 (Local)',
  },
  {
    method: 'GET',
    path: '/api/export/xlsx',
    group: 'Export',
    purpose: 'Builds and streams a styled Excel (.xlsx) workbook via ExcelJS matching the user’s active filters for any of 24 ExportListId tables.',
    params: 'Query: list (24 valid IDs) + module-specific scope/filter/sort parameters',
    costPerUse: '$0.00 (Local)',
  },
];

const EXTERNAL_SERVICES: ExternalServiceItem[] = [
  {
    name: 'Google Fonts CSS2 & WOFF2 CDN',
    provider: 'Google Fonts',
    status: 'Active',
    purpose: 'Delivers Plus Jakarta Sans, DM Sans, and JetBrains Mono font files to the browser on initial page load.',
    pricingModel: 'Free open-source font delivery, no API key or quota billing',
    costPerUse: '$0.00 / request',
  },
  {
    name: 'Gemini API (@google/genai)',
    provider: 'Google AI / Vertex',
    status: 'Installed / Unused',
    purpose: 'SDK is bundled in package.json from the workspace template, but PIO Analyser performs 100% deterministic TypeScript analytics with zero LLM requests.',
    pricingModel: 'Metered per input/output token only if an AI endpoint is wired',
    costPerUse: '$0.00 (0 calls made)',
  },
  {
    name: 'External Databases / Paid Third-Party SaaS APIs',
    provider: 'None',
    status: 'Installed / Unused',
    purpose: 'No external SQL/NoSQL cloud database, payment gateway, geocoding, or telemetry APIs are called. All uploaded data stays in local server memory during the session.',
    pricingModel: 'Standard Node.js host compute only (no per-API-call fee)',
    costPerUse: '$0.00 / call',
  },
];

const MODULE_FORMULAS: ModuleFormulaGroup[] = [
  {
    index: '01',
    module: 'Import Data & Schema Normalization',
    endpoint: 'POST /api/upload, /api/upload/init|chunk|complete',
    sourceFile: 'server/ingest.ts · server/schema.ts',
    summary: 'Streams .csv and .xlsx files row-by-row, maps up to 34 canonical PIO columns via regex + fallback pass, validates baseline headers, and constructs compact in-memory indexes.',
    formulas: [
      {
        name: 'Composite Keys (Scope & Order Grouping)',
        expression: 'StoreKey = Region + "||" + StoreCode + "||" + StoreName\nOrderKey = StoreKey + "\\x1f" + OrderID\nProductStoreKey = StoreKey + "\\x1f" + ProductID',
        notes: 'Prevents order or store ID collisions across different regions or outlets.',
      },
      {
        name: 'Duplicate File Signature',
        expression: 'Fingerprint = SHA-256(fileReadStream)\nIsDuplicate = (SHA-256 matches loaded file) OR (lowercase(fileName) matches loaded file)',
        notes: 'Computed incrementally via Node crypto stream before row indexing begins.',
      },
      {
        name: 'Void Line Detection & Effective Void Amount',
        expression: 'isVoid = (voidFlag > 0) OR (|voidQty| > 0) OR (|voidAmount| > 0) OR (voidDate != "")\nvoidAmt = |voidAmount| if |voidAmount| > 0, else max(0, grossSale) if isVoid, else 0',
        notes: 'Captures voided rows consistently even when ERP exports populate only a void flag or void date.',
      },
      {
        name: 'Discount Sanitization & Expected MRP Value',
        expression: 'posDiscount = max(0, discount)\nmrpLineExpected = Σ(mrp × quantity)  [for rows where mrp > 0 and quantity > 0]',
        notes: 'Negative discounts are excluded from positive promo totals and flagged separately in Data Checks.',
      },
      {
        name: 'Excel Serial Date & Fractional Time Parsing',
        expression: 'ISO_Date = UTCDate(round((serial - 25569) × 86,400 × 1000))  [for 20000 < serial < 80000]\nHour_24 = clamp(floor((serialTime mod 1) × 24), 0, 23)\nWeekdayIndex = (Date.getUTCDay() + 6) mod 7  [0 = Mon ... 6 = Sun]',
        notes: 'Also parses YYYY-MM-DD, DD-MMM-YY, DD/MM/YYYY, and 12h AM/PM timestamps with LRU-bounded caches.',
      },
      {
        name: 'Bundle Identification Normalization',
        expression: 'hasPositiveBundleId = bundleId ∉ {"", "-1", "0"}\neffectiveBundleName = trim(bundleName) || (hasPositiveBundleId ? "Bundle #" + bundleId : "")',
        notes: 'Treats ERP sentinel values -1 and 0 as non-bundle regular items.',
      },
    ],
  },
  {
    index: '02',
    module: 'Product Info (Catalog & SKU Deep Dive)',
    endpoint: 'GET /api/products · GET /api/products/:productId',
    sourceFile: 'server/store.ts (getMergedProducts, getProductDetail)',
    summary: 'Aggregates multi-region product metadata and calculates unit economics, catalog percentile ranking, and outlet reach for any selected SKU.',
    formulas: [
      {
        name: 'Average MRP (Catalog List Price)',
        expression: 'AvgMRP = (Σ mrp_i for mrp_i > 0) / count(mrp_i > 0)',
        notes: 'Averaged across all observed rows with a positive MRP.',
      },
      {
        name: 'Realized Average Price per Unit',
        expression: 'AvgPricePerUnit = TotalRevenue / TotalQuantity   (0 if TotalQuantity <= 0)',
        notes: 'Measures actual realized selling rate per Kilogram or Piece after discounts.',
      },
      {
        name: 'Product Discount Rate %',
        expression: 'DiscountRate% = (TotalDiscount / (TotalRevenue + TotalDiscount)) × 100',
        notes: 'Uses GrossBeforeDiscount = TotalRevenue + TotalDiscount as denominator.',
      },
      {
        name: 'Product Sales Share %',
        expression: 'RevenueShare% = (ProductRevenue / ScopeTotalRevenue) × 100',
        notes: 'Scoped to the currently selected Region and Store filter.',
      },
      {
        name: 'Catalog Revenue Percentile',
        expression: 'Percentile = ((TotalCatalogProducts - RankByRevenue) / (TotalCatalogProducts - 1)) × 100',
        notes: 'Returns 100% when TotalCatalogProducts <= 1; RankByRevenue = 1 is highest-grossing SKU.',
      },
      {
        name: 'Store Coverage % & Location Share %',
        expression: 'StoreCoverage% = (ProductActiveStores / ScopeActiveStores) × 100\nStoreOrRegionShare% = (EntityProductRevenue / ProductTotalRevenue) × 100',
        notes: 'Identifies distribution gaps (low coverage SKUs) and anchor outlets (Top vs. Least Store).',
      },
    ],
  },
  {
    index: '03',
    module: 'Product Sales (Rankings & Regional Trends)',
    endpoint: 'GET /api/analytics/sales',
    sourceFile: 'server/store.ts (getProductSales)',
    summary: 'Ranks SKUs by Revenue, Quantity, or Orders alongside daily sales velocity and regional Average Order Value (AOV) benchmarks.',
    formulas: [
      {
        name: 'Ranked Product Performance',
        expression: 'Sort descending by active metric ∈ {TotalRevenue, TotalQuantity, OrderCount}\nUI Limit: 10–500 (default 100) · XLSX Export Limit: up to 20,000',
        notes: 'Supports optional Category narrowing inside the active Region/Store scope.',
      },
      {
        name: 'Daily Time-Series Rollup',
        expression: 'DailyRevenue(d) = Σ grossSale   |   DailyQty(d) = Σ quantity   |   DailyOrders(d) = Σ distinctOrders',
        notes: 'Aggregated per ISO calendar date across all matching stores.',
      },
      {
        name: 'Regional Average Order Value (AOV)',
        expression: 'RegionAOV = RegionTotalRevenue / RegionTotalOrders   (0 if RegionTotalOrders == 0)',
        notes: 'Compares basket monetization across all loaded regions.',
      },
    ],
  },
  {
    index: '04',
    module: 'Product Contribution (Hierarchy & Cumulative Share)',
    endpoint: 'GET /api/analytics/contribution',
    sourceFile: 'server/store.ts (getContribution)',
    summary: 'Decomposes total sales and unit volume across Category, Sub-Category, and individual Product levels with running cumulative contribution.',
    formulas: [
      {
        name: 'Category & Sub-Category Revenue Share %',
        expression: 'RevenueShare%(g) = (Σ_{p ∈ g} Revenue_p / ScopeTotalRevenue) × 100',
        notes: 'Sub-categories are keyed as Category + "\\x1f" + SubCategory to avoid cross-department collisions.',
      },
      {
        name: 'Category & Sub-Category Quantity Share %',
        expression: 'QuantityShare%(g) = (Σ_{p ∈ g} Quantity_p / ScopeTotalQuantity) × 100',
        notes: 'Active when user switches viewMode to Quantity.',
      },
      {
        name: 'Cumulative Contribution Curve %',
        expression: 'Cumulative%(k) = min(100, Σ_{i=1..k} ActiveShare%_i)',
        notes: 'Computed after sorting products descending by Revenue (revenue mode) or Quantity (quantity mode).',
      },
    ],
  },
  {
    index: '05',
    module: 'Product Concentration (Pareto & HHI Risk)',
    endpoint: 'GET /api/analytics/concentration',
    sourceFile: 'server/store.ts (getConcentration)',
    summary: 'Quantifies catalog revenue dependency using the Herfindahl–Hirschman Index, Top-N cohort shares, Pareto thresholds, and intra-category concentration.',
    formulas: [
      {
        name: 'Herfindahl–Hirschman Index (HHI)',
        expression: 'HHI = Σ_{i=1..N} ( (Revenue_i / TotalRevenue) × 100 )²   [range: 0 to 10,000]',
        notes: 'Classification: HHI < 250 = Low Concentration · 250 <= HHI < 1,000 = Moderate · HHI >= 1,000 = High Concentration.',
      },
      {
        name: 'Pareto SKU Thresholds (50% / 80% / 90%)',
        expression: 'ProductsForT% = min { k : CumulativeRevenue%(k) >= T }   for T ∈ {50, 80, 90}',
        notes: 'Counts exact number of top-ranked SKUs needed to generate 50%, 80% (Pareto), and 90% of scope sales.',
      },
      {
        name: 'Top-N Cohort Dependency Buckets',
        expression: 'TopN_RevShare% = (Σ_{i=1..min(N, total)} Revenue_i / TotalRevenue) × 100   for N ∈ {10, 20, 30, 50, 100}',
        notes: 'Parallel calculation performed for Quantity Share % in each bucket.',
      },
      {
        name: 'Pareto Curve Coordinates & Sampling',
        expression: 'Catalog%(k) = (k / TotalProducts) × 100\nSampled at ranks 1..20, every stride = max(1, floor(N / 60)), and final rank N',
        notes: 'Preserves sharp head-of-curve fidelity while keeping chart point counts responsive.',
      },
      {
        name: 'Category-Level Top-5 & Top-10 Concentration',
        expression: 'CatTopKShare% = (Σ_{i=1..K} TopProductRev_in_Category / CategoryTotalRevenue) × 100   for K ∈ {5, 10}',
        notes: 'Reveals categories overly dependent on a few hero SKUs.',
      },
    ],
  },
  {
    index: '06',
    module: 'Product Assessment Comparison (Unit-Aware Benchmarking)',
    endpoint: 'GET /api/analytics/comparison',
    sourceFile: 'server/store.ts (getComparison)',
    summary: 'Compares up to 6 products side-by-side or benchmarks 1 product across up to 40 regions/stores while guarding against Kilogram vs. Piece unit distortion.',
    formulas: [
      {
        name: 'Order Reach % (Basket Penetration)',
        expression: 'OrderReach% = (ProductOrders / ScopeTotalOrders) × 100\nLocation Mode: (ProductOrders_loc / TotalOrders_loc) × 100',
        notes: 'Unit-invariant adoption metric showing what percentage of all customer bills included the SKU.',
      },
      {
        name: 'MRP Realization %',
        expression: 'MrpRealization% = (AvgPricePerUnit / AvgMRP) × 100   (100% if AvgMRP == 0)',
        notes: 'Values below 100% reflect discounting/markdowns; values above 100% flag potential pricing/MRP anomalies.',
      },
      {
        name: 'Void Rate %',
        expression: 'VoidRate% = (VoidAmount / (ProductRevenue + VoidAmount)) × 100',
        notes: 'Measures value lost to cancellations/voids relative to attempted gross sales.',
      },
      {
        name: 'Revenue per Active Store',
        expression: 'RevPerStore = ProductRevenue / ProductActiveStoreCount',
        notes: 'Normalizes sales productivity for SKUs with unequal store distribution.',
      },
      {
        name: 'Mixed-Unit Guard Rule',
        expression: 'Trigger Warning if |{ lowercase(unit_i) for i in selectedProducts }| > 1',
        notes: 'Alerts analysts to compare Price/Unit, Revenue, Order Reach %, and Discount Rate % instead of raw Quantity.',
      },
    ],
  },
  {
    index: '07',
    module: 'Top of Each Store (Leaders & Slow Movers)',
    endpoint: 'GET /api/analytics/top-of-store',
    sourceFile: 'server/store.ts (getTopOfStore)',
    summary: 'Isolates store-level or region-level top performers and slowest active movers under Revenue, Quantity, or Order Count sorting.',
    formulas: [
      {
        name: 'Top-N Store Leaders',
        expression: 'TopProducts = sortDesc(ScopeProducts, metric).slice(0, clamp(topN, 10, 50))',
        notes: 'Default topN = 25 (configurable in Analysis Preferences).',
      },
      {
        name: 'Bottom-N Slowest Active Movers',
        expression: 'ActivePool = filter(ScopeProducts, totalRevenue > 0 OR totalQuantity > 0)\nBottomProducts = reverse(ActivePool.slice(-clamp(bottomN, 5, 25)))',
        notes: 'Excludes zero-activity rows and reverses slice so the slowest positive-moving SKU appears first.',
      },
    ],
  },
  {
    index: '08',
    module: 'Price & Discount Analysis',
    endpoint: 'GET /api/analytics/price-discount',
    sourceFile: 'server/store.ts (getPriceDiscount)',
    summary: 'Measures margin erosion, MRP price realization, promotional campaign effectiveness, category discounting, and tender/payment mode share.',
    formulas: [
      {
        name: 'Overall Discount Rate %',
        expression: 'OverallDiscountRate% = (TotalDiscount / (GrossRevenue + TotalDiscount)) × 100',
        notes: 'Aggregate discount share relative to pre-discount merchandise value.',
      },
      {
        name: 'Discounted Line Share %',
        expression: 'DiscountedLineShare% = (DiscountedLineCount / TotalLineCount) × 100',
        notes: 'Percentage of individual order line items carrying posDiscount > 0.',
      },
      {
        name: 'Weighted Average MRP Realization %',
        expression: 'AvgMrpRealization% = (GrossRevenue / Σ(MRP_i × Quantity_i)) × 100',
        notes: 'Defaults to 100% if no positive MRP baseline is present in scope.',
      },
      {
        name: 'Promo Type & Category Discount Rate %',
        expression: 'GroupDiscountRate% = (GroupDiscount / (GroupGrossSales + GroupDiscount)) × 100',
        notes: 'Applied identically to Discount Names/Types and Product Categories.',
      },
      {
        name: 'Payment Mode Revenue Share %',
        expression: 'PaymentShare%(m) = (ModeRevenue_m / Σ_allModes ModeRevenue) × 100',
        notes: 'Aggregated across Cash, UPI, Card, and any custom ERP tender types.',
      },
    ],
  },
  {
    index: '09',
    module: 'Product Bundles & Basket Analysis',
    endpoint: 'GET /api/analytics/basket',
    sourceFile: 'server/store.ts (getBasketAnalysis)',
    summary: 'Reconstructs multi-item bills from Order IDs to compute association rules (Support, Confidence, Lift) alongside explicit Gift Hamper / Bundle performance.',
    formulas: [
      {
        name: 'Average Items per Order & Average Basket Value',
        expression: 'AvgItemsPerOrder = (Σ distinctSKUsInOrder) / TotalOrdersAnalyzed\nAvgBasketValue = (Σ OrderRevenue) / TotalOrdersAnalyzed',
        notes: 'Counts distinct Product IDs per order using compact Uint32Array index sets.',
      },
      {
        name: 'Co-Purchase Pair Generation',
        expression: 'For every order with n >= 2 distinct items: generate unordered pairs (A, B) where A < B\nItem loop capped at min(n, 35) per bill · Output filtered by Count(A ∩ B) >= minCoOccurrences (top 60)',
        notes: '35-item cap prevents quadratic blowup on bulk wholesale invoices while keeping retail baskets exact.',
      },
      {
        name: 'Support %',
        expression: 'Support(A, B)% = (OrdersContaining(A ∩ B) / TotalOrdersAnalyzed) × 100',
        notes: 'Share of all analyzed bills containing both Product A and Product B.',
      },
      {
        name: 'Directional Confidence (A → B and B → A)',
        expression: 'Confidence(A → B)% = (Count(A ∩ B) / Count(A)) × 100\nConfidence(B → A)% = (Count(A ∩ B) / Count(B)) × 100',
        notes: 'Conditional probability of buying the companion item given the anchor item is in the basket.',
      },
      {
        name: 'Association Lift Ratio',
        expression: 'Lift(A, B) = Confidence(A → B) / P(B) = (Count(A ∩ B) × TotalOrders) / (Count(A) × Count(B))',
        notes: 'Lift > 1.0 indicates positive co-purchase affinity; Lift = 1.0 indicates statistical independence.',
      },
      {
        name: 'Explicit Bundle Share of Sales %',
        expression: 'BundleRevenueShare% = (BundleRevenue / TotalOrderRevenue) × 100',
        notes: 'Tracks ERP Bundle Name rows (e.g., Gift Hampers) and surfaces top 8 component SKUs by revenue.',
      },
    ],
  },
  {
    index: '10',
    module: 'Timing Analysis (Intra-Month Patterns)',
    endpoint: 'GET /api/analytics/timing',
    sourceFile: 'server/store.ts (getTimingAnalysis)',
    summary: 'Exposes operational revenue and order volume peaks by calendar date, weekday average, 24-hour clock, and 7×24 weekday-by-hour heatmap.',
    formulas: [
      {
        name: 'Daily Average Order Value',
        expression: 'DailyAOV(d) = DailyRevenue(d) / DailyOrders(d)   (0 if DailyOrders == 0)',
        notes: 'Computed for each distinct calendar date observed in the dataset.',
      },
      {
        name: 'Weekday Average Daily Revenue',
        expression: 'AvgDailyRevenue(w) = TotalRevenue(w) / max(1, |DistinctDatesObserved(w)|)',
        notes: 'Normalizes weekday totals when a month contains 5 Saturdays vs. 4 Tuesdays.',
      },
      {
        name: 'Hourly & 7×24 Heatmap Aggregation',
        expression: 'HourBin(h) = Σ(Revenue, Qty, Orders) for h ∈ [0..23]\nHeatmapCell(w, h) = Σ(Revenue, Orders) for w ∈ [Mon..Sun], h ∈ [0..23]',
        notes: 'Single-month operational pattern scope; does not extrapolate multi-month seasonality.',
      },
      {
        name: 'Peak Detection',
        expression: 'PeakDate = argmax_d(Revenue) · PeakWeekday = argmax_w(Revenue) · PeakHour = argmax_h(Revenue)',
        notes: 'Highlights top revenue day, weekday, and hour directly in KPI cards.',
      },
    ],
  },
  {
    index: '11',
    module: 'Product Data Checks (14-Rule Audit Engine)',
    endpoint: 'GET /api/analytics/data-checks · /export',
    sourceFile: 'server/ingest.ts · server/store.ts · server/exportXlsx.ts',
    summary: 'Audits every ingested line item and cross-file SKU catalog for completeness, pricing integrity, barcode corruption, outlier discounting, and spreadsheet export safety.',
    formulas: [
      {
        name: 'Clean Row Rate %',
        expression: 'CleanRowRate% = max(0, ((TotalRowsAudited - min(TotalRowsAudited, CriticalCount + WarningCount)) / TotalRowsAudited) × 100)',
        notes: 'Info-level notices (Multi-Barcode, Unusual Void, Bundle Mismatch) do not penalize the Clean Row Rate.',
      },
      {
        name: 'Critical Validation Rules (5 Checks)',
        expression: 'MISSING_PRODUCT_ID: productId == ""\nMISSING_PRODUCT_NAME: productName == ""\nINVALID_QUANTITY: !isVoid AND quantity <= 0\nINVALID_PRICE: mrp <= 0 OR grossSale < 0 OR grossSale > (mrp × quantity × 1.05 + 1)\nNEGATIVE_DISCOUNT: discount < 0',
        notes: '5% + 1 currency unit tolerance on Gross Sale vs. MRP × Quantity avoids rounding false positives.',
      },
      {
        name: 'Warning Rules & Dynamic Discount Outlier Threshold (6 Checks)',
        expression: 'MISSING_BARCODE: barcode == ""  |  SCIENTIFIC_BARCODE: /^\\d+(\\.\\d+)?[eE]\\+\\d+$/\nMISSING_CATEGORY: !category OR !subCategory  |  MISSING_UNIT_OR_SIZE: unit == ""\nEXCESSIVE_DISCOUNT: (posDiscount / (grossSale + posDiscount)) × 100 >= thresholdPct OR posDiscount > grossSale',
        notes: 'thresholdPct is dynamically adjustable in Settings (15%–60%, default 25%); Scientific Barcode check is toggleable.',
      },
      {
        name: 'Cross-File Product Metadata Consistency',
        expression: 'INCONSISTENT_METADATA triggered per ProductID if:\n  |NamesSeen| > 1  OR  |CategoriesSeen| > 1  OR  |UnitsSeen| > 1\n  OR  (maxMRP - minMRP) / minMRP > 0.15  (> 15% MRP variance)',
        notes: 'Evaluated across all loaded regional files simultaneously to catch ERP master-data drift.',
      },
      {
        name: 'Informational Rules (3 Checks) & Export Injection Guard',
        expression: 'MULTI_BARCODE: barcode.includes(",")  |  UNUSUAL_VOID: isVoid == true\nBUNDLE_MISMATCH: (BundleID > 0 && !BundleName) OR (BundleID ∈ {-1,0} && BundleName != "")\nCSV/XLSX Sanitizer: prefix "\'" if string matches /^[=+\\-@\\t\\r]/',
        notes: 'Prevents CSV/Excel formula injection when downloading audited records or analytical reports.',
      },
    ],
  },
];

export function TechSpecsModal({ open, onClose }: TechSpecsModalProps) {
  const [activeTab, setActiveTab] = useState<SpecTab>('tools');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const filteredTools = useMemo(() => {
    if (!q) return TOOLS_CATALOG;
    return TOOLS_CATALOG.filter((t) =>
      `${t.name} ${t.version} ${t.layer} ${t.purpose} ${t.whereUsed}`.toLowerCase().includes(q),
    );
  }, [q]);

  const filteredApis = useMemo(() => {
    if (!q) return API_ENDPOINTS;
    return API_ENDPOINTS.filter((a) =>
      `${a.method} ${a.path} ${a.group} ${a.purpose} ${a.params} ${a.costPerUse}`
        .toLowerCase()
        .includes(q),
    );
  }, [q]);

  const filteredExternal = useMemo(() => {
    if (!q) return EXTERNAL_SERVICES;
    return EXTERNAL_SERVICES.filter((e) =>
      `${e.name} ${e.provider} ${e.purpose} ${e.pricingModel} ${e.costPerUse}`
        .toLowerCase()
        .includes(q),
    );
  }, [q]);

  const filteredModules = useMemo(() => {
    if (!q) return MODULE_FORMULAS;
    return MODULE_FORMULAS.map((m) => {
      const moduleMatches = `${m.index} ${m.module} ${m.endpoint} ${m.sourceFile} ${m.summary}`
        .toLowerCase()
        .includes(q);
      if (moduleMatches) return m;
      const matchingFormulas = m.formulas.filter((f) =>
        `${f.name} ${f.expression} ${f.notes}`.toLowerCase().includes(q),
      );
      if (matchingFormulas.length === 0) return null;
      return { ...m, formulas: matchingFormulas };
    }).filter((m): m is ModuleFormulaGroup => m !== null);
  }, [q]);

  if (!open) return null;

  const toolLayers: Array<ToolItem['layer']> = [
    'Frontend UI',
    'Backend & Ingestion',
    'Build & Tooling',
    'Pre-Installed (Inactive)',
  ];

  const totalFormulasCount = MODULE_FORMULAS.reduce((acc, m) => acc + m.formulas.length, 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1C1A]/50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Technical Architecture, APIs, Cost & Analysis Formulas"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FAF9F5] border border-[#C6C1B5] rounded-xl w-full max-w-5xl h-[88vh] flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#DDD9CE] flex items-start justify-between gap-4 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-[#1C1C1A] tracking-tight">
              Architecture, Tools, API Costs & Analysis Formulas
            </h2>
            <p className="text-xs text-[#5E5C56] mt-0.5 font-mono tabular-nums">
              {TOOLS_CATALOG.length} technologies · {API_ENDPOINTS.length} REST endpoints · $0.00 metered API cost · {MODULE_FORMULAS.length} modules ({totalFormulasCount} formulas)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#5E5C56] hover:bg-[#EFECE5] hover:text-[#1C1C1A] transition-colors cursor-pointer shrink-0"
            aria-label="Close technical specifications"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs + Filter Bar */}
        <div className="px-6 py-3 bg-[#FAF9F5] border-b border-[#DDD9CE] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg border border-[#DDD9CE]">
            <button
              type="button"
              onClick={() => setActiveTab('tools')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'tools'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Tech Stack & Tools ({TOOLS_CATALOG.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('apis')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'apis'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              <DollarSign className="w-3.5 h-3.5" />
              APIs & Cost Per Use ({API_ENDPOINTS.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('formulas')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'formulas'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              <Sigma className="w-3.5 h-3.5" />
              Module Formulas ({MODULE_FORMULAS.length})
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#5E5C56] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter tools, endpoints, formulas..."
              aria-label="Filter technical details"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-[#C6C1B5] rounded-lg text-[#1C1C1A] placeholder:text-[#5E5C56]/70 focus:outline-none focus:border-[#1C1C1A]"
            />
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* TAB 1: TECH STACK & TOOLS */}
          {activeTab === 'tools' && (
            <>
              <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E3D9]">
                  <div className="pt-2 sm:pt-0">
                    <div className="text-xs text-[#5E5C56]">Application Architecture</div>
                    <div className="text-sm font-semibold text-[#1C1C1A] mt-1">
                      React 19 SPA + Express 4
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Full-stack TypeScript on Node 22
                    </div>
                  </div>
                  <div className="pt-3 sm:pt-0 sm:pl-4">
                    <div className="text-xs text-[#5E5C56]">Data Processing Model</div>
                    <div className="text-sm font-semibold text-[#1C1C1A] mt-1">
                      Streaming + In-Memory
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Up to 250 MB/file via 4 MB chunks
                    </div>
                  </div>
                  <div className="pt-3 sm:pt-0 sm:pl-4">
                    <div className="text-xs text-[#5E5C56]">Active Runtime Libraries</div>
                    <div className="text-sm font-semibold text-[#1C1C1A] font-mono tabular-nums mt-1">
                      {TOOLS_CATALOG.filter((t) => t.status === 'Active').length} active / {TOOLS_CATALOG.filter((t) => t.status === 'Inactive').length} unused
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Verified directly from package.json
                    </div>
                  </div>
                  <div className="pt-3 sm:pt-0 sm:pl-4">
                    <div className="text-xs text-[#5E5C56]">External Persistence</div>
                    <div className="text-sm font-semibold text-[#1C1C1A] mt-1">
                      Zero External DB
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Session-scoped RAM indexes
                    </div>
                  </div>
                </div>
              </div>

              {toolLayers.map((layer) => {
                const items = filteredTools.filter((t) => t.layer === layer);
                if (items.length === 0) return null;
                return (
                  <section key={layer} className="space-y-2.5">
                    <div className="flex items-baseline justify-between border-b border-[#DDD9CE] pb-1.5">
                      <h3 className="text-sm font-semibold text-[#1C1C1A]">{layer}</h3>
                      <span className="text-xs text-[#5E5C56] font-mono tabular-nums">
                        {items.length} {items.length === 1 ? 'tool' : 'tools'}
                      </span>
                    </div>
                    <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#F6F5F0] border-b border-[#DDD9CE] text-[#5E5C56]">
                              <th className="py-2.5 px-4 font-semibold w-[22%]">Tool / Package</th>
                              <th className="py-2.5 px-3 font-semibold w-[13%]">Version</th>
                              <th className="py-2.5 px-3 font-semibold w-[45%]">Purpose in PIO Analyser</th>
                              <th className="py-2.5 px-4 font-semibold w-[20%]">Where Used</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EFECE5]">
                            {items.map((tool) => (
                              <tr key={tool.name} className="hover:bg-[#FAF9F5]">
                                <td className="py-3 px-4 align-top">
                                  <div className="font-semibold text-[#1C1C1A]">{tool.name}</div>
                                  <div
                                    className={`text-[11px] mt-0.5 ${
                                      tool.status === 'Active' ? 'text-[#0F766E]' : 'text-[#B45309]'
                                    }`}
                                  >
                                    {tool.status}
                                  </div>
                                </td>
                                <td className="py-3 px-3 align-top font-mono tabular-nums text-[#1C1C1A] whitespace-nowrap">
                                  {tool.version}
                                </td>
                                <td className="py-3 px-3 align-top text-[#5E5C56] leading-relaxed">
                                  {tool.purpose}
                                </td>
                                <td className="py-3 px-4 align-top font-mono text-[11px] text-[#5E5C56]">
                                  {tool.whereUsed}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </section>
                );
              })}

              {filteredTools.length === 0 && (
                <div className="text-center py-12 text-sm text-[#5E5C56]">
                  No tools matched &ldquo;{query}&rdquo;.
                </div>
              )}
            </>
          )}

          {/* TAB 2: APIS & COST PER USE */}
          {activeTab === 'apis' && (
            <>
              {/* Cost Summary Banner */}
              <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E7E3D9]">
                  <div className="pt-2 sm:pt-0">
                    <div className="text-xs text-[#5E5C56]">Internal Express REST APIs</div>
                    <div className="text-base font-semibold text-[#1C1C1A] font-mono tabular-nums mt-1">
                      25 endpoints · $0.00 / call
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Self-hosted on local Express server (port 3000)
                    </div>
                  </div>
                  <div className="pt-3 sm:pt-0 sm:pl-4">
                    <div className="text-xs text-[#5E5C56]">Paid External / AI API Calls</div>
                    <div className="text-base font-semibold text-[#0F766E] font-mono tabular-nums mt-1">
                      0 active calls · $0.00 / use
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      100% deterministic TypeScript analytics engine
                    </div>
                  </div>
                  <div className="pt-3 sm:pt-0 sm:pl-4">
                    <div className="text-xs text-[#5E5C56]">Infrastructure Cost Basis</div>
                    <div className="text-base font-semibold text-[#1C1C1A] mt-1">
                      Host Compute Only
                    </div>
                    <div className="text-xs text-[#5E5C56] mt-0.5">
                      Zero per-query, per-row, or per-token third-party fees
                    </div>
                  </div>
                </div>
              </div>

              {/* External & Third-Party APIs */}
              <section className="space-y-2.5">
                <div className="flex items-baseline justify-between border-b border-[#DDD9CE] pb-1.5">
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    External APIs & Third-Party Services
                  </h3>
                  <span className="text-xs text-[#5E5C56] font-mono tabular-nums">
                    {filteredExternal.length} listed
                  </span>
                </div>
                <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F6F5F0] border-b border-[#DDD9CE] text-[#5E5C56]">
                          <th className="py-2.5 px-4 font-semibold w-[22%]">Service / SDK</th>
                          <th className="py-2.5 px-3 font-semibold w-[14%]">Status</th>
                          <th className="py-2.5 px-3 font-semibold w-[36%]">Purpose & Usage</th>
                          <th className="py-2.5 px-3 font-semibold w-[16%]">Pricing Model</th>
                          <th className="py-2.5 px-4 font-semibold text-right w-[12%]">Cost / Use</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5]">
                        {filteredExternal.map((svc) => (
                          <tr key={svc.name} className="hover:bg-[#FAF9F5]">
                            <td className="py-3 px-4 align-top">
                              <div className="font-semibold text-[#1C1C1A]">{svc.name}</div>
                              <div className="text-[11px] text-[#5E5C56] mt-0.5">{svc.provider}</div>
                            </td>
                            <td className="py-3 px-3 align-top">
                              <span
                                className={
                                  svc.status === 'Active'
                                    ? 'text-[#0F766E] font-medium'
                                    : 'text-[#5E5C56]'
                                }
                              >
                                {svc.status}
                              </span>
                            </td>
                            <td className="py-3 px-3 align-top text-[#5E5C56] leading-relaxed">
                              {svc.purpose}
                            </td>
                            <td className="py-3 px-3 align-top text-[#5E5C56] leading-relaxed">
                              {svc.pricingModel}
                            </td>
                            <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-medium text-[#0F766E] whitespace-nowrap">
                              {svc.costPerUse}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* Complete Internal REST API Directory */}
              <section className="space-y-2.5">
                <div className="flex items-baseline justify-between border-b border-[#DDD9CE] pb-1.5">
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Internal Backend REST API Directory (server.ts)
                  </h3>
                  <span className="text-xs text-[#5E5C56] font-mono tabular-nums">
                    {filteredApis.length} of {API_ENDPOINTS.length} endpoints
                  </span>
                </div>
                <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F6F5F0] border-b border-[#DDD9CE] text-[#5E5C56]">
                          <th className="py-2.5 px-4 font-semibold w-[8%]">Method</th>
                          <th className="py-2.5 px-3 font-semibold w-[24%]">Endpoint Path</th>
                          <th className="py-2.5 px-3 font-semibold w-[36%]">Purpose</th>
                          <th className="py-2.5 px-3 font-semibold w-[20%]">Inputs / Params</th>
                          <th className="py-2.5 px-4 font-semibold text-right w-[12%]">Cost / Use</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EFECE5]">
                        {filteredApis.map((api) => (
                          <tr key={`${api.method}-${api.path}`} className="hover:bg-[#FAF9F5]">
                            <td className="py-2.5 px-4 align-top font-mono font-semibold whitespace-nowrap">
                              <span
                                className={
                                  api.method === 'GET'
                                    ? 'text-[#0F766E]'
                                    : api.method === 'POST'
                                      ? 'text-[#B45309]'
                                      : 'text-[#B91C1C]'
                                }
                              >
                                {api.method}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 align-top">
                              <div className="font-mono text-[#1C1C1A] break-all">{api.path}</div>
                              <div className="text-[11px] text-[#5E5C56] mt-0.5">{api.group}</div>
                            </td>
                            <td className="py-2.5 px-3 align-top text-[#5E5C56] leading-relaxed">
                              {api.purpose}
                            </td>
                            <td className="py-2.5 px-3 align-top font-mono text-[11px] text-[#5E5C56]">
                              {api.params}
                            </td>
                            <td className="py-2.5 px-4 align-top text-right font-mono tabular-nums text-[#0F766E] whitespace-nowrap">
                              {api.costPerUse}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {filteredApis.length === 0 && filteredExternal.length === 0 && (
                <div className="text-center py-12 text-sm text-[#5E5C56]">
                  No APIs matched &ldquo;{query}&rdquo;.
                </div>
              )}
            </>
          )}

          {/* TAB 3: ANALYSIS FORMULAS OF EVERY MODULE */}
          {activeTab === 'formulas' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#DDD9CE] rounded-xl px-5 py-4 text-xs text-[#5E5C56] leading-relaxed">
                Every metric displayed in PIO Analyser is computed deterministically in TypeScript on the server from your uploaded order lines. All percentage ratios guard against division by zero, and all scope filters (<span className="font-mono text-[#1C1C1A]">region</span>, <span className="font-mono text-[#1C1C1A]">store</span>) are applied consistently before denominators are calculated.
              </div>

              {filteredModules.map((mod) => (
                <section
                  key={mod.index}
                  className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#F6F5F0] border-b border-[#DDD9CE] flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#1C1C1A]">
                        {mod.index}. {mod.module}
                      </h3>
                      <p className="text-xs text-[#5E5C56] mt-0.5">{mod.summary}</p>
                    </div>
                    <div className="text-[11px] font-mono text-[#5E5C56] text-right">
                      <div className="text-[#1C1C1A]">{mod.endpoint}</div>
                      <div>{mod.sourceFile}</div>
                    </div>
                  </div>

                  <div className="divide-y divide-[#EFECE5]">
                    {mod.formulas.map((f) => (
                      <div key={f.name} className="px-5 py-3.5 space-y-1.5">
                        <div className="text-xs font-semibold text-[#1C1C1A]">{f.name}</div>
                        <pre className="bg-[#FAF9F5] border border-[#E7E3D9] rounded-lg px-3.5 py-2.5 text-xs font-mono tabular-nums text-[#1C1C1A] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                          {f.expression}
                        </pre>
                        <p className="text-xs text-[#5E5C56] leading-relaxed">{f.notes}</p>
                      </div>
                    ))}
                  </div>
                </section>
              ))}

              {filteredModules.length === 0 && (
                <div className="text-center py-12 text-sm text-[#5E5C56]">
                  No formulas matched &ldquo;{query}&rdquo;.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-white border-t border-[#DDD9CE] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-xs text-[#5E5C56]">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>
              All calculations execute locally on uploaded session data with zero metered external API fees.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1C1C1A] text-[#F6F5F0] hover:bg-[#33322E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Close Reference
          </button>
        </div>
      </div>
    </div>
  );
}
