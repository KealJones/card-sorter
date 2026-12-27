// Keeps things in this browser between visits, in IndexedDB. get(key) and set(key, value).
const db = new Promise((ok, no) => {
  const r = indexedDB.open('card-sorter', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kept');
  r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error);
});
db.catch(() => {}); // storage off: each call below reports it
const run = async (mode, act) => {
  const t = (await db).transaction('kept', mode), r = act(t.objectStore('kept'));
  return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); });
};
export const get = (key) => run('readonly', (s) => s.get(key));
export const set = (key, value) => run('readwrite', (s) => s.put(value, key));
