import React, { useState, useEffect } from 'react';
import { Plus, Search, DollarSign, CreditCard, Wallet } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime, debtStatusLabel } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

export function DebtsPage() {
  const { settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const [debtType, setDebtType] = useState('customer');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const [summary, setSummary] = useState(null);
  const [debts, setDebts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    debt_type: 'customer',
    customer_id: '',
    supplier_id: '',
    title: '',
    total_amount: '',
    paid_amount: '0',
    due_date: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const [payTarget, setPayTarget] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', payment_method: 'cash', notes: '' });
  const [paying, setPaying] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.set('debt_type', debtType);
      if (statusFilter) params.set('status', statusFilter);
      if (search) params.set('search', search);

      const [sumRes, listRes, custRes, supRes] = await Promise.all([
        api.get('/debts/summary'),
        api.get(`/debts?${params.toString()}`),
        api.get('/customers'),
        api.get('/suppliers'),
      ]);
      setSummary(sumRes);
      setDebts(listRes);
      setCustomers(custRes);
      setSuppliers(supRes);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [debtType, statusFilter]);

  const activeSummary = debtType === 'customer' ? summary?.customer : summary?.supplier;

  const openAdd = () => {
    setEditing(null);
    setForm({
      debt_type: debtType,
      customer_id: '',
      supplier_id: '',
      title: '',
      total_amount: '',
      paid_amount: '0',
      due_date: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (d) => {
    setEditing(d);
    setForm({
      debt_type: d.debt_type,
      customer_id: d.customer_id ? String(d.customer_id) : '',
      supplier_id: d.supplier_id ? String(d.supplier_id) : '',
      title: d.title || '',
      total_amount: String(d.total_amount),
      paid_amount: String(d.paid_amount),
      due_date: d.due_date || '',
      notes: d.notes || '',
    });
    setFormOpen(true);
  };

  const openView = async (id) => {
    try {
      setViewing(await api.get(`/debts/${id}`));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/debts/${editing.id}`, form);
        showToast('Deynta waa la cusboonaysiiyay.');
      } else {
        await api.post('/debts', form);
        showToast('Deyn cusub waa la diiwaangeliyay.');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      setPaying(true);
      await api.post(`/debts/${payTarget.id}/payments`, payForm);
      showToast('Lacag bixinta deynta si guul leh ayaa loo diiwaangeliyay.');
      setPayTarget(null);
      setPayForm({ amount: '', payment_method: 'cash', notes: '' });
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setPaying(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/debts/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Category Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setDebtType('customer')}
          className={`rounded-2xl border p-4 text-left transition ${
            debtType === 'customer'
              ? 'border-red-600 bg-red-50/70 shadow-xs'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-sm font-bold text-slate-900">1. Deymaha Macaamiisha (Lacagta Nalagu Leeyahay)</p>
          <p className="text-xs text-slate-500 mt-1">
            Hadhaaga Taagan: <strong className="text-rose-600">{formatMoney(summary?.customer?.remaining_amount, currency)}</strong>
          </p>
        </button>
        <button
          type="button"
          onClick={() => setDebtType('supplier')}
          className={`rounded-2xl border p-4 text-left transition ${
            debtType === 'supplier'
              ? 'border-red-600 bg-red-50/70 shadow-xs'
              : 'border-slate-200 bg-white hover:bg-slate-50'
          }`}
        >
          <p className="text-sm font-bold text-slate-900">2. Deymaha Alaab-qeybiyeyaasha (Lacagta Aan Leenahay)</p>
          <p className="text-xs text-slate-500 mt-1">
            Hadhaaga Taagan: <strong className="text-amber-700">{formatMoney(summary?.supplier?.remaining_amount, currency)}</strong>
          </p>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Wadarta Guud ee Deynta" value={formatMoney(activeSummary?.total_amount, currency)} subtitle={`${activeSummary?.count || 0} diiwaan`} icon={CreditCard} color="red" />
        <StatCard title="Lacagta La Bixiyay" value={formatMoney(activeSummary?.paid_amount, currency)} icon={Wallet} color="emerald" />
        <StatCard title="Hadhaaga Taagan" value={formatMoney(activeSummary?.remaining_amount, currency)} icon={DollarSign} color="rose" />
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadAll()}
              placeholder="Raadi magac ama faahfaahin..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Dhammaan Xaaladaha</option>
            <option value="unpaid">Aan La Bixin</option>
            <option value="partial">Qayb La Bixiyay</option>
            <option value="paid">La Bixiyay</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          <span>Diiwaangeli Deyn</span>
        </button>
      </div>

      {/* Table */}
      {loading ? (
        <LoadingSpinner />
      ) : debts.length === 0 ? (
        <EmptyState title="Deyn lama helin" description="Ma jirto deyn ku jirta qaybtan hadda." />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">{debtType === 'customer' ? 'Macmiilka' : 'Alaab-qeybiyaha'}</th>
                  <th className="px-4 py-3.5">Faahfaahinta</th>
                  <th className="px-4 py-3.5 text-right">Wadarta</th>
                  <th className="px-4 py-3.5 text-right">La Bixiyay</th>
                  <th className="px-4 py-3.5 text-right">Hadhaaga</th>
                  <th className="px-4 py-3.5">Xaaladda</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {debts.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {debtType === 'customer' ? d.customer_name : d.supplier_name}
                      <p className="text-[11px] font-normal text-slate-500">
                        {debtType === 'customer' ? d.customer_phone : d.supplier_phone}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{d.title}</p>
                      <p className="text-[11px] text-slate-500">{formatDateTime(d.created_at)}</p>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {formatMoney(d.total_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {formatMoney(d.paid_amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-600">
                      {formatMoney(d.remaining_amount, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={d.status === 'paid' ? 'green' : d.status === 'partial' ? 'amber' : 'red'}>
                        {debtStatusLabel(d.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {d.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayTarget(d);
                              setPayForm({ amount: String(d.remaining_amount), payment_method: 'cash', notes: '' });
                            }}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            Lacag Bixi
                          </button>
                        )}
                        <CrudActions
                          onView={() => openView(d.id)}
                          onEdit={() => openEdit(d)}
                          onDelete={() => setDeleting(d)}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Debt Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Deynta' : 'Diiwaangeli Deyn Cusub'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                {form.debt_type === 'customer' ? 'Dooro Macmiilka *' : 'Dooro Alaab-qeybiyaha *'}
              </label>
              {form.debt_type === 'customer' ? (
                <select required value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="">Dooro macmiil...</option>
                  {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              ) : (
                <select required value={form.supplier_id} onChange={(e) => setForm({ ...form, supplier_id: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                  <option value="">Dooro alaab-qeybiye...</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahinta Deynta *</label>
            <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Wadarta Deynta ({currency}) *</label>
              <input type="number" step="0.01" min="0.01" required value={form.total_amount} onChange={(e) => setForm({ ...form, total_amount: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {!editing && (
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Lacag Hore Loo Bixiyay</label>
                <input type="number" step="0.01" min="0" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Taariikhda Ballanta (Ikhtiyaari)</label>
            <input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Qoraal Dheeraad ah</label>
            <textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Jooji</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Sug...' : 'Kaydi'}</button>
          </div>
        </form>
      </Modal>

      {/* Partial/Full Payment Modal */}
      <Modal isOpen={Boolean(payTarget)} onClose={() => setPayTarget(null)} title="Diiwaangeli Lacag-bixin Deyn" size="sm">
        {payTarget && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 text-xs space-y-1">
              <p className="font-bold text-slate-900">{payTarget.title}</p>
              <p>Hadhaaga Taagan: <strong className="text-rose-600">{formatMoney(payTarget.remaining_amount, currency)}</strong></p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Lacagta La Bixinayo ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={payTarget.remaining_amount}
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qoraal</label>
              <input
                type="text"
                value={payForm.notes}
                onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
                placeholder="Tusaale: Qaybta koowaad / EVC Plus..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayTarget(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Jooji</button>
              <button type="submit" disabled={paying} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white">{paying ? 'Sug...' : 'Xaqiiji Lacagta'}</button>
            </div>
          </form>
        )}
      </Modal>

      {/* View Debt & Payment History Modal */}
      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title="Faahfaahinta Deynta & Lacag-bixinta" size="md">
        {viewing && (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm space-y-2">
              <p className="font-bold text-slate-900">{viewing.title}</p>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                <div><span className="text-slate-500">Wadarta:</span> <p className="font-bold">{formatMoney(viewing.total_amount, currency)}</p></div>
                <div><span className="text-slate-500">La Bixiyay:</span> <p className="font-bold text-emerald-700">{formatMoney(viewing.paid_amount, currency)}</p></div>
                <div><span className="text-slate-500">Hadhaaga:</span> <p className="font-bold text-rose-600">{formatMoney(viewing.remaining_amount, currency)}</p></div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Taariikhda Lacag-bixinta ({viewing.payments?.length || 0})</h4>
              {(viewing.payments || []).length === 0 ? (
                <p className="text-xs text-slate-500">Weli wax lacag ah lagama bixin deyntan.</p>
              ) : (
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {viewing.payments.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
                      <div>
                        <p className="font-semibold text-slate-800">{p.notes || 'Lacag-bixin'}</p>
                        <p className="text-slate-500">{formatDateTime(p.created_at)} • {p.user_name || '-'}</p>
                      </div>
                      <span className="font-bold text-emerald-700">{formatMoney(p.amount, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Tirtiridda Deynta"
        message={`Ma hubtaa inaad tirtirto "${deleting?.title}"?`}
      />
    </div>
  );
}
