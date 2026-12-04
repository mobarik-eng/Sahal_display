import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  UserPlus,
  CheckCircle2,
  Package,
  CreditCard,
  Banknote,
  Percent,
} from 'lucide-react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney } from '../../utils/format.js';
import { Badge } from '../../components/ui/Badge.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { LoadingSpinner } from '../../components/ui/LoadingSpinner.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ReceiptModal } from '../../components/ReceiptModal.jsx';

export function PosPage() {
  const { user, settings, showToast, refreshNotifications } = useAuth();
  const currency = settings?.currency || '$';

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [cart, setCart] = useState([]);

  const [customerId, setCustomerId] = useState('');
  const [discountAmount, setDiscountAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [paidAmount, setPaidAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [receiptSale, setReceiptSale] = useState(null);
  const [quickCustomerOpen, setQuickCustomerOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', address: '' });

  const canDiscount = user?.role === 'admin' || user?.can_discount;
  const canCredit = user?.role === 'admin' || user?.can_credit_sale;

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodData, catData, custData] = await Promise.all([
        api.get('/products'),
        api.get('/categories'),
        api.get('/customers'),
      ]);
      setProducts(prodData);
      setCategories(catData);
      setCustomers(custData);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory && String(p.category_id) !== String(selectedCategory)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hit =
          p.name?.toLowerCase().includes(q) ||
          p.sku?.toLowerCase().includes(q) ||
          p.brand_name?.toLowerCase().includes(q) ||
          p.category_name?.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [products, selectedCategory, search]);

  const addToCart = (product) => {
    if (product.quantity <= 0) {
      showToast(`${product.name} way ka dhammaatay kaydka.`, 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        if (existing.quantity >= product.quantity) {
          showToast(`Tirada ugu badan ee kaydka yaalla waa ${product.quantity} xabbo.`, 'error');
          return prev;
        }
        return prev.map((i) =>
          i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          name: product.name,
          selling_price: Number(product.selling_price),
          max_stock: product.quantity,
          quantity: 1,
        },
      ];
    });
  };

  const updateCartQty = (productId, nextQty) => {
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((i) => i.product_id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) => {
        if (i.product_id !== productId) return i;
        if (nextQty > i.max_stock) {
          showToast(`Kaydka yaalla waa ${i.max_stock} xabbo oo keliya.`, 'error');
          return { ...i, quantity: i.max_stock };
        }
        return { ...i, quantity: nextQty };
      })
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.selling_price * item.quantity, 0),
    [cart]
  );

  const numericDiscount = canDiscount ? Math.max(0, Number(discountAmount || 0)) : 0;
  const totalAmount = Math.max(0, subtotal - numericDiscount);

  const handleCheckout = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      showToast('Dambiisha iibku way madhan tahay.', 'error');
      return;
    }
    if ((paymentMethod === 'credit' || paymentMethod === 'partial') && !customerId) {
      showToast('Iibka deynta ah fadlan dooro macmiil diiwaangashan.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        items: cart.map((c) => ({ product_id: c.product_id, quantity: c.quantity })),
        customer_id: customerId ? Number(customerId) : null,
        discount_amount: numericDiscount,
        payment_method: paymentMethod,
        paid_amount: paymentMethod === 'partial' ? Number(paidAmount || 0) : undefined,
        notes,
      };
      const sale = await api.post('/sales', payload);
      showToast(`Iibka #${sale.invoice_number} si guul leh ayaa loo diiwaangeliyay!`);
      setCart([]);
      setDiscountAmount('');
      setPaidAmount('');
      setNotes('');
      setPaymentMethod('cash');
      setReceiptSale(sale);
      await Promise.all([loadData(), refreshNotifications()]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickCreateCustomer = async (e) => {
    e.preventDefault();
    try {
      const created = await api.post('/customers', newCustomer);
      setCustomers((prev) => [created, ...prev]);
      setCustomerId(String(created.id));
      setNewCustomer({ name: '', phone: '', address: '' });
      setQuickCustomerOpen(false);
      showToast('Macmiil cusub waa la diiwaangeliyay!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Product Browser */}
      <div className="xl:col-span-7 2xl:col-span-8 space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Raadi alaabta magaca, shirkadda (brand), qaybta ama SKU..."
              className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:border-red-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategory === ''
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Dhammaan ({products.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedCategory(String(c.id))}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategory === String(c.id)
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <EmptyState
            title="Alaab lama helin"
            description="Isku day inaad beddesho erayga raadinta ama qaybta aad dooratay."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {filteredProducts.map((product) => {
              const out = product.quantity <= 0;
              const low = product.quantity > 0 && product.quantity <= product.min_stock;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={out}
                  onClick={() => addToCart(product)}
                  className={`group text-left rounded-2xl border bg-white p-3.5 shadow-xs transition flex flex-col justify-between ${
                    out
                      ? 'border-slate-200 opacity-60 cursor-not-allowed'
                      : 'border-slate-200 hover:border-red-400 hover:shadow-md active:scale-[0.99]'
                  }`}
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="h-6 w-6 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 line-clamp-2 group-hover:text-red-700">
                          {product.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                          {product.brand_name || 'Shirkad la\'aan'} • {product.category_name || 'Qayb la\'aan'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-base font-extrabold text-red-700">
                      {formatMoney(product.selling_price, currency)}
                    </span>
                    {out ? (
                      <Badge variant="red">Dhammaatay (0)</Badge>
                    ) : low ? (
                      <Badge variant="amber">Haray: {product.quantity}</Badge>
                    ) : (
                      <Badge variant="green">Kayd: {product.quantity}</Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Cart & Checkout */}
      <div className="xl:col-span-5 2xl:col-span-4 xl:sticky xl:top-20">
        <form
          onSubmit={handleCheckout}
          className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="h-5 w-5 text-red-400" />
              <h3 className="text-base font-bold">Dambiisha Iibka</h3>
            </div>
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold">
              {cart.reduce((s, i) => s + i.quantity, 0)} xabbo
            </span>
          </div>

          <div className="p-4 space-y-4">
            {/* Cart Items */}
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  Dambiishu way madhan tahay. Guji alaabta si aad ugu darto.
                </div>
              ) : (
                cart.map((item) => (
                  <div key={item.product_id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-slate-500">
                        {formatMoney(item.selling_price, currency)} × {item.quantity} ={' '}
                        <span className="font-semibold text-slate-800">
                          {formatMoney(item.selling_price * item.quantity, currency)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product_id, item.quantity - 1)}
                        className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={item.max_stock}
                        value={item.quantity}
                        onChange={(e) => updateCartQty(item.product_id, Number(e.target.value))}
                        className="w-12 rounded-lg border border-slate-200 py-1 text-center text-xs font-bold"
                      />
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product_id, item.quantity + 1)}
                        className="rounded-lg border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product_id, 0)}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-50 ml-1"
                        title="Ka saar"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Customer Selection */}
            <div className="border-t border-slate-200 pt-3 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">Macmiilka</label>
                <button
                  type="button"
                  onClick={() => setQuickCustomerOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Macmiil Cusub</span>
                </button>
              </div>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:border-red-500 focus:outline-none"
              >
                <option value="">Macmiil Joogto Ahayn (Walk-in)</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>

            {/* Discount */}
            <div className="space-y-1.5">
              <label className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="inline-flex items-center gap-1">
                  <Percent className="h-3.5 w-3.5 text-slate-500" />
                  Qiimo-dhimis ({currency})
                </span>
                {!canDiscount ? (
                  <span className="text-[11px] font-normal text-rose-600">Lama ogola</span>
                ) : user?.role !== 'admin' ? (
                  <span className="text-[11px] font-normal text-slate-500">
                    Ugu badnaan: {user?.max_discount_percent}%
                  </span>
                ) : null}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                disabled={!canDiscount}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:border-red-500 focus:outline-none"
              />
            </div>

            {/* Payment Method */}
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">Habka Lacag-bixinta</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2 text-xs font-semibold transition ${
                    paymentMethod === 'cash'
                      ? 'border-red-600 bg-red-50 text-red-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Banknote className="h-4 w-4 mb-1" />
                  <span>Kaash</span>
                </button>
                <button
                  type="button"
                  disabled={!canCredit}
                  onClick={() => setPaymentMethod('credit')}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2 text-xs font-semibold transition disabled:opacity-45 ${
                    paymentMethod === 'credit'
                      ? 'border-red-600 bg-red-50 text-red-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="h-4 w-4 mb-1" />
                  <span>Deyn</span>
                </button>
                <button
                  type="button"
                  disabled={!canCredit}
                  onClick={() => setPaymentMethod('partial')}
                  className={`flex flex-col items-center justify-center rounded-xl border p-2 text-xs font-semibold transition disabled:opacity-45 ${
                    paymentMethod === 'partial'
                      ? 'border-red-600 bg-red-50 text-red-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <CreditCard className="h-4 w-4 mb-1" />
                  <span>Qayb Kaash</span>
                </button>
              </div>
              {!canCredit && (
                <p className="text-[11px] text-amber-700">
                  Akoonkaagu ma laha ogolaansho iib deyn ah.
                </p>
              )}
              {(paymentMethod === 'credit' || paymentMethod === 'partial') && !customerId && (
                <p className="text-[11px] text-rose-600">
                  Fadlan dooro macmiil diiwaangashan si loogu qoro deynta.
                </p>
              )}
            </div>

            {paymentMethod === 'partial' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Lacagta Hadda La Bixiyay ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={totalAmount}
                  required
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder="Geli lacagta kaashka ah"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Deynta haraysa: {formatMoney(Math.max(0, totalAmount - Number(paidAmount || 0)), currency)}
                </p>
              </div>
            )}

            <div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Faahfaahin dheeraad ah (Ikhtiyaari)..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-red-500 focus:outline-none"
              />
            </div>

            {/* Totals */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
              <div className="flex justify-between text-xs text-slate-600">
                <span>Wadarta Hore:</span>
                <span>{formatMoney(subtotal, currency)}</span>
              </div>
              {numericDiscount > 0 && (
                <div className="flex justify-between text-xs text-emerald-700">
                  <span>Qiimo-dhimis:</span>
                  <span>-{formatMoney(numericDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-extrabold text-slate-900 pt-1 border-t border-slate-200">
                <span>Wadarta Guud:</span>
                <span className="text-red-700">{formatMoney(totalAmount, currency)}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || cart.length === 0}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 shadow-md transition disabled:opacity-50"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>{submitting ? 'Waa la diiwaangelinayaa...' : 'Dhameystir Iibka & Soo Saar Rasiid'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal
        isOpen={quickCustomerOpen}
        onClose={() => setQuickCustomerOpen(false)}
        title="Diiwaangeli Macmiil Cusub"
        size="sm"
      >
        <form onSubmit={handleQuickCreateCustomer} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Magaca Macmiilka *</label>
            <input
              type="text"
              required
              value={newCustomer.name}
              onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Lambarka Taleefanka</label>
            <input
              type="text"
              value={newCustomer.phone}
              onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Cinwaanka</label>
            <input
              type="text"
              value={newCustomer.address}
              onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setQuickCustomerOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Jooji
            </button>
            <button
              type="submit"
              className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Kaydi Macmiilka
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        isOpen={Boolean(receiptSale)}
        onClose={() => setReceiptSale(null)}
        sale={receiptSale}
      />
    </div>
  );
}
