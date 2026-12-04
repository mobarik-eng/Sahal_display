import express from 'express';
import { getDb, nextId, nowStr, cleanDocs } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { hashPassword } from '../utils/crypto.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, toNumber, escapeRegex } from '../utils/validators.js';

const router = express.Router();

function publicUserFields(u) {
  return {
    id: u.id,
    full_name: u.full_name,
    username: u.username,
    phone: u.phone,
    role: u.role,
    is_active: u.is_active,
    can_discount: u.can_discount,
    max_discount_percent: u.max_discount_percent,
    can_credit_sale: u.can_credit_sale,
    created_at: u.created_at,
    updated_at: u.updated_at,
  };
}

router.get('/', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const [users, sales] = await Promise.all([
    db.collection('users').find({}).sort({ role: 1, created_at: -1 }).toArray(),
    db.collection('sales').find({ status: 'completed' }).toArray(),
  ]);

  const salesBySeller = new Map();
  for (const s of sales) {
    const prev = salesBySeller.get(s.seller_id) || { count: 0, total: 0 };
    prev.count += 1;
    prev.total += Number(s.total_amount || 0);
    salesBySeller.set(s.seller_id, prev);
  }

  res.json(
    users.map((u) => {
      const st = salesBySeller.get(u.id) || { count: 0, total: 0 };
      return {
        ...publicUserFields(u),
        sales_count: st.count,
        total_sales_amount: st.total,
      };
    })
  );
});

router.get('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const employee = await db.collection('users').findOne({ id });
  if (!employee) return res.status(404).json({ error: 'Shaqaalaha lama helin.' });

  const [completedSales, recentSales, activities] = await Promise.all([
    db.collection('sales').find({ seller_id: id, status: 'completed' }).toArray(),
    db.collection('sales').find({ seller_id: id }).sort({ created_at: -1 }).limit(50).toArray(),
    db.collection('activity_logs').find({ user_id: id }).sort({ created_at: -1, id: -1 }).limit(60).toArray(),
  ]);

  const totalSalesAmount = completedSales.reduce((acc, s) => acc + Number(s.total_amount || 0), 0);
  const totalCollectedAmount = completedSales.reduce((acc, s) => acc + Number(s.paid_amount || 0), 0);

  res.json({
    ...publicUserFields(employee),
    sales_count: completedSales.length,
    total_sales_amount: totalSalesAmount,
    total_collected_amount: totalCollectedAmount,
    sales: recentSales.map((s) => ({
      id: s.id,
      invoice_number: s.invoice_number,
      customer_name: s.customer_name,
      total_amount: s.total_amount,
      paid_amount: s.paid_amount,
      credit_amount: s.credit_amount,
      payment_method: s.payment_method,
      status: s.status,
      created_at: s.created_at,
    })),
    activities: cleanDocs(activities),
  });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const {
    full_name,
    username,
    password,
    phone = '',
    role = 'seller',
    can_discount = true,
    max_discount_percent = 15,
    can_credit_sale = true,
  } = req.body || {};

  const errName = validateRequired(full_name, 'Magaca buuxa');
  const errUser = validateRequired(username, 'Magaca isticmaalaha');
  const errPass = validateRequired(password, 'Furaha sirta');
  if (errName || errUser || errPass) {
    return res.status(400).json({ error: errName || errUser || errPass });
  }
  if (String(password).length < 4) {
    return res.status(400).json({ error: 'Furaha sirta waa inuu ka koobnaadaa ugu yaraan 4 xaraf.' });
  }

  const db = await getDb();
  const cleanUsername = String(username).trim().toLowerCase();
  const exists = await db.collection('users').findOne({
    username: { $regex: `^${escapeRegex(cleanUsername)}$`, $options: 'i' },
  });
  if (exists) return res.status(409).json({ error: 'Magacan isticmaalaha hore ayaa loo qaatay.' });

  const safeRole = role === 'admin' ? 'admin' : 'seller';
  const id = await nextId('users');
  const ts = nowStr();
  const doc = {
    id,
    full_name: String(full_name).trim(),
    username: cleanUsername,
    password_hash: hashPassword(String(password)),
    phone: String(phone || '').trim(),
    role: safeRole,
    is_active: 1,
    can_discount: can_discount ? 1 : 0,
    max_discount_percent: Math.min(100, Math.max(0, toNumber(max_discount_percent, 15))),
    can_credit_sale: can_credit_sale ? 1 : 0,
    created_at: ts,
    updated_at: ts,
  };
  await db.collection('users').insertOne(doc);

  await logActivity(req.user.id, 'Diiwaangelin Shaqaale', 'user', id, `Waxaa la diiwaangeliyay shaqaalaha: ${doc.full_name} (${doc.role}).`);
  res.status(201).json(publicUserFields(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('users').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shaqaalaha lama helin.' });

  const {
    full_name,
    username,
    phone,
    role,
    is_active,
    can_discount,
    max_discount_percent,
    can_credit_sale,
  } = req.body || {};

  const errName = validateRequired(full_name, 'Magaca buuxa');
  const errUser = validateRequired(username, 'Magaca isticmaalaha');
  if (errName || errUser) return res.status(400).json({ error: errName || errUser });

  const cleanUsername = String(username).trim().toLowerCase();
  const duplicate = await db.collection('users').findOne({
    username: { $regex: `^${escapeRegex(cleanUsername)}$`, $options: 'i' },
    id: { $ne: id },
  });
  if (duplicate) return res.status(409).json({ error: 'Magacan isticmaalaha qof kale ayaa leh.' });

  if (existing.id === req.user.id && is_active === false) {
    return res.status(400).json({ error: 'Ma xiri kartid akoonkaaga adigoo ku jira.' });
  }

  await db.collection('users').updateOne(
    { id },
    {
      $set: {
        full_name: String(full_name).trim(),
        username: cleanUsername,
        phone: phone !== undefined ? String(phone).trim() : existing.phone,
        role: role === 'admin' || role === 'seller' ? role : existing.role,
        is_active: is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
        can_discount: can_discount !== undefined ? (can_discount ? 1 : 0) : existing.can_discount,
        max_discount_percent:
          max_discount_percent !== undefined
            ? Math.min(100, Math.max(0, toNumber(max_discount_percent, 15)))
            : existing.max_discount_percent,
        can_credit_sale: can_credit_sale !== undefined ? (can_credit_sale ? 1 : 0) : existing.can_credit_sale,
        updated_at: nowStr(),
      },
    }
  );

  if (is_active === false) {
    await db.collection('sessions').deleteMany({ user_id: id });
  }

  const updated = await db.collection('users').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Shaqaale', 'user', id, `Waxaa la cusboonaysiiyay xogta shaqaalaha: ${updated.full_name}.`);
  res.json(publicUserFields(updated));
});

router.post('/:id/password', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('users').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shaqaalaha lama helin.' });

  const { new_password } = req.body || {};
  if (!new_password || String(new_password).length < 4) {
    return res.status(400).json({ error: 'Furaha sirta cusub waa inuu ka koobnaadaa ugu yaraan 4 xaraf.' });
  }

  await db.collection('users').updateOne(
    { id },
    { $set: { password_hash: hashPassword(String(new_password)), updated_at: nowStr() } }
  );
  await logActivity(req.user.id, 'Beddelid Fure Sireed', 'user', id, `Maamulaha ayaa beddelay furaha sirta ee ${existing.full_name}.`);
  res.json({ message: 'Furaha sirta ee shaqaalaha waa la beddelay.' });
});

