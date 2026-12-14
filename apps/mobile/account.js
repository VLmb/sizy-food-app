import { Platform } from "react-native";
import { AuthRequest } from "expo-auth-session";
import * as SecureStore from "expo-secure-store";

const web = Platform.OS === "web";
const base = "https://food.sizylab.ru";
const oidc = base + "/auth/realms/sizy-food/protocol/openid-connect/";
const clientId = "sizy-food-app";
const redirectUri = web ? base + "/" : "sizyfood://callback";
const key = "food.session.v1";
const pending = "food.pending";
let generation = 0;
let refreshing;

async function persist(session) {
  const value = JSON.stringify(session);
  if (web) {
    if (session) sessionStorage.setItem(key, value);
    else sessionStorage.removeItem(key);
  } else if (session) await SecureStore.setItemAsync(key, value);
  else await SecureStore.deleteItemAsync(key);
}

async function post(path, params) {
  const response = await fetch(oidc + path, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, ...params }).toString(),
  });
  if (!response.ok) throw Error("Войдите в аккаунт ещё раз");
  return response;
}

async function finish(code, verifier) {
  const token = await (await post("token", {
    grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirectUri,
  })).json();
  const response = await fetch(oidc + "userinfo", {
    headers: { Authorization: "Bearer " + token.access_token },
  });
  if (!response.ok) throw Error("Не удалось получить профиль");
  const user = await response.json();
  if (!user.sub || !token.refresh_token) throw Error("Вход не завершён");
  const session = { sub: user.sub, name: user.preferred_username || user.email,
    refresh: token.refresh_token, access: token.access_token, expires: Date.now() + token.expires_in * 1000 };
  await persist(session);
  return session;
}

export async function restore() {
  if (web) {
    const params = new URLSearchParams(location.search);
    if (params.has("code") || params.has("error")) {
      const flow = JSON.parse(sessionStorage.getItem(pending));
      history.replaceState(null, "", "/");
      sessionStorage.removeItem(pending);
      if (!flow || flow.state !== params.get("state") || !params.get("code"))
        throw Error("Вход отменён. Попробуйте ещё раз.");
      return finish(params.get("code"), flow.verifier);
    }
    return JSON.parse(sessionStorage.getItem(key));
  }
  return JSON.parse(await SecureStore.getItemAsync(key));
}

export async function login(register) {
  const request = new AuthRequest({ clientId, redirectUri, usePKCE: true,
    scopes: ["openid", "profile", "email"], extraParams: { prompt: "login" } });
  const discovery = { authorizationEndpoint: oidc + (register ? "registrations" : "auth") };
  const url = await request.makeAuthUrlAsync(discovery);
  if (web) {
    sessionStorage.setItem(pending, JSON.stringify({ state: request.state, verifier: request.codeVerifier }));
    location.assign(url);
    return;
  }
  const result = await request.promptAsync(discovery, { url });
  if (result.type === "success") return finish(result.params.code, request.codeVerifier);
}

export async function logout(session) {
  generation++;
  await persist(null);
  post("logout", { refresh_token: session.refresh }).catch(() => {});
}

export async function accountToken(session) {
  if (session.expires > Date.now() + 30000) return session.access;
  const start = generation;
  if (refreshing?.session === session) return refreshing.promise;
  const promise = (async () => {
    const token = await (await post("token", {
      grant_type: "refresh_token", refresh_token: session.refresh,
    })).json();
    if (generation !== start) throw Error("Сеанс завершён");
    Object.assign(session, { access: token.access_token, refresh: token.refresh_token || session.refresh,
      expires: Date.now() + token.expires_in * 1000 });
    await persist(session);
    return session.access;
  })();
  refreshing = { session, promise };
  try { return await promise; } finally { if (refreshing?.promise === promise) refreshing = null; }
}
