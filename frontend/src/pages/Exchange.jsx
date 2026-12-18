import { useState } from 'react';
import { api, apiCached } from '../lib/api.js';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { can, openModal, closeModal, toast, refresh } from '../lib/store.js';
import { L } from '../lib/labels.js';
import { num } from '../lib/utils.js';
import { Cancel, Dialog, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';

// FR-29, FR-30
export default function Exchange() {
  const st = useAsync(() => Promise.all([api('/exchange'), apiCached('/inventory')]));
  return <Load st={st}>{([d, items]) => {
    const name = id => items.find(i => i.item_id === id)?.name || '#' + id;
    const decline = async r => { try { await api('/exchange/' + r.request_id + '/respond', { method: 'POST', body: { decision: 'DECLINED' } }); toast('تم إرسال الاعتذار'); refresh(); } catch (e) { toast(e.message); } };
    return (
      <div>
        {can('EXCHANGE_REQUEST') ? (<>
          <RequestPanel items={items} />
          <h3>طلباتنا</h3>
          <Tbl head={['الصنف', 'الكمية', 'الأولوية', 'الحالة', 'الردود']}>
            {d.own.map(r => <tr key={r.request_id}><Td l="الصنف">{name(r.item_id)}</Td><Td l="الكمية">{num(r.quantity)}</Td><Td l="الأولوية">{L.urg[r.urgency]}</Td><Td l="الحالة">{r.status === 'OPEN' ? 'مفتوح' : 'تمت الموافقة'}</Td>
              <Td l="الردود">{(r.responses || []).map(x => x.decision === 'ACCEPTED' ? 'وافق (' + x.quantity_offered + ')' : 'اعتذر').join('، ') || '—'}</Td></tr>)}
          </Tbl></>) : null}
        {can('EXCHANGE_RESPOND') ? (<>
          <h3 style={{ marginTop: 24 }}>طلبات واردة من مستشفيات أخرى</h3>
          <Tbl head={['المستشفى', 'الصنف', 'الكمية', 'الأولوية', 'إجراء']}>
            {d.incoming.map(r => <tr key={r.request_id}><Td l="المستشفى">{r.hospital}</Td><Td l="الصنف">{r.item}</Td><Td l="الكمية">{num(r.quantity)}</Td><Td l="الأولوية">{L.urg[r.urgency]}</Td>
              <Td l="إجراء"><span><button className="btn sm" onClick={() => openModal(<RespondForm r={r} />)}>قبول</button> <button className="btn sm ghost" onClick={() => decline(r)}>اعتذار</button></span></Td></tr>)}
          </Tbl></>) : null}
      </div>);
  }}</Load>;
}

function RequestPanel({ items }) {
  const [item, setItem] = useState(items[0]?.item_id ?? ''); const [qty, setQty] = useState(10); const [urg, setUrg] = useState('HIGH'); const { err, busy, run } = useSubmit();
  const send = () => run(async () => { await api('/exchange', { method: 'POST', body: { item_id: +item, quantity: +qty, urgency: urg } }); toast('أُرسل الطلب إلى المستشفيات الأخرى'); refresh(); });
  return (
    <div className="panel" style={{ marginBottom: 20 }}>
      <h3 style={{ marginTop: 0 }}>طلب طارئ لمستشفيات أخرى</h3>
      <Field label="الصنف"><select value={item} onChange={e => setItem(e.target.value)}>{items.map(i => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}</select></Field>
      <div className="row" style={{ display: 'flex', gap: 10 }}>
        <Field label="الكمية"><input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} /></Field>
        <Field label="الأولوية"><select value={urg} onChange={e => setUrg(e.target.value)}>{Object.entries(L.urg).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
      </div>
      <ErrBox e={err} />
      <button className="btn full" disabled={busy} onClick={send}>إرسال الطلب</button>
    </div>
  );
}

function RespondForm({ r }) {
  const [q, setQ] = useState(r.quantity); const { err, busy, run } = useSubmit();
  const save = () => run(async () => { await api('/exchange/' + r.request_id + '/respond', { method: 'POST', body: { decision: 'ACCEPTED', quantity_offered: +q } }); closeModal(); toast('تم الرد'); refresh(); });
  return (
    <Dialog title={'قبول الطلب: ' + r.item} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>تأكيد</button>]}>
      <Field label="الكمية التي يمكنكم تقديمها"><input type="number" min="0" value={q} onChange={e => setQ(e.target.value)} /></Field>
      <ErrBox e={err} />
    </Dialog>
  );
}
