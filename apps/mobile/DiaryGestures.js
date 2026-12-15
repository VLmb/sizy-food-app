import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  ScrollView,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { meals } from "./meals";
import Feather from "@expo/vector-icons/Feather";

const native = Platform.OS !== "web";
export const longDate = (key) =>
  new Date(key + "T12:00:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

// Claim deliberate horizontal drags before a calendar cell handles the touch.
// Vertical drags stay with ScrollView, including on long diary days.
export function useDateSwipe(move, reduced) {
  const x = useRef(new Animated.Value(0)).current;
  const enabled = !!move;
  useEffect(() => {
    if (!enabled || reduced) x.setValue(0);
  }, [enabled, reduced, x]);
  const responder = useMemo(() => {
    const settle = () =>
      Animated.spring(x, {
        toValue: 0,
        stiffness: 320,
        damping: 32,
        overshootClamping: true,
        useNativeDriver: native,
      }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        g.numberActiveTouches === 1 &&
        Math.abs(g.dx) > 12 &&
        Math.abs(g.dx) > 1.6 * Math.abs(g.dy),
      onPanResponderMove: (_, { dx }) => {
        if (!reduced) x.setValue(Math.max(-70, Math.min(70, dx * 0.45)));
      },
      onPanResponderRelease: (_, { dx, dy, vx }) => {
        if (
          Math.abs(dx) > 1.3 * Math.abs(dy) &&
          (Math.abs(dx) >= 48 || (Math.abs(dx) > 24 && Math.abs(vx) > 0.55))
        ) {
          move(dx < 0 ? 1 : -1);
          if (!reduced) x.setValue(dx < 0 ? 56 : -56);
        }
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [x, move, reduced]);
  return { handlers: enabled ? responder.panHandlers : {}, x };
}

export function MealSheet({ day, today, colors, reduced, onClose }) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(1)).current;
  const shade = useRef(new Animated.Value(0)).current;
  const [target, select] = useState(day);
  const [height, setHeight] = useState(440);
  const closing = useRef(false);
  useEffect(() => {
    const animation = Animated.parallel([
      Animated.timing(shade, {
        toValue: 1,
        duration: reduced ? 120 : 160,
        useNativeDriver: native,
      }),
      Animated.timing(slide, {
        toValue: 0,
        duration: reduced ? 120 : 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: native,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [reduced, shade, slide]);
  function close(target) {
    if (closing.current) return;
    closing.current = true;
    const out = {
      duration: reduced ? 120 : 180,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: native,
    };
    Animated.parallel([
      Animated.timing(slide, { ...out, toValue: 1 }),
      Animated.timing(shade, { ...out, toValue: 0 }),
    ]).start(() => onClose(target));
  }
  const reset = () =>
    Animated.spring(slide, {
      toValue: 0,
      stiffness: 320,
      damping: 32,
      overshootClamping: true,
      useNativeDriver: native,
    }).start();
  const pan = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, g) =>
      g.dy > 10 && g.dy > Math.abs(g.dx),
    onPanResponderMove: (_, g) => {
      if (!reduced && !closing.current)
        slide.setValue(Math.max(0, g.dy / height));
    },
    onPanResponderRelease: (_, g) =>
      g.dy > 0 && (g.dy >= height * 0.3 || g.vy >= 0.9) ? close() : reset(),
    onPanResponderTerminate: reset,
  });
  return (
    <Modal transparent animationType="none" onRequestClose={() => close()}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,.42)", opacity: shade },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            accessibilityRole="button"
            accessibilityLabel="Закрыть меню"
            onPress={() => close()}
          />
        </Animated.View>
        <Animated.View
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 540,
            maxHeight: "95%",
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(16, insets.bottom),
            backgroundColor: colors.dock,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            gap: 4,

            ...(reduced
              ? { opacity: shade }
              : {
                  transform: [
                    {
                      translateY: slide.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, height],
                      }),
                    },
                  ],
                }),
          }}
        >
          <View
            {...pan.panHandlers}
            style={{
              paddingBottom: 12,
              gap: 16,
              ...(!native && { touchAction: "none" }),
            }}
          >
            <View
              style={{
                alignSelf: "center",
                height: 4,
                width: 36,
                borderRadius: 2,
                backgroundColor: colors.muted,
                opacity: 0.45,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{ color: colors.fg, fontSize: 23, fontWeight: "700" }}
              >
                Добавить еду
              </Text>
              <Pressable
                onPress={() => close()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Закрыть"
              >
                <Feather name="x" size={22} color={colors.muted} />
              </Pressable>
            </View>
          </View>
          <ScrollView contentContainerStyle={{ gap: 12 }} bounces={false}>
            {day !== today && (
              <View style={{ flexDirection: "row", gap: 6 }}>
                {[day, today].map((key) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: target === key }}
                    onPress={() => select(key)}
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      alignItems: "center",
                      borderRadius: 12,
                      backgroundColor:
                        target === key ? colors.selected : colors.card,
                    }}
                  >
                    <Text
                      style={{
                        fontWeight: "600",
                        color:
                          target === key ? colors.accentText : colors.muted,
                        fontSize: 16,
                      }}
                    >
                      {key === today ? "Сегодня" : longDate(key)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Pressable
              accessibilityLabel="Добавить продукт"
              accessibilityRole="button"
              onPress={() => close({ day: target, meal: null })}
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.selected : colors.summaryBg,
                borderRadius: 17,
                padding: 16,
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
              })}
            >
              <Feather name="search" color={colors.accentText} size={23} />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  style={{ fontSize: 17, fontWeight: "700", color: colors.fg }}
                >
                  Добавить продукт
                </Text>
                <Text style={{ fontSize: 14, color: colors.muted }}>
                  Поиск или «2 банана»
                </Text>
              </View>
              <Feather
                name="chevron-right"
                size={20}
                color={colors.accentText}
              />
            </Pressable>
            <Text style={{ fontSize: 15, color: colors.muted, marginTop: 6 }}>
              По приёму пищи
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                rowGap: 10,
              }}
            >
              {meals.slice(0, 4).map(({ id, name, icon }) => (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={name}
                  onPress={() => close({ day: target, meal: id })}
                  style={({ pressed }) => ({
                    width: "48.5%",
                    gap: 14,
                    padding: 16,
                    borderRadius: 17,
                    backgroundColor: pressed ? colors.selected : colors.card,
                  })}
                >
                  <Feather name={icon} color={colors.accentText} size={23} />
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "600",
                      color: colors.fg,
                    }}
                  >
                    {name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
