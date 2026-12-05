import type {
  BasketAnalysisResponse,
  ConcentrationResponse,
  ContributionResponse,
  DataChecksResponse,
  DataIssueCategorySummary,
  DataIssueSample,
  DataIssueSeverity,
  PriceDiscountResponse,
  ProductComparisonResponse,
  ProductDetailResponse,
  ProductListItem,
  ProductSalesResponse,
  StoreOption,
  TimingAnalysisResponse,
  TopOfStoreResponse,
  UploadedFileSummary,
  WorkspaceOverview,
} from '../src/types/pio.ts';
import { getWeekdayInfo } from './schema.ts';

export interface StoreMeta {
  storeKey: string;
  storeCode: string;
  storeName: string;
  region: string;
  revenue: number;
  quantity: number;
  discount: number;
  voidAmount: number;
  voidCount: number;
  orders: number;
  lineCount: number;
}

export interface ProductMeta {
  productId: string;
  name: string;
  category: string;
  subCategory: string;
  brand: string;
  unit: string;
  size: string;
  barcode: string;
  hsn: string;
  mrpSum: number;
  mrpCount: number;
  namesSeen: Set<string>;
  categoriesSeen: Set<string>;
  unitsSeen: Set<string>;
  barcodesSeen: Set<string>;
  mrpsSeen: Set<number>;
  occurrences: number;
}

export interface ProductStoreAgg {
  storeKey: string;
  region: string;
  productId: string;
  qty: number;
  revenue: number;
  discount: number;
  discountedLines: number;
  mrpLineExpected: number;
  voidQty: number;
  voidAmt: number;
  voidLines: number;
  orderCount: number;
  lineCount: number;
}

export interface DailyAgg {
  storeKey: string;
  region: string;
  date: string;
  revenue: number;
  qty: number;
  orders: number;
}

export interface TimingAgg {
  storeKey: string;
  region: string;
  weekdayIndex: number;
  hour: number;
  revenue: number;
  qty: number;
  orders: number;
}

export interface DiscountTypeAgg {
  storeKey: string;
  region: string;
  type: string;
  lines: number;
  discountAmt: number;
  grossSales: number;
}

export interface PaymentModeAgg {
  storeKey: string;
  region: string;
  mode: string;
  lines: number;
  revenue: number;
}

export interface BundleAgg {
  storeKey: string;
  region: string;
  bundleName: string;
  lines: number;
  orders: number;
  qty: number;
  revenue: number;
  discount: number;
  components: Map<string, { name: string; count: number; revenue: number }>;
}

export interface CompactBasketOrder {
  storeIdx: number;
  revenue: number;
  itemIndices: Uint32Array;
}

export interface IssueBucket {
  count: number;
  affectedRevenue: number;
}

export interface DatasetSlice {
  summary: UploadedFileSummary;
  normalizedHeaders: string[];
  stores: Map<string, StoreMeta>;
  products: Map<string, ProductMeta>;
  productStoreStats: Map<string, ProductStoreAgg>;
  dailyStoreStats: Map<string, DailyAgg>;
  productDailyStats: Map<string, Map<string, { revenue: number; qty: number; orders: number }>>; // productId -> (region\x1fdate -> stats)
  timingStats: Map<string, TimingAgg>;
  discountTypeStats: Map<string, DiscountTypeAgg>;
  paymentModeStats: Map<string, PaymentModeAgg>;
  bundleStats: Map<string, BundleAgg>;
  basketProductDict: string[];
  basketStoreDict: Array<{ storeKey: string; region: string }>;
  basketOrders: CompactBasketOrder[];
  dataIssues: {
    totalRows: number;
    counts: Map<string, IssueBucket>;
    samples: DataIssueSample[];
    highDiscountRows: Array<{
      discountPct: number;
      revenue: number;
      sample: DataIssueSample;
    }>;
  };
}

export const ISSUE_CATALOG: Record<
  string,
  { label: string; description: string; severity: DataIssueSeverity }
> = {
  MISSING_PRODUCT_ID: {
    label: 'Missing Product ID',
    description: 'Rows where Product ID / SKU code is empty or blank.',
    severity: 'critical',
  },
  MISSING_PRODUCT_NAME: {
    label: 'Missing Product Name',
    description: 'Rows missing a readable product name.',
    severity: 'critical',
  },
  MISSING_BARCODE: {
    label: 'Missing Barcode',
    description: 'Product lines with no barcode recorded.',
    severity: 'warning',
  },
  SCIENTIFIC_BARCODE: {
    label: 'Scientific Notation Barcode',
    description: 'Barcodes corrupted by spreadsheet formatting (e.g. 8.30611E+12).',
    severity: 'warning',
  },
  MULTI_BARCODE: {
    label: 'Multiple Barcodes in Cell',
    description: 'Cells containing comma-separated barcode lists instead of a single canonical code.',
    severity: 'info',
  },
  MISSING_CATEGORY: {
    label: 'Missing Category / Sub-Category',
    description: 'Product lines missing category or sub-category taxonomy.',
    severity: 'warning',
  },
  MISSING_UNIT_OR_SIZE: {
    label: 'Missing Unit of Measure',
    description: 'Rows missing Order Unit (Kilogram, Piece, etc.) needed for unit-normalized comparisons.',
    severity: 'warning',
  },
  INVALID_QUANTITY: {
    label: 'Zero or Negative Quantity',
    description: 'Order lines with quantity <= 0 that are not marked as voids.',
    severity: 'critical',
  },
  INVALID_PRICE: {
    label: 'Missing or Invalid Price / MRP',
    description: 'Rows with MRP <= 0, negative Gross Sale, or Gross Sale exceeding MRP × Quantity by >5%.',
    severity: 'critical',
  },
  UNUSUAL_VOID: {
    label: 'Voided Order Line',
    description: 'Lines containing non-zero void flags, void quantities, or void amounts.',
    severity: 'info',
  },
  EXCESSIVE_DISCOUNT: {
    label: 'Unusually High Discount',
    description: 'Lines where Discount Total Value exceeds the configured outlier threshold percentage or exceeds Gross Sale.',
    severity: 'warning',
  },
  NEGATIVE_DISCOUNT: {
    label: 'Negative Discount Value',
    description: 'Order lines where Discount Total Value is negative.',
    severity: 'critical',
  },
  BUNDLE_MISMATCH: {
    label: 'Incomplete Bundle Metadata',
    description: 'Rows where Bundle ID is set (>0) without a Bundle Name, or Bundle Name is set while Bundle ID is -1/empty.',
    severity: 'info',
  },
  INCONSISTENT_METADATA: {
    label: 'Inconsistent Product Attributes',
    description: 'Same Product ID appearing with conflicting names, categories, units, or large MRP swings.',
    severity: 'warning',
  },
};

export interface ScopeFilter {
  region?: string;
  store?: string;
}

function matchesScope(region: string, storeKey: string, filter: ScopeFilter): boolean {
  if (filter.region && filter.region !== 'ALL' && region !== filter.region) {
    return false;
  }
  if (filter.store && filter.store !== 'ALL' && storeKey !== filter.store) {
    return false;
  }
  return true;
}

class AnalyticsStore {
  private slices = new Map<string, DatasetSlice>();

  getBaselineHeaders(): string[] | null {
    const first = this.slices.values().next().value as DatasetSlice | undefined;
    return first ? first.normalizedHeaders : null;
  }

  findDuplicate(sha256: string, fileName: string): { isDuplicate: boolean; reason: string | null } {
    for (const slice of this.slices.values()) {
      if (slice.summary.sha256 === sha256) {
        return {
          isDuplicate: true,
          reason: `Exact content duplicate of already loaded file "${slice.summary.fileName}"`,
        };
      }
      if (slice.summary.fileName.toLowerCase() === fileName.toLowerCase()) {
        return {
          isDuplicate: true,
          reason: `Same filename as already loaded file "${slice.summary.fileName}"`,
        };
      }
    }
    return { isDuplicate: false, reason: null };
  }

