import { Platform } from "react-native";
import { AuthRequest } from "expo-auth-session";
import {
  locked,
  readSession,
  restoreSaved,
  writeSession,
} from "./sessionStore";

const web = Platform.OS === "web";
const base = "https://food.sizylab.ru";
const oidc = base + "/auth/realms/sizy-food/protocol/openid-connect/";
const clientId = "sizy-food-app";
const redirectUri = web ? base + "/" : "sizyfood://callback";

const pending = "food.pending";
let generation = 0;
let refreshing;

async function post(path, params) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(oidc + path, {
      signal: controller.signal,
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, ...params }).toString(),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      if (body.error === "invalid_grant")
        throw Object.assign(Error("Войдите в аккаунт ещё раз"), {
          reauth: true,
        });
      throw Error("Сервис входа временно недоступен");
    }
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

async function finish(code, verifier) {
  const token = await (
    await post("token", {
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
      redirect_uri: redirectUri,
    })
  ).json();
  const response = await fetch(oidc + "userinfo", {
    headers: { Authorization: "Bearer " + token.access_token },
  });
  if (!response.ok) throw Error("Не удалось получить профиль");
  const user = await response.json();
  if (!user.sub || !token.refresh_token) throw Error("Вход не завершён");
  const session = {
    sub: user.sub,
    name: user.preferred_username || user.email,
    refresh: token.refresh_token,
    access: token.access_token,
    expires: Date.now() + token.expires_in * 1000,
  };
  await locked(() => writeSession(session));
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
  }
  return restoreSaved();
}

export async function login(register) {
  const request = new AuthRequest({
    clientId,
    redirectUri,
    usePKCE: true,
    scopes: ["openid", "profile", "email", "offline_access"],
    extraParams: { prompt: "login" },
  });
  const discovery = {
    authorizationEndpoint: oidc + (register ? "registrations" : "auth"),
  };
  const url = await request.makeAuthUrlAsync(discovery);
  if (web) {
    sessionStorage.setItem(
      pending,
      JSON.stringify({ state: request.state, verifier: request.codeVerifier }),
    );
    location.assign(url);
    return;
  }
  const result = await request.promptAsync(discovery, { url });
  if (result.type === "success")
    return finish(result.params.code, request.codeVerifier);
}

export async function logout(session) {
  generation++;
  const saved = await locked(async () => {
    const current = await readSession();
    if (current?.sub === session.sub) await writeSession(null);
    return current;
  });
  if (saved?.sub === session.sub)
    post("revoke", {
      token: saved.refresh,
      token_type_hint: "refresh_token",
    }).catch(() => {});
}

export async function accountToken(session) {
  if (session.expires > Date.now() + 30000) return session.access;
  const start = generation;
  if (refreshing?.session === session) return refreshing.promise;
  const promise = locked(async () => {
    const saved = await readSession();
    if (saved?.sub !== session.sub)
      throw Object.assign(Error("Сеанс завершён"), { reauth: true });
    const token = await (
      await post("token", {
        grant_type: "refresh_token",
        refresh_token: saved.refresh,
      })
    ).json();
    if (generation !== start) throw Error("Сеанс завершён");
    const next = {
      ...session,
      access: token.access_token,
      refresh: token.refresh_token || saved.refresh,
      expires: Date.now() + token.expires_in * 1000,
    };
    await writeSession(next);
    Object.assign(session, next);
    return session.access;
  });
  refreshing = { session, promise };
  try {
    return await promise;
  } finally {
    if (refreshing?.promise === promise) refreshing = null;
  }
}
