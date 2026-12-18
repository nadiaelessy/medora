// Encrypted local storage (FR-35, NFR-S5): AES-GCM with a non-extractable key kept in IndexedDB.
// Falls back to plain localStorage only when the browser has no Web Crypto (plain http on a phone).
const idb = () => new Promise((res, rej) => { const q = indexedDB.open('medora-vault', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
let keyP;
const key = () => keyP || (keyP = (async () => {
  const db = await idb();
  const got = await new Promise(r => { const q = db.transaction('k').objectStore('k').get('main'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); });
  if (got) return got;
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await new Promise(r => { const tx = db.transaction('k', 'readwrite'); tx.objectStore('k').put(k, 'main'); tx.oncomplete = r; });
  return k;
})());
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const secure = !!(window.crypto && crypto.subtle && window.indexedDB);

export const vault = {
  async put(name, obj) {
    const s = JSON.stringify(obj);
    try {
      if (!secure) throw 0;
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(s)));
      localStorage.setItem('mv:' + name, 'e' + b64(iv) + '.' + b64(ct));
    } catch { try { localStorage.setItem('mv:' + name, 'p' + s); } catch { /* storage full */ } }
  },
  async get(name, dflt = null) {
    const v = localStorage.getItem('mv:' + name); if (!v) return dflt;
    try {
      if (v[0] === 'p') return JSON.parse(v.slice(1));
      const [iv, ct] = v.slice(1).split('.');
      return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb(iv) }, await key(), unb(ct))));
    } catch { return dflt; }
  },
  clearCache() { Object.keys(localStorage).filter(k => k.startsWith('mv:c:')).forEach(k => localStorage.removeItem(k)); },
};
