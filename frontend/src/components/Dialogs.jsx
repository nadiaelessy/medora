import { useEffect, useState } from 'react';
import { api, apiCached } from '../lib/api.js';
import { get, closeModal, toast, refresh } from '../lib/store.js';
import { uuid } from '../lib/utils.js';
import { queueAdd } from '../lib/sync.jsx';
import { Dialog, Cancel, Field, ErrBox, Stale, Tbl, Td, DeptSelect, defaultDept } from './ui.jsx';

export function ConflictsDialog({ problems }) {
  return (
    <Dialog title="عمليات تحتاج مراجعة" actions={[<button key="o" className="btn" onClick={closeModal}>حسناً</button>]}>
      <p>لم تُطبَّق هذه العمليات لأن الرصيد أو البيانات تغيّرت أثناء انقطاع الاتصال. راجعيها يدوياً:</p>
      <Tbl head={['الصنف', 'الكمية', 'السبب']} cls="">
        {problems.map(p => <tr key={p.op.client_uuid}><td>{p.op.label || p.op.item_id}</td><td>{p.op.quantity}</td><td>{p.ack.message || p.ack.status}</td></tr>)}
      </Tbl>
    </Dialog>
  );
}

/** FR-24, FR-25: one-tap emergency dispense. Works offline: the lines go to the encrypted queue. */
export function EmergencyDialog() {
  const [items, setItems] = useState(); const [depts, setDepts] = useState([]); const [dep, setDep] = useState('');
  const [counts, setCounts] = useState({}); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => {
    Promise.all([apiCached('/emergency/items'), apiCached('/departments')])
      .then(([i, d]) => { setItems(i); setDepts(d); setDep(defaultDept(d)); })
      .catch(e => { closeModal(); toast('تعذّر تحميل قائمة الطوارئ: ' + e.message); });
  }, []);
  if (!items) return <Dialog title="🚨 صرف طوارئ سريع"><p className="sub">جارٍ التحميل…</p></Dialog>;
  const step = (id, d) => setCounts(c => ({ ...c, [id]: Math.max(0, (c[id] || 0) + d) }));
  const submit = async () => {
    const lines = items.filter(i => counts[i.item_id] > 0).map(i => ({ item_id: i.item_id, quantity: counts[i.item_id], label: i.name }));
    if (!lines.length) return setErr({ message: 'حدّدي كمية لصنف واحد على الأقل' });
    setBusy(true); setErr(null);
    const ops = lines.map(l => ({ client_uuid: uuid(), type: 'EMERGENCY', item_id: l.item_id, department_id: +dep, quantity: l.quantity, label: l.label }));
    const queueAll = async () => { for (const o of ops) await queueAdd(o); closeModal(); toast('لا يوجد اتصال — حُفظ الصرف محلياً وسيُرسَل تلقائياً'); };
    if (!get().online) return queueAll();
    try { await api('/emergency/dispense', { method: 'POST', body: { department_id: +dep, lines: lines.map(({ item_id, quantity }) => ({ item_id, quantity })) } }); closeModal(); toast('تم صرف الطوارئ'); refresh(); }
    catch (x) { if (x.offline) await queueAll(); else { setErr(x.data?.available != null ? { message: x.message + ' (المتوفر: ' + x.data.available + ')' } : x); setBusy(false); } }
  };
  return (
    <Dialog title="🚨 صرف طوارئ سريع" actions={[<Cancel key="c" />, <button key="s" className="btn emg" disabled={busy} onClick={submit}>تأكيد الصرف</button>]}>
      <Stale d={items} />
      <Field label="القسم"><DeptSelect depts={depts} value={dep} onChange={setDep} /></Field>
      <div style={{ marginTop: 12 }}>
        {items.length ? items.map(i => (
          <div className="emg-row" key={i.item_id}>
            <div className="nm">{i.name}</div>
            <button onClick={() => step(i.item_id, -1)} aria-label="إنقاص">−</button>
            <span className="q">{counts[i.item_id] || 0}</span>
            <button onClick={() => step(i.item_id, 1)} aria-label="زيادة">+</button>
          </div>)) : <p>لا توجد أصناف معلّمة للطوارئ.</p>}
      </div>
      <ErrBox e={err} />
    </Dialog>
  );
}
