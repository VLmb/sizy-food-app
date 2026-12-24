// Run with Playwright + Chromium against the production Web export on localhost:18743.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN });
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
    ...(process.env.VIDEO
      ? {
          recordVideo: {
            dir: "/tmp/porc-video",
            size: { width: 390, height: 844 },
          },
        }
      : {}),
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  const pause = (n) => p.waitForTimeout(n);
  const current = p.getByTestId("date-current");
  const shot = async (n) => {
    await pause(400);
    if (process.env.SHOTS)
      await p.screenshot({ path: path.join(process.env.SHOTS, n + ".png") });
  };
  const tab = (name) => p.getByRole("tab", { name, exact: true }).click();
  const click = (name) => p.getByRole("button", { name, exact: true }).tap();
  const session = await p.context().newCDPSession(p);
  async function swipe(dx, dy = 0, y = 245) {
    const start = dx > 0 ? 60 : 330;
    const send = (type, k) =>
      session.send("Input.dispatchTouchEvent", {
        type,
        touchPoints:
          type === "touchEnd"
            ? []
            : [{ x: start + k * dx, y: y + k * dy, id: 1 }],
      });
    await send("touchStart", 0);
    for (let i = 1; i <= 12; i++) {
      await send("touchMove", i / 12);
      await pause(12);
    }
    const pos = (await current.boundingBox()).x;
    console.log("drag", dx, dy, "position", Math.round(pos));
    // Follow the original page through release, even after its testID changes.
    if (Math.abs(pos) > 100) {
      await current.evaluate((page) => {
        window.positions = [];
        const until = performance.now() + 350;
        function record() {
          window.positions.push(page.getBoundingClientRect().x);
          if (performance.now() < until) requestAnimationFrame(record);
        }
        record();
      });
    }
    await send("touchEnd", 1);
    await pause(390);
    assert(Math.abs((await current.boundingBox()).x) < 1);
    if (Math.abs(pos) > 100) {
      const samples = await p.evaluate(() => window.positions);
      assert(
        Math.abs(samples.at(-1) - Math.sign(dx) * p.viewportSize().width) < 1,
      );
      assert(
        samples.every(
          (x, i) => !i || (x - samples[i - 1]) * Math.sign(dx) >= -1,
        ),
      );
    }
    return pos;
  }
  try {
    await p.addInitScript(() => {
      if (localStorage.getItem("food-1")) return;
      const items = {};
      const day = (n) => {
        const d = new Date();
        d.setDate(d.getDate() - n);
        return [
          d.getFullYear(),
          String(d.getMonth() + 1).padStart(2, "0"),
          String(d.getDate()).padStart(2, "0"),
        ].join("-");
      };
      const foods = [
        ["Овсяная каша", 220, 224, 8, 7, 32],
        ["Банан", 100, 89, 1, 0, 23],
        ["Яйцо варёное", 100, 155, 13, 11, 1],
        ["Куриная грудка", 140, 231, 43, 5, 0],
        ["Гречка", 180, 198, 7, 2, 38],
        ["Овощной салат", 160, 122, 3, 9, 7],
        ["Лосось", 130, 270, 26, 17, 0],
        ["Рис", 150, 195, 4, 1, 42],
        ["Греческий йогурт", 150, 110, 13, 3, 7],
        ["Голубика", 60, 34, 0, 0, 8],
      ];
      for (let n = 0; n < 40; n++)
        foods
          .slice(0, n ? 4 + (n % 7) : 10)
          .forEach(([name, g, ...values], i) => {
            const id = crypto.randomUUID();
            items[id] = {
              id,
              name,
              g,
              day: day(n),
              time: Date.now() - i - n * 86400000,
              meal:
                i < 3
                  ? "breakfast"
                  : i < 6
                    ? "lunch"
                    : i < 8
                      ? "dinner"
                      : "snack",
              v: values.map((v) => (v * 100) / g),
            };
          });
      localStorage.setItem(
        "food-1",
        JSON.stringify({
          items,
          custom: {},
          removed: {},
          approved: {},
          theme: "light",
          goals: [2500, 140, 75, 220],
          rights: {},
        }),
      );
    });
    await p.goto("http://127.0.0.1:18743/");
    await current.getByText("Сегодня").waitFor();
    await shot("porcelain");
    const toggle = current.getByLabel("Учитывать в статистике");
    const excluded = current.getByText("День исключён на этом устройстве");
    await toggle.tap();
    await excluded.waitFor();
    await shot("excluded");
    await p.reload();
    await excluded.waitFor();
    await current.getByTestId("daily-summary").tap();
    await p.getByText("Учтено 6 из 7").waitFor();
    await p.getByText(/День исключён/).waitFor();
    await click("Открыть день в дневнике");
    await toggle.tap();
    await excluded.waitFor({ state: "hidden" });
    await current.getByText(/2.115 ккал/).waitFor();
    await current.getByTestId("daily-summary").tap();
    await p.getByText("Учтено 7 из 7").waitFor();
    await shot("trends");
    await click("Белки");
    await click("14 дней");
    await p.getByText("Учтено 14 из 14").waitFor();
    await shot("protein");
    await click("30 дней");
    await click("Предыдущий период");
    await p.getByText("Учтено 10 из 30").waitFor();
    await click("Предыдущий период");
    await p.getByText("Нет записей", { exact: true }).waitFor();
    await click("Следующий период");
    await click("Следующий период");
    await click("Выбрать предыдущий день");
    await click("Открыть день в дневнике");
    await current.getByText("Вчера").waitFor();
    await pause(350);
    await click("Следующий день");
    await pause(450);
    assert((await swipe(180)) > 135);
    await current.getByText("Вчера").waitFor();
    await swipe(-160);
    await current.getByText("Сегодня").waitFor();
    await swipe(32);
    await current.getByText("Сегодня").waitFor();
    await current.getByText("Завтрак", { exact: true }).tap();
    await shot("porcelain-breakfast");
    await swipe(0, -140, 570);
    await current.getByText("Сегодня").waitFor();
    await tab("Календарь");
    await pause(480);
    const previous = await current.innerText();
    await shot("porcelain-calendar");
    assert((await swipe(175, 0, 460)) > 130);
    assert.notEqual(previous, await current.innerText());
    await swipe(-180, 0, 420);
    assert.equal(previous, await current.innerText());
    await tab("Дневник");
    await current.getByText("Сегодня").waitFor();
    await pause(380);
    await click("Настройки");
    await p.getByText("Тёмное", { exact: true }).tap();
    await click("Назад");
    await shot("porcelain-dark-breakfast");
    await current.getByText("Завтрак", { exact: true }).tap();
    await shot("porcelain-dark");
    await p.setViewportSize({ width: 320, height: 680 });
    await pause(200);
    await shot("narrow");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await pause(180);
    assert.equal(await swipe(145), 0);
    await current.getByText("Вчера").waitFor();
    await click("Следующий день");
    await current.getByText("Сегодня").waitFor();
    await click("Настройки");
    await p.getByText("Цели на день", { exact: true }).tap();
    const protein = p.getByLabel("Белки, г", { exact: true });
    await shot("trends-narrow");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("trends-night");
    await protein.fill("");
    await p.getByText(/Введите от 1/).waitFor();
    await protein.fill("160");
    await p.getByText(/^2.195 ккал$/).waitFor();
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("trends-dark");
    await p.getByText("Сохранить", { exact: true }).tap();
    await click("Назад");
    await current.getByText(/2.195 ккал/).waitFor();
    await pause(450);
    await p.reload();
    await current.getByText(/2.195 ккал/).waitFor();
    await current.getByTestId("daily-summary").tap();
    await p.getByLabel("Жиры, г", { exact: true }).fill("80");
    await p.getByText("Сохранить", { exact: true }).tap();
    await current.getByText(/2.240 ккал/).waitFor();
    const excess = current.getByTestId("macro-excess");
    assert.equal(await excess.count(), 0);
    await current.getByTestId("daily-summary").tap();
    await protein.fill("90");
    await p.getByLabel("Жиры, г", { exact: true }).fill("55");
    await click("Белки");
    await p.getByTestId("chart-excess").first().waitFor();
    await p.getByText("Сохранить", { exact: true }).tap();
    // 118 g protein, 55 g fat, 158 g carbs. Only protein exceeds its goal.
    await excess.waitFor();
    const fraction = await excess.evaluate(
      (bar) => bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width,
    );
    assert(Math.abs(fraction - 28 / 118) < 0.01);
    await shot("excess-dark");
    await click("Настройки");
    await p.getByText("Светлое", { exact: true }).tap();
    await click("Назад");
    await excess.waitFor();
    await shot("excess-light");
    await current.getByTestId("daily-summary").tap();
    await click("Белки");
    await shot("excess-graph");
    assert.deepEqual(errors, []);
    console.log("PASS");
  } finally {
    await p.close();
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
