import React, { useState, useEffect } from 'react';
import { Plus, KeyRound, Power } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { Badge } from '../../components/ui/Badge.jsx';

export function EmployeesPage() {
  const { user, settings, showToast } = useAuth();
  const currency = settings?.currency || '$';

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    full_name: '',
    username: '',
    password: '',
    phone: '',
    role: 'seller',
    can_discount: true,
    max_discount_percent: '15',
    can_credit_sale: true,
  });
  const [saving, setSaving] = useState(false);

  const [passTarget, setPassTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadEmployees = async () => {
    try {
      setLoading(true);
      setEmployees(await api.get('/employees'));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({
      full_name: '',
      username: '',
      password: '',
      phone: '',
      role: 'seller',
      can_discount: true,
      max_discount_percent: '15',
      can_credit_sale: true,
    });
    setFormOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      full_name: emp.full_name || '',
      username: emp.username || '',
      password: '',
      phone: emp.phone || '',
      role: emp.role || 'seller',
      can_discount: Boolean(emp.can_discount),
      max_discount_percent: String(emp.max_discount_percent ?? 15),
      can_credit_sale: Boolean(emp.can_credit_sale),
    });
    setFormOpen(true);
  };

  const openView = async (id) => {
    try {
      setViewing(await api.get(`/employees/${id}`));
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/employees/${editing.id}`, form);
        showToast('Xogta shaqaalaha waa la cusboonaysiiyay.');
      } else {
        await api.post('/employees', form);
        showToast('Shaqaale cusub waa la diiwaangeliyay.');
      }
      setFormOpen(false);
      await loadEmployees();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/employees/${passTarget.id}/password`, { new_password: newPassword });
      showToast('Furaha sirta ee shaqaalaha waa la beddelay.');
      setPassTarget(null);
      setNewPassword('');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleStatus = async (emp) => {
    try {
      const res = await api.patch(`/employees/${emp.id}/status`, {});
      showToast(res.message);
      await loadEmployees();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async () => {
    try {
      setDeleteLoading(true);
      const res = await api.del(`/employees/${deleting.id}`);
      showToast(res.message);
      setDeleting(null);
      await loadEmployees();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          Diiwaangeli iibiyeyaasha, maamul furayaasha sirta, ogolaanshaha, iyo dhaqdhaqaaqa shaqaalaha.
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Diiwaangeli Shaqaale</span>
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Magaca Buuxa</th>
                <th className="px-4 py-3.5">Username</th>
                <th className="px-4 py-3.5">Doorka</th>
                <th className="px-4 py-3.5">Ogolaanshaha</th>
                <th className="px-4 py-3.5 text-right">Iibka Guud</th>
                <th className="px-4 py-3.5">Xaaladda</th>
                <th className="px-4 py-3.5 text-right">Ficil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => (
                <tr key={emp.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{emp.full_name}</p>
                    <p className="text-xs text-slate-500">{emp.phone || '-'}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700">{emp.username}</td>
                  <td className="px-4 py-3">
                    <Badge variant={emp.role === 'admin' ? 'red' : 'blue'}>
                      {emp.role === 'admin' ? 'Maamule' : 'Iibiye'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {emp.role === 'admin' ? (
                      <span>Ogolaansho Buuxa</span>
                    ) : (
                      <div className="space-y-0.5">
                        <p>Qiimo-dhimis: {emp.can_discount ? `Haa (${emp.max_discount_percent}%)` : 'Maya'}</p>
                        <p>Iib Deyn ah: {emp.can_credit_sale ? 'Haa' : 'Maya'}</p>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <p className="font-bold text-slate-900">{formatMoney(emp.total_sales_amount, currency)}</p>
                    <p className="text-[11px] text-slate-500">{emp.sales_count} rasiid</p>
                  </td>
                  <td className="px-4 py-3">
                    {emp.is_active ? <Badge variant="green">Firfircoon</Badge> : <Badge variant="red">Xiran</Badge>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setPassTarget(emp);
                          setNewPassword('');
                        }}
                        className="rounded-lg p-1.5 text-slate-600 hover:bg-amber-50 hover:text-amber-600"
                        title="Beddel Furaha Sirta"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      {emp.id !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(emp)}
                          className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 hover:text-red-600"
                          title={emp.is_active ? 'Xir Akoonka' : 'Fur Akoonka'}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      )}
                      <CrudActions
                        onView={() => openView(emp.id)}
                        onEdit={() => openEdit(emp)}
                        onDelete={emp.id !== user?.id ? () => setDeleting(emp) : null}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Employee Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Shaqaalaha' : 'Diiwaangeli Shaqaale Cusub'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Buuxa *</label>
              <input type="text" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Username *</label>
              <input type="text" required value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Taleefanka</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Doorka (Role)</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white">
                <option value="seller">Iibiye / Shaqaale</option>
                <option value="admin">Maamule (Admin)</option>
              </select>
            </div>
          </div>

          {!editing && (
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Furaha Sirta (Password) *</label>
              <input type="password" required minLength={4} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          )}

          {form.role === 'seller' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <p className="text-xs font-bold uppercase text-slate-600">Ogolaanshaha Iibiyaha</p>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input type="checkbox" checked={form.can_discount} onChange={(e) => setForm({ ...form, can_discount: e.target.checked })} />
                <span>U ogolow inuu sameeyo qiimo-dhimis</span>
              </label>
              {form.can_discount && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Boqolleyga Ugu Badan ee Qiimo-dhimista (%)</label>
                  <input type="number" min="0" max="100" value={form.max_discount_percent} onChange={(e) => setForm({ ...form, max_discount_percent: e.target.value })} className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white" />
                </div>
              )}
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                <input type="checkbox" checked={form.can_credit_sale} onChange={(e) => setForm({ ...form, can_credit_sale: e.target.checked })} />
                <span>U ogolow inuu alaab ku iibiyo deyn</span>
              </label>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Jooji</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">{saving ? 'Sug...' : 'Kaydi'}</button>
          </div>
        </form>
      </Modal>

      {/* Change Password Modal */}
      <Modal isOpen={Boolean(passTarget)} onClose={() => setPassTarget(null)} title={`Beddel Furaha Sirta: ${passTarget?.full_name}`} size="sm">
        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Furaha Sirta Cusub *</label>
            <input type="password" required minLength={4} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPassTarget(null)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">Jooji</button>
            <button type="submit" className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white">Beddel Furaha</button>
          </div>
        </form>
      </Modal>

      {/* View Employee Sales & Activity Modal */}
      <Modal isOpen={Boolean(viewing)} onClose={() => setViewing(null)} title={`Xogta & Dhaqdhaqaaqa: ${viewing?.full_name}`} size="lg">
        {viewing && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm">
              <div>
                <span className="text-xs text-slate-500">Wadarta Iibka:</span>
                <p className="font-bold text-red-700">{formatMoney(viewing.total_sales_amount, currency)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Lacagta La Ururiyay:</span>
                <p className="font-bold text-emerald-700">{formatMoney(viewing.total_collected_amount, currency)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Tirada Rasiiddada:</span>
                <p className="font-bold text-slate-900">{viewing.sales_count}</p>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Iibkii Shaqaalahan</h4>
              {(viewing.sales || []).length === 0 ? (
                <p className="text-xs text-slate-500">Weli wax iib ah ma samayn.</p>
              ) : (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {viewing.sales.map((s) => (
                    <div key={s.id} className="flex justify-between px-3 py-2">
                      <div>
                        <p className="font-bold text-slate-800">{s.invoice_number} — {s.customer_name}</p>
                        <p className="text-slate-500">{formatDateTime(s.created_at)}</p>
                      </div>
                      <span className="font-bold text-slate-900">{formatMoney(s.total_amount, currency)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="text-sm font-bold text-slate-800 mb-2">Taariikhda Dhaqdhaqaaqa (Activity History)</h4>
              {(viewing.activities || []).length === 0 ? (
                <p className="text-xs text-slate-500">Wax dhaqdhaqaaq ah lama diiwaangelin.</p>
              ) : (
                <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {viewing.activities.map((a) => (
                    <div key={a.id} className="px-3 py-2">
                      <div className="flex justify-between">
                        <span className="font-bold text-red-700">{a.action}</span>
                        <span className="text-slate-400">{formatDateTime(a.created_at)}</span>
                      </div>
                      <p className="text-slate-600 mt-0.5">{a.details}</p>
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
        title="Tirtiridda Shaqaalaha"
        message={`Ma hubtaa inaad tirtirto shaqaalaha "${deleting?.full_name}"?`}
      />
    </div>
  );
}
