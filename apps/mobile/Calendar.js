import React, { useState } from "react";
import { View, Pressable } from "react-native";
import { monthSummary, monthOffset } from "./analytics";

const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
};
export default function Calendar({
  items,
  day,
  today,
  open,
  txt,
  icon,
  summary,
  dark,
  card,
  fg,
  muted,
  patina,
  accent,
}) {
  const [month, change] = useState(day.slice(0, 7));
  const { cells, avg, days, count, peak } = monthSummary(items, month);
  const caption = new Date(month + "-01T12:00:00")
    .toLocaleDateString("ru-RU", { month: "long", year: "numeric" })
    .replace(/ г\.$/, "");
  return (
    <>
      <View style={row}>
        {icon("chevron-left", "Прошлый месяц", () =>
          change(monthOffset(month, -1)),
        )}
        <Pressable onPress={() => change(today.slice(0, 7))}>
          {txt(caption[0].toUpperCase() + caption.slice(1), 19, fg, true)}
        </Pressable>
        {icon("chevron-right", "Следующий месяц", () =>
          change(monthOffset(month, 1)),
        )}
      </View>
      {count
        ? summary(avg, "В среднем за день", "Дней с записями: " + count)
        : txt("В этом месяце пока нет записей", 16, muted)}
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
              const strong = value && value[0] / peak > 0.73;
              const bg = !value
                ? card
                : strong
                  ? dark
                    ? "#316C61"
                    : "#207967"
                  : value[0] / peak > 0.4
                    ? dark
                      ? "#22473F"
                      : "#A6DCCF"
                    : dark
                      ? "#1B3430"
                      : "#DCF2EC";
              const color = strong ? "#fff" : value ? fg : muted;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={
                    date + (value ? ", " + Math.round(value[0]) + " ккал" : "")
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
                    borderColor: accent,
                  }}
                >
                  {txt(Number(date.slice(-2)), 15, color, true)}
                  {value && txt(Math.round(value[0]), 11, color)}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {txt(
        "Под датой указаны ккал. Нажми на день, чтобы открыть дневник.",
        14,
        muted,
        false,
        { lineHeight: 20 },
      )}
    </>
  );
}
