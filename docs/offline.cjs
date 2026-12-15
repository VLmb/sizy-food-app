// Serve apps/mobile/dist on 127.0.0.1:18743 and run with Playwright and Chromium.
const { chromium } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("fs"),
  dir = fs.mkdtempSync(
    require("node:path").join(require("node:os").tmpdir(), "food-profile-"),
  );
const url = "http://127.0.0.1:18743/";
let ctx,
  p,
  synced = 0,
  librarySynced = false,
  refreshes = 0;
async function open(offline, seed = false) {
  ctx = await chromium.launchPersistentContext(dir, {
    executablePath: process.env.CHROME_BIN,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    reducedMotion: "reduce",
    hasTouch: true,
    locale: "ru-RU",
    timezoneId: "Europe/Moscow",
  });
  await ctx.setOffline(offline);
  // Chromium may restore tabs from the previous persistent launch. Keep only
  // the test page so a second document cannot refresh the same session.
  p = await ctx.newPage();
  await Promise.all(
    ctx
      .pages()
      .filter((page) => page !== p)
      .map((page) => page.close()),
  );
  p.setDefaultTimeout(15000);
  p.on("pageerror", (e) => console.log("error", e.message));
  p.on("console", (e) => {
    if (e.type() === "error") console.log("error", e.text().slice(0, 100));
  });
  await ctx.route("https://food.sizylab.ru/**", async (r) => {
    const req = r.request();
    if (offline) return r.abort();
    if (req.method() === "OPTIONS") return r.fulfill({ status: 204 });
    if (req.url().endsWith("/token")) {
      refreshes++;
      return r.fulfill({
        json: {
          refresh_token: "new",
          access_token: "a".repeat(48),
          expires_in: 300,
        },
      });
    }
    if (req.url().endsWith("/sync")) {
      const body = req.postDataJSON();
      synced = Object.keys(body.items).length;
      librarySynced = !!(
        body.custom.kefir &&
        body.approved.kefir &&
        body.removed.soup
      );
      const corrections = {};
      const banana = Object.values(body.items).find((x) => x.name === "Банан");
      if (banana && banana.g === 100 && !body.removed.proposal)
        corrections.proposal = { ...banana, g: 200, revision: "proposal" };
      const pendingCustom = {};
      if (!body.approved.kefir)
        pendingCustom.kefir = {
          id: "kefir",
          name: "Мой кефир",
          v: [46, 3, 2, 4],
        };
      if (!body.removed.soup)
        pendingCustom.soup = {
          id: "soup",
          name: "Холодный суп",
          v: [46, 3, 2, 4],
          mass: 200,
          parts: [{ name: "Кефир", g: 200, v: [46, 3, 2, 4] }],
        };
      return r.fulfill({
        json: {
          ...body,
          pendingCustom,
          corrections,
          rights: { read: true, write: true, auto: false },
        },
      });
    }
    return r.fulfill({ status: 200, body: "" });
  });
  if (seed)
    await p.addInitScript(() => {
      sessionStorage.setItem(
        "food.session.v1",
        JSON.stringify({
          name: "TestUser",
          sub: "test",
          refresh: "test",
          expires: 0,
        }),
      );
      localStorage.setItem(
        "food.user.test",
        JSON.stringify({
          items: {
            old: {
              id: "old",
              name: "Test",
              day: "2000-01-01",
              g: 100,
              v: [10, 0, 0, 0],
              time: 1,
            },
          },
          removed: {},
          custom: {},
          approved: {},
          theme: "dark",
          rights: { read: false, write: false, auto: false },
        }),
      );
    });
  await p.goto(url);
  await p.getByText("Сегодня", { exact: true }).waitFor();
  console.log(
    "opened",
    offline ? "offline" : "online",
    (await p.locator("body").innerText()).slice(0, 90),
  );
  await p.getByText(/TestUser/).waitFor();
  assert.equal(
    await p.locator("meta[name=theme-color]").getAttribute("content"),
    "#151715",
  );
}
async function inspect() {
  const result = await p.evaluate(async () => {
    const db = await new Promise(
      (r) =>
        (indexedDB.open("sizy-food").onsuccess = (e) => r(e.target.result)),
    );
    const read = (k) =>
      new Promise(
        (r) =>
          (db.transaction("data").objectStore("data").get(k).onsuccess = (e) =>
            r(e.target.result)),
      );
    const bytes = await read("food.user.test");
    return [
      new TextDecoder().decode(bytes.slice(0, 15)),
      !!(await read("food.session.v1"))?.deviceKey,
      sessionStorage.getItem("food.session.v1") === null,
    ];
  });
  assert.deepEqual(result, ["SQLite format 3", true, true]);
}
(async () => {
  try {
    await open(false, true);
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.getByText(/Синхронизировано/).waitFor();
    await inspect();
    await p.getByRole("tab", { name: "Мои" }).tap();
    await p.getByText("Блюдо от ChatGPT").waitFor();
    await p
      .getByText("Продукт от ChatGPT")
      .locator("..")
      .getByText("Сохранить", { exact: true })
      .tap();
    await p.getByText("Продукт от ChatGPT").waitFor({ state: "detached" });
    await p.getByText("Отклонить", { exact: true }).tap();
    await p.getByText("Холодный суп").waitFor({ state: "detached" });
    await p.getByText("Мой кефир", { exact: true }).waitFor();
    for (let i = 0; !librarySynced && i < 60; i++) await p.waitForTimeout(100);
    assert(librarySynced);
    assert.equal(synced, 1);
    await ctx.close();
    await open(true);
    await p.getByRole("tab", { name: "Мои" }).tap();
    await p.getByText("Мой кефир", { exact: true }).waitFor();
    assert.equal(await p.getByText("Холодный суп").count(), 0);
    await p.getByRole("tab", { name: "Дневник" }).tap();
    await p.getByText("Сегодня", { exact: true }).waitFor();
    await p.getByLabel("Добавить еду").tap();
    await p.getByLabel("Добавить продукт", {exact:true}).tap();
    await p.getByRole("textbox").first().fill("2 банана");
    await p
      .getByText(/^Записать /)
      .first()
      .tap();
    await p.getByText("Сегодня", { exact: true }).waitFor();
    await p.waitForTimeout(120);
    await ctx.close();
    await open(true);
    await p.getByText("210", { exact: true }).first().waitFor();
    await inspect();
    await p.getByLabel("Изменить Банан").tap();
    await p.getByLabel("Масса, г").fill("100");
    await p.getByText("Сохранить", { exact: true }).tap();
    await p.getByText("89", { exact: true }).first().waitFor();
    await p.waitForTimeout(300);
    await ctx.close();
    await open(true);
    await p.getByText("89", { exact: true }).first().waitFor();
    await ctx.close();
    await open(false);
    await p.getByText(/Синхронизировано/).waitFor();
    assert.equal(synced, 2);
    await p.getByTestId("date-current").getByText("Принять правку", { exact: true }).tap();
    await p.getByText("178", { exact: true }).first().waitFor();
    await p.getByText("Правка от ChatGPT").waitFor({ state: "detached" });
    assert.equal(refreshes, 2);
    await p.getByLabel("Настройки", { exact: true }).tap();
    await p.getByText("Выйти из аккаунта", { exact: true }).tap();
    await p.getByText("Войти", { exact: true }).waitFor();
    await p.reload();
    await p.getByText("Войти", { exact: true }).waitFor();
    console.log(
      "PASS migration, session, library approval and rejection, offline edits, MCP confirmation, SQLite, sync, logout",
    );
  } catch (e) {
    console.log((await p.locator("body").innerText()).slice(0, 230));
    throw e;
  } finally {
    await ctx.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})();
