import express from 'express';
import { getDb, nextId, nowStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, escapeRegex } from '../utils/validators.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const [cats, products] = await Promise.all([
    db.collection('categories').find({}).sort({ name: 1 }).toArray(),
    db.collection('products').find({ is_active: 1 }).toArray(),
  ]);

  const countMap = new Map();
  for (const p of products) {
    if (p.category_id != null) {
      countMap.set(p.category_id, (countMap.get(p.category_id) || 0) + 1);
    }
  }

  res.json(
    cats.map((c) => ({
      ...cleanDoc(c),
      product_count: countMap.get(c.id) || 0,
    }))
  );
});

router.get('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const cat = await db.collection('categories').findOne({ id });
  if (!cat) return res.status(404).json({ error: 'Qaybta lama helin.' });

  const productCount = await db.collection('products').countDocuments({ category_id: id, is_active: 1 });
  res.json({ ...cleanDoc(cat), product_count: productCount });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { name, description } = req.body || {};
  const err = validateRequired(name, 'Magaca qaybta');
  if (err) return res.status(400).json({ error: err });

  const db = await getDb();
  const cleanName = String(name).trim();
  const exists = await db.collection('categories').findOne({
    name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
  });
  if (exists) return res.status(409).json({ error: 'Qaybtan hore ayay u diiwaangashan tahay.' });

  const id = await nextId('categories');
  const doc = {
    id,
    name: cleanName,
    description: description ? String(description).trim() : '',
    created_at: nowStr(),
  };
  await db.collection('categories').insertOne(doc);
  await logActivity(req.user.id, 'Abuuris Qayb', 'category', id, `Waxaa la abuuray qaybta ${doc.name}.`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('categories').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Qaybta lama helin.' });

  const { name, description } = req.body || {};
  const err = validateRequired(name, 'Magaca qaybta');
  if (err) return res.status(400).json({ error: err });

  const cleanName = String(name).trim();
  const duplicate = await db.collection('categories').findOne({
    name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
    id: { $ne: id },
  });
  if (duplicate) return res.status(409).json({ error: 'Magacan qayb kale ayaa isticmaalaysa.' });

  await db.collection('categories').updateOne(
    { id },
    {
      $set: {
        name: cleanName,
        description: description !== undefined ? String(description).trim() : existing.description,
      },
    }
  );
  const updated = await db.collection('categories').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Qayb', 'category', id, `Waxaa la cusboonaysiiyay qaybta ${updated.name}.`);
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('categories').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Qaybta lama helin.' });

  const linked = await db.collection('products').countDocuments({ category_id: id, is_active: 1 });
  if (linked > 0) {
    return res.status(400).json({ error: `Lama tirtiri karo qaybtan maxaa yeelay ${linked} alaab ah ayaa ku jirta.` });
  }

  await db.collection('categories').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Qayb', 'category', id, `Waxaa la tirtiray qaybta ${existing.name}.`);
  res.json({ message: 'Qaybta si guul leh ayaa loo tirtiray.' });
});

export default router;
