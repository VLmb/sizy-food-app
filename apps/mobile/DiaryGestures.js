import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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

export function DateSheet({ day, today, colors, reduced, onClose }) {
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(1)).current;
  const shade = useRef(new Animated.Value(0)).current;
  const [height, setHeight] = useState(300);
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
          {...pan.panHandlers}
          onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
          style={{
            alignSelf: "center",
            width: "100%",
            maxWidth: 540,
            paddingHorizontal: 20,
            paddingTop: 10,
            paddingBottom: Math.max(16, insets.bottom),
            backgroundColor: colors.dock,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            gap: 4,
            ...(!native && { touchAction: "none" }),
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
            style={{
              alignSelf: "center",
              height: 4,
              width: 36,
              borderRadius: 2,
              backgroundColor: colors.muted,
              opacity: 0.45,
              marginBottom: 12,
            }}
          />
          <Text style={{ color: colors.muted, fontSize: 15, marginBottom: 6 }}>
            На какой день записать еду?
          </Text>
          {[
            [day, "Выбранный день", "calendar"],
            [today, "Сегодня", "sun"],
          ].map(([key, label, icon]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={label + ", " + longDate(key)}
              onPress={() => close(key)}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                minHeight: 64,
                paddingHorizontal: 10,
                borderRadius: 14,
                backgroundColor: pressed ? colors.selected : "transparent",
              })}
            >
              <Feather name={icon} color={colors.accentText} size={22} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{ fontWeight: "700", fontSize: 17, color: colors.fg }}
                >
                  {label}
                </Text>
                <Text style={{ fontSize: 14, color: colors.muted }}>
                  {longDate(key)}
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.muted} />
            </Pressable>
          ))}
        </Animated.View>
      </View>
    </Modal>
  );
}
