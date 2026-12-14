import { accountToken } from "./account";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
const key = "sizy.food.connection";
export async function connect(value) {
  if (Platform.OS === "web") throw Error("Подключение доступно на телефоне");
  if (value === null) return SecureStore.deleteItemAsync(key);
  if (value) return SecureStore.setItemAsync(key, JSON.stringify(value));
  return JSON.parse(await SecureStore.getItemAsync(key));
}
export async function sync({ url, token, account }, data) {
  if (account) token = await accountToken(account);
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(url) || token.length < 32)
    throw Error("Проверьте HTTPS-адрес и ключ");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url + "/api/v2/mcp/sync", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        ...(account ? { "X-Food-Sync": "account" } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    });
    if (!res.ok) throw Error("Ошибка сервера " + res.status);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
