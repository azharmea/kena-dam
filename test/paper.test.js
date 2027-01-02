import test from "node:test"; import assert from "node:assert/strict";
import { seed } from "../data/index.js"; import { buildIndex } from "../public/js/calc.js";
import { details } from "../data/details.js"; import { paperHtml } from "../public/js/paper.js"; import { amount } from "../public/js/i18n.js";
test("ছাপার কাগজে সব মাল, মোট টাকা ও দোকানের নাম থাকে", () => {
  const ix = buildIndex(seed, "SAR");
  for (const i of ix.invoices) {
    const h = paperHtml(ix, "নাসিম <আল আশজার>", i, details);
    assert.equal((h.match(/<td class="nm">/g) || []).length, i.lines.length, i.id);
    assert.ok(h.includes(amount(i.total, i.currency)), i.id); assert.ok(h.includes("নাসিম &lt;আল আশজার&gt;"));
    assert.ok(h.includes(details.shop.vat)); const d = details.suppliers[i.supplier]; if (d?.vat) assert.ok(h.includes(d.vat), i.id);
    assert.ok(!/undefined|NaN|null/.test(h), i.id);
  }
});
test("ভ্যাট, সি.আর. ও কোম্পানির id ঠিক", () => {
  const ids = new Set(seed.suppliers.map((s) => s.id));
  for (const [id, d] of [["shop", details.shop], ...Object.entries(details.suppliers)]) {
    if (id !== "shop") assert.ok(ids.has(id), id);
    if (d.vat) assert.match(d.vat, /^3\d{13}3$/, id); if (d.cr) assert.match(d.cr, /^\d{10}$/, id); if (d.un) assert.match(d.un, /^7\d{9}$/, id);
    assert.ok(d.name.en && d.name.ar && (!d.addr || (d.addr.en && d.addr.ar)), id);
  }
});
test("তথ্য না থাকলেও (পুরোনো জমা ডেটা) কাগজ ছাপে", () => { const ix = buildIndex(seed, "SAR"); assert.ok(!paperHtml(ix, "x", ix.invoices[0]).includes("pd-id")); });
