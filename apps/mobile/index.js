import { registerRootComponent } from "expo";
import App from "./App";
registerRootComponent(App);

if (typeof window !== "undefined" && "serviceWorker" in navigator && !__DEV__) {
  navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((registration) => registration.update())
    .catch(() => console.warn("Не удалось подготовить офлайн-режим"));
}
