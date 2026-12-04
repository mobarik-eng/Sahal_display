import express from 'express';
import { getDb, nextId, nowStr, todayDateStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity, checkAndCreateStockNotification } from '../utils/audit.js';
import { toNumber, toPositiveInt, roundMoney } from '../utils/validators.js';

const router = express.Router();

function sanitizeSaleForRole(sale, role) {
  if (!sale) return sale;
  if (role === 'admin') return sale;
  const { total_cost, profit_amount, ...rest } = sale;
  return rest;
}

function dayOnly(str) {
  return String(str || '').slice(0, 10);
}

router.get('/reports', requireAuth, async (req, res) => {
  const { startDate, endDate, seller_id } = req.query;
  const isAdmin = req.user.role === 'admin';
  const targetSellerId = isAdmin && seller_id ? Number(seller_id) : isAdmin ? null : req.user.id;

  const db = await getDb();
  const filter = { status: 'completed' };
  if (targetSellerId) filter.seller_id = targetSellerId;

  const sales = await db.collection('sales').find(filter).toArray();

  const today = todayDateStr();
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);
  const effectiveStart = startDate || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const effectiveEnd = endDate || today;

  const daily = { total_sales: 0, total_collected: 0, total_credit: 0, count: 0 };
  const weekly = { total_sales: 0, total_collected: 0, total_credit: 0, count: 0 };
  const monthly = { total_sales: 0, total_collected: 0, total_credit: 0, count: 0 };
  const custom = { total_sales: 0, total_collected: 0, total_credit: 0, count: 0 };
  const breakdownMap = new Map();

  for (const s of sales) {
    const amt = Number(s.total_amount || 0);
    const paid = Number(s.paid_amount || 0);
    const credit = Number(s.credit_amount || 0);
    const d = dayOnly(s.created_at);

    if (d === today) {
      daily.total_sales += amt;
      daily.total_collected += paid;
      daily.total_credit += credit;
      daily.count += 1;
    }
    if (d >= weekAgo) {
      weekly.total_sales += amt;
      weekly.total_collected += paid;
      weekly.total_credit += credit;
      weekly.count += 1;
    }
    if (d.slice(0, 7) === currentMonth) {
      monthly.total_sales += amt;
      monthly.total_collected += paid;
      monthly.total_credit += credit;
      monthly.count += 1;
    }
    if (d >= effectiveStart && d <= effectiveEnd) {
      custom.total_sales += amt;
      custom.total_collected += paid;
      custom.total_credit += credit;
      custom.count += 1;

      const prev = breakdownMap.get(d) || { day: d, total_sales: 0, total_collected: 0, count: 0 };
      prev.total_sales += amt;
      prev.total_collected += paid;
      prev.count += 1;
      breakdownMap.set(d, prev);
    }
  }

  const dailyBreakdown = Array.from(breakdownMap.values()).sort((a, b) => b.day.localeCompare(a.day));

  res.json({
    daily,
    weekly,
    monthly,
    custom: {
      start_date: effectiveStart,
      end_date: effectiveEnd,
      ...custom,
      breakdown: dailyBreakdown,
    },
  });
});

