import React from "react";
import { View, Text } from "react-native";
import Svg, { Circle } from "react-native-svg";

import Feather from "@expo/vector-icons/Feather";
const row = { flexDirection: "row", alignItems: "center" };
const number = (n) => Math.round(n).toLocaleString("ru-RU");

function Gauge({ ratio, colors }) {
  const length = 2 * Math.PI * 35;
  return (
    <View
      style={{
        width: 76,
        height: 76,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg
        width={76}
        height={76}
        viewBox="0 0 80 80"
        style={{ position: "absolute" }}
      >
        <Circle
          cx={40}
          cy={40}
          r={35}
          strokeWidth={6}
          fill="none"
          stroke={colors.track}
        />
        {ratio > 0 && (
          <Circle
            cx={40}
            cy={40}
            r={35}
            fill="none"
            stroke={colors.accentText}
            strokeWidth={6}
            strokeLinecap="round"
            strokeDasharray={[length, length]}
            strokeDashoffset={length * (1 - Math.min(1, ratio))}
            transform="rotate(-90 40 40)"
          />
        )}
      </Svg>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        style={{
          color: colors.fg,
          fontSize: 16,
          fontFamily: "Manrope800",
          letterSpacing: -0.4,
        }}
      >
        {number(ratio * 100)}%
      </Text>
    </View>
  );
}
export default function Summary({
  values,
  goals,
  colors,
  txt,
  fmt,
  label,
  caption,
}) {
  const { fg, muted } = colors;
  return (
    <View
      style={{
        padding: 19,
        borderRadius: 21,
        backgroundColor: colors.summaryBg,
        gap: 16,
      }}
    >
      {label && (
        <View
          style={{
            ...row,
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: 4,
          }}
        >
          {txt(label, 16, fg, true)}
          {txt(caption, 13, muted)}
        </View>
      )}
      <View style={{ ...row, justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <View
            style={{
              ...row,
              alignItems: "baseline",
              flexWrap: "wrap",
              columnGap: 7,
            }}
          >
            {txt(number(values[0]), 44, fg, true, {
              letterSpacing: -2,
              fontFamily: "Manrope800",
              lineHeight: 54,
            })}
            {txt("ккал", 16, muted, false, { fontFamily: "Manrope600" })}
          </View>
          <View style={{ ...row, gap: 4, flexWrap: "wrap" }}>
            {txt("из " + number(goals[0]) + " ккал за день", 13, muted)}
            {!label && <Feather name="chevron-right" color={muted} size={15} />}
          </View>
        </View>
        <Gauge ratio={values[0] / goals[0]} colors={colors} />
      </View>
      <View style={{ ...row, gap: 16, alignItems: "stretch" }}>
        {["Белки", "Жиры", "Углеводы"].map((name, i) => (
          <View key={name} style={{ flex: 1, gap: 3 }}>
            {txt(name, 13, muted)}
            {txt(fmt(values[i + 1]) + " г", 18, fg, true, {
              letterSpacing: -0.5,
              flex: 1,
            })}
            <MacroBar
              grams={values[i + 1]}
              goal={goals[i + 1]}
              color={colors.macros[i]}
              colors={colors}
            />
          </View>
        ))}
      </View>
    </View>
  );
}

function MacroBar({ grams, goal, color, colors }) {
  // After crossing the target the full width represents the amount eaten.
  const scale = Math.max(grams, goal);
  return (
    <View
      style={{
        height: 4,
        marginTop: 4,
        borderRadius: 4,
        overflow: "hidden",
        flexDirection: "row",
        backgroundColor: colors.track,
      }}
    >
      <View
        style={{
          backgroundColor: color,
          width: (Math.min(grams, goal) / scale) * 100 + "%",
          borderRadius: grams < goal ? 4 : 0,
        }}
      />
      {grams > goal && (
        <View
          testID="macro-excess"
          style={{ flex: 1, backgroundColor: colors.excess }}
        />
      )}
    </View>
  );
}
