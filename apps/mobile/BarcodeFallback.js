import React, { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { fetchProduct } from "./offLookup";
import { barcodeName } from "./foods";

export default function BarcodeFallback({
  code,
  txt,
  btn,
  muted,
  onCreate,
  onFound,
}) {
  const [name, setName] = useState(() => barcodeName(code));
  const [state, status] = useState("idle");
  const request = useRef(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  async function find() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    status("loading");
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const result = await fetchProduct(
        code,
        controller.signal,
        Platform.OS !== "web",
      );
      if (request.current !== controller) return;
      if (result?.v) return onFound(result);
      if (result?.name) setName(result.name);
      status("missing");
    } catch {
      if (request.current === controller) status("error");
    } finally {
      clearTimeout(timer);
      if (request.current === controller) request.current = null;
    }
  }
  const loading = state === "loading";
  const offline = Platform.OS === "web" && !navigator.onLine;
  return (
    <>
      {name && txt(name, 19, undefined, true)}
      {txt(
        name
          ? "Open Food Facts · Проверьте название и внесите КБЖУ с упаковки."
          : state === "missing"
            ? "В Open Food Facts нет данных для этого кода."
            : "Этого штрихкода нет на устройстве.",
        16,
        muted,
      )}
      {(state === "error" || offline) &&
        txt(
          "Нет связи с каталогом. Можно добавить продукт вручную.",
          15,
          muted,
        )}
      {state !== "missing" &&
        btn(
          loading ? "Поиск…" : "Найти в Open Food Facts",
          find,
          true,
          loading,
        )}
      {btn(
        "Создать продукт",
        () => onCreate(name),
        state === "missing" || offline,
      )}
    </>
  );
}
