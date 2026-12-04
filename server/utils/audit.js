import { getDb, nextId, nowStr } from '../db.js';

export async function logActivity(userId, action, entityType, entityId, details) {
  try {
    const db = await getDb();
    const id = await nextId('activity_logs');
    await db.collection('activity_logs').insertOne({
      id,
      user_id: userId || null,
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      details,
      created_at: nowStr(),
    });
  } catch (err) {
    console.error('Activity log error:', err);
  }
}

export async function checkAndCreateStockNotification(productId) {
  const db = await getDb();
  const product = await db.collection('products').findOne({ id: Number(productId) });
  if (!product || !product.is_active) return;

  if (product.quantity <= 0) {
    const existing = await db.collection('notifications').findOne({
      product_id: product.id,
      type: 'out_of_stock',
      is_read: 0,
    });
    if (!existing) {
      const id = await nextId('notifications');
      await db.collection('notifications').insertOne({
        id,
        type: 'out_of_stock',
        title: 'Alaab Dhammaatay',
        message: `${product.name} way ka dhammaatay kaydka (0 xabbo).`,
        product_id: product.id,
        is_read: 0,
        created_at: nowStr(),
      });
    }
  } else if (product.quantity <= product.min_stock) {
    const existing = await db.collection('notifications').findOne({
      product_id: product.id,
      type: 'low_stock',
      is_read: 0,
    });
    if (!existing) {
      const id = await nextId('notifications');
      await db.collection('notifications').insertOne({
        id,
        type: 'low_stock',
        title: 'Digniinta Kaydka Yar',
        message: `${product.name} waxaa ka haray ${product.quantity} xabbo oo keliya (xadka digniinta: ${product.min_stock}).`,
        product_id: product.id,
        is_read: 0,
        created_at: nowStr(),
      });
    }
  }
}
