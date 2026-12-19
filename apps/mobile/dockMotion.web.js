// Keep the web entry point independent of native animation initialization.
// Positions, text measurements and hit areas are shared with the native dock.
import { useEffect, useState } from "react";
export { View as MotionView } from "react-native";

function glide(x, animate) {
  return {
    transform: [{ translateX: x }],
    transitionProperty: "transform, width",
    transitionDuration: animate ? "420ms" : "0ms",
    transitionTimingFunction: "cubic-bezier(.2,.85,.25,1)",
  };
}

export function usePillStyle(x, width, animate) {
  return { ...glide(x, animate), width };
}

export function useTabMotion(x, inset, focused, animate) {
  const [shown, setShown] = useState(focused);
  useEffect(() => {
    if (!animate) return setShown(focused);
    const timer = setTimeout(() => setShown(focused), focused ? 210 : 140);
    return () => clearTimeout(timer);
  }, [focused, animate]);

  const visible = focused && (!animate || shown);
  const fade = {
    transitionProperty: "opacity",
    transitionDuration: !animate ? "0ms" : focused ? "400ms" : "140ms",
  };
  return {
    position: glide(x, animate),
    contentStyle: glide(inset, animate),
    activeIconStyle: { ...fade, opacity: focused ? 1 : 0 },
    idleIconStyle: { ...fade, opacity: focused ? 0 : 1 },
    leaving: animate && shown,
    labelStyle: {
      opacity: visible ? 1 : 0,
      transform: [{ translateX: inset + (visible ? 0 : -8) }],
      transitionProperty: "opacity, transform",
      transitionDuration: !animate ? "0ms" : visible ? "190ms" : "100ms",
    },
  };
}
