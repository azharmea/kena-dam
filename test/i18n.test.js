import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dictionaries as T } from "../public/js/i18n.js";
import { FLAGS } from "../public/js/calc.js";
test("তিন ভাষায় সব লেখা আছে ও ঘরগুলো মেলে", () => {
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const l of ["en", "ar"]) {
    assert.deepEqual(Object.keys(T[l]).sort(), Object.keys(T.bn).sort());
    for (const k in T.bn) assert.equal(ph(T[l][k]), ph(T.bn[k]), l + ":" + k);
  }
  for (const f of FLAGS) assert.ok(T.bn["f_" + f]);
  for (const f of readdirSync("public/js")) for (const m of readFileSync("public/js/" + f, "utf8").matchAll(/\bt\("(\w+)"/g)) if (!m[1].endsWith("_")) assert.ok(T.bn[m[1]], f + ": " + m[1]);
});
