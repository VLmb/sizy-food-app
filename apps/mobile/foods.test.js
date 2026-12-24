const test = require("node:test");
const assert = require("node:assert/strict");
const { search, quick, sum, catalog, valid } = require("../mobile/foods");
test("catalog and Russian search", () => {
  assert.equal(catalog.length, 14537);
  assert.equal(search("банан")[0].piece, 118);
  assert(search("курица").length > 5);
  assert(valid(search("Банан")[0]));
});
test("extra barcode index has valid unique codes without guessing missing macros", () => {
  const { barcode, lookup, barcodeName } = require("./foods");
  const base = new Set(
    catalog.filter((x) => barcode(x.code)).map((x) => x.code.padStart(14, "0")),
  );
  assert.equal(base.size, 9879);
  let full = 0,
    partial = 0;
  for (const [key, row] of Object.entries(require("./barcodes.json"))) {
    assert(!base.has(key));
    assert.equal(barcode(key), key);
    assert.equal(barcodeName(key), row[0]);
    if (row.length === 1) {
      assert.equal(lookup(key), undefined);
      partial++;
    } else {
      assert(valid(lookup(key)));
      full++;
    }
  }
  assert.deepEqual([full, partial], [6776, 21467]);
  assert.deepEqual(lookup("4600080322106").v, [520, 5, 28, 62]);
});
test("online nutrition requires matching code and complete plausible values", () => {
  const { parseProduct } = require("./offLookup");
  const code = "4600080322106";
  const product = {
    code,
    product_name_ru: "Вафли",
    nutriments: {
      "energy-kcal_100g": 520,
      proteins_100g: 5,
      fat_100g: 28,
      carbohydrates_100g: 62,
    },
  };
  assert.deepEqual(parseProduct(code, { product }).v, [520, 5, 28, 62]);
  assert.equal(parseProduct("4607053473537", { product }), null);
  for (const n of [null, undefined, -4, 99, "5"]) {
    product.nutriments.proteins_100g = n;
    assert.deepEqual(parseProduct(code, { product }), { name: "Вафли" });
  }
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

test("daily target derives energy from three macros", () => {
  const { dailyGoals } = require("./analytics");
  assert.deepEqual(dailyGoals(), [2115, 140, 75, 220]);
  assert.deepEqual(dailyGoals([160, 80, 220]), [2240, 160, 80, 220]);
});

test("trends count recorded dates only and compare disjoint periods across years", () => {
  const { trends } = require("./analytics");
  const entry = (day, g) => ({ day, g, v: [100, 10, 4, 6] });
  const report = trends([
    entry("2025-12-20", 300),
    entry("2025-12-21", 50),
    entry("2025-12-27", 100),
    entry("2025-12-28", 50),
    entry("2025-12-28", 100),
    entry("2026-01-03", 50),
    entry("2026-01-04", 200),
  ], "2026-01-03", 7);
  assert.equal(report.dates[0], "2025-12-28");
  assert.equal(report.count, 2);
  assert.equal(report.days["2026-01-01"], undefined);
  assert.deepEqual(report.avg, [100, 10, 4, 6]);
  assert.equal(report.previousCount, 2);
  assert.deepEqual(report.previousAvg, [75, 7.5, 3, 4.5]);
  const empty = trends([], "2024-03-01", 30);
  assert.equal(empty.count, 0);
  assert.equal(empty.dates[28], "2024-02-29");
});

const { uploadGoals, mergeGoals } = require("./goalSync");

test("local goals seed once and synced devices pull without overwriting", () => {
  const local = { goals: [2115, 140, 75, 220] };
  assert.deepEqual(uploadGoals({}), {});
  assert.deepEqual(uploadGoals(local), { goals: [140, 75, 220], replaceGoals: false });
  const remote = { goals: [160, 80, 220] };
  const saved = mergeGoals(local, local, remote);
  assert.deepEqual(saved, { goals: [2240, 160, 80, 220], goalsPending: false });
  assert.deepEqual(uploadGoals(saved), {});
  assert.deepEqual(mergeGoals({}, {}, remote), saved);
});

test("explicit offline saves survive old servers and edits during sync", () => {
  const local = { goals: [2115, 140, 75, 220], goalsPending: true };
  assert.equal(uploadGoals(local).replaceGoals, true);
  assert.throws(() => mergeGoals(local, local, {}), /Обновите сервер/);
  const newer = { ...local, goals: [2240, 160, 80, 220] };
  assert.deepEqual(mergeGoals(local, newer, uploadGoals(local)), {});
  assert.equal(mergeGoals(newer, newer, uploadGoals(newer)).goalsPending, false);
});

const { layoutTabs } = require("./dockLayout");

test("Food dock keeps a fixed capsule and the indicator covers the active tab", () => {
  const labels = [60, 82, 32];
  for (const limit of [320, 235, 185]) {
    const layouts = labels.map((_, active) =>
      layoutTabs({ labels, active, limit, trailing: true }),
    );
    for (const [index, { area, slots, pill }] of layouts.entries()) {
      assert.equal(area, layouts[0].area);
      assert(area <= limit);
      const { x, width } = slots[index];
      assert.deepEqual(pill, { x, width });
      for (const [i, slot] of slots.entries()) {
        assert(slot.width >= 40);
        assert(slot.x + slot.width <= area + 1e-6);
        if (i) assert(slot.x >= slots[i - 1].x + slots[i - 1].width - 1e-6);
      }
    }
    assert.equal(layouts[1].slots[1].truncated, limit === 185);
  }
});

test("web diary keeps staples during a failed catalog download and retries once", async () => {
  const { readFileSync } = require("node:fs");
  const { runInNewContext } = require("node:vm");
  const sandbox = { module: {}, require(name) {
    assert.equal(name, "./catalogData");
    return { load: async () => {
      if (++requests === 1) throw Error("offline");
      return require("./catalogData");
    } };
  } };
  let requests = 0;
  runInNewContext(readFileSync(__dirname + "/foods.js", "utf8"), sandbox);
  const foods = sandbox.module.exports;
  assert.equal(foods.catalog.length, 70);
  assert.equal(foods.lookup("0633982100026"), undefined);
  await assert.rejects(foods.loadCatalog(), /offline/);
  assert.equal(foods.search("банан")[0].name, "Банан");
  await Promise.all([foods.loadCatalog(), foods.loadCatalog()]);
  assert.equal(requests, 2);
  assert.equal(foods.catalog.length, catalog.length);
  assert.equal(foods.lookup("0633982100026").name, "Арахисовая паста кремовая · American Fresh");
});

test("calendar excludes all of today's meals until local midnight", () => {
  const meal = { day: "2026-12-19", g: 100, v: [200, 20, 8, 12] };
  const items = [meal, meal, { ...meal, day: "2026-12-18", g: 50 }];
  const current = monthSummary(items, "2026-12", meal.day);
  assert.equal(current.count, 1);
  assert.deepEqual(current.avg, [100, 10, 4, 6]);
  assert.deepEqual(current.days[meal.day], [400, 40, 16, 24]);
  assert.equal(current.peak, 100);
  assert.equal(monthSummary([meal], "2026-12", meal.day).count, 0);
  const next = monthSummary(items, "2026-12", "2026-12-20");
  assert.equal(next.count, 2);
  assert.deepEqual(next.avg, [250, 25, 10, 15]);
  assert.deepEqual(monthSummary(items, "2026-12", "2027-01-01").avg, next.avg);
});

test("excluded days keep diary totals but do not affect calendar or either trend period", () => {
  const { trends } = require("./analytics");
  const meal = { day: "2026-12-19", g: 100, v: [200, 20, 8, 12] };
  const items = [
    meal, meal,
    { ...meal, day: "2026-12-18", g: 50 },
    { ...meal, day: "2026-12-12" },
    { ...meal, day: "2026-12-11", g: 25 },
  ];
  const excluded = { "2026-12-19": true, "2026-12-12": true };
  const month = monthSummary(items, "2026-12", "2026-12-20", excluded);
  assert.deepEqual(month.days[meal.day], [400, 40, 16, 24]);
  assert.equal(month.count, 2);
  assert.equal(month.peak, 100);
  assert.deepEqual(month.avg, [75, 7.5, 3, 4.5]);

  const report = trends(items, meal.day, 7, excluded);
  assert.equal(report.count, 1);
  assert.equal(report.previousCount, 1);
  assert.deepEqual(report.avg, [100, 10, 4, 6]);
  assert.deepEqual(report.previousAvg, [50, 5, 2, 3]);
  assert.equal(report.dates.at(-1), meal.day);
  assert.equal(report.days[meal.day], undefined);
  assert.equal(trends(items, meal.day, 7, {}).count, 2);
  assert.deepEqual(trends([meal], meal.day, 7, excluded).avg, [0, 0, 0, 0]);
  assert.equal(monthSummary([meal], "2026-12", "2026-12-20", excluded).count, 0);
});
