import React, { useState, useEffect } from 'react';
import { Plus, Receipt } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDate } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

const EXPENSE_CATEGORIES = ['Kiro', 'Koronto', 'Mushahar', 'Gaadiid', 'Dayactir', 'Internet & Taleefan', 'Kale'];

export function ExpensesPage() {
  const { settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [category, setCategory] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Kiro',
    amount: '',
    expense_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadExpenses = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      if (category) params.set('category', category);
      setExpenses(await api.get(`/expenses?${params.toString()}`));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [startDate, endDate, category]);

  const totalAmount = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  const openAdd = () => {
    setEditing(null);
    setForm({
      title: '',
      category: 'Kiro',
      amount: '',
      expense_date: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setFormOpen(true);
  };

  const openEdit = (ex) => {
    setEditing(ex);
    setForm({
      title: ex.title || '',
      category: ex.category || 'Kale',
      amount: String(ex.amount),
      expense_date: ex.expense_date || new Date().toISOString().slice(0, 10),
      notes: ex.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/expenses/${editing.id}`, form);
        showToast('Kharashka waa la cusboonaysiiyay.');
      } else {
        await api.post('/expenses', form);
        showToast('Kharash cusub waa la diiwaangeliyay.');
      }
      setFormOpen(false);
      await loadExpenses();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/expenses/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadExpenses();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="Wadarta Kharashaadka"
          value={formatMoney(totalAmount, currency)}
          subtitle={`${expenses.length} diiwaan kharash`}
          icon={Receipt}
          color="rose"
        />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Qaybta</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
              <option value="">Dhammaan</option>
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Laga bilaabo</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Ilaa</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          <span>Ku Dar Kharash</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : expenses.length === 0 ? (
        <EmptyState title="Kharash lama helin" description="Weli wax kharash ah laguma diiwaangelin." />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Cinwaanka</th>
                  <th className="px-4 py-3.5">Qaybta</th>
                  <th className="px-4 py-3.5 text-right">Qiimaha</th>
                  <th className="px-4 py-3.5">Taariikhda</th>
                  <th className="px-4 py-3.5">Diiwaangeliyay</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{ex.title}</td>
                    <td className="px-4 py-3"><Badge variant="slate">{ex.category}</Badge></td>
                    <td className="px-4 py-3 text-right font-bold text-rose-600">{formatMoney(ex.amount, currency)}</td>
                    <td className="px-4 py-3 text-slate-600">{formatDate(ex.expense_date)}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{ex.user_name || '-'}</td>
                    <td className="px-4 py-3">
                      <CrudActions onView={() => setViewing(ex)} onEdit={() => openEdit(ex)} onDelete={() => setDeleting(ex)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal isOpen={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Wax Ka Beddel Kharashka' : 'Diiwaangeli Kharash Cusub'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Cinwaanka Kharashka *</label>
            <input type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qaybta *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qiimaha ({currency}) *</label>
              <input type="number" step="0.01" min="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Taariikhda</label>
            <input type="date" value={form.expense_date} onChange={(e) => setForm({ ...form, expense_date: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahin</label>
            <textarea rows="2" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Jooji</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Sug...' : 'Kaydi'}</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title="Faahfaahinta Kharashka" size="sm">
        {viewing && (
          <div className="space-y-3 text-sm">
            <div><span className="text-xs text-slate-500">Cinwaanka:</span><p className="font-bold">{viewing.title}</p></div>
            <div><span className="text-xs text-slate-500">Qaybta:</span><p>{viewing.category}</p></div>
            <div><span className="text-xs text-slate-500">Qiimaha:</span><p className="font-bold text-rose-600">{formatMoney(viewing.amount, currency)}</p></div>
            <div><span className="text-xs text-slate-500">Taariikhda:</span><p>{formatDate(viewing.expense_date)}</p></div>
            <div><span className="text-xs text-slate-500">Faahfaahin:</span><p>{viewing.notes || '-'}</p></div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Tirtiridda Kharashka"
        message={`Ma hubtaa inaad tirtirto kharashka "${deleting?.title}"?`}
      />
    </div>
  );
}
