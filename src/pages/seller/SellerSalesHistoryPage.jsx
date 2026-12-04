import React, { useState, useEffect } from 'react';
import { Search, Printer, Ban, CreditCard, Pencil } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime, paymentMethodLabel } from '../../utils/format.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ReceiptModal } from '../../components/ReceiptModal.jsx';

export function SellerSalesHistoryPage() {
  const { user, settings, showToast } = useAuth();
  const currency = settings?.currency || '$';
  const isAdmin = user?.role === 'admin';

  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');

  const [selectedSale, setSelectedSale] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [payTarget, setPayTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [paying, setPaying] = useState(false);

  const loadSales = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (paymentMethod) params.set('payment_method', paymentMethod);
      const data = await api.get(`/sales?${params.toString()}`);
      setSales(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSales();
  }, [startDate, endDate, paymentMethod]);

  const openReceipt = async (id) => {
    try {
      const fullSale = await api.get(`/sales/${id}`);
      setSelectedSale(fullSale);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCancelSale = async () => {
    if (!cancelTarget) return;
    try {
      setCancelling(true);
      const res = await api.post(`/sales/${cancelTarget.id}/cancel`, {});
      showToast(res.message);
      setCancelTarget(null);
      await loadSales();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const openPayModal = (sale) => {
    setPayTarget(sale);
    setPayAmount(String(sale.credit_amount));
    setPayNotes('');
  };

  const handlePayCredit = async (e) => {
    e.preventDefault();
    if (!payTarget) return;
    try {
      setPaying(true);
      const updatedSale = await api.post(`/sales/${payTarget.id}/pay`, {
        amount: Number(payAmount),
        notes: payNotes,
      });
      showToast(
        Number(updatedSale.credit_amount) <= 0
          ? `Rasiidka ${updatedSale.invoice_number} gebi ahaanba waa la dhammaystiray!`
          : `Lacag bixinta rasiidka ${updatedSale.invoice_number} waa la diiwaangeliyay.`
      );
      setPayTarget(null);
      await loadSales();
      setSelectedSale(updatedSale);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[220px]">
          <label className="block text-xs font-semibold text-slate-600 mb-1">Raadi Rasiid / Macmiil</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadSales()}
              placeholder="Lambarka rasiidka ama magaca macmiilka..."
              className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Habka Lacagta</label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="">Dhammaan</option>
            <option value="cash">Kaash</option>
            <option value="credit">Deyn</option>
            <option value="partial">Qayb Kaash</option>
          </select>
        </div>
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
          onClick={loadSales}
          className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
        >
          Raadi
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSpinner />
      ) : sales.length === 0 ? (
        <EmptyState
          title="Taariikh iib ah lama helin"
          description="Weli wax iib ah lama diiwaangelin shuruudaha aad dooratay."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Rasiidka</th>
                  <th className="px-4 py-3.5">Macmiilka</th>
                  {isAdmin && <th className="px-4 py-3.5">Iibiyaha</th>}
                  <th className="px-4 py-3.5">Habka</th>
                  <th className="px-4 py-3.5 text-right">Wadarta</th>
                  <th className="px-4 py-3.5 text-right">La Bixiyay</th>
                  <th className="px-4 py-3.5 text-right">Deyn</th>
                  <th className="px-4 py-3.5">Xaaladda</th>
                  <th className="px-4 py-3.5">Taariikhda</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sales.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-red-700">{s.invoice_number}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{s.customer_name}</td>
                    {isAdmin && <td className="px-4 py-3 text-slate-600">{s.seller_name}</td>}
                    <td className="px-4 py-3">
                      <Badge variant={s.payment_method === 'cash' ? 'green' : s.payment_method === 'credit' ? 'amber' : 'blue'}>
                        {paymentMethodLabel(s.payment_method)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      {formatMoney(s.total_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-emerald-700 font-semibold">
                      {formatMoney(s.paid_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-rose-600 font-semibold">
                      {formatMoney(s.credit_amount, currency)}
                    </td>
                    <td className="px-4 py-3">
                      {s.status === 'completed' ? (
                        <Badge variant="green">Dhammaystiran</Badge>
                      ) : (
                        <Badge variant="red">La Joojiyay</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(s.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {s.status === 'completed' && Number(s.credit_amount) > 0 && (
                          <button
                            type="button"
                            onClick={() => openPayModal(s)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition"
                            title="Wax ka beddel / Bixi lacagta dhimman"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Bixi / Dhammaystir</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReceipt(s.id)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600"
                          title="Eeg & Daabac Rasiidka"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        {isAdmin && s.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(s)}
                            className="rounded-lg p-1.5 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                            title="Jooji Iibka (Safe Void)"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ReceiptModal
        isOpen={Boolean(selectedSale)}
        onClose={() => setSelectedSale(null)}
        sale={selectedSale}
      />

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelSale}
        loading={cancelling}
        variant="warning"
        title="Joojinta Rasiidka Iibka"
        message={`Ma hubtaa inaad si ammaan ah u joojiso rasiidka ${cancelTarget?.invoice_number}? Alaabta waa lagu celin doonaa kaydka, warbixinnada maaliyaddana waa laga saari doonaa.`}
        confirmLabel="Haa, Jooji Iibka"
      />

      <Modal
        isOpen={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Dhammaystirka Iibka Deynta: ${payTarget?.invoice_number || ''}`}
        size="sm"
      >
        {payTarget && (
          <form onSubmit={handlePayCredit} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Macmiilka:</span>
                <span className="font-bold text-slate-900">{payTarget.customer_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Wadarta Guud:</span>
                <span className="font-semibold text-slate-900">{formatMoney(payTarget.total_amount, currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lacagta Hore Loo Bixiyay:</span>
                <span className="font-semibold text-emerald-700">{formatMoney(payTarget.paid_amount, currency)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm">
                <span className="font-bold text-slate-700">Inta Dhimman (Deynta):</span>
                <span className="font-extrabold text-rose-600">{formatMoney(payTarget.credit_amount, currency)}</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-sm font-semibold text-slate-700">
                  Lacagta La Bixinayo ({currency}) *
                </label>
                <button
                  type="button"
                  onClick={() => setPayAmount(String(payTarget.credit_amount))}
                  className="text-xs font-semibold text-red-600 hover:text-red-700"
                >
                  Buuxi Dhammaan ({formatMoney(payTarget.credit_amount, currency)})
                </button>
              </div>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={payTarget.credit_amount}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Hadhaaga haddii la bixiyo: {formatMoney(Math.max(0, Number(payTarget.credit_amount) - Number(payAmount || 0)), currency)}
              </p>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahin (Ikhtiyaari)</label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="Tusaale: Dhammaystirka deynta kaash ahaan..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Jooji
              </button>
              <button
                type="submit"
                disabled={paying}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4" />
                <span>{paying ? 'Waa la kaydinayaa...' : 'Xaqiiji & Dhammaystir'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
