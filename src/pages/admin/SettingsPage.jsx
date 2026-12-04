import React, { useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

export function SettingsPage() {
  const { settings, setSettings, showToast } = useAuth();
  const [form, setForm] = useState({
    shop_name: settings?.shop_name || '',
    shop_phone: settings?.shop_phone || '',
    shop_address: settings?.shop_address || '',
    currency: settings?.currency || '$',
    default_min_stock: settings?.default_min_stock || '5',
    receipt_footer: settings?.receipt_footer || '',
  });
  const [saving, setSaving] = useState(false);

  const [passForm, setPassForm] = useState({ current_password: '', new_password: '' });
  const [changingPass, setChangingPass] = useState(false);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      const updated = await api.put('/settings', form);
      setSettings(updated);
      showToast('Dejinta dukaanka si guul leh ayaa loo kaydiyay.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      setChangingPass(true);
      const res = await api.post('/auth/change-password', passForm);
      showToast(res.message);
      setPassForm({ current_password: '', new_password: '' });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setChangingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleSaveSettings}
        className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3">
          Macluumaadka Dukaanka & Rasiidka
        </h3>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Dukaanka</label>
          <input
            type="text"
            required
            value={form.shop_name}
            onChange={(e) => setForm({ ...form, shop_name: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Taleefanka Dukaanka</label>
            <input
              type="text"
              value={form.shop_phone}
              onChange={(e) => setForm({ ...form, shop_phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Cinwaanka Dukaanka</label>
            <input
              type="text"
              value={form.shop_address}
              onChange={(e) => setForm({ ...form, shop_address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Astaanta Lacagta</label>
            <input
              type="text"
              value={form.currency}
              onChange={(e) => setForm({ ...form, currency: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Xadka Digniinta Kaydka Yar (Default)</label>
            <input
              type="number"
              min="1"
              value={form.default_min_stock}
              onChange={(e) => setForm({ ...form, default_min_stock: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Qoraalka Hoose ee Rasiidka</label>
          <textarea
            rows="3"
            value={form.receipt_footer}
            onChange={(e) => setForm({ ...form, receipt_footer: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Waa la kaydinayaa...' : 'Kaydi Dejinta'}</span>
          </button>
        </div>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4 h-fit"
      >
        <h3 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-3 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-red-600" />
          <span>Beddel Furaha Sirta (Maamule)</span>
        </h3>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Furaha Hadda</label>
          <input
            type="password"
            required
            value={passForm.current_password}
            onChange={(e) => setPassForm({ ...passForm, current_password: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1">Furaha Cusub</label>
          <input
            type="password"
            required
            minLength={4}
            value={passForm.new_password}
            onChange={(e) => setPassForm({ ...passForm, new_password: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={changingPass}
          className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          {changingPass ? 'Sug...' : 'Beddel Furaha Sirta'}
        </button>
      </form>
    </div>
  );
}
