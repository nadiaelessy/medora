// Offline queue + synchronization (FR-35, FR-36) and the connection check behind the status bar (FR-37).
import { api } from './api.js';
import { vault } from './vault.js';
import { get, set, toast, refresh, openModal } from './store.js';
import { ConflictsDialog } from '../components/Dialogs.jsx';

export async function queueAdd(op) { const q = await vault.get('q', []); q.push({ ...op, created: Date.now() }); await vault.put('q', q); set({ pending: q.length }); }
export async function queueSize() { const n = (await vault.get('q', [])).length; set({ pending: n }); return n; }

export async function flush() {
  const s = get();
  if (s.syncing || !s.online || !s.user) return;
  const q = await vault.get('q', []); set({ pending: q.length });
  if (!q.length) return;
  set({ syncing: true });
  try {
    const res = await api('/sync', { method: 'POST', body: { operations: q.map(({ client_uuid, type, item_id, department_id, quantity }) => ({ client_uuid, type, item_id, department_id, quantity })) } });
    const by = Object.fromEntries(res.acks.map(a => [a.client_uuid, a]));
    const keep = [], problems = [];
    for (const op of q) {
      const a = by[op.client_uuid];
      if (!a) keep.push(op);
      else if (a.status === 'conflict' || a.status === 'rejected') problems.push({ op, ack: a });
    }
    await vault.put('q', keep); set({ pending: keep.length, lastSync: new Date() });
    const okCount = res.acks.filter(a => a.status === 'applied' || a.status === 'duplicate').length;
    if (okCount) { toast('تمت مزامنة ' + okCount + ' عملية'); refresh(); }
    if (problems.length) openModal(<ConflictsDialog problems={problems} />);
  } catch (e) { if (!e.offline) toast('تعذّرت المزامنة: ' + e.message); }
  set({ syncing: false });
}

// The PHP development server answers one request at a time, so a ping can wait behind a big page load.
// A slow answer is therefore NOT "offline": only a refused connection, the browser's own offline flag,
// a bad answer, or two slow answers in a row switch the status bar to offline.
let pinging = false, slow = 0;
export async function ping() {
  if (pinging) return;            // never stack pings on a busy server
  pinging = true;
  let ok = navigator.onLine, timedOut = false;
  if (ok) {
    const c = new AbortController(); const t = setTimeout(() => c.abort(), 10000);
    try { const r = await fetch('/api/ping', { cache: 'no-store', signal: c.signal }); ok = r.ok; }
    catch (e) { ok = false; timedOut = !!e && e.name === 'AbortError'; }
    finally { clearTimeout(t); pinging = false; }
  } else pinging = false;
  if (ok || !timedOut) slow = 0;
  else if (++slow < 2) return;    // first slow answer: keep the current status
  const was = get().online; set({ online: ok });
  if (ok && !was) flush();
}

export async function pollUnread() {
  const s = get(); if (!s.user || !s.online) return;
  try { const n = await api('/notifications'); const u = n.filter(x => !x.is_read).length; if (u !== s.unread) set({ unread: u }); } catch { /* ignore */ }
}
