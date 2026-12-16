import ExcelJS from 'exceljs';
import type { ExportListId } from '../src/types/pio.ts';
import { stockStore } from './stockStore.ts';
import { analyticsStore } from './store.ts';

export interface ListExportParams {
  list: ExportListId;
  region?: string;
  store?: string;
  category?: string;
  subCategory?: string;
  brand?: string;
  unit?: string;
  search?: string;
  sortBy?: string;
  limit?: number;
  viewMode?: 'revenue' | 'quantity' | 'orders';
  tier?: '50' | '80' | '90' | 'tail' | 'all';
  forecastDays?: number;
  productId?: string;
  productIds?: string[];
  mode?: 'products' | 'locations';
  locationDimension?: 'region' | 'store';
  topN?: number;
  bottomN?: number;
  metric?: 'revenue' | 'quantity' | 'orders';
  minCoOccurrences?: number;
  discountThresholdPct?: number;
  flagScientificBarcodes?: boolean;
  issueCode?: string;
  coverDays?: number;
  urgentDays?: number;
  status?: string;
}

// Neutralize spreadsheet formula injection in text cells
function safeCellValue(val: unknown): string | number | boolean | null {
  if (val == null) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? Number(val.toFixed(4)) : 0;
  if (typeof val === 'boolean') return val;
  const s = String(val);
  if (/^[=+\-@\t\r]/.test(s)) {
    return `'${s}`;
  }
  return s;
}

function slugify(raw: string, maxLen = 36): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, maxLen) || 'data'
  );
}

