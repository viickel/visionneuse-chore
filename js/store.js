// Mémorisation sur l'appareil (IndexedDB) : fichier en cours et fichiers récents, pour relire hors connexion.
"use strict";

const DB = "visionneuse-chore", STORE = "fichiers", MAX_RECENTS = 8;

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out && "result" in out ? out.result : undefined);
    t.onerror = () => reject(t.error);
  });
}
const safe = async (fn, def) => { try { return await fn(); } catch { return def; } };

export const get = key => safe(() => tx("readonly", s => s.get(key)), null);

export async function saveCurrent(rec) {
  const entry = { ...rec, key: rec.key || `${rec.source}|${rec.titre || ""}`, date: Date.now() };
  await safe(() => tx("readwrite", s => s.put(entry)));
  try { localStorage.setItem("vc.current", JSON.stringify(entry.key)); } catch { /* */ }
  // On ne garde que les plus récents
  const all = await safe(() => tx("readonly", s => s.getAll()), []);
  const old = all.sort((a, b) => b.date - a.date).slice(MAX_RECENTS);
  if (old.length) await safe(() => tx("readwrite", s => old.forEach(o => s.delete(o.key))));
}

export async function current() {
  let key = null;
  try { key = JSON.parse(localStorage.getItem("vc.current")); } catch { /* */ }
  return key ? get(key) : null;
}

export async function recents() {
  const all = await safe(() => tx("readonly", s => s.getAll()), []);
  return all.sort((a, b) => b.date - a.date)
    .map(({ key, name, source, titre, pdf }) => ({ key, name, source, titre, pdf: !!pdf }));
}

/** Supprime une copie mémorisée (et l'oublie comme fichier en cours si c'était lui). */
export async function remove(key) {
  await safe(() => tx("readwrite", s => s.delete(key)));
  try { if (JSON.parse(localStorage.getItem("vc.current")) === key) localStorage.removeItem("vc.current"); } catch { /* */ }
}

/** Supprime toutes les copies mémorisées sur l'appareil. */
export async function clearAll() {
  await safe(() => tx("readwrite", s => s.clear()));
  try { localStorage.removeItem("vc.current"); localStorage.removeItem("vc.rolePos"); } catch { /* */ }
}

export function currentKey() {
  try { return JSON.parse(localStorage.getItem("vc.current")); } catch { return null; }
}
