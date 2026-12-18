import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, apiCached } from '../lib/api.js';
import { useAsync, useDebounced, useSubmit } from '../lib/hooks.js';
import { can, openModal, closeModal, toast, refresh } from '../lib/store.js';
import { L } from '../lib/labels.js';
import { num, qs, uuid } from '../lib/utils.js';
import { Badge, Cancel, Dialog, DeptSelect, defaultDept, ErrBox, Field, Load, Stale, Tbl, Td } from '../components/ui.jsx';
import { ScanDialog } from '../components/Scan.jsx';

const scan = onCode => openModal(<ScanDialog onCode={onCode} />);

// FR-14..FR-19, FR-21..FR-23
export default function Inventory() {
  const [q, setQ] = useState(() => { try { const v = sessionStorage.getItem('q') || ''; sessionStorage.removeItem('q'); return v; } catch { return ''; } }); const [dept, setDept] = useState(''); const [stt, setStt] = useState(''); const [cat, setCat] = useState('');
  const [cats, setCats] = useState([]);
  const dq = useDebounced(q);
  const depts = useAsync(() => apiCached('/departments'));
  const st = useAsync(async () => {
    const rows = await apiCached('/inventory' + qs({ q: dq.trim(), department_id: dept, status: stt, category: cat }));
    setCats(c => [...new Set([...c, ...rows.map(r => r.category).filter(Boolean)])]);
    return rows;
  }, [dq, dept, stt, cat]);
  const importCsv = async e => {
    const f = e.target.files[0]; if (!f) return; const fd = new FormData(); fd.append('file', f);
    try { const r = await api('/inventory/import', { method: 'POST', body: fd }); toast('تم استيراد ' + r.imported + ' صنف' + (r.skipped.length ? ' وتخطّي ' + r.skipped.length : '')); refresh(); } catch (x) { toast(x.message); }
    e.target.value = '';
  };
  const exp = f => <a className="btn ghost sm" href={'/api/inventory-export?format=' + f} target="_blank" rel="noopener">{f === 'xlsx' ? 'Excel' : f === 'html' ? 'طباعة / PDF' : 'CSV'}</a>;
  return (
    <div>
      <div className="toolbar">
        <input type="search" placeholder="ابحثي بالاسم أو الباركود أو القسم" value={q} onChange={e => setQ(e.target.value)} />
        <select value={dept} onChange={e => setDept(e.target.value)}><option value="">كل الأقسام</option>{(depts.data || []).map(d => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}</select>
        <select value={stt} onChange={e => setStt(e.target.value)}><option value="">كل الحالات</option>{Object.entries(L.status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <select value={cat} onChange={e => setCat(e.target.value)}><option value="">كل الفئات</option>{cats.map(c => <option key={c} value={c}>{c}</option>)}</select>
        <button className="btn ghost" onClick={() => scan(c => setQ(c))}>📷 مسح باركود</button>
        {can('INVENTORY_EDIT') ? <button className="btn" onClick={() => openModal(<ItemForm />)}>+ صنف جديد</button> : null}
        {can('INVENTORY_EDIT') ? <label className="btn ghost" style={{ margin: 0 }}>استيراد CSV<input type="file" accept=".csv,text/csv" className="hidden" onChange={importCsv} /></label> : null}
      </div>
      <div className="toolbar"><span style={{ color: 'var(--mut)' }}>تصدير:</span>{exp('xlsx')}{exp('csv')}{exp('html')}</div>
      <Load st={st}>{rows => (<>
        <Stale d={rows} />
        <Tbl head={['الصنف', 'الباركود', 'الفئة', 'الكمية', 'أقرب انتهاء', 'الحالة']}>
          {rows.map(r => (
            <tr key={r.item_id} className="click" onClick={() => openModal(<ItemModal id={r.item_id} />)}>
              <Td l="الصنف">{(r.is_emergency ? '🚨 ' : '') + r.name}</Td><Td l="الباركود"><span dir="ltr">{r.barcode}</span></Td><Td l="الفئة">{r.category || '—'}</Td>
              <Td l="الكمية"><span dir="ltr">{num(r.quantity) + ' ' + r.unit}</span></Td><Td l="أقرب انتهاء">{r.earliest_expiry || '—'}</Td><Td l="الحالة"><Badge s={r.status} /></Td>
            </tr>))}
        </Tbl></>)}</Load>
    </div>
  );
}

function ItemModal({ id }) {
  const st = useAsync(() => api('/inventory/' + id)); const nav = useNavigate();
  if (!st.data) return <Dialog title="…" actions={[<Cancel key="c" label="إغلاق" />]}>{st.error ? <div className="err">{st.error.message}</div> : <p className="sub">جارٍ التحميل…</p>}</Dialog>;
  const d = st.data;
  const del = async () => {
    if (!confirm('حذف الصنف "' + d.name + '"؟ لا يمكن حذف صنف له حركات.')) return;
    try { await api('/inventory/' + id, { method: 'DELETE' }); closeModal(); toast('تم الحذف'); refresh(); } catch (e) { toast(e.message); }
  };
  const acts = [<Cancel key="c" label="إغلاق" />];
  if (can('DISPENSE')) acts.push(<button key="d" className="btn" onClick={() => { closeModal(); sessionStorage.setItem('dispenseItem', id); nav('/dispense'); }}>صرف</button>);
  if (can('INVENTORY_EDIT')) acts.push(
    <button key="r" className="btn ghost" onClick={() => { closeModal(); openModal(<ReceiveForm item={d} />); }}>استلام توريد</button>,
    <button key="e" className="btn ghost" onClick={() => { closeModal(); openModal(<ItemForm item={d} />); }}>تعديل</button>);
  return (
    <Dialog title={d.name} actions={acts}>
      <p><Badge s={d.status} /> الإجمالي: <b>{num(d.quantity) + ' ' + d.unit}</b> · الحد الأدنى: {num(d.min_threshold)}</p>
      <p dir="ltr" style={{ textAlign: 'start', color: 'var(--mut)' }}>{d.barcode}</p>
      <Tbl head={['القسم', 'الدفعة', 'الانتهاء', 'الكمية']}>
        {d.stock_by_department.map((s, i) => <tr key={i}><Td l="القسم">{s.department}</Td><Td l="الدفعة">{s.batch_number}</Td><Td l="الانتهاء">{s.expiry_date}</Td><Td l="الكمية">{num(s.quantity)}</Td></tr>)}
      </Tbl>
      {can('INVENTORY_EDIT') ? <button className="btn ghost sm" style={{ marginTop: 12, color: 'var(--bad)', borderColor: 'var(--bad)' }} onClick={del}>حذف الصنف</button> : null}
    </Dialog>
  );
}

function ItemForm({ item: it }) {
  const depts = useAsync(() => apiCached('/departments')); const { err, busy, run } = useSubmit();
  const [f, setF] = useState({ name: it?.name || '', barcode: it?.barcode || '', category: it?.category || '', unit: it?.unit || 'box', min: it?.min_threshold ?? 0, emg: !!it?.is_emergency, dep: '', qty: '', batch: '', exp: '' });
  const on = k => e => setF(x => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const dep = f.dep || (depts.data ? defaultDept(depts.data) : '');
  const save = () => run(async () => {
    const data = { name: f.name.trim(), barcode: f.barcode.trim(), category: f.category.trim() || null, unit: f.unit.trim() || 'box', min_threshold: +f.min || 0, is_emergency: f.emg };
    if (!it && f.qty) data.initial = { department_id: +dep, quantity: +f.qty, batch_number: f.batch.trim(), expiry_date: f.exp };
    await api(it ? '/inventory/' + it.item_id : '/inventory', { method: it ? 'PATCH' : 'POST', body: data });
    closeModal(); toast('تم الحفظ'); refresh();
  });
  return (
    <Dialog title={it ? 'تعديل صنف' : 'صنف جديد'} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>حفظ</button>]}>
      <Field label="الاسم"><input value={f.name} onChange={on('name')} required /></Field>
      <Field label="الباركود"><div className="row"><input dir="ltr" value={f.barcode} onChange={on('barcode')} required /><button className="btn ghost sm" type="button" onClick={() => scan(c => setF(x => ({ ...x, barcode: c })))}>📷</button></div></Field>
      <div className="row"><Field label="الفئة"><input value={f.category} onChange={on('category')} /></Field><Field label="الوحدة"><input value={f.unit} onChange={on('unit')} /></Field></div>
      <Field label="الحد الأدنى للتنبيه"><input type="number" min="0" value={f.min} onChange={on('min')} /></Field>
      <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.emg} onChange={on('emg')} />ضمن قائمة الطوارئ</label>
      {it ? null : (<div>
        <h3 style={{ marginTop: 16 }}>دفعة أولية (اختياري)</h3>
        <Field label="القسم"><DeptSelect depts={depts.data || []} value={dep} onChange={v => setF(x => ({ ...x, dep: v }))} /></Field>
        <div className="row"><Field label="الكمية"><input type="number" min="1" placeholder="اختياري" value={f.qty} onChange={on('qty')} /></Field><Field label="رقم الدفعة"><input placeholder="رقم الدفعة" value={f.batch} onChange={on('batch')} /></Field></div>
        <Field label="تاريخ الانتهاء"><input type="date" value={f.exp} onChange={on('exp')} /></Field>
      </div>)}
      <ErrBox e={err} />
    </Dialog>
  );
}

function ReceiveForm({ item }) {
  const depts = useAsync(() => apiCached('/departments')); const { err, busy, run } = useSubmit();
  const [d, setD] = useState(''); const [qty, setQty] = useState(''); const [batch, setBatch] = useState(''); const [exp, setExp] = useState('');
  const dep = d || (depts.data ? defaultDept(depts.data) : '');
  const save = () => run(async () => {
    await api('/inventory/' + item.item_id + '/receive', { method: 'POST', body: { department_id: +dep, quantity: +qty, batch_number: batch.trim(), expiry_date: exp, client_uuid: uuid() } });
    closeModal(); toast('تم تسجيل الاستلام'); refresh();
  });
  return (
    <Dialog title={'استلام توريد: ' + item.name} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>تسجيل</button>]}>
      <Field label="القسم"><DeptSelect depts={depts.data || []} value={dep} onChange={setD} /></Field>
      <div className="row"><Field label="الكمية"><input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} /></Field><Field label="رقم الدفعة"><input value={batch} onChange={e => setBatch(e.target.value)} /></Field></div>
      <Field label="تاريخ الانتهاء"><input type="date" value={exp} onChange={e => setExp(e.target.value)} /></Field>
      <ErrBox e={err} />
    </Dialog>
  );
}
