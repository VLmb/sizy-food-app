const { sum } = require("./foods");
const pad = (n) => String(n).padStart(2, "0");
function monthOffset(month, step) {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(year, m - 1 + step, 1, 12);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1);
}
function monthSummary(items, month) {
  const [year, m] = month.split("-").map(Number);
  const offset = (new Date(year, m - 1, 1, 12).getDay() + 6) % 7;
  const count = new Date(year, m, 0, 12).getDate();
  const cells = Array.from(
    { length: Math.ceil((offset + count) / 7) * 7 },
    (_, i) =>
      i >= offset && i < offset + count
        ? month + "-" + pad(i - offset + 1)
        : null,
  );
  const days = {};
  for (const x of items) {
    if (!x.day.startsWith(month + "-")) continue;
    const values = sum([x]);
    days[x.day] = days[x.day]?.map((n, i) => n + values[i]) || values;
  }
  const recorded = Object.values(days);
  const avg = [0, 1, 2, 3].map(
    (i) => recorded.reduce((n, v) => n + v[i], 0) / (recorded.length || 1),
  );
  return {
    cells,
    days,
    avg,
    count: recorded.length,
    peak: Math.max(1, ...recorded.map((v) => v[0])),
  };
}
module.exports = { monthSummary, monthOffset };
