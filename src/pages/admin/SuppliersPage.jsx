import React, { useState, useEffect } from 'react';
import { Plus, Search } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime, debtStatusLabel } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

export function SuppliersPage() {
  const { settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadSuppliers = async () => {
    try {
      setLoading(true);
      const q = search ? `?search=${encodeURIComponent(search)}` : '';
      setSuppliers(await api.get(`/suppliers${q}`));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const openView = async (id) => {
    try {
      const details = await api.get(`/suppliers/${id}`);
      setViewing(details);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', phone: '', address: '', notes: '' });
    setFormOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({ name: s.name || '', phone: s.phone || '', address: s.address || '', notes: s.notes || '' });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/suppliers/${editing.id}`, form);
        showToast('Alaab-qeybiyaha waa la cusboonaysiiyay.');
      } else {
        await api.post('/suppliers', form);
        showToast('Alaab-qeybiye cusub waa la diiwaangeliyay.');
      }
      setFormOpen(false);
      await loadSuppliers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/suppliers/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadSuppliers();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadSuppliers()}
            placeholder="Raadi magaca, taleefanka ama cinwaanka..."
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
        >
          <Plus className="h-4 w-4" />
          <span>Ku Dar Alaab-qeybiye</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : suppliers.length === 0 ? (
        <EmptyState title="Alaab-qeybiyeyaal lama helin" description="Weli wax alaab-qeybiye ah lama diiwaangelin." />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Magaca</th>
                  <th className="px-4 py-3.5">Taleefanka</th>
                  <th className="px-4 py-3.5">Cinwaanka</th>
                  <th className="px-4 py-3.5 text-center">Alaabta uu Keeno</th>
                  <th className="px-4 py-3.5 text-right">Deynta Taagan</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{s.name}</td>
                    <td className="px-4 py-3 text-slate-700">{s.phone || '-'}</td>
                    <td className="px-4 py-3 text-slate-600">{s.address || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="red">{s.products_count} nooc</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-rose-600">
                      {formatMoney(s.outstanding_debt, currency)}
                    </td>
                    <td className="px-4 py-3">
                      <CrudActions
                        onView={() => openView(s.id)}
                        onEdit={() => openEdit(s)}
                        onDelete={() => setDeleting(s)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Alaab-qeybiyaha' : 'Diiwaangeli Alaab-qeybiye'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Alaab-qeybiyaha *</label>
            <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Lambarka Taleefanka</label>
            <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Cinwaanka</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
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

      {/* View Modal */}
      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title={`Xogta Alaab-qeybiyaha: ${viewing?.name}`} size="lg">
        {viewing && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm">
              <div>
                <span className="text-xs text-slate-500">Taleefanka:</span>
                <p className="font-bold text-slate-900">{viewing.phone || '-'}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Cinwaanka:</span>
                <p className="font-bold text-slate-900">{viewing.address || '-'}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Deynta Taagan:</span>
                <p className="font-extrabold text-rose-600">{formatMoney(viewing.outstanding_debt, currency)}</p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Alaabta uu Keeno ({viewing.products?.length || 0})</h4>
              {(viewing.products || []).length === 0 ? (
                <p className="text-xs text-slate-500">Weli alaab looma xirin.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {viewing.products.map((p) => (
                    <div key={p.id} className="flex justify-between px-3 py-2">
                      <span className="font-semibold text-slate-800">{p.name}</span>
                      <span className="text-slate-600">Kayd: {p.quantity} • Iibsi: {formatMoney(p.purchase_price, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Taariikhda Lacag-bixinta ({viewing.payment_history?.length || 0})</h4>
              {(viewing.payment_history || []).length === 0 ? (
                <p className="text-xs text-slate-500">Wax lacag-bixin ah lama diiwaangelin.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {viewing.payment_history.map((ph) => (
                    <div key={ph.id} className="flex justify-between px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-800">{ph.debt_title}</p>
                        <p className="text-slate-500">{formatDateTime(ph.created_at)}</p>
                      </div>
                      <span className="font-bold text-emerald-700">{formatMoney(ph.amount, currency)}</span>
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
        title="Tirtiridda Alaab-qeybiyaha"
        message={`Ma hubtaa inaad tirtirto "${deleting?.name}"?`}
      />
    </div>
  );
}
