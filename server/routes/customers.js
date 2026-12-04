import express from 'express';
import { getDb, nextId, nowStr, cleanDoc, cleanDocs } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, escapeRegex } from '../utils/validators.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const { search = '' } = req.query;
  const db = await getDb();

  const filter = { is_active: 1 };
  if (search && String(search).trim() !== '') {
    const rx = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    filter.$or = [{ name: rx }, { phone: rx }, { address: rx }];
  }

  const [customers, sales, debts] = await Promise.all([
    db.collection('customers').find(filter).sort({ created_at: -1, id: -1 }).toArray(),
    db.collection('sales').find({ status: 'completed' }).toArray(),
    db.collection('debts').find({ debt_type: 'customer', status: { $in: ['unpaid', 'partial'] } }).toArray(),
  ]);

  const salesByCustomer = new Map();
  for (const s of sales) {
    if (!s.customer_id) continue;
    const prev = salesByCustomer.get(s.customer_id) || { total: 0, count: 0 };
    prev.total += Number(s.total_amount || 0);
    prev.count += 1;
    salesByCustomer.set(s.customer_id, prev);
  }

  const debtByCustomer = new Map();
  for (const d of debts) {
    if (!d.customer_id) continue;
    debtByCustomer.set(d.customer_id, (debtByCustomer.get(d.customer_id) || 0) + Number(d.remaining_amount || 0));
  }

  res.json(
    customers.map((c) => {
      const s = salesByCustomer.get(c.id) || { total: 0, count: 0 };
      return {
        ...cleanDoc(c),
        total_purchases: s.total,
        purchases_count: s.count,
        outstanding_debt: debtByCustomer.get(c.id) || 0,
      };
    })
  );
});

router.get('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const customer = await db.collection('customers').findOne({ id });
  if (!customer) return res.status(404).json({ error: 'Macmiilka lama helin.' });

  const [sales, debts, users] = await Promise.all([
    db.collection('sales').find({ customer_id: id }).sort({ created_at: -1 }).limit(50).toArray(),
    db.collection('debts').find({ customer_id: id, debt_type: 'customer' }).sort({ created_at: -1 }).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  const debtMap = new Map(debts.map((d) => [d.id, d.title]));
  const debtIds = debts.map((d) => d.id);

  const payments = debtIds.length > 0
    ? await db.collection('debt_payments').find({ debt_id: { $in: debtIds } }).sort({ created_at: -1 }).toArray()
    : [];

  const completedSales = await db.collection('sales').find({ customer_id: id, status: 'completed' }).toArray();
  const totalPurchases = completedSales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0);
  const outstandingDebt = debts
    .filter((d) => d.status === 'unpaid' || d.status === 'partial')
    .reduce((acc, d) => acc + Number(d.remaining_amount || 0), 0);

  res.json({
    ...cleanDoc(customer),
    total_purchases: totalPurchases,
    outstanding_debt: outstandingDebt,
    sales: sales.map((s) => ({
      id: s.id,
      invoice_number: s.invoice_number,
      total_amount: s.total_amount,
      paid_amount: s.paid_amount,
      credit_amount: s.credit_amount,
      payment_method: s.payment_method,
      status: s.status,
      created_at: s.created_at,
      seller_name: userMap.get(s.seller_id) || null,
    })),
    debts: cleanDocs(debts),
    payment_history: payments.map((dp) => ({
      ...cleanDoc(dp),
      debt_title: debtMap.get(dp.debt_id) || '',
      user_name: userMap.get(dp.user_id) || null,
    })),
  });
});

router.post('/', requireAuth, async (req, res) => {
  const { name, phone = '', address = '', notes = '' } = req.body || {};
  const err = validateRequired(name, 'Magaca macmiilka');
  if (err) return res.status(400).json({ error: err });

  const db = await getDb();
  const id = await nextId('customers');
  const doc = {
    id,
    name: String(name).trim(),
    phone: String(phone || '').trim(),
    address: String(address || '').trim(),
    notes: String(notes || '').trim(),
    is_active: 1,
    created_at: nowStr(),
  };
  await db.collection('customers').insertOne(doc);
  await logActivity(req.user.id, 'Diiwaangelin Macmiil', 'customer', id, `Waxaa la diiwaangeliyay macmiilka: ${doc.name}.`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('customers').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Macmiilka lama helin.' });

  const { name, phone, address, notes } = req.body || {};
  const err = validateRequired(name, 'Magaca macmiilka');
  if (err) return res.status(400).json({ error: err });

  await db.collection('customers').updateOne(
    { id },
    {
      $set: {
        name: String(name).trim(),
        phone: phone !== undefined ? String(phone).trim() : existing.phone,
        address: address !== undefined ? String(address).trim() : existing.address,
        notes: notes !== undefined ? String(notes).trim() : existing.notes,
      },
    }
  );
  const updated = await db.collection('customers').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Macmiil', 'customer', id, `Waxaa la cusboonaysiiyay macmiilka: ${updated.name}.`);
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('customers').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Macmiilka lama helin.' });

  const openDebts = await db.collection('debts').countDocuments({
    customer_id: id,
    status: { $in: ['unpaid', 'partial'] },
  });
  if (openDebts > 0) {
    return res.status(400).json({ error: 'Lama tirtiri karo macmiil leh deyn aan weli la bixin.' });
  }

  const hasLinks =
    (await db.collection('sales').countDocuments({ customer_id: id })) +
    (await db.collection('debts').countDocuments({ customer_id: id }));

  if (hasLinks > 0) {
    await db.collection('customers').updateOne({ id }, { $set: { is_active: 0 } });
    await logActivity(req.user.id, 'Xirid Macmiil', 'customer', id, `Macmiilka ${existing.name} waa la qariyay iyadoo taariikhdiisu badbaadsan tahay.`);
    return res.json({ archived: true, message: 'Macmiilkan wuxuu leeyahay taariikh iib, si ammaan ah ayaa loo qariyay.' });
  }

  await db.collection('customers').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Macmiil', 'customer', id, `Waxaa la tirtiray macmiilka: ${existing.name}.`);
  res.json({ message: 'Macmiilka si guul leh ayaa loo tirtiray.' });
});

export default router;
