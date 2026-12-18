import { useEffect, useState } from "react";

export function useFoodUpdate() {
  const [available, setAvailable] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (typeof document === "undefined" || !navigator.serviceWorker) return;
    const workers = navigator.serviceWorker;
    const inspect = () => workers.controller?.postMessage("FOOD_VERSION");
    function receive(event) {
      if (event.source !== workers.controller || event.data?.type !== "FOOD_VERSION") return;
      const current = [...document.scripts].some(script => script.src === event.data.bundle);
      setAvailable(!current);
    }
    function refresh() {
      if (document.visibilityState === "visible" && navigator.onLine)
        workers.getRegistration().then(reg => reg?.update()).catch(() => {});
    }
    workers.addEventListener("message", receive);
    workers.addEventListener("controllerchange", inspect);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    inspect();
    return () => {
      workers.removeEventListener("message", receive);
      workers.removeEventListener("controllerchange", inspect);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, []);

  async function check() {
    setStatus("Проверяем обновления…");
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      await registration.update();
      const worker = registration.installing;
      if (worker) {
        await new Promise((resolve, reject) => {
          function changed() {
            if (worker.state === "activated") resolve();
            else if (worker.state === "redundant") reject();
            else return;
            worker.removeEventListener("statechange", changed);
          }
          worker.addEventListener("statechange", changed);
          changed();
        });
      }
      navigator.serviceWorker.controller?.postMessage("FOOD_VERSION");
      setStatus("Проверка завершена");
    } catch {
      setStatus("Не удалось проверить обновления. Проверьте соединение.");
    }
  }
  return { available, status, check };
}
