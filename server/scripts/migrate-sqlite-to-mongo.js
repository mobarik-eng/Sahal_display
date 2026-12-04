import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { MongoClient } from 'mongodb';
import { SHOP_NAME } from '../db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const sqlitePath = path.join(__dirname, '..', '..', 'data', 'electronics_pos.db');

const COLLECTIONS = [
  'settings',
  'users',
  'sessions',
  'brands',
  'categories',
  'suppliers',
  'customers',
  'products',
  'stock_movements',
  'sales',
  'sale_items',
  'debts',
  'debt_payments',
  'expenses',
  'notifications',
  'activity_logs',
];

async function migrate() {
  const uri = process.env.MONGODB_URI;
  const dbName = process.env.MONGODB_DB_NAME || 'sahan_pos';
  if (!uri) {
    console.error('Khalad: Fadlan ku dar MONGODB_URI faylka .env ka hor intaadan bilaabin migration-ka.');
    process.exit(1);
  }
  if (!fs.existsSync(sqlitePath)) {
    console.error('Khalad: Faylka SQLite (data/electronics_pos.db) lama helin.');
    process.exit(1);
  }

  const sqlite = new DatabaseSync(sqlitePath);
  const client = new MongoClient(uri);
  await client.connect();
  const mongoDb = client.db(dbName);

  try {
    for (const table of COLLECTIONS) {
      const rows = sqlite.prepare(`SELECT * FROM ${table}`).all();
      await mongoDb.collection(table).deleteMany({});

      if (table === 'settings') {
        const mapped = rows.map((r) =>
          r.key === 'shop_name' ? { key: 'shop_name', value: SHOP_NAME } : r
        );
        if (!mapped.some((r) => r.key === 'shop_name')) {
          mapped.push({ key: 'shop_name', value: SHOP_NAME });
        }
        if (mapped.length > 0) await mongoDb.collection(table).insertMany(mapped);
        console.log(`[settings] -> ${mapped.length} records migrated`);
        continue;
      }

      if (rows.length > 0) {
        await mongoDb.collection(table).insertMany(rows);
        const maxId = rows.reduce((m, r) => Math.max(m, Number(r.id || 0)), 0);
        if (maxId > 0) {
          await mongoDb.collection('counters').updateOne(
            { _id: table },
            { $set: { seq: maxId } },
            { upsert: true }
          );
        }
      }
      console.log(`[${table}] -> ${rows.length} records migrated`);
    }

    console.log('Guul! Dhammaan xogta SQLite waxaa loo raray MongoDB.');
  } finally {
    await client.close();
  }
}

migrate().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
