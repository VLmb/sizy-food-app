import React, { useState } from "react";
import { meals } from "./meals";
import { Pressable, View } from "react-native";
import { sum, grams, valid } from "./foods";
import { longDate } from "./DiaryGestures";
import { version } from "./entryEdits";

export default function EntryEditor({ entry, current, onSave, controls }) {
  const { txt, row, icon, input, btn, power, num, shift, muted, error } =
    controls;
  const [name, rename] = useState(entry.name);
  const [meal, select] = useState(entry.meal || "unspecified");
  const [day, date] = useState(entry.day);
  const [amount, weigh] = useState(String(entry.g));
  const [values, edit] = useState(entry.v.map(String));
  const draft = {
    meal,
    day,
    name: name.trim(),
    g: num(amount),
    v: values.map(num),
  };
  const changed = !current || version(current) !== version(entry);
  const ok = valid(draft) && grams(draft.g);
  return (
    <>
      {input("Название", name, rename)}
      <View style={{ ...row, justifyContent: "space-between" }}>
        {icon("chevron-left", "На день раньше", () => date(shift(day, -1)))}
        {txt(longDate(day), 17, undefined, true)}
        {icon("chevron-right", "На день позже", () => date(shift(day, 1)))}
      </View>
      <View style={{ ...row, flexWrap: "wrap", gap: 6 }}>
        {meals.map((m) => (
          <Pressable
            key={m.id}
            accessibilityRole="button"
            accessibilityState={{ selected: meal === m.id }}
            onPress={() => select(m.id)}
            style={{
              padding: 11,
              borderRadius: 14,
              backgroundColor:
                meal === m.id ? controls.colors.selected : controls.colors.card,
            }}
          >
            {txt(
              m.name,
              15,
              meal === m.id ? controls.colors.accentText : muted,
              meal === m.id,
            )}
          </Pressable>
        ))}
      </View>
      {txt("Масса, г", 15, muted)}
      {input("Масса, г", amount, weigh, true, {
        autoFocus: true,
        selectTextOnFocus: true,
      })}
      {txt("На 100 г", 17, undefined, true)}
      <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
        {["Ккал", "Белки, г", "Жиры, г", "Углеводы, г"].map((label, i) => (
          <View key={label} style={{ width: "48%", gap: 6 }}>
            {txt(label, 14, muted)}
            {input(
              label,
              values[i],
              (t) => edit(values.map((s, j) => (i === j ? t : s))),
              true,
              { selectTextOnFocus: true },
            )}
          </View>
        ))}
      </View>
      {ok && power(sum([draft]))}
      {changed &&
        txt("Запись изменилась или удалена. Откройте её заново.", 16, error)}
      {btn("Сохранить", () => onSave(draft), true, changed || !ok)}
    </>
  );
}
