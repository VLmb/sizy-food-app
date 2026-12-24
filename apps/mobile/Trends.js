import React, { useMemo, useState } from "react";
import { View, Pressable } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { dailyGoals, trends, shift } from "./analytics";

const names = ["Ккал", "Белки", "Жиры", "Углеводы"];
const row = { flexDirection: "row", alignItems: "center", gap: 8 };
const spread = { ...row, justifyContent: "space-between", flexWrap: "wrap" };
const dateLabel = (day) =>
  new Date(day + "T12:00:00")
    .toLocaleDateString("ru-RU", { day: "numeric", month: "short" })
    .replace(/\.$/, "");
const kcal = (value) => value.toLocaleString("ru-RU") + " ккал";

export default function Trends({
  goals,
  colors,
  txt,
  fmt,
  input,
  btn,
  icon,
  items,
  excludedDays,
  end,
  saveGoals,
  openDay,
}) {
  const [draftFields, edit] = useState(null);
  const fields = draftFields ?? goals.slice(1).map(String);
  const [metric, select] = useState(0);
  const [length, resize] = useState(7);
  const [until, setUntil] = useState(end);
  const [day, pick] = useState(end);
  const stats = useMemo(
    () => trends(items, until, length, excludedDays),
    [items, until, length, excludedDays],
  );
  const { dates, days, count, avg, previousAvg, previousCount } = stats;
  const { fg, muted, accentText, track, selected } = colors;
  const color = metric === 0 ? accentText : colors.macros[metric - 1];
  const card = {
    backgroundColor: colors.card,
    borderRadius: 21,
    padding: 16,
    gap: 12,
  };
  const valid = fields.every((v) => /^[0-9]{1,3}$/.test(v) && Number(v) > 0);
  const draft = valid ? dailyGoals(fields.map(Number)) : null;
  const changed = fields.some((v, i) => Number(v) !== goals[i + 1]);
  const unit = metric ? " г" : " ккал";
  const value = (n) =>
    (metric ? fmt(n) : Math.round(n).toLocaleString("ru-RU")) + unit;
  const precision = metric ? 10 : 1;
  const delta =
    Math.round((avg[metric] - previousAvg[metric]) * precision) / precision;
  const target = (draft || goals)[metric];
  const peak = Math.max(target, ...Object.values(days).map((v) => v[metric]));
  const height = (n) => Math.round((n / peak) * 108);
  const emptyLabel = (d) => excludedDays?.[d] ? "День исключён" : "Нет записей";
  const selectedValues = days[day];

  function period(next, size = length) {
    resize(size);
    setUntil(next);
    pick(next);
  }
  function choices(labels, index, change) {
    return (
      <View
        style={{
          ...row,
          backgroundColor: colors.bg,
          borderRadius: 13,
          padding: 3,
          gap: 0,
        }}
      >
        {labels.map((label, i) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: i === index }}
            onPress={() => change(i)}
            style={{
              flex: 1,
              alignItems: "center",
              justifyContent: "center",
              minHeight: 36,
              borderRadius: 10,
              backgroundColor: i === index ? colors.card : "transparent",
            }}
          >
            {txt(label, 13, i === index ? fg : muted, i === index, {
              textAlign: "center",
            })}
          </Pressable>
        ))}
      </View>
    );
  }
  return (
    <>
      <View style={card}>
        <View style={spread}>
          {txt("Цели на день", 18, fg, true)}
          {txt(draft ? kcal(draft[0]) : "— ккал", 19, accentText, true)}
        </View>
        <View style={{ ...row, alignItems: "flex-end" }}>
          {names.slice(1).map((name, i) => {
            const label = name + ", г";
            return (
              <View key={name} style={{ flex: 1, gap: 5 }}>
                {txt(label, 13, muted)}
                {input(
                  label,
                  fields[i],
                  (v) => edit(fields.map((old, j) => (j === i ? v : old))),
                  true,
                  {
                    selectTextOnFocus: true,
                    keyboardType: "number-pad",
                    maxLength: 3,
                    style: {
                      backgroundColor: colors.bg,
                      color: fg,
                      fontFamily: "Manrope700",
                      fontSize: 19,
                      padding: 10,
                      borderRadius: 12,
                      minHeight: 46,
                    },
                  },
                )}
              </View>
            );
          })}
        </View>
        {txt(
          valid
            ? "Белки и углеводы дают 4 ккал на грамм, жиры — 9."
            : "Введите от 1 до 999 г в каждом поле.",
          13,
          valid ? muted : colors.error,
        )}
        {changed && btn("Сохранить", () => saveGoals(draft), true, !valid)}
      </View>
      <View style={card}>
        {choices(
          ["7 дней", "14 дней", "30 дней"],
          [7, 14, 30].indexOf(length),
          (i) => period(until, [7, 14, 30][i]),
        )}
        <View style={{ ...row, justifyContent: "space-between" }}>
          {icon("chevron-left", "Предыдущий период", () =>
            period(shift(until, -length)),
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityHint="Вернуться к исходному периоду"
            onPress={() => period(end)}
            style={{ flex: 1 }}
          >
            {txt(
              dateLabel(dates[0]) +
                " – " +
                dateLabel(until) +
                " " +
                until.slice(0, 4),
              15,
              fg,
              true,
              { textAlign: "center" },
            )}
          </Pressable>
          {until < end ? (
            icon("chevron-right", "Следующий период", () =>
              period(shift(until, length) > end ? end : shift(until, length)),
            )
          ) : (
            <View style={{ width: 44, alignItems: "center" }}>
              <Feather name="chevron-right" color={track} size={22} />
            </View>
          )}
        </View>
        {choices(names, metric, select)}
        <View style={{ gap: 3 }}>
          <View style={spread}>
            {txt("В среднем за день", 13, muted)}
            {txt("Учтено " + count + " из " + length, 13, muted)}
          </View>
          {txt(count ? value(avg[metric]) : dates.some(d => excludedDays?.[d]) ? "Нет данных для расчёта" : "Нет записей", 26, fg, true, {
            letterSpacing: -0.8,
          })}
          {Boolean(count && previousCount) &&
            txt(
              (delta > 0 ? "+" : delta < 0 ? "−" : "") +
                value(Math.abs(delta)) +
                " к прошлому периоду (" +
                previousCount +
                "/" +
                length +
                ")",
              13,
              muted,
            )}
        </View>
        {count > 0 && (
          <>
            <View style={{ ...row, gap: 5 }}>
              <View style={{ width: 18, height: 2, backgroundColor: muted }} />
              {txt(
                (changed && valid ? "Новая цель · " : "Текущая цель · ") +
                  value(target),
                13,
                muted,
              )}
            </View>
            <View style={{ flexDirection: "row", height: 144 }}>
              {dates.map((d, i) => {
                const n = days[d]?.[metric];
                const active = d === day;
                return (
                  <Pressable
                    key={d}
                    accessibilityRole="button"
                    accessibilityLabel={
                      d + ", " + (n == null ? emptyLabel(d) : value(n))
                    }
                    accessibilityState={{ selected: active }}
                    onPress={() => pick(d)}
                    style={{ flex: 1, alignItems: "center" }}
                  >
                    <View
                      style={{
                        height: 120,
                        width: "100%",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        backgroundColor: active ? selected : "transparent",
                        borderRadius: 8,
                      }}
                    >
                      {n == null ? (
                        <View
                          style={{
                            height: 4,
                            width: 4,
                            borderRadius: 2,
                            backgroundColor: colors.border,
                          }}
                        />
                      ) : (
                        <View
                          style={{
                            width: length === 7 ? "60%" : "74%",
                            maxWidth: 30,
                            height: Math.max(2, height(n)),
                            backgroundColor: color,
                            opacity: active ? 1 : 0.62,
                            borderTopLeftRadius: 5,
                            borderTopRightRadius: 5,
                            overflow: "hidden",
                          }}
                        >
                          {n > target && (
                            <View
                              testID="chart-excess"
                              style={{
                                height: height(n) - height(target),
                                backgroundColor: colors.excess,
                              }}
                            />
                          )}
                        </View>
                      )}
                    </View>
                    {(length === 7 ||
                      (i < length - 2 && i % (length === 14 ? 2 : 5) === 0) ||
                      i === length - 1) &&
                      txt(
                        Number(d.slice(-2)),
                        12,
                        active ? fg : muted,
                        active,
                        {
                          position: "absolute",
                          top: 124,
                          width: 26,
                          textAlign: "center",
                        },
                      )}
                  </Pressable>
                );
              })}
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: 0,
                  right: 0,
                  top: 120 - height(target),
                  height: 1,
                  backgroundColor: muted,
                }}
              />
            </View>
            <View style={{ ...row, justifyContent: "space-between" }}>
              {icon("chevron-left", "Выбрать предыдущий день", () =>
                pick(day === dates[0] ? until : shift(day, -1)),
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Открыть день в дневнике"
                onPress={() => openDay(day)}
                style={{ flex: 1, alignItems: "center", gap: 3 }}
              >
                {txt(
                  dateLabel(day) +
                    " · " +
                    (selectedValues
                      ? value(selectedValues[metric])
                      : emptyLabel(day)),
                  15,
                  fg,
                  true,
                )}
                {selectedValues &&
                  txt(
                    Math.round((selectedValues[metric] / target) * 100) +
                      "% цели",
                    13,
                    muted,
                  )}
                {txt("Открыть в дневнике", 13, accentText, true)}
              </Pressable>
              {icon("chevron-right", "Выбрать следующий день", () =>
                pick(day === until ? dates[0] : shift(day, 1)),
              )}
            </View>
          </>
        )}
      </View>
      {txt(
        "В среднее входят дни с записями. Исключить день или вернуть его в расчёт можно в дневнике на этом устройстве.",
        13,
        muted,
      )}
    </>
  );
}
