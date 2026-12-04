import React, { useState, useEffect } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, AlertTriangle, Boxes, History } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';

export function StockPage() {
  const { settings, showToast, refreshNotifications } = useAuth();
  const currency = settings?.currency || '$';

  const [tab, setTab] = useState('current');
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [alerts, setAlerts] = useState({ low_stock: [], out_of_stock: [] });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [stockInOpen, setStockInOpen] = useState(false);
  const [stockOutOpen, setStockOutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [inForm, setInForm] = useState({
    product_id: '',
    quantity: '',
    unit_cost: '',
    supplier_id: '',
    reason: 'Alaab cusub oo soo gashay',
    create_debt: false,
    paid_amount: '0',
  });

  const [outForm, setOutForm] = useState({
    product_id: '',
    quantity: '',
    reason: 'Alaab waxyeeloobay ama baxday',
  });

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, alertRes, histRes, supRes] = await Promise.all([
        api.get('/products'),
        api.get('/stock/alerts'),
        api.get('/stock/history'),
        api.get('/suppliers'),
      ]);
      setProducts(prodRes);
      setAlerts(alertRes);
      setHistory(histRes);
      setSuppliers(supRes);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStockIn = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/stock/in', inForm);
      showToast('Kaydka alaabta waa la kordhiyay (Alaab Soo Gashay).');
      setStockInOpen(false);
      setInForm({
        product_id: '',
        quantity: '',
        unit_cost: '',
        supplier_id: '',
        reason: 'Alaab cusub oo soo gashay',
        create_debt: false,
        paid_amount: '0',
      });
      await Promise.all([loadData(), refreshNotifications()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStockOut = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/stock/out', outForm);
      showToast('Kaydka alaabta waa laga jaray (Alaab Baxday).');
      setStockOutOpen(false);
      setOutForm({ product_id: '', quantity: '', reason: 'Alaab waxyeeloobay ama baxday' });
      await Promise.all([loadData(), refreshNotifications()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const totalUnits = products.reduce((s, p) => s + Number(p.quantity || 0), 0);
  const stockValue = products.reduce((s, p) => s + Number(p.quantity || 0) * Number(p.purchase_price || 0), 0);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Wadarta Alaabta Kaydka" value={`${totalUnits} xabbo`} subtitle={`${products.length} nooc`} icon={Boxes} color="red" />
        <StatCard title="Qiimaha Kaydka" value={formatMoney(stockValue, currency)} subtitle="Qiimaha iibsiga guud" icon={Boxes} color="sky" />
        <StatCard title="Alaabta Kaydka Yar" value={alerts.low_stock.length} subtitle="Waxay gaareen xadka digniinta" icon={AlertTriangle} color="amber" />
        <StatCard title="Alaabta Dhammaatay" value={alerts.out_of_stock.length} subtitle="0 xabbo ayay marayaan" icon={AlertTriangle} color="rose" />
      </div>

      {/* Actions & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('current')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'current' ? 'bg-red-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Kaydka Hadda
          </button>
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'alerts' ? 'bg-amber-600 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Digniinaha ({alerts.low_stock.length + alerts.out_of_stock.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'history' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="h-4 w-4" />
            <span>Taariikhda Kaydka</span>
          </button>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setStockInOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <ArrowDownToLine className="h-4 w-4" />
            <span>Alaab Soo Gashay</span>
          </button>
          <button
            type="button"
            onClick={() => setStockOutOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
          >
            <ArrowUpFromLine className="h-4 w-4" />
            <span>Alaab Baxday</span>
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {tab === 'current' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Alaabta</th>
                  <th className="px-4 py-3.5">Shirkadda / Qaybta</th>
                  <th className="px-4 py-3.5 text-center">Tirada Hadda</th>
                  <th className="px-4 py-3.5 text-center">Xadka Digniinta</th>
                  <th className="px-4 py-3.5 text-right">Qiimaha Kaydka</th>
                  <th className="px-4 py-3.5">Xaaladda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{p.name}</td>
                    <td className="px-4 py-3 text-slate-600">{p.brand_name || '-'} • {p.category_name || '-'}</td>
                    <td className="px-4 py-3 text-center font-bold text-slate-900">{p.quantity}</td>
                    <td className="px-4 py-3 text-center text-slate-500">{p.min_stock}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">
                      {formatMoney(Number(p.quantity) * Number(p.purchase_price), currency)}
                    </td>
                    <td className="px-4 py-3">
                      {p.quantity === 0 ? (
                        <Badge variant="red">Dhammaatay</Badge>
                      ) : p.quantity <= p.min_stock ? (
                        <Badge variant="amber">Kayd Yar</Badge>
                      ) : (
                        <Badge variant="green">Waa Ku Filan Yahay</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-rose-200 bg-white p-5">
            <h4 className="text-sm font-bold text-rose-700 mb-3">Alaabta Dhammaatay (Out of Stock)</h4>
            {alerts.out_of_stock.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Ma jirto alaab dhammaatay.</p>
            ) : (
              <div className="space-y-2">
                {alerts.out_of_stock.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.brand_name} • {p.category_name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInForm((prev) => ({ ...prev, product_id: String(p.id), unit_cost: String(p.purchase_price) }));
                        setStockInOpen(true);
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Ku Dar Kayd
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-amber-200 bg-white p-5">
            <h4 className="text-sm font-bold text-amber-700 mb-3">Digniinta Kaydka Yar (Low Stock)</h4>
            {alerts.low_stock.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">Ma jirto alaab kaydkeedu yar yahay.</p>
            ) : (
              <div className="space-y-2">
                {alerts.low_stock.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{p.name}</p>
                      <p className="text-xs text-slate-600">Haray: <strong>{p.quantity}</strong> (Xadka: {p.min_stock})</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setInForm((prev) => ({ ...prev, product_id: String(p.id), unit_cost: String(p.purchase_price) }));
                        setStockInOpen(true);
                      }}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Ku Dar Kayd
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Alaabta</th>
                  <th className="px-4 py-3.5">Nooca</th>
                  <th className="px-4 py-3.5 text-center">Tirada</th>
                  <th className="px-4 py-3.5 text-center">Hore → Cusub</th>
                  <th className="px-4 py-3.5">Sababta / Faahfaahinta</th>
                  <th className="px-4 py-3.5">Shaqaalaha</th>
                  <th className="px-4 py-3.5">Taariikhda</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-900">{h.product_name}</td>
                    <td className="px-4 py-3">
                      <Badge variant={h.movement_type === 'IN' ? 'green' : 'red'}>
                        {h.movement_type === 'IN' ? 'Soo Gashay (+)' : 'Baxday (-)'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-center font-bold">{h.quantity}</td>
                    <td className="px-4 py-3 text-center text-xs text-slate-600">
                      {h.previous_qty} → <strong className="text-slate-900">{h.new_qty}</strong>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{h.reason || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{h.user_name || '-'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDateTime(h.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock In Modal */}
      <Modal isOpen={stockInOpen} onClose={() => setStockInOpen(false)} title="Alaab Soo Gashay (Stock In)">
        <form onSubmit={handleStockIn} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Dooro Alaabta *</label>
            <select
              required
              value={inForm.product_id}
              onChange={(e) => {
                const p = products.find((x) => String(x.id) === e.target.value);
                setInForm({
                  ...inForm,
                  product_id: e.target.value,
                  unit_cost: p ? String(p.purchase_price) : '',
                  supplier_id: p?.supplier_id ? String(p.supplier_id) : inForm.supplier_id,
                });
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dooro alaab...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name} (Kaydka: {p.quantity})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Tirada Soo Gashay *</label>
              <input
                type="number"
                min="1"
                required
                value={inForm.quantity}
                onChange={(e) => setInForm({ ...inForm, quantity: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qiimaha Xabbada ({currency})</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={inForm.unit_cost}
                onChange={(e) => setInForm({ ...inForm, unit_cost: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Alaab-qeybiyaha</label>
            <select
              value={inForm.supplier_id}
              onChange={(e) => setInForm({ ...inForm, supplier_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dooro alaab-qeybiye...</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-200 space-y-2">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={inForm.create_debt}
                onChange={(e) => setInForm({ ...inForm, create_debt: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Diiwaangeli deyn ahaan (Haddii alaab-qeybiyaha lagu leeyahay)</span>
            </label>
            {inForm.create_debt && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Lacagta Hadda La Bixiyay ({currency})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={inForm.paid_amount}
                  onChange={(e) => setInForm({ ...inForm, paid_amount: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white"
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Sababta / Faahfaahinta</label>
            <input
              type="text"
              value={inForm.reason}
              onChange={(e) => setInForm({ ...inForm, reason: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockInOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
              Jooji
            </button>
            <button type="submit" disabled={submitting} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700">
              {submitting ? 'Sug...' : 'Ku Dar Kaydka'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Out Modal */}
      <Modal isOpen={stockOutOpen} onClose={() => setStockOutOpen(false)} title="Alaab Baxday (Stock Out)">
        <form onSubmit={handleStockOut} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Dooro Alaabta *</label>
            <select
              required
              value={outForm.product_id}
              onChange={(e) => setOutForm({ ...outForm, product_id: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dooro alaab...</option>
              {products.filter((p) => p.quantity > 0).map((p) => (
                <option key={p.id} value={p.id}>{p.name} (Kaydka: {p.quantity})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Tirada Baxaysa *</label>
            <input
              type="number"
              min="1"
              required
              value={outForm.quantity}
              onChange={(e) => setOutForm({ ...outForm, quantity: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Sababta *</label>
            <input
              type="text"
              required
              value={outForm.reason}
              onChange={(e) => setOutForm({ ...outForm, reason: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStockOutOpen(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700">
              Jooji
            </button>
            <button type="submit" disabled={submitting} className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700">
              {submitting ? 'Sug...' : 'Ka Jar Kaydka'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
