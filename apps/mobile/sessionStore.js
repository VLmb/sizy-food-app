import * as SecureStore from "expo-secure-store";
const key = "food.session.v1";
export const locked = (fn) => fn();
export const readSession = async () =>
  JSON.parse(await SecureStore.getItemAsync(key));
export const restoreSaved = readSession;
export const writeSession = (session) =>
  session
    ? SecureStore.setItemAsync(key, JSON.stringify(session))
    : SecureStore.deleteItemAsync(key);
