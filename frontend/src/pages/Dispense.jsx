import { useEffect, useState } from 'react';
import { api, apiCached } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { openModal, toast, refresh } from '../lib/store.js';
import { num, qs, uuid } from '../lib/utils.js';
import { queueAdd } from '../lib/sync.jsx';
import { DeptSelect, defaultDept, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';
import { ScanDialog } from '../components/Scan.jsx';

// FR-20, FR-28: dispense with FEFO suggestion; works offline through the encrypted queue.
export default function Dispense() {
  const st = useAsync(() => Promise.all([apiCached('/inventory'), apiCached('/departments')]));
  return <Load st={st}>{([items, depts]) => <Form items={items} depts={depts} />}</Load>;
}

function Form({ items, depts }) {
  const [item, setItem] = useState(() => { const p = sessionStorage.getItem('dispenseItem'); sessionStorage.removeItem('dispenseItem'); return p || ''; });
  const [dep, setDep] = useState(defaultDept(depts)); const [qty, setQty] = useState(1); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const [fefo, setFefo] = useState(null); // {batches} | {note}
  useEffect(() => {
    setFefo(null); if (!item || !dep) return; let ok = true;
    api('/dispense/batches' + qs({ item_id: item, department_id: dep }))
      .then(b => ok && setFefo({ b })).catch(e => ok && setFefo({ note: e.offline ? 'دون اتصال: سيُطبَّق ترتيب FEFO تلقائياً عند المزامنة.' : e.message }));
    return () => { ok = false; };
  }, [item, dep]);
  const onScan = async c => {
    try { const r = await api('/inventory/barcode/' + encodeURIComponent(c)); setItem(String(r.item.item_id)); }
    catch { const m = items.find(i => i.barcode === c); if (m) setItem(String(m.item_id)); else toast('الصنف غير موجود'); }
  };
  const go = async () => {
    setErr(null); if (!item) return setErr({ message: 'اختاري الصنف' });
    const it = items.find(i => String(i.item_id) === String(item));
    const op = { client_uuid: uuid(), type: 'DISPENSE', item_id: +item, department_id: +dep, quantity: +qty, label: it.name + ' (' + num(it.quantity) + ')' };
    setBusy(true);
    try { await api('/dispense', { method: 'POST', body: op }); toast('تم الصرف'); refresh(); }
    catch (e) {
      if (e.offline) { await queueAdd(op); toast('لا يوجد اتصال — حُفظت العملية محلياً وستُرسَل تلقائياً'); setQty(1); }
      else setErr(e.data?.available != null ? { message: e.message + ' (المتوفر: ' + e.data.available + ')' } : e);
    }
    setBusy(false);
  };
  return (
    <div className="panel">
      <Field label="الصنف"><div className="row">
        <select value={item} onChange={e => setItem(e.target.value)}><option value="">اختاري الصنف…</option>{items.map(i => <option key={i.item_id} value={i.item_id}>{i.name + ' (' + num(i.quantity) + ')'}</option>)}</select>
        <button className="btn ghost" type="button" onClick={() => openModal(<ScanDialog onCode={onScan} />)}>📷 مسح</button>
      </div></Field>
      <Field label="القسم"><DeptSelect depts={depts} value={dep} onChange={setDep} /></Field>
      <Field label="الكمية"><input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} /></Field>
      {fefo?.b ? (<div>
        <h3 style={{ margin: '14px 0 6px', fontSize: 16 }}>ترتيب الصرف المقترح (الأقرب انتهاءً أولاً)</h3>
        {fefo.b.length ? <Tbl head={['الدفعة', 'الانتهاء', 'الأيام', 'الكمية']}>
          {fefo.b.map((x, i) => <tr key={i}><Td l="الدفعة">{(i === 0 ? '➜ ' : '') + x.batch_number}</Td><Td l="الانتهاء">{x.expiry_date}</Td><Td l="الأيام">{x.days_left}</Td><Td l="الكمية">{num(x.quantity)}</Td></tr>)}
        </Tbl> : <div className="hint">لا يوجد مخزون صالح لهذا الصنف في القسم المحدد.</div>}
        {fefo.b.some(x => x.expiring_soon) ? <div className="hint">⚠ بعض الدفعات تقترب من الانتهاء — الصرف يبدأ منها تلقائياً.</div> : null}
      </div>) : fefo?.note ? <div className="hint">{fefo.note}</div> : null}
      <ErrBox e={err} />
      <button className="btn full" disabled={busy} onClick={go}>تأكيد الصرف</button>
    </div>
  );
}
