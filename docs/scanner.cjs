// Serve apps/mobile/dist on localhost:18743. Test the actual decoder with a synthetic camera.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
async function run() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", console.error);
  try {
    await p.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        if (window.deny) throw new DOMException("Permission denied");
        const canvas = document.createElement("canvas");
        canvas.width = 640;
        canvas.height = 480;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, 640, 480);
        window.frame = (code) => {
          // Both fixtures start with 4 (EAN parity LGLLGG).
          const L =
            "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split(
              " ",
            );
          const R = L.map((s) =>
            s.replace(/./g, (x) => (x === "0" ? "1" : "0")),
          );
          const G = R.map((s) => s.split("").reverse().join(""));
          const bars =
            "101" +
            [L, G, L, L, G, G].map((set, i) => set[code[i + 1]]).join("") +
            "01010" +
            code
              .slice(7)
              .split("")
              .map((d) => R[d])
              .join("") +
            "101";
          ctx.fillStyle = "black";
          [...bars].forEach((b, i) => {
            if (b === "1") ctx.fillRect(130 + i * 4, 160, 4, 160);
          });
        };
        window.feed = canvas.captureStream(10);
        return window.feed;
      };
    });
    await p.goto("http://127.0.0.1:18743/");
    const click = (label) => p.getByLabel(label, { exact: true }).click();
    const text = (s) => p.getByText(s, { exact: true }).first();
    const scan = async (code) => {
      await click("Сканировать штрихкод");
      await p.waitForFunction(
        () => document.querySelector("video")?.readyState >= 2,
      );
      await p.waitForTimeout(410);
      await p.evaluate((code) => window.frame(code), code);
      await p.waitForFunction(
        () => window.feed.getTracks()[0].readyState === "ended",
      );
    };
    await click("Добавить еду");
    await click("Добавить продукт");
    await p.context().setOffline(true);
    await scan("4607053473537");
    await text("Порция").waitFor();
    await p.getByText(/Простоквашино/).waitFor();
    await click("Назад");
    await scan("4600080322106");
    await p.getByText(/вафли Коровка/).waitFor();
    await click("Назад");
    const input = p.getByRole("textbox").first();
    await input.fill("4600068038029");
    await text("Создать продукт").click();
    assert.match(await p.getByLabel("Название").inputValue(), /Белый квас/);
    await click("Назад");
    await p.context().setOffline(false);
    let requests = 0;
    await p.route("https://world.openfoodfacts.org/**", async (route) => {
      requests++;
      assert(route.request().url().includes("/3017620422003.json"));
      await route.fulfill({
        json: {
          product: {
            code: "3017620422003",
            product_name_ru: "Тестовый продукт",
            nutriments: {
              "energy-kcal_100g": 120,
              proteins_100g: 10,
              fat_100g: 4,
              carbohydrates_100g: 11,
            },
          },
        },
      });
    });
    await input.fill("3017620422003");
    await text("Найти в Open Food Facts").click();
    await text("Порция").waitFor();
    await text("Тестовый продукт").waitFor();
    await click("Назад");
    await p.context().setOffline(true);
    await input.fill("");
    await input.fill("3017620422003");
    await text("Тестовый продукт").waitFor();
    assert.equal(requests, 1);
    await scan("4006381333931");
    await text("Создать продукт").click();
    for (const [label, value] of [
      ["Название", "Мой кефир"],
      ["Белки, г", "3"],
      ["Жиры, г", "2"],
      ["Углеводы, г", "4"],
    ])
      await p.getByLabel(label, { exact: true }).fill(value);
    await text("Сохранить").click();
    await text("Порция").waitFor();
    await click("Назад");
    await scan("4006381333931");
    await text("Порция").waitFor();
    assert(await text("Мой кефир").isVisible());
    await click("Назад");
    await p.evaluate(() => (window.deny = true));
    await click("Сканировать штрихкод");
    await p.getByText(/Камера недоступна/).waitFor();
    await text("Ввести вручную").click();
    await p.getByRole("textbox").first().fill("4006381333931");
    await text("Мой кефир").waitFor();
    await p.getByRole("textbox").first().fill("");
    await text("Своё блюдо").click();
    await p.getByLabel("Название", { exact: true }).fill("Тестовое блюдо");
    await text("Добавить ингредиент").click();
    await p.evaluate(() => (window.deny = false));
    await scan("4006381333931");
    await text("В блюдо").click();
    await text("Мой кефир").waitFor();
    assert.equal(
      await p.getByLabel("Название", { exact: true }).inputValue(),
      "Тестовое блюдо",
    );
    console.log(
      "Offline camera decoding, custom product, camera release and manual fallback passed",
    );
  } catch (e) {
    console.error((await p.locator("body").innerText()).slice(0, 500));
    throw e;
  } finally {
    await browser.close();
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
