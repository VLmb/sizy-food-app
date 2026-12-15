const test = require("node:test");
const assert = require("node:assert/strict");
const { search, quick, sum, catalog, valid } = require("../mobile/foods");
test("catalog and Russian search", () => {
  assert.equal(catalog.length, 14537);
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
test("local catalog codes, names and nutrition", () => {
  assert.equal(new Set(catalog.map((x) => x.id)).size, catalog.length);
  assert(catalog.every(valid));
  assert(search("4607053473537")[0].name.includes("Простоквашино"));
  assert(search("сырники").length > 1);
});
const { monthSummary, monthOffset } = require("./analytics");
test("monthly averages ignore missing dates and include recorded zeroes", () => {
  const x = { g: 100, v: [200, 20, 8, 12], day: "2024-02-29" };
  const result = monthSummary(
    [x, x, { ...x, day: "2024-02-01", g: 0 }, { ...x, day: "2024-03-01" }],
    "2024-02",
  );
  assert.equal(result.count, 2);
  assert.equal(result.cells[3], "2024-02-01");
  assert.deepEqual(result.avg, x.v);
  assert.equal(monthOffset("2026-01", -1), "2025-12");
  assert.equal(monthSummary([], "2026-01").count, 0);
});
test("barcode lookup checks the full GTIN and prefers personal products", () => {
  const { barcode, lookup } = require("./foods");
  assert.equal(barcode("96385074"), "96385074");
  for (const bad of [
    "",
    "00000000",
    "4607053473538",
    "46070534x3537",
    "705347",
  ])
    assert.equal(barcode(bad), null);
  const milk = lookup("4607053473537");
  assert.equal(milk.id, "off4607053473537");
  assert.equal(lookup("04607053473537"), milk);
  assert.equal(lookup("4006381333931"), undefined);
  const own = { name: "Моё молоко", barcode: milk.code };
  assert.deepEqual(search("4 607053 473537", [own]), [own]);
  const upc = { name: "UPC", barcode: "036000291452" };
  assert.equal(lookup("0036000291452", [upc]), upc);
});
