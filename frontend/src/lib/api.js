// Talks to the Laravel JSON API (/api). Session cookie + CSRF token, same as the vanilla version.
import { get, set } from './store.js';
import { vault } from './vault.js';

let csrf = null;
export const resetCsrf = () => { csrf = null; };
async function token(force) {
  if (!csrf || force) {
    const r = await fetch('/api/csrf', { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
    csrf = (await r.json()).token;
  }
  return csrf;
}

export async function api(path, { method = 'GET', body, retried } = {}) {
  const opt = { method, credentials: 'same-origin', headers: { Accept: 'application/json' } };
  let r;
  try {
    if (method !== 'GET') {
      opt.headers['X-CSRF-TOKEN'] = await token(retried);
      if (body instanceof FormData) opt.body = body;
      else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    }
    r = await fetch('/api' + path, opt);
  } catch { throw { offline: true, message: 'لا يوجد اتصال بالخادم' }; }
  if (r.status === 419 && !retried) { csrf = null; return api(path, { method, body, retried: true }); }
  const txt = await r.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch { /* html error page */ }
  if (r.status === 401 && get().user) { set({ user: null, perms: [] }); csrf = null; throw { status: 401, message: 'انتهت الجلسة، سجّلي الدخول من جديد' }; }
  if (r.status === 403 && data && data.code === 'SUBSCRIPTION_EXPIRED') { if (get().user) { set({ user: null, perms: [], expiredMsg: data.message }); csrf = null; } throw { status: 403, message: data.message, data }; }
  if (!r.ok) {
    const msg = (data && (data.message && !/^The .* field/.test(data.message) ? data.message : data.errors && Object.values(data.errors)[0][0])) || 'حدث خطأ غير متوقع (' + r.status + ')';
    throw { status: r.status, message: msg, data };
  }
  return data;
}

/** GET with offline fallback to the last good copy (stored encrypted). */
export async function apiCached(path) {
  try { const d = await api(path); vault.put('c:' + path, d); return d; }
  catch (e) {
    if (e.offline) { const d = await vault.get('c:' + path); if (d !== null) { if (Array.isArray(d)) { const c = [...d]; c.__stale = true; return c; } d.__stale = true; return d; } }
    throw e;
  }
}
