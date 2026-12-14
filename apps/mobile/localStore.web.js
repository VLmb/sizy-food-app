// Run each read/modify/write in one IndexedDB transaction. Resolve only on commit.
export function updateLocal(key, update) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("sizy-food", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("data");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction("data", update ? "readwrite" : "readonly");
      const store = tx.objectStore("data");
      const read = store.get(key);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || Error("Запись прервана"));
      read.onsuccess = () => {
        try {
          result = read.result;
          if (!update) return;
          result = update(result);
          if (result === undefined) store.delete(key);
          else store.put(result, key);
        } catch (error) {
          reject(error);
          tx.abort();
        }
      };
      db.close();
    };
  });
}
