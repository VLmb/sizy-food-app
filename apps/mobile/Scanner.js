import React, { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import CameraPreview from "./CameraPreview";
import { barcode } from "./foods";

export default function Scanner({ onScan, colors }) {
  const [failed, fail] = useState(false);
  const [paused, pause] = useState(false);
  const done = useRef(false);
  const latest = useRef(onScan);
  latest.current = onScan;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) =>
      pause(state === "background" || state === "hidden"),
    );
    return () => sub.remove();
  }, []);
  const onError = useCallback(() => fail(true), []);
  const onCode = useCallback((data) => {
    const code = barcode(data);
    if (!code || done.current) return;
    done.current = true;
    latest.current(code);
  }, []);
  if (failed)
    return (
      <Text style={{ color: colors.fg, fontSize: 17 }}>
        Камера недоступна. Проверьте разрешение на доступ к камере или введите
        цифры под штрихкодом.
      </Text>
    );
  return (
    <>
      <View
        style={{
          backgroundColor: "#141817",
          borderRadius: 22,
          overflow: "hidden",
          height: 280,
          justifyContent: "center",
        }}
      >
        {!paused && <CameraPreview onCode={onCode} onError={onError} />}
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: "6%",
            right: "6%",
            height: 2,
            backgroundColor: colors.accent,
          }}
        />
      </View>
      <Text style={{ fontSize: 16, color: colors.muted, textAlign: "center" }}>
        Совместите штрихкод с линией. Оставьте немного места по краям.
      </Text>
    </>
  );
}
