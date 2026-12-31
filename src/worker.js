import { DurableObject } from "cloudflare:workers";
import { seed } from "../data/index.js";
import { details } from "../data/details.js";
import pos from "../data/pos.json" with { type: "json" };
import { validateInvoice, validateNamed, validCodes, codeKey, cleanCode, cleanPrice } from "../public/js/calc.js";
import { cleanScan, PAGES_MAX } from "../public/js/scan.js";
import { readInvoice, ReadError } from "./reader.js";

const COOKIE = "__Host-kd";
const DAY = 86400000;
const SESSION_DAYS = 90;
const enc = new TextEncoder();
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const randomHex = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const seedIds = { invoice: new Set(seed.invoices.map((x) => x.id)), product: new Set(seed.products.map((x) => x.id)) };
/** অ্যাপে বদলানো জিনিস আগের ফাইলের ওপরে বসে; মোছা জিনিস বাদ যায়। */
const merge = (base, own) => { const m = new Map(base.map((x) => [x.id, x])); own.forEach((x) => m.set(x.id, x)); return [...m.values()].filter((x) => !x.deleted); };
const sha = async (s) => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));

async function same(a, b) { // সময় দেখে অনুমান ঠেকাতে হ্যাশ করে তুলনা
  const [x, y] = await Promise.all([sha(String(a)), sha(String(b))]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
// ফোনেই পাসওয়ার্ড একবার শক্ত হ্যাশ হয়ে আসে; আসল পাসওয়ার্ড সার্ভারে কখনো পৌঁছায় না।
async function hashKey(key, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 20000 }, k, 256));
}

