import { palette } from "./theme";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Feather from "@expo/vector-icons/Feather";

const tabs = [
  ["home", "Дневник", "book-open"],
  ["calendar", "Календарь", "calendar"],
  ["mine", "Мои", "bookmark"],
];
const native = Platform.OS !== "web";
const isTab = (page) => tabs.some(([key]) => key === page);

function useReducedMotion() {
  const [reduced, set] = useState(false);
  useEffect(() => {
    if (
      Platform.OS === "web" &&
      typeof window !== "undefined" &&
      window.matchMedia
    ) {
      const media = window.matchMedia("(prefers-reduced-motion: reduce)");
      const read = () => set(media.matches);
      read();
      media.addEventListener("change", read);
      return () => media.removeEventListener("change", read);
    }
    AccessibilityInfo.isReduceMotionEnabled().then(set);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", set);
    return () => sub.remove();
  }, []);
  return reduced;
}

// The dock reacts immediately. Swap the page at the transparent midpoint
// of Lift's 280 ms ease-out curve, so two pages never show through each other.
export function useNavigation() {
  const [page, show] = useState("home");
  const [tab, highlight] = useState("home");
  const history = useRef(["home"]);
  const reduced = useReducedMotion();
  const visibility = useRef(new Animated.Value(1)).current;
  const previous = useRef(page);
  const root = isTab(page);

  const origin = useRef(null);
  const screen = useWindowDimensions();
  function go(next, anchor = null) {
    origin.current = anchor;
    visibility.stopAnimation();
    if (isTab(next)) {
      history.current = [...history.current.filter((k) => k !== next), next];
      highlight(next);
    }
    show(next);
  }
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = page;
    if (reduced || from === page) {
      visibility.setValue(1);
      if (reduced && root && page !== tab) show(tab);
      return;
    }
    const switching = isTab(from) && root;
    visibility.setValue(0);
    const animation = Animated.timing(visibility, {
      toValue: 1,
      duration: origin.current ? 520 : switching ? 198 : 180,
      easing: origin.current
        ? Easing.bezier(0.16, 1, 0.3, 1)
        : Easing.out(Easing.quad),
      useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
  }, [page, reduced, root, visibility]);

  function switchTab(next, back = false) {
    Keyboard.dismiss();
    if (back) history.current.pop();
    history.current = [...history.current.filter((k) => k !== next), next];
    highlight(next);
    visibility.stopAnimation();
    if (next === page || reduced) {
      visibility.setValue(1);
      show(next);
      return;
    }
    Animated.timing(visibility, {
      toValue: 0,
      duration: 82,
      easing: (t) => 2 * Easing.out(Easing.quad)(t * (1 - Math.SQRT1_2)),
      useNativeDriver: native,
    }).start(({ finished }) => {
      if (finished) show(next);
    });
  }
  function backTab() {
    const stack = history.current;
    if (stack.length < 2) return false;
    switchTab(stack[stack.length - 2], true);
    return true;
  }
  const scene = {
    flex: 1,
    gap: 12,
    opacity: visibility,
    transform: [
      {
        scale: visibility.interpolate({
          inputRange: [0, 1],
          outputRange: [reduced || !root ? 1 : 0.95, 1],
        }),
      },
    ],
  };
  if (origin.current && !reduced && page === "search") {
    const from = (value) =>
      visibility.interpolate({
        inputRange: [0, 1],
        outputRange: [value, 0],
      });
    scene.transform = [
      { translateX: from(origin.current.x - screen.width / 2) },
      { translateY: from(origin.current.y - screen.height / 2) },
      {
        scale: visibility.interpolate({
          inputRange: [0, 1],
          outputRange: [48 / screen.width, 1],
        }),
      },
    ];
  }
  return { page, tab, root, scene, go, switchTab, backTab, reduced };
}

export function Touch({ children, reduced, style, anchorRef, ...props }) {
  const size = useRef(new Animated.Value(1)).current;
  function press(value) {
    Animated.timing(size, {
      toValue: value,
      duration: reduced ? 0 : 80,
      useNativeDriver: native,
    }).start();
  }
  return (
    <Animated.View
      ref={anchorRef}
      collapsable={false}
      style={{ transform: [{ scale: size }] }}
    >
      <Pressable
        {...props}
        android_ripple={{ color: "#00000020" }}
        onPressIn={() => press(reduced ? 1 : 0.98)}
        onPressOut={() => press(1)}
        style={style}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

function Selection({ index, width, color, reduced }) {
  const position = useRef(new Animated.Value(index)).current;
  useLayoutEffect(() => {
    if (!native) return;
    if (reduced) {
      position.setValue(index);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: index,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [position, index, reduced]);

  // Let WebKit move the highlight independently of the incoming page render.
  const motion = native
    ? { transform: [{ translateX: Animated.multiply(position, width) }] }
    : {
        transform: [{ translateX: index * width }],
        transitionProperty: "transform",
        transitionDuration: reduced ? "0ms" : "220ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      };
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.pill, { width, backgroundColor: color }, motion]}
    />
  );
}

export function Dock({
  tab,
  select,
  reduced,
  action,
  actionLabel,
  dark,
  accent,
  on,
  muted,
  accentText,
}) {
  const colors = palette(dark);
  const { width, fontScale } = useWindowDimensions();
  const plus = useRef(null);
  const [keyboard, visible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => visible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => visible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const active = tabs.findIndex(([key]) => key === tab);
  // Reserve the add button, its gap, the dock padding and the outside margins.
  const available = width - (width < 360 ? 16 : 32) - 48 - 6 - 14;
  const tabWidth = Math.min(96, Math.floor(available / tabs.length));
  const labelSize = Math.min(12, tabWidth / (5.6 * Math.min(fontScale, 1.2)));
  if (keyboard) return null;
  return (
    <View
      style={[
        styles.dock,
        {
          backgroundColor: colors.dock,
          borderColor: colors.border,
          shadowOpacity: dark ? 0.48 : 0.12,
        },
      ]}
    >
      <View accessibilityRole="tablist" style={styles.tabs}>
        <Selection
          index={active}
          width={tabWidth}
          color={colors.selected}
          reduced={reduced}
        />
        {tabs.map(([key, label, icon]) => {
          const selected = key === tab;
          const color = selected ? accentText : muted;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              aria-selected={selected}
              onPress={() => select(key)}
              style={[styles.tab, { width: tabWidth }]}
            >
              <Feather name={icon} color={color} size={20} />
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={[styles.label, { color, fontSize: labelSize }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Touch
        reduced={reduced}
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        anchorRef={plus}
        onPress={() => {
          if (reduced || !plus.current) return action(null);
          plus.current.measureInWindow((x, y, w, h) =>
            action({ x: x + w / 2, y: y + h / 2 }),
          );
        }}
        style={({ pressed }) => [
          styles.plus,
          { backgroundColor: accent, opacity: pressed ? 0.8 : 1 },
        ]}
      >
        <Feather name="plus" color={on} size={26} />
      </Touch>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    bottom: Platform.OS === "android" ? 24 : 10,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    height: 60,
    paddingHorizontal: 6,
    borderRadius: 30,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#202722",
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 14,
    elevation: 7,
  },
  tabs: { flexDirection: "row", marginRight: 6 },
  tab: {
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    gap: 2,
  },
  label: {
    fontFamily: "Manrope700",
    lineHeight: 16,
    includeFontPadding: false,
  },
  pill: { position: "absolute", left: 0, top: 0, height: 48, borderRadius: 24 },
  plus: {
    height: 48,
    width: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
});
