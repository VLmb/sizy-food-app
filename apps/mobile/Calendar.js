import { palette } from "./theme";
import React from "react";
import { View, Pressable } from "react-native";
import { monthSummary } from "./analytics";

const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
};
export default function Calendar({
  items,
  excludedDays = {},
  month,
  change,
  turn,
  today,
  open,
  txt,
  icon,
  summary,
  openGoals,
  dark,
  card,
  fg,
  muted,
  accentText,
}) {
  const { heat } = palette(dark);
  const { cells, avg, days, count, peak } = monthSummary(items, month, today, excludedDays);
  const pendingToday = days[today] && !excludedDays[today];
  const hasExcluded = cells.some((date) => date && excludedDays[date]);
  const caption = new Date(month + "-01T12:00:00")
    .toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
    .replace(/ г\.$/, "");
  return (
    <>
      <View style={row}>
        {icon("chevron-left", "Прошлый месяц", () => turn(-1))}
        <Pressable onPress={() => change(today.slice(0, 7))}>
          {txt(caption[0].toUpperCase() + caption.slice(1), 19, fg, true)}
        </Pressable>
        {icon("chevron-right", "Следующий месяц", () => turn(1))}
      </View>
      {count ? (
        summary(avg, "В среднем за день", pendingToday
          ? "Дней без учёта сегодняшнего: " + count
          : "Учтено дней: " + count)
      ) : pendingToday ? (
        <Pressable accessibilityRole="button" onPress={openGoals} testID="monthly-summary">
          {txt("Сегодняшние записи войдут в среднее завтра.", 16, muted)}
          {txt("Открыть статистику", 16, accentText, true)}
        </Pressable>
      ) : (
        txt(Object.keys(days).length ? "Все дни с записями исключены из статистики" : "В этом месяце пока нет записей", 16, muted)
      )}
      <View style={{ gap: 5, marginTop: 8 }}>
        <View style={{ ...row, marginBottom: 6 }}>
          {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((label) => (
            <View key={label} style={{ flex: 1, alignItems: "center" }}>
              {txt(label, 13, muted, true)}
            </View>
          ))}
        </View>
        {Array.from({ length: cells.length / 7 }, (_, week) => (
          <View key={week} style={{ ...row, gap: 4 }}>
            {cells.slice(week * 7, week * 7 + 7).map((date, i) => {
              if (!date) return <View key={i} style={{ flex: 1 }} />;
              const value = days[date];
              const excluded = excludedDays[date];
              const strong = !excluded && value && value[0] / peak > 0.73;
              const bg = excluded || !value
                ? card
                : heat[strong ? 2 : value[0] / peak > 0.4 ? 1 : 0];
              const color = excluded ? muted : strong ? "#fff" : value ? fg : muted;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={
                    date + (value ? ", " + Math.round(value[0]) + " ккал" : "") +
                    (excluded ? ", исключён из статистики" : "")
                  }
                  onPress={() => open(date)}
                  style={{
                    flex: 1,
                    minHeight: 54,
                    borderRadius: 11,
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: bg,
                    borderWidth: date === today ? 2 : 0,
                    borderColor: accentText,
                  }}
                >
                  {txt(Number(date.slice(-2)), 15, color, true)}
                  {excluded ? txt("—", 11, muted) : value && txt(Math.round(value[0]), 11, color)}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {txt(
        "Под датой указаны ккал. " +
          (hasExcluded ? "Прочерк означает, что день исключён из статистики. " : "") +
          "Нажми на день, чтобы открыть дневник.",
        14,
        muted,
        false,
        { lineHeight: 20 },
      )}
    </>
  );
}
