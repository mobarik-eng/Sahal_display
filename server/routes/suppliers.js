import express from 'express';
import { getDb, nextId, nowStr, cleanDoc, cleanDocs } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, escapeRegex } from '../utils/validators.js';

const router = express.Router();

router.get('/', requireAuth, requireAdmin, async (req, res) => {
  const { search = '' } = req.query;
  const db = await getDb();

  const filter = { is_active: 1 };
  if (search && String(search).trim() !== '') {
    const rx = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    filter.$or = [{ name: rx }, { phone: rx }, { address: rx }];
  }

  const [suppliers, products, debts] = await Promise.all([
    db.collection('suppliers').find(filter).sort({ created_at: -1, id: -1 }).toArray(),
    db.collection('products').find({ is_active: 1 }).toArray(),
    db.collection('debts').find({ debt_type: 'supplier', status: { $ne: 'cancelled' } }).toArray(),
  ]);

  const prodCountMap = new Map();
  for (const p of products) {
    if (p.supplier_id != null) {
      prodCountMap.set(p.supplier_id, (prodCountMap.get(p.supplier_id) || 0) + 1);
    }
  }

  const debtStatsMap = new Map();
  for (const d of debts) {
    if (!d.supplier_id) continue;
    const prev = debtStatsMap.get(d.supplier_id) || { outstanding: 0, paid: 0 };
    if (d.status === 'unpaid' || d.status === 'partial') {
      prev.outstanding += Number(d.remaining_amount || 0);
    }
    prev.paid += Number(d.paid_amount || 0);
    debtStatsMap.set(d.supplier_id, prev);
  }

  res.json(
    suppliers.map((s) => {
      const st = debtStatsMap.get(s.id) || { outstanding: 0, paid: 0 };
      return {
        ...cleanDoc(s),
        products_count: prodCountMap.get(s.id) || 0,
        outstanding_debt: st.outstanding,
        total_paid: st.paid,
      };
    })
  );
});

router.get('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const supplier = await db.collection('suppliers').findOne({ id });
  if (!supplier) return res.status(404).json({ error: 'Alaab-qeybiyaha lama helin.' });

  const [products, brands, categories, debts, users] = await Promise.all([
    db.collection('products').find({ supplier_id: id, is_active: 1 }).sort({ name: 1 }).toArray(),
    db.collection('brands').find({}).toArray(),
    db.collection('categories').find({}).toArray(),
    db.collection('debts').find({ supplier_id: id, debt_type: 'supplier' }).sort({ created_at: -1 }).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const brandMap = new Map(brands.map((b) => [b.id, b.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  const debtMap = new Map(debts.map((d) => [d.id, d.title]));
  const debtIds = debts.map((d) => d.id);

  const payments = debtIds.length > 0
    ? await db.collection('debt_payments').find({ debt_id: { $in: debtIds } }).sort({ created_at: -1 }).toArray()
    : [];

  const outstandingDebt = debts
    .filter((d) => d.status === 'unpaid' || d.status === 'partial')
    .reduce((acc, d) => acc + Number(d.remaining_amount || 0), 0);
  const totalPaid = debts
    .filter((d) => d.status !== 'cancelled')
    .reduce((acc, d) => acc + Number(d.paid_amount || 0), 0);

  res.json({
    ...cleanDoc(supplier),
    outstanding_debt: outstandingDebt,
    total_paid: totalPaid,
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      purchase_price: p.purchase_price,
      selling_price: p.selling_price,
      quantity: p.quantity,
      brand_name: brandMap.get(p.brand_id) || null,
      category_name: catMap.get(p.category_id) || null,
    })),
    debts: cleanDocs(debts),
    payment_history: payments.map((dp) => ({
      ...cleanDoc(dp),
      debt_title: debtMap.get(dp.debt_id) || '',
      user_name: userMap.get(dp.user_id) || null,
    })),
  });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { name, phone = '', address = '', notes = '' } = req.body || {};
  const err = validateRequired(name, 'Magaca alaab-qeybiyaha');
  if (err) return res.status(400).json({ error: err });

  const db = await getDb();
  const id = await nextId('suppliers');
  const doc = {
    id,
    name: String(name).trim(),
    phone: String(phone || '').trim(),
    address: String(address || '').trim(),
    notes: String(notes || '').trim(),
    is_active: 1,
    created_at: nowStr(),
  };
  await db.collection('suppliers').insertOne(doc);
  await logActivity(req.user.id, 'Diiwaangelin Alaab-qeybiye', 'supplier', id, `Waxaa la diiwaangeliyay alaab-qeybiyaha: ${doc.name}.`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('suppliers').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Alaab-qeybiyaha lama helin.' });

  const { name, phone, address, notes } = req.body || {};
  const err = validateRequired(name, 'Magaca alaab-qeybiyaha');
  if (err) return res.status(400).json({ error: err });

  await db.collection('suppliers').updateOne(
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
  const updated = await db.collection('suppliers').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Alaab-qeybiye', 'supplier', id, `Waxaa la cusboonaysiiyay alaab-qeybiyaha: ${updated.name}.`);
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('suppliers').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Alaab-qeybiyaha lama helin.' });

  const openDebts = await db.collection('debts').countDocuments({
    supplier_id: id,
    status: { $in: ['unpaid', 'partial'] },
  });
  if (openDebts > 0) {
    return res.status(400).json({ error: 'Lama tirtiri karo alaab-qeybiye leh deyn aan weli la bixin.' });
  }

  const hasLinks =
    (await db.collection('products').countDocuments({ supplier_id: id })) +
    (await db.collection('debts').countDocuments({ supplier_id: id }));

  if (hasLinks > 0) {
    await db.collection('suppliers').updateOne({ id }, { $set: { is_active: 0 } });
    await logActivity(req.user.id, 'Xirid Alaab-qeybiye', 'supplier', id, `Alaab-qeybiyaha ${existing.name} waa la qariyay iyadoo taariikhdiisu badbaadsan tahay.`);
    return res.json({ archived: true, message: 'Alaab-qeybiyahan taariikh ayuu leeyahay, si ammaan ah ayaa loo qariyay.' });
  }

  await db.collection('suppliers').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Alaab-qeybiye', 'supplier', id, `Waxaa la tirtiray alaab-qeybiyaha: ${existing.name}.`);
  res.json({ message: 'Alaab-qeybiyaha si guul leh ayaa loo tirtiray.' });
});

export default router;
