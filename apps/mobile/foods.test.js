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
const { mergeEntries, revise, uploadEntries } = require("./entryEdits");
test("offline revisions preserve identity and rebase edits made during sync", () => {
  const entry = {
    id: "meal",
    name: "Каша",
    day: "2026-01-01",
    g: 100,
    time: 1000,
    v: [100, 2, 4, 14],
  };
  const first = revise(entry, { ...entry, g: 150 }, "first");
  const second = revise(first, { ...first, g: 200 }, "second");
  const snapshot = { items: { meal: first } };
  const current = { items: { meal: second }, removed: {} };
  const upload = uploadEntries(snapshot.items);
  assert.deepEqual(upload.edits, { meal: "meal" });
  assert.equal(upload.items.meal._base, undefined);
  const merged = mergeEntries(snapshot, current, {
    items: upload.items,
    removed: {},
  });
  assert.equal(merged.items.meal._base, "first");
  assert.equal(merged.items.meal.time, 1000);
  assert.equal(merged.items.meal.g, 200);
  const remote = {
    items: { meal: { ...entry, revision: "other" } },
    removed: {},
  };
  const conflict = mergeEntries(snapshot, current, remote);
  assert.equal(conflict.items.meal.g, 100);
  assert.equal(conflict.conflicts.meal.g, 200);
  assert.equal(
    mergeEntries(snapshot, current, { ...remote, removed: { meal: true } })
      .conflicts.meal,
    undefined,
  );
});
test("meal grouping preserves daily nutrition, existing entries and edits", () => {
  const { groupMeals } = require("./meals");
  const base = {
    id: "a",
    name: "Хлеб",
    day: "2026-01-02",
    g: 50,
    v: [250, 8, 2, 50],
  };
  const entries = [
    base,
    { ...base, id: "b", meal: "snack" },
    { ...base, id: "c", meal: "breakfast" },
  ];
  const grouped = groupMeals(entries);
  assert.deepEqual(
    grouped.map((x) => x.id),
    ["breakfast", "snack", "unspecified"],
  );
  assert.deepEqual(sum(grouped.flatMap((group) => group.items)), sum(entries));
  const moved = revise(base, { ...base, meal: "dinner" }, "revision");
  assert.equal(uploadEntries({ a: moved }).items.a.meal, "dinner");
  assert.equal(revise(moved, base, "next").meal, "dinner");
  assert.equal(
    revise(moved, { ...base, meal: "unspecified" }, "clear").meal,
    "unspecified",
  );
});
