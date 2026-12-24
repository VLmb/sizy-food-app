import { useFoodUpdate } from "./useFoodUpdate";
import { useFonts } from "expo-font";
import DatePager from "./DatePager";
import Summary from "./Summary";
import Trends from "./Trends";
import { fonts, palette } from "./theme";
import React, { useEffect, useState, useRef } from "react";
import {
  Animated,
  Switch,
  Image,
  View,
  Linking,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  StatusBar,
  AppState,
  Platform,
  KeyboardAvoidingView,
  BackHandler,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import diaryStorage from "./diaryStorage";
import { randomUUID } from "expo-crypto";
import Feather from "@expo/vector-icons/Feather";
import EntryEditor from "./EntryEditor";
import { revise, mergeEntries, uploadEntries } from "./entryEdits";
import BarcodeFallback from "./BarcodeFallback";
import Scanner from "./Scanner";
import { loadCatalog, barcode, lookup, search, sum, valid, grams, quick } from "./foods";
import { Dock, useDockInsets } from "./Dock";
import { Touch, useNavigation } from "./Navigation";
import Calendar from "./Calendar";
import { monthOffset, dailyGoals, shift, dateKey } from "./analytics";
import MealCard from "./MealCard";
import { groupMeals, mealInfo } from "./meals";
import { MealSheet, longDate } from "./DiaryGestures";
import { setDayExcluded, importDays, uploadDays, mergeDays } from "./daySync";
import { uploadGoals, mergeGoals } from "./goalSync";
import { connect, sync } from "./sync";

const num = (s) => (s.trim() ? Number(s.replace(",", ".")) : NaN);
const fmt = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
const details = (v) =>
  ["Б", "Ж", "У"].map((l, i) => l + " " + fmt(v[i + 1])).join("　");
const row = { flexDirection: "row", alignItems: "center", gap: 12 };
const flex = { flex: 1 };
const initial = {
  items: {},
  custom: {},
  removed: {},
  approved: {},
  rights: { read: false, write: false, auto: false },
};
import { login, logout, restore } from "./account";
const guestKey = "food-1";
let queue = Promise.resolve();
export default function App() {
  useFonts(fonts);
  const [account, setAccount] = useState(undefined);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    restore().then(setAccount).catch(e => {
      setNotice(e.message);
      setAccount(null);
    });
  }, []);
  if (account === undefined) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: palette(false).bg }}>
        <Text accessibilityRole="progressbar" style={{ color: palette(false).muted }}>
          Загружаем дневник…
        </Text>
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <Diary key={account?.sub || "guest"} {...{account, setAccount, notice}} />
    </SafeAreaProvider>
  );
}
function Diary({ account, setAccount, notice }) {
  const key = account ? "food.user." + account.sub : guestKey;
  const [guest, setGuest] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const mounted = useRef(true);
  async function signIn(register) {
    setWaiting(true);
    try {
      await queue;
      const session = await login(register);
      if (session) setAccount(session);
    } catch (e) { warn(e.message); }
    finally { setWaiting(false); }
  }
  async function signOut() {
    try {
      await queue;
      await logout(account);
      setAccount(null);
    } catch (e) { warn(e.message); }
  }
  const { page, tab, root, scene, go, switchTab, backTab, reduced } =
    useNavigation();
  const dock = useDockInsets();
  const library = tab === "mine";
  const [showDishes, setDishes] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleted, undo] = useState(null);
  const [db, set] = useState(null),
    [error, warn] = useState(notice),
    [day, date] = useState(dateKey(new Date())),
    [today, now] = useState(day);
  const [month, setMonth] = useState(day.slice(0, 7));
  const [dateMenu, setDateMenu] = useState(null);
  const diaryScroll = useRef(null);
  useEffect(() => {
    if (page !== "calendar") setMonth(day.slice(0, 7));
  }, [day, page]);
  const goalsOrigin = useRef("home");
  function openGoals() {
    goalsOrigin.current = page;
    go("goals");
  }
  const [expanded, expand] = useState(null);
  const [selectedMeal, setMeal] = useState(null);
  const meal = library ? null : selectedMeal;
  function startEntry(target, origin, group) {
    setMeal(group);
    date(target);
    query("");
    cooking(false);
    go("search", origin);
  }
  const [q, query] = useState(""),
    [food, select] = useState(null),
    [amount, weight] = useState("100"),
    [piece, unit] = useState(false);
  const recipeDraft = useRef(null);
  const [productCode, setProductCode] = useState(null);
  const [fields, edit] = useState([]),
    [parts, ingredients] = useState([]),
    [recipe, cooking] = useState(false),
    [yieldG, output] = useState("");
  const [url, address] = useState(""),
    [token, secret] = useState(""),
    [status, message] = useState(""),
    [connection, link] = useState(account ? { account, url: "https://food.sizylab.ru" } : null);
  const live = useRef(null),
    busy = useRef(false);
  const update = useFoodUpdate();
  const failedWrite = useRef(false);
  async function applyUpdate() {
    await queue;
    if (failedWrite.current || busy.current || !mounted.current) return;
    window.location.replace("/");
  }
  const [offlineReady, setOfflineReady] = useState(false);
  const [catalogState, setCatalogState] = useState("loading");
  useEffect(() => {
    if (!db || catalogState !== "loading") return;
    let active = true;
    loadCatalog().then(
      () => active && setCatalogState("ready"),
      () => active && setCatalogState("failed"),
    );
    return () => { active = false; };
  }, [!!db, catalogState]);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    if (Platform.OS === "web" && "serviceWorker" in navigator)
      navigator.serviceWorker.ready.then(() => {
        if (mounted.current) setOfflineReady(true);
      });
  }, []);
  function save(change, fromServer = false) {
    const previous = live.current;
    const next = { ...previous, ...change };
    live.current = next;
    set(next);
    if (connection && !fromServer)
      message(Platform.OS === "web" && !navigator.onLine
        ? "Офлайн · изменения на устройстве" : "Ожидание синхронизации");
    queue = queue
      .then(() => Platform.OS === "web"
        ? diaryStorage.setItem(key, JSON.stringify(next), previous.items)
        : diaryStorage.setItem(key, JSON.stringify(next)))
      .then(() => { failedWrite.current = false; setStorageError(""); })
      .catch(() => {
        failedWrite.current = true;
        setStorageError("Не удалось сохранить данные на устройстве");
      });
  }
  useEffect(() => {
    mounted.current = true;
    diaryStorage.getItem(key)
      .then((s) => {
        live.current = s ? JSON.parse(s) : initial;
        set(live.current);
      })
      .catch(() => warn("Не удалось открыть дневник"));
    if (account) {
      diaryStorage.getItem(guestKey).then(raw => {
        const local = JSON.parse(raw);
        if (local && (Object.keys(local.items).length || Object.keys(local.custom).length || Object.keys(local.excludedDays || {}).length || (local.goals && !live.current?.goals)))
          setGuest(local);
      }).catch(() => warn("Не удалось загрузить гостевой дневник"));
    } else if (Platform.OS !== "web")
      connect()
        .then((c) => {
          link(c);
          address(c?.url || "");
        })
        .catch(() => message("Ключ недоступен"));
    return () => { mounted.current = false; };
  }, []);
  const [syncing, setSyncing] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [verified, setVerified] = useState(false);
  async function refresh(c = connection, first = false, permissions) {
    if (!mounted.current || !c || !live.current || busy.current) return;
    if (Platform.OS === "web" && !navigator.onLine) {
      setVerified(false);
      message("Офлайн · изменения на устройстве");
      return;
    }
    busy.current = true;
    setSyncing(true);
    if (permissions) message("Сохраняем разрешения…");
    try {
      const snapshot = live.current;
      const { items, custom, removed, approved, rights } = snapshot;
      const remote = await sync(c, {
        ...uploadEntries(items),
        ...uploadGoals(snapshot),
        ...uploadDays(snapshot),
        custom,
        removed,
        approved,
        ...(permissions ? { rights: permissions } : account ? {} : { rights }),
      });
      if (!mounted.current) return;
      if (first) {
        await connect(c);
        link(c);
        secret("");
      }
      const newer = snapshot !== live.current;
      if (!remote.corrections && Object.values(items).some(item => item._base))
        throw Error("Обновите сервер для синхронизации правок");
      const change = {
        ...mergeEntries(snapshot, live.current, remote),
        ...mergeGoals(snapshot, live.current, remote),
        ...mergeDays(snapshot, live.current, remote),
        pendingCustom: remote.pendingCustom || {},
      };
      if (account) change.rights = remote.rights;
      for (const k of ["custom", "removed", "approved"])
        change[k] = { ...remote[k], ...live.current[k] };
      if (
        JSON.stringify(change) !==
        JSON.stringify(
          Object.fromEntries(
            Object.keys(change).map((k) => [k, live.current[k]]),
          ),
        )
      )
        save(change, true);
      setReauth(false);
      setVerified(true);
      if (newer) {
        message("Ожидание синхронизации");
        setTimeout(() => refresh(c), 0);
      } else message(permissions ? "Разрешения сохранены" : "Синхронизировано");
    } catch (e) {
      setVerified(false);
      if (e.reauth) setReauth(true);
      message(Platform.OS === "web" && !navigator.onLine ?
        "Офлайн · изменения на устройстве" : "Нет синхронизации. " + e.message);
    } finally {
      busy.current = false;
      setSyncing(false);
    }
  }
  useEffect(() => {
    const tick = () => {
      now(dateKey(new Date()));
      if (AppState.currentState !== "background") refresh();
    };
    tick();
    const timer = setInterval(tick, 20000);
    const sub = AppState.addEventListener("change", tick);
    if (Platform.OS === "web") {
      window.addEventListener("online", tick);
      window.addEventListener("offline", tick);
    }
    return () => {
      if (Platform.OS === "web") {
        window.removeEventListener("online", tick);
        window.removeEventListener("offline", tick);
      }
      clearInterval(timer);
      sub.remove();
    };
  }, [connection, !!db]);
  useEffect(() => {
    if (connection) {
      const t = setTimeout(() => refresh(), 350);
      return () => clearTimeout(t);
    }
  }, [db, connection]);
  const dark = (db?.theme || "light") !== "light";
  function back() {
    if (page === "scanner") {
      go("search");
      return true;
    }
    if (page === "create" && recipe) edit(recipeDraft.current);
    if (page === "goals") {
      go(goalsOrigin.current);
      return true;
    }
    if (page === "chatgpt") {
      go("settings");
      return true;
    }
    if (root) return backTab();
    go(
      page === "portion" || page === "create" || page === "dish"
        ? (library && !recipe) || (library && page === "dish")
          ? "mine"
          : "search"
        : page === "search" && recipe
          ? "dish"
          : tab,
    );
    if (page === "dish") cooking(false);
    return true;
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [page, recipe, tab, reduced]);
  const colors = palette(dark);
  const { bg, card, fg, muted, accent, on, accentText } = colors;
  useEffect(() => {
    if (Platform.OS !== "web") return;
    document.documentElement.style.setProperty("--sizy-top-edge", bg);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
  }, [bg]);
  const txt = (s, size = 16, color = fg, bold = false, style = {}) => (
    <Text
      style={{
        fontSize: size,
        color,
        fontFamily: bold ? "Manrope700" : "Manrope500",
        fontVariant: ["tabular-nums"],
        ...style,
      }}
    >
      {s}
    </Text>
  );
  const tile = { padding: 15, borderRadius: 17, backgroundColor: card };
  const btn = (label, fn, primary = false, disabled = false) => (
    <Touch
      reduced={reduced}
      disabled={disabled}
      onPress={fn}
      style={({ pressed }) => ({
        ...tile,
        alignItems: "center",
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        backgroundColor: primary ? colors.accentText : card,
      })}
    >
      {txt(label, 17, primary ? bg : fg, true)}
    </Touch>
  );
  const icon = (name, label, fn) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={fn}
      style={{ padding: 11 }}
    >
      <Feather name={name} size={22} color={fg} />
    </Pressable>
  );
  const input = (
    placeholder,
    value,
    onChangeText,
    numeric = false,
    opts = {},
  ) => (
    <TextInput
      {...{ placeholder, value, onChangeText }}
      accessibilityLabel={placeholder}
      placeholderTextColor={muted}
      keyboardType={numeric ? "decimal-pad" : "default"}
      style={{
        ...tile,
        color: fg,
        fontSize: 17,
        fontFamily: "Manrope500",
        minHeight: 52,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
      }}
      {...opts}
    />
  );
  useEffect(() => {
    if (Platform.OS === "web" && (db || error)) {
      window.dispatchEvent(new Event("food-ready"));
    }
  }, [!!db, !!error]);
  if (!db)
    return (
      <View style={[flex, { backgroundColor: bg, justifyContent: "center", padding: 24, gap: 16 }]}>
        {txt(error || "Открываем дневник…")}
        {error && Platform.OS === "web" && btn("Повторить запуск", () => window.location.reload(), true)}
      </View>
    );
  const all = Object.values(db.items)
    .filter((x) => !db.removed[x.id])
    .sort((a, b) => b.time - a.time);
  const pending = all.filter((x) => x.pending && !db.approved[x.id]);
  const goals = dailyGoals(db.goals?.slice(1));
  const custom = Object.values(db.custom).filter((f) => !db.removed[f.id]);
  const proposals = Object.values(db.pendingCustom || {}).filter(
    (f) => !db.removed[f.id] && !db.approved[f.id] && !db.custom[f.id],
  );
  function acceptFood(food) {
    save({
      approved: { ...db.approved, [food.id]: true },
      custom: { ...db.custom, [food.id]: food },
    });
    setDishes(Boolean(food.parts));
  }
  const recent = all.filter((x) => !pending.includes(x));
  const code = barcode(q);
  const fast = code ? null : quick(q, custom);
  const results = fast
    ? []
    : q.trim()
      ? search(q, custom, 30, db.offCache)
      : [
          ...new Map(
            [...recent, ...custom, ...search("", [], 10)]
              .slice(0, 100)
              .map((x) => [x.name, x]),
          ).values(),
        ];
  const active = meal && page === "search" ? groupMeals(recent.filter(x => x.day === day)).find(g => g.id === meal) : null;
  function add(f, g, group = meal) {
    const x = {
      id: randomUUID(),
      v: f.v,
      name: f.name,
      piece: f.piece,
      g,
      day,
      time: Date.now(),
      ...(group && !recipe ? {meal: group} : {}),
    };

    if (recipe) {
      ingredients([...parts, x]);
      go("dish");
    } else {
      save({ items: { ...db.items, [x.id]: x } });
      if (group && page !== "home") {
        query("");
        if (page === "search") diaryScroll.current?.scrollTo({y:0,animated:false});
        go("search");
      } else go("home");
    }
  }
  function choose(f) {
    select(f);
    weight(String(f.g || (f.piece ? 1 : 100)));
    unit(!!f.piece && !f.g);
    go("portion");
  }
  function correct(draft, id, revision = randomUUID()) {
    const current = live.current;
    const updated = revise(current.items[id], draft, revision);
    const conflicts = { ...current.conflicts };
    delete conflicts[id];
    save({ items: { ...current.items, [id]: updated }, conflicts });
    date(updated.day);
    go("home");
  }
  function review(draft, local) {
    const x = db.items[draft.id];
    if (!x || db.removed[x.id] || (!local && (x._base || db.removed[draft.revision]))) return null;
    const describe = item => mealInfo(item.meal).name + " · " + item.name + " · " + fmt(item.g) + " г · " + item.day;
    return (
      <View key={draft.revision} style={{ ...tile, gap: 8 }}>
        {txt(local ? "Запись изменена на другом устройстве" : "Правка от ChatGPT", 16, accentText, true)}
        {txt("Сейчас · " + describe(x), 15, muted)}
        {txt(details(sum([x])) + " · " + fmt(sum([x])[0]) + " ккал", 14, muted)}
        {txt((local ? "Ваша версия · " : "Предложение · ") + describe(draft), 16, fg, true)}
        {power(sum([draft]))}
        {btn(local ? "Применить мою версию" : "Принять правку",
          () => correct(draft, x.id, local ? randomUUID() : draft.revision), true)}
        {btn("Оставить как есть", () => {
          if (!local) return flag("removed", { id: draft.revision });
          const conflicts = { ...db.conflicts };
          delete conflicts[x.id];
          save({ conflicts });
        })}
      </View>
    );
  }
  function flag(k, x) {
    save({ [k]: { ...db[k], [x.id]: true } });
  }
  const g = num(amount) * (piece ? food?.piece : 1);
  const dish = page === "dish",
    mass = num(yieldG || String(parts.reduce((n, x) => n + x.g, 0)));
  const created = {
    id: "",
    name: fields[0]?.trim(),
    v: dish
      ? sum(parts).map((n) => (n * 100) / mass)
      : fields.slice(1).map(num),
  };
  const autoEnergy = !dish && fields.length === 5 && !fields[1].trim();
  if (autoEnergy)
    created.v[0] = Math.round(
      created.v[1] * 4 + created.v[2] * 9 + created.v[3] * 4,
    );
  const mine = custom
    .filter((f) => Boolean(f.parts) === showDishes)
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
  function create(wantDish, suggestedName = "") {
    const attached = !wantDish && (!library || recipe) ? code : null;
    setProductCode(attached);
    if (recipe && !wantDish) recipeDraft.current = fields;
    const name = attached ? suggestedName : library ? "" : q;
    edit(wantDish ? [name] : [name, "", "", "", ""]);
    if (wantDish) {
      ingredients([]);
      output("");
      cooking(true);
    }
    go(wantDish ? "dish" : "create");
  }
  const power = (v) => (
    <View style={{ gap: 6 }}>
      {txt(Math.round(v[0]) + " ккал", 24, fg, true)}
      {txt(details(v), 15, muted)}
    </View>
  );
  const summary = (values, label, caption) => (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Открыть цели и статистику по дням"
      testID={home ? "daily-summary" : "monthly-summary"}
      onPress={openGoals}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Summary {...{ values, goals, colors, txt, fmt, label, caption }} />
    </Pressable>
  );
  const titles = {
    calendar: "Календарь",
    mine: "Мои",
    search: recipe ? "Ингредиент" : meal ? mealInfo(meal).name : "Добавить",
    scanner: "Штрихкод",
    edit: "Изменить запись",
    portion: "Порция",
    create: "Свой продукт",
    dish: "Своё блюдо",
    settings: "Настройки",
    goals: "Цели и статистика",
    chatgpt: "ChatGPT",
  };
  const home = page === "home";
  return (
    <SafeAreaView
      // Tabs scroll under the dock. Only secondary screens pad the whole bottom.
      edges={Platform.OS === "web"
        ? (root ? [] : ["bottom"])
        : (root ? ["top", "left", "right"] : undefined)}
      style={{ flex: 1, backgroundColor: bg }}
    >
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 540,
          alignSelf: "center",
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: root ? 0 : 10,
          gap: 12,
        }}
      >
        <Animated.View style={scene}>
          <View style={[row, { minHeight: 44 }]}>
            {!root && icon("chevron-left", "Назад", back)}
            {home && (
              <Image
                accessible={false}
                source={require("./assets/mark.png")}
                style={{ width: 23, height: 29, resizeMode: "contain", marginRight: -4 }}
              />
            )}
            {txt(home ? "Sizy Food" : titles[page], 23, fg, true, {flex:1,fontFamily:"Manrope800",letterSpacing:-.9})}
            {page === "search" && meal && !recipe && (
              <Pressable onPress={()=>go("home")} accessibilityRole="button" hitSlop={8}>
                {txt("Готово",16,accentText,true)}
              </Pressable>
            )}
            {page === "search" && icon("camera", "Сканировать штрихкод", () => go("scanner"))}
            {root && !account && !connection && (
              <Pressable disabled={waiting} onPress={() => go("settings")} style={{padding: 8}}>
                {txt("Войти", 16, accentText, true)}
              </Pressable>
            )}
            {root && icon("settings", "Настройки", () => go("settings"))}
          </View>
          {!recipe && (page === "search" || page === "portion") &&
            txt((meal && page === "portion" ? mealInfo(meal).name + " · " : "Запись на ") + longDate(day), 15, muted)}
          {update.available && (root || page === "settings") &&
            btn("Обновить Sizy Food", applyUpdate, true, syncing || !!storageError)}
          {storageError && txt(storageError, 15, colors.error)}
          {error && txt(error, 15, colors.error)}
          {account && root && txt(account.name + " · " + (status || "Синхронизация…"), 14, muted)}
          {account && guest && home && root && (
            <View style={{...tile, gap: 8}}>
              {txt("Добавить гостевой дневник в аккаунт " + account.name + "?", 16, fg, true)}
              {txt("Локальная копия останется на устройстве.", 14, muted)}
              <View style={row}>
                <View style={flex}>{btn("Добавить", () => {
                  const merged = importDays(live.current, guest);
                  for (const k of ["items","custom","removed","approved"])
                    merged[k] = {...guest[k], ...live.current[k]};
                  if (guest.goals && !live.current.goals)
                    merged.goals = guest.goals;
                  save(merged);
                  setGuest(null);
                }, true)}</View>
                <View style={flex}>{btn("Пропустить", () => setGuest(null))}</View>
              </View>
            </View>
          )}
          {home || page === "calendar" ? (
            <DatePager
              bottomPadding={dock.contentPadding}
              key={page}
              value={home ? day : month}
              offset={home ? shift : monthOffset}
              change={home ? date : setMonth}
              reduced={reduced}
            >
              {(key, turn) => {
                if (!home)
                  return (
                    <Calendar
                      {...{
                        items: recent,
                        excludedDays: db.excludedDays,
                        month: key,
                        change: setMonth,
                        turn,
                        today,
                        txt,
                        icon,
                        summary,
                        openGoals,
                        dark,
                        card,
                        fg,
                        muted,
                        accentText,
                      }}
                      open={(d) => {
                        date(d);
                        switchTab("home");
                      }}
                    />
                  );
                const day = key;
                const excluded = !!db.excludedDays?.[day];
                const entries = recent.filter((x) => x.day === day);
                const groups = groupMeals(entries);
                const title =
                  day === today
                    ? "Сегодня"
                    : day === shift(today, -1)
                      ? "Вчера"
                      : day === shift(today, 1)
                        ? "Завтра"
                        : "";
                const caption = new Date(day + "T12:00:00").toLocaleDateString(
                  "ru-RU",
                  {
                    day: "numeric",
                    month: "long",
                    ...(day.slice(0, 4) !== today.slice(0, 4)
                      ? { year: "numeric" }
                      : {}),
                  },
                );
                return (
                  <>
                    <View
                      style={[
                        row,
                        { justifyContent: "space-between", marginBottom: 4 },
                      ]}
                    >
                      {[-1, 0, 1].map((step) =>
                        step === 0 ? (
                          <Pressable
                            key={step}
                            onPress={() => date(today)}
                            style={{
                              ...row,
                              flex: 1,
                              gap: 7,
                              justifyContent: "center",
                              flexWrap: "wrap",
                            }}
                          >
                            {!!title && txt(title, 17, fg, true)}
                            {txt(
                              caption,
                              title ? 14 : 17,
                              title ? muted : fg,
                              !title,
                            )}
                          </Pressable>
                        ) : (
                          <Pressable
                            key={step}
                            accessibilityRole="button"
                            accessibilityLabel={
                              step < 0 ? "Предыдущий день" : "Следующий день"
                            }
                            onPress={() => turn(step)}
                            hitSlop={4}
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 18,
                              backgroundColor: card,
                              justifyContent: "center",
                              alignItems: "center",
                            }}
                          >
                            <Feather
                              name={step < 0 ? "chevron-left" : "chevron-right"}
                              size={19}
                              color={fg}
                            />
                          </Pressable>
                        ),
                      )}
                    </View>
                    {summary(sum(entries))}
                    <View style={[tile, row, { paddingVertical: 9 }]}>
                      <Feather name={excluded ? "eye-off" : "bar-chart-2"} size={18} color={accentText} />
                      <View style={flex}>
                        {txt("Учитывать в статистике", 15, fg, true)}
                        {excluded && txt("День исключён из статистики", 13, muted)}
                      </View>
                      <Switch
                        accessibilityLabel="Учитывать в статистике"
                        value={!excluded}
                        trackColor={{ false: colors.border, true: accent }}
                        onValueChange={(include) => {
                          save(setDayExcluded(live.current, day, !include));
                        }}
                      />
                    </View>
                    {Object.values(db.conflicts || {}).map((x) =>
                      review(x, true),
                    )}
                    {Object.values(db.corrections || {}).map((x) =>
                      review(x, false),
                    )}
                    {pending.map((x) => (
                      <View key={x.id} style={{ ...tile, gap: 10 }}>
                        {txt(
                          "ChatGPT · " + mealInfo(x.meal).name + " · " + x.day,
                          14,
                          muted,
                        )}
                        {txt(x.name + "   " + fmt(x.g) + " г", 17, fg, true)}
                        {power(sum([x]))}
                        <View style={row}>
                          <View style={flex}>
                            {btn("Записать", () => flag("approved", x), true)}
                          </View>
                          {btn("Отклонить", () => flag("removed", x))}
                        </View>
                      </View>
                    ))}
                    {txt("Приёмы пищи", 19, fg, true, {
                      marginTop: 10,
                      marginBottom: 2,
                      letterSpacing: -0.5,
                      fontFamily: "Manrope800",
                    })}
                    {groups.map((group) => {
                      const open =
                        expanded?.day === day
                          ? expanded.id === group.id
                          : group.id === "unspecified" && groups.length === 1;
                      return (
                        <MealCard
                          key={group.id}
                          {...{ group, open, colors, reduced, fmt, details }}
                          onToggle={() =>
                            expand({ day, id: open ? null : group.id })
                          }
                          onAdd={() =>
                            startEntry(
                              day,
                              null,
                              group.id === "unspecified" ? null : group.id,
                            )
                          }
                          onEdit={(x) => {
                            setEditing(x);
                            go("edit");
                          }}
                          onRemove={(x) => {
                            flag("removed", x);
                            undo(x);
                          }}
                        />
                      );
                    })}
                    {!entries.length && txt("Пока нет записей", 16, muted)}
                    {deleted?.day === day &&
                      btn("Вернуть " + deleted.name, () => {
                        add(deleted, deleted.g, deleted.meal || null);
                        undo(null);
                      })}
                  </>
                );
              }}
            </DatePager>
          ) : (
          <ScrollView
            ref={diaryScroll}
            key={page}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              gap: 12,
              paddingBottom: root ? dock.contentPadding : 24,
            }}
            showsVerticalScrollIndicator={false}
          >
            {page === "mine" && (
              <>
                {proposals.map((food) => (
                  <View key={food.id} style={{ ...tile, gap: 10 }}>
                    {txt(food.parts ? "Блюдо от ChatGPT" : "Продукт от ChatGPT", 14, accentText, true)}
                    {txt(food.name, 18, fg, true)}
                    {food.parts && txt(
                      food.parts.map((p) => p.name + " " + fmt(p.g) + " г").join(", ") +
                        ". Готовое блюдо " + fmt(food.mass) + " г",
                      14, muted,
                    )}
                    {food.piece && txt("Одна штука " + fmt(food.piece) + " г", 14, muted)}
                    {txt(Math.round(food.v[0]) + " ккал на 100 г", 15, fg)}
                    {txt(details(food.v), 14, accentText)}
                    <View style={row}>
                      <View style={flex}>
                        {btn("Сохранить", () => acceptFood(food), true)}
                      </View>
                      {btn("Отклонить", () => flag("removed", food))}
                    </View>
                  </View>
                ))}
                <View
                  style={{
                    ...row,
                    gap: 4,
                    padding: 4,
                    borderRadius: 15,
                    backgroundColor: card,
                  }}
                >
                  {["Продукты", "Блюда"].map((label, i) => (
                    <Pressable
                      key={label}
                      onPress={() => setDishes(i === 1)}
                      style={{
                        flex: 1,
                        borderRadius: 12,
                        paddingVertical: 12,
                        alignItems: "center",
                        backgroundColor:
                          showDishes === (i === 1)
                            ? colors.selected
                            : "transparent",
                      }}
                    >
                      {txt(
                        label,
                        16,
                        showDishes === (i === 1) ? accentText : muted,
                        true,
                      )}
                    </Pressable>
                  ))}
                </View>
                {mine.length === 0 && (
                  <View
                    style={{
                      gap: 9,
                      paddingVertical: 36,
                      alignItems: "center",
                    }}
                  >
                    <Feather
                      name={showDishes ? "book-open" : "package"}
                      size={32}
                      color={accentText}
                    />
                    {txt(
                      showDishes
                        ? "Пока нет своих блюд"
                        : "Пока нет своих продуктов",
                      18,
                      fg,
                      true,
                    )}
                    {txt(
                      showDishes
                        ? "Добавь ингредиенты и укажи вес готового блюда."
                        : "Внеси БЖУ с упаковки один раз.",
                      15,
                      muted,
                      false,
                      { textAlign: "center" },
                    )}
                  </View>
                )}
                {mine.map((f) => (
                  <Pressable
                    key={f.id}
                    onPress={() => choose(f)}
                    style={{ ...tile, gap: 7 }}
                  >
                    <View style={row}>
                      {txt(f.name, 17, fg, true, flex)}
                      <Feather name="chevron-right" size={18} color={muted} />
                    </View>
                    {txt(Math.round(f.v[0]) + " ккал на 100 г", 14, muted)}
                    {txt(details(f.v), 14, accentText)}
                    {f.parts &&
                      txt(f.parts.map((p) => p.name).join(", "), 14, muted)}
                  </Pressable>
                ))}
              </>
            )}
            {page === "edit" && (
              <EntryEditor
                entry={editing}
                current={!db.removed[editing.id] && db.items[editing.id]}
                onSave={draft => correct(draft, editing.id)}
                controls={{ colors, txt, row, icon, input, btn, power, num, shift, muted, error: colors.error }}
              />
            )}
            {page === "scanner" && (
              <>
                <Scanner colors={colors} onScan={(value) => {
                  const hit = lookup(value, custom, db.offCache);
                  query(value);
                  if (hit) choose(hit);
                  else go("search");
                }} />
                {btn("Ввести вручную", () => {
                  query("");
                  go("search");
                })}
              </>
            )}
            {page === "search" && (
              <>
                {input("Продукт, штрихкод или «2 банана»", q, query, false, {
                  autoFocus: !code,
                  clearButtonMode: "while-editing",
                })}
                {active && !recipe && !q && (
                  <View style={{...tile, gap:6, backgroundColor:colors.summaryBg}}>
                    <View style={row}>
                      {txt("Уже добавлено",15,muted,false,flex)}
                      {txt(Math.round(sum(active.items)[0])+" ккал",17,fg,true)}
                    </View>
                    {txt(active.items.map(x=>x.name+" "+fmt(x.g)+" г").join(" · "),15)}
                    {txt(details(sum(active.items)),14,accentText)}
                  </View>
                )}
                {catalogState === "loading" && txt("Загружаем полный каталог…", 14, muted)}
                {catalogState === "failed" && btn("Загрузить полный каталог повторно", () => setCatalogState("loading"))}
                {code && !results.length && catalogState !== "loading" ? (
                  <BarcodeFallback
                    key={code}
                    {...{ code, txt, btn, muted }}
                    onCreate={name => create(false, name)}
                    onFound={product => {
                      const recent = Object.entries(live.current.offCache || {}).slice(-199);
                      save({ offCache: { ...Object.fromEntries(recent), [code.padStart(14, "0")]: product } }, true);
                      choose(product);
                    }}
                  />
                ) : !recipe && (
                  <View style={row}>
                    <View style={flex}>
                      {btn("Свой продукт", () => create(false))}
                    </View>
                    <View style={flex}>
                      {btn("Своё блюдо", () => create(true))}
                    </View>
                  </View>
                )}
                {fast ? (
                  <View style={{ gap: 14 }}>
                    {txt(fast.food.name, 21, fg, true)}
                    {power(sum([{ ...fast.food, g: fast.g }]))}
                    {btn(
                      (recipe ? "В блюдо " : "Записать ") + fmt(fast.g) + " г",
                      () => add(fast.food, fast.g),
                      true,
                    )}
                  </View>
                ) : (
                  (!code || results.length > 0) && txt(q ? "Результаты" : "Недавние и популярные", 15, muted)
                )}
                <View style={{ gap: 5 }}>
                  {results.map((f) => (
                    <Pressable
                      key={f.id}
                      onPress={() => choose(f)}
                      style={{ ...tile, ...row }}
                    >
                      <View style={{ flex: 1, gap: 4 }}>
                        {txt(f.name, 17, fg, true)}
                        {txt(Math.round(f.v[0]) + " ккал на 100 г", 14, muted)}
                      </View>
                      <Feather name="chevron-right" size={18} color={muted} />
                    </Pressable>
                  ))}
                </View>
                {!fast && !code &&
                  !results.length &&
                  txt("Попробуйте название бренда или штрихкод", 16, muted)}
              </>
            )}
            {page === "portion" && (
              <>
                {txt(food.name, 25, fg, true)}
                {food.barcode && txt("Штрихкод   " + food.barcode, 14, muted)}
                {food.code && txt("Open Food Facts   " + food.code, 14, muted)}
                {food.parts && (
                  <View style={{ ...tile, gap: 8 }}>
                    {txt(
                      "Состав на " + fmt(food.mass) + " г",
                      15,
                      accentText,
                      true,
                    )}
                    {food.parts.map((part, i) => (
                      <View key={i} style={row}>
                        {txt(part.name, 15, fg, false, flex)}
                        {txt(fmt(part.g) + " г", 15, muted)}
                      </View>
                    ))}
                  </View>
                )}
                {food.piece &&
                  btn(piece ? "Ввести в граммах" : "Ввести в штуках", () => {
                    weight(
                      String(
                        Math.round((piece ? g : g / food.piece) * 100) / 100,
                      ),
                    );
                    unit(!piece);
                  })}
                {txt(
                  piece ? "Штук по " + fmt(food.piece) + " г" : "Масса, г",
                  16,
                  muted,
                )}
                {input("Количество", amount, weight, true, {
                  autoFocus: true,
                  selectTextOnFocus: true,
                })}
                <View style={row}>
                  {(piece ? [1, 2, 3] : [50, 100, 150, 200]).map((n) => (
                    <View style={flex} key={n}>
                      {btn(String(n), () => weight(String(n)))}
                    </View>
                  ))}
                </View>
                {grams(g) && power(sum([{ ...food, g }]))}
                {btn(
                  recipe
                    ? "В блюдо"
                    : "Записать " + (grams(g) ? fmt(g) + " г" : ""),
                  () => add(food, g),
                  true,
                  !grams(g),
                )}
              </>
            )}
            {(dish || page === "create") && (
              <>
                {!dish && productCode && txt("Штрихкод   " + productCode, 14, muted)}
                {input(
                  "Название",
                  fields[0] || "",
                  (t) => edit([t, ...fields.slice(1)]),
                  false,
                  { autoFocus: true },
                )}
                {!dish && (
                  <>
                    {txt("На 100 г", 18, fg, true, { marginTop: 10 })}
                    <View style={{ ...row, gap: 6 }}>
                      {["Белки, г", "Жиры, г", "Углеводы, г"].map(
                        (label, i) => (
                          <View key={label} style={{ flex: 1, gap: 6 }}>
                            {txt(label, 14, muted)}
                            {input(
                              label,
                              fields[i + 2],
                              (t) =>
                                edit(
                                  fields.map((a, j) => (j === i + 2 ? t : a)),
                                ),
                              true,
                              { placeholder: "0" },
                            )}
                          </View>
                        ),
                      )}
                    </View>
                    {txt("Ккал", 14, muted)}
                    {input(
                      "Ккал",
                      fields[1],
                      (t) => edit(fields.map((a, j) => (j === 1 ? t : a))),
                      true,
                      {
                        placeholder:
                          autoEnergy && Number.isFinite(created.v[0])
                            ? String(created.v[0])
                            : "Автоматически по БЖУ",
                      },
                    )}
                    {txt(
                      "Можно указать калорийность с упаковки или оставить расчёт по БЖУ.",
                      14,
                      muted,
                      false,
                      { lineHeight: 20 },
                    )}
                  </>
                )}
                {dish && (
                  <>
                    {parts.map((x) => (
                      <View key={x.id} style={row}>
                        {txt(x.name, 16, fg, false, flex)}
                        {txt(fmt(x.g) + " г")}
                        {icon("x", "Убрать", () =>
                          ingredients(parts.filter((p) => p !== x)),
                        )}
                      </View>
                    ))}
                    {btn("Добавить ингредиент", () => {
                      query("");
                      go("search");
                    })}
                    {txt("Вес готового блюда, г", 16, muted)}
                    {input(
                      String(parts.reduce((n, x) => n + x.g, 0)),
                      yieldG,
                      output,
                      true,
                    )}
                    {grams(mass) && (
                      <>
                        {txt("На 100 г", 15, muted)}
                        {power(created.v)}
                      </>
                    )}
                  </>
                )}
                {btn(
                  "Сохранить",
                  () => {
                    const f = {
                      ...created,
                      ...(!dish && productCode ? { barcode: productCode } : {}),
                      id: randomUUID(),
                      ...(dish
                        ? {
                            parts: parts.map(({ name, g, v }) => ({
                              name,
                              g,
                              v,
                            })),
                            mass,
                          }
                        : {}),
                    };
                    save({ custom: { ...db.custom, [f.id]: f } });
                    query("");
                    if (recipe && !dish) {
                      edit(recipeDraft.current);
                      return choose(f);
                    }
                    cooking(false);
                    if (library) {
                      setDishes(dish);
                      go("mine");
                    } else choose(f);
                  },
                  true,
                  !valid(created) || (dish && (!parts.length || !grams(mass))),
                )}
              </>
            )}
            {page === "chatgpt" && account && (
              <>
                {txt("Доступ к дневнику", 20, fg, true)}
                {txt(account.name, 16, accentText, true)}
                {[
                  ["read", "Чтение дневника", "Показывать ChatGPT записи, калории, КБЖУ и личные продукты."],
                  ["write", "Добавление и правка еды", "Проверять записи и правки в дневнике, продукты и блюда в «Мои». Для правок нужно чтение."],
                  ["auto", "Запись без подтверждения", "Сразу сохранять записи, исправления, продукты и блюда от ChatGPT."],
                ].map(([field, label, detail]) => {
                  const disabled = syncing || !verified || (field === "auto" && !db.rights.write);
                  return (
                    <View key={field} style={[tile, row]}>
                      <View style={[flex, { gap: 5 }]}>
                        {txt(label, 16, fg, true)}
                        {txt(detail, 14, muted, false, { lineHeight: 20 })}
                      </View>
                      <Switch
                        accessibilityLabel={label}
                        value={db.rights[field]}
                        disabled={disabled}
                        trackColor={{ false: colors.border, true: accent }}
                        onValueChange={(value) => {
                          const next = { ...live.current.rights, [field]: value };
                          if (!next.write) next.auto = false;
                          refresh(connection, false, next);
                        }}
                      />
                    </View>
                  );
                })}
                {txt(status, 15, verified ? muted : colors.error)}
                {btn("Обновить", () => refresh(), false, syncing)}
                {(db.rights.read || db.rights.write) && btn("Отключить доступ", () =>
                  refresh(connection, false, { read: false, write: false, auto: false }), false, syncing)}
                {txt("Как подключить", 20, fg, true, { marginTop: 10 })}
                {txt("В ChatGPT добавьте MCP-сервер с OAuth и войдите в тот же аккаунт Sizy Food.", 15, muted)}
                <Text selectable style={{ color: accentText, fontSize: 16 }}>https://food.sizylab.ru/mcp</Text>
                {btn("Открыть ChatGPT", () => Linking.openURL("https://chatgpt.com/plugins"), true)}
              </>
            )}
            {page === "goals" && (
              <Trends
                {...{ goals, colors, txt, fmt, input, btn, icon }}
                items={recent}
                excludedDays={db.excludedDays}
                end={goalsOrigin.current === "home" ? day :
                  goalsOrigin.current === "calendar" && month !== today.slice(0, 7)
                    ? shift(monthOffset(month, 1) + "-01", -1)
                    : today}
                saveGoals={(values) => {
                  save({ goals: values, goalsPending: true });
                  back();
                }}
                openDay={(selected) => {
                  date(selected);
                  go("home");
                }}
              />
            )}
            {page === "settings" && (
              <>
                {txt("Аккаунт Sizy Food", 20, fg, true)}
                {offlineReady && txt("Дневник доступен офлайн", 15, muted)}
                {offlineReady && !update.available && btn("Проверить обновления", update.check)}
                {!update.available && !!update.status && txt(update.status, 14, muted)}
                {account ? (
                  <>
                    {txt(account.name, 17, fg, true)}
                    {txt(status || "Загрузка дневника…", 15, muted)}
                    {reauth
                      ? btn("Войти заново", () => signIn(false), true, waiting)
                      : btn("Синхронизировать", () => refresh(), true)}
                    {btn("ChatGPT", () => { go("chatgpt"); refresh(); })}
                    {btn("Выйти из аккаунта", signOut)}
                  </>
                ) : connection ? txt("Отключите ключ устройства для входа в аккаунт.", 15, muted) : (
                  <>
                    {txt("Сейчас дневник хранится на этом устройстве. После входа записи и рецепты будут доступны на других устройствах.", 15, muted)}
                    {btn("Зарегистрироваться", () => signIn(true), true, waiting)}
                    {btn("Войти в аккаунт", () => signIn(false), false, waiting)}
                  </>
                )}
                {btn("Цели на день", openGoals)}
                {txt("Оформление", 20, fg, true)}
                <View style={row}>
                  {["dark", "light"].map((theme, i) => (
                    <View key={theme} style={flex}>
                      {btn(
                        i ? "Светлое" : "Тёмное",
                        () => save({ theme }),
                        dark === !i,
                      )}
                    </View>
                  ))}
                </View>
                {txt("Каталог", 20, fg, true, { marginTop: 16 })}
                <Pressable
                  onPress={() =>
                    Linking.openURL("https://world.openfoodfacts.org/data")
                  }
                >
                  {txt("Open Food Facts · Россия и СНГ", 16, accentText, true)}
                </Pressable>
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      "https://opendatacommons.org/licenses/odbl/1-0/",
                    )
                  }
                >
                  {txt(
                    "Данные участников Open Food Facts, ODbL 1.0. Сверяйте значения с этикеткой.",
                    14,
                    muted,
                    false,
                    { lineHeight: 20 },
                  )}
                </Pressable>
                {!account && Platform.OS !== "web" && (
                  <>
                    {txt("ChatGPT · ключ устройства", 20, fg, true)}

                    {txt(
                      status ||
                        "Для синхронизации нужен личный сервер Sizy Food",
                      16,
                      muted,
                    )}
                    {!connection ? (
                      <>
                        {input(
                          "https://food.example.org",
                          url,
                          address,
                          false,
                          {
                            autoCapitalize: "none",
                          },
                        )}
                        {input("Ключ устройства", token, secret, false, {
                          secureTextEntry: true,
                        })}
                        {btn(
                          "Синхронизировать дневник",
                          () => refresh({ url, token }, true),
                          true,
                        )}
                      </>
                    ) : (
                      <>
                        {Object.entries({
                          read: "Чтение дневника",
                          write: "Добавление и правка еды",
                          auto: "Запись без подтверждения",
                        }).map(([k, l]) => (
                          <View key={k} style={row}>
                            {txt(l, 16, fg, false, flex)}
                            {btn(
                              db.rights[k] ? "Вкл" : "Выкл",
                              () => {
                                save({
                                  rights: { ...db.rights, [k]: !db.rights[k] },
                                });
                                message("Ожидание синхронизации");
                              },
                              db.rights[k],
                            )}
                          </View>
                        ))}
                        {txt(
                          "Права меняются на сервере после синхронизации. Перед отключением отзовите доступ.",
                          15,
                          muted,
                        )}
                        {btn("Отключить телефон", async () => {
                          await connect(null);
                          link(null);
                          message("");
                        })}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </ScrollView>
          )}
        </Animated.View>
        {root && (
          <Dock
            {...{ tab, reduced, dark, colors }}
            bottom={dock.bottom}
            select={switchTab}
            actionLabel={
              library
                ? showDishes
                  ? "Создать блюдо"
                  : "Создать продукт"
                : "Добавить еду"
            }
            action={(origin) => {
              if (library) return create(showDishes);
              const current = dateKey(new Date());
              now(current);
              setDateMenu({ day, today: current, origin });
            }}
          />
        )}
        {dateMenu && (
          <MealSheet
            {...dateMenu}
            colors={colors}
            reduced={reduced}
            onClose={(target) => {
              setDateMenu(null);
              if (target) startEntry(target.day, dateMenu.origin, target.meal);
            }}
          />
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
