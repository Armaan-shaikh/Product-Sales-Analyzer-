import ExcelJS from 'exceljs';
import type { ExportListId } from '../src/types/pio.ts';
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
  viewMode?: 'revenue' | 'quantity';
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
      const viewMode = params.viewMode === 'quantity' ? 'quantity' : 'revenue';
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
          'Orders',
          viewMode === 'quantity' ? 'Cumulative Qty %' : 'Cumulative Sales %',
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
          Number(p.cumulativeRevenuePct.toFixed(2)),
        ]),
      );
      fileBase = `individual-product-shares-by-${viewMode}-${scopeSlug}`;
      break;
    }

    case 'contribution-categories': {
      const viewMode = params.viewMode === 'quantity' ? 'quantity' : 'revenue';
      const contrib = analyticsStore.getContribution(
        { region: params.region, store: params.store },
        { productLimit: 10, sortBy: viewMode },
      );
      addSingleListSheet(
        wb,
        'Category Share',
        ['Rank', 'Category', 'SKUs', 'Sales Value', 'Sales Share %', 'Quantity', 'Qty Share %', 'Orders'],
        contrib.byCategory.map((c, idx) => [
          idx + 1,
          c.name,
          c.productCount,
          Number(c.revenue.toFixed(2)),
          Number(c.revenueSharePct.toFixed(2)),
          Number(c.quantity.toFixed(3)),
          Number(c.quantitySharePct.toFixed(2)),
          c.orders,
        ]),
      );
      fileBase = `category-contribution-by-${viewMode}-${scopeSlug}`;
      break;
    }

    case 'contribution-subcategories': {
      const viewMode = params.viewMode === 'quantity' ? 'quantity' : 'revenue';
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
          'Orders',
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
        ['Category', 'Active SKUs', 'Category Revenue', 'Top 5 Share %', 'Top 10 Share %'],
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
          'Sales',
          'Quantity',
          'Orders',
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
          'Sales',
          'Quantity',
          'Orders',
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

    case 'price-discount-types': {
      const data = analyticsStore.getPriceDiscount({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Discount by Promo Type',
        ['Discount Type', 'Lines', 'Discount Amount', 'Gross Sales', 'Avg Discount %'],
        data.byDiscountType.map((d) => [
          d.type,
          d.lines,
          Number(d.discountAmount.toFixed(2)),
          Number(d.grossSales.toFixed(2)),
          Number(d.avgDiscountPct.toFixed(2)),
        ]),
      );
      fileBase = `discount-by-promo-type-${scopeSlug}`;
      break;
    }

    case 'price-discount-categories': {
      const data = analyticsStore.getPriceDiscount({ region: params.region, store: params.store });
      addSingleListSheet(
        wb,
        'Category Discounting',
        ['Category', 'Gross Sales', 'Discount Amount', 'Discount Rate %', 'Void Amount'],
        data.byCategory.map((c) => [
          c.category,
          Number(c.grossSales.toFixed(2)),
          Number(c.discountAmount.toFixed(2)),
          Number(c.discountRatePct.toFixed(2)),
          Number(c.voidAmount.toFixed(2)),
        ]),
      );
      fileBase = `category-discounting-${scopeSlug}`;
      break;
    }

    case 'price-discount-products': {
      const data = analyticsStore.getPriceDiscount(
        { region: params.region, store: params.store },
        { productLimit: 5000 },
      );
      addSingleListSheet(
        wb,
        'Highest Discounted Products',
        [
          'Rank',
          'Product ID',
          'Product Name',
          'Category',
          'Unit',
          'Avg MRP',
          'Realized Price',
          'Gross Sales',
          'Total Discount',
          'Discount Rate %',
          'Void Amount',
        ],
        data.mostDiscountedProducts.map((p, idx) => [
          idx + 1,
          p.productId,
          p.name,
          p.category,
          p.unit,
          Number(p.avgMrp.toFixed(2)),
          Number(p.avgPricePerUnit.toFixed(2)),
          Number(p.grossSales.toFixed(2)),
          Number(p.discountAmount.toFixed(2)),
          Number(p.discountRatePct.toFixed(2)),
          Number(p.voidAmount.toFixed(2)),
        ]),
      );
      fileBase = `highest-discounted-products-${scopeSlug}`;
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
        discountThresholdPct: params.discountThresholdPct ?? 25,
        flagScientificBarcodes: params.flagScientificBarcodes ?? true,
      });
      addSingleListSheet(
        wb,
        'Inconsistent Products',
        ['Product ID', 'Inconsistency Type', 'Conflicting Values Observed', 'Rows'],
        data.inconsistentProducts.map((i) => [
          i.productId,
          i.issueType,
          i.values.join(' | '),
          i.occurrences,
        ]),
      );
      fileBase = `inconsistent-products-${scopeSlug}`;
      break;
    }

    case 'data-checks-flagged': {
      const data = analyticsStore.getDataChecks({
        region: params.region,
        store: params.store,
        discountThresholdPct: params.discountThresholdPct ?? 25,
        flagScientificBarcodes: params.flagScientificBarcodes ?? true,
      });
      const issueFilter =
        params.issueCode && params.issueCode !== 'ALL' ? params.issueCode : undefined;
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
          'Order ID',
          'Product ID',
          'Product Name',
          'Check Flag',
          'Observed Value',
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
          s.detail,
          s.observedValue,
        ]),
      );
      const codeSlug = issueFilter ? `-${slugify(issueFilter, 24)}` : '';
      fileBase = `flagged-records${codeSlug}-${scopeSlug}`;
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
