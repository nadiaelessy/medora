// A tiny global store (no extra library). Everything the status bar, router and pages share lives here.
import { useSyncExternalStore } from 'react';

let s = { ready: false, user: null, perms: [], online: navigator.onLine, pending: 0, unread: 0, syncing: false, lastSync: null, rev: 0, toast: null, modals: [], expiredMsg: null, sq: 0 };
const subs = new Set();
export const get = () => s;
export const set = p => { s = { ...s, ...(typeof p === 'function' ? p(s) : p) }; subs.forEach(f => f()); };
export const useStore = () => useSyncExternalStore(f => { subs.add(f); return () => subs.delete(f); }, get);

/** Re-run every page loader (used after a save, like the old route()). */
export const refresh = () => set(x => ({ rev: x.rev + 1 }));
export const can = (...codes) => codes.some(c => s.perms.includes(c));
export const setUser = me => set({ user: me.user, perms: me.permissions });

let tid = 0;
export function toast(msg, ms = 3500) { const id = ++tid; set({ toast: { id, msg } }); setTimeout(() => { if (get().toast?.id === id) set({ toast: null }); }, ms); }

let mid = 0;
export const openModal = node => set(x => ({ modals: [...x.modals, { id: ++mid, node }] }));
export const closeModal = () => set(x => ({ modals: x.modals.slice(0, -1) }));
