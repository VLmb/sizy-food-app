import { Asset } from "expo-asset";
import initSqlJs from "sql.js/dist/sql-wasm-browser.js";
import { updateLocal } from "./localStore";

let runtime;
function sqlite() {
  const wasm = Asset.fromModule(require("sql.js/dist/sql-wasm-browser.wasm"));
  return (runtime ??= initSqlJs({ locateFile: () => wasm.uri }));
}

// One SQLite file per account. Only replace a diary row if the tab still
// has the stored revision. Flags and library records remain insert-only.
const sections = ["items", "custom", "removed", "approved"];
function write(SQL, bytes, value, previous = {}) {
  const db = new SQL.Database(bytes);
  try {
    db.run(`CREATE TABLE IF NOT EXISTS records (
      section TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL,
      PRIMARY KEY(section, id)
    ) WITHOUT ROWID;
    CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY, payload TEXT NOT NULL);
    BEGIN;`);
    const insert = db.prepare(`INSERT INTO records VALUES (?,?,?)
      ON CONFLICT(section,id) DO UPDATE SET payload=excluded.payload
      WHERE records.section='items'
        AND coalesce(json_extract(records.payload,'$.revision'),records.id)=?`);
    const prefs = { ...value };
    for (const section of sections) {
      for (const [id, entry] of Object.entries(value[section] || {}))
        insert.run([
          section,
          id,
          JSON.stringify(entry),
          previous[id]?.revision || id,
        ]);
      delete prefs[section];
    }
    insert.free();
    db.run("INSERT OR REPLACE INTO preferences VALUES (1,?)", [
      JSON.stringify(prefs),
    ]);
    db.run("COMMIT");
    return db.export();
  } finally {
    db.close();
  }
}

export default {
  async getItem(key) {
    let bytes = await updateLocal(key);
    const legacy = bytes ? null : localStorage.getItem(key);
    // An empty profile can render without waiting for the SQLite runtime.
    if (!bytes && !legacy) return null;
    const SQL = await sqlite();
    if (!bytes) {
      // Preserve the previous store as a rollback copy, never overwrite a new file.
      bytes = await updateLocal(
        key,
        (existing) => existing || write(SQL, undefined, JSON.parse(legacy)),
      );
    }
    const db = new SQL.Database(bytes);
    try {
      const data = JSON.parse(
        db.exec("SELECT payload FROM preferences WHERE id=1")[0].values[0][0],
      );
      for (const section of sections) data[section] = Object.create(null);
      db.each(
        "SELECT section,id,payload FROM records",
        ({ section, id, payload }) => {
          data[section][id] = JSON.parse(payload);
        },
      );
      return JSON.stringify(data);
    } finally {
      db.close();
    }
  },
  async setItem(key, text, previous) {
    const SQL = await sqlite();
    await updateLocal(key, (bytes) =>
      write(SQL, bytes, JSON.parse(text), previous),
    );
  },
};