/** এক দোকান = এক Vault। পরে নতুন দোকান যোগ হলে প্রত্যেকে নিজের আলাদা ডেটাবেস পাবে। */
export class Vault extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users(username TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, username TEXT NOT NULL, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS attempts(who TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS docs(kind TEXT NOT NULL, id TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY(kind, id));
      CREATE TABLE IF NOT EXISTS scans(id TEXT PRIMARY KEY, at INTEGER NOT NULL, pages INTEGER NOT NULL, status TEXT NOT NULL, result TEXT);
    `);
  }
  meta(k) { return this.sql.exec("SELECT v FROM meta WHERE k=?", k).toArray()[0]?.v; }
  setMeta(k, v) { this.sql.exec("INSERT INTO meta VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v); }
  ready() { return this.sql.exec("SELECT COUNT(*) n FROM users").one().n > 0; }

  tooMany(who) {
    this.sql.exec("DELETE FROM attempts WHERE at<?", Date.now() - 15 * 60000);
    return this.sql.exec("SELECT COUNT(*) n FROM attempts WHERE who=?", who).one().n >= 8;
  }
  failed(who) { this.sql.exec("INSERT INTO attempts VALUES(?,?)", who, Date.now()); }

  async newSession(username) {
    const token = randomHex(32);
    const id = await sha(token);
    this.sql.exec("DELETE FROM sessions WHERE expires<?", Date.now());
    this.sql.exec("INSERT INTO sessions VALUES(?,?,?)", id, username, Date.now() + SESSION_DAYS * DAY);
    return token;
  }
  async who(token) {
    if (!token) return null;
    const row = this.sql.exec("SELECT username FROM sessions WHERE token=? AND expires>?", await sha(token), Date.now()).toArray()[0];
    return row?.username || null;
  }
  async state(token) { return { ready: this.ready(), user: await this.who(token) }; }

  async setup(b, codeOk, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    if (!codeOk) { this.failed(ip); return { error: "bad_code", status: 403 }; }
    const salt = randomHex(16), hash = await hashKey(b.key, salt);
    if (this.ready()) return { error: "already_setup", status: 409 };
    this.sql.exec("INSERT INTO users VALUES(?,?,?)", b.username, salt, hash);
    this.setMeta("shop", b.shop);
    this.setMeta("currency", b.currency);
    return { token: await this.newSession(b.username) };
  }
  async login(b, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    this.failed(ip); // আগে গোনা, যাতে একসঙ্গে অনেক চেষ্টা করেও সীমা এড়ানো না যায়
    const u = this.sql.exec("SELECT * FROM users WHERE username=?", b.username).toArray()[0];
    const got = await hashKey(b.key, u?.salt || "x");
    if (!u || !(await same(got, u.hash))) return { error: "bad_login", status: 401 };
    this.sql.exec("DELETE FROM attempts WHERE who=?", ip);
    return { token: await this.newSession(u.username) };
  }
  async logout(token) { if (token) this.sql.exec("DELETE FROM sessions WHERE token=?", await sha(token)); }
  async password(username, oldKey, newKey, ip) {
    if (this.tooMany(ip)) return { error: "too_many", status: 429 };
    const u = this.sql.exec("SELECT * FROM users WHERE username=?", username).one();
    if (!(await same(await hashKey(oldKey, u.salt), u.hash))) { this.failed(ip); return { error: "bad_login", status: 403 }; }
    const salt = randomHex(16);
    this.sql.exec("UPDATE users SET salt=?, hash=? WHERE username=?", salt, await hashKey(newKey, salt), username);
    this.sql.exec("DELETE FROM sessions"); // অন্য সব ফোন থেকে লগআউট
    return { token: await this.newSession(username) };
  }

  docs(kind) { return this.sql.exec("SELECT doc FROM docs WHERE kind=?", kind).toArray().map((r) => JSON.parse(r.doc)); }
  /** বারকোড আলাদা জমা থাকে, তাই মালের নাম বদলালেও বারকোড হারায় না */
  products() {
    const own = new Map(this.docs("barcode").map((x) => [x.id, x.codes])), sell = new Map(this.docs("price").map((x) => [x.id, x.price]));
    return merge(seed.products, this.docs("product")).map((p) => { const codes = [...new Set((own.get(p.id) ?? seed.barcodes[p.id] ?? []).map((x) => cleanCode(x) || x))]; return { ...p, ...(codes?.length && { codes }), ...(sell.get(p.id) != null && { sell: sell.get(p.id) }) }; });
  }
  /** শুধু মালিকের লেখা দাম; ইনভয়েস বা মালের নাম বদলালে এটা বদলায় না */
  savePrice(id, price) {
    if (!seedIds.product.has(id) && !this.has("product", id)) return { error: "not_found", status: 404 };
    this.put("price", { id, price, at: Date.now() });
    return { ok: true };
  }
  saveCodes(id, codes) {
    const all = this.products();
    if (!all.some((p) => p.id === id)) return { error: "not_found", status: 404 };
    const mine = new Set(codes.map(codeKey));
    if (all.some((p) => p.id !== id && p.codes?.some((x) => mine.has(codeKey(x))))) return { error: "code_taken", status: 409 };
    this.put("barcode", { id, codes });
    return { ok: true };
  }
  data() {
    return {
      shop: this.meta("shop"), currency: this.meta("currency"), details, groups: seed.groups,
      suppliers: merge(seed.suppliers, this.docs("supplier")), products: this.products(), invoices: merge(seed.invoices, this.docs("invoice")),
      scan: { on: !!this.env.ANTHROPIC_API_KEY, used: this.pagesToday(), limit: this.dailyLimit() },
    };
  }

  // ---- ছবি পড়া ----
  dailyLimit() { return Number(this.env.SCAN_DAILY) || 60; }
  pagesToday() { return this.sql.exec("SELECT COALESCE(SUM(pages),0) n FROM scans WHERE at>?", Date.now() - DAY).one().n; }
  /** শুধু POST /api/scan আসে এখানে; বড় ছবি বলে Worker না ছুঁয়ে সোজা পাঠায়। */
  async fetch(req) {
    if (!(await this.who(readCookie(req)))) return json({ error: "login" }, 401);
    if (!this.env.ANTHROPIC_API_KEY) return json({ error: "ai_off" }, 503);
    if (Number(req.headers.get("content-length")) > 14e6) return json({ error: "too_big" }, 413);
    let images;
    try { images = (await req.json()).images; } catch { return json({ error: "invalid" }, 400); }
    if (!Array.isArray(images) || !images.length || images.length > PAGES_MAX || !images.every((x) => typeof x === "string" && x.length > 100 && x.length < 4e6 && x.startsWith("/9j/"))) return json({ error: "invalid" }, 400);
    if (this.pagesToday() + images.length > this.dailyLimit()) return json({ error: "ai_limit" }, 429);
    const id = randomHex(16);
    this.sql.exec("DELETE FROM scans WHERE at<?", Date.now() - 30 * DAY);
    this.sql.exec("INSERT INTO scans VALUES(?,?,?,'running',NULL)", id, Date.now(), images.length);
    this.ctx.waitUntil(this.runScan(id, images));
    return json({ id });
  }
  async runScan(id, images) {
    let status = "failed", result = "ai_failed";
    try {
      const d = this.data(), ids = (l) => new Set(l.map((x) => x.id));
      const clean = cleanScan(await readInvoice(this.env, images, d, d.currency, new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10)), { products: ids(d.products), suppliers: ids(d.suppliers), groups: ids(d.groups) });
      if (clean) { status = "done"; result = JSON.stringify(clean); } else result = "ai_unreadable";
    } catch (e) { if (e instanceof ReadError) result = e.message; else console.error(e); }
    this.sql.exec("UPDATE scans SET status=?, result=? WHERE id=?", status, result, id);
  }
  scanResult(id) {
    const r = this.sql.exec("SELECT * FROM scans WHERE id=?", id).toArray()[0];
    if (!r) return { error: "not_found", status: 404 };
    if (r.status === "running") return Date.now() - r.at > 6 * 60000 ? { state: "failed", error: "ai_failed", status: 502 } : { state: "running" };
    return r.status === "done" ? { state: "done", data: JSON.parse(r.result) } : { error: r.result, status: 502 };
  }
  settings(shop, currency) { this.setMeta("shop", shop); this.setMeta("currency", currency); return { ok: true }; }
  has(kind, id) { return this.sql.exec("SELECT 1 FROM docs WHERE kind=? AND id=?", kind, id).toArray().length > 0; }
  put(kind, d) { this.sql.exec("INSERT INTO docs VALUES(?,?,?) ON CONFLICT(kind,id) DO UPDATE SET doc=excluded.doc", kind, d.id, JSON.stringify(d)); }
  saveProduct(d) {
    if (!seedIds.product.has(d.id) && !this.has("product", d.id)) return { error: "not_found", status: 404 };
    const { codes, sell, ...rest } = d;
    this.put("product", rest);
    return { ok: true };
  }
  save(b) {
    const known = (kind, list, id) => list.some((x) => x.id === id) || this.has(kind, id);
    if (!known("supplier", [...seed.suppliers, ...b.suppliers], b.invoice.supplier)) return { error: "supplier", status: 400 };
    for (const l of b.invoice.lines) if (!known("product", [...seed.products, ...b.products], l.product)) return { error: "line-product", status: 400 };
    this.ctx.storage.transactionSync(() => {
      b.suppliers.forEach((d) => this.put("supplier", d));
      b.products.forEach(({ codes, sell, ...d }) => this.put("product", d));
      this.put("invoice", b.invoice);
    });
    return { ok: true };
  }
  remove(id) {
    if (seedIds.invoice.has(id)) { this.put("invoice", { id, deleted: true }); return { ok: true }; }
    this.sql.exec("DELETE FROM docs WHERE kind='invoice' AND id=?", id);
    return { ok: true };
  }
}

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
const cookie = (token, days = SESSION_DAYS) => ({ "set-cookie": `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${days * 86400}` });
const readCookie = (req) => (req.headers.get("cookie") || "").match(/(?:^|;\s*)__Host-kd=([a-f0-9]{64})/)?.[1] || null;
const isKey = (k) => typeof k === "string" && /^[a-f0-9]{64}$/.test(k);
const isUser = (u) => typeof u === "string" && /^[a-z0-9._-]{3,40}$/.test(u);
const isShop = (s) => typeof s === "string" && s.trim().length > 0 && s.length <= 80;
const isCur = (c) => typeof c === "string" && /^[A-Z]{3}$/.test(c);
const mine = (d) => typeof d?.id === "string" && d.id.startsWith("u-");

async function api(req, env, url) {
  const path = url.pathname.slice(5), m = req.method;
  const vault = env.VAULT.get(env.VAULT.idFromName("main"));
  const token = readCookie(req);
  const ip = req.headers.get("cf-connecting-ip") || "local";
  let b = {};
  if (m !== "GET") {
    if (req.headers.get("origin") !== url.origin) return json({ error: "origin" }, 403);
    if (m === "POST" && path === "scan") return vault.fetch(req);
    const raw = await req.text();
    if (raw.length > 1_000_000) return json({ error: "too_big" }, 413);
    try { b = raw ? JSON.parse(raw) : {}; } catch { return json({ error: "invalid" }, 400); }
    if (!b || typeof b !== "object") return json({ error: "invalid" }, 400);
  }
  const finish = (r) => (r.error ? json({ error: r.error }, r.status) : json({ ok: true }, 200, cookie(r.token)));

  if (m === "GET" && path === "state") return json({ ...(await vault.state(token)), codeSet: (env.SETUP_CODE || "").length >= 8 });
  if (m === "POST" && path === "setup") {
    if ((env.SETUP_CODE || "").length < 8) return json({ error: "no_code" }, 503);
    if (!isUser(b.username) || !isKey(b.key) || !isShop(b.shop) || !isCur(b.currency)) return json({ error: "invalid" }, 400);
    return finish(await vault.setup(b, await same(b.code, env.SETUP_CODE), ip));
  }
  if (m === "POST" && path === "login") {
    if (!isUser(b.username) || !isKey(b.key)) return json({ error: "bad_login" }, 401);
    return finish(await vault.login(b, ip));
  }

  const user = await vault.who(token);
  if (!user) return json({ error: "login" }, 401);

  if (m === "POST" && path === "logout") { await vault.logout(token); return json({ ok: true }, 200, cookie("", 0)); }
  if (m === "POST" && path === "password") {
    if (!isKey(b.oldKey) || !isKey(b.newKey)) return json({ error: "invalid" }, 400);
    return finish(await vault.password(user, b.oldKey, b.newKey, ip));
  }
  if (m === "GET" && path === "data") return json({ user, names: pos.v, ...(await vault.data()) });
  if (m === "GET" && path === "names") return json(pos);
  if (m === "GET" && path.startsWith("scan/")) { const r = await vault.scanResult(path.slice(5)); return json(r, r.status || 200); }
  if (m === "PUT" && path === "prices") {
    if (typeof b.id !== "string" || !(b.price === null || (b.price && cleanPrice(b.price) === b.price))) return json({ error: "price" }, 400);
    const r = await vault.savePrice(b.id, b.price);
    return r.error ? json({ error: r.error }, r.status) : json(r);
  }
  if (m === "PUT" && path === "barcodes") {
    if (typeof b.id !== "string" || !validCodes(b.codes)) return json({ error: "invalid" }, 400);
    const r = await vault.saveCodes(b.id, b.codes);
    return r.error ? json({ error: r.error }, r.status) : json(r);
  }
  if (m === "PUT" && path === "product") {
    if (!validateNamed(b.product, true)) return json({ error: "invalid" }, 400);
    const r = await vault.saveProduct(b.product);
    return json(r, r.status || 200);
  }
  if (m === "PUT" && path === "settings") {
    if (!isShop(b.shop) || !isCur(b.currency)) return json({ error: "invalid" }, 400);
    return json(await vault.settings(b.shop.trim(), b.currency));
  }
  if (m === "PUT" && path === "invoice") {
    const suppliers = b.suppliers || [], products = b.products || [];
    if (!Array.isArray(suppliers) || !Array.isArray(products) || suppliers.length > 1 || products.length > 500) return json({ error: "invalid" }, 400);
    if (!(mine(b.invoice) || seedIds.invoice.has(b.invoice?.id)) || !suppliers.every((s) => mine(s) && validateNamed(s)) || !products.every((p) => mine(p) && validateNamed(p, true))) return json({ error: "invalid" }, 400);
    const bad = validateInvoice(b.invoice);
    if (bad) return json({ error: bad }, 400);
    const r = await vault.save({ invoice: b.invoice, suppliers, products });
    return json(r, r.status || 200);
  }
  if (m === "DELETE" && path.startsWith("invoice/")) return json(await vault.remove(decodeURIComponent(path.slice(8))));
  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try { return await api(req, env, url); }
    catch (e) { console.error(e); return json({ error: "server" }, 500); }
  },
};
