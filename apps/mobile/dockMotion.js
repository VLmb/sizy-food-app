import { useRef, useState, useLayoutEffect } from "react";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const labelSlide = 8;
const tabSpring = {
  dampingRatio: 1,
  duration: 420,
};
const tabFade = {
  duration: 400,
  easing: Easing.inOut(Easing.quad),
};
const tabFadeOut = {
  duration: 140,
  easing: Easing.out(Easing.cubic),
};
const labelThreshold = 0.55;

export const MotionView = Animated.View;
function useGlide(value, target, animate) {
  const placed = useRef(false);
  useLayoutEffect(() => {
    if (!animate || !placed.current) {
      value.set(target);
      placed.current = animate;
      return;
    }
    value.set(withSpring(target, tabSpring));
  }, [animate, target, value]);
}

export function usePillStyle(x, width, animate) {
  const left = useSharedValue(x);
  const size = useSharedValue(width);
  useGlide(left, x, animate);
  useGlide(size, width, animate);
  const style = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: left.get(),
      },
    ],
    width: size.get(),
  }));

  return style;
}
export function useTabMotion(x, inset, focused, animate) {
  const left = useSharedValue(x);
  const indent = useSharedValue(inset);
  const shown = useSharedValue(focused ? 1 : 0);
  const [leaving, setLeaving] = useState(false);
  const [wasFocused, setWasFocused] = useState(focused);
  if (wasFocused !== focused) {
    setWasFocused(focused);
    setLeaving(!focused && animate);
  }
  useGlide(left, x, animate);
  useGlide(indent, inset, animate);
  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: indent.get(),
      },
    ],
  }));
  useLayoutEffect(() => {
    const target = focused ? 1 : 0;
    if (!animate) {
      shown.set(target);
      return;
    }
    shown.set(
      withTiming(target, focused ? tabFade : tabFadeOut, (finished) => {
        if (finished && target === 0) scheduleOnRN(setLeaving, false);
      }),
    );
  }, [animate, focused, shown]);
  const position = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: left.get(),
      },
    ],
  }));
  const activeIconStyle = useAnimatedStyle(() => ({
    opacity: shown.get(),
  }));
  const idleIconStyle = useAnimatedStyle(() => ({
    opacity: 1 - shown.get(),
  }));
  const labelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      shown.get(),
      [labelThreshold, 1],
      [0, 1],
      Extrapolation.CLAMP,
    ),
    transform: [
      {
        translateX:
          indent.get() +
          interpolate(
            shown.get(),
            [labelThreshold, 1],
            [-labelSlide, 0],
            Extrapolation.CLAMP,
          ),
      },
    ],
  }));

  return {
    position,
    contentStyle,
    activeIconStyle,
    idleIconStyle,
    labelStyle,
    leaving,
  };
}
