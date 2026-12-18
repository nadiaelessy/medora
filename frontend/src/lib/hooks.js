import { useEffect, useState } from 'react';
import { useStore } from './store.js';

/** Load data for a page. Re-runs when `deps` change or when refresh() is called after a save. */
export function useAsync(fn, deps = []) {
  const { rev } = useStore();
  const [st, setSt] = useState({ loading: true, data: undefined, error: null });
  useEffect(() => {
    let ok = true;
    setSt(s => ({ ...s, loading: true, error: null }));
    fn().then(data => ok && setSt({ loading: false, data, error: null }))
      .catch(error => { if (ok && error.status !== 401) setSt(s => ({ ...s, loading: false, error })); });
    return () => { ok = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rev, ...deps]);
  return st;
}

export function useDebounced(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** Submit helper for dialogs: tracks the busy flag and shows the server error without closing. */
export function useSubmit() {
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const run = async fn => { setBusy(true); setErr(null); try { await fn(); } catch (x) { setErr(x); setBusy(false); } };
  return { err, setErr, busy, run };
}
