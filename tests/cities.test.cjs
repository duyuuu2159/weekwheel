"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const C = require("../src/cities.js");
const E = require("../src/engine.js");
test("city lookup accepts native and transliterated names", () => {
  assert.equal(C.search("伦敦")[0].zone, "Europe/London");
  assert.equal(C.search("new york")[0].zone, "America/New_York");
  assert.equal(C.search("São paulo")[0].zone, "America/Sao_Paulo");
  assert.equal(C.search("zurich")[0].zone, "Europe/Zurich");
});
test("alternate cities keep their labels when sharing an IANA zone", () => {
  const b = C.search("北京")[0];
  assert.equal(b.zone, "Asia/Shanghai");
  assert.equal(b.alias, true);
  assert.equal(C.search("San Francisco")[0].zh, "旧金山");
});
test("time-zone identifiers and legacy aliases are searchable", () => {
  const a = C.search("Asia/Calcutta")[0];
  assert.equal(E.canonical(a.zone), E.canonical("Asia/Kolkata"));
  assert.equal(C.label("Asia/Calcutta", "en"), C.label("Asia/Kolkata", "en"));
  assert.equal(C.search("Pacific/Apia")[0].zone, "Pacific/Apia");
  assert.equal(C.search("Etc/GMT+8")[0].zone, "Etc/GMT+8");
});
test("unknown and excessive search queries are harmless", () => {
  assert.deepEqual(C.search("Not/A_Real_City"), []);
  assert.deepEqual(C.search("x".repeat(121)), []);
  assert.equal(C.search("", 4).length, 4);
});
test("catalog entries come from working Intl zones", () => {
  const values = C.search("", 1000);
  assert.ok(values.length > 80);
  for (const row of values) {
    assert.ok(E.canonical(row.zone));
    assert.ok(row.en && row.zh);
  }
});
