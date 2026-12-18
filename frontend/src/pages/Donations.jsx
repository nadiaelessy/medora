import { useState } from 'react';
import { api, apiCached } from '../lib/api.js';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { openModal, closeModal, toast, refresh } from '../lib/store.js';
import { L } from '../lib/labels.js';
import { today } from '../lib/utils.js';
import { Cancel, Dialog, DeptSelect, defaultDept, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';

// FR-26, FR-27
export default function Donations() {
  const st = useAsync(() => Promise.all([api('/donations'), apiCached('/inventory')]));
  const reject = async s => { if (!confirm('رفض الشحنة؟')) return; try { await api('/donations/' + s.donation_id + '/reject', { method: 'POST' }); refresh(); } catch (e) { toast(e.message); } };
  return <Load st={st}>{([list, items]) => (
    <div>
      <div className="toolbar">
        <button className="btn" onClick={() => openModal(<DonationForm items={items} />)}>+ تسجيل شحنة</button>
        <a className="btn ghost" href="/api/reports/donations-by-donor?format=html" target="_blank" rel="noopener">تقرير حسب الجهة المانحة</a>
      </div>
      <Tbl head={['الجهة المانحة', 'تاريخ الوصول', 'الأصناف', 'الحالة', 'إجراء']}>
        {list.map(s => (
          <tr key={s.donation_id}>
            <Td l="الجهة">{s.donor_organization}</Td><Td l="تاريخ الوصول">{s.arrival_date}</Td>
            <Td l="الأصناف">{(s.lines || []).map(l => (items.find(i => i.item_id === l.item_id)?.name || l.item_id) + ' × ' + l.quantity).join('، ')}</Td>
            <Td l="الحالة"><span className={'badge b-' + (s.status === 'CONFIRMED' ? 'ok' : s.status === 'REJECTED' ? 'expired' : 'low')}>{L.don[s.status] || s.status}</span></Td>
            <Td l="إجراء">{s.status === 'PENDING' ? <span><button className="btn sm" onClick={() => openModal(<ConfirmDonation s={s} />)}>تأكيد</button> <button className="btn sm ghost" onClick={() => reject(s)}>رفض</button></span> : '—'}</Td>
          </tr>))}
      </Tbl>
    </div>)}</Load>;
}

let lid = 0;
function DonationForm({ items }) {
  const { err, busy, run } = useSubmit();
  const blank = () => ({ id: ++lid, item: items[0]?.item_id ?? '', batch: '', qty: '', exp: '' });
  const [donor, setDonor] = useState(''); const [date, setDate] = useState(today()); const [lines, setLines] = useState([blank()]);
  const upd = (id, k, v) => setLines(ls => ls.map(l => l.id === id ? { ...l, [k]: v } : l));
  const save = () => run(async () => {
    await api('/donations', { method: 'POST', body: { donor_organization: donor.trim(), arrival_date: date, lines: lines.map(l => ({ item_id: +l.item, batch_number: l.batch.trim(), quantity: +l.qty, expiry_date: l.exp })) } });
    closeModal(); toast('سُجّلت الشحنة وهي بانتظار التأكيد'); refresh();
  });
  return (
    <Dialog title="تسجيل شحنة تبرع" actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>تسجيل</button>]}>
      <Field label="الجهة المانحة"><input value={donor} onChange={e => setDonor(e.target.value)} required /></Field>
      <Field label="تاريخ الوصول"><input type="date" value={date} onChange={e => setDate(e.target.value)} /></Field>
      <h3 style={{ marginTop: 14, fontSize: 16 }}>الأصناف</h3>
      {lines.map(l => (
        <div key={l.id} className="row" style={{ marginBottom: 8, alignItems: 'end' }}>
          <select value={l.item} onChange={e => upd(l.id, 'item', e.target.value)}>{items.map(i => <option key={i.item_id} value={i.item_id}>{i.name}</option>)}</select>
          <input placeholder="الدفعة" value={l.batch} onChange={e => upd(l.id, 'batch', e.target.value)} />
          <input type="number" min="1" placeholder="الكمية" value={l.qty} onChange={e => upd(l.id, 'qty', e.target.value)} />
          <input type="date" value={l.exp} onChange={e => upd(l.id, 'exp', e.target.value)} />
          <button className="btn ghost sm" type="button" style={{ flex: 0 }} onClick={() => setLines(ls => ls.filter(x => x.id !== l.id))}>✕</button>
        </div>))}
      <button className="btn ghost sm" type="button" onClick={() => setLines(ls => [...ls, blank()])}>+ سطر</button>
      <ErrBox e={err} />
    </Dialog>
  );
}

function ConfirmDonation({ s }) {
  const depts = useAsync(() => apiCached('/departments')); const { err, busy, run } = useSubmit(); const [d, setD] = useState('');
  const dep = d || (depts.data ? defaultDept(depts.data) : '');
  const save = () => run(async () => {
    const r = await api('/donations/' + s.donation_id + '/confirm', { method: 'POST', body: { department_id: +dep } });
    closeModal(); toast(r.expired_lines_skipped.length ? 'تم التأكيد وتخطّي ' + r.expired_lines_skipped.length + ' سطر منتهي' : 'تم التأكيد'); refresh();
  });
  return (
    <Dialog title="تأكيد استلام الشحنة" actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>تأكيد</button>]}>
      <p>ستُضاف الأصناف إلى مخزون القسم المختار. الأسطر المنتهية الصلاحية لن تُضاف.</p>
      <Field label="القسم"><DeptSelect depts={depts.data || []} value={dep} onChange={setD} /></Field>
      <ErrBox e={err} />
    </Dialog>
  );
}
