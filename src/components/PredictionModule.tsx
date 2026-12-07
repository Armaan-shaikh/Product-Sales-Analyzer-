import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Search,
  Store,
} from 'lucide-react';
import type {
  ForecastTrendLabel,
  PredictionResponse,
  WorkspaceOverview,
} from '../types/pio.ts';
import {
  apiJson,
  buildScopeQuery,
  formatCurrency,
  formatNumber,
  formatPct,
  formatQuantity,
  formatShortDate,
} from '../lib/format.ts';
import { ExportXlsxButton } from './ExportXlsxButton.tsx';

interface PredictionModuleProps {
  overview: WorkspaceOverview;
  region: string;
  store: string;
  currencySymbol: string;
  initialProductId?: string | null;
}

export function PredictionModule({
  overview,
  region,
  store,
  currencySymbol,
  initialProductId,
}: PredictionModuleProps) {
  const storesInRegion = useMemo(() => {
    const list =
      region === 'ALL'
        ? overview.stores
        : overview.stores.filter((s) => s.region === region);
    return [...list].sort((a, b) => b.revenue - a.revenue);
  }, [overview.stores, region]);

  const [localStore, setLocalStore] = useState<string>(() => {
    if (store !== 'ALL') return store;
    return storesInRegion[0]?.storeKey || 'ALL';
  });
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId || '');
  const [horizon, setHorizon] = useState<'50d' | '6m'>('50d');
  const [metric, setMetric] = useState<'revenue' | 'quantity'>('revenue');
  const [search, setSearch] = useState('');
  const [trendFilter, setTrendFilter] = useState<'ALL' | ForecastTrendLabel>('ALL');
  const [data, setData] = useState<PredictionResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Sync local store when global region or store filter changes
  useEffect(() => {
    if (store !== 'ALL') {
      setLocalStore(store);
    } else if (
      localStore !== 'ALL' &&
      !storesInRegion.some((s) => s.storeKey === localStore)
    ) {
      setLocalStore(storesInRegion[0]?.storeKey || 'ALL');
    }
  }, [region, store, storesInRegion, localStore]);

  useEffect(() => {
    if (initialProductId) {
      setSelectedProductId(initialProductId);
    }
  }, [initialProductId]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, localStore, {
      productId: selectedProductId || undefined,
      limit: 250,
    });
    apiJson<PredictionResponse>(`/api/analytics/prediction${qs}`)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (res.selectedProduct && res.selectedProduct.productId !== selectedProductId) {
            setSelectedProductId(res.selectedProduct.productId);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, localStore, selectedProductId]);

  const filteredProducts = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (trendFilter !== 'ALL' && p.trend !== trendFilter) return false;
      if (!q) return true;
      return (
        p.productName.toLowerCase().includes(q) ||
        p.productId.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q)
      );
    });
  }, [data, search, trendFilter]);

  const chart50Data = useMemo(() => {
    if (!data) return [];
    return data.series50Days.map((pt) => {
      const hist = metric === 'revenue' ? pt.historicalRevenue : pt.historicalQuantity;
      const fcst = metric === 'revenue' ? pt.forecastRevenue : pt.forecastQuantity;
      const low = metric === 'revenue' ? pt.lowRevenue : pt.lowQuantity;
      const high = metric === 'revenue' ? pt.highRevenue : pt.highQuantity;
      return {
        date: pt.date,
        label: pt.label,
        phase: pt.phase,
        historical: hist,
        forecast: fcst,
        bandBase: low,
        bandRange: low != null && high != null ? Math.max(0, high - low) : null,
        low,
        high,
      };
    });
  }, [data, metric]);

  const chart6mData = useMemo(() => {
    if (!data) return [];
    return data.series6Months.map((m) => ({
      monthKey: m.monthKey,
      label: m.label,
      phase: m.phase,
      expected: metric === 'revenue' ? m.revenue : m.quantity,
      low: metric === 'revenue' ? m.revenueLow : m.quantityLow,
      high: metric === 'revenue' ? m.revenueHigh : m.quantityHigh,
      orders: m.orders,
    }));
  }, [data, metric]);

  const selected = data?.selectedProduct || null;
  const explanation = data?.explanation || null;

  const formatMetric = (val: number) =>
    metric === 'revenue'
      ? formatCurrency(val, currencySymbol)
      : formatQuantity(val, selected?.unit);

  const trendTextClass = (trend: ForecastTrendLabel) => {
    if (trend === 'Growing') return 'text-[#0F766E]';
    if (trend === 'Softening') return 'text-[#B91C1C]';
    return 'text-[#1C1C1A]';
  };

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="h-24 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
        <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!data || data.products.length === 0) {
    return (
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-8 text-center">
        <p className="text-sm font-medium text-[#1C1C1A]">
          No product sales records found for the selected store scope.
        </p>
        <p className="text-xs text-[#5E5C56] mt-1">
          Try selecting another store or switching the region filter above.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Scope & Control Bar */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Store className="w-4 h-4 text-[#5E5C56] shrink-0" />
            <label className="text-xs font-medium text-[#5E5C56]" htmlFor="prediction-store-select">
              Store:
            </label>
            <select
              id="prediction-store-select"
              value={localStore}
              onChange={(e) => setLocalStore(e.target.value)}
              className="text-sm font-medium text-[#1C1C1A] bg-[#FAF9F5] border border-[#C6C1B5] rounded-lg px-3 py-1.5 max-w-[260px] focus:outline-none focus:border-[#1C1C1A]"
            >
              <option value="ALL">All Stores in Scope ({storesInRegion.length})</option>
              {storesInRegion.map((s) => (
                <option key={s.storeKey} value={s.storeKey}>
                  {s.storeName} ({s.region})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-[#5E5C56]" htmlFor="prediction-product-select">
              Product:
            </label>
            <select
              id="prediction-product-select"
              value={selected?.productId || ''}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className="text-sm font-medium text-[#1C1C1A] bg-[#FAF9F5] border border-[#C6C1B5] rounded-lg px-3 py-1.5 max-w-[290px] focus:outline-none focus:border-[#1C1C1A]"
            >
              {data.products.map((p) => (
                <option key={p.productId} value={p.productId}>
                  {p.productName} ({p.category})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-[#C6C1B5] bg-[#FAF9F5] p-0.5">
            <button
              type="button"
              onClick={() => setHorizon('50d')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                horizon === '50d'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              Next 50 Days
            </button>
            <button
              type="button"
              onClick={() => setHorizon('6m')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                horizon === '6m'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              Next 6 Months
            </button>
          </div>

          <div className="inline-flex rounded-lg border border-[#C6C1B5] bg-[#FAF9F5] p-0.5">
            <button
              type="button"
              onClick={() => setMetric('revenue')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                metric === 'revenue'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              Sales ({currencySymbol})
            </button>
            <button
              type="button"
              onClick={() => setMetric('quantity')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                metric === 'quantity'
                  ? 'bg-[#1C1C1A] text-[#F6F5F0]'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              Quantity
            </button>
          </div>
        </div>
      </div>

      {/* Selected Product Forecast KPI Strip */}
      {selected && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
            <div className="text-xs text-[#5E5C56]">Next 50 Days Expected</div>
            <div className="text-2xl font-mono tabular-nums font-semibold text-[#0F766E] mt-1">
              {formatCurrency(selected.forecast50dRevenue, currencySymbol)}
            </div>
            <div className="text-xs text-[#5E5C56] mt-1 font-mono tabular-nums">
              Range: {formatCurrency(selected.forecast50dRevenueLow, currencySymbol)} –{' '}
              {formatCurrency(selected.forecast50dRevenueHigh, currencySymbol)}
            </div>
            <div className="text-xs text-[#5E5C56] mt-0.5">
              ~{formatQuantity(selected.forecast50dQuantity, selected.unit)} ·{' '}
              {formatNumber(selected.forecast50dOrders)} orders
            </div>
          </div>

          <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
            <div className="text-xs text-[#5E5C56]">Next 6 Months Expected</div>
            <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
              {formatCurrency(selected.forecast6mRevenue, currencySymbol)}
            </div>
            <div className="text-xs text-[#5E5C56] mt-1 font-mono tabular-nums">
              Range: {formatCurrency(selected.forecast6mRevenueLow, currencySymbol)} –{' '}
              {formatCurrency(selected.forecast6mRevenueHigh, currencySymbol)}
            </div>
            <div className="text-xs text-[#5E5C56] mt-0.5">
              ~{formatQuantity(selected.forecast6mQuantity, selected.unit)} ·{' '}
              {formatNumber(selected.forecast6mOrders)} orders
            </div>
          </div>

          <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
            <div className="text-xs text-[#5E5C56]">Trend &amp; Pace</div>
            <div
              className={`text-2xl font-semibold mt-1 flex items-center gap-1.5 ${trendTextClass(selected.trend)}`}
            >
              {selected.trend === 'Growing' ? (
                <ArrowUpRight className="w-5 h-5" />
              ) : selected.trend === 'Softening' ? (
                <ArrowDownRight className="w-5 h-5" />
              ) : (
                <ArrowRight className="w-5 h-5" />
              )}
              <span>{selected.trend}</span>
            </div>
            <div className="text-xs text-[#5E5C56] mt-1 font-mono tabular-nums">
              Momentum: {selected.momentumPct >= 0 ? '+' : ''}
              {selected.momentumPct.toFixed(1)}%
            </div>
            <div className="text-xs text-[#5E5C56] mt-0.5 font-mono tabular-nums">
              Daily avg: {formatCurrency(selected.dailyBaselineRevenue, currencySymbol)}/day
            </div>
          </div>

          <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
            <div className="text-xs text-[#5E5C56]">Forecast Reliability</div>
            <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
              {selected.confidencePct}%{' '}
              <span className="text-sm font-sans font-medium text-[#5E5C56]">
                ({selected.confidenceLabel})
              </span>
            </div>
            <div className="text-xs text-[#5E5C56] mt-1">
              Active on {selected.activeSellingDays} of {selected.observedDays} observed days
            </div>
            <div className="text-xs text-[#5E5C56] mt-0.5">
              {formatNumber(selected.observedOrders)} historical orders analyzed
            </div>
          </div>
        </div>
      )}

      {/* Main Easy-to-Understand Forecast Graph */}
      {selected && (
        <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                {selected.productName} —{' '}
                {horizon === '50d'
                  ? 'Daily History & Next 50 Days Forecast'
                  : 'Observed Monthly Baseline vs Next 6 Months Forecast'}
              </h3>
              <p className="text-xs text-[#5E5C56] mt-0.5">
                {selected.storeName} ({selected.region}) · {selected.category} ·{' '}
                {selected.brand || 'Unbranded'} · Unit: {selected.unit}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#5E5C56]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#1C1C1A] inline-block" />
                Observed History
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-0.5 bg-[#0F766E] inline-block" />
                Predicted {horizon === '50d' ? '50-Day' : '6-Month'} Outlook
              </span>
              {horizon === '50d' && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2.5 bg-[#0F766E]/15 border border-[#0F766E]/30 inline-block rounded-xs" />
                  Safe Low–High Range
                </span>
              )}
            </div>
          </div>

          <div className="p-5">
            <div className="h-[340px] w-full">
              {horizon === '50d' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chart50Data} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#5E5C56' }}
                      tickLine={false}
                      axisLine={{ stroke: '#DDD9CE' }}
                      interval="preserveStartEnd"
                      minTickGap={28}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5E5C56', fontFamily: 'JetBrains Mono' }}
                      tickLine={false}
                      axisLine={false}
                      width={72}
                      tickFormatter={(v: number) =>
                        metric === 'revenue'
                          ? formatCurrency(v, currencySymbol)
                          : formatNumber(v, v < 10 ? 1 : 0)
                      }
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as (typeof chart50Data)[number];
                        return (
                          <div className="bg-white border border-[#C6C1B5] rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1">
                            <div className="font-semibold text-[#1C1C1A] flex items-center gap-1.5">
                              <CalendarDays className="w-3.5 h-3.5 text-[#5E5C56]" />
                              <span>{formatShortDate(row.date)}</span>
                              <span className="text-[#5E5C56] font-normal">
                                ({row.phase === 'historical' ? 'Observed' : 'Forecast'})
                              </span>
                            </div>
                            {row.historical != null && (
                              <div className="flex items-center justify-between gap-4">
                                <span className="text-[#5E5C56]">Observed:</span>
                                <span className="font-mono tabular-nums font-semibold text-[#1C1C1A]">
                                  {formatMetric(row.historical)}
                                </span>
                              </div>
                            )}
                            {row.forecast != null && (
                              <>
                                <div className="flex items-center justify-between gap-4">
                                  <span className="text-[#0F766E]">Expected:</span>
                                  <span className="font-mono tabular-nums font-semibold text-[#0F766E]">
                                    {formatMetric(row.forecast)}
                                  </span>
                                </div>
                                {row.low != null && row.high != null && (
                                  <div className="flex items-center justify-between gap-4 text-[#5E5C56]">
                                    <span>Likely Range:</span>
                                    <span className="font-mono tabular-nums">
                                      {formatMetric(row.low)} – {formatMetric(row.high)}
                                    </span>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        );
                      }}
                    />
                    {/* Invisible baseline + stacked range band for Low-to-High confidence interval */}
                    <Area
                      type="monotone"
                      dataKey="bandBase"
                      stackId="band"
                      stroke="none"
                      fill="transparent"
                      isAnimationActive={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="bandRange"
                      stackId="band"
                      stroke="none"
                      fill="#0F766E"
                      fillOpacity={0.14}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="historical"
                      stroke="#1C1C1A"
                      strokeWidth={2}
                      dot={false}
                      connectNulls={false}
                      name="Observed"
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="forecast"
                      stroke="#0F766E"
                      strokeWidth={2.25}
                      dot={false}
                      connectNulls={false}
                      name="Forecast"
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chart6mData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#5E5C56' }}
                      tickLine={false}
                      axisLine={{ stroke: '#DDD9CE' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#5E5C56', fontFamily: 'JetBrains Mono' }}
                      tickLine={false}
                      axisLine={false}
                      width={76}
                      tickFormatter={(v: number) =>
                        metric === 'revenue'
                          ? formatCurrency(v, currencySymbol)
                          : formatNumber(v, v < 10 ? 1 : 0)
                      }
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const row = payload[0].payload as (typeof chart6mData)[number];
                        return (
                          <div className="bg-white border border-[#C6C1B5] rounded-lg px-3.5 py-2.5 shadow-sm text-xs space-y-1">
                            <div className="font-semibold text-[#1C1C1A]">
                              {row.label}{' '}
                              <span className="text-[#5E5C56] font-normal">
                                ({row.phase === 'observed' ? 'Historical Pace' : 'Projected'})
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[#5E5C56]">
                                {row.phase === 'observed' ? 'Monthly Baseline:' : 'Expected:'}
                              </span>
                              <span className="font-mono tabular-nums font-semibold text-[#0F766E]">
                                {formatMetric(row.expected)}
                              </span>
                            </div>
                            {row.phase === 'forecast' && (
                              <div className="flex items-center justify-between gap-4 text-[#5E5C56]">
                                <span>Likely Range:</span>
                                <span className="font-mono tabular-nums">
                                  {formatMetric(row.low)} – {formatMetric(row.high)}
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-4 text-[#5E5C56]">
                              <span>Est. Orders:</span>
                              <span className="font-mono tabular-nums">{formatNumber(row.orders)}</span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar dataKey="expected" radius={[6, 6, 0, 0]} maxBarSize={54}>
                      {chart6mData.map((entry) => (
                        <Cell
                          key={entry.monthKey}
                          fill={entry.phase === 'observed' ? '#1C1C1A' : '#0F766E'}
                        />
                      ))}
                    </Bar>
                    <Line
                      type="monotone"
                      dataKey="high"
                      stroke="#0F766E"
                      strokeOpacity={0.45}
                      strokeDasharray="4 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="low"
                      stroke="#B45309"
                      strokeOpacity={0.45}
                      strokeDasharray="4 4"
                      dot={false}
                      isAnimationActive={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Simple English 5-Part Explanation: What, Why, When, How, What Will */}
      {selected && explanation && (
        <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                Plain-English Forecast Breakdown — {selected.productName}
              </h3>
              <p className="text-xs text-[#5E5C56] mt-0.5">
                Clear summary of what is happening, why demand moves this way, when peaks arrive,
                how the forecast is calculated locally, and what will likely happen next.
              </p>
            </div>
            <span className="text-xs font-mono text-[#5E5C56]">
              100% Local Model · No Paid API
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-[#EFECE5]">
            {[
              { code: '01', title: 'What', subtitle: 'Current Performance', body: explanation.what },
              { code: '02', title: 'Why', subtitle: 'Demand Drivers', body: explanation.why },
              { code: '03', title: 'When', subtitle: 'Peak Timing & Reorder', body: explanation.when },
              { code: '04', title: 'How', subtitle: 'Forecast Method', body: explanation.how },
              { code: '05', title: 'What Will', subtitle: '50-Day & 6-Month Outlook', body: explanation.whatWill },
            ].map((item) => (
              <div key={item.code} className="p-4 flex flex-col gap-2">
                <div className="flex items-baseline justify-between gap-2 border-b border-[#EFECE5] pb-2">
                  <span className="text-sm font-semibold text-[#1C1C1A]">{item.title}</span>
                  <span className="text-[11px] font-mono text-[#5E5C56]">{item.code}</span>
                </div>
                <div className="text-[11px] font-medium uppercase tracking-wide text-[#0F766E]">
                  {item.subtitle}
                </div>
                <p className="text-xs leading-relaxed text-[#3A3935]">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Store-wide Forecast Summary & Interactive Product Table */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              All Forecasted Products — {data.selectedStoreName}
            </h3>
            <p className="text-xs text-[#5E5C56] mt-0.5">
              {formatNumber(data.summary.totalProductsForecasted)} products ·{' '}
              <span className="text-[#0F766E] font-medium">
                {data.summary.growingCount} Growing
              </span>{' '}
              · {data.summary.stableCount} Stable ·{' '}
              <span className="text-[#B91C1C] font-medium">
                {data.summary.softeningCount} Softening
              </span>{' '}
              · Click any product to inspect its graph &amp; explanation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5E5C56] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product or category..."
                className="pl-8 pr-3 py-1 text-xs bg-white border border-[#C6C1B5] rounded-lg w-48 focus:outline-none focus:border-[#1C1C1A]"
              />
            </div>

            <select
              value={trendFilter}
              onChange={(e) => setTrendFilter(e.target.value as 'ALL' | ForecastTrendLabel)}
              className="text-xs bg-white border border-[#C6C1B5] rounded-lg px-2.5 py-1 text-[#1C1C1A] focus:outline-none focus:border-[#1C1C1A]"
            >
              <option value="ALL">All Trends</option>
              <option value="Growing">Growing Only</option>
              <option value="Stable">Stable Only</option>
              <option value="Softening">Softening Only</option>
            </select>

            <ExportXlsxButton
              list="prediction-products"
              region={region}
              store={localStore}
              label="Download Forecasts"
              extraParams={{ limit: 500 }}
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[460px]">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-3 text-right">Observed Sales</th>
                <th className="py-2.5 px-3 text-right">Trend</th>
                <th className="py-2.5 px-3 text-right">Next 50 Days</th>
                <th className="py-2.5 px-3 text-right">50d Qty</th>
                <th className="py-2.5 px-3 text-right">Next 6 Months</th>
                <th className="py-2.5 px-3 text-right">6m Qty</th>
                <th className="py-2.5 px-4 text-right">Confidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {filteredProducts.map((p) => {
                const isSelected = selected?.productId === p.productId;
                return (
                  <tr
                    key={`${p.storeKey}-${p.productId}`}
                    onClick={() => setSelectedProductId(p.productId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#F0EFE9]' : 'hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#1C1C1A] flex items-center gap-2">
                        <span>{p.productName}</span>
                        {isSelected && (
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#0F766E]">
                            Selected
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#5E5C56]">
                        {p.category} · {p.unit}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                      {formatCurrency(p.observedRevenue, currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs font-medium">
                      <span className={trendTextClass(p.trend)}>
                        {p.trend} ({p.momentumPct >= 0 ? '+' : ''}
                        {p.momentumPct.toFixed(1)}%)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0F766E]">
                      {formatCurrency(p.forecast50dRevenue, currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                      {formatQuantity(p.forecast50dQuantity, p.unit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#1C1C1A]">
                      {formatCurrency(p.forecast6mRevenue, currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                      {formatQuantity(p.forecast6mQuantity, p.unit)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                      {formatPct(p.confidencePct, 0)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
