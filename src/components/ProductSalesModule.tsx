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
import type { ProductSalesResponse, WorkspaceOverview } from '../types/pio.ts';
import {
  apiJson,
  buildScopeQuery,
  formatCurrency,
  formatCurrencyExact,
  formatNumber,
  formatPct,
  formatQuantity,
  formatShortDate,
} from '../lib/format.ts';
import { ExportXlsxButton } from './ExportXlsxButton.tsx';

interface ProductSalesModuleProps {
  overview: WorkspaceOverview;
  region: string;
  store: string;
  currencySymbol: string;
  onSelectProduct: (productId: string) => void;
}

export function ProductSalesModule({
  overview,
  region,
  store,
  currencySymbol,
  onSelectProduct,
}: ProductSalesModuleProps) {
  const [sortBy, setSortBy] = useState<'revenue' | 'quantity' | 'orders'>('revenue');
  const [category, setCategory] = useState('ALL');
  const [limit, setLimit] = useState<number>(100);
  const [data, setData] = useState<ProductSalesResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store, { sortBy, category, limit });
    apiJson<ProductSalesResponse>(`/api/analytics/sales${qs}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, sortBy, category, limit]);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="h-72 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
          <div className="h-72 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
        </div>
        <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#DDD9CE] rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] border border-[#DDD9CE] rounded-lg">
          {(
            [
              { id: 'revenue', label: 'Rank by Sales Value' },
              { id: 'quantity', label: 'Rank by Quantity' },
              { id: 'orders', label: 'Rank by Order Count' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSortBy(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortBy === tab.id
                  ? 'bg-[#1C1C1A] text-white'
                  : 'text-[#5E5C56] hover:text-[#1C1C1A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <label htmlFor="sales-cat" className="text-xs text-[#5E5C56]">
            Category
          </label>
          <select
            id="sales-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 text-sm bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
          >
            <option value="ALL">All Categories</option>
            {overview.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            aria-label="List size"
            value={limit}
            onChange={(e) => setLimit(Number(e.target.value))}
            className="px-2.5 py-1.5 text-sm font-mono bg-[#FAF9F5] border border-[#DDD9CE] rounded-lg focus:outline-none focus:border-[#1C1C1A]"
          >
            <option value={50}>Top 50</option>
            <option value={100}>Top 100</option>
            <option value={250}>Top 250</option>
            <option value={500}>Top 500</option>
          </select>
        </div>
      </div>

      {/* Charts Row: Daily Trend + Regional Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Daily Sales Trajectory
            </h3>
            <span className="text-xs font-mono text-[#5E5C56]">
              {data.dailyTrend.length} trading days
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.dailyTrend} margin={{ top: 5, right: 12, left: 0, bottom: 0 }}>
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
                  formatter={(value: unknown, name: unknown) => [
                    String(name) === 'revenue'
                      ? formatCurrencyExact(Number(value), currencySymbol)
                      : formatNumber(Number(value)),
                    String(name) === 'revenue' ? 'Gross Sales' : 'Orders',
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
                  fill="#0F766E"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Regional Sales Comparison
            </h3>
            <span className="text-xs font-mono text-[#5E5C56]">
              {data.regionComparison.length} region{data.regionComparison.length === 1 ? '' : 's'}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.regionComparison}
                layout="vertical"
                margin={{ top: 5, right: 16, left: 4, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatCurrency(Number(v), currencySymbol)}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                />
                <YAxis
                  type="category"
                  dataKey="region"
                  tick={{ fontSize: 11, fill: '#1C1C1A' }}
                  stroke="#DDD9CE"
                  width={126}
                />
                <Tooltip
                  formatter={(value: unknown) => [
                    formatCurrencyExact(Number(value), currencySymbol),
                    'Gross Sales',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="revenue" fill="#1C1C1A" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Product Rankings Table */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Ranked Product Performance
            </h3>
            <p className="text-xs text-[#5E5C56]">
              Showing top {data.items.length} of {formatNumber(data.totalMatched)} products · click any row to inspect store-level detail
            </p>
          </div>
          <ExportXlsxButton
            list="ranked-product-sales"
            region={region}
            store={store}
            label={`Download Top ${data.items.length} List`}
            extraParams={{ sortBy, category, limit }}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                <th className="py-2.5 px-4 w-12">Rank</th>
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Category / Sub-Category</th>
                <th className="py-2.5 px-4 text-right">Gross Sales</th>
                <th className="py-2.5 px-4 text-right">Quantity Sold</th>
                <th className="py-2.5 px-4 text-right">Orders</th>
                <th className="py-2.5 px-4 text-right">Active Stores</th>
                <th className="py-2.5 px-4 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {data.items.map((p, idx) => (
                <tr
                  key={p.productId}
                  onClick={() => onSelectProduct(p.productId)}
                  className="hover:bg-[#FAF9F5] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#5E5C56]">
                    #{idx + 1}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                    <div className="text-xs font-mono text-[#5E5C56]">
                      {p.productId} · {p.brand}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[#5E5C56]">
                    {p.category} / {p.subCategory}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-medium text-[#1C1C1A]">
                    {formatCurrency(p.totalRevenue, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatQuantity(p.totalQuantity, p.unit)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatNumber(p.orderCount)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#5E5C56]">
                    {formatNumber(p.storeCount)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                    {formatPct(p.revenueSharePct, 2)}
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