router.get('/', requireAuth, async (req, res) => {
  const { startDate = '', endDate = '', search = '', payment_method = '', status = '', seller_id = '' } = req.query;
  const db = await getDb();

  const filter = {};
  if (req.user.role !== 'admin') {
    filter.seller_id = req.user.id;
  } else if (seller_id) {
    filter.seller_id = Number(seller_id);
  }
  if (startDate || endDate) {
    filter.created_at = {};
    if (startDate) filter.created_at.$gte = `${startDate} 00:00:00`;
    if (endDate) filter.created_at.$lte = `${endDate} 23:59:59`;
  }
  if (payment_method && ['cash', 'credit', 'partial'].includes(payment_method)) {
    filter.payment_method = payment_method;
  }
  if (status && ['completed', 'cancelled'].includes(status)) {
    filter.status = status;
  }

  const [sales, users, customers, saleItems] = await Promise.all([
    db.collection('sales').find(filter).sort({ created_at: -1, id: -1 }).limit(300).toArray(),
    db.collection('users').find({}).toArray(),
    db.collection('customers').find({}).toArray(),
    db.collection('sale_items').find({}).toArray(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  const custMap = new Map(customers.map((c) => [c.id, c]));
  const itemCountMap = new Map();
  for (const si of saleItems) {
    itemCountMap.set(si.sale_id, (itemCountMap.get(si.sale_id) || 0) + 1);
  }

  let rows = sales.map((s) => ({
    ...cleanDoc(s),
    seller_name: userMap.get(s.seller_id) || null,
    customer_phone: custMap.get(s.customer_id)?.phone || null,
    items_count: itemCountMap.get(s.id) || 0,
  }));

  if (search && String(search).trim() !== '') {
    const q = String(search).trim().toLowerCase();
    rows = rows.filter((r) =>
      [r.invoice_number, r.customer_name, r.seller_name].some((v) => String(v || '').toLowerCase().includes(q))
    );
  }

  res.json(rows.map((r) => sanitizeSaleForRole(r, req.user.role)));
});

router.get('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const sale = await db.collection('sales').findOne({ id });
  if (!sale) return res.status(404).json({ error: 'Rasiidka iibka lama helin.' });
  if (req.user.role !== 'admin' && sale.seller_id !== req.user.id) {
    return res.status(403).json({ error: 'Ma lihid ogolaansho aad ku aragto rasiidkan.' });
  }

  const [seller, customer, items] = await Promise.all([
    sale.seller_id ? db.collection('users').findOne({ id: sale.seller_id }) : null,
    sale.customer_id ? db.collection('customers').findOne({ id: sale.customer_id }) : null,
    db.collection('sale_items').find({ sale_id: id }).toArray(),
  ]);

  const enrichedSale = {
    ...cleanDoc(sale),
    seller_name: seller?.full_name || null,
    customer_phone: customer?.phone || null,
    customer_address: customer?.address || null,
  };

  const formattedItems = items.map((si) => {
    const base = {
      id: si.id,
      sale_id: si.sale_id,
      product_id: si.product_id,
      product_name: si.product_name,
      quantity: si.quantity,
      selling_price: si.selling_price,
      line_total: si.line_total,
    };
    if (req.user.role === 'admin') {
      base.purchase_price = si.purchase_price;
      base.line_profit = si.line_profit;
    }
    return base;
  });

  res.json({ ...sanitizeSaleForRole(enrichedSale, req.user.role), items: formattedItems });
});

router.post('/', requireAuth, async (req, res) => {
  const {
    items,
    customer_id = null,
    discount_amount = 0,
    payment_method = 'cash',
    paid_amount,
    notes = '',
  } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Dambiisha iibku way madhan tahay. Fadlan ku dar ugu yaraan hal alaab.' });
  }

  if (!['cash', 'credit', 'partial'].includes(payment_method)) {
    return res.status(400).json({ error: 'Habka lacag-bixinta waa khalad.' });
  }

  const discount = Math.max(0, roundMoney(toNumber(discount_amount, 0)));
  if (discount > 0 && req.user.role !== 'admin' && !req.user.can_discount) {
    return res.status(403).json({ error: 'Ma lihid ogolaansho aad ku samayso qiimo-dhimis.' });
  }

  if ((payment_method === 'credit' || payment_method === 'partial') && req.user.role !== 'admin' && !req.user.can_credit_sale) {
    return res.status(403).json({ error: 'Ma lihid ogolaansho aad ku iibiso alaab deyn ah.' });
  }

  if ((payment_method === 'credit' || payment_method === 'partial') && !customer_id) {
    return res.status(400).json({ error: 'Iibka deynta ah wuxuu u baahan yahay in la doorto macmiil diiwaangashan.' });
  }

  const db = await getDb();
  let customer = null;
  if (customer_id) {
    customer = await db.collection('customers').findOne({ id: Number(customer_id), is_active: 1 });
    if (!customer) return res.status(404).json({ error: 'Macmiilka la doortay lama helin.' });
  }

  let subtotal = 0;
  let totalCost = 0;
  const preparedItems = [];

  const merged = new Map();
  for (const rawItem of items) {
    const pid = Number(rawItem.product_id);
    const qty = toPositiveInt(rawItem.quantity, 0);
    if (!pid || qty <= 0) {
      return res.status(400).json({ error: 'Tirada alaabta waa inay ka weyn tahay eber.' });
    }
    merged.set(pid, (merged.get(pid) || 0) + qty);
  }

  for (const [productId, qty] of merged.entries()) {
    const product = await db.collection('products').findOne({ id: productId, is_active: 1 });
    if (!product) {
      return res.status(404).json({ error: `Alaabta ID #${productId} lama helin ama waa la xiray.` });
    }
    if (product.quantity < qty) {
      return res.status(400).json({
        error: `Kaydka "${product.name}" kuma filna. Waxaa yaalla ${product.quantity} xabbo oo keliya.`,
      });
    }

    const lineTotal = roundMoney(product.selling_price * qty);
    const lineCost = roundMoney(product.purchase_price * qty);
    const lineProfit = roundMoney(lineTotal - lineCost);

    subtotal = roundMoney(subtotal + lineTotal);
    totalCost = roundMoney(totalCost + lineCost);

    preparedItems.push({ product, quantity: qty, lineTotal, lineProfit });
  }

  if (discount > subtotal) {
    return res.status(400).json({ error: 'Qiimo-dhimista kama badnaan karto wadarta iibka.' });
  }

  if (discount > 0 && req.user.role !== 'admin') {
    const maxDiscountAllowed = roundMoney((subtotal * req.user.max_discount_percent) / 100);
    if (discount > maxDiscountAllowed) {
      return res.status(403).json({
        error: `Qiimo-dhimista ugu badan ee laguu ogol yahay waa ${req.user.max_discount_percent}% ($${maxDiscountAllowed}).`,
      });
    }
  }

  const totalAmount = roundMoney(subtotal - discount);
  const profitAmount = roundMoney(totalAmount - totalCost);

  let finalPaid = totalAmount;
  let creditAmount = 0;

  if (payment_method === 'credit') {
    finalPaid = 0;
    creditAmount = totalAmount;
  } else if (payment_method === 'partial') {
    const p = roundMoney(toNumber(paid_amount, 0));
    if (p <= 0 || p >= totalAmount) {
      return res.status(400).json({
        error: 'Iibka qayb kaash qayb deyn ah, lacagta la bixiyay waa inay u dhaxaysaa $0.01 iyo wadarta rasiidka.',
      });
    }
    finalPaid = p;
    creditAmount = roundMoney(totalAmount - finalPaid);
  }

  const ts = nowStr();
  const todayIso = todayDateStr();
  const todayCompact = todayIso.replace(/-/g, '');
  const countToday = await db.collection('sales').countDocuments({
    created_at: { $gte: `${todayIso} 00:00:00`, $lte: `${todayIso} 23:59:59` },
  });
  const invoiceNumber = `INV-${todayCompact}-${String(countToday + 1).padStart(3, '0')}-${Math.floor(10 + Math.random() * 89)}`;

  // Atomically reserve stock for each item, rolling back if any fails
  const decremented = [];
  for (const item of preparedItems) {
    const upd = await db.collection('products').updateOne(
      { id: item.product.id, quantity: { $gte: item.quantity } },
      { $inc: { quantity: -item.quantity }, $set: { updated_at: ts } }
    );
    if (upd.modifiedCount === 0) {
      for (const done of decremented) {
        await db.collection('products').updateOne(
          { id: done.productId },
          { $inc: { quantity: done.qty }, $set: { updated_at: ts } }
        );
      }
      return res.status(400).json({
        error: `Kaydka "${item.product.name}" kuma filna. Fadlan dib u hubi.`,
      });
    }
    decremented.push({ productId: item.product.id, qty: item.quantity, prevQty: item.product.quantity });
  }

  const saleId = await nextId('sales');
  const saleDoc = {
    id: saleId,
    invoice_number: invoiceNumber,
    seller_id: req.user.id,
    customer_id: customer ? customer.id : null,
    customer_name: customer ? customer.name : 'Macmiil Joogto Ahayn',
    subtotal,
    discount_amount: discount,
    total_amount: totalAmount,
    total_cost: totalCost,
    profit_amount: profitAmount,
    paid_amount: finalPaid,
    credit_amount: creditAmount,
    payment_method,
    status: 'completed',
    notes: String(notes || '').trim(),
    created_at: ts,
  };
  await db.collection('sales').insertOne(saleDoc);

  const saleItemsOut = [];
  for (const item of preparedItems) {
    const siId = await nextId('sale_items');
    const siDoc = {
      id: siId,
      sale_id: saleId,
      product_id: item.product.id,
      product_name: item.product.name,
      quantity: item.quantity,
      purchase_price: item.product.purchase_price,
      selling_price: item.product.selling_price,
      line_total: item.lineTotal,
      line_profit: item.lineProfit,
    };
    await db.collection('sale_items').insertOne(siDoc);
    saleItemsOut.push({
      id: siDoc.id,
      sale_id: siDoc.sale_id,
      product_id: siDoc.product_id,
      product_name: siDoc.product_name,
      quantity: siDoc.quantity,
      selling_price: siDoc.selling_price,
      line_total: siDoc.line_total,
    });

    const prevQty = item.product.quantity;
    const newQty = prevQty - item.quantity;
    const smId = await nextId('stock_movements');
    await db.collection('stock_movements').insertOne({
      id: smId,
      product_id: item.product.id,
      movement_type: 'OUT',
      quantity: item.quantity,
      previous_qty: prevQty,
      new_qty: newQty,
      unit_cost: item.product.purchase_price,
      supplier_id: null,
      reference_type: 'sale',
      reference_id: saleId,
      reason: `Iibka Rasiidka ${invoiceNumber}`,
      user_id: req.user.id,
      created_at: ts,
    });

    await checkAndCreateStockNotification(item.product.id);
  }

  if (creditAmount > 0 && customer) {
    const debtId = await nextId('debts');
    await db.collection('debts').insertOne({
      id: debtId,
      debt_type: 'customer',
      customer_id: customer.id,
      supplier_id: null,
      sale_id: saleId,
      stock_movement_id: null,
      title: `Deynta Rasiidka ${invoiceNumber}`,
      total_amount: creditAmount,
      paid_amount: 0,
      remaining_amount: creditAmount,
      status: 'unpaid',
      due_date: '',
      notes: `Waxaa ka haray iibka rasiidka ${invoiceNumber}`,
      created_by: req.user.id,
      created_at: ts,
      updated_at: ts,
    });
  }

  await logActivity(
    req.user.id,
    'Iib Cusub',
    'sale',
    saleId,
    `${req.user.full_name} ayaa sameeyay iib (${invoiceNumber}) oo dhan $${totalAmount}${creditAmount > 0 ? `, deyn: $${creditAmount}` : ''}.`
  );

  const responseSale = {
    ...cleanDoc(saleDoc),
    seller_name: req.user.full_name,
    customer_phone: customer?.phone || null,
    customer_address: customer?.address || null,
  };

  res.status(201).json({ ...sanitizeSaleForRole(responseSale, req.user.role), items: saleItemsOut });
});

router.post('/:id/cancel', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const sale = await db.collection('sales').findOne({ id });
  if (!sale) return res.status(404).json({ error: 'Rasiidka lama helin.' });
  if (sale.status === 'cancelled') {
    return res.status(400).json({ error: 'Rasiidkan hore ayaa loo joojiyay.' });
  }

  const linkedDebt = await db.collection('debts').findOne({ sale_id: sale.id });
  if (linkedDebt && linkedDebt.paid_amount > 0) {
    return res.status(400).json({
      error: 'Lama joojin karo rasiidkan maxaa yeelay deyntiisii qayb ka mid ah waa la bixiyay.',
    });
  }

  const ts = nowStr();
  await db.collection('sales').updateOne({ id: sale.id }, { $set: { status: 'cancelled' } });

  const items = await db.collection('sale_items').find({ sale_id: sale.id }).toArray();
  for (const item of items) {
    const product = await db.collection('products').findOne({ id: item.product_id });
    if (product) {
      const newQty = product.quantity + item.quantity;
      await db.collection('products').updateOne(
        { id: product.id },
        { $set: { quantity: newQty, updated_at: ts } }
      );
      const smId = await nextId('stock_movements');
      await db.collection('stock_movements').insertOne({
        id: smId,
        product_id: product.id,
        movement_type: 'IN',
        quantity: item.quantity,
        previous_qty: product.quantity,
        new_qty: newQty,
        unit_cost: product.purchase_price,
        supplier_id: null,
        reference_type: 'sale_void',
        reference_id: sale.id,
        reason: `Joojinta rasiidka ${sale.invoice_number}`,
        user_id: req.user.id,
        created_at: ts,
      });
    }
  }

  if (linkedDebt) {
    await db.collection('debts').updateOne(
      { id: linkedDebt.id },
      { $set: { status: 'cancelled', remaining_amount: 0, updated_at: ts } }
    );
  }

  await logActivity(
    req.user.id,
    'Joojin Iib',
    'sale',
    sale.id,
    `Maamulaha ayaa si ammaan ah u joojiyay rasiidka ${sale.invoice_number}, alaabtana waa la celiyay kaydka.`
  );

  res.json({ message: 'Rasiidka si ammaan ah ayaa loo joojiyay, alaabtana waxaa lagu celiyay kaydka.' });
});

