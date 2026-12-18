import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Keyboard,
  Platform,
  Pressable,
  useWindowDimensions,
} from "react-native";

export const tabs = [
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
