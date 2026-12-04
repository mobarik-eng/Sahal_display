import express from 'express';
import { getDb, nextId, nowStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity, checkAndCreateStockNotification } from '../utils/audit.js';
import { validateRequired, toNumber, toPositiveInt } from '../utils/validators.js';

const router = express.Router();

function sanitizeProductForRole(row, role) {
  if (!row) return row;
  if (role === 'admin') return row;
  const { purchase_price, ...rest } = row;
  return rest;
}

async function enrichProducts(db, products) {
  const [brands, categories, suppliers] = await Promise.all([
    db.collection('brands').find({}).toArray(),
    db.collection('categories').find({}).toArray(),
    db.collection('suppliers').find({}).toArray(),
  ]);

  const brandMap = new Map(brands.map((b) => [b.id, b]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const supMap = new Map(suppliers.map((s) => [s.id, s]));

  return products.map((p) => {
    const b = brandMap.get(p.brand_id);
    const c = catMap.get(p.category_id);
    const s = supMap.get(p.supplier_id);
    return {
      ...cleanDoc(p),
      brand_name: b?.name || null,
      brand_logo: b?.logo_url || null,
      category_name: c?.name || null,
      category_description: c?.description || '',
      supplier_name: s?.name || null,
    };
  });
}

router.get('/', requireAuth, async (req, res) => {
  const { search = '', brand_id = '', category_id = '', stock_status = '', include_inactive = '0' } = req.query;
  const db = await getDb();

  const filter = {};
  if (include_inactive !== '1' || req.user.role !== 'admin') {
    filter.is_active = 1;
  }
  if (brand_id) filter.brand_id = Number(brand_id);
  if (category_id) filter.category_id = Number(category_id);

  const rawRows = await db.collection('products').find(filter).sort({ created_at: -1, id: -1 }).toArray();
  let enriched = await enrichProducts(db, rawRows);

  if (stock_status === 'out') {
    enriched = enriched.filter((p) => p.quantity === 0);
  } else if (stock_status === 'low') {
    enriched = enriched.filter((p) => p.quantity > 0 && p.quantity <= p.min_stock);
  } else if (stock_status === 'in') {
    enriched = enriched.filter((p) => p.quantity > 0);
  }

  if (search && String(search).trim() !== '') {
    const q = String(search).trim().toLowerCase();
    enriched = enriched.filter((p) =>
      [p.name, p.sku, p.description, p.brand_name, p.category_name, p.category_description].some((v) =>
        String(v || '').toLowerCase().includes(q)
      )
    );
  }

  res.json(enriched.map((r) => sanitizeProductForRole(r, req.user.role)));
});

router.get('/:id', requireAuth, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const row = await db.collection('products').findOne({ id });
  if (!row) return res.status(404).json({ error: 'Alaabta lama helin.' });

  const [enriched] = await enrichProducts(db, [row]);
  res.json(sanitizeProductForRole(enriched, req.user.role));
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const {
    name,
    sku = '',
    image_url = '',
    brand_id = null,
    category_id = null,
    supplier_id = null,
    purchase_price,
    selling_price,
    quantity = 0,
    min_stock = 5,
    description = '',
  } = req.body || {};

  const errName = validateRequired(name, 'Magaca alaabta');
  if (errName) return res.status(400).json({ error: errName });

  const buyPrice = toNumber(purchase_price, -1);
  const sellPrice = toNumber(selling_price, -1);
  const qty = toPositiveInt(quantity, 0);
  const minStk = toPositiveInt(min_stock, 5);

  if (buyPrice < 0 || sellPrice < 0) {
    return res.status(400).json({ error: 'Qiimaha iibsiga iyo qiimaha iibinta waa inay noqdaan tiro sax ah (0 ama ka weyn).' });
  }

  const db = await getDb();
  const productId = await nextId('products');
  const ts = nowStr();
  const doc = {
    id: productId,
    name: String(name).trim(),
    sku: String(sku || '').trim(),
    image_url: String(image_url || '').trim(),
    brand_id: brand_id ? Number(brand_id) : null,
    category_id: category_id ? Number(category_id) : null,
    supplier_id: supplier_id ? Number(supplier_id) : null,
    purchase_price: buyPrice,
    selling_price: sellPrice,
    quantity: qty,
    min_stock: minStk,
    description: String(description || '').trim(),
    is_active: 1,
    created_at: ts,
    updated_at: ts,
  };
  await db.collection('products').insertOne(doc);

  if (qty > 0) {
    const smId = await nextId('stock_movements');
    await db.collection('stock_movements').insertOne({
      id: smId,
      product_id: productId,
      movement_type: 'IN',
      quantity: qty,
      previous_qty: 0,
      new_qty: qty,
      unit_cost: buyPrice,
      supplier_id: supplier_id ? Number(supplier_id) : null,
      reference_type: 'initial',
      reference_id: null,
      reason: 'Diiwaangelinta alaabta cusub',
      user_id: req.user.id,
      created_at: ts,
    });
  }

  await checkAndCreateStockNotification(productId);
  await logActivity(req.user.id, 'Diiwaangelin Alaab', 'product', productId, `Waxaa la diiwaangeliyay alaabta: ${doc.name} (${qty} xabbo).`);

  const [enriched] = await enrichProducts(db, [doc]);
  res.status(201).json(enriched);
});

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('products').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Alaabta lama helin.' });

  const {
    name,
    sku,
    image_url,
    brand_id,
    category_id,
    supplier_id,
    purchase_price,
    selling_price,
    quantity,
    min_stock,
    description,
    is_active,
  } = req.body || {};

  const errName = validateRequired(name, 'Magaca alaabta');
  if (errName) return res.status(400).json({ error: errName });

  const buyPrice = toNumber(purchase_price, existing.purchase_price);
  const sellPrice = toNumber(selling_price, existing.selling_price);
  const newQty = quantity !== undefined ? toPositiveInt(quantity, existing.quantity) : existing.quantity;
  const minStk = min_stock !== undefined ? toPositiveInt(min_stock, existing.min_stock) : existing.min_stock;

  if (buyPrice < 0 || sellPrice < 0) {
    return res.status(400).json({ error: 'Qiimaha iibsiga iyo iibinta ma noqon karaan wax ka yar eber.' });
  }

  const ts = nowStr();
  const updatedFields = {
    name: String(name).trim(),
    sku: sku !== undefined ? String(sku).trim() : existing.sku,
    image_url: image_url !== undefined ? String(image_url).trim() : existing.image_url,
    brand_id: brand_id !== undefined ? (brand_id ? Number(brand_id) : null) : existing.brand_id,
    category_id: category_id !== undefined ? (category_id ? Number(category_id) : null) : existing.category_id,
    supplier_id: supplier_id !== undefined ? (supplier_id ? Number(supplier_id) : null) : existing.supplier_id,
    purchase_price: buyPrice,
    selling_price: sellPrice,
    quantity: newQty,
    min_stock: minStk,
    description: description !== undefined ? String(description).trim() : existing.description,
    is_active: is_active !== undefined ? (is_active ? 1 : 0) : existing.is_active,
    updated_at: ts,
  };

  await db.collection('products').updateOne({ id }, { $set: updatedFields });

  if (newQty !== existing.quantity) {
    const diff = newQty - existing.quantity;
    const smId = await nextId('stock_movements');
    await db.collection('stock_movements').insertOne({
      id: smId,
      product_id: id,
      movement_type: diff > 0 ? 'IN' : 'OUT',
      quantity: Math.abs(diff),
      previous_qty: existing.quantity,
      new_qty: newQty,
      unit_cost: buyPrice,
      supplier_id: supplier_id ? Number(supplier_id) : existing.supplier_id,
      reference_type: 'manual',
      reference_id: null,
      reason: 'Saxitaan toos ah oo laga sameeyay foomka alaabta',
      user_id: req.user.id,
      created_at: ts,
    });
  }

  await checkAndCreateStockNotification(id);
  await logActivity(req.user.id, 'Cusboonaysiin Alaab', 'product', id, `Waxaa la cusboonaysiiyay alaabta: ${updatedFields.name}.`);

  const updatedDoc = await db.collection('products').findOne({ id });
  const [enriched] = await enrichProducts(db, [updatedDoc]);
  res.json(enriched);
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const id = Number(req.params.id);
  const existing = await db.collection('products').findOne({ id });
  if (!existing) return res.status(404).json({ error: 'Alaabta lama helin.' });

  const [usedInSales, usedInStock] = await Promise.all([
    db.collection('sale_items').countDocuments({ product_id: id }),
    db.collection('stock_movements').countDocuments({ product_id: id }),
  ]);

  if (usedInSales > 0 || usedInStock > 0) {
    await db.collection('products').updateOne(
      { id },
      { $set: { is_active: 0, updated_at: nowStr() } }
    );
    await logActivity(
      req.user.id,
      'Kaydin/Xirid Alaab',
      'product',
      id,
      `Alaabta ${existing.name} waa la xiray (archived) si loo ilaaliyo taariikhda iibka iyo kaydka.`
    );
    return res.json({
      archived: true,
      message: 'Alaabtan waxay leedahay taariikh iib ama kayd, sidaas darteed si ammaan ah ayaa loo qariyay iyadoo taariikhdeeda la ilaaliyay.',
    });
  }

  await db.collection('products').deleteOne({ id });
  await logActivity(req.user.id, 'Tirtirid Alaab', 'product', id, `Waxaa la tirtiray alaabta: ${existing.name}.`);
  res.json({ archived: false, message: 'Alaabta si guul leh ayaa loo tirtiray.' });
});

export default router;
