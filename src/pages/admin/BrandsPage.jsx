import React, { useState, useEffect } from 'react';
import { Plus, Award } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDateTime } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ImageInput } from '../../components/ui/ImageInput.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

export function BrandsPage() {
  const { showToast } = useAuth();
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', logo_url: '', description: '' });
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadBrands = async () => {
    try {
      setLoading(true);
      setBrands(await api.get('/brands'));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBrands();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', logo_url: '', description: '' });
    setFormOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({ name: b.name || '', logo_url: b.logo_url || '', description: b.description || '' });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/brands/${editing.id}`, form);
        showToast('Shirkadda waa la cusboonaysiiyay.');
      } else {
        await api.post('/brands', form);
        showToast('Shirkad cusub waa la diiwaangeliyay.');
      }
      setFormOpen(false);
      await loadBrands();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/brands/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadBrands();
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
          Maamul shirkadaha alaabta soo saara sida Samsung, Apple, Tecno, Infinix, Xiaomi iwm.
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Ku Dar Shirkad</span>
        </button>
      </div>

      {loading ? (
        <LoadingSpinner />
      ) : brands.length === 0 ? (
        <EmptyState title="Shirkado lama helin" description="Weli wax shirkad ah laguma darin." />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {brands.map((b) => (
            <div key={b.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                  {b.logo_url ? (
                    <img src={b.logo_url} alt={b.name} className="h-full w-full object-cover" />
                  ) : (
                    <Award className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="text-base font-bold text-slate-900 truncate">{b.name}</h4>
                  <p className="mt-0.5 text-xs text-slate-500 line-clamp-2">{b.description || 'Faahfaahin ma jirto'}</p>
                </div>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <Badge variant="red">{b.product_count} alaab</Badge>
                <CrudActions
                  onView={() => setViewing(b)}
                  onEdit={() => openEdit(b)}
                  onDelete={() => setDeleting(b)}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Shirkadda' : 'Ku Dar Shirkad Cusub'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Shirkadda *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Tusaale: Samsung, Apple, Tecno..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <ImageInput
            value={form.logo_url}
            onChange={(url) => setForm({ ...form, logo_url: url })}
            label="Astaanta Shirkadda (Logo)"
          />
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahin</label>
            <textarea
              rows="2"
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

      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title="Faahfaahinta Shirkadda" size="sm">
        {viewing && (
          <div className="space-y-4 text-center">
            <img src={viewing.logo_url} alt={viewing.name} className="mx-auto h-20 w-20 rounded-2xl border border-slate-200 object-cover" />
            <div>
              <h4 className="text-lg font-bold text-slate-900">{viewing.name}</h4>
              <p className="text-xs text-slate-500 mt-1">{viewing.description || '-'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 text-xs text-slate-600 space-y-1">
              <p>Alaabta ku jirta: <strong className="text-slate-900">{viewing.product_count}</strong></p>
              <p>La abuuray: <strong className="text-slate-900">{formatDateTime(viewing.created_at)}</strong></p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Tirtiridda Shirkadda"
        message={`Ma hubtaa inaad tirtirto shirkadda "${deleting?.name}"?`}
      />
    </div>
  );
}
