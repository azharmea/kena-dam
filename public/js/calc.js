// হিসাবের মূল নিয়ম। সার্ভার, অ্যাপ ও টেস্ট সবাই এই একই ফাইল ব্যবহার করে।

export const FLAGS = ["date-from-photo", "number-missing", "number-blurry", "page-missing", "marks-unclear", "pack-assumed", "size-missing", "supplier-unclear", "got-from-marks", "handwritten", "name-unclear", "date-blurry", "discount-lump"];
const ID = /^[a-z0-9][a-z0-9-]{1,79}$/;
const num = (v, min = 0) => typeof v === "number" && Number.isFinite(v) && v >= min && v < 1e9;
const optNum = (v) => v == null || num(v);
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

export function validDate(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

/** এক পিসের দাম (ছাড় বাদে, ট্যাক্সসহ)। ফ্রি মালের দাম null। */
export const unitPrice = (line) => (line.free || !(line.units > 0) ? null : line.total / line.units);

/** কেজি/লিটার/সংখ্যা প্রতি দাম। ভিন্ন সাইজের মাল তুলনা করার একমাত্র ঠিক উপায়। */
export function basePrice(unit, size) {
  if (unit == null || !size || !(size.v > 0)) return null;
  return size.u === "pc" ? unit / size.v : (unit / size.v) * 1000;
}
export const baseUnit = (size) => (!size ? null : size.u === "g" ? "kg" : size.u === "ml" ? "l" : "pc");

export function validateInvoice(d) {
  if (!d || typeof d !== "object") return "invalid";
  if (!ID.test(d.id || "")) return "id";
  if (!ID.test(d.supplier || "")) return "supplier";
  if (!validDate(d.date)) return "date";
  if (d.due != null && !validDate(d.due)) return "due";
  if (d.number != null && !text(d.number, 60)) return "number";
  if (!/^[A-Z]{3}$/.test(d.currency || "")) return "currency";
  if (![null, undefined, "cash", "credit", "bank", "card"].includes(d.payment)) return "payment";
  if (![d.subtotal, d.discount, d.tax, d.taxRate].every(optNum) || !num(d.total)) return "total";
  if (d.flags && !(Array.isArray(d.flags) && d.flags.every((f) => FLAGS.includes(f)))) return "flags";
  if (!Array.isArray(d.lines) || !d.lines.length || d.lines.length > 500) return "lines";
  for (const l of d.lines) {
    if (!l || !ID.test(l.product || "")) return "line-product";
    if (!num(l.units, 0.001)) return "line-units";
    if (!num(l.total) || (!l.free && l.total === 0)) return "line-total";
    if (l.got != null && !(num(l.got) && l.got <= l.units)) return "line-got";
    if (l.cartons != null) {
      if (!num(l.cartons, 0.001) || !num(l.perCarton, 1)) return "line-carton";
      if (Math.abs(l.cartons * l.perCarton - l.units) > 0.01) return "line-carton";
    }
  }
  return null;
}
export function validateNamed(d, withSize) {
  if (!d || !ID.test(d.id || "") || !d.name || typeof d.name !== "object") return false;
  const names = Object.values(d.name);
  if (!names.length || names.length > 12 || !names.every((x) => text(x, 120))) return false;
  if (!withSize) return true;
  if (d.group != null && !ID.test(d.group)) return false;
  if (d.pack != null && !num(d.pack, 1)) return false;
  return d.size == null || (num(d.size.v, 0.001) && ["g", "ml", "pc"].includes(d.size.u));
}

export const linesTotal = (inv) => inv.lines.reduce((s, l) => s + l.total, 0);
/** হাতে লেখা চিহ্ন অনুযায়ী যে মাল আসেনি, তার দাম (got = যত পিস এসেছে)। */
export const shortValue = (inv) => inv.lines.reduce((s, l) => s + (l.got == null ? 0 : (l.total * (l.units - l.got)) / l.units), 0);
/** মালের যোগফল ও ইনভয়েসের মোট মেলে কি না (হালালার গোলকরণ মেনে)। */
/** discount-lump: কাগজে ছাড় শুধু মোটে, মাল ধরে নয়; তখন লাইনগুলো ছাড়ের আগের দামে (ভ্যাটসহ) থাকে। */
const lump = (inv) => (inv.flags?.includes("discount-lump") ? inv.discount * (1 + (inv.taxRate || 0) / 100) : 0);
export const totalsMatch = (inv) => Math.abs(linesTotal(inv) - lump(inv) - inv.total) <= Math.max(0.05, inv.lines.length * 0.01);

// ---- বিক্রি দাম ----
/** দশমিকের পরে ৩ ঘর পর্যন্ত; ০ বা অসম্ভব দাম হলে null */
export const cleanPrice = (n) => (typeof n === "number" && n > 0 && n < 1e6 ? Math.round(n * 1000) / 1000 || null : null);
/** সবশেষে যত দামে কেনা হয়েছে (ফ্রি মাল বাদ) */
export const lastBuy = (ix, id) => (ix.buys.get(id) || []).find((b) => b.comparable) || null;
export const lastCost = (ix, id) => lastBuy(ix, id)?.unit ?? null;
/** এক পিসে লাভ ও কেনা দামের তুলনায় হার */
export const margin = (cost, sell) => (cost > 0 && sell > 0 ? { gain: Math.round((sell - cost) * 1000) / 1000, rate: sell / cost - 1 } : null);

// ---- বারকোড ----
/** সৌদি কোড (628…) সবসময় ১৩ অঙ্কের; POS-এর মতো শেষ অঙ্ক বাদ থাকলে হিসাব করে বসায় */
const full628 = (c) => (/^628\d{9}$/.test(c) ? c + ((10 - ([...c].reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10)) % 10) : c);
/** বাংলা/আরবি অঙ্ক ইংরেজি করে, ফাঁক বাদ দেয়; ঠিক না হলে null */
export function cleanCode(s) {
  const c = String(s ?? "").replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/\s+/g, "");
  return /^[A-Za-z0-9-]{4,32}$/.test(c) ? full628(c) : null;
}
/** ৮, ১২, ১৩ বা ১৪ অঙ্কের কোডের শেষ অঙ্ক হিসাবে না মিললে true */
export function badCheck(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const d = [...c].reverse().map(Number);
  return d.reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10 !== 0;
}
/** 0628… আর 628… একই কোড */
export const codeKey = (c) => (/^\d+$/.test(c) ? c.replace(/^0+/, "") : c.toUpperCase());
export function findByCode(ix, code) {
  const c = cleanCode(code), k = c && codeKey(c);
  if (!k) return null;
  for (const p of ix.products.values()) if (p.codes?.some((x) => codeKey(x) === k)) return p;
  return null;
}
export const validCodes = (l) => Array.isArray(l) && l.length <= 10 && l.every((x) => typeof x === "string" && cleanCode(x) === x) && new Set(l.map(codeKey)).size === l.length;

