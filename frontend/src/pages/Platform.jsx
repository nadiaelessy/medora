import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { openModal, closeModal, toast, refresh } from '../lib/store.js';
import { Cancel, Dialog, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';

// FR-06, FR-07
export default function Platform() {
  const st = useAsync(() => api('/platform/hospitals'));
  const flip = async x => {
    if (!confirm((x.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل') + ' المستشفى؟')) return;
    try { await api('/platform/hospitals/' + x.hospital_id + '/status', { method: 'PATCH', body: { status: x.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' } }); refresh(); } catch (e) { toast(e.message); }
  };
  return <Load st={st}>{list => (
    <div>
      <div className="toolbar"><button className="btn" onClick={() => openModal(<HospForm />)}>+ مستشفى جديد</button></div>
      <Tbl head={['المستشفى', 'النطاق', 'الحالة', 'نهاية الاشتراك', 'إجراء']}>
        {list.map(x => <tr key={x.hospital_id}><Td l="المستشفى">{x.name}</Td><Td l="النطاق"><span dir="ltr">{x.email_domain}</span></Td>
          <Td l="الحالة"><span className={'badge b-' + (x.status === 'ACTIVE' ? 'ok' : 'expired')}>{x.status === 'ACTIVE' ? 'فعّال' : 'موقوف'}</span></Td>
          <Td l="نهاية الاشتراك"><Sub x={x} /></Td>
          <Td l="إجراء"><span><button className="btn sm ghost" onClick={() => openModal(<HospForm h={x} />)}>تعديل</button> <button className="btn sm ghost" onClick={() => flip(x)}>{x.status === 'ACTIVE' ? 'إيقاف' : 'تفعيل'}</button></span></Td></tr>)}
      </Tbl>
    </div>)}</Load>;
}

function Sub({ x }) {
  if (!x.subscription_ends_at) return <span className="badge b-ok">مفتوح</span>;
  const d = x.subscription_days_left;
  const cls = x.subscription_expired ? 'expired' : d <= 14 ? 'low' : 'ok';
  return <span><span dir="ltr">{x.subscription_ends_at}</span> <span className={'badge sbadge b-' + cls}>{x.subscription_expired ? 'منتهي' : d <= 14 ? 'باقي ' + d + ' يوم' : 'ساري'}</span></span>;
}

function HospForm({ h }) {
  const { err, busy, run } = useSubmit();
  const [f, setF] = useState({ name: h?.name || '', addr: h?.address || '', dom: h?.email_domain || '', sub: h?.subscription_ends_at || '', an: '', ae: '', ap: '' });
  const on = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const save = () => run(async () => {
    if (h) await api('/platform/hospitals/' + h.hospital_id, { method: 'PATCH', body: { name: f.name.trim(), address: f.addr.trim(), subscription_ends_at: f.sub || null } });
    else await api('/platform/hospitals', { method: 'POST', body: { name: f.name.trim(), address: f.addr.trim(), email_domain: f.dom.trim(), subscription_ends_at: f.sub || null, admin_name: f.an.trim(), admin_email: f.ae.trim(), admin_password: f.ap } });
    closeModal(); toast('تم الحفظ'); refresh();
  });
  return (
    <Dialog title={h ? 'تعديل مستشفى' : 'مستشفى جديد'} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>حفظ</button>]}>
      <Field label="الاسم"><input value={f.name} onChange={on('name')} /></Field>
      <Field label="العنوان"><input value={f.addr} onChange={on('addr')} /></Field>
      <Field label="نطاق البريد"><input dir="ltr" placeholder="hospital.ps" value={f.dom} onChange={on('dom')} disabled={!!h} /></Field>
      <Field label="نهاية الاشتراك (اتركيه فارغاً لاشتراك مفتوح)"><input type="date" dir="ltr" value={f.sub} onChange={on('sub')} /></Field>
      {h ? null : (<div>
        <h3 style={{ marginTop: 14, fontSize: 16 }}>حساب مدير المستشفى الأول</h3>
        <Field label="الاسم"><input placeholder="اسم المدير" value={f.an} onChange={on('an')} /></Field>
        <Field label="البريد (بنفس النطاق)"><input dir="ltr" placeholder="admin@hospital.ps" value={f.ae} onChange={on('ae')} /></Field>
        <Field label="كلمة المرور"><input type="password" autoComplete="new-password" placeholder="8 أحرف على الأقل" value={f.ap} onChange={on('ap')} /></Field>
      </div>)}
      <ErrBox e={err} />
    </Dialog>
  );
}
