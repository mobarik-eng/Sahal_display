import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  TrendingUp,
  Receipt,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDate, formatDateTime, paymentMethodLabel } from '../../utils/format.js';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';

export function AdminDashboardPage({ onNavigate }) {
  const { settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const monthStart = `${today.slice(0, 8)}01`;
  const thirtyDaysAgo = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(thirtyDaysAgo);
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = async (s = startDate, e = endDate) => {
    try {
      setLoading(true);
      const res = await api.get(`/dashboard/summary?startDate=${s}&endDate=${e}`);
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSummary();
  }, []);

  const applyQuickRange = (s, e) => {
    setStartDate(s);
    setEndDate(e);
    loadSummary(s, e);
  };

  if (loading && !data) return <LoadingSpinner />;

  const chartData = data?.custom_report?.chart || [];
  const maxChartSales = Math.max(1, ...chartData.map((d) => Number(d.sales || 0)));

  return (
    <div className="space-y-6">
      {/* 3 Core Financial Cards Only: Dakhliga Guud, Kharashka Baxay, Faa'iidada */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StatCard
          title="Dakhliga Guud (Iibka)"
          value={formatMoney(data?.totals?.total_sales, currency)}
          subtitle={`Maanta: ${formatMoney(data?.periods?.daily?.amount, currency)} • Toddobaadka: ${formatMoney(data?.periods?.weekly?.amount, currency)} • Bisha: ${formatMoney(data?.periods?.monthly?.amount, currency)}`}
          icon={DollarSign}
          color="red"
        />
        <StatCard
          title="Kharashka Baxay"
          value={formatMoney(data?.totals?.total_expenses, currency)}
          subtitle={`Kharashaadka dukaanka • Qiimaha alaabta la iibiyay: ${formatMoney(data?.totals?.total_cost, currency)}`}
          icon={Receipt}
          color="rose"
        />
        <StatCard
          title="Faa'iidada Saafiga ah"
          value={formatMoney(data?.totals?.net_profit, currency)}
          subtitle={`Faa'iidada iibka (kharash la'aan): ${formatMoney(data?.totals?.gross_profit, currency)}`}
          icon={TrendingUp}
          color="emerald"
        />
      </div>

      {/* Custom Date Report Section */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              <span>Warbixinta Maaliyadda (Maalin / Toddobaad / Bil / Taariikh Gaar ah)</span>
            </h3>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => applyQuickRange(today, today)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
              >
                Maanta ({formatMoney(data?.periods?.daily?.amount, currency)})
              </button>
              <button
                type="button"
                onClick={() => applyQuickRange(weekAgo, today)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
              >
                Toddobaadka ({formatMoney(data?.periods?.weekly?.amount, currency)})
              </button>
              <button
                type="button"
                onClick={() => applyQuickRange(monthStart, today)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
              >
                Bisha ({formatMoney(data?.periods?.monthly?.amount, currency)})
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Laga bilaabo</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Ilaa</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={() => loadSummary(startDate, endDate)}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Soo Saar
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-red-50/70 p-4 border border-red-200">
            <p className="text-xs font-semibold text-red-700 uppercase">Dakhliga Muddada</p>
            <p className="mt-1 text-xl font-extrabold text-red-900">
              {formatMoney(data?.custom_report?.total_sales, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-rose-50/70 p-4 border border-rose-200">
            <p className="text-xs font-semibold text-rose-700 uppercase">Kharashka Baxay (Muddada)</p>
            <p className="mt-1 text-xl font-extrabold text-rose-800">
              {formatMoney(data?.custom_report?.total_expenses, currency)}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50/70 p-4 border border-emerald-200">
            <p className="text-xs font-semibold text-emerald-700 uppercase">Faa'iidada Saafiga ah</p>
            <p className="mt-1 text-xl font-extrabold text-emerald-800">
              {formatMoney(data?.custom_report?.net_profit, currency)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Bar Chart */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 p-4">
            <h4 className="text-sm font-bold text-slate-800 mb-4">Shaxda Iibka Maalinlaha ah</h4>
            {chartData.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Xog iib ah lama helin muddadan la doortay.
              </div>
            ) : (
              <div className="flex items-end gap-2 h-48 overflow-x-auto pb-2 pt-4">
                {chartData.map((item) => {
                  const pct = Math.max(8, Math.round((Number(item.sales) / maxChartSales) * 100));
                  return (
                    <div key={item.day} className="flex flex-col items-center flex-1 min-w-[44px] h-full justify-end group">
                      <div className="text-[10px] font-bold text-slate-700 mb-1 opacity-80 group-hover:opacity-100">
                        {formatMoney(item.sales, currency)}
                      </div>
                      <div
                        style={{ height: `${pct}%` }}
                        className="w-full max-w-[34px] rounded-t-lg bg-gradient-to-t from-red-600 to-sky-400 transition-all group-hover:from-red-700"
                        title={`${formatDate(item.day)}: ${formatMoney(item.sales, currency)}`}
                      />
                      <span className="mt-1.5 text-[10px] text-slate-500 whitespace-nowrap">
                        {item.day.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Top Products */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 p-4">
            <h4 className="text-sm font-bold text-slate-800 mb-3">Alaabta Ugu Iibka Badan</h4>
            {(data?.custom_report?.top_products || []).length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                Weli wax alaab ah laguma iibin muddadan.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.custom_report.top_products.map((p) => (
                  <div key={p.product_id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 truncate">{p.product_name}</p>
                      <p className="text-[11px] text-slate-500">{p.total_qty} xabbo la iibiyay</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-extrabold text-red-700">{formatMoney(p.total_revenue, currency)}</p>
                      <p className="text-[10px] font-semibold text-emerald-700">+{formatMoney(p.total_profit, currency)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Panels: Low Stock Alerts & Recent Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <span>Digniinta Kaydka Yar & Dhammaaday</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
            >
              <span>Maamul Kaydka</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {(data?.low_stock_products || []).length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">Dhammaan alaabta kaydkeedu waa ku filan yahay.</p>
          ) : (
            <div className="space-y-2.5">
              {data.low_stock_products.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{p.name}</p>
                    <p className="text-[11px] text-slate-500">{p.brand_name || '-'} • {p.category_name || '-'}</p>
                  </div>
                  {p.quantity === 0 ? (
                    <Badge variant="red">Dhammaatay (0)</Badge>
                  ) : (
                    <Badge variant="amber">Haray: {p.quantity}</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900">Iibkii Ugu Dambeeyay</h3>
            <button
              type="button"
              onClick={() => onNavigate('sales-history')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
            >
              <span>Eeg Dhammaan</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5">Rasiidka</th>
                  <th className="px-3 py-2.5">Macmiilka</th>
                  <th className="px-3 py-2.5">Iibiyaha</th>
                  <th className="px-3 py-2.5">Habka</th>
                  <th className="px-3 py-2.5 text-right">Wadarta</th>
                  <th className="px-3 py-2.5">Taariikhda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.recent_sales || []).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-bold text-red-700">{s.invoice_number}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-800">{s.customer_name}</td>
                    <td className="px-3 py-2.5 text-slate-600">{s.seller_name}</td>
                    <td className="px-3 py-2.5">
                      <Badge variant={s.payment_method === 'cash' ? 'green' : 'amber'}>
                        {paymentMethodLabel(s.payment_method)}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                      {formatMoney(s.total_amount, currency)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">{formatDateTime(s.created_at)}</td>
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