function addSingleListSheet(
  wb: ExcelJS.Workbook,
  rawName: string,
  headers: string[],
  rows: Array<Array<unknown>>,
) {
  const cleanName = rawName.replace(/[[\]:*?/\\]/g, ' ').trim().slice(0, 31) || 'List';
  const ws = wb.addWorksheet(cleanName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headerRow = ws.addRow(headers);
  headerRow.font = { bold: true, color: { argb: 'FFF6F5F0' }, size: 10 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1C1C1A' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 22;

  for (const row of rows) {
    ws.addRow(row.map(safeCellValue));
  }

  headers.forEach((h, idx) => {
    let maxLen = h.length + 3;
    const sampleLimit = Math.min(rows.length, 80);
    for (let r = 0; r < sampleLimit; r++) {
      const cellStr = String(rows[r][idx] ?? '');
      if (cellStr.length + 2 > maxLen) {
        maxLen = cellStr.length + 2;
      }
    }
    ws.getColumn(idx + 1).width = Math.min(46, Math.max(12, maxLen));
  });
}

export async function buildListWorkbookBuffer(
  params: ListExportParams,
): Promise<{ buffer: Buffer; fileName: string }> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PIO Analyser';
  wb.created = new Date();

  const scopeSlug =
    params.store && params.store !== 'ALL'
      ? slugify(params.store.split('||').pop() || 'store')
      : params.region && params.region !== 'ALL'
        ? slugify(params.region)
        : 'all-regions';

  let fileBase = `${params.list}-${scopeSlug}`;

  switch (params.list) {
    case 'loaded-datasets': {
      const ov = analyticsStore.getOverview({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Loaded Regional Datasets',
        [
          'File Name',
          'Regions',
          'Rows',
          'Orders',
          'Stores',
          'Products',
          'Gross Sales',
          'Date Min',
          'Date Max',
          'Schema Valid',
          'Duplicate Flag',
        ],
        ov.files.map((f) => [
          f.fileName,
          f.regions.join(', '),
          f.rowCount,
          f.orderCount,
          f.storeCount,
          f.productCount,
          Number(f.totalRevenue.toFixed(2)),
          f.dateRange?.min || '',
          f.dateRange?.max || '',
          f.schemaValidation.matchesBaseline ? 'Matched' : 'Mismatch',
          f.isDuplicate ? f.duplicateReason || 'Duplicate' : 'Unique',
        ]),
      );
      fileBase = `loaded-datasets-${scopeSlug}`;
      break;
    }

    case 'product-catalog': {
      const sortRaw = params.sortBy;
      const sortBy =
        sortRaw === 'quantity' || sortRaw === 'orders' || sortRaw === 'discount' || sortRaw === 'name'
          ? sortRaw
          : 'revenue';
      const list = analyticsStore.getProductsList({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        brand: params.brand,
        unit: params.unit,
        search: params.search,
        sortBy,
        limit: 20000,
      });

      addSingleListSheet(
        wb,
        'Products Catalog',
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'Size',
          'Barcode',
          'Avg MRP',
          'Total Quantity',
          'Total Revenue',
          'Avg Price / Unit',
          'Total Discount',
          'Discount Rate %',
          'Orders',
          'Active Stores',
          'Voids',
          'Sales Share %',
        ],
        list.items.map((p, idx) => [
          idx + 1,
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.brand,
          p.unit,
          p.size,
          p.barcode,
          Number(p.avgMrp.toFixed(2)),
          Number(p.totalQuantity.toFixed(3)),
          Number(p.totalRevenue.toFixed(2)),
          Number(p.avgPricePerUnit.toFixed(2)),
          Number(p.totalDiscount.toFixed(2)),
          Number(p.discountRatePct.toFixed(2)),
          p.orderCount,
          p.storeCount,
          p.voidCount,
          Number(p.revenueSharePct.toFixed(3)),
        ]),
      );
      fileBase = `products-catalog-by-${sortBy}-${scopeSlug}`;
      break;
    }

    case 'product-store-breakdown': {
      const detail = params.productId
        ? analyticsStore.getProductDetail(params.productId, {
            region: params.region,
            store: params.store,
          })
        : null;

      addSingleListSheet(
        wb,
        'Store Performance Breakdown',
        [
          'Rank',
          'Store Code',
          'Store Name',
          'Region',
          'Quantity',
          'Unit',
          'Orders',
          'Revenue',
          'Discount',
          'Void Amount',
          'Share %',
        ],
        (detail?.storeBreakdown || []).map((st, idx) => [
          idx + 1,
          st.storeCode,
          st.storeName,
          st.region,
          Number(st.quantity.toFixed(3)),
          detail?.product.unit || '',
          st.orders,
          Number(st.revenue.toFixed(2)),
          Number(st.discount.toFixed(2)),
          Number(st.voidAmount.toFixed(2)),
          Number(st.sharePct.toFixed(2)),
        ]),
      );
      fileBase = `store-breakdown-${slugify(detail?.product.name || params.productId || 'product')}-${scopeSlug}`;
      break;
    }

    case 'ranked-product-sales': {
      const sortBy =
        params.sortBy === 'quantity' || params.sortBy === 'orders' ? params.sortBy : 'revenue';
      const limit = Math.min(Math.max(params.limit || 100, 10), 20000);
      const sales = analyticsStore.getProductSales({
        region: params.region,
        store: params.store,
        category: params.category,
        sortBy,
        limit,
      });

      addSingleListSheet(
        wb,
        `Ranked Products Top ${sales.items.length}`,
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Brand',
          'Category',
          'Sub Category',
          'Unit',
          'Gross Sales',
          'Quantity Sold',
          'Orders',
          'Active Stores',
          'Sales Share %',
        ],
        sales.items.map((p, idx) => [
          idx + 1,
          p.productId,
          p.name,
          p.brand,
          p.category,
          p.subCategory,
          p.unit,
          Number(p.totalRevenue.toFixed(2)),
          Number(p.totalQuantity.toFixed(3)),
          p.orderCount,
          p.storeCount,
          Number(p.revenueSharePct.toFixed(3)),
        ]),
      );
      const catSlug =
        params.category && params.category !== 'ALL' ? `-${slugify(params.category, 20)}` : '';
      fileBase = `ranked-product-performance-top-${sales.items.length}-by-${sortBy}${catSlug}-${scopeSlug}`;
      break;
    }

    case 'contribution-products': {
      const viewMode =
        params.viewMode === 'quantity' || params.viewMode === 'orders'
          ? params.viewMode
          : 'revenue';
      const contrib = analyticsStore.getContribution(
        { region: params.region, store: params.store },
        { productLimit: 20000, sortBy: viewMode },
      );

      addSingleListSheet(
        wb,
        'Individual Product Shares',
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Unit',
          'Sales Value',
          'Sales Share %',
          'Quantity Sold',
          'Qty Share %',
          'No of Bills',
          'Bills Share %',
          viewMode === 'quantity'
            ? 'Cumulative Qty %'
            : viewMode === 'orders'
              ? 'Cumulative Bills %'
              : 'Cumulative Sales %',
        ],
        contrib.byProduct.map((p, idx) => [
          idx + 1,
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.unit,
          Number(p.revenue.toFixed(2)),
          Number(p.revenueSharePct.toFixed(3)),
          Number(p.quantity.toFixed(3)),
          Number(p.quantitySharePct.toFixed(3)),
          p.orders,
          Number(p.ordersSharePct.toFixed(3)),
          Number(p.cumulativeRevenuePct.toFixed(2)),
        ]),
      );
      fileBase = `individual-product-shares-by-${viewMode}-${scopeSlug}`;
      break;
    }

    case 'contribution-categories': {
      const viewMode =
        params.viewMode === 'quantity' || params.viewMode === 'orders'
          ? params.viewMode
          : 'revenue';
      const contrib = analyticsStore.getContribution(
        { region: params.region, store: params.store },
        { productLimit: 10, sortBy: viewMode },
      );
      addSingleListSheet(
        wb,
        'Category Share',
        [
          'Rank',
          'Category',
          'Products',
          'Sales Value',
          'Sales Share %',
          'Quantity',
          'Qty Share %',
          'No of Bills',
          'Bills Share %',
        ],
        contrib.byCategory.map((c, idx) => [
          idx + 1,
          c.name,
          c.productCount,
          Number(c.revenue.toFixed(2)),
          Number(c.revenueSharePct.toFixed(2)),
          Number(c.quantity.toFixed(3)),
          Number(c.quantitySharePct.toFixed(2)),
          c.orders,
          Number(c.ordersSharePct.toFixed(2)),
        ]),
      );
      fileBase = `category-contribution-by-${viewMode}-${scopeSlug}`;
      break;
    }

    case 'contribution-subcategories': {
      const viewMode =
        params.viewMode === 'quantity' || params.viewMode === 'orders'
          ? params.viewMode
          : 'revenue';
      const contrib = analyticsStore.getContribution(
        { region: params.region, store: params.store },
        { productLimit: 500, sortBy: viewMode },
      );
      addSingleListSheet(
        wb,
        'Sub-Category Contribution',
        [
          'Rank',
          'Sub Category',
          'Category',
          'Sales Value',
          'Sales Share %',
          'Quantity',
          'Qty Share %',
          'No of Bills',
          'Bills Share %',
        ],
        contrib.bySubCategory.map((s, idx) => [
          idx + 1,
          s.name,
          s.category,
          Number(s.revenue.toFixed(2)),
          Number(s.revenueSharePct.toFixed(2)),
          Number(s.quantity.toFixed(3)),
          Number(s.quantitySharePct.toFixed(2)),
          s.orders,
          Number(s.ordersSharePct.toFixed(2)),
        ]),
      );
      fileBase = `subcategory-contribution-by-${viewMode}-${scopeSlug}`;
      break;
    }

    case 'concentration-buckets': {
      const conc = analyticsStore.getConcentration({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Top-N Product Dependency',
        ['Cohort / Metric', 'Product Count', 'Sales Value', 'Sales Share %', 'Quantity Share %'],
        [
          ['Total Active Products', conc.totalProducts, Number(conc.totalRevenue.toFixed(2)), 100, 100],
          ['SKUs for 50% of Sales', conc.productsFor50Pct, '', 50, ''],
          ['SKUs for 80% of Sales (Pareto)', conc.productsFor80Pct, '', 80, ''],
          ['SKUs for 90% of Sales', conc.productsFor90Pct, '', 90, ''],
          [`HHI Concentration (${conc.hhiLabel})`, Number(conc.hhiIndex.toFixed(1)), '', '', ''],
          ...conc.topBuckets.map((b) => [
            b.label,
            b.count,
            Number(b.revenue.toFixed(2)),
            Number(b.revenueSharePct.toFixed(2)),
            Number(b.quantitySharePct.toFixed(2)),
          ]),
        ],
      );
      fileBase = `top-n-product-dependency-${scopeSlug}`;
      break;
    }

    case 'concentration-pareto': {
      const conc = analyticsStore.getConcentration({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Pareto Concentration Curve',
        ['Rank', 'Catalog %', 'Cumulative Sales %', 'Cumulative Qty %', 'Product at Rank'],
        conc.paretoCurve.map((pt) => [
          pt.rank,
          Number(pt.productPct.toFixed(2)),
          Number(pt.cumulativeRevenuePct.toFixed(2)),
          Number(pt.cumulativeQuantityPct.toFixed(2)),
          pt.productName,
        ]),
      );
      fileBase = `pareto-concentration-curve-${scopeSlug}`;
      break;
    }

    case 'concentration-categories': {
      const conc = analyticsStore.getConcentration({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Category Concentration',
        ['Category', 'Active Products', 'Category Sales', 'Top 5 Share %', 'Top 10 Share %'],
        conc.categoryConcentration.map((c) => [
          c.category,
          c.totalProducts,
          Number(c.revenue.toFixed(2)),
          Number(c.top5SharePct.toFixed(2)),
          Number(c.top10SharePct.toFixed(2)),
        ]),
      );
      fileBase = `category-concentration-${scopeSlug}`;
      break;
    }

    case 'concentration-tier': {
      const conc = analyticsStore.getConcentration({ region: params.region, store: params.store });
      const tier = params.tier || '80';
      let list = conc.rankedProducts;
      let sheetTitle = 'All Active Products';
      if (tier === '50') {
        list = conc.rankedProducts.slice(0, conc.productsFor50Pct);
        sheetTitle = 'Products for 50% Sales';
      } else if (tier === '80') {
        list = conc.rankedProducts.slice(0, conc.productsFor80Pct);
        sheetTitle = 'Products for 80% Sales';
      } else if (tier === '90') {
        list = conc.rankedProducts.slice(0, conc.productsFor90Pct);
        sheetTitle = 'Products for 90% Sales';
      } else if (tier === 'tail') {
        list = conc.rankedProducts.slice(conc.productsFor90Pct);
        sheetTitle = 'Slow-Moving Tail (Last 10%)';
      }
      addSingleListSheet(
        wb,
        sheetTitle,
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'No of Bills',
          'Quantity',
          'Sales Value',
          'Sales Share %',
          'Cumulative Sales %',
        ],
        list.map((p) => [
          p.rank,
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.brand,
          p.unit,
          p.orders,
          Number(p.quantity.toFixed(3)),
          Number(p.revenue.toFixed(2)),
          Number(p.revenueSharePct.toFixed(3)),
          Number(p.cumulativeRevenuePct.toFixed(2)),
        ]),
      );
      fileBase = `concentration-tier-${tier}-${scopeSlug}`;
      break;
    }

    case 'comparison-products': {
      const comp = analyticsStore.getComparison({
        mode: 'products',
        productIds: params.productIds || [],
        locationDimension: 'region',
        region: params.region,
        store: params.store,
      });

      addSingleListSheet(
        wb,
        'Side-by-Side Comparison',
        [
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'Size',
          'Avg MRP',
          'Sales',
          'Quantity',
          'Realized Price / Unit',
          'MRP Realization %',
          'Orders',
          'Order Reach %',
          'Discount',
          'Discount %',
          'Void Count',
          'Void Amount',
          'Void %',
          'Active Stores',
          'Rev / Store',
        ],
        comp.products.map((p) => [
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.brand,
          p.unit,
          p.size,
          Number(p.avgMrp.toFixed(2)),
          Number(p.revenue.toFixed(2)),
          Number(p.quantity.toFixed(3)),
          Number(p.avgPricePerUnit.toFixed(2)),
          Number(p.mrpRealizationPct.toFixed(2)),
          p.orders,
          Number(p.orderReachPct.toFixed(2)),
          Number(p.discount.toFixed(2)),
          Number(p.discountRatePct.toFixed(2)),
          p.voidCount,
          Number(p.voidAmount.toFixed(2)),
          Number(p.voidRatePct.toFixed(2)),
          p.storeCount,
          Number(p.revenuePerStore.toFixed(2)),
        ]),
      );
      fileBase = `product-comparison-matrix-${scopeSlug}`;
      break;
    }

    case 'comparison-locations': {
      const dim = params.locationDimension === 'store' ? 'store' : 'region';
      const comp = analyticsStore.getComparison({
        mode: 'locations',
        productIds: params.productIds || [],
        locationDimension: dim,
        region: params.region,
        store: params.store,
      });

      const targetName = comp.products[0]?.name || 'product';
      const targetUnit = comp.products[0]?.unit || '';
      addSingleListSheet(
        wb,
        dim === 'store' ? 'Product Across Stores' : 'Product Across Regions',
        [
          'Location',
          'Detail',
          'Product',
          'Unit',
          'Sales',
          'Quantity',
          'Orders',
          'Order Reach %',
          'Avg Unit Price',
          'Discount',
          'Discount %',
          'Void Count',
          'Void Amount',
          'Void %',
        ],
        (comp.locationBreakdown || []).map((l) => [
          l.location,
          l.subLabel,
          targetName,
          targetUnit,
          Number(l.revenue.toFixed(2)),
          Number(l.quantity.toFixed(3)),
          l.orders,
          Number(l.orderReachPct.toFixed(2)),
          Number(l.avgPricePerUnit.toFixed(2)),
          Number(l.discount.toFixed(2)),
          Number(l.discountRatePct.toFixed(2)),
          l.voidCount,
          Number(l.voidAmount.toFixed(2)),
          Number(l.voidRatePct.toFixed(2)),
        ]),
      );
      fileBase = `${slugify(targetName, 24)}-across-${dim}s-${scopeSlug}`;
      break;
    }

    case 'top-of-store-top': {
      const topN = params.topN || 25;
      const metric = params.metric || 'revenue';
      const data = analyticsStore.getTopOfStore({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        topN,
        bottomN: params.bottomN || 15,
        metric,
      });

      addSingleListSheet(
        wb,
        `Top ${data.topProducts.length} Products`,
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'Sales Value',
          'Quantity',
          'No of Bills',
          'Sales Share %',
        ],
        data.topProducts.map((p, i) => [
          i + 1,
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.brand,
          p.unit,
          Number(p.totalRevenue.toFixed(2)),
          Number(p.totalQuantity.toFixed(3)),
          p.orderCount,
          Number(p.revenueSharePct.toFixed(3)),
        ]),
      );
      fileBase = `top-${data.topProducts.length}-products-by-${metric}-${scopeSlug}`;
      break;
    }

    case 'top-of-store-bottom': {
      const bottomN = params.bottomN || 15;
      const metric = params.metric || 'revenue';
      const data = analyticsStore.getTopOfStore({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        topN: params.topN || 25,
        bottomN,
        metric,
      });

      addSingleListSheet(
        wb,
        `Bottom ${data.bottomProducts.length} Products`,
        [
          'Rank (Slowest)',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'Sales Value',
          'Quantity',
          'No of Bills',
          'Sales Share %',
        ],
        data.bottomProducts.map((p, i) => [
          i + 1,
          p.productId,
          p.name,
          p.category,
          p.subCategory,
          p.brand,
          p.unit,
          Number(p.totalRevenue.toFixed(2)),
          Number(p.totalQuantity.toFixed(3)),
          p.orderCount,
          Number(p.revenueSharePct.toFixed(3)),
        ]),
      );
      fileBase = `bottom-${data.bottomProducts.length}-products-by-${metric}-${scopeSlug}`;
      break;
    }

    case 'basket-bundles': {
      const data = analyticsStore.getBasketAnalysis(
        { region: params.region, store: params.store },
        params.minCoOccurrences || 2,
      );
      addSingleListSheet(
        wb,
        'Explicit Bundle Sales',
        [
          'Bundle Name',
          'Orders',
          'Component Lines',
          'Quantity',
          'Revenue',
          'Discount',
          'Share of Sales %',
          'Top Component Items',
        ],
        data.bundles.map((b) => [
          b.bundleName,
          b.orders,
          b.lines,
          Number(b.quantity.toFixed(3)),
          Number(b.revenue.toFixed(2)),
          Number(b.discount.toFixed(2)),
          Number(b.shareOfTotalRevenuePct.toFixed(2)),
          b.topComponents.map((c) => `${c.name} (${c.count}x)`).join(', '),
        ]),
      );
      fileBase = `explicit-bundle-sales-${scopeSlug}`;
      break;
    }

    case 'basket-pairs': {
      const minCo = params.minCoOccurrences || 3;
      const data = analyticsStore.getBasketAnalysis(
        { region: params.region, store: params.store },
        minCo,
      );
      addSingleListSheet(
        wb,
        'Frequently Bought Together',
        [
          'Rank',
          'Product A ID',
          'Product A',
          'Category A',
          'Product B ID',
          'Product B',
          'Category B',
          'Shared Orders',
          'Support %',
          'Conf (A->B) %',
          'Conf (B->A) %',
          'Lift',
          'Basket Revenue',
        ],
        data.pairs.map((p, idx) => [
          idx + 1,
          p.productAId,
          p.productAName,
          p.productACategory,
          p.productBId,
          p.productBName,
          p.productBCategory,
          p.coOccurrences,
          Number(p.supportPct.toFixed(3)),
          Number(p.confidenceAtoBPct.toFixed(2)),
          Number(p.confidenceBtoAPct.toFixed(2)),
          Number(p.lift.toFixed(2)),
          Number(p.combinedRevenue.toFixed(2)),
        ]),
      );
      fileBase = `frequently-bought-together-min-${minCo}-${scopeSlug}`;
      break;
    }

    case 'timing-by-date': {
      const data = analyticsStore.getTimingAnalysis({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Sales by Date',
        ['Date', 'Weekday', 'Gross Sales', 'Quantity', 'Orders', 'Avg Order Value'],
        data.byDate.map((d) => [
          d.date,
          d.weekday,
          Number(d.revenue.toFixed(2)),
          Number(d.quantity.toFixed(3)),
          d.orders,
          Number(d.avgOrderValue.toFixed(2)),
        ]),
      );
      fileBase = `sales-by-date-${scopeSlug}`;
      break;
    }

    case 'timing-by-weekday': {
      const data = analyticsStore.getTimingAnalysis({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Sales by Weekday',
        ['Weekday', 'Total Sales', 'Avg Daily Sales', 'Quantity', 'Orders'],
        data.byWeekday.map((w) => [
          w.weekday,
          Number(w.revenue.toFixed(2)),
          Number(w.avgDailyRevenue.toFixed(2)),
          Number(w.quantity.toFixed(3)),
          w.orders,
        ]),
      );
      fileBase = `sales-by-weekday-${scopeSlug}`;
      break;
    }

    case 'timing-by-hour': {
      const data = analyticsStore.getTimingAnalysis({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Sales by Hour',
        ['Hour (24h)', 'Label', 'Gross Sales', 'Quantity', 'Orders'],
        data.byHour.map((h) => [
          h.hour,
          h.label,
          Number(h.revenue.toFixed(2)),
          Number(h.quantity.toFixed(3)),
          h.orders,
        ]),
      );
      fileBase = `sales-by-hour-${scopeSlug}`;
      break;
    }

    case 'data-checks-inconsistent': {
      const data = analyticsStore.getDataChecks({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        discountThresholdPct: params.discountThresholdPct ?? 25,
        flagScientificBarcodes: params.flagScientificBarcodes ?? true,
      });
      addSingleListSheet(
        wb,
        'Conflicting Product Info',
        [
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Conflict Type',
          'Conflicting Values Seen',
          'Rows',
        ],
        data.inconsistentProducts.map((i) => [
          i.productId,
          i.productName,
          i.category,
          i.subCategory,
          i.issueType,
          i.values.join(' | '),
          i.occurrences,
        ]),
      );
      fileBase = `conflicting-product-info-${scopeSlug}`;
      break;
    }

    case 'data-checks-flagged': {
      const issueFilter =
        params.issueCode && params.issueCode !== 'ALL' ? params.issueCode : undefined;
      const data = analyticsStore.getDataChecks({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        issueCode: issueFilter,
        discountThresholdPct: params.discountThresholdPct ?? 25,
        flagScientificBarcodes: params.flagScientificBarcodes ?? true,
      });
      const filteredSamples = issueFilter
        ? data.samples.filter((s) => s.issueCode === issueFilter)
        : data.samples;

      addSingleListSheet(
        wb,
        'Flagged Records',
        [
          'Issue Code',
          'Severity',
          'File Name',
          'Row Number',
          'Region',
          'Store Name',
          'Bill / Order ID',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Check Note',
          'Found Value',
        ],
        filteredSamples.map((s) => [
          s.issueCode,
          s.severity,
          s.fileName,
          s.rowNumber,
          s.region,
          s.storeName,
          s.orderId,
          s.productId,
          s.productName,
          s.category,
          s.subCategory,
          s.detail,
          s.observedValue,
        ]),
      );
      const codeSlug = issueFilter ? `-${slugify(issueFilter, 24)}` : '';
      fileBase = `flagged-records${codeSlug}-${scopeSlug}`;
      break;
    }

    case 'prediction-products': {
      const forecastDays = Math.round(Math.min(365, Math.max(1, params.forecastDays ?? 30)));
      const data = analyticsStore.getPrediction({
        region: params.region,
        store: params.store,
        productId: params.productId,
        forecastDays,
        limit: params.limit || 500,
      });
      addSingleListSheet(
        wb,
        `Prediction (${forecastDays}d)`,
        [
          'Rank',
          'Store Name',
          'Region',
          'Product ID',
          'Product Name',
          'Category',
          'Unit',
          'Past Sales Value',
          'Past Qty',
          'Past No of Bills',
          'Trend',
          'Change %',
          `${forecastDays}d Expected Sales`,
          `${forecastDays}d Low Estimate`,
          `${forecastDays}d High Estimate`,
          `${forecastDays}d Expected Qty`,
          `${forecastDays}d Expected Bills`,
          'Reliability %',
        ],
        data.products.map((p, idx) => [
          idx + 1,
          p.storeName,
          p.region,
          p.productId,
          p.productName,
          p.category,
          p.unit,
          Number(p.observedRevenue.toFixed(2)),
          Number(p.observedQuantity.toFixed(3)),
          p.observedOrders,
          p.trend,
          Number(p.momentumPct.toFixed(2)),
          Number(p.forecastRevenue.toFixed(2)),
          Number(p.forecastRevenueLow.toFixed(2)),
          Number(p.forecastRevenueHigh.toFixed(2)),
          Number(p.forecastQuantity.toFixed(2)),
          p.forecastOrders,
          p.confidencePct,
        ]),
      );
      fileBase = `prediction-${forecastDays}d-${slugify(data.selectedStoreName || scopeSlug)}`;
      break;
    }

    case 'recommendation-store-buy': {
      const data = analyticsStore.getRecommendation({
        mode: 'store',
        region: params.region,
        store: params.store,
      });
      const sv = data.storeView;
      const combined = sv ? [...sv.prioritizeBuyMore, ...sv.introduceOpportunities] : [];
      addSingleListSheet(
        wb,
        'Store Buy More Priorities',
        [
          'Rank',
          'Action',
          'Priority Score',
          'Product ID',
          'Product Name',
          'Category',
          'Brand',
          'Unit',
          'Store Sales',
          'Store Qty',
          'Store Orders',
          'Order Reach %',
          'Momentum %',
          'Regional Avg Sales',
          'Reasoning',
        ],
        combined.map((item, idx) => [
          idx + 1,
          item.action,
          item.priorityScore,
          item.productId,
          item.productName,
          item.category,
          item.brand,
          item.unit,
          Number(item.storeRevenue.toFixed(2)),
          Number(item.storeQuantity.toFixed(3)),
          item.storeOrders,
          Number(item.orderReachPct.toFixed(2)),
          Number(item.momentumPct.toFixed(2)),
          Number(item.regionalAvgRevenue.toFixed(2)),
          item.reason,
        ]),
      );
      fileBase = `store-buy-more-${slugify(sv?.storeName || scopeSlug)}`;
      break;
    }

    case 'recommendation-store-drop': {
      const data = analyticsStore.getRecommendation({
        mode: 'store',
        region: params.region,
        store: params.store,
      });
      const sv = data.storeView;
      addSingleListSheet(
        wb,
        'Store Drop or Reduce',
        [
          'Rank',
          'Action',
          'Priority Score',
          'Product ID',
          'Product Name',
          'Category',
          'Brand',
          'Unit',
          'Store Sales',
          'Store Qty',
          'Store Orders',
          'Active Days',
          'Discount %',
          'Void %',
          'Momentum %',
          'Reasoning',
        ],
        (sv?.dropOrReduce || []).map((item, idx) => [
          idx + 1,
          item.action,
          item.priorityScore,
          item.productId,
          item.productName,
          item.category,
          item.brand,
          item.unit,
          Number(item.storeRevenue.toFixed(2)),
          Number(item.storeQuantity.toFixed(3)),
          item.storeOrders,
          `${item.activeDays}/${item.observedDays}`,
          Number(item.discountRatePct.toFixed(2)),
          Number(item.voidRatePct.toFixed(2)),
          Number(item.momentumPct.toFixed(2)),
          item.reason,
        ]),
      );
      fileBase = `store-drop-reduce-${slugify(sv?.storeName || scopeSlug)}`;
      break;
    }

    case 'recommendation-product-regions': {
      const data = analyticsStore.getRecommendation({
        mode: 'product',
        region: params.region,
        store: params.store,
        productId: params.productId,
      });
      const pv = data.productView;
      addSingleListSheet(
        wb,
        'Product Region Allocation',
        [
          'Region',
          'Recommendation',
          'Suggested Change',
          'Demand Index (x)',
          'Sales',
          'Quantity',
          'Orders',
          'Share of Region %',
          'Order Reach %',
          'Store Coverage',
          'Momentum %',
          'Reasoning',
        ],
        (pv?.regions || []).map((r) => [
          r.region,
          r.action,
          r.suggestedChange,
          Number(r.demandIndex.toFixed(2)),
          Number(r.revenue.toFixed(2)),
          Number(r.quantity.toFixed(3)),
          r.orders,
          Number(r.revenueShareOfRegionPct.toFixed(3)),
          Number(r.orderReachPct.toFixed(2)),
          `${r.activeStores}/${r.totalStoresInRegion} (${r.coveragePct.toFixed(0)}%)`,
          Number(r.momentumPct.toFixed(2)),
          r.reason,
        ]),
      );
      fileBase = `product-region-allocation-${slugify(pv?.productName || params.productId || 'product')}`;
      break;
    }

    case 'recommendation-product-stores': {
      const data = analyticsStore.getRecommendation({
        mode: 'product',
        region: params.region,
        store: params.store,
        productId: params.productId,
      });
      const pv = data.productView;
      const rows = pv ? [...pv.storesMore, ...pv.storesLess] : [];
      addSingleListSheet(
        wb,
        'Product Store Allocation',
        [
          'Store Name',
          'Store Code',
          'Region',
          'Recommendation',
          'Suggested Change',
          'Demand Index (x)',
          'Product Sales',
          'Product Qty',
          'Product Orders',
          'Share of Store %',
          'Order Reach %',
          'Store Total Sales',
          'Momentum %',
          'Reasoning',
        ],
        rows.map((s) => [
          s.storeName,
          s.storeCode,
          s.region,
          s.action,
          s.suggestedChange,
          Number(s.demandIndex.toFixed(2)),
          Number(s.revenue.toFixed(2)),
          Number(s.quantity.toFixed(3)),
          s.orders,
          Number(s.skuShareOfStorePct.toFixed(3)),
          Number(s.orderReachPct.toFixed(2)),
          Number(s.storeTotalRevenue.toFixed(2)),
          Number(s.momentumPct.toFixed(2)),
          s.reason,
        ]),
      );
      fileBase = `product-store-allocation-${slugify(pv?.productName || params.productId || 'product')}`;
      break;
    }

    case 'cover-days-requirement': {
      const coverDays = Math.round(Math.min(365, Math.max(1, params.coverDays ?? 30)));
      const data = analyticsStore.getCoverDaysRequirement({
        region: params.region,
        store: params.store,
        productId: params.productId,
        coverDays,
        limit: params.limit || 1000,
      });
      addSingleListSheet(
        wb,
        `Cover Days Req (${coverDays}d)`,
        [
          'Rank',
          'Store Name',
          'Region',
          'Product ID',
          'Product Name',
          'Category',
          'Unit',
          'Observed Days',
          'Active Selling Days',
          'Observed Qty',
          'Daily Avg Qty',
          'Trend',
          'Momentum %',
          `Base Qty (${coverDays}d)`,
          `Perf-Adjusted Qty (${coverDays}d)`,
          'Safety Buffer %',
          'Safety Buffer Qty',
          `Recommended Order Qty (${coverDays}d)`,
          'Avg Unit Price',
          'Est. Stock Value',
          'Replenishment Note',
        ],
        data.products.map((p, idx) => [
          idx + 1,
          p.storeName,
          p.region,
          p.productId,
          p.productName,
          p.category,
          p.unit,
          p.observedDays,
          p.activeSellingDays,
          Number(p.observedQuantity.toFixed(3)),
          Number(p.dailyAvgQty.toFixed(3)),
          p.trend,
          Number(p.momentumPct.toFixed(2)),
          Number(p.baseRequiredQty.toFixed(2)),
          Number(p.performanceRequiredQty.toFixed(2)),
          p.safetyBufferPct,
          Number(p.safetyBufferQty.toFixed(2)),
          p.recommendedOrderQty,
          Number(p.avgPricePerUnit.toFixed(2)),
          Number(p.estimatedStockValue.toFixed(2)),
          p.replenishmentNote,
        ]),
      );
      fileBase = `cover-days-${coverDays}d-${slugify(data.selectedStoreName || scopeSlug)}`;
      break;
    }

    case 'stock-alerts':
    case 'stock-full-snapshot': {
      const coverDays = Math.round(Math.min(365, Math.max(1, params.coverDays ?? 30)));
      const urgentDays = Math.round(Math.min(90, Math.max(1, params.urgentDays ?? 7)));
      const effectiveStatus =
        params.list === 'stock-alerts' ? params.status || 'FLAGGED' : params.status || 'ALL';
      const data = stockStore.getAnalysis({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        coverDays,
        urgentDays,
        status: effectiveStatus,
        search: params.search,
        limit: 20000,
      });

      const statusText = (s: string) => {
        if (s === 'IMMEDIATE_TRANSFER') return 'IMMEDIATE TRANSFER (RED)';
        if (s === 'NEEDS_ATTENTION') return 'NEEDS ATTENTION';
        if (s === 'OVERSTOCK_DONOR') return 'OVERSTOCK DONOR';
        if (s === 'NO_SALES_STOCK') return 'NO SALES STOCK';
        return 'HEALTHY';
      };

      addSingleListSheet(
        wb,
        params.list === 'stock-alerts' ? 'Stock Alerts & Cover Check' : 'Full Stock Cover Audit',
        [
          'Status Flag',
          'Report Date',
          'Region',
          'Store ID',
          'Store Name',
          'Source Type',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Unit',
          'Opening Stock',
          'Invoiced Stock',
          'Net Movement',
          'Closing Stock',
          'Closing Cost',
          'Avg Cost Price',
          'PIO Daily Avg Qty',
          'Trend-Adjusted Daily Qty',
          'Current Cover Days',
          `Target Cover Qty (${coverDays}d)`,
          'Shortage Qty',
          'Surplus Qty',
          'Shortage Cost',
          'Suggested Transfer Qty',
          'Recommended Donor',
          'Action Required',
          'Reason',
        ],
        data.items.map((r) => [
          statusText(r.status),
          data.snapshot?.reportDate || '',
          r.region,
          r.storeId,
          r.storeName,
          r.sourceType,
          r.productId,
          r.productName,
          r.category,
          r.subCategory,
          r.unit,
          r.stockOpening,
          r.invoicedStock,
          r.netStockMovement,
          r.stockClosing,
          r.stockClosingCost,
          r.avgCostPrice,
          r.dailyAvgQty,
          r.adjustedDailyQty,
          r.currentCoverDays ?? '',
          r.targetCoverQty,
          r.shortageQty,
          r.surplusQty,
          r.shortageCost,
          r.suggestedTransferQty,
          r.bestDonorStoreName || '',
          r.actionLabel,
          r.reason,
        ]),
      );
      const dateSlug = data.snapshot?.reportDate || 'snapshot';
      fileBase = `${params.list}-${dateSlug}-${coverDays}d-${scopeSlug}`;
      break;
    }

    case 'stock-transfer-plan': {
      const coverDays = Math.round(Math.min(365, Math.max(1, params.coverDays ?? 30)));
      const urgentDays = Math.round(Math.min(90, Math.max(1, params.urgentDays ?? 7)));
      const data = stockStore.getAnalysis({
        region: params.region,
        store: params.store,
        category: params.category,
        subCategory: params.subCategory,
        coverDays,
        urgentDays,
        limit: 20000,
      });

      addSingleListSheet(
        wb,
        'Internal Transfer Plan',
        [
          'Transfer ID',
          'Priority',
          'Report Date',
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Unit',
          'From Donor ID',
          'From Donor Name',
          'Donor Type',
          'Donor Region',
          'To Store ID',
          'To Store Name',
          'To Region',
          'Same Region',
          'Transfer Qty',
          'Unit Cost',
          'Transfer Value',
          'Recipient Closing Stock',
          'Recipient Cover Before (d)',
          'Recipient Cover After (d)',
          'Donor Closing Stock',
          'Donor Cover Before (d)',
          'Donor Cover After (d)',
          'Reason',
        ],
        data.transferPlan.map((t) => [
          t.transferId,
          t.priority,
          data.snapshot?.reportDate || '',
          t.productId,
          t.productName,
          t.category,
          t.subCategory,
          t.unit,
          t.fromStoreId,
          t.fromStoreName,
          t.fromSourceType,
          t.fromRegion,
          t.toStoreId,
          t.toStoreName,
          t.toRegion,
          t.sameRegion ? 'Yes' : 'Cross-Region',
          t.transferQty,
          t.unitCost,
          t.transferValue,
          t.recipientClosingStock,
          t.recipientCoverDaysBefore,
          t.recipientCoverDaysAfter,
          t.donorClosingStock,
          t.donorCoverDaysBefore ?? 'Central/Idle',
          t.donorCoverDaysAfter ?? 'Central/Idle',
          t.reason,
        ]),
      );
      const dateSlug = data.snapshot?.reportDate || 'snapshot';
      fileBase = `internal-transfer-plan-${dateSlug}-${coverDays}d-${scopeSlug}`;
      break;
    }

    case 'stock-dead-stock': {
      const coverDays = Math.round(Math.min(365, Math.max(1, params.coverDays ?? 30)));
      const urgentDays = Math.round(Math.min(90, Math.max(1, params.urgentDays ?? 7)));
      const data = stockStore.getAnalysis({
        region: params.region,
        category: params.category,
        subCategory: params.subCategory,
        coverDays,
        urgentDays,
        search: params.search,
        limit: 20000,
      });

      const classLabel = (c: string) => {
        if (c === 'NEGATIVE_ONLY_NO_STOCK') return 'Negative Qty Only (No Store Has Stock)';
        return 'Zero Opening & Closing Qty (No Store Has Stock)';
      };

      addSingleListSheet(
        wb,
        'Dead Stock (Zero Qty)',
        [
          'Product ID',
          'Product Name',
          'Category',
          'Sub Category',
          'Brand',
          'Unit',
          'Barcode',
          'Active Flag',
          'Stores Listed',
          'Regions',
          'Total Opening Qty (All Stores)',
          'Total Closing Qty (All Stores)',
          'Warehouse Closing Qty',
          'Total Opening Cost',
          'Total Closing Cost',
          'Master Cost Price',
          'PIO Observed Qty',
          'PIO Observed Revenue',
          'PIO Selling Stores',
          'Status',
          'Report Date',
        ],
        data.deadStock.map((d) => [
          d.productId,
          d.productName,
          d.category,
          d.subCategory,
          d.brand,
          d.unit,
          d.barcode,
          d.isActive ? 'Active' : 'Inactive',
          d.storeCount,
          d.regions.join(', '),
          d.totalOpeningQty,
          d.totalClosingQty,
          d.warehouseClosingQty,
          d.totalOpeningCost,
          d.totalClosingCost,
          d.avgCostPrice,
          d.pioObservedQty,
          d.pioObservedRevenue,
          d.pioActiveStores,
          classLabel(d.classification),
          data.snapshot?.reportDate || '',
        ]),
      );
      const dateSlug = data.snapshot?.reportDate || 'snapshot';
      fileBase = `dead-stock-zero-qty-${dateSlug}-${scopeSlug}`;
      break;
    }
  }

  const rawBuf = await wb.xlsx.writeBuffer();
  const buffer = Buffer.isBuffer(rawBuf) ? rawBuf : Buffer.from(rawBuf);
  return {
    buffer,
    fileName: `${fileBase}.xlsx`,
  };
}
