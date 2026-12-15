// Serve apps/mobile/dist on 127.0.0.1:18743. Set SCREENSHOTS=1 to regenerate previews.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  });
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "ru-RU",
  });
  p.on("pageerror", console.error);
  p.setDefaultTimeout(4500);
  const label = (name) => p.getByLabel(name, { exact: true });
  const tap = (name) => label(name).tap();
  const text = (name) => p.getByText(name, { exact: true }).first();
  const shot = async (name) => {
    if (!process.env.SCREENSHOTS) return;
    await p.waitForTimeout(600);
    await p.screenshot({ path: __dirname + "/" + name + ".png" });
  };
  const log = async (q) => {
    await p.getByRole("textbox").first().fill(q);
    await p
      .getByText(/^Записать /)
      .first()
      .tap();
    await text("Уже добавлено").waitFor();
  };
  try {
    await p.goto("http://127.0.0.1:18743/");
    await tap("Добавить еду");
    await label("Завтрак").waitFor();
    await shot("meal-sheet");
    await tap("Завтрак");
    await log("2 яйца");
    await log("100 г банана");
    await p.getByText(/Банан 100 г/).waitFor();
    await shot("meal-search");
    await text("Готово").tap();
    await tap("Добавить еду");
    await tap("Обед");
    await log("150 г гречки");
    await text("Готово").tap();
    await text("Обед").waitFor();
    await shot("meal-diary");
    assert.equal(await label("Изменить Банан").count(), 0);
    await text("Завтрак").tap();
    await label("Изменить Банан").waitFor();
    await shot("meal-details");
    await text("Завтрак").tap();
    assert.equal(await label("Изменить Банан").count(), 0);
    await text("Завтрак").tap();
    await tap("Изменить Банан");
    await text("Перекус").tap();
    await text("Сохранить").tap();
    await text("Перекус").waitFor();
    await tap("Добавить в завтрак");
    await text("Уже добавлено").waitFor();
    assert.equal(await p.getByText(/Банан 100 г/).count(), 0);
    await log("100 г молоко");
    await text("Готово").tap();
    await label("Изменить Молоко 2,5%").waitFor();
    await p.getByRole("button", { name: "Предыдущий день" }).tap();
    await tap("Добавить еду");
    await tap("Ужин");
    await log("100 г банана");
    await text("Готово").tap();
    await text("Вчера").waitFor();
    await text("Ужин").waitFor();
    await p.getByRole("button", { name: "Следующий день" }).tap();
    await text("Перекус").waitFor();
    assert.equal(await p.getByTestId("date-current").getByText("Ужин").count(), 0);
    console.log(
      "PASS multi-food breakfast, meal edit, add to group, past date",
    );
  } catch (e) {
    console.error((await p.locator("body").innerText()).slice(0, 600));
    throw e;
  } finally {
    await browser.close();
  }
})();
