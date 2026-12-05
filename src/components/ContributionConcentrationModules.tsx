import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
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
import type {
  ConcentrationResponse,
  ContributionResponse,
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

const BAR_COLORS = ['#1C1C1A', '#0F766E', '#475569', '#B45309', '#64748B', '#78716C'];

interface ContributionModuleProps {
  region: string;
  store: string;
  currencySymbol: string;
  onSelectProduct: (productId: string) => void;
}

export function ProductContributionModule({
  region,
  store,
  currencySymbol,
  onSelectProduct,
}: ContributionModuleProps) {
  const [data, setData] = useState<ContributionResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'revenue' | 'quantity'>('revenue');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store, { viewMode });
    apiJson<ContributionResponse>(`/api/analytics/contribution${qs}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [region, store, viewMode]);

  if (loading || !data) {
    return <div className="h-96 bg-white border border-[#DDD9CE] rounded-xl animate-pulse" />;
  }

  const topProd = data.byProduct[0];
  const topCat = data.byCategory[0];

  return (
    <div className="space-y-6">
      {/* Headline Contribution Insight Strip */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-[#5E5C56]">{data.scopeLabel}</div>
          <p className="text-base font-semibold text-[#1C1C1A]">
            {topProd
              ? `${topProd.name} contributed ${formatPct(topProd.revenueSharePct, 2)} of total sales (${formatCurrency(topProd.revenue, currencySymbol)})${
                  topCat
                    ? `, while ${topCat.name} led all categories at ${formatPct(topCat.revenueSharePct, 1)}.`
                    : '.'
                }`
              : 'No contribution data in selected scope.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F6F5F0] border border-[#DDD9CE] rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('revenue')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'revenue' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
            }`}
          >
            Sales Value Share
          </button>
          <button
            type="button"
            onClick={() => setViewMode('quantity')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'quantity' ? 'bg-[#1C1C1A] text-white' : 'text-[#5E5C56]'
            }`}
          >
            Quantity Share
          </button>
        </div>
      </div>

      {/* Category & Sub-Category Share Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Category Share ({viewMode === 'revenue' ? '% of Sales' : '% of Quantity'})
            </h3>
            <ExportXlsxButton
              list="contribution-categories"
              region={region}
              store={store}
              label="Download List"
              extraParams={{ viewMode }}
            />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.byCategory}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={120}
                  tick={{ fontSize: 11, fill: '#1C1C1A' }}
                  stroke="#DDD9CE"
                />
                <Tooltip
                  formatter={(val: unknown) => [formatPct(Number(val), 2), 'Share']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey={viewMode === 'revenue' ? 'revenueSharePct' : 'quantitySharePct'}
                  radius={[0, 4, 4, 0]}
                  barSize={24}
                >
                  {data.byCategory.map((entry, index) => (
                    <Cell key={entry.name} fill={BAR_COLORS[index % BAR_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 pt-3 border-t border-[#EFECE5] space-y-2">
            {data.byCategory.map((cat) => (
              <div key={cat.name} className="flex items-center justify-between text-xs">
                <span className="text-[#1C1C1A] font-medium">
                  {cat.name}{' '}
                  <span className="text-[#5E5C56] font-normal">({cat.productCount} SKUs)</span>
                </span>
                <span className="font-mono tabular-nums text-[#1C1C1A]">
                  {formatCurrency(cat.revenue, currencySymbol)} ·{' '}
                  {formatPct(
                    viewMode === 'revenue' ? cat.revenueSharePct : cat.quantitySharePct,
                    1,
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Top Sub-Categories by Contribution
            </h3>
            <ExportXlsxButton
              list="contribution-subcategories"
              region={region}
              store={store}
              label="Download List"
              extraParams={{ viewMode }}
            />
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.bySubCategory.slice(0, 12)}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fontSize: 11, fill: '#1C1C1A' }}
                  stroke="#DDD9CE"
                />
                <Tooltip
                  formatter={(val: unknown) => [formatPct(Number(val), 2), 'Contribution']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey={viewMode === 'revenue' ? 'revenueSharePct' : 'quantitySharePct'}
                  fill="#0F766E"
                  radius={[0, 4, 4, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Product-Level Contribution Table */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Individual Product Shares of Total Sales &amp; Quantity
            </h3>
            <span className="text-xs font-mono text-[#5E5C56]">
              Total Scope Sales: {formatCurrency(data.totalRevenue, currencySymbol)}
            </span>
          </div>
          <ExportXlsxButton
            list="contribution-products"
            region={region}
            store={store}
            label="Download Full List"
            extraParams={{ viewMode }}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDD9CE] bg-[#FAF9F5] text-xs font-medium text-[#5E5C56]">
                <th className="py-2.5 px-4">Product</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4 text-right">Sales Value</th>
                <th className="py-2.5 px-4 text-right">Sales Share</th>
                <th className="py-2.5 px-4 w-44">Visual Share</th>
                <th className="py-2.5 px-4 text-right">Qty Share</th>
                <th className="py-2.5 px-4 text-right">Cumulative</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {data.byProduct.slice(0, 100).map((p) => (
                <tr
                  key={p.productId}
                  onClick={() => onSelectProduct(p.productId)}
                  className="hover:bg-[#FAF9F5] cursor-pointer"
                >
                  <td className="py-2.5 px-4">
                    <div className="font-medium text-[#1C1C1A]">{p.name}</div>
                    <div className="text-xs text-[#5E5C56]">
                      {p.productId} · {formatQuantity(p.quantity, p.unit)}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[#5E5C56]">
                    {p.category} / {p.subCategory}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">
                    {formatCurrency(p.revenue, currencySymbol)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#1C1C1A]">
                    {formatPct(p.revenueSharePct, 2)}
                  </td>
                  <td className="py-2.5 px-4">
                    <div className="w-full h-2 bg-[#EFECE5] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1C1C1A]"
                        style={{
                          width: `${Math.min(100, (viewMode === 'quantity' ? p.quantitySharePct : p.revenueSharePct) * 4)}%`,
                        }}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                    {formatPct(p.quantitySharePct, 2)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-[#5E5C56]">
                    {formatPct(p.cumulativeRevenuePct, 1)}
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

interface ConcentrationModuleProps {
  region: string;
  store: string;
  currencySymbol: string;
}

export function ProductConcentrationModule({
  region,
  store,
  currencySymbol,
}: ConcentrationModuleProps) {
  const [data, setData] = useState<ConcentrationResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const qs = buildScopeQuery(region, store);
    apiJson<ConcentrationResponse>(`/api/analytics/concentration${qs}`)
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
      {/* KPI Dependency Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">SKUs for 50% of Sales</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.productsFor50Pct)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            out of {formatNumber(data.totalProducts)} active products (
            {formatPct(data.totalProducts > 0 ? (data.productsFor50Pct / data.totalProducts) * 100 : 0, 1)})
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">SKUs for 80% of Sales (Pareto)</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.productsFor80Pct)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            {formatPct(data.totalProducts > 0 ? (data.productsFor80Pct / data.totalProducts) * 100 : 0, 1)} of catalog generates 80% revenue
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">SKUs for 90% of Sales</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.productsFor90Pct)}
          </div>
          <div className="text-xs text-[#5E5C56] mt-0.5">
            Remaining {formatNumber(Math.max(0, data.totalProducts - data.productsFor90Pct))} long-tail SKUs hold 10%
          </div>
        </div>
        <div className="bg-white border border-[#DDD9CE] rounded-xl p-4">
          <div className="text-xs text-[#5E5C56]">Concentration Index (HHI)</div>
          <div className="text-2xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
            {formatNumber(data.hhiIndex, 0)}
          </div>
          <div className="text-xs text-[#0F766E] font-medium mt-0.5">{data.hhiLabel}</div>
        </div>
      </div>

      {/* Top 10 / 20 / 30 / 50 / 100 Dependency Strip */}
      <div className="bg-white border border-[#DDD9CE] rounded-xl p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Top-N Product Sales Dependency
            </h3>
            <p className="text-xs text-[#5E5C56] mt-0.5">
              Cumulative share of total sales concentrated in the highest-grossing product cohorts
            </p>
          </div>
          <ExportXlsxButton
            list="concentration-buckets"
            region={region}
            store={store}
            label="Download List"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {data.topBuckets.map((b) => (
            <div key={b.label} className="p-3.5 rounded-lg bg-[#FAF9F5] border border-[#EFECE5]">
              <div className="text-xs font-medium text-[#5E5C56]">{b.label}</div>
              <div className="text-xl font-mono tabular-nums font-semibold text-[#1C1C1A] mt-1">
                {formatPct(b.revenueSharePct, 1)}
              </div>
              <div className="w-full h-1.5 bg-[#DDD9CE] rounded-full overflow-hidden my-2">
                <div
                  className="h-full bg-[#1C1C1A]"
                  style={{ width: `${Math.min(100, b.revenueSharePct)}%` }}
                />
              </div>
              <div className="text-xs font-mono tabular-nums text-[#5E5C56]">
                {formatCurrency(b.revenue, currencySymbol)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pareto Curve + Category Concentration */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#DDD9CE] rounded-xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-semibold text-[#1C1C1A]">
                Cumulative Pareto Concentration Curve
              </h3>
              <span className="text-xs text-[#5E5C56]">80% threshold marked</span>
            </div>
            <ExportXlsxButton
              list="concentration-pareto"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.paretoCurve} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFECE5" />
                <XAxis
                  dataKey="rank"
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                  label={{ value: 'Top N Ranked Products', position: 'insideBottom', offset: -2, fontSize: 11, fill: '#5E5C56' }}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fontSize: 11, fill: '#5E5C56' }}
                  stroke="#DDD9CE"
                  width={46}
                />
                <ReferenceLine y={80} stroke="#B45309" strokeDasharray="4 4" />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatPct(Number(value), 2),
                    String(name) === 'cumulativeRevenuePct' ? 'Cumulative Sales %' : 'Cumulative Qty %',
                  ]}
                  labelFormatter={(rank) => `Top ${rank} Products`}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#DDD9CE',
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeRevenuePct"
                  stroke="#1C1C1A"
                  fill="#1C1C1A"
                  fillOpacity={0.1}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="cumulativeQuantityPct"
                  stroke="#0F766E"
                  fill="none"
                  strokeWidth={1.75}
                  strokeDasharray="4 3"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#DDD9CE] rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#DDD9CE] bg-[#FAF9F5] flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#1C1C1A]">
              Concentration Within Each Category
            </h3>
            <ExportXlsxButton
              list="concentration-categories"
              region={region}
              store={store}
              label="Download List"
            />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DDD9CE] text-xs font-medium text-[#5E5C56] bg-[#FAF9F5]">
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-3 text-right">SKUs</th>
                  <th className="py-2.5 px-3 text-right">Top 5 %</th>
                  <th className="py-2.5 px-4 text-right">Top 10 %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {data.categoryConcentration.map((cat) => (
                  <tr key={cat.category} className="hover:bg-[#FAF9F5]">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#1C1C1A]">{cat.category}</div>
                      <div className="text-xs font-mono text-[#5E5C56]">
                        {formatCurrencyExact(cat.revenue, currencySymbol)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-xs">
                      {formatNumber(cat.totalProducts)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-medium">
                      {formatPct(cat.top5SharePct, 1)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#1C1C1A]">
                      {formatPct(cat.top10SharePct, 1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
