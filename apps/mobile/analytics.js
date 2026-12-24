const { sum } = require("./foods");
const pad = (n) => String(n).padStart(2, "0");
function monthOffset(month, step) {
  const [year, m] = month.split("-").map(Number);
  const d = new Date(year, m - 1 + step, 1, 12);
  return d.getFullYear() + "-" + pad(d.getMonth() + 1);
}
function monthSummary(items, month, today = dateKey(new Date()), excludedDays = {}) {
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
  const { days, recorded, avg } = aggregate(
    items,
    month + "-01",
    month + "-31",
    { ...excludedDays, [today]: true },
  );
  return {
    cells,
    days,
    avg,
    count: recorded.length,
    peak: Math.max(1, ...recorded.map((v) => v[0])),
  };
}

const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const shift = (day, n) => {
  let d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return dateKey(d);
};

function dailyGoals(macros = [140, 75, 220]) {
  const [protein, fat, carbs] = macros;
  return [4 * protein + 9 * fat + 4 * carbs, protein, fat, carbs];
}

function aggregate(items, start, end, excludedDays = {}) {
  const days = {};
  for (const item of items) {
    if (!item.day || item.day < start || item.day > end) continue;
    const values = sum([item]);
    days[item.day] = days[item.day]?.map((n, i) => n + values[i]) || values;
  }
  // Keep the full totals for the calendar cells, including today.
  const recorded = Object.keys(days)
    .filter((day) => !excludedDays[day])
    .map((day) => days[day]);
  const avg = [0, 1, 2, 3].map(
    (i) => recorded.reduce((n, v) => n + v[i], 0) / (recorded.length || 1),
  );
  return { days, recorded, avg };
}

function trends(items, end, length, excludedDays = {}) {
  const included = items.filter((item) => !excludedDays[item.day]);
  const start = shift(end, 1 - length);
  const current = aggregate(included, start, end);
  const previous = aggregate(included, shift(start, -length), shift(start, -1));
  return {
    dates: Array.from({ length }, (_, i) => shift(start, i)),
    days: current.days,
    count: current.recorded.length,
    avg: current.avg,
    previousCount: previous.recorded.length,
    previousAvg: previous.avg,
  };
}
module.exports = {
  monthSummary,
  monthOffset,
  dailyGoals,
  dateKey,
  shift,
  trends,
};
