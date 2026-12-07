import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Box,
  MapPin,
  PlusCircle,
  Search,
  Store,
} from 'lucide-react';
import type {
  ProductListItem,
  RecommendationResponse,
  WorkspaceOverview,
} from '../types/pio.ts';
import {
  apiJson,
  buildScopeQuery,
  formatCurrency,
  formatNumber,
  formatPct,
  formatQuantity,
} from '../lib/format.ts';
import { ExportXlsxButton } from './ExportXlsxButton.tsx';

interface RecommendationModuleProps {
  overview: WorkspaceOverview;
  region: string;
  store: string;
  currencySymbol: string;
  initialProductId?: string | null;
}

export function RecommendationModule({
  overview,
  region,
  store,
  currencySymbol,
  initialProductId,
}: RecommendationModuleProps) {
  const [mode, setMode] = useState<'store' | 'product'>('store');

  const storesInRegion = useMemo(() => {
    const list =
      region === 'ALL'
        ? overview.stores
        : overview.stores.filter((s) => s.region === region);
    return [...list].sort((a, b) => b.revenue - a.revenue);
  }, [overview.stores, region]);

  const [selectedStore, setSelectedStore] = useState<string>(() => {
    if (store !== 'ALL') return store;
    return storesInRegion[0]?.storeKey || 'ALL';
  });

  const [productCatalog, setProductCatalog] = useState<ProductListItem[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId || '');
  const [data, setData] = useState<RecommendationResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (store !== 'ALL') {
      setSelectedStore(store);
    } else if (!storesInRegion.some((s) => s.storeKey === selectedStore)) {
      setSelectedStore(storesInRegion[0]?.storeKey || 'ALL');
    }
  }, [region, store, storesInRegion, selectedStore]);

  // Fetch top products for the By-Product selector dropdown
  useEffect(() => {
    let cancelled = false;
    apiJson<{ items: ProductListItem[] }>('/api/products?sortBy=revenue&limit=350')
      .then((res) => {
        if (!cancelled) {
          setProductCatalog(res.items);
          if (!selectedProductId && res.items.length > 0) {
            setSelectedProductId(res.items[0].productId);
          }
        }
      })
      .catch(() => {
        // keep current catalog on error
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProductId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs =
      mode === 'store'
        ? buildScopeQuery(region, selectedStore, { mode: 'store' })
        : buildScopeQuery('ALL', 'ALL', {
            mode: 'product',
            productId: selectedProductId || undefined,
          });

    apiJson<RecommendationResponse>(`/api/analytics/recommendation${qs}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (
            res.mode === 'product' &&
            res.productView &&
            res.productView.productId !== selectedProductId
          ) {
            setSelectedProductId(res.productView.productId);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, region, selectedStore, selectedProductId]);

  const filteredCatalog = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return productCatalog;
    return productCatalog.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [productCatalog, productSearch]);

  const storeView = data?.mode === 'store' ? data.storeView : undefined;
  const productView = data?.mode === 'product' ? data.productView : undefined;

  const storeScoreChartData = useMemo(() => {
    if (!storeView) return [];
    const topBuy = storeView.prioritizeBuyMore.slice(0, 6).map((item) => ({
      name: item.productName.length > 22 ? `${item.productName.slice(0, 21)}…` : item.productName,
      fullName: item.productName,
      score: item.priorityScore,
      kind: 'buy' as const,
      action: item.action,
      sales: item.storeRevenue,
    }));
    const topDrop = storeView.dropOrReduce.slice(0, 6).map((item) => ({
      name: item.productName.length > 22 ? `${item.productName.slice(0, 21)}…` : item.productName,
      fullName: item.productName,
      score: item.priorityScore,
      kind: 'drop' as const,
      action: item.action,
      sales: item.storeRevenue,
    }));
    return [...topBuy, ...topDrop];
  }, [storeView]);

  const regionChartData = useMemo(() => {
    if (!productView) return [];
    return productView.regions.map((r) => ({
      region: r.region,
      demandIndex: Number(r.demandIndex.toFixed(2)),
      action: r.action,
      revenue: r.revenue,
      suggestedChange: r.suggestedChange,
    }));
  }, [productView]);

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Primary Selector */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="inline-flex rounded-lg border border-[#C6C1B5] bg-[#FAF9F5] p-0.5 self-start">
          <button
            type="button"
            onClick={() => setMode('store')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'store'
                ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                : 'text-[#5E5C56] hover:text-[#1C1C1A]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>By Store (Buy More vs Drop)</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('product')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'product'
                ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                : 'text-[#5E5C56] hover:text-[#1C1C1A]'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>By Product (Regions &amp; Stores)</span>
          </button>
        </div>

        {mode === 'store' ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="rec-store-select"
              className="text-xs font-medium text-[#5E5C56]"
            >
              Select Store:
            </label>
            <select
              id="rec-store-select"
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
              className="text-sm font-medium text-[#1C1C1A] bg-[#FAF9F5] border border-[#C6C1B5] rounded-lg px-3 py-1.5 max-w-[300px] focus:outline-none focus:border-[#1C1C1A]"
            >
              {storesInRegion.map((s) => (
                <option key={s.storeKey} value={s.storeKey}>
                  {s.storeName} ({s.region})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5E5C56] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Filter products..."
                className="pl-8 pr-3 py-1.5 text-xs bg-[#FAF9F5] border border-[#C6C1B5] rounded-lg w-44 focus:outline-none focus:border-[#1C1C1A]"
              />
            </div>
            <select
              aria-label="Select product for regional and store recommendations"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="text-sm font-medium text-[#1C1C1A] bg-[#FAF9F5] border border-[#C6C1B5] rounded-lg px-3 py-1.5 max-w-[300px] focus:outline-none focus:border-[#1C1C1A]"
            >
              {filteredCatalog.map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.name} ({p.category})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading && !data ? (
        <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
      ) : mode === 'store' && storeView ? (
        /* ===================================================================
           BY STORE MODE: PRIORITIZE BUYING MORE vs DROP / REDUCE
           =================================================================== */
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Selected Store</div>
              <div className="text-base font-semibold text-[#1C1C1A] mt-1 truncate">
                {storeView.storeName}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5 font-mono tabular-nums">
                {storeView.region} · {formatCurrency(storeView.storeTotalRevenue, currencySymbol)} ·{' '}
                {formatNumber(storeView.storeTotalOrders)} orders
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Prioritize Buying More</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#0F766E] mt-1">
                {storeView.prioritizeBuyMore.length}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                high-velocity core &amp; growing SKUs
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Regional Winners to Add</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
                {storeView.introduceOpportunities.length}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                proven in {storeView.region}, missing here
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Drop or Reduce Stock</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#B91C1C] mt-1">
                {storeView.dropOrReduce.length}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                slow movers, shrinking or margin-eroding
              </div>
            </div>
          </div>

          {/* Priority Score Comparison Visual */}
          {storeScoreChartData.length > 0 && (
            <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Store Assortment Priority Map — Top Buy-More vs Drop Candidates
                  </h3>
                  <p className="text-xs text-[#5E5C56] mt-0.5">
                    100-point composite score combining sales velocity (35%), order reach &amp;
                    active-day consistency (25%), trend momentum (20%), and margin health (20%).
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#5E5C56]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E]" />
                    Buy More Priority
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-xs bg-[#B91C1C]" />
                    Drop / Reduce Candidate
                  </span>
                </div>
              </div>
              <div className="p-5 h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={storeScoreChartData}
                    margin={{ top: 8, right: 16, left: 0, bottom: 24 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: '#5E5C56' }}
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                      height={54}
                      tickLine={false}
                      axisLine={{ stroke: '#DDD9CE' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: '#5E5C56', fontFamily: 'JetBrains Mono' }}
                      tickLine={false}
                      axisLine={false}
                      width={38}
                    />
                    <ReferenceLine y={50} stroke="#C6C1B5" strokeDasharray="4 4" />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as (typeof storeScoreChartData)[number];
                        return (
                          <div className="bg-white border border-[#C6C1B5] rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
                            <div className="font-semibold text-[#1C1C1A]">{row.fullName}</div>
                            <div className="text-[#5E5C56]">
                              Recommendation:{' '}
                              <span
                                className={
                                  row.kind === 'buy'
                                    ? 'font-semibold text-[#0F766E]'
                                    : 'font-semibold text-[#B91C1C]'
                                }
                              >
                                {row.action}
                              </span>
                            </div>
                            <div className="font-mono tabular-nums text-[#1C1C1A]">
                              Score: {row.score}/100 · Sales:{' '}
                              {formatCurrency(row.sales, currencySymbol)}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="score" radius={[5, 5, 0, 0]} maxBarSize={38}>
                      {storeScoreChartData.map((entry, idx) => (
                        <Cell
                          key={`${entry.fullName}-${idx}`}
                          fill={entry.kind === 'buy' ? '#0F766E' : '#B91C1C'}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Section 1: Prioritize Buying More */}
          <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ArrowUpCircle className="w-4 h-4 text-[#0F766E]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Prioritize Buying More — {storeView.storeName}
                  </h3>
                  <p className="text-xs text-[#5E5C56]">
                    Products with strong basket frequency, steady daily demand, and healthy margins
                    that deserve higher stock priority.
                  </p>
                </div>
              </div>
              <ExportXlsxButton
                list="recommendation-store-buy"
                region={region}
                store={selectedStore}
                label="Download Buy List"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                    <th className="py-2.5 px-4">Product</th>
                    <th className="py-2.5 px-3">Suggested Action</th>
                    <th className="py-2.5 px-3 text-right">Score</th>
                    <th className="py-2.5 px-3 text-right">Store Sales</th>
                    <th className="py-2.5 px-3 text-right">Order Reach</th>
                    <th className="py-2.5 px-3 text-right">Momentum</th>
                    <th className="py-2.5 px-4">Why Prioritize</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {storeView.prioritizeBuyMore.map((item) => (
                    <tr key={item.productId} className="hover:bg-[#FAF9F5] align-top">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#1C1C1A]">{item.productName}</div>
                        <div className="text-xs text-[#5E5C56]">
                          {item.category} · {formatQuantity(item.storeQuantity, item.unit)}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-xs font-semibold text-[#0F766E]">{item.action}</span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-[#1C1C1A]">
                        {item.priorityScore}/100
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(item.storeRevenue, currencySymbol)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                        {formatPct(item.orderReachPct, 1)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                        <span
                          className={
                            item.momentumPct >= 0 ? 'text-[#0F766E]' : 'text-[#B45309]'
                          }
                        >
                          {item.momentumPct >= 0 ? '+' : ''}
                          {item.momentumPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs leading-relaxed text-[#3A3935] max-w-md">
                        {item.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 2: Regional Bestsellers Missing in This Store */}
          {storeView.introduceOpportunities.length > 0 && (
            <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#0F766E]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Proven {storeView.region} Winners Missing in {storeView.storeName}
                  </h3>
                  <p className="text-xs text-[#5E5C56]">
                    Top-selling products in sibling stores across {storeView.region} that recorded
                    zero sales in this outlet.
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-3">Action</th>
                      <th className="py-2.5 px-3 text-right">Sibling Store Avg</th>
                      <th className="py-2.5 px-4">Why Introduce</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {storeView.introduceOpportunities.map((item) => (
                      <tr key={item.productId} className="hover:bg-[#FAF9F5] align-top">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1C1C1A]">{item.productName}</div>
                          <div className="text-xs text-[#5E5C56]">
                            {item.category} · {item.brand || 'Unbranded'}
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap text-xs font-semibold text-[#0F766E]">
                          {item.action}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                          {formatCurrency(item.regionalAvgRevenue, currencySymbol)}
                        </td>
                        <td className="py-3 px-4 text-xs leading-relaxed text-[#3A3935] max-w-lg">
                          {item.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Section 3: Products to Drop or Reduce */}
          <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ArrowDownCircle className="w-4 h-4 text-[#B91C1C]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Products to Drop or Reduce — {storeView.storeName}
                  </h3>
                  <p className="text-xs text-[#5E5C56]">
                    Low-velocity, infrequently sold, declining, or margin-diluting products freeing
                    up shelf space and working capital.
                  </p>
                </div>
              </div>
              <ExportXlsxButton
                list="recommendation-store-drop"
                region={region}
                store={selectedStore}
                label="Download Drop List"
              />
            </div>

            {storeView.dropOrReduce.length === 0 ? (
              <div className="p-6 text-xs text-[#5E5C56]">
                No clear drop candidates were flagged in this store.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                      <th className="py-2.5 px-4">Product</th>
                      <th className="py-2.5 px-3">Suggested Action</th>
                      <th className="py-2.5 px-3 text-right">Score</th>
                      <th className="py-2.5 px-3 text-right">Store Sales</th>
                      <th className="py-2.5 px-3 text-right">Active Days</th>
                      <th className="py-2.5 px-3 text-right">Disc / Void</th>
                      <th className="py-2.5 px-4">Why Drop or Reduce</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE5]">
                    {storeView.dropOrReduce.map((item) => (
                      <tr key={item.productId} className="hover:bg-[#FAF9F5] align-top">
                        <td className="py-3 px-4">
                          <div className="font-medium text-[#1C1C1A]">{item.productName}</div>
                          <div className="text-xs text-[#5E5C56]">
                            {item.category} · {formatNumber(item.storeOrders)} orders
                          </div>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-xs font-semibold ${
                              item.action === 'Consider Dropping'
                                ? 'text-[#B91C1C]'
                                : 'text-[#B45309]'
                            }`}
                          >
                            {item.action}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-[#B91C1C] font-medium">
                          {item.priorityScore}/100
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums">
                          {formatCurrency(item.storeRevenue, currencySymbol)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                          {item.activeDays}/{item.observedDays}d
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                          {formatPct(item.discountRatePct, 1)} / {formatPct(item.voidRatePct, 1)}
                        </td>
                        <td className="py-3 px-4 text-xs leading-relaxed text-[#3A3935] max-w-md">
                          {item.reason}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : mode === 'product' && productView ? (
        /* ===================================================================
           BY PRODUCT MODE: WHICH REGIONS & STORES NEED MORE vs LESS
           =================================================================== */
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Selected Product</div>
              <div className="text-base font-semibold text-[#1C1C1A] mt-1 truncate">
                {productView.productName}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                {productView.category} · {productView.brand || 'Unbranded'} · {productView.unit}
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Network Sales &amp; Share</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
                {formatCurrency(productView.networkRevenue, currencySymbol)}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5 font-mono tabular-nums">
                {formatPct(productView.networkAvgSharePct, 2)} avg share ·{' '}
                {formatNumber(productView.networkOrders)} orders
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Store Presence</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#0F766E] mt-1">
                {productView.activeStores} / {productView.totalStores}
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                active outlets carrying this product
              </div>
            </div>

            <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
              <div className="text-xs text-[#5E5C56]">Store Rebalancing Plan</div>
              <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
                <span className="text-[#0F766E]">+{productView.storesMore.length}</span>{' '}
                <span className="text-[#5E5C56] text-base">/</span>{' '}
                <span className="text-[#B91C1C]">-{productView.storesLess.length}</span>
              </div>
              <div className="text-xs text-[#5E5C56] mt-0.5">
                stores to increase vs stores to trim
              </div>
            </div>
          </div>

          {/* Regional Allocation Chart + Table */}
          <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#0F766E]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Regional Stock Allocation — {productView.productName}
                  </h3>
                  <p className="text-xs text-[#5E5C56]">
                    Demand Index compares each region&apos;s share of this product against the
                    network baseline (1.00× = average; above 1.15× = send more stock; below 0.85× =
                    send less).
                  </p>
                </div>
              </div>
              <ExportXlsxButton
                list="recommendation-product-regions"
                region="ALL"
                store="ALL"
                label="Download Region Plan"
                extraParams={{ productId: productView.productId }}
              />
            </div>

            {regionChartData.length > 0 && (
              <div className="px-5 pt-5 pb-2 h-[220px] w-full border-b border-[#EFECE5]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={regionChartData} margin={{ top: 8, right: 20, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                    <XAxis
                      dataKey="region"
                      tick={{ fontSize: 12, fill: '#1C1C1A' }}
                      tickLine={false}
                      axisLine={{ stroke: '#DDD9CE' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5E5C56', fontFamily: 'JetBrains Mono' }}
                      tickLine={false}
                      axisLine={false}
                      width={46}
                      tickFormatter={(v: number) => `${v.toFixed(1)}×`}
                    />
                    <ReferenceLine
                      y={1}
                      stroke="#1C1C1A"
                      strokeDasharray="4 4"
                      label={{
                        value: 'Network Avg (1.0×)',
                        position: 'insideTopRight',
                        fill: '#5E5C56',
                        fontSize: 10,
                      }}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as (typeof regionChartData)[number];
                        return (
                          <div className="bg-white border border-[#C6C1B5] rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
                            <div className="font-semibold text-[#1C1C1A]">{row.region}</div>
                            <div className="font-mono tabular-nums">
                              Demand Index: <strong>{row.demandIndex.toFixed(2)}×</strong>
                            </div>
                            <div>
                              Action: <strong>{row.action}</strong> ({row.suggestedChange})
                            </div>
                            <div className="font-mono tabular-nums text-[#5E5C56]">
                              Sales: {formatCurrency(row.revenue, currencySymbol)}
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="demandIndex" radius={[6, 6, 0, 0]} maxBarSize={56}>
                      {regionChartData.map((entry) => (
                        <Cell
                          key={entry.region}
                          fill={
                            entry.action === 'Allocate More'
                              ? '#0F766E'
                              : entry.action === 'Allocate Less'
                                ? '#B91C1C'
                                : '#5E5C56'
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                    <th className="py-2.5 px-4">Region</th>
                    <th className="py-2.5 px-3">Recommendation</th>
                    <th className="py-2.5 px-3 text-right">Demand Index</th>
                    <th className="py-2.5 px-3 text-right">Sales</th>
                    <th className="py-2.5 px-3 text-right">Store Coverage</th>
                    <th className="py-2.5 px-4">Reasoning</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {productView.regions.map((r) => (
                    <tr key={r.region} className="hover:bg-[#FAF9F5] align-top">
                      <td className="py-3 px-4 font-semibold text-[#1C1C1A]">{r.region}</td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div
                          className={`text-xs font-semibold ${
                            r.action === 'Allocate More'
                              ? 'text-[#0F766E]'
                              : r.action === 'Allocate Less'
                                ? 'text-[#B91C1C]'
                                : 'text-[#1C1C1A]'
                          }`}
                        >
                          {r.action}
                        </div>
                        <div className="text-[11px] font-mono text-[#5E5C56]">
                          {r.suggestedChange}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold">
                        {r.demandIndex.toFixed(2)}×
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(r.revenue, currencySymbol)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                        {r.activeStores}/{r.totalStoresInRegion} ({r.coveragePct.toFixed(0)}%)
                      </td>
                      <td className="py-3 px-4 text-xs leading-relaxed text-[#3A3935] max-w-md">
                        {r.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Store-Level Allocation: MORE vs LESS */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Stores That Should Have MORE */}
            <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ArrowUpCircle className="w-4 h-4 text-[#0F766E]" />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1C1C1A]">
                      Stores That Should Have MORE
                    </h3>
                    <p className="text-xs text-[#5E5C56]">
                      Over-indexing outlets &amp; high-traffic stores not yet carrying this SKU.
                    </p>
                  </div>
                </div>
                <ExportXlsxButton
                  list="recommendation-product-stores"
                  region="ALL"
                  store="ALL"
                  label="Download Store Plan"
                  extraParams={{ productId: productView.productId }}
                />
              </div>

              {productView.storesMore.length === 0 ? (
                <div className="p-6 text-xs text-[#5E5C56]">
                  Demand for this product is evenly balanced across active stores.
                </div>
              ) : (
                <div className="divide-y divide-[#EFECE5]">
                  {productView.storesMore.map((s) => (
                    <div key={s.storeKey} className="p-4 space-y-1.5 hover:bg-[#FAF9F5]">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#1C1C1A]">
                            {s.storeName}
                          </div>
                          <div className="text-xs text-[#5E5C56]">
                            {s.region} · {s.storeCode}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-semibold text-[#0F766E]">
                            {s.action} ({s.suggestedChange})
                          </div>
                          <div className="text-xs font-mono tabular-nums text-[#5E5C56]">
                            {s.demandIndex > 0 ? `${s.demandIndex.toFixed(2)}× avg` : 'Not stocked'} ·{' '}
                            {formatCurrency(s.revenue, currencySymbol)}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-[#3A3935]">{s.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Stores That Should Have LESS */}
            <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex items-center gap-2">
                <ArrowDownCircle className="w-4 h-4 text-[#B91C1C]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#1C1C1A]">
                    Stores That Should Have LESS
                  </h3>
                  <p className="text-xs text-[#5E5C56]">
                    Under-indexing outlets where stock sits slower or requires heavy markdowns.
                  </p>
                </div>
              </div>

              {productView.storesLess.length === 0 ? (
                <div className="p-6 text-xs text-[#5E5C56]">
                  No underperforming stores were flagged for reduction.
                </div>
              ) : (
                <div className="divide-y divide-[#EFECE5]">
                  {productView.storesLess.map((s) => (
                    <div key={s.storeKey} className="p-4 space-y-1.5 hover:bg-[#FAF9F5]">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-[#1C1C1A]">
                            {s.storeName}
                          </div>
                          <div className="text-xs text-[#5E5C56]">
                            {s.region} · {s.storeCode}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-semibold text-[#B91C1C]">
                            {s.action} ({s.suggestedChange})
                          </div>
                          <div className="text-xs font-mono tabular-nums text-[#5E5C56]">
                            {s.demandIndex.toFixed(2)}× avg ·{' '}
                            {formatCurrency(s.revenue, currencySymbol)}
                          </div>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-[#3A3935]">{s.reason}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-8 text-center text-sm text-[#5E5C56]">
          Select a store or product above to view recommendations.
        </div>
      )}
    </div>
  );
}