  addSlice(slice: DatasetSlice): void {
    this.slices.set(slice.summary.fileId, slice);
  }

  removeFile(fileId: string): boolean {
    return this.slices.delete(fileId);
  }

  reset(): void {
    this.slices.clear();
  }

  hasData(): boolean {
    return this.slices.size > 0;
  }

  getFiles(): UploadedFileSummary[] {
    return Array.from(this.slices.values()).map((s) => s.summary);
  }

  getOverview(filter: ScopeFilter = {}): WorkspaceOverview {
    const files = this.getFiles();
    if (files.length === 0) {
      return {
        hasData: false,
        files: [],
        regions: [],
        stores: [],
        categories: [],
        subCategories: [],
        brands: [],
        units: [],
        dateRange: null,
        totals: {
          rows: 0,
          orders: 0,
          stores: 0,
          products: 0,
          revenue: 0,
          quantity: 0,
          discount: 0,
          voidAmount: 0,
          voidCount: 0,
          bundleRevenue: 0,
        },
        regionSummaries: [],
      };
    }

    const allRegions = new Set<string>();
    const allStoresMap = new Map<string, StoreOption>();
    const categoriesSet = new Set<string>();
    const subCategoriesSet = new Set<string>();
    const brandsSet = new Set<string>();
    const unitsSet = new Set<string>();

    const regionAgg = new Map<
      string,
      {
        stores: Set<string>;
        products: Set<string>;
        orders: number;
        revenue: number;
        quantity: number;
        discount: number;
        voidAmount: number;
      }
    >();

    let minDate = '';
    let maxDate = '';

    const scopedStores = new Set<string>();
    const scopedProducts = new Set<string>();
    let totalRows = 0;
    let totalOrders = 0;
    let totalRevenue = 0;
    let totalQty = 0;
    let totalDiscount = 0;
    let totalVoidAmount = 0;
    let totalVoidCount = 0;
    let totalBundleRevenue = 0;

    for (const slice of this.slices.values()) {
      for (const st of slice.stores.values()) {
        allRegions.add(st.region);
        const existing = allStoresMap.get(st.storeKey);
        if (existing) {
          existing.revenue += st.revenue;
          existing.orders += st.orders;
        } else {
          allStoresMap.set(st.storeKey, {
            storeKey: st.storeKey,
            storeCode: st.storeCode,
            storeName: st.storeName,
            region: st.region,
            revenue: st.revenue,
            orders: st.orders,
          });
        }

        let rAgg = regionAgg.get(st.region);
        if (!rAgg) {
          rAgg = {
            stores: new Set(),
            products: new Set(),
            orders: 0,
            revenue: 0,
            quantity: 0,
            discount: 0,
            voidAmount: 0,
          };
          regionAgg.set(st.region, rAgg);
        }
        rAgg.stores.add(st.storeKey);
        rAgg.orders += st.orders;
        rAgg.revenue += st.revenue;
        rAgg.quantity += st.quantity;
        rAgg.discount += st.discount;
        rAgg.voidAmount += st.voidAmount;

        if (matchesScope(st.region, st.storeKey, filter)) {
          scopedStores.add(st.storeKey);
          totalRows += st.lineCount;
          totalOrders += st.orders;
          totalRevenue += st.revenue;
          totalQty += st.quantity;
          totalDiscount += st.discount;
          totalVoidAmount += st.voidAmount;
          totalVoidCount += st.voidCount;
        }
      }

      for (const p of slice.products.values()) {
        if (p.category) categoriesSet.add(p.category);
        if (p.subCategory) subCategoriesSet.add(p.subCategory);
        if (p.brand) brandsSet.add(p.brand);
        if (p.unit) unitsSet.add(p.unit);
      }

      for (const ps of slice.productStoreStats.values()) {
        const rAgg = regionAgg.get(ps.region);
        if (rAgg) rAgg.products.add(ps.productId);
        if (matchesScope(ps.region, ps.storeKey, filter)) {
          scopedProducts.add(ps.productId);
        }
      }

      for (const b of slice.bundleStats.values()) {
        if (matchesScope(b.region, b.storeKey, filter)) {
          totalBundleRevenue += b.revenue;
        }
      }

      for (const d of slice.dailyStoreStats.values()) {
        if (!matchesScope(d.region, d.storeKey, filter)) continue;
        if (!minDate || d.date < minDate) minDate = d.date;
        if (!maxDate || d.date > maxDate) maxDate = d.date;
      }
    }

    const stores = Array.from(allStoresMap.values()).sort((a, b) =>
      a.region === b.region
        ? a.storeName.localeCompare(b.storeName)
        : a.region.localeCompare(b.region),
    );

    const regionSummaries = Array.from(regionAgg.entries())
      .map(([region, r]) => ({
        region,
        stores: r.stores.size,
        products: r.products.size,
        orders: r.orders,
        revenue: r.revenue,
        quantity: r.quantity,
        discount: r.discount,
        voidAmount: r.voidAmount,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      hasData: true,
      files,
      regions: Array.from(allRegions).sort(),
      stores,
      categories: Array.from(categoriesSet).sort(),
      subCategories: Array.from(subCategoriesSet).sort(),
      brands: Array.from(brandsSet).sort(),
      units: Array.from(unitsSet).sort(),
      dateRange: minDate ? { min: minDate, max: maxDate } : null,
      totals: {
        rows: totalRows,
        orders: totalOrders,
        stores: scopedStores.size,
        products: scopedProducts.size,
        revenue: totalRevenue,
        quantity: totalQty,
        discount: totalDiscount,
        voidAmount: totalVoidAmount,
        voidCount: totalVoidCount,
        bundleRevenue: totalBundleRevenue,
      },
      regionSummaries,
    };
  }

  private getMergedProducts(filter: ScopeFilter): {
    items: ProductListItem[];
    totalRevenue: number;
    totalQuantity: number;
    totalOrders: number;
    activeStores: number;
  } {
    const prodMeta = new Map<
      string,
      {
        name: string;
        category: string;
        subCategory: string;
        brand: string;
        unit: string;
        size: string;
        barcode: string;
        hsn: string;
        mrpSum: number;
        mrpCount: number;
      }
    >();

    const prodAgg = new Map<
      string,
      {
        qty: number;
        revenue: number;
        discount: number;
        voidCount: number;
        voidAmount: number;
        orderCount: number;
        stores: Set<string>;
      }
    >();

    const activeStoreSet = new Set<string>();
    let totalOrders = 0;

    for (const slice of this.slices.values()) {
      for (const st of slice.stores.values()) {
        if (matchesScope(st.region, st.storeKey, filter)) {
          activeStoreSet.add(st.storeKey);
          totalOrders += st.orders;
        }
      }

      for (const [pid, meta] of slice.products.entries()) {
        const ex = prodMeta.get(pid);
        if (!ex) {
          prodMeta.set(pid, {
            name: meta.name,
            category: meta.category,
            subCategory: meta.subCategory,
            brand: meta.brand,
            unit: meta.unit,
            size: meta.size,
            barcode: meta.barcode,
            hsn: meta.hsn,
            mrpSum: meta.mrpSum,
            mrpCount: meta.mrpCount,
          });
        } else {
          ex.mrpSum += meta.mrpSum;
          ex.mrpCount += meta.mrpCount;
          if (!ex.category && meta.category) ex.category = meta.category;
          if (!ex.subCategory && meta.subCategory) ex.subCategory = meta.subCategory;
          if (!ex.brand && meta.brand) ex.brand = meta.brand;
          if (!ex.unit && meta.unit) ex.unit = meta.unit;
          if (!ex.size && meta.size) ex.size = meta.size;
          if (!ex.barcode && meta.barcode) ex.barcode = meta.barcode;
          if (!ex.hsn && meta.hsn) ex.hsn = meta.hsn;
        }
      }

      for (const ps of slice.productStoreStats.values()) {
        if (!matchesScope(ps.region, ps.storeKey, filter)) continue;
        let agg = prodAgg.get(ps.productId);
        if (!agg) {
          agg = {
            qty: 0,
            revenue: 0,
            discount: 0,
            voidCount: 0,
            voidAmount: 0,
            orderCount: 0,
            stores: new Set(),
          };
          prodAgg.set(ps.productId, agg);
        }
        agg.qty += ps.qty;
        agg.revenue += ps.revenue;
        agg.discount += ps.discount;
        agg.voidCount += ps.voidLines;
        agg.voidAmount += ps.voidAmt;
        agg.orderCount += ps.orderCount;
        agg.stores.add(ps.storeKey);
      }
    }

    let totalRevenue = 0;
    let totalQuantity = 0;
    for (const agg of prodAgg.values()) {
      totalRevenue += agg.revenue;
      totalQuantity += agg.qty;
    }

    const items: ProductListItem[] = [];
    for (const [productId, agg] of prodAgg.entries()) {
      const m = prodMeta.get(productId);
      const grossBeforeDisc = agg.revenue + agg.discount;
      items.push({
        productId,
        name: m?.name || productId,
        category: m?.category || 'Uncategorized',
        subCategory: m?.subCategory || 'Uncategorized',
        brand: m?.brand || 'Unbranded',
        unit: m?.unit || 'Unit',
        size: m?.size || '—',
        barcode: m?.barcode || '—',
        hsn: m?.hsn || '—',
        avgMrp: m && m.mrpCount > 0 ? m.mrpSum / m.mrpCount : 0,
        totalQuantity: agg.qty,
        totalRevenue: agg.revenue,
        totalDiscount: agg.discount,
        discountRatePct: grossBeforeDisc > 0 ? (agg.discount / grossBeforeDisc) * 100 : 0,
        voidCount: agg.voidCount,
        voidAmount: agg.voidAmount,
        orderCount: agg.orderCount,
        storeCount: agg.stores.size,
        avgPricePerUnit: agg.qty > 0 ? agg.revenue / agg.qty : 0,
        revenueSharePct: totalRevenue > 0 ? (agg.revenue / totalRevenue) * 100 : 0,
        rankByRevenue: 0,
      });
    }

    items.sort((a, b) => b.totalRevenue - a.totalRevenue);
    items.forEach((item, idx) => {
      item.rankByRevenue = idx + 1;
    });

    return {
      items,
      totalRevenue,
      totalQuantity,
      totalOrders,
      activeStores: activeStoreSet.size,
    };
  }

  getProductsList(params: {
    region?: string;
    store?: string;
    category?: string;
    subCategory?: string;
    brand?: string;
    unit?: string;
    search?: string;
    sortBy?: 'revenue' | 'quantity' | 'orders' | 'discount' | 'name';
    limit?: number;
  }): { items: ProductListItem[]; totalMatched: number } {
    const { items } = this.getMergedProducts({ region: params.region, store: params.store });
    const q = (params.search || '').trim().toLowerCase();

    let filtered = items.filter((p) => {
      if (params.category && params.category !== 'ALL' && p.category !== params.category) return false;
      if (params.subCategory && params.subCategory !== 'ALL' && p.subCategory !== params.subCategory)
        return false;
      if (params.brand && params.brand !== 'ALL' && p.brand !== params.brand) return false;
      if (params.unit && params.unit !== 'ALL' && p.unit !== params.unit) return false;
      if (q) {
        const hay = `${p.productId} ${p.name} ${p.category} ${p.subCategory} ${p.brand} ${p.barcode}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sortBy = params.sortBy || 'revenue';
    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'quantity':
          return b.totalQuantity - a.totalQuantity;
        case 'orders':
          return b.orderCount - a.orderCount;
        case 'discount':
          return b.totalDiscount - a.totalDiscount;
        case 'name':
          return a.name.localeCompare(b.name);
        case 'revenue':
        default:
          return b.totalRevenue - a.totalRevenue;
      }
    });

    const limit = Math.min(Math.max(params.limit || 200, 10), 20000);
    return {
      items: filtered.slice(0, limit),
      totalMatched: filtered.length,
    };
  }

  getProductDetail(productId: string, filter: ScopeFilter = {}): ProductDetailResponse | null {
    const { items, activeStores } = this.getMergedProducts(filter);
    const product = items.find((p) => p.productId === productId);
    if (!product) return null;

    const storeMetaLookup = new Map<string, StoreMeta>();
    const storeMap = new Map<
      string,
      {
        storeKey: string;
        storeCode: string;
        storeName: string;
        region: string;
        revenue: number;
        quantity: number;
        orders: number;
        discount: number;
        voidAmount: number;
      }
    >();
    const regionMap = new Map<
      string,
      { region: string; revenue: number; quantity: number; orders: number; stores: Set<string> }
    >();
    const dailyMap = new Map<string, { revenue: number; quantity: number; orders: number }>();

    for (const slice of this.slices.values()) {
      for (const st of slice.stores.values()) {
        storeMetaLookup.set(st.storeKey, st);
      }
      for (const ps of slice.productStoreStats.values()) {
        if (ps.productId !== productId) continue;
        if (!matchesScope(ps.region, ps.storeKey, filter)) continue;
        const stInfo = storeMetaLookup.get(ps.storeKey);

        let entry = storeMap.get(ps.storeKey);
        if (!entry) {
          entry = {
            storeKey: ps.storeKey,
            storeCode: stInfo?.storeCode || '',
            storeName: stInfo?.storeName || ps.storeKey,
            region: ps.region,
            revenue: 0,
            quantity: 0,
            orders: 0,
            discount: 0,
            voidAmount: 0,
          };
          storeMap.set(ps.storeKey, entry);
        }
        entry.revenue += ps.revenue;
        entry.quantity += ps.qty;
        entry.orders += ps.orderCount;
        entry.discount += ps.discount;
        entry.voidAmount += ps.voidAmt;

        let reg = regionMap.get(ps.region);
        if (!reg) {
          reg = { region: ps.region, revenue: 0, quantity: 0, orders: 0, stores: new Set() };
          regionMap.set(ps.region, reg);
        }
        reg.revenue += ps.revenue;
        reg.quantity += ps.qty;
        reg.orders += ps.orderCount;
        reg.stores.add(ps.storeKey);
      }

      // O(1) product daily trend lookup (scoped by region if provided)
      const prodDays = slice.productDailyStats.get(productId);
      if (prodDays) {
        for (const [key, val] of prodDays.entries()) {
          const sep = key.indexOf('\x1f');
          const reg = key.slice(0, sep);
          const date = key.slice(sep + 1);
          if (filter.region && filter.region !== 'ALL' && reg !== filter.region) continue;
          const ex = dailyMap.get(date);
          if (ex) {
            ex.revenue += val.revenue;
            ex.quantity += val.qty;
            ex.orders += val.orders;
          } else {
            dailyMap.set(date, { revenue: val.revenue, quantity: val.qty, orders: val.orders });
          }
        }
      }
    }

    const storeBreakdown = Array.from(storeMap.values())
      .map((s) => ({
        ...s,
        sharePct: product.totalRevenue > 0 ? (s.revenue / product.totalRevenue) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const topStore = storeBreakdown.length > 0 ? storeBreakdown[0] : null;
    const leastStore =
      storeBreakdown.length > 0 ? storeBreakdown[storeBreakdown.length - 1] : null;

    const regionBreakdown = Array.from(regionMap.values())
      .map((r) => ({
        region: r.region,
        revenue: r.revenue,
        quantity: r.quantity,
        orders: r.orders,
        stores: r.stores.size,
        sharePct: product.totalRevenue > 0 ? (r.revenue / product.totalRevenue) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const dailyTrend = Array.from(dailyMap.entries())
      .map(([date, d]) => ({ date, ...d }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const overallPercentile =
      items.length > 1
        ? ((items.length - product.rankByRevenue) / (items.length - 1)) * 100
        : 100;

    return {
      product,
      overallPercentile,
      totalCatalogProducts: items.length,
      totalActiveStores: activeStores,
      storeCoveragePct: activeStores > 0 ? (storeBreakdown.length / activeStores) * 100 : 0,
      topStore,
      leastStore,
      storeBreakdown,
      regionBreakdown,
      dailyTrend,
    };
  }

  getProductSales(params: {
    region?: string;
    store?: string;
    category?: string;
    sortBy?: 'revenue' | 'quantity' | 'orders';
    limit?: number;
  }): ProductSalesResponse {
    const list = this.getProductsList({
      region: params.region,
      store: params.store,
      category: params.category,
      sortBy: params.sortBy || 'revenue',
      limit: params.limit || 100,
    });

    const dailyMap = new Map<string, { revenue: number; quantity: number; orders: number }>();
    const regionMap = new Map<string, { revenue: number; quantity: number; orders: number }>();

    const filter: ScopeFilter = { region: params.region, store: params.store };
    for (const slice of this.slices.values()) {
      for (const d of slice.dailyStoreStats.values()) {
        if (!matchesScope(d.region, d.storeKey, filter)) continue;
        const ex = dailyMap.get(d.date);
        if (ex) {
          ex.revenue += d.revenue;
          ex.quantity += d.qty;
          ex.orders += d.orders;
        } else {
          dailyMap.set(d.date, { revenue: d.revenue, quantity: d.qty, orders: d.orders });
        }
      }

      for (const st of slice.stores.values()) {
        // Region comparison shows all regions (unless store filter narrows it)
        if (filter.store && filter.store !== 'ALL' && st.storeKey !== filter.store) continue;
        const ex = regionMap.get(st.region);
        if (ex) {
          ex.revenue += st.revenue;
          ex.quantity += st.quantity;
          ex.orders += st.orders;
        } else {
          regionMap.set(st.region, {
            revenue: st.revenue,
            quantity: st.quantity,
            orders: st.orders,
          });
        }
      }
    }

    const dailyTrend = Array.from(dailyMap.entries())
      .map(([date, d]) => ({ date, ...d }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const regionComparison = Array.from(regionMap.entries())
      .map(([region, r]) => ({
        region,
        revenue: r.revenue,
        quantity: r.quantity,
        orders: r.orders,
        avgOrderValue: r.orders > 0 ? r.revenue / r.orders : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      items: list.items,
      totalMatched: list.totalMatched,
      dailyTrend,
      regionComparison,
    };
  }

  getContribution(
    filter: ScopeFilter = {},
    options?: { productLimit?: number; sortBy?: 'revenue' | 'quantity' },
  ): ContributionResponse {
    const { items, totalRevenue, totalQuantity, totalOrders } = this.getMergedProducts(filter);
    const sortBy = options?.sortBy === 'quantity' ? 'quantity' : 'revenue';
    const productLimit = Math.min(Math.max(options?.productLimit || 150, 10), 20000);

    const catMap = new Map<
      string,
      { revenue: number; quantity: number; orders: number; products: number }
    >();
    const subMap = new Map<
      string,
      { category: string; revenue: number; quantity: number; orders: number }
    >();

    for (const p of items) {
      const cat = catMap.get(p.category) || { revenue: 0, quantity: 0, orders: 0, products: 0 };
      cat.revenue += p.totalRevenue;
      cat.quantity += p.totalQuantity;
      cat.orders += p.orderCount;
      cat.products += 1;
      catMap.set(p.category, cat);

      const subKey = `${p.category}\x1f${p.subCategory}`;
      const sub = subMap.get(subKey) || {
        category: p.category,
        revenue: 0,
        quantity: 0,
        orders: 0,
      };
      sub.revenue += p.totalRevenue;
      sub.quantity += p.totalQuantity;
      sub.orders += p.orderCount;
      subMap.set(subKey, sub);
    }

    const byCategory = Array.from(catMap.entries())
      .map(([name, c]) => ({
        name,
        revenue: c.revenue,
        quantity: c.quantity,
        orders: c.orders,
        productCount: c.products,
        revenueSharePct: totalRevenue > 0 ? (c.revenue / totalRevenue) * 100 : 0,
        quantitySharePct: totalQuantity > 0 ? (c.quantity / totalQuantity) * 100 : 0,
      }))
      .sort((a, b) => (sortBy === 'quantity' ? b.quantity - a.quantity : b.revenue - a.revenue));

    const bySubCategory = Array.from(subMap.entries())
      .map(([key, s]) => ({
        name: key.split('\x1f')[1] || 'Uncategorized',
        category: s.category,
        revenue: s.revenue,
        quantity: s.quantity,
        orders: s.orders,
        revenueSharePct: totalRevenue > 0 ? (s.revenue / totalRevenue) * 100 : 0,
        quantitySharePct: totalQuantity > 0 ? (s.quantity / totalQuantity) * 100 : 0,
      }))
      .sort((a, b) => (sortBy === 'quantity' ? b.quantity - a.quantity : b.revenue - a.revenue))
      .slice(0, options?.productLimit ? 500 : 40);

    const sortedItems =
      sortBy === 'quantity'
        ? [...items].sort((a, b) => b.totalQuantity - a.totalQuantity)
        : items;

    let cumulative = 0;
    const byProduct = sortedItems.slice(0, productLimit).map((p) => {
      const revShare = totalRevenue > 0 ? (p.totalRevenue / totalRevenue) * 100 : 0;
      const qtyShare = totalQuantity > 0 ? (p.totalQuantity / totalQuantity) * 100 : 0;
      cumulative += sortBy === 'quantity' ? qtyShare : revShare;
      return {
        productId: p.productId,
        name: p.name,
        category: p.category,
        subCategory: p.subCategory,
        unit: p.unit,
        revenue: p.totalRevenue,
        quantity: p.totalQuantity,
        orders: p.orderCount,
        revenueSharePct: revShare,
        quantitySharePct: qtyShare,
        cumulativeRevenuePct: Math.min(100, cumulative),
      };
    });

    const scopeLabel =
      filter.store && filter.store !== 'ALL'
        ? `Store: ${filter.store.split('||').slice(1).join(' ')}`
        : filter.region && filter.region !== 'ALL'
          ? `Region: ${filter.region}`
          : 'All Loaded Regions';

    return {
      totalRevenue,
      totalQuantity,
      totalOrders,
      scopeLabel,
      byCategory,
      bySubCategory,
      byProduct,
    };
  }

  getConcentration(filter: ScopeFilter = {}): ConcentrationResponse {
    const { items, totalRevenue, totalQuantity } = this.getMergedProducts(filter);
    const totalProducts = items.length;

    let hhiIndex = 0;
    let cumRev = 0;
    let cumQty = 0;
    let productsFor50Pct = 0;
    let productsFor80Pct = 0;
    let productsFor90Pct = 0;

    const bucketSizes = [10, 20, 30, 50, 100];
    const bucketAcc = new Map<number, { rev: number; qty: number }>();
    bucketSizes.forEach((b) => bucketAcc.set(b, { rev: 0, qty: 0 }));

    const curvePoints: ConcentrationResponse['paretoCurve'] = [];
    const stride = Math.max(1, Math.floor(totalProducts / 60));

    items.forEach((item, idx) => {
      const rank = idx + 1;
      const share = totalRevenue > 0 ? item.totalRevenue / totalRevenue : 0;
      hhiIndex += (share * 100) ** 2;
      cumRev += item.totalRevenue;
      cumQty += item.totalQuantity;

      const cumRevPct = totalRevenue > 0 ? (cumRev / totalRevenue) * 100 : 0;
      const cumQtyPct = totalQuantity > 0 ? (cumQty / totalQuantity) * 100 : 0;

      if (!productsFor50Pct && cumRevPct >= 50) productsFor50Pct = rank;
      if (!productsFor80Pct && cumRevPct >= 80) productsFor80Pct = rank;
      if (!productsFor90Pct && cumRevPct >= 90) productsFor90Pct = rank;

      for (const b of bucketSizes) {
        if (rank <= b) {
          const acc = bucketAcc.get(b)!;
          acc.rev += item.totalRevenue;
          acc.qty += item.totalQuantity;
        }
      }

      if (rank <= 20 || rank % stride === 0 || rank === totalProducts) {
        curvePoints.push({
          rank,
          productPct: totalProducts > 0 ? (rank / totalProducts) * 100 : 0,
          cumulativeRevenuePct: Math.min(100, cumRevPct),
          cumulativeQuantityPct: Math.min(100, cumQtyPct),
          productName: item.name,
        });
      }
    });

    const topBuckets = bucketSizes.map((b) => {
      const acc = bucketAcc.get(b)!;
      const actualCount = Math.min(b, totalProducts);
      return {
        label: `Top ${b} Products`,
        count: actualCount,
        revenue: acc.rev,
        revenueSharePct: totalRevenue > 0 ? (acc.rev / totalRevenue) * 100 : 0,
        quantitySharePct: totalQuantity > 0 ? (acc.qty / totalQuantity) * 100 : 0,
      };
    });

    // Category-level concentration
    const catGroups = new Map<string, ProductListItem[]>();
    for (const item of items) {
      const arr = catGroups.get(item.category) || [];
      arr.push(item);
      catGroups.set(item.category, arr);
    }

    const categoryConcentration = Array.from(catGroups.entries())
      .map(([category, prods]) => {
        const sorted = [...prods].sort((a, b) => b.totalRevenue - a.totalRevenue);
        const catRev = sorted.reduce((acc, p) => acc + p.totalRevenue, 0);
        const top5 = sorted.slice(0, 5).reduce((acc, p) => acc + p.totalRevenue, 0);
        const top10 = sorted.slice(0, 10).reduce((acc, p) => acc + p.totalRevenue, 0);
        return {
          category,
          totalProducts: sorted.length,
          top5SharePct: catRev > 0 ? (top5 / catRev) * 100 : 0,
          top10SharePct: catRev > 0 ? (top10 / catRev) * 100 : 0,
          revenue: catRev,
        };
      })
      .sort((a, b) => b.revenue - a.revenue);

    const hhiLabel =
      hhiIndex < 250
        ? 'Low Concentration'
        : hhiIndex < 1000
          ? 'Moderate Concentration'
          : 'High Concentration';

    return {
      totalProducts,
      totalRevenue,
      totalQuantity,
      hhiIndex,
      hhiLabel,
      productsFor50Pct,
      productsFor80Pct,
      productsFor90Pct,
      topBuckets,
      paretoCurve: curvePoints,
      categoryConcentration,
    };
  }

  getComparison(params: {
    mode: 'products' | 'locations';
    productIds: string[];
    locationDimension?: 'region' | 'store';
    region?: string;
    store?: string;
  }): ProductComparisonResponse {
    const filter: ScopeFilter = { region: params.region, store: params.store };
    const { items, totalOrders } = this.getMergedProducts(filter);
    const selectedIds = params.productIds.length > 0 ? params.productIds : items.slice(0, 4).map((p) => p.productId);

    const selected = selectedIds
      .map((id) => items.find((p) => p.productId === id))
      .filter((p): p is ProductListItem => Boolean(p));

    const products = selected.map((p) => {
      const mrpRealizationPct = p.avgMrp > 0 ? (p.avgPricePerUnit / p.avgMrp) * 100 : 100;
      const voidRatePct = p.totalRevenue + p.voidAmount > 0 ? (p.voidAmount / (p.totalRevenue + p.voidAmount)) * 100 : 0;
      return {
        productId: p.productId,
        name: p.name,
        category: p.category,
        subCategory: p.subCategory,
        brand: p.brand,
        unit: p.unit,
        size: p.size,
        avgMrp: p.avgMrp,
        revenue: p.totalRevenue,
        quantity: p.totalQuantity,
        orders: p.orderCount,
        orderReachPct: totalOrders > 0 ? (p.orderCount / totalOrders) * 100 : 0,
        avgPricePerUnit: p.avgPricePerUnit,
        mrpRealizationPct,
        discount: p.totalDiscount,
        discountRatePct: p.discountRatePct,
        voidCount: p.voidCount,
        voidAmount: p.voidAmount,
        voidRatePct,
        storeCount: p.storeCount,
        revenuePerStore: p.storeCount > 0 ? p.totalRevenue / p.storeCount : 0,
      };
    });

    const distinctUnits = new Set(products.map((p) => p.unit.toLowerCase()));
    const unitWarning =
      distinctUnits.size > 1
        ? `Selected products use mixed units (${Array.from(distinctUnits).join(', ')}). Compare normalized Price per Unit, Revenue, Order Reach %, and Discount Rate % rather than raw Quantity.`
        : null;

    let locationBreakdown: ProductComparisonResponse['locationBreakdown'];

    if (params.mode === 'locations' && selected.length > 0) {
      const targetId = selected[0].productId;
      const dim = params.locationDimension || 'region';
      const locOrders = new Map<string, number>();
      const locAgg = new Map<
        string,
        {
          location: string;
          subLabel: string;
          revenue: number;
          quantity: number;
          orders: number;
          discount: number;
          voidCount: number;
          voidAmount: number;
        }
      >();
      const storeLookup = new Map<string, StoreMeta>();

      for (const slice of this.slices.values()) {
        for (const st of slice.stores.values()) {
          storeLookup.set(st.storeKey, st);
          if (dim === 'store' && params.region && params.region !== 'ALL' && st.region !== params.region) {
            continue;
          }
          const key = dim === 'region' ? st.region : st.storeKey;
          locOrders.set(key, (locOrders.get(key) || 0) + st.orders);
        }

        for (const ps of slice.productStoreStats.values()) {
          if (ps.productId !== targetId) continue;
          if (dim === 'store' && params.region && params.region !== 'ALL' && ps.region !== params.region) {
            continue;
          }
          const key = dim === 'region' ? ps.region : ps.storeKey;
          const st = storeLookup.get(ps.storeKey);
          let entry = locAgg.get(key);
          if (!entry) {
            entry = {
              location: dim === 'region' ? ps.region : st?.storeName || ps.storeKey,
              subLabel: dim === 'region' ? 'Region' : `${st?.storeCode || ''} · ${ps.region}`,
              revenue: 0,
              quantity: 0,
              orders: 0,
              discount: 0,
              voidCount: 0,
              voidAmount: 0,
            };
            locAgg.set(key, entry);
          }
          entry.revenue += ps.revenue;
          entry.quantity += ps.qty;
          entry.orders += ps.orderCount;
          entry.discount += ps.discount;
          entry.voidCount += ps.voidLines;
          entry.voidAmount += ps.voidAmt;
        }
      }

      locationBreakdown = Array.from(locAgg.entries())
        .map(([key, v]) => {
          const totalLocOrders = locOrders.get(key) || 1;
          const gross = v.revenue + v.discount;
          return {
            location: v.location,
            subLabel: v.subLabel,
            revenue: v.revenue,
            quantity: v.quantity,
            orders: v.orders,
            orderReachPct: (v.orders / totalLocOrders) * 100,
            avgPricePerUnit: v.quantity > 0 ? v.revenue / v.quantity : 0,
            discount: v.discount,
            discountRatePct: gross > 0 ? (v.discount / gross) * 100 : 0,
            voidCount: v.voidCount,
            voidAmount: v.voidAmount,
            voidRatePct: v.revenue + v.voidAmount > 0 ? (v.voidAmount / (v.revenue + v.voidAmount)) * 100 : 0,
          };
        })
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 40);
    }

    return {
      mode: params.mode,
      products,
      locationBreakdown,
      unitWarning,
    };
  }

  getTopOfStore(params: {
    region?: string;
    store?: string;
    topN?: number;
    bottomN?: number;
    metric?: 'revenue' | 'quantity' | 'orders';
  }): TopOfStoreResponse {
    const filter: ScopeFilter = { region: params.region, store: params.store };
    const { items, totalRevenue } = this.getMergedProducts(filter);
    const metric = params.metric || 'revenue';
    const topN = Math.min(Math.max(params.topN || 25, 10), 50);
    const bottomN = Math.min(Math.max(params.bottomN || 15, 5), 25);

    const sorted = [...items].sort((a, b) => {
      if (metric === 'quantity') return b.totalQuantity - a.totalQuantity;
      if (metric === 'orders') return b.orderCount - a.orderCount;
      return b.totalRevenue - a.totalRevenue;
    });

    const topProducts = sorted.slice(0, topN);
    const positiveBottomPool = sorted.filter((p) => p.totalRevenue > 0 || p.totalQuantity > 0);
    const bottomProducts = positiveBottomPool.slice(-bottomN).reverse();

    const scopeLabel =
      filter.store && filter.store !== 'ALL'
        ? `Store: ${filter.store.split('||').slice(1).join(' ')}`
        : filter.region && filter.region !== 'ALL'
          ? `Region: ${filter.region}`
          : 'All Loaded Regions';

    return {
      scopeLabel,
      totalProductsInScope: items.length,
      totalRevenueInScope: totalRevenue,
      topProducts,
      bottomProducts,
    };
  }

  getPriceDiscount(
    filter: ScopeFilter = {},
    options?: { productLimit?: number },
  ): PriceDiscountResponse {
    const { items } = this.getMergedProducts(filter);
    const productLimit = Math.min(Math.max(options?.productLimit || 40, 10), 10000);

    let grossRevenue = 0;
    let totalDiscount = 0;
    let discountedLines = 0;
    let totalLines = 0;
    let totalExpectedMrpValue = 0;
    let voidAmount = 0;
    let voidLineCount = 0;

    const discTypeMap = new Map<string, { lines: number; discountAmount: number; grossSales: number }>();
    const paymentMap = new Map<string, { lines: number; revenue: number }>();
    const catMap = new Map<string, { grossSales: number; discountAmount: number; voidAmount: number }>();

    for (const slice of this.slices.values()) {
      for (const ps of slice.productStoreStats.values()) {
        if (!matchesScope(ps.region, ps.storeKey, filter)) continue;
        grossRevenue += ps.revenue;
        totalDiscount += ps.discount;
        discountedLines += ps.discountedLines;
        totalLines += ps.lineCount;
        totalExpectedMrpValue += ps.mrpLineExpected;
        voidAmount += ps.voidAmt;
        voidLineCount += ps.voidLines;

        const meta = slice.products.get(ps.productId);
        const catName = meta?.category || 'Uncategorized';
        const c = catMap.get(catName) || { grossSales: 0, discountAmount: 0, voidAmount: 0 };
        c.grossSales += ps.revenue;
        c.discountAmount += ps.discount;
        c.voidAmount += ps.voidAmt;
        catMap.set(catName, c);
      }

      for (const dt of slice.discountTypeStats.values()) {
        if (!matchesScope(dt.region, dt.storeKey, filter)) continue;
        const ex = discTypeMap.get(dt.type) || { lines: 0, discountAmount: 0, grossSales: 0 };
        ex.lines += dt.lines;
        ex.discountAmount += dt.discountAmt;
        ex.grossSales += dt.grossSales;
        discTypeMap.set(dt.type, ex);
      }

      for (const pm of slice.paymentModeStats.values()) {
        if (!matchesScope(pm.region, pm.storeKey, filter)) continue;
        const ex = paymentMap.get(pm.mode) || { lines: 0, revenue: 0 };
        ex.lines += pm.lines;
        ex.revenue += pm.revenue;
        paymentMap.set(pm.mode, ex);
      }
    }

    const totalPayRev = Array.from(paymentMap.values()).reduce((a, b) => a + b.revenue, 0);

    const byDiscountType = Array.from(discTypeMap.entries())
      .map(([type, v]) => ({
        type,
        lines: v.lines,
        discountAmount: v.discountAmount,
        grossSales: v.grossSales,
        avgDiscountPct:
          v.grossSales + v.discountAmount > 0
            ? (v.discountAmount / (v.grossSales + v.discountAmount)) * 100
            : 0,
      }))
      .sort((a, b) => b.discountAmount - a.discountAmount);

    const byCategory = Array.from(catMap.entries())
      .map(([category, v]) => ({
        category,
        grossSales: v.grossSales,
        discountAmount: v.discountAmount,
        discountRatePct:
          v.grossSales + v.discountAmount > 0
            ? (v.discountAmount / (v.grossSales + v.discountAmount)) * 100
            : 0,
        voidAmount: v.voidAmount,
      }))
      .sort((a, b) => b.discountAmount - a.discountAmount);

    const byPaymentMode = Array.from(paymentMap.entries())
      .map(([mode, v]) => ({
        mode,
        lines: v.lines,
        revenue: v.revenue,
        sharePct: totalPayRev > 0 ? (v.revenue / totalPayRev) * 100 : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);

    const mostDiscountedProducts = items
      .filter((p) => p.totalDiscount > 0)
      .sort((a, b) => b.totalDiscount - a.totalDiscount)
      .slice(0, productLimit)
      .map((p) => ({
        productId: p.productId,
        name: p.name,
        category: p.category,
        unit: p.unit,
        avgMrp: p.avgMrp,
        avgPricePerUnit: p.avgPricePerUnit,
        grossSales: p.totalRevenue,
        discountAmount: p.totalDiscount,
        discountRatePct: p.discountRatePct,
        voidAmount: p.voidAmount,
      }));

    return {
      summary: {
        grossRevenue,
        totalDiscount,
        overallDiscountRatePct:
          grossRevenue + totalDiscount > 0
            ? (totalDiscount / (grossRevenue + totalDiscount)) * 100
            : 0,
        discountedLineSharePct: totalLines > 0 ? (discountedLines / totalLines) * 100 : 0,
        avgMrpRealizationPct:
          totalExpectedMrpValue > 0 ? (grossRevenue / totalExpectedMrpValue) * 100 : 100,
        voidAmount,
        voidLineCount,
      },
      byDiscountType,
      byCategory,
      byPaymentMode,
      mostDiscountedProducts,
    };
  }

  getBasketAnalysis(filter: ScopeFilter = {}, minCoOccurrences = 2): BasketAnalysisResponse {
    const productMetaLookup = new Map<string, { name: string; category: string }>();
    const prodOrderFreq = new Map<string, number>();
    const pairStats = new Map<string, { a: string; b: string; count: number; revenue: number }>();

    let totalOrdersAnalyzed = 0;
    let multiItemOrders = 0;
    let totalDistinctItemsAcrossOrders = 0;
    let totalOrderRevenue = 0;

    const bundleMap = new Map<
      string,
      {
        orders: number;
        lines: number;
        quantity: number;
        revenue: number;
        discount: number;
        components: Map<string, { name: string; count: number; revenue: number }>;
      }
    >();

    for (const slice of this.slices.values()) {
      for (const [pid, meta] of slice.products.entries()) {
        if (!productMetaLookup.has(pid)) {
          productMetaLookup.set(pid, { name: meta.name, category: meta.category });
        }
      }

      for (const order of slice.basketOrders) {
        const stMeta = slice.basketStoreDict[order.storeIdx];
        if (!stMeta || !matchesScope(stMeta.region, stMeta.storeKey, filter)) continue;
        totalOrdersAnalyzed += 1;
        totalOrderRevenue += order.revenue;
        const n = order.itemIndices.length;
        totalDistinctItemsAcrossOrders += n;

        const pids: string[] = new Array(n);
        for (let k = 0; k < n; k++) {
          const pid = slice.basketProductDict[order.itemIndices[k]];
          pids[k] = pid;
          prodOrderFreq.set(pid, (prodOrderFreq.get(pid) || 0) + 1);
        }

        if (n >= 2) {
          multiItemOrders += 1;
          const cappedLen = n > 35 ? 35 : n;
          for (let i = 0; i < cappedLen; i++) {
            for (let j = i + 1; j < cappedLen; j++) {
              const p1 = pids[i];
              const p2 = pids[j];
              const [a, b] = p1 < p2 ? [p1, p2] : [p2, p1];
              const key = `${a}\x1f${b}`;
              const ex = pairStats.get(key);
              if (ex) {
                ex.count += 1;
                ex.revenue += order.revenue;
              } else {
                pairStats.set(key, { a, b, count: 1, revenue: order.revenue });
              }
            }
          }
        }
      }

      for (const b of slice.bundleStats.values()) {
        if (!matchesScope(b.region, b.storeKey, filter)) continue;
        let entry = bundleMap.get(b.bundleName);
        if (!entry) {
          entry = {
            orders: 0,
            lines: 0,
            quantity: 0,
            revenue: 0,
            discount: 0,
            components: new Map(),
          };
          bundleMap.set(b.bundleName, entry);
        }
        entry.orders += b.orders;
        entry.lines += b.lines;
        entry.quantity += b.qty;
        entry.revenue += b.revenue;
        entry.discount += b.discount;
        for (const [cid, comp] of b.components.entries()) {
          const ce = entry.components.get(cid);
          if (ce) {
            ce.count += comp.count;
            ce.revenue += comp.revenue;
          } else {
            entry.components.set(cid, { ...comp });
          }
        }
      }
    }

    const pairs = Array.from(pairStats.values())
      .filter((p) => p.count >= minCoOccurrences)
      .sort((a, b) => b.count - a.count)
      .slice(0, 60)
      .map((p) => {
        const freqA = prodOrderFreq.get(p.a) || 1;
        const freqB = prodOrderFreq.get(p.b) || 1;
        const support = totalOrdersAnalyzed > 0 ? p.count / totalOrdersAnalyzed : 0;
        const confAtoB = p.count / freqA;
        const confBtoA = p.count / freqB;
        const probB = totalOrdersAnalyzed > 0 ? freqB / totalOrdersAnalyzed : 0;
        const lift = probB > 0 ? confAtoB / probB : 0;
        const metaA = productMetaLookup.get(p.a);
        const metaB = productMetaLookup.get(p.b);
        return {
          productAId: p.a,
          productAName: metaA?.name || p.a,
          productACategory: metaA?.category || 'Uncategorized',
          productBId: p.b,
          productBName: metaB?.name || p.b,
          productBCategory: metaB?.category || 'Uncategorized',
          coOccurrences: p.count,
          supportPct: support * 100,
          confidenceAtoBPct: confAtoB * 100,
          confidenceBtoAPct: confBtoA * 100,
          lift,
          combinedRevenue: p.revenue,
        };
      });

    const bundles = Array.from(bundleMap.entries())
      .map(([bundleName, b]) => ({
        bundleName,
        orders: b.orders,
        lines: b.lines,
        quantity: b.quantity,
        revenue: b.revenue,
        discount: b.discount,
        shareOfTotalRevenuePct: totalOrderRevenue > 0 ? (b.revenue / totalOrderRevenue) * 100 : 0,
        topComponents: Array.from(b.components.values())
          .sort((a, b2) => b2.revenue - a.revenue)
          .slice(0, 8),
      }))
      .sort((a, b) => b.revenue - a.revenue);

    return {
      totalOrdersAnalyzed,
      multiItemOrders,
      avgItemsPerOrder:
        totalOrdersAnalyzed > 0 ? totalDistinctItemsAcrossOrders / totalOrdersAnalyzed : 0,
      avgBasketValue: totalOrdersAnalyzed > 0 ? totalOrderRevenue / totalOrdersAnalyzed : 0,
      pairs,
      bundles,
    };
  }

  getTimingAnalysis(filter: ScopeFilter = {}): TimingAnalysisResponse {
    const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const dateMap = new Map<string, { revenue: number; quantity: number; orders: number }>();
    const weekdayDateCounts = new Map<number, Set<string>>();
    const weekdayMap = new Map<number, { revenue: number; quantity: number; orders: number }>();
    const hourMap = new Map<number, { revenue: number; quantity: number; orders: number }>();
    const heatmapMap = new Map<string, { revenue: number; orders: number }>();

    for (let w = 0; w < 7; w++) {
      weekdayMap.set(w, { revenue: 0, quantity: 0, orders: 0 });
      weekdayDateCounts.set(w, new Set());
    }
    for (let h = 0; h < 24; h++) {
      hourMap.set(h, { revenue: 0, quantity: 0, orders: 0 });
    }

    for (const slice of this.slices.values()) {
      for (const d of slice.dailyStoreStats.values()) {
        if (!matchesScope(d.region, d.storeKey, filter)) continue;
        const ex = dateMap.get(d.date);
        if (ex) {
          ex.revenue += d.revenue;
          ex.quantity += d.qty;
          ex.orders += d.orders;
        } else {
          dateMap.set(d.date, { revenue: d.revenue, quantity: d.qty, orders: d.orders });
        }
        const wd = getWeekdayInfo(d.date);
        weekdayDateCounts.get(wd.index)?.add(d.date);
      }

      for (const t of slice.timingStats.values()) {
        if (!matchesScope(t.region, t.storeKey, filter)) continue;
        const wd = weekdayMap.get(t.weekdayIndex);
        if (wd) {
          wd.revenue += t.revenue;
          wd.quantity += t.qty;
          wd.orders += t.orders;
        }
        const hr = hourMap.get(t.hour);
        if (hr) {
          hr.revenue += t.revenue;
          hr.quantity += t.qty;
          hr.orders += t.orders;
        }
        const hk = `${t.weekdayIndex}\x1f${t.hour}`;
        const hm = heatmapMap.get(hk);
        if (hm) {
          hm.revenue += t.revenue;
          hm.orders += t.orders;
        } else {
          heatmapMap.set(hk, { revenue: t.revenue, orders: t.orders });
        }
      }
    }

    const byDate = Array.from(dateMap.entries())
      .map(([date, d]) => ({
        date,
        weekday: getWeekdayInfo(date).label,
        revenue: d.revenue,
        quantity: d.quantity,
        orders: d.orders,
        avgOrderValue: d.orders > 0 ? d.revenue / d.orders : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const byWeekday = Array.from(weekdayMap.entries()).map(([weekdayIndex, v]) => {
      const daysObserved = Math.max(1, weekdayDateCounts.get(weekdayIndex)?.size || 1);
      return {
        weekdayIndex,
        weekday: WEEKDAYS[weekdayIndex],
        revenue: v.revenue,
        quantity: v.quantity,
        orders: v.orders,
        avgDailyRevenue: v.revenue / daysObserved,
      };
    });

    const formatHour = (h: number) => {
      if (h === 0) return '12 AM';
      if (h < 12) return `${h} AM`;
      if (h === 12) return '12 PM';
      return `${h - 12} PM`;
    };

    const byHour = Array.from(hourMap.entries()).map(([hour, v]) => ({
      hour,
      label: formatHour(hour),
      revenue: v.revenue,
      quantity: v.quantity,
      orders: v.orders,
    }));

    const heatmap: TimingAnalysisResponse['heatmap'] = [];
    for (let w = 0; w < 7; w++) {
      for (let h = 0; h < 24; h++) {
        const v = heatmapMap.get(`${w}\x1f${h}`);
        heatmap.push({
          weekdayIndex: w,
          weekday: WEEKDAYS[w],
          hour: h,
          revenue: v?.revenue || 0,
          orders: v?.orders || 0,
        });
      }
    }

    const peakDate =
      byDate.length > 0
        ? [...byDate].sort((a, b) => b.revenue - a.revenue)[0]
        : null;
    const peakWeekday =
      byWeekday.some((w) => w.revenue > 0)
        ? [...byWeekday].sort((a, b) => b.revenue - a.revenue)[0]
        : null;
    const peakHour =
      byHour.some((h) => h.revenue > 0)
        ? [...byHour].sort((a, b) => b.revenue - a.revenue)[0]
        : null;

    return {
      dateRange:
        byDate.length > 0
          ? { min: byDate[0].date, max: byDate[byDate.length - 1].date }
          : null,
      peakDate: peakDate
        ? { date: peakDate.date, revenue: peakDate.revenue, orders: peakDate.orders }
        : null,
      peakWeekday: peakWeekday
        ? { weekday: peakWeekday.weekday, revenue: peakWeekday.revenue, orders: peakWeekday.orders }
        : null,
      peakHour: peakHour
        ? { hour: peakHour.hour, label: peakHour.label, revenue: peakHour.revenue, orders: peakHour.orders }
        : null,
      byDate,
      byWeekday,
      byHour,
      heatmap,
    };
  }

  getDataChecks(params: {
    region?: string;
    store?: string;
    discountThresholdPct?: number;
    flagScientificBarcodes?: boolean;
  }): DataChecksResponse {
    const discountThresholdPct = Math.min(Math.max(params.discountThresholdPct ?? 25, 1), 95);
    const flagScientificBarcodes = params.flagScientificBarcodes ?? true;
    const filter: ScopeFilter = { region: params.region, store: params.store };

    let totalRowsAudited = 0;
    const counts = new Map<string, IssueBucket>();
    const samples: DataIssueSample[] = [];

    // Aggregate cross-file product metadata consistency
    const mergedProdConsistency = new Map<
      string,
      {
        names: Set<string>;
        categories: Set<string>;
        units: Set<string>;
        barcodes: Set<string>;
        mrps: Set<number>;
        occurrences: number;
      }
    >();

    for (const slice of this.slices.values()) {
      // Count scoped rows
      for (const st of slice.stores.values()) {
        if (matchesScope(st.region, st.storeKey, filter)) {
          totalRowsAudited += st.lineCount;
        }
      }

      const isGlobal = (!filter.region || filter.region === 'ALL') && (!filter.store || filter.store === 'ALL');

      if (isGlobal) {
        for (const [code, bucket] of slice.dataIssues.counts.entries()) {
          if (code === 'SCIENTIFIC_BARCODE' && !flagScientificBarcodes) continue;
          if (code === 'EXCESSIVE_DISCOUNT') continue; // computed dynamically from threshold below
          const ex = counts.get(code) || { count: 0, affectedRevenue: 0 };
          ex.count += bucket.count;
          ex.affectedRevenue += bucket.affectedRevenue;
          counts.set(code, ex);
        }
      }

      for (const s of slice.dataIssues.samples) {
        if (s.issueCode === 'SCIENTIFIC_BARCODE' && !flagScientificBarcodes) continue;
        if (s.issueCode === 'EXCESSIVE_DISCOUNT') continue;
        if (filter.region && filter.region !== 'ALL' && s.region !== filter.region) continue;
        if (filter.store && filter.store !== 'ALL' && !filter.store.endsWith(`||${s.storeName}`)) continue;
        if (!isGlobal) {
          const ex = counts.get(s.issueCode) || { count: 0, affectedRevenue: 0 };
          ex.count += 1;
          counts.set(s.issueCode, ex);
        }
        if (samples.length < 300) {
          samples.push(s);
        }
      }

      // Dynamic discount threshold evaluation
      for (const hd of slice.dataIssues.highDiscountRows) {
        if (hd.discountPct < discountThresholdPct) continue;
        if (filter.region && filter.region !== 'ALL' && hd.sample.region !== filter.region) continue;
        if (filter.store && filter.store !== 'ALL' && !filter.store.endsWith(`||${hd.sample.storeName}`))
          continue;
        const ex = counts.get('EXCESSIVE_DISCOUNT') || { count: 0, affectedRevenue: 0 };
        ex.count += 1;
        ex.affectedRevenue += hd.revenue;
        counts.set('EXCESSIVE_DISCOUNT', ex);
        if (samples.length < 350) {
          samples.push(hd.sample);
        }
      }

      for (const [pid, meta] of slice.products.entries()) {
        let entry = mergedProdConsistency.get(pid);
        if (!entry) {
          entry = {
            names: new Set(),
            categories: new Set(),
            units: new Set(),
            barcodes: new Set(),
            mrps: new Set(),
            occurrences: 0,
          };
          mergedProdConsistency.set(pid, entry);
        }
        meta.namesSeen.forEach((v) => entry!.names.add(v));
        meta.categoriesSeen.forEach((v) => entry!.categories.add(v));
        meta.unitsSeen.forEach((v) => entry!.units.add(v));
        meta.barcodesSeen.forEach((v) => entry!.barcodes.add(v));
        meta.mrpsSeen.forEach((v) => entry!.mrps.add(v));
        entry.occurrences += meta.occurrences;
      }
    }

    const inconsistentProducts: DataChecksResponse['inconsistentProducts'] = [];
    for (const [productId, c] of mergedProdConsistency.entries()) {
      if (c.names.size > 1) {
        inconsistentProducts.push({
          productId,
          issueType: 'Multiple Product Names',
          values: Array.from(c.names).slice(0, 4),
          occurrences: c.occurrences,
        });
      }
      if (c.categories.size > 1) {
        inconsistentProducts.push({
          productId,
          issueType: 'Conflicting Categories',
          values: Array.from(c.categories).slice(0, 4),
          occurrences: c.occurrences,
        });
      }
      if (c.units.size > 1) {
        inconsistentProducts.push({
          productId,
          issueType: 'Conflicting Units of Measure',
          values: Array.from(c.units).slice(0, 4),
          occurrences: c.occurrences,
        });
      }
      if (c.mrps.size > 1) {
        const vals = Array.from(c.mrps).sort((a, b) => a - b);
        const minM = vals[0];
        const maxM = vals[vals.length - 1];
        if (minM > 0 && (maxM - minM) / minM > 0.15) {
          inconsistentProducts.push({
            productId,
            issueType: 'MRP Variance (>15%)',
            values: vals.slice(0, 4).map((v) => v.toFixed(2)),
            occurrences: c.occurrences,
          });
        }
      }
    }

    if (inconsistentProducts.length > 0) {
      counts.set('INCONSISTENT_METADATA', {
        count: inconsistentProducts.length,
        affectedRevenue: 0,
      });
    }

    const categories: DataIssueCategorySummary[] = Object.entries(ISSUE_CATALOG)
      .map(([issueCode, meta]) => {
        const b = counts.get(issueCode);
        return {
          issueCode,
          label: meta.label,
          description: meta.description,
          severity: meta.severity,
          count: b?.count || 0,
          affectedRevenue: b?.affectedRevenue || 0,
        };
      })
      .sort((a, b) => b.count - a.count);

    let criticalCount = 0;
    let warningCount = 0;
    let infoCount = 0;
    let totalIssuesFound = 0;
    for (const c of categories) {
      totalIssuesFound += c.count;
      if (c.severity === 'critical') criticalCount += c.count;
      else if (c.severity === 'warning') warningCount += c.count;
      else infoCount += c.count;
    }

    const cleanRowRatePct =
      totalRowsAudited > 0
        ? Math.max(0, ((totalRowsAudited - Math.min(totalRowsAudited, criticalCount + warningCount)) / totalRowsAudited) * 100)
        : 100;

    return {
      totalRowsAudited,
      totalIssuesFound,
      criticalCount,
      warningCount,
      infoCount,
      cleanRowRatePct,
      discountThresholdPct,
      categories,
      inconsistentProducts: inconsistentProducts.slice(0, 100),
      samples,
    };
  }
}

export const analyticsStore = new AnalyticsStore();