router.post('/:id/pay', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const sale = await db.collection('sales').findOne({ id });
  if (!sale) return res.status(404).json({ error: 'Rasiidka iibka lama helin.' });
  if (sale.status !== 'completed') {
    return res.status(400).json({ error: 'Rasiid la joojiyay lacag lagama qaban karo.' });
  }
  if (req.user.role !== 'admin' && sale.seller_id !== req.user.id) {
    return res.status(403).json({ error: 'Ma lihid ogolaansho aad lacag uga qabato rasiidkan.' });
  }
  if (sale.credit_amount <= 0) {
    return res.status(400).json({ error: 'Rasiidkan gebi ahaanba hore ayaa loo bixiyay.' });
  }

  const { amount, notes = '' } = req.body || {};
  const payAmount = roundMoney(toNumber(amount, 0));
  if (payAmount <= 0) {
    return res.status(400).json({ error: 'Lacagta la bixinayo waa inay ka weyn tahay eber.' });
  }
  if (payAmount > sale.credit_amount) {
    return res.status(400).json({ error: `Lacagta la bixinayo kama badnaan karto hadhaaga dhimman ($${sale.credit_amount}).` });
  }

  const ts = nowStr();
  const newPaid = roundMoney(sale.paid_amount + payAmount);
  const newCredit = Math.max(0, roundMoney(sale.total_amount - newPaid));
  const newMethod = newCredit <= 0 ? 'cash' : 'partial';

  await db.collection('sales').updateOne(
    { id: sale.id },
    { $set: { paid_amount: newPaid, credit_amount: newCredit, payment_method: newMethod } }
  );

  const linkedDebt = await db.collection('debts').findOne({
    sale_id: sale.id,
    debt_type: 'customer',
    status: { $ne: 'cancelled' },
  });

  if (linkedDebt) {
    const dpId = await nextId('debt_payments');
    await db.collection('debt_payments').insertOne({
      id: dpId,
      debt_id: linkedDebt.id,
      amount: payAmount,
      payment_method: 'cash',
      notes: String(notes || `Dhammaystirka rasiidka ${sale.invoice_number}`).trim(),
      user_id: req.user.id,
      created_at: ts,
    });

    const newDebtPaid = roundMoney(linkedDebt.paid_amount + payAmount);
    const newDebtRemaining = Math.max(0, roundMoney(linkedDebt.total_amount - newDebtPaid));
    const newDebtStatus = newDebtRemaining <= 0 ? 'paid' : 'partial';

    await db.collection('debts').updateOne(
      { id: linkedDebt.id },
      {
        $set: {
          paid_amount: newDebtPaid,
          remaining_amount: newDebtRemaining,
          status: newDebtStatus,
          updated_at: ts,
        },
      }
    );
  }

  await logActivity(
    req.user.id,
    'Dhammaystir Iib Deyn ah',
    'sale',
    sale.id,
    `${req.user.full_name} ayaa ka qabtay $${payAmount} rasiidka ${sale.invoice_number}. Hadhaaga haray: $${newCredit}.`
  );

  const [updatedSale, seller, customer, saleItems] = await Promise.all([
    db.collection('sales').findOne({ id: sale.id }),
    sale.seller_id ? db.collection('users').findOne({ id: sale.seller_id }) : null,
    sale.customer_id ? db.collection('customers').findOne({ id: sale.customer_id }) : null,
    db.collection('sale_items').find({ sale_id: sale.id }).toArray(),
  ]);

  const enriched = {
    ...cleanDoc(updatedSale),
    seller_name: seller?.full_name || null,
    customer_phone: customer?.phone || null,
    customer_address: customer?.address || null,
  };

  const formattedItems = saleItems.map((si) => ({
    id: si.id,
    sale_id: si.sale_id,
    product_id: si.product_id,
    product_name: si.product_name,
    quantity: si.quantity,
    selling_price: si.selling_price,
    line_total: si.line_total,
  }));

  res.json({ ...sanitizeSaleForRole(enriched, req.user.role), items: formattedItems });
});

export default router;
