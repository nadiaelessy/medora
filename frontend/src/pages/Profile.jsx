import { useState } from 'react';
import { useStore } from '../lib/store.js';
import { L } from '../lib/labels.js';
import { vault } from '../lib/vault.js';
import { toast } from '../lib/store.js';
import { Field } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

const initials = n => (n || '؟').trim().split(/\s+/).slice(0, 2).map(w => w.replace(/^ال/, '')[0] || w[0]).join('');
const setTheme = d => { document.documentElement.dataset.theme = d; try { localStorage.setItem('theme', d); } catch { /* private mode */ } };

/** الملف الشخصي والإعدادات. */
export default function Profile() {
  const { user } = useStore(); const [tab, setTab] = useState('info'); const dark = document.documentElement.dataset.theme === 'dark';
  const sub = user.subscription;
  return (
    <div className="prof">
      <aside className="pnl pside">
        <span className="av big">{initials(user.name)}</span><b>{user.name}</b><small dir="ltr">{user.email}</small><span className="badge b-ok">{L.role[user.role] || user.role}</span>
        <nav className="ptabs">{[['info', 'المعلومات الشخصية'], ['sec', 'الأمان وكلمة المرور'], ['dev', 'الجهاز والمظهر']].map(([k, t]) => <button key={k} className={tab === k ? 'act' : ''} onClick={() => setTab(k)}>{t}</button>)}</nav>
      </aside>
      <section className="pnl">
        {tab === 'info' ? (<>
          <div className="ph"><div><h3>المعلومات الشخصية</h3><p>المعلومات الظاهرة في حسابك</p></div></div>
          <div className="sgrid two">
            <Field label="الاسم"><input readOnly value={user.name} /></Field>
            <Field label="البريد الإلكتروني"><input readOnly dir="ltr" value={user.email} /></Field>
            <Field label="الدور"><input readOnly value={L.role[user.role] || user.role} /></Field>
            <Field label="المستشفى"><input readOnly value={user.hospital || 'منصة ميدورا'} /></Field>
            {sub ? <Field label="نهاية اشتراك المستشفى"><input readOnly dir="ltr" value={sub.ends_at + (sub.days_left >= 0 ? '  (باقي ' + sub.days_left + ' يوم)' : '')} /></Field> : null}
          </div>
          <p className="sub">لتعديل بياناتك تواصلي مع مدير المستشفى.</p>
        </>) : null}
        {tab === 'sec' ? (<>
          <div className="ph"><div><h3>الأمان وكلمة المرور</h3><p>سياسات حماية حسابك</p></div></div>
          <ul className="secl">
            <li><Icon n="lock" size={20} />تُشفَّر كلمات المرور ولا تُخزَّن كنص صريح.</li>
            <li><Icon n="shield" size={20} />بعد 5 محاولات دخول خاطئة يُقفل الحساب 15 دقيقة.</li>
            <li><Icon n="clock" size={20} />كل عملية تُسجَّل في سجل التدقيق مع المستخدم والوقت.</li>
          </ul>
          <p className="sub">لتغيير كلمة المرور، يطلب مدير المستشفى إعادة تعيينها من «إدارة المستخدمين».</p>
        </>) : null}
        {tab === 'dev' ? (<>
          <div className="ph"><div><h3>الجهاز والمظهر</h3><p>إعدادات هذا الجهاز فقط</p></div></div>
          <div className="setrow"><div><b>الوضع الليلي</b><small>مريح للعين في الإضاءة المنخفضة</small></div><button className="btn outl" onClick={() => { setTheme(dark ? 'light' : 'dark'); setTab('dev'); toast(dark ? 'الوضع النهاري' : 'الوضع الليلي'); }}>{dark ? 'تفعيل النهاري' : 'تفعيل الليلي'}</button></div>
          <div className="setrow"><div><b>مسح البيانات المخزّنة على الجهاز</b><small>النسخة المشفّرة التي تتيح العمل دون إنترنت. العمليات غير المرسلة تبقى محفوظة.</small></div><button className="btn outl" onClick={() => { vault.clearCache(); toast('تم مسح النسخة المخزّنة'); }}>مسح</button></div>
        </>) : null}
      </section>
    </div>
  );
}
