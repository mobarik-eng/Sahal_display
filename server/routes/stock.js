import express from 'express';
import { getDb, nextId, nowStr, cleanDoc } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { logActivity, checkAndCreateStockNotification } from '../utils/audit.js';
import { toNumber, toPositiveInt, roundMoney } from '../utils/validators.js';

const router = express.Router();

router.get('/history', requireAuth, requireAdmin, async (req, res) => {
  const { product_id = '', movement_type = '', startDate = '', endDate = '' } = req.query;
  const db = await getDb();

  const filter = {};
  if (product_id) filter.product_id = Number(product_id);
  if (movement_type === 'IN' || movement_type === 'OUT') filter.movement_type = movement_type;
  if (startDate || endDate) {
    filter.created_at = {};
    if (startDate) filter.created_at.$gte = `${startDate} 00:00:00`;
    if (endDate) filter.created_at.$lte = `${endDate} 23:59:59`;
  }

  const [movements, products, suppliers, users] = await Promise.all([
    db.collection('stock_movements').find(filter).sort({ created_at: -1, id: -1 }).limit(300).toArray(),
    db.collection('products').find({}).toArray(),
    db.collection('suppliers').find({}).toArray(),
    db.collection('users').find({}).toArray(),
  ]);

  const prodMap = new Map(products.map((p) => [p.id, p]));
  const supMap = new Map(suppliers.map((s) => [s.id, s.name]));
  const userMap = new Map(users.map((u) => [u.id, u.full_name]));

  res.json(
    movements.map((sm) => {
      const p = prodMap.get(sm.product_id);
      return {
        ...cleanDoc(sm),
        product_name: p?.name || '',
        sku: p?.sku || '',
        supplier_name: supMap.get(sm.supplier_id) || null,
        user_name: userMap.get(sm.user_id) || null,
      };
    })
  );
});

