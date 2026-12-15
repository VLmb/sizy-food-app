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

// Position and width use the same critically damped spring, even on retargeting.
function useGlide(target, reduced) {
  const value = useRef(new Animated.Value(target)).current;
  useLayoutEffect(() => {
    if (reduced) {
      value.setValue(target);
      return;
    }
    Animated.spring(value, {
      toValue: target,
      stiffness: 440,
      damping: 42,
      mass: 1,
      restDisplacementThreshold: 0.12,
      restSpeedThreshold: 2,
      useNativeDriver: false,
    }).start();
  }, [value, target, reduced]);
  return value;
}

function Slot({
  entry,
  active,
  x,
  width,
  item,
  select,
  muted,
  highlight,
  reduced,
}) {
  const [key, label, icon] = entry;
  const left = useGlide(x, reduced);
  const span = useGlide(width, reduced);
  const shown = useRef(new Animated.Value(active ? 1 : 0)).current;
  useLayoutEffect(() => {
    if (reduced) {
      shown.setValue(active ? 1 : 0);
      return;
    }
    const animation = Animated.timing(shown, {
      toValue: active ? 1 : 0,
      duration: active ? 400 : 140,
      easing: active ? Easing.inOut(Easing.quad) : Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
  }, [shown, active, reduced]);
  const opacity = shown.interpolate({
    inputRange: [0, 0.55, 1],
    outputRange: [0, 0, 1],
  });
  return (
    <Animated.View
      style={{ position: "absolute", left, width: span, height: 48 }}
    >
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        aria-selected={active}
        onPress={() => select(key)}
        style={styles.tab}
      >
        <Animated.View
          style={{
            width: item,
            alignItems: "center",
            transform: [
              { translateX: shown.interpolate({ inputRange: [0, 1], outputRange: [0, 7] }) },
            ],
          }}
        >
          <Feather name={icon} color={muted} size={22} />
          <Animated.View style={{ position: "absolute", opacity: shown }}>
            <Feather name={icon} color={highlight} size={22} />
          </Animated.View>
        </Animated.View>
        <Animated.Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.2}
          style={{
            flexShrink: 1,
            color: highlight,
            fontSize: 14,
            fontFamily: "Manrope700",
            opacity,
            marginLeft: -6,
            transform: [
              {
                translateX: opacity.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          {label}
        </Animated.Text>
      </Pressable>
    </Animated.View>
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
  const [labels, measure] = useState({});
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => visible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => visible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const active = tabs.findIndex(([key]) => key === tab);
  const labelWidths = tabs.map(
    ([key, label]) =>
      labels[key] ?? label.length * 9 * Math.min(fontScale, 1.2),
  );
  const count = tabs.length;
  const longest = Math.max(...labelWidths);
  const limit = Math.min(width, 540) - (width < 360 ? 16 : 28);
  const item = Math.max(40, Math.min(74, (limit - 76 - longest) / count));
  const gap = Math.min(
    4,
    Math.max(0, (limit - 60 - longest - count * item - 6) / count),
  );
  const room = Math.max(
    0,
    Math.min(longest + 6, limit - 60 - count * (item + gap)),
  );
  const extra = Math.min(room, labelWidths[active] + 6);
  const step = item + gap + (room - extra) / count;
  const x = (i) => i * step + (i > active ? extra : 0);
  const pillLeft = useGlide(x(active), reduced);
  const pillWidth = useGlide(item + extra, reduced);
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
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        style={{ position: "absolute", opacity: 0, alignItems: "flex-start" }}
      >
        {tabs.map(([key, label]) => (
          <Text
            key={key}
            maxFontSizeMultiplier={1.2}
            style={{ fontFamily: "Manrope700", fontSize: 15 }}
            onLayout={(e) => {
              const w = Math.ceil(e.nativeEvent.layout.width);
              if (w > 0)
                measure((old) => (old[key] === w ? old : { ...old, [key]: w }));
            }}
          >
            {label}
          </Text>
        ))}
      </View>
      <View
        accessibilityRole="tablist"
        style={{ width: count * (item + gap) + room, height: 48 }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.pill,
            {
              left: pillLeft,
              width: pillWidth,
              backgroundColor: colors.selected,
            },
          ]}
        />
        {tabs.map((entry, i) => (
          <Slot
            key={entry[0]}
            {...{ entry, item, select, reduced, muted, highlight: colors.fg }}
            x={x(i)}
            width={item + (i === active ? extra : 0)}
            active={i === active}
          />
        ))}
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
    height: 64,
    paddingHorizontal: 6,
    borderRadius: 32,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#202722",
    shadowOffset: { width: 0, height: 5 },
    shadowRadius: 14,
    elevation: 7,
  },
  tab: {
    height: 48,
    borderRadius: 24,
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  pill: { position: "absolute", height: 48, borderRadius: 24 },
  plus: {
    height: 48,
    width: 48,
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
  },
});
