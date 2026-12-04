import React, { useState, useEffect } from 'react';
import { Calendar, DollarSign, Wallet, CreditCard, ShoppingBag } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDate } from '../../utils/format.js';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';

export function SellerReportsPage() {
  const { settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(thirtyDaysAgo);
  const [endDate, setEndDate] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReports = async (s = startDate, e = endDate) => {
    try {
      setLoading(true);
      const res = await api.get(`/sales/reports?startDate=${s}&endDate=${e}`);
      setData(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  if (loading && !data) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Period Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Iibka Maanta"
          value={formatMoney(data?.daily?.total_sales, currency)}
          subtitle={`La ururiyay: ${formatMoney(data?.daily?.total_collected, currency)} • ${data?.daily?.count || 0} rasiid`}
          icon={DollarSign}
          color="red"
        />
        <StatCard
          title="Iibka Toddobaadka"
          value={formatMoney(data?.weekly?.total_sales, currency)}
          subtitle={`La ururiyay: ${formatMoney(data?.weekly?.total_collected, currency)} • ${data?.weekly?.count || 0} rasiid`}
          icon={ShoppingBag}
          color="sky"
        />
        <StatCard
          title="Iibka Bisha"
          value={formatMoney(data?.monthly?.total_sales, currency)}
          subtitle={`La ururiyay: ${formatMoney(data?.monthly?.total_collected, currency)} • ${data?.monthly?.count || 0} rasiid`}
          icon={Wallet}
          color="emerald"
        />
      </div>

      {/* Custom Date Range Report */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="h-5 w-5 text-red-600" />
              <span>Warbixinta Taariikh Gaar ah</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dooro taariikhda bilowga iyo dhammaadka si aad u aragto wadarta iibkaaga iyo lacagta la ururiyay.
            </p>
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
              onClick={() => loadReports(startDate, endDate)}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Shaandhee
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            title="Wadarta Iibka (Muddada)"
            value={formatMoney(data?.custom?.total_sales, currency)}
            subtitle={`${data?.custom?.count || 0} rasiid`}
            icon={DollarSign}
            color="red"
          />
          <StatCard
            title="Lacagta La Ururiyay"
            value={formatMoney(data?.custom?.total_collected, currency)}
            subtitle="Kaashka soo xarooday"
            icon={Wallet}
            color="emerald"
          />
          <StatCard
            title="Iibka Deynta Ah"
            value={formatMoney(data?.custom?.total_credit, currency)}
            subtitle="Lacagta deyn ahaan u maqan"
            icon={CreditCard}
            color="amber"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Taariikhda</th>
                <th className="px-4 py-3">Tirada Rasiiddada</th>
                <th className="px-4 py-3 text-right">Wadarta Iibka</th>
                <th className="px-4 py-3 text-right">Lacagta La Ururiyay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.custom?.breakdown || []).length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-4 py-8 text-center text-xs text-slate-500">
                    Wax iib ah ma jiraan muddadan la doortay.
                  </td>
                </tr>
              ) : (
                data.custom.breakdown.map((row) => (
                  <tr key={row.day} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{formatDate(row.day)}</td>
                    <td className="px-4 py-3 text-slate-600">{row.count}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatMoney(row.total_sales, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatMoney(row.total_collected, currency)}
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