router.get('/alerts', requireAuth, requireAdmin, async (req, res) => {
  const db = await getDb();
  const [products, brands, categories] = await Promise.all([
    db.collection('products').find({ is_active: 1 }).toArray(),
    db.collection('brands').find({}).toArray(),
    db.collection('categories').find({}).toArray(),
  ]);

  const brandMap = new Map(brands.map((b) => [b.id, b.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  const enrich = (p) => ({
    ...cleanDoc(p),
    brand_name: brandMap.get(p.brand_id) || null,
    category_name: catMap.get(p.category_id) || null,
  });

  const lowStock = products
    .filter((p) => p.quantity > 0 && p.quantity <= p.min_stock)
    .sort((a, b) => a.quantity - b.quantity)
    .map(enrich);

  const outOfStock = products
    .filter((p) => p.quantity === 0)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(enrich);

  res.json({ low_stock: lowStock, out_of_stock: outOfStock });
});

router.post('/in', requireAuth, requireAdmin, async (req, res) => {
  const {
    product_id,
    quantity,
    unit_cost,
    supplier_id = null,
    reason = 'Alaab cusub oo soo gashay',
    create_debt = false,
    paid_amount = 0,
  } = req.body || {};

  const qty = toPositiveInt(quantity, 0);
  if (!product_id || qty <= 0) {
    return res.status(400).json({ error: 'Fadlan dooro alaabta iyo tirada saxda ah ee soo gashay.' });
  }

  const db = await getDb();
  const product = await db.collection('products').findOne({ id: Number(product_id) });
  if (!product) return res.status(404).json({ error: 'Alaabta lama helin.' });

  const cost = unit_cost !== undefined && unit_cost !== '' ? toNumber(unit_cost, product.purchase_price) : product.purchase_price;
  if (cost < 0) return res.status(400).json({ error: 'Qiimaha iibsiga ma noqon karo wax ka yar eber.' });

  const ts = nowStr();
  const prevQty = product.quantity;
  const newQty = prevQty + qty;
  const effectiveSupplierId = supplier_id ? Number(supplier_id) : product.supplier_id;

  await db.collection('products').updateOne(
    { id: product.id },
    {
      $set: {
        quantity: newQty,
        purchase_price: cost,
        supplier_id: effectiveSupplierId,
        updated_at: ts,
      },
    }
  );

  const movementId = await nextId('stock_movements');
  const movementDoc = {
    id: movementId,
    product_id: product.id,
    movement_type: 'IN',
    quantity: qty,
    previous_qty: prevQty,
    new_qty: newQty,
    unit_cost: cost,
    supplier_id: effectiveSupplierId,
    reference_type: 'manual',
    reference_id: null,
    reason: String(reason || '').trim(),
    user_id: req.user.id,
    created_at: ts,
  };
  await db.collection('stock_movements').insertOne(movementDoc);

  if (create_debt && effectiveSupplierId) {
    const totalPurchase = roundMoney(qty * cost);
    const paid = Math.min(totalPurchase, Math.max(0, roundMoney(toNumber(paid_amount, 0))));
    const remaining = roundMoney(totalPurchase - paid);
    if (remaining > 0) {
      const debtStatus = paid > 0 ? 'partial' : 'unpaid';
      const debtId = await nextId('debts');
      await db.collection('debts').insertOne({
        id: debtId,
        debt_type: 'supplier',
        customer_id: null,
        supplier_id: effectiveSupplierId,
        sale_id: null,
        stock_movement_id: movementId,
        title: `Alaab Soo Gashay: ${product.name} (${qty} xabbo)`,
        total_amount: totalPurchase,
        paid_amount: paid,
        remaining_amount: remaining,
        status: debtStatus,
        due_date: '',
        notes: String(reason || ''),
        created_by: req.user.id,
        created_at: ts,
        updated_at: ts,
      });
      if (paid > 0) {
        const dpId = await nextId('debt_payments');
        await db.collection('debt_payments').insertOne({
          id: dpId,
          debt_id: debtId,
          amount: paid,
          payment_method: 'cash',
          notes: 'Lacag bixinta hore ee alaabta',
          user_id: req.user.id,
          created_at: ts,
        });
      }
    }
  }

  await checkAndCreateStockNotification(product.id);
  await logActivity(req.user.id, 'Kayd Soo Galay', 'stock', movementId, `${product.name}: +${qty} xabbo (hadda: ${newQty}).`);

  res.status(201).json(cleanDoc(movementDoc));
});

router.post('/out', requireAuth, requireAdmin, async (req, res) => {
  const { product_id, quantity, reason = 'Alaab baxday' } = req.body || {};
  const qty = toPositiveInt(quantity, 0);
  if (!product_id || qty <= 0) {
    return res.status(400).json({ error: 'Fadlan dooro alaabta iyo tirada saxda ah ee baxaysa.' });
  }

  const db = await getDb();
  const product = await db.collection('products').findOne({ id: Number(product_id) });
  if (!product) return res.status(404).json({ error: 'Alaabta lama helin.' });
  if (product.quantity < qty) {
    return res.status(400).json({ error: `Kaydka kuma filna. Waxaa yaalla ${product.quantity} xabbo oo keliya.` });
  }

  const ts = nowStr();
  const prevQty = product.quantity;
  const newQty = prevQty - qty;

  await db.collection('products').updateOne(
    { id: product.id },
    { $set: { quantity: newQty, updated_at: ts } }
  );

  const movementId = await nextId('stock_movements');
  const movementDoc = {
    id: movementId,
    product_id: product.id,
    movement_type: 'OUT',
    quantity: qty,
    previous_qty: prevQty,
    new_qty: newQty,
    unit_cost: product.purchase_price,
    supplier_id: product.supplier_id,
    reference_type: 'manual',
    reference_id: null,
    reason: String(reason || '').trim(),
    user_id: req.user.id,
    created_at: ts,
  };
  await db.collection('stock_movements').insertOne(movementDoc);

  await checkAndCreateStockNotification(product.id);
  await logActivity(req.user.id, 'Kayd Baxay', 'stock', movementId, `${product.name}: -${qty} xabbo (hadda: ${newQty}). Sababta: ${reason}`);

  res.status(201).json(cleanDoc(movementDoc));
});

export default router;
