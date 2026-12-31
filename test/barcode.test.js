import test from "node:test";
import assert from "node:assert/strict";
import { seed } from "../data/index.js";
import * as c from "../public/js/calc.js";

test("বারকোড পরিষ্কার ও শেষ অঙ্ক যাচাই", () => {
  assert.equal(c.cleanCode(" ৬২৮ ১০০ "), "628100");
  assert.equal(c.cleanCode("<b>12345"), null);
  assert.equal(c.badCheck("4006381333931"), false);
  assert.equal(c.badCheck("4006381333932"), true);
  assert.equal(c.badCheck("036000291452"), false);
  assert.equal(c.badCheck("12345"), false);
  assert.ok(!c.validCodes(["036000291452", "0036000291452"]));
});
test("বারকোড দিয়ে খোঁজা", () => {
  const ix = c.buildIndex({ ...seed, products: seed.products.map((p, i) => (i === 3 ? { ...p, codes: ["036000291452"] } : p)) }, "SAR");
  assert.equal(c.findByCode(ix, "0036000291452").id, seed.products[3].id);
  assert.deepEqual(c.search(ix, "036000291452").map((p) => p.id), [seed.products[3].id]);
  assert.equal(c.findByCode(ix, "4006381333931"), null);
});
test("ফাইলে বসানো বারকোড ঠিক, এক কোড এক মালেই", () => {
  const ids = new Set(seed.products.map((p) => p.id)), seen = new Map();
  for (const [id, codes] of Object.entries(seed.barcodes)) {
    assert.ok(ids.has(id), id); assert.ok(codes.length && c.validCodes(codes), id);
    for (const x of codes) { const k = c.codeKey(x); assert.ok(!seen.has(k), `${x}: ${id}, ${seen.get(k)}`); seen.set(k, id); }
  }
});
test("৬২৮ কোড ১৩ অঙ্ক, ছোট প্যাকেটে ৮", () => {
  assert.equal(c.cleanCode("628703410001"), "6287034100010");
  assert.equal(c.cleanCode("6287034100010"), "6287034100010");
  assert.equal(c.cleanCode("012000057342"), "012000057342");
  assert.ok(!c.validCodes(["628703410001"]));
  for (const x of Object.values(seed.barcodes).flat()) { assert.ok(!c.badCheck(x), x); if (x.startsWith("628")) assert.ok(x.length === 13 || x.length === 8, x); }
  // ছোট প্যাকেটের আসল EAN-8 কোড যেমন আছে তেমনই থাকে
  assert.equal(c.cleanCode("62810487"), "62810487"); assert.ok(c.validCodes(["62810487"])); assert.ok(c.badCheck("62810488"));
});
