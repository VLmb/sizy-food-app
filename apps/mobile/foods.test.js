const test = require("node:test");
const assert = require("node:assert/strict");
const { search, quick, sum, catalog, valid } = require("../mobile/foods");
test("catalog and Russian search", () => {
  assert.equal(catalog.length, 7823);
  assert.equal(search("банан")[0].piece, 118);
  assert(search("курица").length > 5);
  assert(valid(search("Банан")[0]));
});
test("quick portions", () => {
  for (const s of ["два средних банана", "Я съел 2 банана", "банан 2 шт"])
    assert.equal(quick(s).g, 236);
  assert.equal(quick("рис 150 г").g, 150);
  assert.equal(quick("0,2 кг гречки").g, 200);
  assert.equal(quick("2 творога"), null);
  assert.equal(quick("0 бананов"), null);
});
test("recipe yield and total", () => {
  const v = sum([
    { v: [121, 16, 5, 3], g: 200 },
    { v: catalog[0].v, g: 118 },
  ]);
  assert.equal(Math.round(v[0] / 3.18), 109);
});
