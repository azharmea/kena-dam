import test from "node:test";
import assert from "node:assert/strict";
import pos from "../data/pos.json" with { type: "json" };
import { seed } from "../data/index.js";
import * as c from "../public/js/calc.js";
import * as n from "../public/js/names.js";
n.setNames(pos);
const ix = c.buildIndex({ ...seed, products: seed.products.map((p) => ({ ...p, codes: seed.barcodes[p.id] })) }, "SAR"), known = n.knownBy(ix);

test("POS তালিকা: শুধু কোড, নাম ও কার্টন চিহ্ন, দাম নেই", () => {
  assert.ok(pos.items.length > 8000);
  const seen = new Set();
  for (const x of pos.items) { assert.ok(x.length === 2 || (x.length === 3 && x[2] === 1)); assert.match(x[0], /^\d{7,14}$/); assert.ok(typeof x[1] === "string" && x[1]); const k = x[0].replace(/^0+/, ""); assert.ok(!seen.has(k), k); seen.add(k); }
});
test("স্ক্যানের পুরো কোডে সব মাল চেনা যায়, আর ঠিক সেটাই", () => {
  assert.match(n.posByCode("6281100081036").name, /لوزين/);
  let bad = 0, none = 0;
  for (const [raw, name] of pos.items) { const f = n.fullCode(raw); if (!f) { none++; continue; } if (n.posByCode(f)?.raw !== raw) bad++; }
  assert.ok(bad <= 1, "ভুল " + bad); console.log("পুরো কোড বানানো যায়নি:", none, "অন্য মালে গেছে:", bad);
  assert.equal(n.posByCode("9999999999994"), null);
});
test("বসানো বারকোড POS-এর একই মালে মেলে; সেগুলো 'ফতুরা নেই' তালিকায় আসে না", () => {
  // মোড়কের ছবি দেখে বসানো কোড, POS-এর তালিকায় এখনো নেই
  const fromLabel = new Set(["6281073210785", "6281073210549", "6287035904389", "6287035904648", "6287035903559"]);
  for (const [id, l] of Object.entries(seed.barcodes)) for (const x of l) { if (fromLabel.has(x)) { assert.equal(n.posByCode(x), null, id); continue; } const p = n.posByCode(x); assert.ok(p, id); assert.ok(known(p), id); assert.ok(!p.carton || id === "deemah-cake-fantasy-box", id + " " + p.name); }
  assert.ok(n.posSearch("lusine", known).n > 0);
  assert.ok(n.posSearch("Kinza Cola", known).hits.every((x) => x.raw !== "628703410001"));
});
test("নাম থেকে মাপ আলাদা", () => {
  assert.deepEqual(n.splitSize("Kinza Cola 250Ml"), { name: "Kinza Cola", size: { v: 250, u: "ml" } });
  assert.deepEqual(n.splitSize("سكر 2 كيلو").size, { v: 2000, u: "g" });
  assert.equal(n.splitSize("Saudia Tomato Past 8*135G").size, null);
  assert.equal(n.splitSize("Water").size, null);
});