/** সব ইনভয়েস থেকে খোঁজা ও তুলনার সূচি বানায়। */
export function buildIndex(data, currency) {
  const suppliers = new Map(data.suppliers.map((s) => [s.id, s]));
  const groups = new Map(data.groups.map((g) => [g.id, g]));
  const products = new Map(data.products.map((p) => [p.id, p]));
  const invoices = [...data.invoices].reverse().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const buys = new Map();
  for (const inv of invoices)
    for (const line of inv.lines) {
      const product = products.get(line.product);
      if (!product) continue;
      const unit = unitPrice(line);
      if (!buys.has(product.id)) buys.set(product.id, []);
      buys.get(product.id).push({
        product, line, inv, unit, date: inv.date, supplier: inv.supplier,
        base: basePrice(unit, product.size), comparable: unit != null && inv.currency === currency && !inv.flags?.includes("discount-lump"),
      });
    }
  return { suppliers, groups, products, invoices, buys, currency };
}

/** প্রতিটি কোম্পানির সর্বশেষ দাম, কম থেকে বেশি। পুরোনো সস্তা দাম দিয়ে যেন ভুল না বোঝায়। */
export function latestBySupplier(ix, productId) {
  const seen = new Map();
  for (const b of ix.buys.get(productId) || []) {
    if (!b.comparable) continue;
    const had = seen.get(b.supplier);
    if (!had || (had.date === b.date && b.unit < had.unit)) seen.set(b.supplier, b);
  }
  return [...seen.values()].sort((a, b) => a.unit - b.unit || (a.date < b.date ? 1 : -1));
}
export const bestBuy = (ix, productId) => latestBySupplier(ix, productId)[0] || null;

