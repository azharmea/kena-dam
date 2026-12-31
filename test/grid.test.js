import test from "node:test"; import assert from "node:assert/strict";
import { COLS, SCALE, cleanCols, cleanScale, moveEdge } from "../public/js/grid.js";
const sum = (a) => a.reduce((x, y) => x + y, 0), min = [80, 40, 50, 50, 50];
test("ঘর টানলে মোট চওড়া একই থাকে, সীমার নিচে নামে না", () => {
  const px = [400, 150, 100, 100, 100];
  for (const d of [-900, -60, 0, 33, 900]) for (let i = 0; i < 4; i++) { const r = moveEdge(px, i, d, min); assert.equal(sum(r), sum(px)); r.forEach((v, k) => assert.ok(v >= min[k])); }
  assert.deepEqual(moveEdge(px, 0, 50, min), [450, 100, 100, 100, 100]);
  assert.deepEqual(moveEdge([90, 40, 50, 50, 90], 0, 60, min), [130, 40, 50, 50, 50]);
});
test("জমা রাখা মাপ নষ্ট হলে আগের মাপ", () => {
  for (const bad of [null, "x", [1, 2], [1, 2, 3, 4, "5"], [1, 2, 3, 4, -5], [1, 2, 3, 4, NaN]]) assert.equal(cleanCols(bad), COLS);
  assert.deepEqual(cleanCols([5, 4, 3, 2, 1]), [5, 4, 3, 2, 1]);
  assert.equal(cleanScale(null), 100); assert.equal(cleanScale("abc"), 100); assert.equal(cleanScale("999"), SCALE.max); assert.equal(cleanScale("125"), 125);
});
