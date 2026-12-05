"use strict";
// Jino – archivio dati in IndexedDB (resta sul telefono).
// Store: "categories" (id), "operations" (id, indice per data), "meta" (impostazioni).

const DB = (() => {
  const NAME = "contaspese";
  const VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in self)) return reject(new Error("IndexedDB non disponibile"));
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        // Futuri cambi di struttura: aggiungere qui "if (event.oldVersion < 2) { ... }"
        if (!db.objectStoreNames.contains("categories")) db.createObjectStore("categories", { keyPath: "id" });
        if (!db.objectStoreNames.contains("operations")) {
          const ops = db.createObjectStore("operations", { keyPath: "id" });
          ops.createIndex("date", "date");
        }
        if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta", { keyPath: "key" });
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => db.close();
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error("IndexedDB bloccato"));
    });
    return dbPromise;
  }

  // Esegue fn(stores) in una transazione; si risolve quando i dati sono scritti.
  async function tx(names, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(names, mode);
      const stores = Object.fromEntries(names.map((n) => [n, t.objectStore(n)]));
      let result;
      try { result = fn(stores); } catch (e) { t.abort(); return reject(e); }
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error("transazione annullata"));
    });
  }
  const getAll = (store) => new Promise((resolve, reject) => {
    const r = store.getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

  // Carica tutto; al primo avvio crea le categorie predefinite.
  async function loadAll() {
    const db = await open();
    const read = () => new Promise((resolve, reject) => {
      const t = db.transaction(["categories", "operations", "meta"], "readonly");
      Promise.all([getAll(t.objectStore("categories")), getAll(t.objectStore("operations")), getAll(t.objectStore("meta"))])
        .then(([categories, operations, meta]) => resolve({ categories, operations, meta }), reject);
    });
    let { categories, operations, meta } = await read();
    const settingsRec = meta.find((m) => m.key === "settings");
    let settings = { ...Core.defaultSettings(), ...(settingsRec ? settingsRec.value : {}) };
    if (!categories.length && !settingsRec) {
      categories = Core.defaultCategories();
      await tx(["categories", "meta"], "readwrite", (s) => {
        categories.forEach((c) => s.categories.put(c));
        s.meta.put({ key: "settings", value: settings });
        s.meta.put({ key: "version", value: Core.DATA_VERSION });
      });
    }
    return { version: Core.DATA_VERSION, categories, operations, settings };
  }

  const putOperation = (op) => tx(["operations"], "readwrite", (s) => { s.operations.put(op); });
  const deleteOperation = (id) => tx(["operations"], "readwrite", (s) => { s.operations.delete(id); });
  const putCategory = (c) => tx(["categories"], "readwrite", (s) => { s.categories.put(c); });
  const putCategories = (list) => tx(["categories"], "readwrite", (s) => { list.forEach((c) => s.categories.put(c)); });
  const deleteCategory = (id) => tx(["categories"], "readwrite", (s) => { s.categories.delete(id); });
  const saveSettings = (settings) => tx(["meta"], "readwrite", (s) => { s.meta.put({ key: "settings", value: settings }); });

  // Import backup: sostituisce tutto in un'unica transazione (o tutto o niente).
  const replaceAll = (data) => tx(["categories", "operations", "meta"], "readwrite", (s) => {
    s.categories.clear(); s.operations.clear();
    data.categories.forEach((c) => s.categories.put(c));
    data.operations.forEach((o) => s.operations.put(o));
    s.meta.put({ key: "settings", value: data.settings });
    s.meta.put({ key: "version", value: Core.DATA_VERSION });
  });

  // Chiede al sistema di non cancellare i dati quando manca spazio.
  async function persist() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        if (await navigator.storage.persisted()) return true;
        return await navigator.storage.persist();
      }
    } catch (e) { /* non supportato */ }
    return false;
  }

  return { open, loadAll, putOperation, deleteOperation, putCategory, putCategories, deleteCategory, saveSettings, replaceAll, persist };
})();
