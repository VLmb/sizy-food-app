// Adapted from sizy-lift-app/apps/mobile/src/ui/sliding-tab-bar.tsx for Food's navigation.
import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Feather from "@expo/vector-icons/Feather";
import { tabs, Touch } from "./Navigation";
import {
  layoutTabs,
  tabBarHeight,
  tabBarItemSize,
  iconSize,
  labelGap,
  itemGap,
  capsulePadding,
} from "./dockLayout";
import { MotionView, usePillStyle, useTabMotion } from "./dockMotion";

const iconTop = (tabBarItemSize - iconSize) / 2;
const labelMaxFontScale = 1.2;
const labelOverflow = 24;

// CSS tracks the live iOS inset even after returning from sign-in.
export function useDockInsets() {
  const { bottom } = useSafeAreaInsets();
  const gap = Platform.OS === "android" ? 24 : 10;
  const aboveEdge = (distance) =>
    Platform.OS === "web"
      ? "calc(env(safe-area-inset-bottom, 0px) + " + distance + "px)"
      : bottom + distance;
  return {
    bottom: aboveEdge(gap),
    contentPadding: aboveEdge(gap + tabBarHeight + 24),
  };
}

export function Dock({
  tab,
  select,
  reduced,
  action,
  actionLabel,
  dark,
  colors,
  bottom,
}) {
  const plus = useRef(null);
  const [keyboard, visible] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(
      ios ? "keyboardWillShow" : "keyboardDidShow",
      () => visible(true),
    );
    const hide = Keyboard.addListener(
      ios ? "keyboardWillHide" : "keyboardDidHide",
      () => visible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const [labels, measure] = useState({});
  const [frameWidth, setFrameWidth] = useState(0);
  const ready = frameWidth > 0 && tabs.every(([key]) => labels[key] > 0);
  const animate = ready && !reduced;
  const layout = layoutTabs({
    active: tabs.findIndex(([key]) => key === tab),
    labels: tabs.map(([key, label]) => labels[key] ?? label.length * 9),
    limit: frameWidth
      ? frameWidth -
        2 * (labelGap + capsulePadding + StyleSheet.hairlineWidth) -
        tabBarItemSize -
        itemGap
      : undefined,
    trailing: true,
  });
  if (keyboard) return null;
  return (
    <View
      pointerEvents="box-none"
      testID="tab-bar-float"
      style={[styles.container, { bottom }]}
      onLayout={(e) => setFrameWidth(Math.round(e.nativeEvent.layout.width))}
    >
      <View
        style={styles.measure}
        pointerEvents="none"
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {tabs.map(([key, label]) => (
          <View
            key={key}
            onLayout={(e) => {
              const w = Math.ceil(e.nativeEvent.layout.width);
              if (w > 0)
                measure((old) => (old[key] === w ? old : { ...old, [key]: w }));
            }}
          >
            <Text
              maxFontSizeMultiplier={labelMaxFontScale}
              numberOfLines={1}
              style={styles.label}
            >
              {label}
            </Text>
          </View>
        ))}
      </View>
      <View
        testID="sliding-tab-bar"
        style={[
          styles.capsule,
          { backgroundColor: colors.dock, borderColor: colors.border },
          dark ? styles.darkShadow : styles.lightShadow,
          !ready && styles.unmeasured,
        ]}
      >
        <View
          accessibilityRole="tablist"
          style={[styles.tabs, { width: layout.area }]}
        >
          {layout.pill && (
            <Pill {...layout.pill} animate={animate} color={colors.selected} />
          )}
          {tabs.map(([key, label, icon], index) => {
            const slot = layout.slots[index];
            return (
              <TabItem
                key={key}
                label={label}
                icon={icon}
                colors={colors}
                animate={animate}
                focused={tab === key}
                labelWidth={slot.label}
                truncated={slot.truncated}
                width={slot.width}
                x={slot.x}
                inset={layout.inset}
                onPress={() => {
                  if (tab !== key) select(key);
                }}
              />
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
            { backgroundColor: colors.accent, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Feather name="plus" color={colors.on} size={24} />
        </Touch>
      </View>
    </View>
  );
}

function Pill({ color, animate, width, x }) {
  const style = usePillStyle(x, width, animate);
  return (
    <MotionView
      pointerEvents="none"
      style={[styles.indicator, { backgroundColor: color }, style]}
      testID="tab-active-indicator"
    />
  );
}

function TabItem({
  colors,
  icon,
  animate,
  focused,
  label,
  labelWidth,
  inset,
  truncated,
  onPress,
  width,
  x,
}) {
  const {
    position,
    contentStyle,
    activeIconStyle,
    idleIconStyle,
    labelStyle,
    leaving,
  } = useTabMotion(x, inset, focused, animate);
  return (
    <MotionView style={[styles.item, { width }, position]}>
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        aria-selected={focused}
        onPress={onPress}
        style={styles.tab}
      >
        <MotionView style={[styles.icon, contentStyle]}>
          <MotionView style={idleIconStyle}>
            <Feather name={icon} color={colors.muted} size={iconSize} />
          </MotionView>
          <MotionView
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, activeIconStyle]}
          >
            <Feather name={icon} color={colors.accentText} size={iconSize} />
          </MotionView>
        </MotionView>
        {focused || leaving ? (
          <MotionView
            accessibilityElementsHidden={!focused}
            importantForAccessibility={focused ? "auto" : "no-hide-descendants"}
            pointerEvents="none"
            style={[
              styles.labelBox,
              {
                width: truncated ? labelWidth : labelWidth + labelOverflow,
              },
              labelStyle,
            ]}
          >
            <Text
              maxFontSizeMultiplier={labelMaxFontScale}
              numberOfLines={1}
              style={[styles.label, { color: colors.accentText }]}
            >
              {label}
            </Text>
          </MotionView>
        ) : null}
      </Pressable>
    </MotionView>
  );
}

const styles = StyleSheet.create({
  plus: {
    width: tabBarItemSize,
    height: tabBarItemSize,
    borderRadius: tabBarItemSize / 2,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  lightShadow: {
    elevation: 3,
    shadowOffset: { height: 3, width: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  darkShadow: {
    elevation: 8,
    shadowOffset: { height: 6, width: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 14,
  },
  container: {
    alignItems: "center",
    left: 0,
    position: "absolute",
    right: 0,
    paddingHorizontal: labelGap,
  },
  measure: {
    alignItems: "flex-start",
    left: 0,
    opacity: 0,
    position: "absolute",
    top: 0,
  },
  capsule: {
    alignItems: "center",
    shadowColor: "#000",
    borderRadius: tabBarHeight / 2,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: itemGap,
    height: tabBarHeight,
    maxWidth: "100%",
    paddingHorizontal: capsulePadding,
  },
  unmeasured: {
    opacity: 0,
  },
  tabs: {
    height: tabBarItemSize,
  },
  indicator: {
    borderRadius: tabBarItemSize / 2,
    height: tabBarItemSize,
    left: 0,
    position: "absolute",
    top: 0,
  },
  item: {
    height: tabBarItemSize,
    left: 0,
    position: "absolute",
    top: 0,
  },
  tab: {
    borderRadius: tabBarItemSize / 2,
    height: tabBarItemSize,
    width: "100%",
  },
  icon: {
    height: iconSize,
    left: 0,
    position: "absolute",
    top: iconTop,
    width: iconSize,
  },
  labelBox: {
    height: tabBarItemSize,
    justifyContent: "center",
    left: iconSize + labelGap,
    position: "absolute",
    top: 0,
  },
  label: {
    fontFamily: "DIN2014-Bold",
    fontWeight: "700",
    letterSpacing: 0.2,
    lineHeight: 20,
    fontSize: 15,
  },
});
