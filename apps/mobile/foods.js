const staples = [
  ["Банан", 89, 1.09, 0.33, 22.84, 118],
  ["Яйцо варёное", 155, 12.6, 10.6, 1.1, 50],
  ["Куриная грудка запечённая", 165, 31, 3.6, 0],
  ["Гречка варёная", 92, 3.4, 0.6, 19.9],
  ["Рис белый варёный", 130, 2.7, 0.3, 28.2],
  ["Овсяные хлопья", 379, 13.2, 6.5, 67.7],
  ["Творог 5%", 121, 16, 5, 3],
  ["Молоко 2,5%", 52, 3, 2.5, 4.7],
  ["Яблоко", 52, 0.3, 0.2, 13.8, 182],
  ["Хлеб цельнозерновой", 247, 13, 3.4, 41, 28],
  ["Авокадо", 160, 2, 14.7, 8.5, 150],
  ["Овсянка на воде", 71, 2.5, 1.5, 12],
  ["Йогурт греческий 2%", 73, 10, 2, 3.9],
  ["Лосось запечённый", 206, 22, 12, 0],
  ["Огурец", 15, 0.7, 0.1, 3.6, 150],
  ["Помидор", 18, 0.9, 0.2, 3.9, 123],
  ["Масло оливковое", 884, 0, 100, 0],
  ["Картофель варёный", 87, 1.9, 0.1, 20],
  ["Сыр чеддер", 403, 23, 33, 3.4, 20],
  ["Кефир 1%", 40, 3, 1, 4],
  ["Миндаль", 579, 21.2, 49.9, 21.6, 1.2],
  ["Апельсин", 47, 0.9, 0.1, 11.8, 131],
  ["Сахар", 387, 0, 0, 100],
  ["Мёд", 304, 0.3, 0, 82.4],
  ["Масло сливочное", 717, 0.9, 81, 0.1],
  ["Кофе чёрный", 1, 0.1, 0, 0, 200],
  ["Макароны варёные", 158, 5.8, 0.9, 30.9],
  ["Клубника", 32, 0.7, 0.3, 7.7],
  ["Голубика", 57, 0.7, 0.3, 14.5],
  ["Груша", 57, 0.4, 0.1, 15.2, 178],
  ["Курица варёная, филе", 153, 29, 4, 0],
  ["Курица запечённая с кожей", 239, 27, 14, 0],
  ["Куриное бедро запечённое", 209, 26, 10.9, 0],
  ["Яйцо сырое", 143, 12.6, 9.5, 0.7, 50],
  ["Яичница", 196, 13.6, 14.8, 0.8],
  ["Омлет с молоком", 154, 10.5, 11.5, 2.1],
  ["Творог 2%", 103, 18, 2, 3.3],
  ["Творог 9%", 159, 16.7, 9, 2],
  ["Сметана 15%", 162, 2.6, 15, 3.6],
  ["Сметана 20%", 206, 2.5, 20, 3.4],
  ["Молоко 3,2%", 60, 3, 3.2, 4.7],
  ["Кефир 2,5%", 53, 3, 2.5, 4],
  ["Ряженка 4%", 67, 2.8, 4, 4.2],
  ["Сыр российский", 363, 24, 29.5, 0.3],
  ["Сырники из творога", 220, 14, 10, 19, 60],
  ["Блины на молоке", 210, 6, 8, 28, 50],
  ["Борщ со сметаной", 60, 3, 3, 5],
  ["Щи из свежей капусты", 37, 2, 1.5, 4],
  ["Пельмени варёные", 220, 10, 11, 20, 15],
  ["Вареники с картофелем", 155, 4, 3, 28, 25],
  ["Плов с говядиной", 195, 7, 9, 21],
  ["Хлеб бородинский", 208, 6.9, 1.3, 40.9, 35],
  ["Батон нарезной", 264, 7.5, 2.9, 51.4, 30],
  ["Лаваш армянский", 275, 9, 1.2, 56],
  ["Каша пшённая на воде", 90, 3, 0.7, 17.5],
  ["Гречка сухая", 343, 13.3, 3.4, 71.5],
  ["Рис белый сухой", 365, 7.1, 0.7, 80],
  ["Говядина отварная", 215, 26, 12, 0],
  ["Индейка филе запечённое", 135, 29, 1.6, 0],
  ["Горбуша запечённая", 153, 24.6, 5.3, 0],
  ["Минтай отварной", 79, 17.6, 1, 0],
  ["Капуста белокочанная", 25, 1.3, 0.1, 5.8],
  ["Капуста квашеная", 19, 0.9, 0.1, 4.3],
  ["Морковь", 41, 0.9, 0.2, 9.6],
  ["Свёкла варёная", 44, 1.7, 0.2, 10],
  ["Лук репчатый", 40, 1.1, 0.1, 9.3],
  ["Картофельное пюре", 106, 2, 4.2, 15],
  ["Масло подсолнечное", 899, 0, 99.9, 0],
  ["Чай чёрный без сахара", 1, 0, 0, 0.3, 200],
  ["Квас хлебный", 27, 0.2, 0, 6.3, 250],
].map(([name, ...a], i) => ({
  id: "s" + i,
  name,
  v: a.slice(0, 4),
  piece: a[4],
}));
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/(\d),(\d)/g, "$1.$2")
    .trim();
