import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../data/index.js";
import { buildIndex } from "../public/js/calc.js";
import { cleanScan, findDuplicate, prompt, SCHEMA } from "../public/js/scan.js";
import { fromScan } from "../public/js/add.js";
const ids = (l) => new Set(l.map((x) => x.id)), known = { products: ids(seed.products), suppliers: ids(seed.suppliers), groups: ids(seed.groups) };
const ix = buildIndex(seed, "SAR");
const line = (o) => ({ product_id: null, name_en: "X", name_bn: null, name_ar: null, brand: null, size_value: 1, size_unit: "pc", group_id: null, cartons: 1, pieces_per_carton: 12, loose_pieces: null, line_total_incl_tax: 10, free: false, received_pieces: null, unsure: false, ...o });
const raw = (o) => ({ supplier_id: "family", supplier_name_en: "Family", supplier_name_ar: null, supplier_name_bn: null, number: "N1", date: "2027-01-05", due: null, payment: "cash", currency: "sar", subtotal: 10, discount: 0, tax: 0, tax_rate: 15, total: 10, handwritten: false, unsure_fields: [], lines: [line()], ...o });
test("অচেনা id, ভুল তারিখ ও আজব সংখ্যা বাদ যায়", () => {
  const r = cleanScan(raw({ supplier_id: "hack", date: "2027-13-40", total: -5, currency: "??", lines: [line({ product_id: "nope" }), line({ product_id: "mk-fries-1000", cartons: 2, pieces_per_carton: null }), line({ line_total_incl_tax: null }), line({ size_value: null })] }), known);
  assert.equal(r.supplier, null); assert.equal(r.date, null); assert.equal(r.total, null); assert.equal(r.currency, null);
  assert.deepEqual(r.lines.map((l) => [l.product, l.check]), [[null, false], ["mk-fries-1000", true], [null, true], [null, true]]);
  assert.equal(cleanScan({ lines: [] }, known), null); assert.equal(cleanScan(null, known), null);
});
test("একই ইনভয়েস দুবার ধরা পড়ে", () => {
  assert.equal(findDuplicate(ix, { supplier: "alraed", number: "4732", date: "2026-01-01", total: 1 }).id, "2026-12-17-alraed-4732");
  assert.equal(findDuplicate(ix, { supplier: "family", number: null, date: "2026-12-24", total: 3438.34 }).number, "S-67248");
  assert.equal(findDuplicate(ix, { supplier: "family", number: "S-1", date: "2027-01-01", total: 5 }), null);
});
test("ফর্মে ঠিকভাবে বসে", () => {
  const s = fromScan(ix, cleanScan(raw({ unsure_fields: ["number"], lines: [line({ product_id: "mk-fries-1000", received_pieces: 0 }), line({ name_bn: "নতুন মাল", unsure: true })] }), known));
  assert.equal(s.currency, "SAR"); assert.deepEqual(s.unsure, ["number"]);
  assert.equal(s.lines[0].product, "mk-fries-1000"); assert.equal(s.lines[0].got, "0"); assert.equal(s.lines[1].names.bn, "নতুন মাল"); assert.equal(s.lines[1].check, true);
});
test("নির্দেশে সব মাল আছে, ছকে অচেনা শব্দ নেই", () => {
  const p = prompt(seed, "SAR", "2027-01-05");
  for (const x of [...seed.products, ...seed.suppliers]) assert.ok(p.includes(x.id + " |"), x.id);
  const ok = new Set(["type", "properties", "required", "additionalProperties", "anyOf", "enum", "items"]);
  (function walk(o) { for (const k in o) { assert.ok(ok.has(k), k); if (k === "properties") Object.values(o[k]).forEach(walk); else if (k === "items") walk(o[k]); else if (k === "anyOf") o[k].forEach(walk); } })(SCHEMA);
});
