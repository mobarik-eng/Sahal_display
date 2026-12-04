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
    if (!globalThis.__mongoClientPromise) {
      const client = new MongoClient(uri.trim(), {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      });
      globalThis.__mongoClientPromise = client.connect();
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

function makeBrandSvg(label, bgColor, textColor = '#ffffff') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><rect width="120" height="120" rx="24" fill="${bgColor}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="22" fill="${textColor}">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function makeProductSvg(label, bgColor, iconText) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgColor}"/><stop offset="100%" stop-color="#18181b"/></linearGradient></defs><rect width="160" height="160" rx="24" fill="url(#g)"/><text x="50%" y="44%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-weight="bold" font-size="34" fill="#ffffff">${iconText}</text><text x="50%" y="72%" dominant-baseline="middle" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#fecaca">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function seedInitialData(db) {
  const userCount = await db.collection('users').countDocuments();
  if (userCount > 0) return;

  const ts = nowStr();
  const today = todayDateStr();

  const settingsEntries = [
    { key: 'shop_name', value: SHOP_NAME },
    { key: 'shop_phone', value: '+252 61 500 0000' },
    { key: 'shop_address', value: 'Suuqa Bakaaraha, Muqdisho' },
    { key: 'currency', value: '$' },
    { key: 'default_min_stock', value: '5' },
    { key: 'receipt_footer', value: 'Waad ku mahadsan tahay iibsigaaga! Alaabta la iibsado waxaa lagu beddeli karaa 48 saac gudahood iyadoo leh rasiidka.' },
  ];
  await db.collection('settings').insertMany(settingsEntries);

  const users = [
    {
      id: 1,
      full_name: 'Axmed Maxamed Cabdi',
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
    },
    {
      id: 2,
      full_name: 'Faadumo Xasan Cali',
      username: 'iibiye',
      password_hash: hashPassword('123456'),
      phone: '0615445566',
      role: 'seller',
      is_active: 1,
      can_discount: 1,
      max_discount_percent: 15,
      can_credit_sale: 1,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 3,
      full_name: 'Cabdiraxmaan Nuur Geedi',
      username: 'shaqaale2',
      password_hash: hashPassword('123456'),
      phone: '0615778899',
      role: 'seller',
      is_active: 1,
      can_discount: 0,
      max_discount_percent: 0,
      can_credit_sale: 0,
      created_at: ts,
      updated_at: ts,
    },
  ];
  await db.collection('users').insertMany(users);

  const brands = [
    { id: 1, name: 'Samsung', logo_url: makeBrandSvg('SAM', '#1428A0'), description: 'Telefoonada, shaashadaha iyo qalabka Samsung', created_at: ts },
    { id: 2, name: 'Apple', logo_url: makeBrandSvg('APPLE', '#111827'), description: 'iPhone, shaashadaha iyo jaajarrada Apple', created_at: ts },
    { id: 3, name: 'Tecno', logo_url: makeBrandSvg('TECNO', '#0284C7'), description: 'Telefoonada iyo qalabka Tecno', created_at: ts },
    { id: 4, name: 'Infinix', logo_url: makeBrandSvg('INFX', '#16A34A'), description: 'Telefoonada iyo beteriyada Infinix', created_at: ts },
    { id: 5, name: 'Xiaomi', logo_url: makeBrandSvg('MI', '#EA580C'), description: 'Redmi, Poco iyo qalabka Xiaomi', created_at: ts },
    { id: 6, name: 'Nokia', logo_url: makeBrandSvg('NOKIA', '#1D4ED8'), description: 'Telefoonada iyo beteriyada Nokia', created_at: ts },
    { id: 7, name: 'Oppo', logo_url: makeBrandSvg('OPPO', '#059669'), description: 'Telefoonada iyo agabka Oppo', created_at: ts },
    { id: 8, name: 'Vivo', logo_url: makeBrandSvg('VIVO', '#dc2626'), description: 'Telefoonada iyo shaashadaha Vivo', created_at: ts },
  ];
  await db.collection('brands').insertMany(brands);

  const categories = [
    { id: 1, name: 'Telefoonada Gacanta', description: 'Telefoonada casriga ah iyo kuwa caadiga ah (Mobile Phones)', created_at: ts },
    { id: 2, name: 'Shaashadaha', description: 'Shaashadaha LCD, OLED iyo Touch Screens (Displays)', created_at: ts },
    { id: 3, name: 'Beteriyada', description: 'Beteriyada telefoonada iyo qalabka kale (Batteries)', created_at: ts },
    { id: 4, name: 'Jaajarrada', description: 'Jaajarrada degdegga ah iyo fiilooyinka (Chargers)', created_at: ts },
    { id: 5, name: 'Agabka Telefoonka', description: 'Kafarrada, muraayadaha iyo haystayaasha (Accessories)', created_at: ts },
    { id: 6, name: 'Dhagaha (Earphones)', description: 'Dhagaha fiilada leh iyo kuwa Bluetooth (Earphones)', created_at: ts },
    { id: 7, name: 'Qaybaha Elektaroonigga', description: 'IC, Charging Port, Flex Cables iyo Speaker (Electronic Parts)', created_at: ts },
    { id: 8, name: 'Elektaroonigga Kale', description: 'Power banks, Speakers iyo qalab kale (Other Electronics)', created_at: ts },
  ];
  await db.collection('categories').insertMany(categories);

  const suppliers = [
    { id: 1, name: 'Shirkadda Al-Noor Electronics', phone: '0615223344', address: 'Bakaaraha, Muqdisho', notes: 'Alaab-qeybiye weyn oo keena shaashadaha iyo telefoonada', is_active: 1, created_at: ts },
    { id: 2, name: 'Dubai Mobile Wholesale', phone: '0615889900', address: 'Suuqa Xamarweyne, Muqdisho', notes: 'Keena beteriyada iyo jaajarrada asalka ah', is_active: 1, created_at: ts },
    { id: 3, name: 'Barwaaqo Tech Trading', phone: '0615334455', address: 'KM4, Muqdisho', notes: 'Qalabka elektaroonigga iyo agabka telefoonada', is_active: 1, created_at: ts },
  ];
  await db.collection('suppliers').insertMany(suppliers);

  const customers = [
    { id: 1, name: 'Maxamed Warsame Cumar', phone: '0615601122', address: 'Hodan, Muqdisho', notes: 'Macmiil joogto ah oo farsamo yaqaan ah', is_active: 1, created_at: ts },
    { id: 2, name: 'Xaliimo Cabdullaahi Shire', phone: '0615702233', address: 'Wadajir, Muqdisho', notes: 'Iibsata agabka telefoonada', is_active: 1, created_at: ts },
    { id: 3, name: 'Ibraahim Yuusuf Xirsi', phone: '0615903344', address: 'Yaaqshiid, Muqdisho', notes: 'Dukaanka Dayactirka Telefoonada', is_active: 1, created_at: ts },
  ];
  await db.collection('customers').insertMany(customers);

  const productsRaw = [
    ['Samsung Galaxy A55 5G (128GB)', 'SAM-A55-128', makeProductSvg('Galaxy A55', '#b91c1c', 'A55'), 1, 1, 1, 290, 345, 12, 4, 'Telefoon cusub oo Samsung ah, 8GB RAM, 128GB'],
    ['iPhone 13 Pro OLED Display', 'APL-13P-LCD', makeProductSvg('iPhone Display', '#111827', 'OLED'), 2, 2, 1, 68, 95, 8, 5, 'Shaashad tayo sare leh oo iPhone 13 Pro ah'],
    ['Samsung A32 / A52 Original Display', 'SAM-A32-LCD', makeProductSvg('Samsung LCD', '#991b1b', 'LCD'), 1, 2, 1, 24, 38, 4, 5, 'Shaashad asal ah oo midab cad leh'],
    ['Tecno Spark 20 Battery (5000mAh)', 'TEC-SP20-BAT', makeProductSvg('Tecno Battery', '#dc2626', 'BAT'), 3, 3, 2, 7.5, 14, 18, 6, 'Beteri cusub oo waqti dheer haya'],
    ['iPhone 11 Battery 3110mAh', 'APL-11-BAT', makeProductSvg('iPhone Bat', '#334155', '100%'), 2, 3, 2, 11, 20, 3, 5, 'Beteri tayo sare leh oo caafimaadkiisu 100% yahay'],
    ['Xiaomi 67W Turbo Fast Charger', 'XIA-67W-CHG', makeProductSvg('67W Charger', '#EA580C', '67W'), 5, 4, 2, 9, 16, 22, 6, 'Jaajar degdeg ah oo Type-C ah'],
    ['Apple 20W USB-C Original Adapter', 'APL-20W-CHG', makeProductSvg('Apple 20W', '#0f172a', '20W'), 2, 4, 2, 8, 15, 0, 5, 'Madaxa jaajarka degdegga ah ee iPhone'],
    ['Infinix Hot 40i (128GB)', 'INF-H40I', makeProductSvg('Infinix H40i', '#16A34A', 'H40i'), 4, 1, 1, 92, 115, 9, 3, 'Telefoon raqiis ah oo tayo fiican leh'],
    ['AirPods Pro 2nd Gen (Tayo Sare)', 'APL-APP2', makeProductSvg('AirPods Pro', '#1e293b', 'TWS'), 2, 6, 3, 14, 25, 15, 5, 'Dhagaha Bluetooth ee codka saafida ah'],
    ['Samsung Type-C Charging Port Flex', 'SAM-PORT-TC', makeProductSvg('Charging Port', '#475569', 'PORT'), 1, 7, 3, 1.8, 5, 35, 10, 'Qaybta dallacaadda ee telefoonada Samsung'],
    ['Oraimo Power Bank 20000mAh', 'TEC-PB20K', makeProductSvg('Power Bank', '#b91c1c', '20K'), 3, 8, 3, 13, 22, 11, 4, 'Kaydiye koronto oo labo meelood laga dallaco'],
    ['Vivo Y27 Tempered Glass 9D', 'VIV-TG-9D', makeProductSvg('Glass 9D', '#dc2626', '9D'), 8, 5, 3, 0.8, 3, 40, 10, 'Muraayad adag oo ka ilaalisa shaashadda jabka'],
  ];

  const products = [];
  const stockMovements = [];
  const notifications = [];
  let smId = 1;
  let notifId = 1;

  productsRaw.forEach((p, idx) => {
    const id = idx + 1;
    products.push({
      id,
      name: p[0],
      sku: p[1],
      image_url: p[2],
      brand_id: p[3],
      category_id: p[4],
      supplier_id: p[5],
      purchase_price: p[6],
      selling_price: p[7],
      quantity: p[8],
      min_stock: p[9],
      description: p[10],
      is_active: 1,
      created_at: ts,
      updated_at: ts,
    });

    if (p[8] > 0) {
      stockMovements.push({
        id: smId++,
        product_id: id,
        movement_type: 'IN',
        quantity: p[8],
        previous_qty: 0,
        new_qty: p[8],
        unit_cost: p[6],
        supplier_id: p[5],
        reference_type: 'initial',
        reference_id: null,
        reason: 'Kaydka bilowga ah ee dukaanka',
        user_id: 1,
        created_at: ts,
      });
    }

    if (p[8] === 0) {
      notifications.push({
        id: notifId++,
        type: 'out_of_stock',
        title: 'Alaab Dhammaatay',
        message: `${p[0]} way ka dhammaatay kaydka (0 xabbo).`,
        product_id: id,
        is_read: 0,
        created_at: ts,
      });
    } else if (p[8] <= p[9]) {
      notifications.push({
        id: notifId++,
        type: 'low_stock',
        title: 'Digniinta Kaydka Yar',
        message: `${p[0]} waxaa ka haray ${p[8]} xabbo oo keliya (xadka: ${p[9]}).`,
        product_id: id,
        is_read: 0,
        created_at: ts,
      });
    }
  });

  await db.collection('products').insertMany(products);
  if (stockMovements.length) await db.collection('stock_movements').insertMany(stockMovements);
  if (notifications.length) await db.collection('notifications').insertMany(notifications);

  const sales = [
    {
      id: 1,
      invoice_number: 'INV-20261202-001',
      seller_id: 2,
      customer_id: 1,
      customer_name: 'Maxamed Warsame Cumar',
      subtotal: 370,
      discount_amount: 5,
      total_amount: 365,
      total_cost: 304,
      profit_amount: 61,
      paid_amount: 365,
      credit_amount: 0,
      payment_method: 'cash',
      status: 'completed',
      notes: 'Iib kaash ah',
      created_at: `${today} 09:30:00`,
    },
    {
      id: 2,
      invoice_number: 'INV-20261202-002',
      seller_id: 2,
      customer_id: 3,
      customer_name: 'Ibraahim Yuusuf Xirsi',
      subtotal: 123,
      discount_amount: 0,
      total_amount: 123,
      total_cost: 75.5,
      profit_amount: 47.5,
      paid_amount: 60,
      credit_amount: 63,
      payment_method: 'partial',
      status: 'completed',
      notes: 'Qayb kaash qayb deyn',
      created_at: `${today} 11:15:00`,
    },
  ];
  await db.collection('sales').insertMany(sales);

  const saleItems = [
    { id: 1, sale_id: 1, product_id: 1, product_name: 'Samsung Galaxy A55 5G (128GB)', quantity: 1, purchase_price: 290, selling_price: 345, line_total: 345, line_profit: 55 },
    { id: 2, sale_id: 1, product_id: 9, product_name: 'AirPods Pro 2nd Gen (Tayo Sare)', quantity: 1, purchase_price: 14, selling_price: 25, line_total: 25, line_profit: 11 },
    { id: 3, sale_id: 2, product_id: 2, product_name: 'iPhone 13 Pro OLED Display', quantity: 1, purchase_price: 68, selling_price: 95, line_total: 95, line_profit: 27 },
    { id: 4, sale_id: 2, product_id: 4, product_name: 'Tecno Spark 20 Battery (5000mAh)', quantity: 2, purchase_price: 7.5, selling_price: 14, line_total: 28, line_profit: 13 },
  ];
  await db.collection('sale_items').insertMany(saleItems);

  const debts = [
    {
      id: 1,
      debt_type: 'customer',
      customer_id: 3,
      supplier_id: null,
      sale_id: 2,
      stock_movement_id: null,
      title: 'Deynta Rasiidka INV-20261202-002',
      total_amount: 63,
      paid_amount: 0,
      remaining_amount: 63,
      status: 'unpaid',
      due_date: '',
      notes: 'Hadhaaga iibka shaashadda & beteriga',
      created_by: 2,
      created_at: ts,
      updated_at: ts,
    },
    {
      id: 2,
      debt_type: 'supplier',
      customer_id: null,
      supplier_id: 1,
      sale_id: null,
      stock_movement_id: null,
      title: 'Keenistii Shaashadaha Samsung & iPhone',
      total_amount: 450,
      paid_amount: 200,
      remaining_amount: 250,
      status: 'partial',
      due_date: '',
      notes: 'Lacagta harsan ee shirkadda Al-Noor',
      created_by: 1,
      created_at: ts,
      updated_at: ts,
    },
  ];
  await db.collection('debts').insertMany(debts);

  await db.collection('debt_payments').insertOne({
    id: 1,
    debt_id: 2,
    amount: 200,
    payment_method: 'cash',
    notes: 'Qaybta koowaad ee la bixiyay',
    user_id: 1,
    created_at: ts,
  });

  await db.collection('expenses').insertMany([
    { id: 1, title: 'Kirada Dukaanka Bisha', category: 'Kiro', amount: 120, expense_date: today, notes: 'Kirada dukaanka ee bishan', user_id: 1, created_at: ts },
    { id: 2, title: 'Biilka Korontada & Internet-ka', category: 'Koronto', amount: 35, expense_date: today, notes: 'Korontada dukaanka', user_id: 1, created_at: ts },
  ]);

  await db.collection('activity_logs').insertMany([
    { id: 1, user_id: 1, action: 'Bilowga Nidaamka', entity_type: 'system', entity_id: null, details: 'Nidaamka POS-ka iyo xogta bilowga ah waa la diyaariyay.', created_at: ts },
    { id: 2, user_id: 2, action: 'Iib Cusub', entity_type: 'sale', entity_id: 1, details: 'Waxaa la sameeyay iibka INV-20261202-001 oo dhan $365.00', created_at: ts },
    { id: 3, user_id: 2, action: 'Iib Deyn ah', entity_type: 'sale', entity_id: 2, details: 'Waxaa la sameeyay iibka INV-20261202-002 ($123.00, deyn $63.00)', created_at: ts },
  ]);

  await db.collection('counters').insertMany([
    { _id: 'users', seq: 3 },
    { _id: 'brands', seq: 8 },
    { _id: 'categories', seq: 8 },
    { _id: 'suppliers', seq: 3 },
    { _id: 'customers', seq: 3 },
    { _id: 'products', seq: products.length },
    { _id: 'stock_movements', seq: smId - 1 },
    { _id: 'notifications', seq: notifId - 1 },
    { _id: 'sales', seq: 2 },
    { _id: 'sale_items', seq: 4 },
    { _id: 'debts', seq: 2 },
    { _id: 'debt_payments', seq: 1 },
    { _id: 'expenses', seq: 2 },
    { _id: 'activity_logs', seq: 3 },
    { _id: 'uploads', seq: 0 },
  ]);
}

export async function initDatabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const db = await getDb();
    await ensureIndexes(db);
    await seedInitialData(db);
    return db;
  })();
  return initPromise;
}
