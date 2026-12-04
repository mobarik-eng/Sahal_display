import express from 'express';
import { getDb, nextId, nowStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity } from '../utils/audit.js';
import { validateRequired, escapeRegex } from '../utils/validators.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  const db = await getDb();
  const [brands, products] = await Promise.all([
    db.collection('brands').find({}).sort({ name: 1 }).toArray(),
    db.collection('products').find({ is_active: 1 }).toArray(),
  ]);

  const countMap = new Map();
  for (const p of products) {
    if (p.brand_id != null) {
      countMap.set(p.brand_id, (countMap.get(p.brand_id) || 0) + 1);
    }
  }

  res.json(
    brands.map((b) => ({
      ...cleanDoc(b),
      product_count: countMap.get(b.id) || 0,
    }))
  );
});

router.get('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const brand = await db.collection('brands').findOne({ id });
  if (!brand) return res.status(404).json({ error: 'Shirkadda lama helin.' });

  const productCount = await db.collection('products').countDocuments({ brand_id: id, is_active: 1 });
  res.json({ ...cleanDoc(brand), product_count: productCount });
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { name, logo_url, description } = req.body || {};
  const err = validateRequired(name, 'Magaca shirkadda (Brand)');
  if (err) return res.status(400).json({ error: err });

  const db = await getDb();
  const cleanName = String(name).trim();
  const exists = await db.collection('brands').findOne({
    name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
  });
  if (exists) return res.status(409).json({ error: 'Shirkaddan hore ayay u diiwaangashan tahay.' });

  const fallbackSvg = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="#dc2626"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="24" fill="#ffffff">${cleanName.slice(0, 5).toUpperCase()}</text></svg>`)}`;

  const id = await nextId('brands');
  const doc = {
    id,
    name: cleanName,
    logo_url: logo_url ? String(logo_url).trim() : fallbackSvg,
    description: description ? String(description).trim() : '',
    created_at: nowStr(),
  };
  await db.collection('brands').insertOne(doc);
  await logActivity(req.user.id, 'Abuuris Shirkad', 'brand', id, `Waxaa la abuuray shirkadda ${doc.name}.`);
  res.status(201).json(cleanDoc(doc));
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('brands').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shirkadda lama helin.' });

  const { name, logo_url, description } = req.body || {};
  const err = validateRequired(name, 'Magaca shirkadda (Brand)');
  if (err) return res.status(400).json({ error: err });

  const cleanName = String(name).trim();
  const duplicate = await db.collection('brands').findOne({
    name: { $regex: `^${escapeRegex(cleanName)}$`, $options: 'i' },
    id: { $ne: id },
  });
  if (duplicate) return res.status(409).json({ error: 'Magacan shirkad kale ayaa isticmaalaysa.' });

  await db.collection('brands').updateOne(
    { id },
    {
      $set: {
        name: cleanName,
        logo_url: logo_url !== undefined ? String(logo_url).trim() : existing.logo_url,
        description: description !== undefined ? String(description).trim() : existing.description,
      },
    }
  );
  const updated = await db.collection('brands').findOne({ id });
  await logActivity(req.user.id, 'Cusboonaysiin Shirkad', 'brand', id, `Waxaa la cusboonaysiiyay shirkadda ${updated.name}.`);
  res.json(cleanDoc(updated));
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('brands').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Shirkadda lama helin.' });

  const linked = await db.collection('products').countDocuments({ brand_id: id, is_active: 1 });
  if (linked > 0) {
    return res.status(400).json({ error: `Lama tirtiri karo shirkaddan maxaa yeelay ${linked} alaab ah ayaa ku xiran.` });
  }

  await db.collection('brands').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Shirkad', 'brand', id, `Waxaa la tirtiray shirkadda ${existing.name}.`);
  res.json({ message: 'Shirkadda si guul leh ayaa loo tirtiray.' });
});

export default router;
