import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../data/index.js";
import * as c from "../public/js/calc.js";
import { xlsxBytes } from "../public/js/xlsx.js";

test("বিক্রি দাম: ভুল দাম ঢোকে না, লাভ ঠিক", () => {
  for (const x of [0, -1, NaN, Infinity, 1e6, "5", null]) assert.equal(c.cleanPrice(x), null);
  assert.equal(c.cleanPrice(2.50049), 2.5);
  assert.deepEqual(c.margin(2, 3), { gain: 1, rate: 0.5 });
  assert.equal(c.margin(null, 3), null);
  assert.ok(c.margin(3, 2).gain < 0);
});
test("সর্বশেষ কেনা দাম তারিখে সবচেয়ে নতুনটা", () => {
  const ix = c.buildIndex(seed, "SAR");
  for (const [id, l] of ix.buys) { const f = l.filter((b) => b.unit != null); assert.equal(c.lastCost(ix, id), f[0]?.unit ?? null); if (f[0]) assert.ok(f.every((b) => b.date <= f[0].date)); }
});
test("মালের তথ্যে বিক্রি দাম রাখা নেই (শুধু অ্যাপে থাকে)", () => assert.ok(seed.products.every((p) => p.sell === undefined)));
test("xlsx শুরু ও শেষ ঠিক", () => { const b = xlsxBytes([["a", 1]]); assert.equal(b[0], 0x50); assert.equal(b[b.length - 22], 0x50); });
test("নতুন ইনভয়েস আগের কেনা দাম সরায়, পুরোনো তারিখেরটা সরায় না", () => {
  const add = (date, total) => ({ id: "t-" + date, supplier: "arla", date, currency: "SAR", total, lines: [{ product: "mk-fries-1000", units: 10, total }] });
  const cost = (...l) => c.lastCost(c.buildIndex({ ...seed, invoices: [...seed.invoices, ...l] }, "SAR"), "mk-fries-1000");
  assert.equal(cost(add("2027-01-05", 72)), 7.2);
  assert.equal(cost(add("2027-01-05", 72), add("2027-01-02", 50)), 7.2);
  assert.equal(cost(add("2026-01-05", 72)), cost());
});
