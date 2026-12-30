// POS-এর মালের তালিকা: শুধু বারকোড ও নাম (দাম নেই)। ইনভয়েস না থাকলেও স্ক্যান বা খুঁজলে মাল চেনায়।
import { cleanCode, codeKey, badCheck, normalize } from "./calc.js";
import { loadNames } from "./api.js";

let list = [], byKey = new Map(), version = "";
export function setNames(d) {
  version = d?.v || "";
  list = (d?.items || []).map(([raw, name, carton]) => ({ raw, name, carton: !!carton, key: raw.replace(/^0+/, ""), words: normalize(name) }));
  byKey = new Map(list.map((x) => [x.key, x]));
}
export const clearNames = () => setNames(null);
/** লগইনের পর পেছনে আনে; একবার এলে ফোনেই থাকে, তালিকা বদলালে তবেই আবার নামে */
export async function syncNames(v) {
  if (!v || v === version) return false;
  try { const d = await loadNames(v); if (d) { setNames(d); return true; } } catch {}
  return false;
}
/** POS-এর নিয়মেই মেলায়: হুবহু, নাহলে শেষ অঙ্ক বাদ দিয়ে (POS-এ শেষ অঙ্কটা রাখা নেই) */
export function posByCode(code) {
  const c = cleanCode(code);
  if (!c || !/^\d{7,14}$/.test(c)) return null;
  const z = c.replace(/^0+/, "");
  return byKey.get(z) || byKey.get(z.slice(0, -1)) || null;
}
const check = (c) => (10 - ([...c].reverse().reduce((s, x, i) => s + x * (i % 2 ? 1 : 3), 0) % 10)) % 10;
/** POS-এর কোড থেকে প্যাকেটের পুরো কোড; নিশ্চিত না হলে null */
export function fullCode(raw) {
  const n = raw.length;
  if (n === 11 && raw.startsWith("628")) return null; // POS-এ এক অঙ্ক কম লেখা
  if (n === 7 || n === 11 || (n === 12 && raw[0] !== "0")) return raw + check(raw);
  return [8, 12, 13].includes(n) && !badCheck(raw) ? raw : null;
}
/** যেসব মাল অ্যাপে আছে (known = তাদের কোডের চাবি) সেগুলো বাদে নাম মিলিয়ে দেয় */
export function posSearch(query, known, max = 30) {
  const q = normalize(query).split(" ").filter(Boolean);
  if (!q.length || q.join("").length < 2) return { hits: [], n: 0 };
  const num = q.join("");
  if (/^\d{7,14}$/.test(num)) { const p = posByCode(num); return p && !known(p) ? { hits: [p], n: 1 } : { hits: [], n: 0 }; }
  const all = list.filter((x) => q.every((w) => x.words.includes(w)) && !known(x))
    .map((x) => ({ x, s: q.filter((w) => (" " + x.words).includes(" " + w)).length * 2 - x.carton })).sort((a, b) => b.s - a.s).map((r) => r.x);
  return { hits: all.slice(0, max), n: all.length };
}
/** অ্যাপের মালের কোডগুলো দিয়ে "এটা আগে থেকেই আছে" যাচাই */
export function knownBy(ix) {
  const s = new Set();
  for (const p of ix.products.values()) for (const c of p.codes || []) { const k = codeKey(c); s.add(k); s.add(k.slice(0, -1)); }
  return (x) => s.has(x.key);
}
const UNIT = [[/^(kg|kilo|كيلو|كجم|كج|ك)$/i, "g", 1000], [/^(l|lt|ltr|liter|litre|لتر|ليتر|ل)$/i, "ml", 1000], [/^(g|gm|gr|جرام|غرام|جم|ج|غ)$/i, "g", 1], [/^(ml|mm|مل)$/i, "ml", 1]];
/** "Kinza Cola 250Ml" → নাম "Kinza Cola", মাপ ২৫০ মিলি। একাধিক মাপ থাকলে কিছু ধরে না। */
export function splitSize(name) {
  const m = [...name.matchAll(/(\d+(?:\.\d+)?)\s*([\p{L}]+)/gu)].map((x) => { const u = UNIT.find(([r]) => r.test(x[2])); return u && { at: x[0], v: Math.round(x[1] * u[2] * 1000) / 1000, u: u[1] }; }).filter((x) => x && x.v > 0);
  if (m.length !== 1 || /\d\s*[*x×]\s*\d/i.test(name)) return { name, size: null };
  return { name: name.replace(m[0].at, " ").replace(/\s+/g, " ").trim() || name, size: { v: m[0].v, u: m[0].u } };
}
