import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { openModal, closeModal, toast, refresh } from '../lib/store.js';
import { L, ROLE_DEFAULTS } from '../lib/labels.js';
import { Cancel, Dialog, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';
import { num } from '../lib/utils.js';

// FR-09, FR-10
export default function Users() {
  const st = useAsync(() => api('/users'));
  return <Load st={st}>{list => (
    <div>
      <div className="ubanner">
        <div><b>{num(list.length)} مستخدم</b><small>{num(list.filter(x => x.active).length)} حساب نشط</small></div>
        <div><b>{num(list.filter(x => x.role === 'Hospital Administrator').length)}</b><small>مديرو المستشفى</small></div>
        <div><b>{num(list.filter(x => !x.active).length)}</b><small>حسابات معطّلة</small></div>
        <button className="btn grad" onClick={() => openModal(<UserForm />)}>+ إنشاء حساب جديد</button>
      </div>
      <Tbl head={['الاسم', 'البريد', 'الدور', 'الحالة', 'إجراء']}>
        {list.map(u => <tr key={u.id}><Td l="الاسم">{u.name}</Td><Td l="البريد"><span dir="ltr">{u.email}</span></Td><Td l="الدور">{L.role[u.role] || u.role}</Td>
          <Td l="الحالة"><span className={'badge b-' + (u.active ? 'ok' : 'expired')}>{u.active ? 'فعّال' : 'معطّل'}</span></Td>
          <Td l="إجراء"><span><button className="btn sm ghost" onClick={() => openModal(<UserForm u={u} />)}>تعديل</button> <button className="btn sm ghost" onClick={() => openModal(<PermForm u={u} />)}>الصلاحيات</button></span></Td></tr>)}
      </Tbl>
    </div>)}</Load>;
}

function UserForm({ u }) {
  const { err, busy, run } = useSubmit();
  const [f, setF] = useState({ name: u?.name || '', email: u?.email || '', pw: '', role: u?.role || 'Medical Staff', act: u ? !!u.active : true });
  const on = k => e => setF(x => ({ ...x, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const save = () => run(async () => {
    if (u) { const b = { full_name: f.name.trim(), role: f.role, is_active: f.act }; if (f.pw) b.password = f.pw; await api('/users/' + u.id, { method: 'PATCH', body: b }); }
    else await api('/users', { method: 'POST', body: { full_name: f.name.trim(), email: f.email.trim(), password: f.pw, role: f.role } });
    closeModal(); toast('تم الحفظ'); refresh();
  });
  return (
    <Dialog title={u ? 'تعديل مستخدم' : 'مستخدم جديد'} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>حفظ</button>]}>
      <Field label="الاسم الكامل"><input value={f.name} onChange={on('name')} /></Field>
      <Field label="البريد الإلكتروني (بنطاق المستشفى)"><input dir="ltr" value={f.email} onChange={on('email')} disabled={!!u} /></Field>
      <Field label="كلمة المرور"><input type="password" autoComplete="new-password" placeholder={u ? 'اتركيه فارغاً دون تغيير' : '8 أحرف على الأقل'} value={f.pw} onChange={on('pw')} /></Field>
      <Field label="الدور"><select value={f.role} onChange={on('role')}>{['Hospital Administrator', 'Inventory Manager', 'Pharmacist', 'Medical Staff'].map(r => <option key={r} value={r}>{L.role[r]}</option>)}</select></Field>
      {u ? <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" style={{ width: 'auto' }} checked={f.act} onChange={on('act')} />الحساب فعّال</label> : null}
      <ErrBox e={err} />
    </Dialog>
  );
}

function PermForm({ u }) {
  const base = ROLE_DEFAULTS[u.role] || []; const { err, busy, run } = useSubmit();
  const [on, setOn] = useState(() => Object.fromEntries(Object.keys(L.perm).map(c => [c, u.permissions.includes(c)])));
  const save = () => run(async () => {
    const keys = Object.keys(on);
    await api('/users/' + u.id + '/permissions', { method: 'PUT', body: { grants: keys.filter(c => on[c] && !base.includes(c)), revokes: keys.filter(c => !on[c] && base.includes(c)) } });
    closeModal(); toast('حُفظت الصلاحيات'); refresh();
  });
  return (
    <Dialog title={'صلاحيات: ' + u.name} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>حفظ</button>]}>
      <p className="sub">تعديلات استثنائية فوق صلاحيات الدور ({L.role[u.role] || u.role}).</p>
      {Object.entries(L.perm).map(([c, t]) => (
        <label key={c} style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '6px 0' }}>
          <input type="checkbox" style={{ width: 'auto' }} checked={on[c]} onChange={e => setOn(x => ({ ...x, [c]: e.target.checked }))} />{t}
          {base.includes(c) ? <small style={{ color: 'var(--mut)' }}>(افتراضي للدور)</small> : null}
        </label>))}
      <ErrBox e={err} />
    </Dialog>
  );
}
