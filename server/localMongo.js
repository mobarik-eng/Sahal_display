import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');
const storePath = path.join(dataDir, 'local_mongo.json');

function clone(val) {
  return val === undefined ? undefined : JSON.parse(JSON.stringify(val));
}

function getByPath(obj, keyPath) {
  const parts = keyPath.split('.');
  let cur = obj;
  for (const p of parts) {
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

function matchesCondition(val, cond) {
  if (cond !== null && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof RegExp)) {
    const keys = Object.keys(cond);
    const isOperatorObj = keys.some((k) => k.startsWith('$'));
    if (isOperatorObj) {
      if ('$eq' in cond && val !== cond.$eq) return false;
      if ('$ne' in cond && val === cond.$ne) return false;
      if ('$in' in cond && !cond.$in.includes(val)) return false;
      if ('$nin' in cond && cond.$nin.includes(val)) return false;
      if ('$gt' in cond && !(val > cond.$gt)) return false;
      if ('$gte' in cond && !(val >= cond.$gte)) return false;
      if ('$lt' in cond && !(val < cond.$lt)) return false;
      if ('$lte' in cond && !(val <= cond.$lte)) return false;
      if ('$regex' in cond) {
        const flags = cond.$options || '';
        const re = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, flags);
        if (!re.test(val == null ? '' : String(val))) return false;
      }
      return true;
    }
  }
  if (cond instanceof RegExp) {
    return cond.test(val == null ? '' : String(val));
  }
  return val === cond;
}

function matchesFilter(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  for (const [key, cond] of Object.entries(filter)) {
    if (key === '$or') {
      if (!Array.isArray(cond) || !cond.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (key === '$and') {
      if (!Array.isArray(cond) || !cond.every((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    const val = getByPath(doc, key);
    if (!matchesCondition(val, cond)) return false;
  }
  return true;
}

function applyUpdate(doc, update = {}) {
  const next = clone(doc);
  if (update.$set) {
    for (const [k, v] of Object.entries(update.$set)) {
      next[k] = clone(v);
    }
  }
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      next[k] = Number(next[k] || 0) + Number(v);
    }
  }
  if (!update.$set && !update.$inc) {
    // Replace fields except _id
    for (const [k, v] of Object.entries(update)) {
      if (!k.startsWith('$')) next[k] = clone(v);
    }
  }
  return next;
}

class LocalCursor {
  constructor(docs) {
    this._docs = docs;
    this._sort = null;
    this._limit = null;
  }

  sort(sortObj) {
    this._sort = sortObj;
    return this;
  }

  limit(n) {
    this._limit = n;
    return this;
  }

  async toArray() {
    let result = this._docs.map(clone);
    if (this._sort) {
      const entries = Object.entries(this._sort);
      result.sort((a, b) => {
        for (const [field, dir] of entries) {
          const av = getByPath(a, field);
          const bv = getByPath(b, field);
          if (av === bv) continue;
          if (av == null) return dir > 0 ? -1 : 1;
          if (bv == null) return dir > 0 ? 1 : -1;
          if (av < bv) return dir > 0 ? -1 : 1;
          if (av > bv) return dir > 0 ? 1 : -1;
        }
        return 0;
      });
    }
    if (typeof this._limit === 'number' && this._limit >= 0) {
      result = result.slice(0, this._limit);
    }
    return result;
  }
}

class LocalCollection {
  constructor(store, name, persistFn) {
    this._store = store;
    this._name = name;
    this._persist = persistFn;
    if (!this._store[name]) this._store[name] = [];
  }

  _rows() {
    if (!this._store[this._name]) this._store[this._name] = [];
    return this._store[this._name];
  }

  async createIndex() {
    return 'ok';
  }

  find(filter = {}) {
    const matched = this._rows().filter((d) => matchesFilter(d, filter));
    return new LocalCursor(matched);
  }

  async findOne(filter = {}) {
    const found = this._rows().find((d) => matchesFilter(d, filter));
    return found ? clone(found) : null;
  }

  async countDocuments(filter = {}) {
    return this._rows().filter((d) => matchesFilter(d, filter)).length;
  }

  async insertOne(doc) {
    const item = clone(doc);
    if (item._id === undefined) {
      item._id = `${this._name}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    }
    this._rows().push(item);
    this._persist();
    return { acknowledged: true, insertedId: item._id };
  }

  async insertMany(docs) {
    const insertedIds = {};
    docs.forEach((doc, idx) => {
      const item = clone(doc);
      if (item._id === undefined) {
        item._id = `${this._name}_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`;
      }
      this._rows().push(item);
      insertedIds[idx] = item._id;
    });
    this._persist();
    return { acknowledged: true, insertedCount: docs.length, insertedIds };
  }

  async updateOne(filter, update, options = {}) {
    const rows = this._rows();
    const idx = rows.findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) {
      if (options.upsert) {
        const base = {};
        for (const [k, v] of Object.entries(filter || {})) {
          if (!k.startsWith('$') && (typeof v !== 'object' || v === null)) {
            base[k] = v;
          }
        }
        const inserted = applyUpdate(base, update);
        if (inserted._id === undefined) {
          inserted._id = `${this._name}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        }
        rows.push(inserted);
        this._persist();
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      }
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
    }
    rows[idx] = applyUpdate(rows[idx], update);
    this._persist();
    return { matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
  }

  async updateMany(filter, update) {
    const rows = this._rows();
    let count = 0;
    for (let i = 0; i < rows.length; i += 1) {
      if (matchesFilter(rows[i], filter)) {
        rows[i] = applyUpdate(rows[i], update);
        count += 1;
      }
    }
    if (count > 0) this._persist();
    return { matchedCount: count, modifiedCount: count };
  }

  async deleteOne(filter) {
    const rows = this._rows();
    const idx = rows.findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) return { deletedCount: 0 };
    rows.splice(idx, 1);
    this._persist();
    return { deletedCount: 1 };
  }

  async deleteMany(filter = {}) {
    const rows = this._rows();
    const kept = rows.filter((d) => !matchesFilter(d, filter));
    const deletedCount = rows.length - kept.length;
    this._store[this._name] = kept;
    if (deletedCount > 0) this._persist();
    return { deletedCount };
  }

  async findOneAndUpdate(filter, update, options = {}) {
    const rows = this._rows();
    const idx = rows.findIndex((d) => matchesFilter(d, filter));
    if (idx === -1) {
      if (!options.upsert) return null;
      const base = {};
      for (const [k, v] of Object.entries(filter || {})) {
        if (!k.startsWith('$') && (typeof v !== 'object' || v === null)) {
          base[k] = v;
        }
      }
      const inserted = applyUpdate(base, update);
      if (inserted._id === undefined) {
        inserted._id = `${this._name}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      }
      rows.push(inserted);
      this._persist();
      return options.returnDocument === 'after' ? clone(inserted) : null;
    }
    const before = clone(rows[idx]);
    rows[idx] = applyUpdate(rows[idx], update);
    this._persist();
    return options.returnDocument === 'after' ? clone(rows[idx]) : before;
  }
}

export function createLocalMongoDb() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  let store = {};
  if (fs.existsSync(storePath)) {
    try {
      store = JSON.parse(fs.readFileSync(storePath, 'utf8'));
    } catch {
      store = {};
    }
  }
  const persist = () => {
    fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
  };
  return {
    collection(name) {
      return new LocalCollection(store, name, persist);
    },
  };
}
