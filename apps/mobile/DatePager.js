import React, { useLayoutEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  ScrollView,
  View,
} from "react-native";

const web = Platform.OS === "web";

// Keep three keyed pages on one continuous track. After a turn the page that
// arrived stays at its exact track coordinate, only the far neighbour changes.
export default function DatePager({
  value,
  offset,
  change,
  reduced,
  children,
}) {
  const [width, measure] = useState(0);
  const [slot, setSlot] = useState(0);
  const track = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const drag = useRef(0);
  const origin = -width * slot;

  useLayoutEffect(() => {
    track.setValue(-width * slot);
    drag.current = 0;
    busy.current = false;
    return () => track.stopAnimation();
  }, [width, reduced, track]); // Slot changes animate via turn, only resizes reset the track.

  function turn(step) {
    if (busy.current || !width) return;
    const dest = origin - step * width;
    const distance = Math.abs(step * width + drag.current);
    drag.current = 0;
    if (step) {
      setSlot(slot + step);
      change(offset(value, step));
    }
    if (reduced || distance < 1) {
      track.setValue(dest);
      return;
    }
    busy.current = true;
    Animated.timing(track, {
      toValue: dest,
      duration: Math.round(135 + (145 * distance) / width),
      easing: Easing.out(Easing.cubic),
      useNativeDriver: !web,
    }).start(() => {
      busy.current = false;
    });
  }
  const gesture = useRef({});
  useLayoutEffect(() => {
    gesture.current = { width, origin, reduced, turn };
  });
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        !busy.current &&
        g.numberActiveTouches === 1 &&
        Math.abs(g.dx) > 7 &&
        Math.abs(g.dx) > 1.4 * Math.abs(g.dy),
      onPanResponderMove: (_, g) => {
        const { width, reduced, origin } = gesture.current;
        drag.current = Math.max(-width, Math.min(width, g.dx));
        if (!reduced) track.setValue(origin + drag.current);
      },
      onPanResponderRelease: (_, g) => {
        const { width, turn } = gesture.current;
        const far = Math.abs(g.dx) > width * 0.22;
        const flick =
          Math.abs(g.dx) > 23 && Math.abs(g.vx) > 0.45 && g.dx * g.vx > 0;
        turn(
          Math.abs(g.dx) > Math.abs(g.dy) && (far || flick)
            ? g.dx < 0
              ? 1
              : -1
            : 0,
        );
      },
      onPanResponderTerminate: () => gesture.current.turn(0),
    }),
  );
  return (
    <View
      style={{
        flex: 1,
        overflow: "hidden",
        marginHorizontal: -18,
        ...(web && { touchAction: "pan-y pinch-zoom" }),
      }}
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      {...pan.panHandlers}
    >
      {width > 0 && (
        <>
          {[-1, 0, 1].map((delta) => {
            const key = delta ? offset(value, delta) : value;
            const hidden = delta !== 0;
            return (
              <Animated.View
                key={key}
                ref={
                  web
                    ? (node) => {
                        if (node) node.inert = hidden;
                      }
                    : undefined
                }
                testID={hidden ? "date-neighbour" : "date-current"}
                pointerEvents={hidden ? "none" : "auto"}
                accessibilityElementsHidden={hidden}
                importantForAccessibility={
                  hidden ? "no-hide-descendants" : "auto"
                }
                aria-hidden={hidden}
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  width,
                  left: (slot + delta) * width,
                  transform: [{ translateX: track }],
                }}
              >
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  directionalLockEnabled
                  style={web ? { touchAction: "pan-y pinch-zoom" } : undefined}
                  contentContainerStyle={{
                    paddingHorizontal: 18,
                    gap: 10,
                    paddingBottom: Platform.OS === "android" ? 108 : 96,
                  }}
                >
                  {children(key, turn)}
                </ScrollView>
              </Animated.View>
            );
          })}
        </>
      )}
    </View>
  );
}