/** এক কার্টনের দাম। কার্টনে না কিনলে জানা মাপ থেকে হিসাব হয় (exact: false)। */
export function cartonOf(ix, b) {
  if (!b || b.unit == null) return null;
  const n = b.line.perCarton || (ix.buys.get(b.product.id) || []).find((x) => x.line.perCarton)?.line.perCarton || b.product.pack;
  return n ? { n, price: b.unit * n, exact: !!b.line.cartons } : null;
}

/** একই ধরনের সব মাল (ভিন্ন ব্র্যান্ড/সাইজ), কেজি/লিটার দামে সাজানো। */
export function compareGroup(ix, groupId) {
  if (!groupId) return [];
  const rows = [];
  for (const p of ix.products.values()) {
    if (p.group !== groupId) continue;
    const b = bestBuy(ix, p.id);
    if (b && b.base != null) rows.push(b);
  }
  if (!rows.length) return rows;
  const kinds = {};
  for (const r of rows) (kinds[baseUnit(r.product.size)] ||= []).push(r);
  return Object.values(kinds).sort((a, b) => b.length - a.length)[0].sort((a, b) => a.base - b.base);
}

/** একাধিক কোম্পানির দাম: আগে হুবহু একই মাল, তারপর কাছাকাছি সাইজের একই ধরনের মাল (বড় বোতল বনাম ছোট ক্যান নয়)। */
export function crossSupplier(ix) {
  const out = [];
  for (const g of ix.groups.values()) {
    const rows = [];
    for (const p of ix.products.values()) if (p.group === g.id) rows.push(...latestBySupplier(ix, p.id).filter((b) => b.base != null));
    rows.sort((a, b) => a.base - b.base);
    const pair = (ok) => { for (const [i, first] of rows.entries()) { const other = rows.slice(i + 1).find((r) => r.supplier !== first.supplier && r.product.size.u === first.product.size.u && ok(first.product, r.product)); if (other) return { first, other }; } };
    const near = (a, b) => Math.max(a.size.v, b.size.v) / Math.min(a.size.v, b.size.v) <= 2.5;
    const same = pair((a, b) => a.id === b.id), found = same || pair(near);
    if (found) out.push({ group: g, ...found, same: !!same, save: 1 - found.first.base / found.other.base });
  }
  return out.sort((a, b) => b.same - a.same || b.save - a.save);
}

// ---- খোঁজা ----
export function normalize(s) {
  return String(s).normalize("NFKC").toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/\u09AF\u09BC/g, "\u09DF").replace(/\u09A1\u09BC/g, "\u09DC").replace(/\u09A2\u09BC/g, "\u09DD")
    .replace(/[০-৯]/g, (d) => d.charCodeAt(0) - 0x09e6).replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660)
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
}
const grams = (s) => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
const alike = (a, b) => { const x = grams(a), y = grams(b); let k = 0; for (const g of x) if (y.has(g)) k++; return (2 * k) / (x.size + y.size || 1); };

export function search(ix, query) {
  const q = normalize(query).split(" ").filter(Boolean);
  if (!q.length) return [];
  const hit = /\d{4}/.test(q.join("")) && findByCode(ix, query);
  if (hit) return [hit];
  const docs = [];
  for (const p of ix.products.values()) {
    const g = ix.groups.get(p.group);
    const sup = [...new Set((ix.buys.get(p.id) || []).map((b) => b.supplier))].map((id) => ix.suppliers.get(id)).filter(Boolean);
    const words = normalize([Object.values(p.name), p.brand, p.tags, p.size && `${p.size.v} ${p.size.v}${p.size.u}`, g && Object.values(g.name),
      sup.flatMap((s) => Object.values(s.name))].flat().filter(Boolean).join(" ")).split(" ");
    docs.push({ p, words });
  }
  const exact = docs.map((d) => ({ p: d.p, s: q.reduce((s, t) => {
    if (s < 0) return s;
    if (d.words.some((w) => w.startsWith(t))) return s + 2;
    return t.length > 2 && d.words.some((w) => w.includes(t)) ? s + 1 : -1;
  }, 0) })).filter((r) => r.s > 0);
  const hits = exact.length ? exact : docs.map((d) => ({ p: d.p, s: q.reduce((m, t) => Math.min(m, Math.max(...d.words.map((w) => alike(t, w)))), 1) })).filter((r) => r.s >= 0.5);
  return hits.sort((a, b) => b.s - a.s).map((r) => r.p);
}
