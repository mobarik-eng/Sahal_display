import express from 'express';
import { getDb } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const rows = await db.collection('settings').find({}).toArray();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

router.put('/', requireAuth, requireAdmin, async (req, res) => {
  const allowedKeys = ['shop_name', 'shop_phone', 'shop_address', 'currency', 'default_min_stock', 'receipt_footer'];
  const db = await getDb();

  for (const key of allowedKeys) {
    if (req.body[key] !== undefined) {
      await db.collection('settings').updateOne(
        { key },
        { $set: { key, value: String(req.body[key]).trim() } },
        { upsert: true }
      );
    }
  }

  await logActivity(req.user.id, 'Cusboonaysiin Dejin', 'settings', null, 'Waxaa la cusboonaysiiyay dejinta dukaanka.');
  const rows = await db.collection('settings').find({}).toArray();
  res.json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
});

export default router;
