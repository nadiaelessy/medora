import { useEffect, useRef } from 'react';
import { L } from '../lib/labels.js';
import { refresh, closeModal, useStore } from '../lib/store.js';

export const Badge = ({ s }) => <span className={'badge b-' + s}>{L.status[s] || s}</span>;
export const Field = ({ label, children }) => <div><label>{label}</label>{children}</div>;
export const ErrBox = ({ e }) => e ? <div className="err">{e.message || 'حدث خطأ'}</div> : null;
export const Stale = ({ d }) => d && d.__stale ? <div className="hint">أنتِ غير متصلة: هذه آخر نسخة محفوظة على الجهاز.</div> : null;
export const Td = ({ l, children, ...p }) => <td data-l={l} {...p}>{children}</td>;

export function Tbl({ head, children, cls = 'resp' }) {
  const rows = Array.isArray(children) ? children.flat().filter(Boolean) : children;
  const empty = !rows || (Array.isArray(rows) && !rows.length);
  return (
    <table className={cls}>
      <thead><tr>{head.map(x => <th key={x}>{x}</th>)}</tr></thead>
      <tbody>{empty ? <tr><td colSpan={head.length} style={{ textAlign: 'center', color: 'var(--mut)' }}>لا توجد بيانات</td></tr> : rows}</tbody>
    </table>
  );
}

export const DeptSelect = ({ depts, value, onChange, all }) => (
  <select value={value} onChange={e => onChange(e.target.value)}>
    {all ? <option value="">كل الأقسام</option> : null}
    {depts.map(d => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
  </select>
);
export const defaultDept = ds => String((ds.find(d => d.name === 'الطوارئ') || ds[0] || {}).department_id ?? '');

/** Wraps a page: loading text, error with retry, or the rendered content. */
export function Load({ st, children }) {
  if (st.error && st.data === undefined) return (<div><div className="err">{st.error.message || 'تعذّر التحميل'}</div><button className="btn ghost" style={{ marginTop: 10 }} onClick={refresh}>إعادة المحاولة</button></div>);
  if (st.data === undefined) return <p className="sub">جارٍ التحميل…</p>;
  return children(st.data);
}

export const Pager = ({ d, go }) => d.last_page > 1 ? (
  <div className="toolbar" style={{ marginTop: 12, justifyContent: 'center' }}>
    <button className="btn ghost sm" disabled={d.current_page <= 1} onClick={() => go(d.current_page - 1)}>السابق</button>
    <span style={{ alignSelf: 'center' }}>{d.current_page} / {d.last_page}</span>
    <button className="btn ghost sm" disabled={d.current_page >= d.last_page} onClick={() => go(d.current_page + 1)}>التالي</button>
  </div>) : null;

/** Dialog body used inside the modal host. `actions` are buttons shown at the bottom. */
export function Dialog({ title, children, actions }) {
  const ref = useRef();
  useEffect(() => { ref.current?.querySelector('input:not([type=hidden]),select,button')?.focus(); }, []);
  return (
    <div className="md" ref={ref}>
      <h3>{title}</h3>
      {children}
      {actions ? <div className="row" style={{ marginTop: 16 }}>{actions}</div> : null}
    </div>
  );
}
export const Cancel = ({ label = 'إلغاء' }) => <button className="btn ghost" onClick={closeModal}>{label}</button>;

export function ModalHost() {
  const { modals } = useStore();
  useEffect(() => {
    const k = e => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  return modals.map(m => <div key={m.id} className="ov" role="dialog" aria-modal="true" onMouseDown={e => { if (e.target === e.currentTarget) closeModal(); }}>{m.node}</div>);
}

export function Toast() {
  const { toast } = useStore();
  return <div id="toast" role="status" aria-live="polite" className={toast ? 'show' : ''}>{toast?.msg}</div>;
}

export function StatusBar() {
  const s = useStore();
  const cls = s.syncing ? 'syncing' : s.online ? 'online' : 'offline';
  const txt = s.syncing ? 'جارٍ المزامنة…' : s.online ? 'متصل بالخادم' : 'غير متصل — العمل محلي وسيُرسَل لاحقاً';
  return (
    <div className={'status ' + cls} id="status">
      <span className="dot" /><span>{txt}</span>
      {s.pending ? <span> · {Number(s.pending).toLocaleString('en-US')} عملية بانتظار الإرسال</span> : null}
      {s.lastSync && s.online ? <span style={{ opacity: .7 }}> · آخر مزامنة {s.lastSync.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span> : null}
      {s.pending && s.online && !s.syncing ? <FlushButton /> : null}
    </div>
  );
}
import { flush } from '../lib/sync.jsx';
const FlushButton = () => <button className="btn sm ghost" style={{ marginInlineStart: 'auto' }} onClick={flush}>مزامنة الآن</button>;
