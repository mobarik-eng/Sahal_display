import React, { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDateTime } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

export function CategoriesPage() {
  const { showToast } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = async () => {
    try {
      setLoading(true);
      setCategories(await api.get('/categories'));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', description: '' });
    setFormOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({ name: c.name || '', description: c.description || '' });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/categories/${editing.id}`, form);
        showToast('Qaybta waa la cusboonaysiiyay.');
      } else {
        await api.post('/categories', form);
        showToast('Qayb cusub waa la abuuray.');
      }
      setFormOpen(false);
      await loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/categories/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadCategories();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          Qaybaha alaabta elektaroonigga sida Shaashadaha, Beteriyada, Telefoonada, Jaajarrada iwm.
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Ku Dar Qayb Cusub</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : categories.length === 0 ? (
        <EmptyState title="Qaybo lama helin" description="Weli wax qayb ah laguma darin." />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Magaca Qaybta</th>
                  <th className="px-4 py-3.5">Faahfaahin</th>
                  <th className="px-4 py-3.5 text-center">Tirada Alaabta</th>
                  <th className="px-4 py-3.5">Taariikhda</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{c.name}</td>
                    <td className="px-4 py-3 text-slate-600">{c.description || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge variant="red">{c.product_count} alaab</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(c.created_at)}</td>
                    <td className="px-4 py-3">
                      <CrudActions
                        onView={() => setViewing(c)}
                        onEdit={() => openEdit(c)}
                        onDelete={() => setDeleting(c)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Qaybta' : 'Ku Dar Qayb Cusub'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Qaybta *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahin</label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
              Jooji
            </button>
            <button type="submit" disabled={saving} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">
              {saving ? 'Sug...' : 'Kaydi'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title="Faahfaahinta Qaybta" size="sm">
        {viewing && (
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-slate-500">Magaca Qaybta:</span>
              <p className="font-bold text-slate-900">{viewing.name}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Faahfaahin:</span>
              <p className="text-slate-700">{viewing.description || '-'}</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">Tirada Alaabta:</span>
              <p className="font-bold text-red-700">{viewing.product_count} alaab</p>
            </div>
            <div>
              <span className="text-xs text-slate-500">La Abuuray:</span>
              <p className="text-slate-700">{formatDateTime(viewing.created_at)}</p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Tirtiridda Qaybta"
        message={`Ma hubtaa inaad tirtirto qaybta "${deleting?.name}"?`}
      />
    </div>
  );
}
