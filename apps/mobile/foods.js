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
].map(([name, ...a], i) => ({
  id: "s" + i,
  name,
  v: a.slice(0, 4),
  piece: a[4],
}));
const words =
  "куриц:chicken курин:chicken говя:beef свин:pork индей:turkey барани:lamb утка:duck кревет:shrimp тун:tuna лосос:salmon рыб:fish сыр:cheese молок:milk йогур:yogurt масл:butter банан:banana яблок:apple рис:rice яйц:egg хлеб:bread карто:potato морков:carrot огур:cucumber помидор:tomato томат:tomato перец:pepper лук:onion капуст:cabbage гриб:mushroom горох:peas фасол:beans чечев:lentil греч:buckwheat овся:oat грец:walnut орех:nut арахис:peanut шоколад:chocolate сахар:sugar печень:cookie коф:coffee чай:tea сок:juice пиво:beer вино:wine пицц:pizza суп:soup салат:salad малин:raspberr клубник:strawberr апельс:orange виноград:grape манго:mango ананас:pineapple арбуз:watermelon груш:pear персик:peach лимон:lemon авокад:avocado кукуруз:corn варен:cooked сыро:raw жарен:fried груд:breast"
    .split(" ")
    .map((x) => x.split(":"));
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").trim();
const catalog = staples.concat(
  require("./usda.json").map(([name, k, p, f, c, id]) => ({
    name,
    id: "u" + id,
    v: [k, p, f, c],
  })),
);
function search(q, custom = [], limit = 30) {
  const terms = norm(q)
    .split(/\s+/)
    .map((t) => [t, words.find(([a]) => t.startsWith(a))?.[1] || t]);
  const result = [];
  for (const food of [...custom, ...catalog]) {
    const name = norm(food.name);
    if (terms.every(([t, en]) => name.includes(t) || name.includes(en)))
      result.push(food);
    if (result.length === limit) break;
  }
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
module.exports = { search, sum, valid, grams, catalog };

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
