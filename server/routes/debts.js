import express from 'express';
import { getDb, nextId, nowStr, cleanDoc, cleanDocs } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, toNumber, roundMoney } from '../utils/validators.js';

const router = express.Router();

router.get('/summary', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const debts = await db.collection('debts').find({ status: { $ne: 'cancelled' } }).toArray();

  const calc = (type) => {
    const filtered = debts.filter((d) => d.debt_type === type);
    return {
      total_amount: filtered.reduce((acc, d) => acc + Number(d.total_amount || 0), 0),
      paid_amount: filtered.reduce((acc, d) => acc + Number(d.paid_amount || 0), 0),
      remaining_amount: filtered.reduce((acc, d) => acc + Number(d.remaining_amount || 0), 0),
      count: filtered.length,
    };
  };

  res.json({ customer: calc('customer'), supplier: calc('supplier') });
});

router.get('/', requireAuth, requireAdmin, async (req, res) => {
  const { debt_type = '', status = '', search = '' } = req.query;
  const db = await getDb();

  const filter = { status: { $ne: 'cancelled' } };
  if (debt_type === 'customer' || debt_type === 'supplier') {
    filter.debt_type = debt_type;
  }
  if (status && ['unpaid', 'partial', 'paid'].includes(status)) {
    filter.status = status;
  }

  const [debts, customers, suppliers, sales, users] = await Promise.all([
    db.collection('debts').find(filter).toArray(),
    db.collection('customers').find({}).toArray(),
    db.collection('suppliers').find({}).toArray(),
    db.collection('sales').find({}).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const custMap = new Map(customers.map((c) => [c.id, c]));
  const supMap = new Map(suppliers.map((s) => [s.id, s]));
  const saleMap = new Map(sales.map((s) => [s.id, s.invoice_number]));
  const userMap = new Map(users.map((u) => [u.id, u.full_name]));

  let rows = debts.map((d) => {
    const c = custMap.get(d.customer_id);
    const s = supMap.get(d.supplier_id);
    return {
      ...cleanDoc(d),
      customer_name: c?.name || null,
      customer_phone: c?.phone || null,
      supplier_name: s?.name || null,
      supplier_phone: s?.phone || null,
      invoice_number: saleMap.get(d.sale_id) || null,
      created_by_name: userMap.get(d.created_by) || null,
    };
  });

  if (search && String(search).trim() !== '') {
    const q = String(search).trim().toLowerCase();
    rows = rows.filter((r) =>
      [r.title, r.customer_name, r.supplier_name, r.customer_phone, r.supplier_phone].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }

  rows.sort((a, b) => {
    const aOpen = a.status === 'unpaid' || a.status === 'partial' ? 0 : 1;
    const bOpen = b.status === 'unpaid' || b.status === 'partial' ? 0 : 1;
    if (aOpen !== bOpen) return aOpen - bOpen;
    if (a.created_at !== b.created_at) return b.created_at.localeCompare(a.created_at);
    return b.id - a.id;
  });

  res.json(rows);
});

router.get('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const debt = await db.collection('debts').findOne({ id });
  if (!debt) return res.status(404).json({ error: 'Deynta lama helin.' });

  const [customer, supplier, sale, createdBy, payments, users] = await Promise.all([
    debt.customer_id ? db.collection('customers').findOne({ id: debt.customer_id }) : null,
    debt.supplier_id ? db.collection('suppliers').findOne({ id: debt.supplier_id }) : null,
    debt.sale_id ? db.collection('sales').findOne({ id: debt.sale_id }) : null,
    debt.created_by ? db.collection('users').findOne({ id: debt.created_by }) : null,
    db.collection('debt_payments').find({ debt_id: id }).sort({ created_at: -1, id: -1 }).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.full_name]));

  res.json({
    ...cleanDoc(debt),
    customer_name: customer?.name || null,
    customer_phone: customer?.phone || null,
    supplier_name: supplier?.name || null,
    supplier_phone: supplier?.phone || null,
    invoice_number: sale?.invoice_number || null,
    created_by_name: createdBy?.full_name || null,
    payments: cleanDocs(payments).map((p) => ({
      ...p,
      user_name: userMap.get(p.user_id) || null,
    })),
  });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const {
    debt_type,
    customer_id = null,
    supplier_id = null,
    title,
    total_amount,
    paid_amount = 0,
    due_date = '',
    notes = '',
  } = req.body || {};

  if (!['customer', 'supplier'].includes(debt_type)) {
    return res.status(400).json({ error: 'Nooca deynta waa inuu noqdaa Macmiil ama Alaab-qeybiye.' });
  }
  if (debt_type === 'customer' && !customer_id) {
    return res.status(400).json({ error: 'Fadlan dooro macmiilka.' });
  }
  if (debt_type === 'supplier' && !supplier_id) {
    return res.status(400).json({ error: 'Fadlan dooro alaab-qeybiyaha.' });
  }
  const errTitle = validateRequired(title, 'Faahfaahinta deynta');
  if (errTitle) return res.status(400).json({ error: errTitle });

  const total = roundMoney(toNumber(total_amount, -1));
  const paid = Math.max(0, roundMoney(toNumber(paid_amount, 0)));
  if (total <= 0) return res.status(400).json({ error: 'Wadarta deyntu waa inay ka weyn tahay eber.' });
  if (paid > total) return res.status(400).json({ error: 'Lacagta la bixiyay kama badnaan karto wadarta deynta.' });

  const remaining = roundMoney(total - paid);
  const status = remaining === 0 ? 'paid' : paid > 0 ? 'partial' : 'unpaid';

  const db = await getDb();
  const debtId = await nextId('debts');
  const ts = nowStr();
  const doc = {
    id: debtId,
    debt_type,
    customer_id: debt_type === 'customer' ? Number(customer_id) : null,
    supplier_id: debt_type === 'supplier' ? Number(supplier_id) : null,
    sale_id: null,
    stock_movement_id: null,
    title: String(title).trim(),
    total_amount: total,
    paid_amount: paid,
    remaining_amount: remaining,
    status,
    due_date: String(due_date || ''),
    notes: String(notes || '').trim(),
    created_by: req.user.id,
    created_at: ts,
    updated_at: ts,
  };
  await db.collection('debts').insertOne(doc);

  if (paid > 0) {
    const dpId = await nextId('debt_payments');
    await db.collection('debt_payments').insertOne({
      id: dpId,
      debt_id: debtId,
      amount: paid,
      payment_method: 'cash',
      notes: 'Lacag bixin bilow ah',
      user_id: req.user.id,
      created_at: ts,
    });
  }

  await logActivity(req.user.id, 'Diiwaangelin Deyn', 'debt', debtId, `Deyn cusub (${debt_type}): ${doc.title} ($${total}).`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('debts').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Deynta lama helin.' });
  if (existing.status === 'cancelled') {
    return res.status(400).json({ error: 'Deyn la joojiyay lama beddeli karo.' });
  }

  const { title, total_amount, due_date, notes } = req.body || {};
  const errTitle = validateRequired(title, 'Faahfaahinta deynta');
  if (errTitle) return res.status(400).json({ error: errTitle });

  const newTotal = total_amount !== undefined ? roundMoney(toNumber(total_amount, existing.total_amount)) : existing.total_amount;
  if (newTotal < existing.paid_amount) {
    return res.status(400).json({ error: `Wadarta deyntu kama yaraan karto lacagta hore loo bixiyay ($${existing.paid_amount}).` });
  }

  const newRemaining = roundMoney(newTotal - existing.paid_amount);
  const newStatus = newRemaining === 0 ? 'paid' : existing.paid_amount > 0 ? 'partial' : 'unpaid';

  await db.collection('debts').updateOne(
    { id },
    {
      $set: {
        title: String(title).trim(),
        total_amount: newTotal,
        remaining_amount: newRemaining,
        status: newStatus,
        due_date: due_date !== undefined ? String(due_date) : existing.due_date,
        notes: notes !== undefined ? String(notes).trim() : existing.notes,
        updated_at: nowStr(),
      },
    }
  );

  const updated = await db.collection('debts').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Deyn', 'debt', id, `Waxaa la cusboonaysiiyay deynta: ${updated.title}.`);
  res.json(cleanDoc(updated));
});

router.post('/:id/payments', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const debt = await db.collection('debts').findOne({ id });
  if (!debt) return res.status(404).json({ error: 'Deynta lama helin.' });
  if (debt.status === 'paid' || debt.remaining_amount <= 0) {
    return res.status(400).json({ error: 'Deyntan gebi ahaanba waa la bixiyay.' });
  }
  if (debt.status === 'cancelled') {
    return res.status(400).json({ error: 'Deyn la joojiyay lacag lagama bixin karo.' });
  }

  const { amount, payment_method = 'cash', notes = '' } = req.body || {};
  const payAmount = roundMoney(toNumber(amount, 0));
  if (payAmount <= 0) {
    return res.status(400).json({ error: 'Lacagta la bixinayo waa inay ka weyn tahay eber.' });
  }
  if (payAmount > debt.remaining_amount) {
    return res.status(400).json({ error: `Lacagta la bixinayo kama badnaan karto hadhaaga deynta ($${debt.remaining_amount}).` });
  }

  const ts = nowStr();
  const dpId = await nextId('debt_payments');
  await db.collection('debt_payments').insertOne({
    id: dpId,
    debt_id: debt.id,
    amount: payAmount,
    payment_method: String(payment_method || 'cash'),
    notes: String(notes || '').trim(),
    user_id: req.user.id,
    created_at: ts,
  });

  const newPaid = roundMoney(debt.paid_amount + payAmount);
  const newRemaining = roundMoney(debt.total_amount - newPaid);
  const newStatus = newRemaining <= 0 ? 'paid' : 'partial';

  await db.collection('debts').updateOne(
    { id: debt.id },
    {
      $set: {
        paid_amount: newPaid,
        remaining_amount: Math.max(0, newRemaining),
        status: newStatus,
        updated_at: ts,
      },
    }
  );

  if (debt.sale_id) {
    const linkedSale = await db.collection('sales').findOne({ id: debt.sale_id });
    if (linkedSale) {
      const nextSalePaid = Math.min(linkedSale.total_amount, roundMoney(linkedSale.paid_amount + payAmount));
      const nextSaleCredit = Math.max(0, roundMoney(linkedSale.total_amount - nextSalePaid));
      const nextMethod = nextSaleCredit <= 0 ? 'cash' : 'partial';
      await db.collection('sales').updateOne(
        { id: linkedSale.id },
        {
          $set: {
            paid_amount: nextSalePaid,
            credit_amount: nextSaleCredit,
            payment_method: nextMethod,
          },
        }
      );
    }
  }

  await logActivity(
    req.user.id,
    'Lacag Bixin Deyn',
    'debt',
    debt.id,
    `Waxaa la bixiyay $${payAmount} oo ka mid ah deynta "${debt.title}". Hadhaaga: $${Math.max(0, newRemaining)}.`
  );

  const updated = await db.collection('debts').findOne({ id: debt.id });
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('debts').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Deynta lama helin.' });

  if (existing.sale_id) {
    return res.status(400).json({
      error: 'Deyntan waxay ku xiran tahay rasiid iib. Si ammaan ah uga tirtir adigoo joojinaya rasiidka iibka.',
    });
  }

  const paymentCount = await db.collection('debt_payments').countDocuments({ debt_id: id });
  if (paymentCount > 0) {
    await db.collection('debts').updateOne(
      { id },
      { $set: { status: 'cancelled', updated_at: nowStr() } }
    );
    await logActivity(req.user.id, 'Joojin Deyn', 'debt', id, `Deynta "${existing.title}" waa la joojiyay si taariikhda lacag-bixinta loo ilaaliyo.`);
    return res.json({ archived: true, message: 'Deyntan lacag-bixin ayay leedahay, si ammaan ah ayaa loo joojiyay iyadoo taariikhdeeda la ilaaliyay.' });
  }

  await db.collection('debts').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Deyn', 'debt', id, `Waxaa la tirtiray deynta: ${existing.title}.`);
  res.json({ message: 'Deynta si guul leh ayaa loo tirtiray.' });
});

export default router;
