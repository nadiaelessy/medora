import { useState } from 'react';
import { api, resetCsrf } from '../lib/api.js';
import { setUser, refresh, set, useStore } from '../lib/store.js';
import { queueSize, flush } from '../lib/sync.jsx';
import { Icon, Logo } from '../components/Icon.jsx';

/** FR-01..FR-03: the hospital is found from the e-mail domain (shown as soon as the e-mail is typed), then the password signs in. */
export default function Login() {
  const { expiredMsg } = useStore();
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [show, setShow] = useState(false);
  const [hosp, setHosp] = useState(null); const [expired, setExpired] = useState(null); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const lookup = async () => {
    setHosp(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return;
    try { const r = await api('/auth/hospital', { method: 'POST', body: { email: email.trim() } }); setHosp(r.hospital ? r.hospital.name : null); if (r.hospital?.subscription_expired) setExpired('انتهى اشتراك ' + r.hospital.name + '. يرجى التواصل مع إدارة منصة ميدورا لتجديد الاشتراك.'); } catch { /* offline: just skip the hint */ }
  };
  const submit = async e => {
    e.preventDefault(); setErr(null); setBusy(true); set({ expiredMsg: null });
    try {
      if (!email.trim() || !pass) throw { message: 'أدخلي البريد الإلكتروني وكلمة المرور' };
      const me = await api('/auth/login', { method: 'POST', body: { email: email.trim(), password: pass } });
      resetCsrf(); await queueSize(); setUser(me); refresh(); flush();
    } catch (x) { if (x.data?.code === 'SUBSCRIPTION_EXPIRED') setExpired(x.message); else setErr(x); } finally { setBusy(false); }
  };
  const exp = expiredMsg || expired;
  return (
    <div className="lg2">
      <section className="lhero">
        <div className="lt"><span>MEDORA / 2026</span><span className="ok"><i />النظام يعمل بكفاءة</span></div>
        <div className="lfeat">
          <div><Icon n="db" size={18} />بيانات موحّدة</div><div><Icon n="doc" size={18} />تقارير ذكية</div><div><Icon n="shield" size={18} />حماية مؤسسية</div>
        </div>
        <div className="lmid">
          <span className="tag">من البيانات إلى قرارات أفضل</span>
          <h2>رعاية أكثر ذكاءً.<br />إدارة أكثر دقة.</h2>
          <p>منصة موحّدة لإدارة موارد ومخزون المستشفيات بثقة ووضوح، حتى بدون اتصال بالإنترنت.</p>
        </div>
        <div className="lstats"><div><b>آمن</b><span>صلاحيات وتدقيق كامل</span></div><div><b>FEFO</b><span>الأقدم صلاحية أولاً</span></div><div><b>متصل</b><span>يعمل دون إنترنت ويزامن لاحقاً</span></div></div>
      </section>
      <section className="lform"><div className="fbox">
        <div className="flogo"><Logo size={46} /><div><b>Medora</b><small>ميدورا</small></div></div>
        <span className="kick">نظام الإدارة الصحية الذكي</span>
        <h1>مرحباً بعودتك</h1>
        <p className="sub">سجّل الدخول للوصول إلى مساحة العمل الآمنة الخاصة بك.</p>
        {exp ? (
          <div className="expired" role="alert"><Icon n="lock" size={26} /><div><b>انتهى اشتراك المستشفى</b><p>{exp}</p></div></div>
        ) : null}
        <form onSubmit={submit}>
          <label htmlFor="em">البريد الإلكتروني <i className="req">*</i></label>
          <div className="inp"><Icon n="user" size={18} /><input id="em" type="email" autoComplete="username" placeholder="name@hospital.ps" dir="ltr" value={email} onChange={e => { setEmail(e.target.value); setHosp(null); setExpired(null); }} onBlur={lookup} /></div>
          {hosp ? <div className="hosp">{hosp}</div> : null}
          <label htmlFor="pw">كلمة المرور <i className="req">*</i></label>
          <div className="inp"><Icon n="lock" size={18} /><input id="pw" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" dir="ltr" value={pass} onChange={e => setPass(e.target.value)} />
            <button type="button" className="eye" aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={() => setShow(v => !v)}><Icon n={show ? 'eyeoff' : 'eye'} size={18} /></button></div>
          {err ? <div className="err">{err.message || 'حدث خطأ'}</div> : null}
          <button className="btn grad full" type="submit" disabled={busy}>{busy ? 'جارٍ الدخول…' : 'تسجيل الدخول الآمن'}</button>
        </form>
        <p className="sub fnote">أدخلي بريد المستشفى وسنوجّهك لمساحة عملها تلقائياً.</p>
      </div></section>
    </div>
  );
}
