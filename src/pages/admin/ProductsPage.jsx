import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Search, Package, LayoutGrid, List, TrendingUp, DollarSign, ShoppingBag } from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatDateTime } from '../../utils/format.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ImageInput } from '../../components/ui/ImageInput.jsx';
import { CrudActions } from '../../components/ui/CrudActions.jsx';
import { StatCard } from '../../components/ui/StatCard.jsx';

const emptyForm = {
  name: '',
  sku: '',
  image_url: '',
  brand_id: '',
  category_id: '',
  supplier_id: '',
  purchase_price: '',
  selling_price: '',
  quantity: '0',
  min_stock: '5',
  description: '',
};

export function ProductsPage() {
  const { settings, showToast, refreshNotifications } = useAuth();
  const currency = settings?.currency || '$';

  const [products, setProducts] = useState([]);
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [viewMode, setViewMode] = useState('cards');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [viewing, setViewing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadAll = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (brandFilter) params.set('brand_id', brandFilter);
      if (categoryFilter) params.set('category_id', categoryFilter);
      if (stockFilter) params.set('stock_status', stockFilter);

      const [prodRes, brandRes, catRes, supRes] = await Promise.all([
        api.get(`/products?${params.toString()}`),
        api.get('/brands'),
        api.get('/categories'),
        api.get('/suppliers'),
      ]);
      setProducts(prodRes);
      setBrands(brandRes);
      setCategories(catRes);
      setSuppliers(supRes);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAll();
    }, 180);
    return () => clearTimeout(timer);
  }, [search, brandFilter, categoryFilter, stockFilter]);

  const summary = useMemo(() => {
    return products.reduce(
      (acc, p) => {
        const qty = Number(p.quantity || 0);
        const buy = Number(p.purchase_price || 0);
        const sell = Number(p.selling_price || 0);
        acc.totalUnits += qty;
        acc.totalPurchaseValue += buy * qty;
        acc.totalSellingValue += sell * qty;
        acc.totalProfitValue += (sell - buy) * qty;
        return acc;
      },
      { totalUnits: 0, totalPurchaseValue: 0, totalSellingValue: 0, totalProfitValue: 0 }
    );
  }, [products]);

  const openAdd = () => {
    setEditing(null);
    setForm({ ...emptyForm, min_stock: settings?.default_min_stock || '5' });
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name || '',
      sku: p.sku || '',
      image_url: p.image_url || '',
      brand_id: p.brand_id ? String(p.brand_id) : '',
      category_id: p.category_id ? String(p.category_id) : '',
      supplier_id: p.supplier_id ? String(p.supplier_id) : '',
      purchase_price: String(p.purchase_price ?? ''),
      selling_price: String(p.selling_price ?? ''),
      quantity: String(p.quantity ?? '0'),
      min_stock: String(p.min_stock ?? '5'),
      description: p.description || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editing) {
        await api.put(`/products/${editing.id}`, form);
        showToast('Alaabta si guul leh ayaa loo cusboonaysiiyay.');
      } else {
        await api.post('/products', form);
        showToast('Alaab cusub si guul leh ayaa loo diiwaangeliyay.');
      }
      setFormOpen(false);
      await Promise.all([loadAll(), refreshNotifications()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    try {
      setDeleteLoading(true);
      const res = await api.del(`/products/${deleting.id}`);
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
    <div className="space-y-5">
      {/* Live Search & Filter Summary Banner (Purchase Cost, Selling Price, Total Profit) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard
          title="Qiimaha Lagu Soo Iibsaday (Wadar)"
          value={formatMoney(summary.totalPurchaseValue, currency)}
          subtitle={`${products.length} nooc • ${summary.totalUnits} xabbo oo kayd ah`}
          icon={ShoppingBag}
          color="slate"
        />
        <StatCard
          title="Qiimaha Lagu Iibinayo (Wadar)"
          value={formatMoney(summary.totalSellingValue, currency)}
          subtitle="Wadarta iibka alaabta hadda muuqata"
          icon={DollarSign}
          color="red"
        />
        <StatCard
          title="Wadarta Faa'iidada ay Ku Fadhiyaan"
          value={formatMoney(summary.totalProfitValue, currency)}
          subtitle="Faa'iidada saafiga ah marka la wada iibiyo"
          icon={TrendingUp}
          color="emerald"
        />
      </div>

      {/* Top Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-col xl:flex-row xl:items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3 flex-1">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Raadi Alaabta (tusaale: Displays, Shaashadaha, Samsung...)
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Magaca alaabta, shirkadda ama qaybta (sida Displays)..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Shirkadda</label>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dhammaan</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Qaybta</label>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dhammaan</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Kaydka</label>
            <select
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">Dhammaan</option>
              <option value="in">Kayd Leh</option>
              <option value="low">Kayd Yar</option>
              <option value="out">Dhammaatay</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'cards' ? 'bg-white text-red-600 shadow-xs' : 'text-slate-600'
              }`}
              title="Muuqaalka Kaararka"
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Kaarar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                viewMode === 'table' ? 'bg-white text-red-600 shadow-xs' : 'text-slate-600'
              }`}
              title="Muuqaalka Jadwalka"
            >
              <List className="h-4 w-4" />
              <span>Jadwal</span>
            </button>
          </div>

          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            <span>Ku Dar Alaab</span>
          </button>
        </div>
      </div>

      {/* Products List */}
      {loading ? (
        <LoadingSpinner />
      ) : products.length === 0 ? (
        <EmptyState
          title="Alaab lama helin"
          description="Wax alaab ah laguma helin shaandhaynta aad dooratay."
          action={
            <button
              type="button"
              onClick={openAdd}
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Ku Dar Alaab Cusub
            </button>
          }
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {products.map((p) => {
            const unitProfit = Number(p.selling_price) - Number(p.purchase_price);
            const totalProductProfit = unitProfit * Number(p.quantity || 0);
            const out = p.quantity <= 0;
            const low = p.quantity > 0 && p.quantity <= p.min_stock;
            return (
              <div
                key={p.id}
                className="rounded-2xl border border-slate-200 bg-white shadow-xs hover:shadow-md transition overflow-hidden flex flex-col"
              >
                {/* Top Banner on every product: Wadarta Faa'iidada uu Ku Fadhiyo */}
                <div className="flex items-center justify-between gap-2 bg-emerald-50 border-b border-emerald-200/80 px-4 py-2.5">
                  <span className="text-xs font-bold text-emerald-800">
                    Wadarta Faa'iidada uu Ku Fadhiyo:
                  </span>
                  <span className="text-sm font-extrabold text-emerald-700">
                    {formatMoney(totalProductProfit, currency)}
                  </span>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                      {p.image_url ? (
                        <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-6 w-6 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-sm font-bold text-slate-900 leading-snug">{p.name}</h4>
                        {out ? (
                          <Badge variant="red">0</Badge>
                        ) : low ? (
                          <Badge variant="amber">{p.quantity} yar</Badge>
                        ) : (
                          <Badge variant="green">{p.quantity} xabbo</Badge>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {p.brand_name || 'Shirkad la\'aan'} • {p.category_name || 'Qayb la\'aan'}
                      </p>
                    </div>
                  </div>

                  {/* Purchase Price, Selling Price, Unit Profit */}
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">Soo Iibsiga</p>
                      <p className="mt-0.5 text-sm font-bold text-slate-800">
                        {formatMoney(p.purchase_price, currency)}
                      </p>
                    </div>
                    <div className="border-x border-slate-200">
                      <p className="text-[10px] font-semibold uppercase text-slate-500">Iibinta</p>
                      <p className="mt-0.5 text-sm font-bold text-red-700">
                        {formatMoney(p.selling_price, currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-slate-500">Faa'iido / Xabbo</p>
                      <p className="mt-0.5 text-sm font-extrabold text-emerald-700">
                        {formatMoney(unitProfit, currency)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                    <span className="truncate">{p.sku ? `SKU: ${p.sku}` : p.supplier_name || '-'}</span>
                    <CrudActions
                      onView={() => setViewing(p)}
                      onEdit={() => openEdit(p)}
                      onDelete={() => setDeleting(p)}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs font-bold uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3.5">Alaabta</th>
                  <th className="px-4 py-3.5">Shirkadda / Qaybta</th>
                  <th className="px-4 py-3.5 text-right">Soo Iibsiga</th>
                  <th className="px-4 py-3.5 text-right">Iibinta</th>
                  <th className="px-4 py-3.5 text-right">Faa'iido / Xabbo</th>
                  <th className="px-4 py-3.5 text-right">Wadarta Faa'iidada</th>
                  <th className="px-4 py-3.5 text-center">Tirada</th>
                  <th className="px-4 py-3.5 text-right">Ficil</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {products.map((p) => {
                  const unitProfit = Number(p.selling_price) - Number(p.purchase_price);
                  const totalProductProfit = unitProfit * Number(p.quantity || 0);
                  const out = p.quantity <= 0;
                  const low = p.quantity > 0 && p.quantity <= p.min_stock;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center">
                            {p.image_url ? (
                              <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                            ) : (
                              <Package className="h-5 w-5 text-slate-400" />
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-slate-900">{p.name}</p>
                            {p.sku && <p className="text-[11px] text-slate-500">SKU: {p.sku}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-700 text-xs">
                        <p className="font-semibold">{p.brand_name || '-'}</p>
                        <p className="text-slate-500">{p.category_name || '-'}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-slate-700">
                        {formatMoney(p.purchase_price, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-red-700">
                        {formatMoney(p.selling_price, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                        {formatMoney(unitProfit, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-emerald-800 bg-emerald-50/40">
                        {formatMoney(totalProductProfit, currency)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {out ? (
                          <Badge variant="red">0 (Dhammaatay)</Badge>
                        ) : low ? (
                          <Badge variant="amber">{p.quantity} (Yar)</Badge>
                        ) : (
                          <Badge variant="green">{p.quantity}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <CrudActions
                          onView={() => setViewing(p)}
                          onEdit={() => openEdit(p)}
                          onDelete={() => setDeleting(p)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Wax Ka Beddel Alaabta' : 'Diiwaangeli Alaab Cusub'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Alaabta *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Koodhka / SKU</label>
              <input
                type="text"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Shirkadda (Brand)</label>
              <select
                value={form.brand_id}
                onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Dooro Shirkad...</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qaybta (Category)</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Dooro Qayb...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Alaab-qeybiyaha (Supplier)</label>
              <select
                value={form.supplier_id}
                onChange={(e) => setForm({ ...form, supplier_id: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Dooro Alaab-qeybiye...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Xadka Digniinta Kaydka Yar</label>
              <input
                type="number"
                min="0"
                value={form.min_stock}
                onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qiimaha Iibsiga ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.purchase_price}
                onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Qiimaha Iibinta ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Tirada Kaydka (Quantity)</label>
              <input
                type="number"
                min="0"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <ImageInput
            value={form.image_url}
            onChange={(url) => setForm({ ...form, image_url: url })}
            label="Sawirka / Astaanta Alaabta"
          />

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Faahfaahinta Alaabta</label>
            <textarea
              rows="3"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Jooji
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {saving ? 'Waa la kaydinayaa...' : editing ? 'Cusboonaysii' : 'Kaydi Alaabta'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Details Modal */}
      <Modal
        isOpen={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title="Faahfaahinta Alaabta"
        size="md"
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 rounded-2xl border border-slate-200 bg-slate-100 overflow-hidden flex items-center justify-center shrink-0">
                {viewing.image_url ? (
                  <img src={viewing.image_url} alt={viewing.name} className="h-full w-full object-cover" />
                ) : (
                  <Package className="h-8 w-8 text-slate-400" />
                )}
              </div>
              <div>
                <h4 className="text-lg font-bold text-slate-900">{viewing.name}</h4>
                <p className="text-xs text-slate-500">SKU: {viewing.sku || '-'}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Badge variant="red">{viewing.brand_name || 'Shirkad la\'aan'}</Badge>
                  <Badge variant="blue">{viewing.category_name || 'Qayb la\'aan'}</Badge>
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-800">Wadarta Faa'iidada uu Ku Fadhiyo ({viewing.quantity} xabbo):</span>
              <span className="text-base font-extrabold text-emerald-700">
                {formatMoney((Number(viewing.selling_price) - Number(viewing.purchase_price)) * Number(viewing.quantity || 0), currency)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 border border-slate-200 text-sm">
              <div>
                <span className="text-xs text-slate-500">Qiimaha Iibsiga:</span>
                <p className="font-bold text-slate-900">{formatMoney(viewing.purchase_price, currency)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Qiimaha Iibinta:</span>
                <p className="font-bold text-red-700">{formatMoney(viewing.selling_price, currency)}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Faa'iidada Xabbadii:</span>
                <p className="font-bold text-emerald-700">
                  {formatMoney(Number(viewing.selling_price) - Number(viewing.purchase_price), currency)}
                </p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Tirada Kaydka:</span>
                <p className="font-bold text-slate-900">{viewing.quantity} xabbo (Xadka: {viewing.min_stock})</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">Alaab-qeybiyaha:</span>
                <p className="font-medium text-slate-800">{viewing.supplier_name || '-'}</p>
              </div>
              <div>
                <span className="text-xs text-slate-500">La Diiwaangeliyay:</span>
                <p className="font-medium text-slate-800">{formatDateTime(viewing.created_at)}</p>
              </div>
            </div>

            {viewing.description && (
              <div>
                <p className="text-xs font-bold text-slate-600 mb-1">Faahfaahin:</p>
                <p className="text-sm text-slate-700 bg-slate-50 rounded-xl p-3 border border-slate-200">
                  {viewing.description}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={handleDelete}
        loading={deleteLoading}
        title="Tirtiridda Alaabta"
        message={`Ma hubtaa inaad tirtirto "${deleting?.name}"? Haddii alaabtani leedahay taariikh iib ama kayd, si ammaan ah ayaa loo qarin doonaa si aanay warbixinnada u waxyeellayn.`}
      />
    </div>
  );
}
