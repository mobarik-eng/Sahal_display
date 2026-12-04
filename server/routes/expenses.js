import express from 'express';
import { getDb, nextId, nowStr, todayDateStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, toNumber, roundMoney, escapeRegex } from '../utils/validators.js';

const router = express.Router();

router.get('/', requireAuth, requireAdmin, async (req, res) => {
  const { startDate = '', endDate = '', category = '', search = '' } = req.query;
  const db = await getDb();

  const filter = {};
  if (startDate || endDate) {
    filter.expense_date = {};
    if (startDate) filter.expense_date.$gte = String(startDate);
    if (endDate) filter.expense_date.$lte = String(endDate);
  }
  if (category) {
    filter.category = String(category);
  }
  if (search && String(search).trim() !== '') {
    const rx = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
    filter.$or = [{ title: rx }, { notes: rx }];
  }

  const [rows, users] = await Promise.all([
    db.collection('expenses').find(filter).sort({ expense_date: -1, id: -1 }).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  res.json(
    rows.map((e) => ({
      ...cleanDoc(e),
      user_name: userMap.get(e.user_id) || null,
    }))
  );
});

router.get('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const row = await db.collection('expenses').findOne({ id });
  if (!row) return res.status(404).json({ error: 'Kharashka lama helin.' });

  const user = row.user_id ? await db.collection('users').findOne({ id: row.user_id }) : null;
  res.json({ ...cleanDoc(row), user_name: user?.full_name || null });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { title, category, amount, expense_date, notes = '' } = req.body || {};
  const errTitle = validateRequired(title, 'Cinwaanka kharashka');
  const errCat = validateRequired(category, 'Qaybta kharashka');
  if (errTitle || errCat) return res.status(400).json({ error: errTitle || errCat });

  const amt = roundMoney(toNumber(amount, -1));
  if (amt <= 0) return res.status(400).json({ error: 'Qiimaha kharashku waa inuu ka weyn yahay eber.' });

  const dateVal = expense_date || todayDateStr();
  const db = await getDb();
  const id = await nextId('expenses');
  const doc = {
    id,
    title: String(title).trim(),
    category: String(category).trim(),
    amount: amt,
    expense_date: dateVal,
    notes: String(notes || '').trim(),
    user_id: req.user.id,
    created_at: nowStr(),
  };

  await db.collection('expenses').insertOne(doc);
  await logActivity(req.user.id, 'Diiwaangelin Kharash', 'expense', id, `Kharash cusub: ${doc.title} ($${doc.amount}).`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('expenses').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Kharashka lama helin.' });

  const { title, category, amount, expense_date, notes } = req.body || {};
  const errTitle = validateRequired(title, 'Cinwaanka kharashka');
  const errCat = validateRequired(category, 'Qaybta kharashka');
  if (errTitle || errCat) return res.status(400).json({ error: errTitle || errCat });

  const amt = roundMoney(toNumber(amount, -1));
  if (amt <= 0) return res.status(400).json({ error: 'Qiimaha kharashku waa inuu ka weyn yahay eber.' });

  await db.collection('expenses').updateOne(
    { id },
    {
      $set: {
        title: String(title).trim(),
        category: String(category).trim(),
        amount: amt,
        expense_date: expense_date || existing.expense_date,
        notes: notes !== undefined ? String(notes).trim() : existing.notes,
      },
    }
  );

  const updated = await db.collection('expenses').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Kharash', 'expense', id, `Waxaa la cusboonaysiiyay kharashka: ${updated.title}.`);
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('expenses').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Kharashka lama helin.' });

  await db.collection('expenses').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Kharash', 'expense', id, `Waxaa la tirtiray kharashka: ${existing.title} ($${existing.amount}).`);
  res.json({ message: 'Kharashka si guul leh ayaa loo tirtiray.' });
});

export default router;
