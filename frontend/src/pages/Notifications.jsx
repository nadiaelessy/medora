import { useState } from 'react';
import { api, apiCached } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { set, toast, refresh } from '../lib/store.js';
import { dt } from '../lib/utils.js';
import { Load, Stale } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

// FR-13
export default function Notifications() {
  const [tab, setTab] = useState('all');
  const st = useAsync(async () => { const l = await apiCached('/notifications'); set({ unread: l.filter(n => !n.is_read).length }); return l; });
  const readAll = async () => { try { await api('/notifications/read-all', { method: 'POST' }); set({ unread: 0 }); refresh(); } catch (e) { toast(e.message); } };
  const read = async n => { if (n.is_read) return; try { await api('/notifications/' + n.notification_id + '/read', { method: 'POST' }); refresh(); } catch { /* offline */ } };
  return <Load st={st}>{list => {
    const unread = list.filter(n => !n.is_read).length; const shown = tab === 'unread' ? list.filter(n => !n.is_read) : list;
    return (
      <div>
        <Stale d={list} />
        <div className="toolbar"><button className="btn outl" disabled={!unread} onClick={readAll}>✓ تحديد الكل كمقروء</button></div>
        <div className="ntabs">{[['all', 'الكل', list.length], ['unread', 'غير مقروء', unread]].map(([k, t, c]) => <button key={k} className={tab === k ? 'act' : ''} onClick={() => setTab(k)}>{t} <i>{c}</i></button>)}</div>
        <div className="pnl nlist">
          {shown.length ? shown.map(n => (
            <div key={n.notification_id} className={'nrow' + (n.is_read ? '' : ' unread')} onClick={() => read(n)}>
              <span className={'chip sm ' + (/منخفض|ينتهي|منتهي|قريب/.test(n.message) ? 'o' : 'g')}><Icon n={/منخفض|ينتهي|منتهي|قريب/.test(n.message) ? 'bell' : 'doc'} size={18} /></span>
              <div><b>{n.message}</b><small>{dt(n.created_at)}</small></div>{n.is_read ? null : <i className="dot2" />}
            </div>)) : <p className="sub" style={{ padding: 16 }}>لا توجد إشعارات.</p>}
        </div>
      </div>);
  }}</Load>;
}