router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('users').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shaqaalaha lama helin.' });
  if (existing.id === req.user.id) {
    return res.status(400).json({ error: 'Ma xiri kartid akoonkaaga gaarka ah.' });
  }

  const nextStatus = existing.is_active ? 0 : 1;
  await db.collection('users').updateOne({ id }, { $set: { is_active: nextStatus, updated_at: nowStr() } });
  if (!nextStatus) {
    await db.collection('sessions').deleteMany({ user_id: id });
  }
  await logActivity(
    req.user.id,
    nextStatus ? 'Furis Akoon' : 'Xiris Akoon',
    'user',
    id,
    `${existing.full_name} akoonkiisa waa la ${nextStatus ? 'furay' : 'xiray'}.`
  );
  res.json({ is_active: Boolean(nextStatus), message: nextStatus ? 'Akoonka waa la furay.' : 'Akoonka waa la xiray.' });
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('users').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shaqaalaha lama helin.' });
  if (existing.id === req.user.id) {
    return res.status(400).json({ error: 'Ma tirtiri kartid akoonkaaga adigoo ku jira.' });
  }

  const salesCount = await db.collection('sales').countDocuments({ seller_id: id });
  if (salesCount > 0) {
    await db.collection('users').updateOne({ id }, { $set: { is_active: 0, updated_at: nowStr() } });
    await db.collection('sessions').deleteMany({ user_id: id });
    await logActivity(req.user.id, 'Xirid Shaqaale', 'user', id, `Shaqaalaha ${existing.full_name} waa la xiray si taariikhda iibkiisu u badbaaddo.`);
    return res.json({ archived: true, message: 'Shaqaalahan iib ayuu sameeyay, sidaas darteed akoonkiisa waa la xiray halkii laga tirtiri lahaa.' });
  }

  await db.collection('users').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Shaqaale', 'user', id, `Waxaa la tirtiray shaqaalaha: ${existing.full_name}.`);
  res.json({ message: 'Shaqaalaha si guul leh ayaa loo tirtiray.' });
});

export default router;
