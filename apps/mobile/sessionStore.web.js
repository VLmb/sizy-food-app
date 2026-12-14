import { updateLocal } from "./localStore";

const key = "food.session.v1";
const locked = (fn) =>
  navigator.locks ? navigator.locks.request(key, fn) : fn();
export async function readSession() {
  const saved = await updateLocal(key);
  if (!saved) return null;
  const bytes = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: saved.iv },
    saved.deviceKey,
    saved.data,
  );
  return JSON.parse(new TextDecoder().decode(bytes));
}
export async function writeSession(session) {
  if (!session) {
    sessionStorage.removeItem(key);
    return updateLocal(key, () => undefined);
  }
  const deviceKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  // Access tokens stay in memory. Only the identity and renewal details survive restart.
  const { sub, name, refresh } = session;
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    deviceKey,
    new TextEncoder().encode(JSON.stringify({ sub, name, refresh })),
  );
  await updateLocal(key, () => ({ deviceKey, iv, data }));
  sessionStorage.removeItem(key);
}
export function restoreSaved() {
  return locked(async () => {
    const saved = await readSession();
    const old = sessionStorage.getItem(key);
    if (!saved && old) {
      const session = JSON.parse(old);
      await writeSession(session);
      return session;
    }
    sessionStorage.removeItem(key);
    return saved;
  });
}
export { locked };
