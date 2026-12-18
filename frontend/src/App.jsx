import { useEffect } from 'react';
import { HashRouter } from 'react-router-dom';
import { api } from './lib/api.js';
import { useStore, set, setUser } from './lib/store.js';
import { queueSize, flush, ping, pollUnread } from './lib/sync.jsx';
import { ModalHost, Toast } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Layout from './components/Layout.jsx';

export default function App() {
  const { ready, user } = useStore();
  useEffect(() => {
    try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; else if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark'; } catch { /* ignore */ }
    if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('sw.js').catch(() => {});
    const on = () => ping();
    window.addEventListener('online', on); window.addEventListener('offline', on);
    (async () => {
      try { const me = await api('/auth/me'); setUser(me); await queueSize(); } catch { /* not signed in (or offline) */ }
      set({ ready: true }); ping();
    })();
    const t1 = setInterval(ping, 15000), t2 = setInterval(pollUnread, 60000), t3 = setInterval(flush, 30000);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', on); clearInterval(t1); clearInterval(t2); clearInterval(t3); };
  }, []);
  useEffect(() => { if (user) { pollUnread(); flush(); } }, [user]);
  return (
    <HashRouter>
      {!ready ? null : user ? <Layout /> : <Login />}
      <ModalHost />
      <Toast />
    </HashRouter>
  );
}