const catalog = staples.slice();
const names = staples.map((f) => norm(f.name) + " ");
const data = require("./catalogData");
const byCode = new Map();
let barcodes;
let loading;

// Keep staples and user-created foods available while the web catalog loads.
function extendCatalog(data) {
  if (barcodes) return;
  for (const [code, name, k, p, f, c] of data.foods) {
    const food = { id: "off" + code, code, name, v: [k, p, f, c] };
    catalog.push(food);
    names.push(norm(name) + " " + code);
    byCode.set(key(code), food);
  }
  barcodes = data.barcodes;
}

function loadCatalog() {
  if (barcodes) return Promise.resolve();
  if (!loading) {
    loading = data.load().then(extendCatalog).finally(() => { loading = null; });
  }
  return loading;
}

// UPC-A may arrive as EAN-13 on iOS. Preserve all significant zeroes.
function barcode(value) {
  const code = String(value ?? "").replace(/\s/g, "");
  if (!/^(?:\d{8}|\d{12,14})$/.test(code) || /^0+$/.test(code)) return null;
  let sum = 0;
  for (let i = 0; i < code.length; i++)
    sum += Number(code[code.length - 1 - i]) * (i % 2 ? 3 : 1);
  return sum % 10 === 0 ? code : null;
}
const key = (code) => code.padStart(14, "0");
if (!data.load) extendCatalog(data);
function barcodeName(code) {
  return barcodes?.[key(code)]?.[0] || "";
}
function lookup(code, custom = [], cached = {}) {
  const id = barcode(code);
  if (!id) return;
  const gtin = key(id);
  const hit =
    custom.find((f) => f.barcode && key(String(f.barcode)) === gtin) ||
    byCode.get(gtin) ||
    cached[gtin];
  if (hit) return hit;
  const row = barcodes?.[gtin];
  if (row?.length === 5)
    return { id: "off" + id, code: id, name: row[0], v: row.slice(1) };
}
function search(q, custom = [], limit = 30, cached = {}) {
  if (barcode(q)) {
    const f = lookup(q, custom, cached);
    return f && limit > 0 ? [f] : [];
  }
  const terms = norm(q).split(/\s+/);
  const matches = (s) => terms.every((t) => s.includes(t));
  const result = custom
    .filter((f) => matches(norm(f.name) + " " + (f.barcode || "")))
    .slice(0, limit);
  for (let i = 0; i < catalog.length && result.length < limit; i++)
    if (matches(names[i])) result.push(catalog[i]);
  return result;
}
function sum(items) {
  return items.reduce(
    (total, x) => total.map((n, i) => n + (x.v[i] * x.g) / 100),
    [0, 0, 0, 0],
  );
}
function valid(f) {
  return (
    typeof f?.name === "string" &&
    f.name.trim().length > 0 &&
    f.name.length <= 500 &&
    Array.isArray(f.v) &&
    f.v.length === 4 &&
    f.v.every((n, i) => Number.isFinite(n) && n >= 0 && n <= (i ? 100 : 1000))
  );
}
function grams(n) {
  return Number.isFinite(n) && n > 0 && n <= 100000;
}
module.exports = {
  loadCatalog,
  barcodeName,
  barcode,
  lookup,
  search,
  sum,
  valid,
  grams,
  catalog,
};

// A single, explicit portion. Never infer a unit for a product without a piece weight.
function quick(text, custom = []) {
  let s = norm(text)
    .replace(/^(я )?(съел[аи]? |съесть )/, "")
    .replace(/^(два|две) /, "2 ")
    .replace(/^(один|одно|одна) /, "1 ")
    .replace(/^три /, "3 ")
    .replace(/средн(их|ий|яя|ее) /, "");
  const match =
    s.match(
      /^(\d+(?:[.,]\d+)?)\s*(граммов|грамма|грамм|кг|г|шт\.?|штуки)?\s+(.+)$/,
    ) ||
    s.match(
      /^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(граммов|грамма|грамм|кг|г|шт\.?|штуки)?$/,
    );
  if (!match) return null;
  const first = /^\d/.test(match[1]);
  const [amount, unit, raw] = first
    ? match.slice(1)
    : [match[2], match[3], match[1]];
  const alias = {
    банана: "банан",
    бананов: "банан",
    яйца: "яйцо",
    яиц: "яйцо",
    яблока: "яблоко",
    яблок: "яблоко",
    риса: "рис",
    гречки: "гречка",
    творога: "творог",
  };
  const name = alias[raw] || raw;
  const food =
    [...custom, ...staples].find((f) => norm(f.name) === name) ||
    [...custom, ...staples].find((f) => norm(f.name).startsWith(name + " "));
  if (!food) return null;
  const g =
    numValue(amount) *
    (unit?.startsWith("г") ? 1 : unit === "кг" ? 1000 : food.piece);
  return grams(g) ? { food, g } : null;
}
function numValue(s) {
  return Number(s.replace(",", "."));
}
module.exports.quick = quick;
