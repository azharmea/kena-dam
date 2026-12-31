import test from "node:test"; import assert from "node:assert/strict";
import { seed } from "../data/index.js"; import { buildIndex } from "../public/js/calc.js";
import { paperHtml } from "../public/js/paper.js"; import { amount } from "../public/js/i18n.js";
test("ছাপার কাগজে সব মাল, মোট টাকা ও দোকানের নাম থাকে", () => {
  const ix = buildIndex(seed, "SAR");
  for (const i of ix.invoices) {
    const h = paperHtml(ix, "নাসিম <আল আশজার>", i);
    assert.equal((h.match(/<td class="nm">/g) || []).length, i.lines.length, i.id);
    assert.ok(h.includes(amount(i.total, i.currency)), i.id); assert.ok(h.includes("নাসিম &lt;আল আশজার&gt;"));
    assert.ok(!/undefined|NaN|null/.test(h), i.id);
  }
});
