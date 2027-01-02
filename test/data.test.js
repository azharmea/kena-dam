import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { seed } from "../data/index.js";
import { dictionaries as T } from "../public/js/i18n.js";
import * as c from "../public/js/calc.js";

const ix = c.buildIndex(seed, "SAR");
const best = (id) => c.bestBuy(ix, id).unit.toFixed(2);

test("সব ইনভয়েস ফাইল যুক্ত, id আলাদা", () => {
  const files = readdirSync(new URL("../data/invoices", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).sort();
  assert.deepEqual(seed.invoices.map((i) => i.id).sort(), files);
  for (const k of ["suppliers", "groups", "products"]) assert.equal(new Set(seed[k].map((x) => x.id)).size, seed[k].length, k);
});
test("প্রতিটি ইনভয়েস সঠিক ও যোগফল মেলে", () => {
  for (const i of seed.invoices) {
    assert.equal(c.validateInvoice(i), null, i.id);
    assert.ok(c.totalsMatch(i), `${i.id}: ${c.linesTotal(i)} != ${i.total}`);
    assert.ok(ix.suppliers.has(i.supplier));
    for (const l of i.lines) assert.ok(ix.products.has(l.product), l.product);
    if (i.subtotal != null) assert.ok(Math.abs(i.subtotal - i.discount + i.tax - i.total) < 0.03, i.id + " ট্যাক্স/ছাড়");
  }
  for (const g of seed.groups) assert.ok(T.bn["cat_" + g.cat], g.cat);
  for (const p of seed.products) { assert.ok(ix.groups.has(p.group), p.id); assert.ok(c.validateNamed(p, true), p.id); }
});
test("আগে হাতে করা দামের সঙ্গে মেলে", () => {
  assert.equal(best("sunbulah-kunafa-500"), "6.42");
  assert.equal(best("herfy-burger-672"), "19.87");
  assert.equal(best("kinza-cola-250"), "1.23");
  assert.equal(best("alshifa-forest-250"), "30.38");
  assert.equal(c.bestBuy(ix, "kinza-diet-cola-250"), null, "ফ্রি মাল দামের তুলনায় আসবে না");
});
test("ভিন্ন সাইজে কেজির দামে তুলনা", () => {
  const f = c.crossSupplier(ix).find((x) => x.group.id === "fries");
  assert.equal(f.first.product.id, "sunbulah-fries-2500");
  assert.equal(f.first.base.toFixed(2), "6.33");
  assert.equal(f.other.base.toFixed(2), "6.70");
});
test("একই মাল দুই কোম্পানিতে থাকলে আগে, বোতল বনাম ক্যান নয়", () => {
  const x = c.crossSupplier(ix);
  assert.equal(x[0].group.id, "kunafa"); assert.equal(x[0].first.supplier, "sunbulah");
  for (const d of x) assert.ok(d.same || Math.max(d.first.product.size.v, d.other.product.size.v) / Math.min(d.first.product.size.v, d.other.product.size.v) <= 2.5);
});
test("কার্টনের দাম", () => {
  const k = (id) => c.cartonOf(ix, c.bestBuy(ix, id));
  assert.deepEqual([k("coca-2250").n, k("coca-2250").price.toFixed(2), k("coca-2250").exact], [6, "41.00", true]);
  assert.deepEqual([k("sary-honey-500").n, k("sary-honey-500").price.toFixed(2), k("sary-honey-500").exact], [12, "182.86", false]);
  assert.equal(k("toy-slime"), null);
  for (const p of seed.products) if (p.pack) assert.ok(!ix.buys.get(p.id).some((b) => b.line.perCarton), p.id);
});
test("না আসা মালের দাম", () => {
  assert.equal(c.shortValue(seed.invoices.find((i) => i.number === "S-67470")).toFixed(2), "103.50");
  assert.equal(c.validateInvoice({ ...seed.invoices[1], lines: [{ product: "x1", units: 5, got: 6, total: 5 }] }), "line-got");
});
test("কোম্পানির সর্বশেষ দাম ধরা হয়, পুরোনো সস্তা দাম নয়", () => {
  const mk = (id, date, supplier, total, currency = "SAR") => ({ id, supplier, date, currency, total, lines: [{ product: "mk-fries-1000", units: 10, total }] });
  const x = c.buildIndex({ ...seed, invoices: [mk("a1", "2026-01-01", "family", 50), mk("a2", "2026-06-01", "family", 80), mk("a3", "2026-05-01", "sunbulah", 70), mk("a4", "2026-07-01", "aljameel", 1, "BDT")] }, "SAR");
  assert.deepEqual(c.latestBySupplier(x, "mk-fries-1000").map((b) => [b.supplier, b.unit]), [["sunbulah", 7], ["family", 8]]);
});
test("তিন ভাষা, বাংলিশ ও ভুল বানানে খোঁজ", () => {
  const has = (q, id) => assert.ok(c.search(ix, q).some((p) => p.id === id), q);
  has("ফ্রাই", "mk-fries-1000"); has("alu", "mk-fries-1000"); has("fries sunbulah", "sunbulah-fries-2500");
  has("عسل", "sary-honey-70"); has("modhu 250", "sary-honey-250"); has("মধু ২৫০", "sary-honey-250"); has("kinzza cola", "kinza-cola-250"); has("দুধ", "luna-milk-400");
  assert.equal(c.search(ix, "zzzzqqq").length, 0);
});
test("ভুল ইনভয়েস আটকায়", () => {
  const ok = seed.invoices[1], bad = (o) => c.validateInvoice({ ...ok, ...o });
  assert.equal(bad({ date: "2026-02-30" }), "date");
  assert.equal(bad({ total: NaN }), "total");
  assert.equal(bad({ lines: [] }), "lines");
  assert.equal(bad({ lines: [{ product: "x1", units: 5, cartons: 1, perCarton: 6, total: 5 }] }), "line-carton");
});
test("মাল ধরে ছাড় না লেখা ইনভয়েস দামের তুলনায় আসে না", () => {
  const i = seed.invoices.find((x) => x.flags?.includes("discount-lump"));
  assert.ok(c.totalsMatch(i)); assert.ok(!c.totalsMatch({ ...i, flags: [] }));
  assert.equal(c.bestBuy(ix, "tide-auto-5000"), null); assert.ok(ix.buys.get("tide-auto-5000").length);
  assert.equal(c.bestBuy(ix, "pepsi-1000").supplier, "family");
});
