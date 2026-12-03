/* Storage. Production: Upstash Redis (small records) + Vercel Blob (images).
   Local dev without those keys: a JSON file and a folder under .data/ (never use that on Vercel: its disk is wiped). */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { baseUrl } = require('./config');

const DATA = path.join(process.cwd(), '.data');
const useRedis = !!(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
if (process.env.VERCEL && (!useRedis || !useBlob)) console.error('[store] Upstash Redis and Vercel Blob must be connected on Vercel. Falling back to local files, which do not persist.');

/* ---------- key/value ---------- */
let redis = null;
if (useRedis) { const { Redis } = require('@upstash/redis'); redis = Redis.fromEnv(); }

const FILE = path.join(DATA, 'kv.json');
function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { return {}; } }
function persist(db) { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(FILE, JSON.stringify(db)); }
function live(db, k) { const e = db[k]; if (!e) return undefined; if (e.x && e.x < Date.now()) { delete db[k]; return undefined; } return e; }

const kv = {
  async get(k) { if (redis) return redis.get(k); const e = live(load(), k); return e ? e.v : null; },
  async set(k, v, ttlSec) {
    if (redis) return ttlSec ? redis.set(k, v, { ex: ttlSec }) : redis.set(k, v);
    const db = load(); db[k] = { v, x: ttlSec ? Date.now() + ttlSec * 1000 : 0 }; persist(db);
  },
  async del(k) { if (redis) return redis.del(k); const db = load(); delete db[k]; persist(db); },
  /* Atomic counter; the TTL is set when the key is created */
  async incr(k, ttlSec, by = 1) {
    if (redis) { const n = await redis.incrby(k, by); if (n === by && ttlSec) await redis.expire(k, ttlSec); return n; }
    const db = load(); const e = live(db, k); const n = (e ? Number(e.v) : 0) + by;
    db[k] = { v: n, x: e ? e.x : (ttlSec ? Date.now() + ttlSec * 1000 : 0) }; persist(db); return n;
  },
  /* Sets, used as small indexes (photos waiting for cleanup, orders waiting for review) */
  async sadd(k, m) { if (redis) return redis.sadd(k, m); const db = load(); const s = new Set((live(db, k) || { v: [] }).v); s.add(m); db[k] = { v: [...s], x: 0 }; persist(db); },
  async srem(k, m) { if (redis) return redis.srem(k, m); const db = load(); const s = new Set((live(db, k) || { v: [] }).v); s.delete(m); db[k] = { v: [...s], x: 0 }; persist(db); },
  async smembers(k) { if (redis) return redis.smembers(k); return (live(load(), k) || { v: [] }).v; }
};

/* ---------- files ---------- */
/* Files get an unguessable name. Teemill fetches print files by URL, so they must be reachable without a login. */
async function putFile(prefix, buf, contentType) {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/svg+xml': 'svg' }[contentType] || 'bin';
  const name = prefix + '/' + crypto.randomBytes(18).toString('base64url') + '.' + ext;
  if (useBlob) {
    const { put } = require('@vercel/blob');
    const r = await put(name, buf, { access: 'public', contentType, addRandomSuffix: false, cacheControlMaxAge: 3600 });
    return { key: r.url, url: r.url };
  }
  const p = path.join(DATA, 'files', name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, buf);
  return { key: name, url: baseUrl() + '/api/file/' + name };
}
async function getFile(key) {
  if (/^https:\/\//.test(key)) { const r = await fetch(key); if (!r.ok) throw new Error('file ' + r.status); return Buffer.from(await r.arrayBuffer()); }
  return fs.readFileSync(localPath(key));
}
async function delFile(key) {
  if (/^https:\/\//.test(key)) { if (useBlob) { const { del } = require('@vercel/blob'); await del(key); } return; }
  try { fs.unlinkSync(localPath(key)); } catch (e) { /* gone already */ }
}
function localPath(key) {
  const p = path.join(DATA, 'files', key);
  if (!p.startsWith(path.join(DATA, 'files') + path.sep)) throw new Error('bad path');
  return p;
}

const urlFor = (key) => (/^https:\/\//.test(key) ? key : baseUrl() + '/api/file/' + key);
module.exports = { urlFor, kv, putFile, getFile, delFile, localPath, useRedis, useBlob };
