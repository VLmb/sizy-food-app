import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { sum } from "./foods";

const products = new Intl.PluralRules("ru");
const words = { one: "продукт", few: "продукта", many: "продуктов" };
const row = { flexDirection: "row", alignItems: "center" };
const numbers = { fontFamily: "Manrope500", fontVariant: ["tabular-nums"] };
const pressedStyle = ({ pressed }) => ({ opacity: pressed ? 0.62 : 1 });

function Contents({ reduced, children }) {
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: reduced ? 0 : 175,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [progress, reduced]);
  return (
    <Animated.View
      style={{
        opacity: progress,
        transform: [
          {
            translateY: progress.interpolate({
              inputRange: [0, 1],
              outputRange: [-5, 0],
            }),
          },
        ],
      }}
    >
      {children}
    </Animated.View>
  );
}

export default function MealCard({
  group,
  open,
  onToggle,
  onAdd,
  onEdit,
  onRemove,
  colors,
  reduced,
  fmt,
  details,
}) {
  const { items, name, id } = group;
  const { fg, muted, accentText, card, border, selected } = colors;
  const total = sum(items);
  const count = items.length + " " + words[products.select(items.length)];
  const addLabel =
    id === "unspecified"
      ? "Добавить без категории"
      : "Добавить в " + name.toLowerCase();
  const divider = { borderTopWidth: 1, borderTopColor: border };
  return (
    <View
      style={{ backgroundColor: card, borderRadius: 20, paddingHorizontal: 15 }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={
          name +
          ", " +
          count +
          ", " +
          Math.round(total[0]) +
          " ккал, " +
          details(total)
        }
        onPress={onToggle}
        style={(state) => ({
          ...pressedStyle(state),
          ...row,
          gap: 11,
          minHeight: 80,
          paddingVertical: 14,
        })}
      >
        <View
          style={{
            ...row,
            justifyContent: "center",
            width: 43,
            height: 43,
            borderRadius: 15,
            backgroundColor: selected,
          }}
        >
          <Feather
            name={id === "unspecified" ? "list" : group.icon}
            size={22}
            color={accentText}
          />
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          <Text
            style={{
              color: fg,
              fontSize: 16,
              fontFamily: "Manrope700",
              letterSpacing: -0.25,
            }}
          >
            {name}
          </Text>
          <View style={{ ...row, flexWrap: "wrap", columnGap: 10 }}>
            {["Б", "Ж", "У"].map((label, i) => (
              <Text
                key={label}
                style={{ ...numbers, fontSize: 12, color: muted }}
              >
                {label}{" "}
                <Text style={{ fontFamily: "Manrope600", color: fg }}>
                  {fmt(total[i + 1])}
                </Text>
              </Text>
            ))}
          </View>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text
            style={{
              ...numbers,
              color: fg,
              fontSize: 16,
              fontFamily: "Manrope700",
            }}
          >
            {Math.round(total[0])}
          </Text>
          <Text
            style={{ fontSize: 12, color: muted, fontFamily: "Manrope500" }}
          >
            ккал
          </Text>
        </View>
        <Feather
          name={open ? "chevron-up" : "chevron-down"}
          size={17}
          color={muted}
        />
      </Pressable>
      {open && (
        <Contents reduced={reduced}>
          {items.map((x) => {
            const portion = sum([x]);
            return (
              <View key={x.id} style={{ ...row, ...divider }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Изменить " + x.name}
                  onPress={() => onEdit(x)}
                  style={(state) => ({
                    ...pressedStyle(state),
                    flex: 1,
                    paddingVertical: 14,
                    gap: 6,
                  })}
                >
                  <View style={{ ...row, gap: 6 }}>
                    <Text
                      style={{
                        flex: 1,
                        color: fg,
                        fontFamily: "Manrope600",
                        fontSize: 16,
                      }}
                    >
                      {x.name}
                    </Text>
                    <Text style={{ ...numbers, fontSize: 15, color: fg }}>
                      {Math.round(portion[0])} ккал
                    </Text>
                  </View>
                  <View style={{ ...row, gap: 12, flexWrap: "wrap" }}>
                    <Text style={{ ...numbers, fontSize: 14, color: muted }}>
                      {fmt(x.g)} г
                    </Text>
                    <Text
                      style={{ ...numbers, fontSize: 14, color: accentText }}
                    >
                      {details(portion)}
                    </Text>
                  </View>
                  {x.source && (
                    <Text style={{ fontSize: 13, color: muted }}>
                      {x.estimated ? "Оценка ChatGPT" : "ChatGPT"}
                    </Text>
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Удалить " + x.name}
                  onPress={() => onRemove(x)}
                  style={(state) => ({
                    ...pressedStyle(state),
                    padding: 12,
                    marginRight: -10,
                  })}
                >
                  <Feather name="x" size={19} color={muted} />
                </Pressable>
              </View>
            );
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={addLabel}
            onPress={onAdd}
            style={(state) => ({
              ...pressedStyle(state),
              ...row,
              ...divider,
              gap: 7,
              justifyContent: "center",
              paddingVertical: 15,
            })}
          >
            <Feather name="plus" size={19} color={accentText} />
            <Text
              style={{
                fontSize: 16,
                fontFamily: "Manrope600",
                color: accentText,
              }}
            >
              Добавить продукт
            </Text>
          </Pressable>
        </Contents>
      )}
    </View>
  );
}
