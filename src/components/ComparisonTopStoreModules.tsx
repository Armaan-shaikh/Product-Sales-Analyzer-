import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Plus, Search, X } from 'lucide-react';
import type {
  ProductComparisonResponse,
  ProductListItem,
  TopOfStoreResponse,
  WorkspaceOverview,
} from '../types/pio.ts';
import {
  apiJson,
  buildScopeQuery,
  formatCurrency,
  formatCurrencyExact,
  formatNumber,
  formatPct,
  formatQuantity,
} from '../lib/format.ts';
import { ExportXlsxButton } from './ExportXlsxButton.tsx';

interface ComparisonModuleProps {
  region: string;
  store: string;
  currencySymbol: string;
}

export function ProductComparisonModule({
  region,
  store,
  currencySymbol,
}: ComparisonModuleProps) {
  const [mode, setMode] = useState<'products' | 'locations'>('products');
  const [locationDimension, setLocationDimension] = useState<'region' | 'store'>('region');
  const [catalog, setCatalog] = useState<ProductListItem[]>([]);
  const [selectedNames, setSelectedNames] = useState<Record<string, { name: string; unit: string }>>({});
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [data, setData] = useState<ProductComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      const qs = buildScopeQuery(region, store, {
        search: pickerSearch,
        limit: 40,
        sortBy: 'revenue',
      });
      apiJson<{ items: ProductListItem[] }>(`/api/products${qs}`).then((res) => {
        if (cancelled) return;
        setCatalog(res.items);
        setSelectedNames((prev) => {
          const next = { ...prev };
          for (const item of res.items) {
            next[item.productId] = { name: item.name, unit: item.unit };
          }
          return next;
        });
        if (!pickerSearch.trim()) {
          setSelectedIds((prev) => (prev.length > 0 ? prev : res.items.slice(0, 4).map((p) => p.productId)));
        }
      });
    }, pickerSearch ? 180 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [region, store, pickerSearch]);

  useEffect(() => {
    if (selectedIds.length === 0) return;
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store, {
      mode,
      locationDimension,
      productIds: (mode === 'locations' ? selectedIds.slice(0, 1) : selectedIds).join(','),
    });
    apiJson<ProductComparisonResponse>(`/api/analytics/comparison${qs}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, mode, locationDimension, selectedIds]);

  const toggleProduct = (productId: string) => {
    if (mode === 'locations') {
      setSelectedIds([productId]);
      return;
    }
    setSelectedIds((prev) => {
      if (prev.includes(productId)) {
        return prev.length > 1 ? prev.filter((id) => id !== productId) : prev;
      }
      if (prev.length >= 6) return prev;
      return [...prev, productId];
    });
  };

  const filteredCatalog = catalog.slice(0, 30);

  return (
    <div className="space-y-6">
      {/* Mode Switcher & Product Selector */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] border border-[#DDD9CE] rounded-lg">
            <button
              type="button"
              onClick={() => setMode('products')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'products' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
              }`}
            >
              Compare Products Side-by-Side
            </button>
            <button
              type="button"
              onClick={() => setMode('locations')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                mode === 'locations' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
              }`}
            >
              Compare One Product Across Locations
            </button>
          </div>

          {mode === 'locations' && (
            <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] border border-[#DDD9CE] rounded-lg">
              <button
                type="button"
                onClick={() => setLocationDimension('region')}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  locationDimension === 'region' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
                }`}
              >
                Across Regions
              </button>
              <button
                type="button"
                onClick={() => setLocationDimension('store')}
                className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  locationDimension === 'store' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
                }`}
              >
                Across Stores
              </button>
            </div>
          )}
        </div>

        {/* Selected Product Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-[#5E5C56] mr-1">
            {mode === 'products' ? 'Selected (max 6):' : 'Target product:'}
          </span>
          {(mode === 'locations' ? selectedIds.slice(0, 1) : selectedIds).map((id) => {
            const p = catalog.find((c) => c.productId === id) || selectedNames[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleProduct(id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#EFECE5] border border-[#C6C1B5] text-[#1C1C1A] hover:bg-[#E4E0D5] cursor-pointer"
              >
                <span>{p?.name || id}</span>
                {p?.unit && <span className="text-[#5E5C56] font-mono">({p.unit})</span>}
                {mode === 'products' && selectedIds.length > 1 && <X className="w-3 h-3" />}
              </button>
            );
          })}
        </div>

        {/* Quick Add Picker */}
        <div className="pt-2 border-t border-[#EFECE5]">
          <div className="relative max-w-md mb-2.5">
            <Search className="w-3.5 h-3.5 text-[#5E5C56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Find products to add or switch comparison..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
            />
          </div>
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
            {filteredCatalog.map((p) => {
              const isSelected = selectedIds.includes(p.productId);
              return (
                <button
                  key={p.productId}
                  type="button"
                  onClick={() => toggleProduct(p.productId)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#1C1C1A] text-white border-[#1C1C1A]'
                      : 'bg-white text-[#5E5C56] border-[#DDD9CE] hover:border-[#1C1C1A] hover:text-[#1C1C1A]'
                  }`}
                >
                  {!isSelected && <Plus className="w-3 h-3" />}
                  <span>{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mixed Unit Warning */}
      {data?.unitWarning && mode === 'products' && (
        <div className="p-4 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-sm text-[#92400E] flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <span className="font-semibold">Unit &amp; Size Normalization Notice: </span>
            {data.unitWarning}
          </div>
        </div>
      )}

      {/* Comparison Results */}
      {loading || !data ? (
        <div className="h-80 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
      ) : mode === 'products' ? (
        <>
          <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
            <h3 className="text-sm font-semibold text-[#1C1C1A] mb-4">
              Revenue Comparison Across Selected Products
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.products} margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: '#1C1C1A' }}
                    stroke="#DDD9CE"
                    interval={0}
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
                  <Bar dataKey="revenue" fill="#1C1C1A" radius={[4, 4, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                Side-by-Side Assessment Matrix (Unit &amp; Size Adjusted)
              </h3>
              <ExportXlsxButton
                list="comparison-products"
                region={region}
                store={store}
                label="Download List"
                extraParams={{ productIds: selectedIds.join(',') }}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                    <th className="py-2.5 px-4">Product</th>
                    <th className="py-2.5 px-3">Unit / Size</th>
                    <th className="py-2.5 px-3 text-right">Sales</th>
                    <th className="py-2.5 px-3 text-right">Quantity</th>
                    <th className="py-2.5 px-3 text-right">Realized / Unit</th>
                    <th className="py-2.5 px-3 text-right">Order Reach</th>
                    <th className="py-2.5 px-3 text-right">Discount %</th>
                    <th className="py-2.5 px-3 text-right">Void %</th>
                    <th className="py-2.5 px-4 text-right">Rev / Store</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {data.products.map((p) => (
                    <tr key={p.productId} className="hover:bg-[#FAF9F5]">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                        <div className="text-xs text-[#5E5C56]">
                          {p.category} / {p.subCategory}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono text-[#5E5C56]">
                        {p.unit} · {p.size}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                        {formatCurrency(p.revenue, currencySymbol)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatQuantity(p.quantity, p.unit)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <div>{formatCurrencyExact(p.avgPricePerUnit, currencySymbol)}</div>
                        <div className="text-[11px] text-[#5E5C56]">
                          {formatPct(p.mrpRealizationPct, 0)} of MRP
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <div>{formatPct(p.orderReachPct, 1)}</div>
                        <div className="text-[11px] text-[#5E5C56]">
                          {formatNumber(p.orders)} orders
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatPct(p.discountRatePct, 2)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {formatPct(p.voidRatePct, 2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatCurrency(p.revenuePerStore, currencySymbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                {data.products[0]?.name || 'Selected Product'} — Performance Across{' '}
                {locationDimension === 'region' ? 'Regions' : 'Top 40 Stores'}
              </h3>
              <p className="text-xs text-[#5E5C56]">
                Unit: {data.products[0]?.unit || '—'} · Avg MRP:{' '}
                {formatCurrencyExact(data.products[0]?.avgMrp || 0, currencySymbol)}
              </p>
            </div>
            <ExportXlsxButton
              list="comparison-locations"
              region={region}
              store={store}
              label="Download List"
              extraParams={{
                locationDimension,
                productIds: selectedIds.slice(0, 1).join(','),
              }}
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                  <th className="py-2.5 px-4">Location</th>
                  <th className="py-2.5 px-3 text-right">Sales</th>
                  <th className="py-2.5 px-3 text-right">Quantity</th>
                  <th className="py-2.5 px-3 text-right">Orders</th>
                  <th className="py-2.5 px-3 text-right">Order Reach</th>
                  <th className="py-2.5 px-3 text-right">Avg Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Discount %</th>
                  <th className="py-2.5 px-4 text-right">Void %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {(data.locationBreakdown || []).map((loc) => (
                  <tr key={`${loc.location}-${loc.subLabel}`} className="hover:bg-[#FAF9F5]">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-[#1C1C1A]">{loc.location}</div>
                      <div className="text-xs text-[#5E5C56]">{loc.subLabel}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                      {formatCurrency(loc.revenue, currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatQuantity(loc.quantity, data.products[0]?.unit)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatNumber(loc.orders)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatPct(loc.orderReachPct, 1)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatCurrencyExact(loc.avgPricePerUnit, currencySymbol)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      {formatPct(loc.discountRatePct, 2)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                      {formatPct(loc.voidRatePct, 2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

interface TopOfStoreModuleProps {
  overview: WorkspaceOverview;
  region: string;
  store: string;
  defaultTopN: number;
  defaultBottomN: number;
  currencySymbol: string;
  onScopeChange: (nextRegion: string, nextStore: string) => void;
  onSelectProduct: (productId: string) => void;
}

export function TopOfStoreModule({
  overview,
  region,
  store,
  defaultTopN,
  defaultBottomN,
  currencySymbol,
  onScopeChange,
  onSelectProduct,
}: TopOfStoreModuleProps) {
  const [topN, setTopN] = useState(defaultTopN);
  const [bottomN, setBottomN] = useState(defaultBottomN);
  const [metric, setMetric] = useState<'revenue' | 'quantity' | 'orders'>('revenue');
  const [data, setData] = useState<TopOfStoreResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const visibleStores =
    region === 'ALL'
      ? overview.stores
      : overview.stores.filter((s) => s.region === region);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store, { topN, bottomN, metric });
    apiJson<TopOfStoreResponse>(`/api/analytics/top-of-store${qs}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, topN, bottomN, metric]);

  return (
    <div className="space-y-6">
      {/* Store / Region & Top/Bottom Controls */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-xs text-[#5E5C56] mb-1">Region</label>
          <select
            value={region}
            onChange={(e) => onScopeChange(e.target.value, 'ALL')}
            className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
          >
            <option value="ALL">All Regions</option>
            {overview.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-[#5E5C56] mb-1">Specific Store</label>
          <select
            value={store}
            onChange={(e) => onScopeChange(region, e.target.value)}
            className="px-3 py-2 text-sm bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A] max-w-[260px]"
          >
            <option value="ALL">All Stores in Scope ({visibleStores.length})</option>
            {visibleStores.map((st) => (
              <option key={st.storeKey} value={st.storeKey}>
                {st.storeName} ({st.storeCode})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs text-[#5E5C56] mb-1">Top Products</label>
          <select
            value={topN}
            onChange={(e) => setTopN(Number(e.target.value))}
            className="px-3 py-2 text-sm font-mono bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
          >
            <option value={20}>Top 20</option>
            <option value={25}>Top 25</option>
            <option value={30}>Top 30</option>
            <option value={50}>Top 50</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-[#5E5C56] mb-1">Bottom Products</label>
          <select
            value={bottomN}
            onChange={(e) => setBottomN(Number(e.target.value))}
            className="px-3 py-2 text-sm font-mono bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
          >
            <option value={10}>Bottom 10</option>
            <option value={15}>Bottom 15</option>
            <option value={20}>Bottom 20</option>
          </select>
        </div>

        <div className="ml-auto flex items-center gap-1 p-1 bg-[#F6F5F0] border border-[#DDD9CE] rounded-lg">
          {(['revenue', 'quantity', 'orders'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMetric(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                metric === m ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
              }`}
            >
              {m === 'revenue' ? 'Sales' : m}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
          <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Top Performers */}
          <div className="xl:col-span-7 bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1C1C1A]">
                  Top {data.topProducts.length} Products — {data.scopeLabel}
                </h3>
                <p className="text-xs text-[#5E5C56]">
                  Highest performing SKUs out of {formatNumber(data.totalProductsInScope)} active items
                </p>
              </div>
              <ExportXlsxButton
                list="top-of-store-top"
                region={region}
                store={store}
                label={`Download Top ${data.topProducts.length}`}
                extraParams={{ topN, bottomN, metric }}
              />
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="sticky top-0 bg-[#FAF9F5] border-b border-[#DDD9CE] text-xs font-medium text-[#5E5C56]">
                  <tr>
                    <th className="py-2.5 px-4 w-10">#</th>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3 text-right">Sales</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-4 text-right">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {data.topProducts.map((p, i) => (
                    <tr
                      key={p.productId}
                      onClick={() => onSelectProduct(p.productId)}
                      className="hover:bg-[#FAF9F5] cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-[#5E5C56]">{i + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                        <div className="text-xs text-[#5E5C56]">
                          {p.category} · {p.subCategory}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium">
                        {formatCurrency(p.totalRevenue, currencySymbol)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                        {formatQuantity(p.totalQuantity, p.unit)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                        {formatNumber(p.orderCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bottom Performers */}
          <div className="xl:col-span-5 bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1C1C1A]">
                  Bottom {data.bottomProducts.length} Products
                </h3>
                <p className="text-xs text-[#5E5C56]">
                  Slowest-moving active SKUs in this store / region
                </p>
              </div>
              <ExportXlsxButton
                list="top-of-store-bottom"
                region={region}
                store={store}
                label={`Download Bottom ${data.bottomProducts.length}`}
                extraParams={{ topN, bottomN, metric }}
              />
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="sticky top-0 bg-[#FAF9F5] border-b border-[#DDD9CE] text-xs font-medium text-[#5E5C56]">
                  <tr>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3 text-right">Sales</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-4 text-right">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFECE5]">
                  {data.bottomProducts.map((p) => (
                    <tr
                      key={p.productId}
                      onClick={() => onSelectProduct(p.productId)}
                      className="hover:bg-[#FAF9F5] cursor-pointer"
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                        <div className="text-xs text-[#5E5C56]">
                          {p.category} · {p.subCategory}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {formatCurrency(p.totalRevenue, currencySymbol)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                        {formatQuantity(p.totalQuantity, p.unit)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                        {formatNumber(p.orderCount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
