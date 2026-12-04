import dns from 'node:dns';
import { MongoClient } from 'mongodb';
import { hashPassword } from './utils/crypto.js';
import { createLocalMongoDb } from './localMongo.js';

export const SHOP_NAME = 'SAHAN DISPLAY AND ALL ACCIESORS';

const DB_NAME = process.env.MONGODB_DB_NAME || 'sahan_pos';

let cachedDb = null;
let initPromise = null;
let isUsingRealMongo = false;

export function isMongoConnected() {
  return isUsingRealMongo;
}

export function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

export function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

export function cleanDoc(doc) {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest;
}

export function cleanDocs(docs) {
  return (docs || []).map(cleanDoc);
}

export async function nextId(collectionName) {
  const db = await getDb();
  const res = await db.collection('counters').findOneAndUpdate(
    { _id: collectionName },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  const doc = res?.value || res;
  return Number(doc.seq);
}

export async function getDb() {
  if (cachedDb) return cachedDb;

  const uri = process.env.MONGODB_URI;
  if (uri && uri.trim()) {
    if (!process.env.VERCEL) {
      try {
        dns.setServers(['8.8.8.8', '1.1.1.1']);
      } catch {
        // ignore if DNS override is not permitted
      }
    }
    if (!globalThis.__mongoClientPromise) {
      const client = new MongoClient(uri.trim(), {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      });
      globalThis.__mongoClientPromise = client.connect().catch((err) => {
        globalThis.__mongoClientPromise = null;
        throw err;
      });
    }
    const client = await globalThis.__mongoClientPromise;
    cachedDb = client.db(DB_NAME);
    isUsingRealMongo = true;
    return cachedDb;
  }

  if (process.env.VERCEL) {
    throw new Error('MONGODB_URI environment variable is required on Vercel.');
  }

  console.warn('[DB] MONGODB_URI lama helin (.env) — waxaa si ku-meel-gaar ah loogu shaqaynayaa kaydka maxalliga ah (data/local_mongo.json).');
  cachedDb = createLocalMongoDb();
  isUsingRealMongo = false;
  return cachedDb;
}

async function ensureIndexes(db) {
  await Promise.all([
    db.collection('settings').createIndex({ key: 1 }, { unique: true }),
    db.collection('users').createIndex({ id: 1 }, { unique: true }),
    db.collection('users').createIndex({ username: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ token: 1 }, { unique: true }),
    db.collection('brands').createIndex({ id: 1 }, { unique: true }),
    db.collection('categories').createIndex({ id: 1 }, { unique: true }),
    db.collection('suppliers').createIndex({ id: 1 }, { unique: true }),
    db.collection('customers').createIndex({ id: 1 }, { unique: true }),
    db.collection('products').createIndex({ id: 1 }, { unique: true }),
    db.collection('stock_movements').createIndex({ id: 1 }, { unique: true }),
    db.collection('sales').createIndex({ id: 1 }, { unique: true }),
    db.collection('sales').createIndex({ invoice_number: 1 }, { unique: true }),
    db.collection('sale_items').createIndex({ sale_id: 1 }),
    db.collection('debts').createIndex({ id: 1 }, { unique: true }),
    db.collection('debt_payments').createIndex({ debt_id: 1 }),
    db.collection('expenses').createIndex({ id: 1 }, { unique: true }),
    db.collection('notifications').createIndex({ id: 1 }, { unique: true }),
    db.collection('activity_logs').createIndex({ id: 1 }, { unique: true }),
    db.collection('uploads').createIndex({ filename: 1 }, { unique: true }),
  ]);
}

async function seedInitialData(db) {
  const userCount = await db.collection('users').countDocuments();
  if (userCount > 0) return;

  const ts = nowStr();

  const settingsEntries = [
    { key: 'shop_name', value: SHOP_NAME },
    { key: 'shop_phone', value: '+252 61 500 0000' },
    { key: 'shop_address', value: 'Suuqa Bakaaraha, Muqdisho' },
    { key: 'currency', value: '$' },
    { key: 'default_min_stock', value: '5' },
    { key: 'receipt_footer', value: 'Waad ku mahadsan tahay iibsigaaga! Alaabta la iibsado waxaa lagu beddeli karaa 48 saac gudahood iyadoo leh rasiidka.' },
  ];
  await db.collection('settings').insertMany(settingsEntries);

  await db.collection('users').insertOne({
    id: 1,
    full_name: 'Maamulaha Guud (Admin)',
    username: 'admin',
    password_hash: hashPassword('admin123'),
    phone: '0615112233',
    role: 'admin',
    is_active: 1,
    can_discount: 1,
    max_discount_percent: 100,
    can_credit_sale: 1,
    created_at: ts,
    updated_at: ts,
  });

  await db.collection('counters').insertMany([
    { _id: 'users', seq: 1 },
    { _id: 'brands', seq: 0 },
    { _id: 'categories', seq: 0 },
    { _id: 'suppliers', seq: 0 },
    { _id: 'customers', seq: 0 },
    { _id: 'products', seq: 0 },
    { _id: 'stock_movements', seq: 0 },
    { _id: 'notifications', seq: 0 },
    { _id: 'sales', seq: 0 },
    { _id: 'sale_items', seq: 0 },
    { _id: 'debts', seq: 0 },
    { _id: 'debt_payments', seq: 0 },
    { _id: 'expenses', seq: 0 },
    { _id: 'activity_logs', seq: 0 },
    { _id: 'uploads', seq: 0 },
  ]);
}

export async function initDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
      const db = await getDb();
      await ensureIndexes(db);
      await seedInitialData(db);
      return db;
    } catch (err) {
      initPromise = null;
      throw err;
    }
  })();
  return initPromise;
}
