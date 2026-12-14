import React, { useEffect, useState, useRef } from "react";
import {
  View,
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
import AsyncStorage from "@react-native-async-storage/async-storage";
import { randomUUID } from "expo-crypto";
import Feather from "@expo/vector-icons/Feather";
import { search, sum, valid, grams, quick } from "./foods";
import { connect, sync } from "./sync";

const dateKey = (d) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
const shift = (day, n) => {
  let d = new Date(day + "T12:00:00");
  d.setDate(d.getDate() + n);
  return dateKey(d);
};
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
const key = "food-1";
let queue = Promise.resolve();
export default function App() {
  return (
    <SafeAreaProvider>
      <Diary />
    </SafeAreaProvider>
  );
}
function Diary() {
  const [deleted, undo] = useState(null);
  const [db, set] = useState(null),
    [error, warn] = useState(""),
    [page, go] = useState("home"),
    [day, date] = useState(dateKey(new Date())),
    [today, now] = useState(day);
  const [q, query] = useState(""),
    [food, select] = useState(null),
    [amount, weight] = useState("100"),
    [piece, unit] = useState(false);
  const [fields, edit] = useState([]),
    [parts, ingredients] = useState([]),
    [recipe, cooking] = useState(false),
    [yieldG, output] = useState("");
  const [url, address] = useState(""),
    [token, secret] = useState(""),
    [status, message] = useState(""),
    [connection, link] = useState(null);
  const live = useRef(null),
    busy = useRef(false);
  function save(change) {
    const next = { ...live.current, ...change };
    live.current = next;
    set(next);
    queue = queue
      .then(() => AsyncStorage.setItem(key, JSON.stringify(next)))
      .then(() => warn(""))
      .catch(() => warn("Не удалось сохранить данные на устройстве"));
  }
  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((s) => {
        live.current = s ? JSON.parse(s) : initial;
        set(live.current);
      })
      .catch(() => warn("Не удалось открыть дневник"));
    if (Platform.OS !== "web")
      connect()
        .then((c) => {
          link(c);
          address(c?.url || "");
        })
        .catch(() => message("Ключ недоступен"));
  }, []);
  async function refresh(c = connection, first = false) {
    if (!c || !live.current || busy.current) return;
    busy.current = true;
    try {
      const { items, custom, removed, approved, rights } = live.current;
      const remote = await sync(c, {
        items,
        custom,
        removed,
        approved,
        rights,
      });
      if (first) {
        await connect(c);
        link(c);
        secret("");
      }
      const change = {};
      for (const k of ["items", "custom", "removed", "approved"])
        change[k] = { ...remote[k], ...live.current[k] };
      if (
        JSON.stringify(change) !==
        JSON.stringify(
          Object.fromEntries(
            Object.keys(change).map((k) => [k, live.current[k]]),
          ),
        )
      )
        save(change);
      message("Синхронизировано");
    } catch (e) {
      message("Нет синхронизации. " + e.message);
    } finally {
      busy.current = false;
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
    return () => {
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
  const dark = (db?.theme || "dark") !== "light";
  function back() {
    go(
      page === "portion" || page === "create" || page === "dish"
        ? "search"
        : page === "search" && recipe
          ? "dish"
          : "home",
    );
    if (page === "dish") cooking(false);
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (page === "home") return false;
      back();
      return true;
    });
    return () => sub.remove();
  }, [page, recipe]);
  const [bg, card, fg, muted, accent, on] = dark
    ? ["#141414", "#1e1e1e", "#f2f2ef", "#aaa9a4", "#e09a2d", "#141414"]
    : ["#fff", "#f5f5f5", "#171717", "#666", "#171717", "#fff"];
  const txt = (s, size = 16, color = fg, bold = false, style = {}) => (
    <Text
      style={{
        fontSize: size,
        color,
        fontWeight: bold ? "700" : "400",
        fontVariant: ["tabular-nums"],
        ...style,
      }}
    >
      {s}
    </Text>
  );
  const tile = { padding: 15, borderRadius: 14, backgroundColor: card };
  const btn = (label, fn, primary = false, disabled = false) => (
    <Pressable
      disabled={disabled}
      onPress={fn}
      style={({ pressed }) => ({
        ...tile,
        alignItems: "center",
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        backgroundColor: primary ? accent : card,
      })}
    >
      {txt(label, 17, primary ? on : fg, true)}
    </Pressable>
  );
  const icon = (name, label, fn) => (
    <Pressable accessibilityLabel={label} onPress={fn} style={{ padding: 11 }}>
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
        minHeight: 52,
        ...(Platform.OS === "web" ? { outlineStyle: "none" } : {}),
      }}
      {...opts}
    />
  );
  if (!db)
    return <View style={[flex, { backgroundColor: bg }]}>{txt(error)}</View>;
  const all = Object.values(db.items)
    .filter((x) => !db.removed[x.id])
    .sort((a, b) => b.time - a.time);
  const pending = all.filter((x) => x.pending && !db.approved[x.id]);
  const entries = all.filter((x) => x.day === day && !pending.includes(x));
  const total = sum(entries);
  const custom = Object.values(db.custom);
  const recent = all.filter((x) => !pending.includes(x));
  const fast = quick(q, custom);
  const results = fast
    ? []
    : q.trim()
      ? search(q, custom)
      : [
          ...new Map(
            [...recent, ...custom, ...search("", [], 10)]
              .slice(0, 100)
              .map((x) => [x.name, x]),
          ).values(),
        ];
  function add(f, g) {
    const x = {
      id: randomUUID(),
      v: f.v,
      name: f.name,
      piece: f.piece,
      g,
      day,
      time: Date.now(),
    };

    if (recipe) {
      ingredients([...parts, x]);
      go("dish");
    } else {
      save({ items: { ...db.items, [x.id]: x } });
      go("home");
    }
  }
  function choose(f) {
    select(f);
    weight(String(f.g || (f.piece ? 1 : 100)));
    unit(!!f.piece && !f.g);
    go("portion");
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
  const power = (v) => (
    <View style={{ gap: 6 }}>
      {txt(Math.round(v[0]) + " ккал", 24, fg, true)}
      {txt(details(v), 15, muted)}
    </View>
  );
  const titles = {
    search: recipe ? "Ингредиент" : "Добавить",
    portion: "Порция",
    create: "Свой продукт",
    dish: "Своё блюдо",
    settings: "Настройки",
  };
  const title =
    day === today
      ? "Сегодня"
      : day === shift(today, -1)
        ? "Вчера"
        : new Date(day + "T12:00:00").toLocaleDateString("ru-RU", {
            day: "numeric",
            month: "long",
            year: "numeric",
          });
  const home = page === "home";
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 540,
          alignSelf: "center",
          paddingHorizontal: 18,
          paddingVertical: 10,
          gap: 12,
        }}
      >
        <View style={row}>
          {!home && icon("chevron-left", "Назад", back)}
          {txt(home ? "Sizy Food" : titles[page], 25, fg, true, flex)}
          {home && icon("settings", "Настройки", () => go("settings"))}
        </View>
        {error && txt(error, 15, "#C87575")}
        <ScrollView
          key={page}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ gap: 12, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          {home && (
            <>
              <View style={[row, { justifyContent: "space-between" }]}>
                {icon("chevron-left", "Предыдущий день", () =>
                  date(shift(day, -1)),
                )}
                <Pressable onPress={() => date(today)}>
                  {txt(title, 18, fg, true)}
                </Pressable>
                {icon("chevron-right", "Следующий день", () =>
                  date(shift(day, 1)),
                )}
              </View>
              <View style={{ ...tile, padding: 20, gap: 18 }}>
                <View style={[row, { alignItems: "baseline" }]}>
                  {txt(Math.round(total[0]), 52, accent, true, {
                    letterSpacing: -2,
                  })}
                  {txt("ккал", 18, muted)}
                </View>
                <View style={row}>
                  {["Белки", "Жиры", "Углеводы"].map((s, i) => (
                    <View key={s} style={{ flex: 1, gap: 5 }}>
                      {txt(s, 14, muted)}
                      {txt(fmt(total[i + 1]) + " г", 20, fg, true)}
                    </View>
                  ))}
                </View>
              </View>
              {pending.map((x) => (
                <View key={x.id} style={{ ...tile, gap: 10 }}>
                  {txt("ChatGPT   " + x.day, 14, muted)}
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
              {txt("Дневник", 21, fg, true, { marginTop: 14 })}
              <View style={{ gap: 5 }}>
                {entries.map((x, i) => (
                  <View
                    key={x.id}
                    style={{
                      ...tile,
                      ...row,
                      borderTopLeftRadius: i ? 4 : 14,
                      borderTopRightRadius: i ? 4 : 14,
                      borderBottomLeftRadius: i === entries.length - 1 ? 14 : 4,
                      borderBottomRightRadius:
                        i === entries.length - 1 ? 14 : 4,
                      paddingRight: 4,
                    }}
                  >
                    <View style={{ flex: 1, gap: 4 }}>
                      {txt(x.name, 17, fg, true)}
                      {txt(
                        fmt(x.g) +
                          " г" +
                          (x.source
                            ? x.estimated
                              ? "   Оценка ChatGPT"
                              : "   ChatGPT"
                            : ""),
                        14,
                        muted,
                      )}
                    </View>
                    {txt(Math.round(sum([x])[0]) + " ккал", 15)}
                    {icon("x", "Удалить " + x.name, () => {
                      flag("removed", x);
                      undo(x);
                    })}
                  </View>
                ))}
              </View>
              {!entries.length && txt("Пока нет записей", 16, muted)}
              {deleted?.day === day &&
                btn("Вернуть " + deleted.name, () => {
                  add(deleted, deleted.g);
                  undo(null);
                })}
            </>
          )}
          {page === "search" && (
            <>
              {input("Продукт или порция, например 2 банана", q, query, false, {
                autoFocus: true,
                clearButtonMode: "while-editing",
              })}
              {!recipe && (
                <View style={row}>
                  <View style={flex}>
                    {btn("Свой продукт", () => {
                      edit([q, "", "", "", ""]);
                      go("create");
                    })}
                  </View>
                  <View style={flex}>
                    {btn("Своё блюдо", () => {
                      edit([q]);
                      ingredients([]);
                      output("");
                      cooking(true);
                      go("dish");
                    })}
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
                txt(q ? "Результаты" : "Недавние и популярные", 15, muted)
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
              {!fast &&
                !results.length &&
                txt(
                  "Попробуйте другое название или поиск на английском",
                  16,
                  muted,
                )}
            </>
          )}
          {page === "portion" && (
            <>
              {txt(food.name, 25, fg, true)}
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
              {fields.map((v, i) => (
                <View key={i} style={{ gap: 6 }}>
                  {i === 1 && txt("На 100 г", 17, fg, true)}
                  {input(
                    ["Название", "Ккал", "Белки, г", "Жиры, г", "Углеводы, г"][
                      i
                    ],
                    v,
                    (t) => edit(fields.map((a, j) => (i === j ? t : a))),
                    i > 0,
                  )}
                </View>
              ))}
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
                  cooking(false);
                  query("");
                  choose(f);
                },
                true,
                !valid(created) || (dish && (!parts.length || !grams(mass))),
              )}
            </>
          )}
          {page === "settings" && (
            <>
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
              {txt("ChatGPT", 20, fg, true, { marginTop: 16 })}
              {Platform.OS === "web" ? (
                txt("Подключение доступно на телефоне", 16, muted)
              ) : (
                <>
                  {txt(
                    status || "Для синхронизации нужен личный сервер Sizy Food",
                    16,
                    muted,
                  )}
                  {!connection ? (
                    <>
                      {input("https://food.example.org", url, address, false, {
                        autoCapitalize: "none",
                      })}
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
                        write: "Добавление еды",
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
        {home &&
          btn(
            "Добавить еду",
            () => {
              query("");
              cooking(false);
              go("search");
            },
            true,
          )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
