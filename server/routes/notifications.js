import express from 'express';
import { getDb, cleanDocs } from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const filter = req.user.role === 'admin'
    ? {}
    : { type: { $in: ['low_stock', 'out_of_stock'] } };
  const limit = req.user.role === 'admin' ? 40 : 20;

  const rows = await db
    .collection('notifications')
    .find(filter)
    .sort({ is_read: 1, created_at: -1, id: -1 })
    .limit(limit)
    .toArray();

  const cleaned = cleanDocs(rows);
  const unreadCount = cleaned.filter((r) => r.is_read === 0).length;
  res.json({ notifications: cleaned, unread_count: unreadCount });
});

router.patch('/:id/read', requireAuth, async (req, res) => {
  const db = await getDb();
  await db.collection('notifications').updateOne(
    { id: Number(req.params.id) },
    { $set: { is_read: 1 } }
  );
  res.json({ message: 'Ogeysiiska waa la akhriyay.' });
});

router.post('/read-all', requireAuth, async (req, res) => {
  const db = await getDb();
  await db.collection('notifications').updateMany(
    { is_read: 0 },
    { $set: { is_read: 1 } }
  );
  res.json({ message: 'Dhammaan ogeysiisyada waa la calaamadeeyay.' });
});

export default router;
