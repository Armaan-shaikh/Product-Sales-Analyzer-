import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckCircle2, Download, Info, ShieldAlert } from 'lucide-react';
import type {
  AnalysisSettings,
  BasketAnalysisResponse,
  DataChecksResponse,
  PriceDiscountResponse,
  TimingAnalysisResponse,
} from '../types/pio.ts';
import {
  apiJson,
  buildScopeQuery,
  formatCurrency,
  formatCurrencyExact,
  formatNumber,
  formatPct,
  formatShortDate,
} from '../lib/format.ts';
import { ExportXlsxButton } from './ExportXlsxButton.tsx';

/* ==========================================================================
   PRICE & DISCOUNT ANALYSIS MODULE
   ========================================================================== */
export function PriceDiscountModule({
  region,
  store,
  currencySymbol,
}: {
  region: string;
  store: string;
  currencySymbol: string;
}) {
  const [data, setData] = useState<PriceDiscountResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiJson<PriceDiscountResponse>(`/api/analytics/price-discount${buildScopeQuery(region, store)}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store]);

  if (loading || !data) {
    return <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Total Discounts Granted</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatCurrency(data.summary.totalDiscount, currencySymbol)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            {formatPct(data.summary.overallDiscountRatePct, 2)} of gross sales value
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Discounted Line Share</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatPct(data.summary.discountedLineSharePct, 1)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">of all sold order lines</div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">MRP Realization</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatPct(data.summary.avgMrpRealizationPct, 1)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">realized vs expected MRP × Qty</div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Voided Value</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#B91C1C] mt-1">
            {formatCurrency(data.summary.voidAmount, currencySymbol)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            {formatNumber(data.summary.voidLineCount)} voided lines
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Discount Breakdown by Promo Type
            </h3>
            <ExportXlsxButton
              list="price-discount-types"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD9CE] text-xs font-medium text-[#5E5C56] bg-[#FAF9F5]">
                <th className="py-2.5 px-4">Discount Type</th>
                <th className="py-2.5 px-3 text-right">Lines</th>
                <th className="py-2.5 px-3 text-right">Discount Amt</th>
                <th className="py-2.5 px-4 text-right">Avg Disc %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {data.byDiscountType.map((d) => (
                <tr key={d.type} className="hover:bg-[#FAF9F5]">
                  <td className="py-2.5 px-4 font-medium text-[#1C1C1A]">{d.type}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                    {formatNumber(d.lines)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatCurrency(d.discountAmount, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium">
                    {formatPct(d.avgDiscountPct, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Payment Mode &amp; Category Discounting
            </h3>
            <ExportXlsxButton
              list="price-discount-categories"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <div className="p-4 space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {data.byPaymentMode.slice(0, 3).map((pm) => (
                <div key={pm.mode} className="p-3 rounded-lg bg-[#FAF9F5] border border-[#EFECE5]">
                  <div className="text-xs text-[#5E5C56]">{pm.mode}</div>
                  <div className="text-base font-mono tabular-nums font-semibold text-[#1C1C1A] mt-0.5">
                    {formatPct(pm.sharePct, 1)}
                  </div>
                  <div className="text-xs font-mono text-[#5E5C56]">
                    {formatCurrency(pm.revenue, currencySymbol)}
                  </div>
                </div>
              ))}
            </div>
            <div className="divide-y divide-[#EFECE5] text-xs">
              {data.byCategory.map((c) => (
                <div key={c.category} className="py-2 flex items-center justify-between">
                  <span className="font-medium text-[#1C1C1A]">{c.category}</span>
                  <span className="font-mono tabular-nums text-[#5E5C56]">
                    Disc: {formatCurrency(c.discountAmount, currencySymbol)} (
                    {formatPct(c.discountRatePct, 2)}) · Voids:{' '}
                    {formatCurrency(c.voidAmount, currencySymbol)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-[#1C1C1A]">
            Highest Discounted Products
          </h3>
          <ExportXlsxButton
            list="price-discount-products"
            region={region}
            store={store}
            label="Download List"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-3 text-right">Avg MRP</th>
                <th className="py-2.5 px-3 text-right">Realized Price</th>
                <th className="py-2.5 px-3 text-right">Gross Sales</th>
                <th className="py-2.5 px-3 text-right">Total Discount</th>
                <th className="py-2.5 px-4 text-right">Discount Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {data.mostDiscountedProducts.map((p) => (
                <tr key={p.productId} className="hover:bg-[#FAF9F5]">
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                    <div className="text-xs text-[#5E5C56]">
                      {p.category} · {p.unit}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatCurrencyExact(p.avgMrp, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatCurrencyExact(p.avgPricePerUnit, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {formatCurrency(p.grossSales, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#B45309]">
                    {formatCurrency(p.discountAmount, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatPct(p.discountRatePct, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   PRODUCT BUNDLES & BASKET ANALYSIS MODULE
   ========================================================================== */
export function BasketBundlesModule({
  region,
  store,
  currencySymbol,
}: {
  region: string;
  store: string;
  currencySymbol: string;
}) {
  const [minCo, setMinCo] = useState(3);
  const [data, setData] = useState<BasketAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiJson<BasketAnalysisResponse>(
      `/api/analytics/basket${buildScopeQuery(region, store, { minCoOccurrences: minCo })}`,
    )
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, minCo]);

  if (loading || !data) {
    return <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Distinct Orders Grouped</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.totalOrdersAnalyzed)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">grouped by Order ID before pairing</div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Multi-Item Baskets</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.multiItemOrders)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            {formatPct(
              data.totalOrdersAnalyzed > 0
                ? (data.multiItemOrders / data.totalOrdersAnalyzed) * 100
                : 0,
              1,
            )}{' '}
            of total orders
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Avg Distinct SKUs / Order</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {data.avgItemsPerOrder.toFixed(2)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">unique products per basket</div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Avg Basket Value</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatCurrencyExact(data.avgBasketValue, currencySymbol)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">gross sales per invoice</div>
        </div>
      </div>

      {/* Explicit Bundle Field Sales */}
      {data.bundles.length > 0 && (
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                Explicit Bundle Sales (from Workbook Bundle Field)
              </h3>
              <p className="text-xs text-[#5E5C56] mt-0.5">
                Orders tagged with bundle labels such as Gift Hamper, showing revenue and top component items
              </p>
            </div>
            <ExportXlsxButton
              list="basket-bundles"
              region={region}
              store={store}
              label="Download List"
              extraParams={{ minCoOccurrences: minCo }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {data.bundles.map((b) => (
              <div
                key={b.bundleName}
                className="p-4 rounded-xl bg-[#FAF9F5] border border-[#DDD9CE] space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold text-[#1C1C1A]">{b.bundleName}</div>
                    <div className="text-xs text-[#5E5C56] font-mono">
                      {formatNumber(b.orders)} orders · {formatNumber(b.lines)} component lines ·{' '}
                      {formatPct(b.shareOfTotalRevenuePct, 2)} of scope sales
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-base font-semibold text-[#1C1C1A]">
                      {formatCurrency(b.revenue, currencySymbol)}
                    </div>
                    <div className="text-xs text-[#5E5C56]">
                      Disc {formatCurrency(b.discount, currencySymbol)}
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-[#DDD9CE]">
                  <div className="text-xs font-medium text-[#5E5C56] mb-1.5">
                    Most Included Products
                  </div>
                  <div className="space-y-1 text-xs">
                    {b.topComponents.slice(0, 5).map((comp) => (
                      <div key={comp.name} className="flex items-center justify-between">
                        <span className="text-[#1C1C1A]">{comp.name}</span>
                        <span className="font-mono tabular-nums text-[#5E5C56]">
                          {formatNumber(comp.count)}× · {formatCurrency(comp.revenue, currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Frequently Bought Together Pairs */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Products Frequently Purchased Together (Order-Grouped)
            </h3>
            <p className="text-xs text-[#5E5C56]">
              Line items grouped by Order ID before counting pairwise co-occurrences, support, confidence, and lift
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-2">
              <label htmlFor="min-co" className="text-[#5E5C56]">
                Min Co-Occurrences:
              </label>
              <select
                id="min-co"
                value={minCo}
                onChange={(e) => setMinCo(Number(e.target.value))}
                className="px-2.5 py-1 bg-white border border-[#DDD9CE] rounded-md font-mono"
              >
                <option value={2}>2+</option>
                <option value={3}>3+</option>
                <option value={5}>5+</option>
                <option value={10}>10+</option>
                <option value={25}>25+</option>
              </select>
            </div>
            <ExportXlsxButton
              list="basket-pairs"
              region={region}
              store={store}
              label="Download List"
              extraParams={{ minCoOccurrences: minCo }}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                <th className="py-2.5 px-4">Product A</th>
                <th className="py-2.5 px-4">Product B</th>
                <th className="py-2.5 px-3 text-right">Shared Orders</th>
                <th className="py-2.5 px-3 text-right">Support</th>
                <th className="py-2.5 px-3 text-right">Conf (A→B)</th>
                <th className="py-2.5 px-3 text-right">Conf (B→A)</th>
                <th className="py-2.5 px-3 text-right">Lift</th>
                <th className="py-2.5 px-4 text-right">Basket Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {data.pairs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-[#5E5C56]">
                    No product pairs met the minimum co-occurrence threshold in this scope.
                  </td>
                </tr>
              ) : (
                data.pairs.map((p) => (
                  <tr key={`${p.productAId}-${p.productBId}`} className="hover:bg-[#FAF9F5]">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#1C1C1A]">{p.productAName}</div>
                      <div className="text-xs text-[#5E5C56]">{p.productACategory}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#1C1C1A]">{p.productBName}</div>
                      <div className="text-xs text-[#5E5C56]">{p.productBCategory}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1C1C1A]">
                      {formatNumber(p.coOccurrences)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                      {formatPct(p.supportPct, 2)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                      {formatPct(p.confidenceAtoBPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                      {formatPct(p.confidenceBtoAPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-[#0F766E]">
                      {p.lift.toFixed(2)}×
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatCurrency(p.combinedRevenue, currencySymbol)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   TIMING ANALYSIS (PATTERNS) MODULE
   ========================================================================== */
export function TimingAnalysisModule({
  region,
  store,
  currencySymbol,
}: {
  region: string;
  store: string;
  currencySymbol: string;
}) {
  const [data, setData] = useState<TimingAnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiJson<TimingAnalysisResponse>(`/api/analytics/timing${buildScopeQuery(region, store)}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store]);

  if (loading || !data) {
    return <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />;
  }

  const maxHeat = Math.max(1, ...data.heatmap.map((h) => h.revenue));
  const activeHours = data.byHour.filter((h) => h.revenue > 0);
  const startHr = activeHours.length > 0 ? Math.max(0, activeHours[0].hour - 1) : 9;
  const endHr = activeHours.length > 0 ? Math.min(23, activeHours[activeHours.length - 1].hour + 1) : 22;
  const hoursRange: number[] = [];
  for (let h = startHr; h <= endHr; h++) hoursRange.push(h);

  const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <div className="space-y-6">
      {/* Scope Note */}
      <div className="p-4 rounded-xl bg-white border border-[#DDD9CE] text-xs text-[#5E5C56] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#1C1C1A] shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold text-[#1C1C1A]">Intra-Month Pattern Scope: </span>
          {data.dateRange
            ? `Active data spans ${data.dateRange.min} to ${data.dateRange.max}. Use these views to inspect daily, weekday, and hourly peak windows within the loaded period rather than long-term multi-month seasonality forecasts.`
            : 'Upload dated PIO records to view daily, weekday, and hourly sales peaks.'}
        </div>
      </div>

      {/* Peak Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Peak Trading Date</div>
          <div className="text-xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {data.peakDate ? formatShortDate(data.peakDate.date) : '—'}
          </div>
          <div className="text-xs font-mono text-[#5E5C56] mt-0.5">
            {data.peakDate
              ? `${formatCurrency(data.peakDate.revenue, currencySymbol)} · ${formatNumber(data.peakDate.orders)} orders`
              : 'No date values'}
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Peak Day of Week</div>
          <div className="text-xl font-semibold text-[#1C1C1A] mt-1">
            {data.peakWeekday ? data.peakWeekday.weekday : '—'}
          </div>
          <div className="text-xs font-mono text-[#5E5C56] mt-0.5">
            {data.peakWeekday
              ? `${formatCurrency(data.peakWeekday.revenue, currencySymbol)} total · ${formatNumber(data.peakWeekday.orders)} orders`
              : 'No weekday values'}
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Peak Hour of Day</div>
          <div className="text-xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {data.peakHour ? data.peakHour.label : '—'}
          </div>
          <div className="text-xs font-mono text-[#5E5C56] mt-0.5">
            {data.peakHour
              ? `${formatCurrency(data.peakHour.revenue, currencySymbol)} · ${formatNumber(data.peakHour.orders)} orders`
              : 'No time values'}
          </div>
        </div>
      </div>

      {/* Daily Sales Curve */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h3 className="text-sm font-semibold text-[#1C1C1A]">Sales by Date</h3>
          <ExportXlsxButton
            list="timing-by-date"
            region={region}
            store={store}
            label="Download List"
          />
        </div>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.byDate} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDate}
                tick={{ fontSize: 11, fill: '#5E5C56' }}
                stroke="#DDD9CE"
              />
              <YAxis
                tickFormatter={(v) => formatCurrency(Number(v), currencySymbol)}
                tick={{ fontSize: 11, fill: '#5E5C56' }}
                stroke="#DDD9CE"
                width={76}
              />
              <Tooltip
                formatter={(val: unknown) => [
                  formatCurrencyExact(Number(val), currencySymbol),
                  'Gross Sales',
                ]}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#DDD9CE',
                  borderRadius: 8,
                  fontSize: 12,
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#1C1C1A"
                fill="#1C1C1A"
                fillOpacity={0.08}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Weekday & Hourly Profiles */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Average Daily Sales by Weekday
            </h3>
            <ExportXlsxButton
              list="timing-by-weekday"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.byWeekday} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                <XAxis dataKey="weekday" tick={{ fontSize: 11, fill: '#1C1C1A' }} stroke="#DDD9CE" />
                <YAxis
                  tickFormatter={(v) => formatCurrency(Number(v), currencySymbol)}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                  width={76}
                />
                <Tooltip
                  formatter={(val: unknown) => [
                    formatCurrencyExact(Number(val), currencySymbol),
                    'Avg Daily Sales',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="avgDailyRevenue" fill="#0F766E" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">Sales by Hour of Day</h3>
            <ExportXlsxButton
              list="timing-by-hour"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.byHour.filter((h) => h.hour >= startHr && h.hour <= endHr)}
                margin={{ top: 5, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#1C1C1A' }} stroke="#DDD9CE" />
                <YAxis
                  tickFormatter={(v) => formatCurrency(Number(v), currencySymbol)}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                  width={76}
                />
                <Tooltip
                  formatter={(val: unknown) => [
                    formatCurrencyExact(Number(val), currencySymbol),
                    'Gross Sales',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="revenue" fill="#1C1C1A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Weekday × Hour Heatmap */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-5 overflow-x-auto">
        <div className="flex items-baseline justify-between mb-4">
          <h3 className="text-sm font-semibold text-[#1C1C1A]">
            Weekday × Hour Demand Heatmap
          </h3>
          <span className="text-xs text-[#5E5C56]">Darker cells indicate higher hourly sales</span>
        </div>

        <table className="w-full border-separate border-spacing-1 text-xs">
          <thead>
            <tr>
              <th className="text-left font-medium text-[#5E5C56] w-12">Day</th>
              {hoursRange.map((hr) => (
                <th key={hr} className="text-center font-mono text-[11px] font-normal text-[#5E5C56]">
                  {hr === 12 ? '12p' : hr > 12 ? `${hr - 12}p` : `${hr}a`}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weekdays.map((wd, wIdx) => (
              <tr key={wd}>
                <td className="font-medium text-[#1C1C1A] pr-2">{wd}</td>
                {hoursRange.map((hr) => {
                  const cell = data.heatmap.find(
                    (c) => c.weekdayIndex === wIdx && c.hour === hr,
                  );
                  const rev = cell?.revenue || 0;
                  const intensity = rev > 0 ? Math.max(0.08, rev / maxHeat) : 0;
                  return (
                    <td
                      key={hr}
                      title={`${wd} ${hr}:00 — ${formatCurrencyExact(rev, currencySymbol)} (${cell?.orders || 0} orders)`}
                      className="h-8 rounded transition-colors"
                      style={{
                        backgroundColor:
                          intensity === 0
                            ? '#F6F5F0'
                            : `rgba(15, 118, 110, ${Math.min(0.92, intensity)})`,
                      }}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==========================================================================
   PRODUCT DATA CHECKS MODULE
   ========================================================================== */
export function DataChecksModule({
  region,
  store,
  settings,
  currencySymbol,
}: {
  region: string;
  store: string;
  settings: AnalysisSettings;
  currencySymbol: string;
}) {
  const [data, setData] = useState<DataChecksResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCode, setSelectedCode] = useState<string>('ALL');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store, {
      discountThresholdPct: settings.discountOutlierThresholdPct,
      flagScientificBarcodes: settings.flagScientificBarcodes,
    });
    apiJson<DataChecksResponse>(`/api/analytics/data-checks${qs}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, settings.discountOutlierThresholdPct, settings.flagScientificBarcodes]);

  if (loading || !data) {
    return <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />;
  }

  const exportUrl = `/api/analytics/data-checks/export${buildScopeQuery(region, store, {
    discountThresholdPct: settings.discountOutlierThresholdPct,
    flagScientificBarcodes: settings.flagScientificBarcodes,
  })}`;

  const visibleSamples =
    selectedCode === 'ALL'
      ? data.samples
      : data.samples.filter((s) => s.issueCode === selectedCode);

  return (
    <div className="space-y-6">
      {/* Audit Scorecard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Rows Audited</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.totalRowsAudited)}
          </div>
          <div className="text-xs text-[#0F766E] font-medium mt-0.5">
            {formatPct(data.cleanRowRatePct, 2)} clean rate
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Critical Flags</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#B91C1C] mt-1">
            {formatNumber(data.criticalCount)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">missing IDs, invalid qty/price</div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Warning Flags</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#B45309] mt-1">
            {formatNumber(data.warningCount)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            barcodes, units, discounts &gt;{data.discountThresholdPct}%
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs text-[#5E5C56]">Informational Flags</div>
            <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
              {formatNumber(data.infoCount)}
            </div>
          </div>
          <a
            href={exportUrl}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C1C1A] hover:underline mt-1"
          >
            <Download className="w-3.5 h-3.5" />
            Export Flagged Rows (CSV)
          </a>
        </div>
      </div>

      {/* Issue Category Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {data.categories.map((cat) => {
          const active = selectedCode === cat.issueCode;
          const color =
            cat.count === 0
              ? 'text-[#0F766E]'
              : cat.severity === 'critical'
                ? 'text-[#B91C1C]'
                : cat.severity === 'warning'
                  ? 'text-[#B45309]'
                  : 'text-[#1C1C1A]';
          return (
            <button
              key={cat.issueCode}
              type="button"
              onClick={() =>
                setSelectedCode((prev) => (prev === cat.issueCode ? 'ALL' : cat.issueCode))
              }
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#EFECE5] border-[#1C1C1A]'
                  : 'bg-white border-[#DDD9CE] hover:border-[#1C1C1A]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-semibold text-[#1C1C1A]">{cat.label}</div>
                <div className={`text-base font-mono tabular-nums font-semibold ${color}`}>
                  {formatNumber(cat.count)}
                </div>
              </div>
              <p className="text-xs text-[#5E5C56] mt-1 leading-relaxed">{cat.description}</p>
              <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-[#5E5C56]">
                <span className="capitalize">
                  {cat.count === 0 ? 'Pass' : cat.severity}
                </span>
                {cat.affectedRevenue > 0 && (
                  <span>Impact: {formatCurrency(cat.affectedRevenue, currencySymbol)}</span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Cross-Row Product Inconsistency Audit */}
      {data.inconsistentProducts.length > 0 && (
        <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                Inconsistent Product Definitions Across Rows / Regions ({data.inconsistentProducts.length})
              </h3>
            </div>
            <ExportXlsxButton
              list="data-checks-inconsistent"
              region={region}
              store={store}
              label="Download List"
              extraParams={{
                discountThresholdPct: settings.discountOutlierThresholdPct,
                flagScientificBarcodes: settings.flagScientificBarcodes,
              }}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                  <th className="py-2.5 px-4">Product ID</th>
                  <th className="py-2.5 px-4">Inconsistency Type</th>
                  <th className="py-2.5 px-4">Conflicting Values Observed</th>
                  <th className="py-2.5 px-4 text-right">Rows</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {data.inconsistentProducts.map((inc, idx) => (
                  <tr key={`${inc.productId}-${inc.issueType}-${idx}`} className="hover:bg-[#FAF9F5]">
                    <td className="py-2.5 px-4 font-mono text-xs font-medium">{inc.productId}</td>
                    <td className="py-2.5 px-4 text-xs text-[#B45309] font-medium">
                      {inc.issueType}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-mono text-[#1C1C1A]">
                      {inc.values.join('  |  ')}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                      {formatNumber(inc.occurrences)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sample Flagged Rows Table */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {visibleSamples.length > 0 ? (
              <ShieldAlert className="w-4 h-4 text-[#B91C1C]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
            )}
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Representative Flagged Records ({visibleSamples.length})
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {selectedCode !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedCode('ALL')}
                className="text-xs font-medium text-[#1C1C1A] hover:underline cursor-pointer"
              >
                Show all issue types
              </button>
            )}
            <ExportXlsxButton
              list="data-checks-flagged"
              region={region}
              store={store}
              label="Download List"
              extraParams={{
                discountThresholdPct: settings.discountOutlierThresholdPct,
                flagScientificBarcodes: settings.flagScientificBarcodes,
                issueCode: selectedCode,
              }}
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#FAF9F5] border-b border-[#DDD9CE] font-medium text-[#5E5C56]">
              <tr>
                <th className="py-2.5 px-3">File &amp; Row</th>
                <th className="py-2.5 px-3">Region / Store</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Check Flag</th>
                <th className="py-2.5 px-3">Observed Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {visibleSamples.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-[#5E5C56]">
                    No flagged rows for this filter.
                  </td>
                </tr>
              ) : (
                visibleSamples.slice(0, 120).map((s, idx) => (
                  <tr key={`${s.fileName}-${s.rowNumber}-${s.issueCode}-${idx}`} className="hover:bg-[#FAF9F5]">
                    <td className="py-2.5 px-3 font-mono text-[#5E5C56]">
                      <div className="text-[#1C1C1A] truncate max-w-[160px]">{s.fileName}</div>
                      <div>Row #{s.rowNumber}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1C1A]">{s.storeName}</div>
                      <div className="text-[#5E5C56]">{s.region}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-[#1C1C1A]">{s.productName}</div>
                      <div className="font-mono text-[#5E5C56]">
                        {s.productId} · {s.orderId}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div
                        className={`font-medium ${
                          s.severity === 'critical'
                            ? 'text-[#B91C1C]'
                            : s.severity === 'warning'
                              ? 'text-[#B45309]'
                              : 'text-[#1C1C1A]'
                        }`}
                      >
                        {s.detail}
                      </div>
                      <div className="font-mono text-[11px] text-[#5E5C56]">{s.issueCode}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[#1C1C1A]">{s.observedValue}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
