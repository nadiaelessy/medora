import { Component } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useStore, set, can, openModal } from '../lib/store.js';
import { api, resetCsrf } from '../lib/api.js';
import { vault } from '../lib/vault.js';
import { L } from '../lib/labels.js';
import { StatusBar } from './ui.jsx';
import { Icon, Logo } from './Icon.jsx';
import { EmergencyDialog } from './Dialogs.jsx';
import Dashboard from '../pages/Dashboard.jsx';
import Inventory from '../pages/Inventory.jsx';
import Dispense from '../pages/Dispense.jsx';
import Donations from '../pages/Donations.jsx';
import Exchange from '../pages/Exchange.jsx';
import Movements from '../pages/Movements.jsx';
import Reports from '../pages/Reports.jsx';
import Users from '../pages/Users.jsx';
import Departments from '../pages/Departments.jsx';
import Audit from '../pages/Audit.jsx';
import Platform from '../pages/Platform.jsx';
import Notifications from '../pages/Notifications.jsx';
import Search from '../pages/Search.jsx';
import Permissions from '../pages/Permissions.jsx';
import Profile from '../pages/Profile.jsx';
import Design from '../pages/Design.jsx';
import { PageHead } from './PageHead.jsx';

// Same permissions as before; each role only sees the pages it may use (Table 2.1). Titles/kickers follow the Figma screens.
const ROUTES = [
  { g: 1, p: 'dashboard', i: 'grid', t: 'نظرة عامة', perm: ['INVENTORY_VIEW'], C: Dashboard, bare: true },
  { g: 1, p: 'inventory', i: 'db', t: 'إدارة السجلات', k: 'مركز البيانات', s: 'استعرض ونظّم جميع سجلات المخزون والأصناف من مكان واحد.', perm: ['INVENTORY_VIEW'], C: Inventory },
  { g: 1, p: 'search', i: 'search', t: 'البحث والتصفية', k: 'استكشاف البيانات', s: 'استخدم معايير متعددة للوصول إلى السجلات المطلوبة بدقة.', perm: ['INVENTORY_VIEW'], C: Search },
  { g: 1, p: 'reports', i: 'doc', t: 'التقارير', k: 'التحليلات والتقارير', s: 'حوّل البيانات التشغيلية إلى رؤى قابلة للمشاركة واتخاذ القرار.', perm: ['REPORT_VIEW'], C: Reports },
  { g: 1, p: 'users', i: 'users', t: 'إدارة المستخدمين', k: 'إدارة الوصول', s: 'أنشئ الحسابات وحدد الأدوار وراقب حالة الوصول.', perm: ['USER_MANAGE'], C: Users },
  { g: 1, p: 'permissions', i: 'shield', t: 'الصلاحيات', k: 'الأدوار والتحكم', s: 'نطاق الوصول لكل دور: الحد الأدنى من الصلاحيات.', perm: ['USER_MANAGE'], C: Permissions },
  { g: 1, p: 'notifications', i: 'bell', t: 'الإشعارات', k: 'مركز التنبيهات', s: 'تابع العمليات المهمة وتحديثات النظام في مكان واحد.', perm: null, C: Notifications },
  { g: 1, p: 'profile', i: 'gear', t: 'الملف والإعدادات', k: 'حسابي', s: 'حدّث بياناتك وتفضيلات الجهاز.', perm: null, C: Profile },
  { g: 1, p: 'design', i: 'grid', t: 'نظام التصميم', k: 'Medora UI', s: 'مرجع الهوية البصرية والمكونات والتفاعلات.', perm: null, C: Design },
  { g: 2, p: 'dispense', i: 'pill', t: 'الصرف', k: 'العمليات اليومية', s: 'صرف بترتيب الأقدم انتهاءً أولاً (FEFO).', perm: ['DISPENSE'], C: Dispense },
  { g: 2, p: 'donations', i: 'gift', t: 'التبرعات', k: 'العمليات اليومية', s: 'استلام شحنات التبرعات وتأكيدها.', perm: ['DONATION_MANAGE'], C: Donations },
  { g: 2, p: 'exchange', i: 'swap', t: 'التبادل بين المستشفيات', k: 'العمليات اليومية', s: 'طلب أصناف ناقصة من مستشفيات أخرى والرد على الطلبات.', perm: ['EXCHANGE_REQUEST', 'EXCHANGE_RESPOND'], C: Exchange },
  { g: 2, p: 'movements', i: 'list', t: 'سجل الحركة', k: 'العمليات اليومية', s: 'كل حركات المخزون مع المستخدم والوقت.', perm: ['MOVEMENT_LOG_VIEW'], C: Movements },
  { g: 2, p: 'departments', i: 'building', t: 'الأقسام', k: 'إدارة المستشفى', s: 'أضف الأقسام وأخفِها دون فقدان السجل.', perm: ['DEPARTMENT_MANAGE'], C: Departments },
  { g: 2, p: 'audit', i: 'shield', t: 'سجل التدقيق', k: 'إدارة المستشفى', s: 'تتبّع كل العمليات الحساسة.', perm: ['AUDIT_VIEW'], C: Audit },
  { g: 1, p: 'platform', i: 'building', t: 'المستشفيات', k: 'إدارة المنصة', s: 'المستشفيات المشتركة وتواريخ اشتراكها.', perm: ['HOSPITAL_MANAGE'], C: Platform },
];

/** A crash inside one page must not take down the whole app (the offline queue must stay usable). */
class Boundary extends Component {
  state = { e: null };
  static getDerivedStateFromError(e) { return { e }; }
  render() { return this.state.e ? <div className="err">تعذّر عرض هذه الصفحة: {String(this.state.e.message || this.state.e)}</div> : this.props.children; }
}

function toggleTheme() {
  const d = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = d;
  try { localStorage.setItem('theme', d); } catch { /* private mode */ }
}

const initials = n => (n || '؟').trim().split(/\s+/).slice(0, 2).map(w => w.replace(/^ال/, '')[0] || w[0]).join('');
const dayWord = n => n === 0 ? 'اليوم' : n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : 'بعد ' + n + ' أيام';

/** Shown to hospital users in the last two weeks of their subscription. */
function SubBanner({ sub }) {
  if (!sub || sub.days_left == null || sub.days_left > 14 || sub.days_left < 0) return null;
  return (
    <div className="subbar" role="alert"><Icon n="alert" size={18} />
      <span>ينتهي اشتراك المستشفى {dayWord(sub.days_left)} ({sub.ends_at}). يرجى التواصل مع إدارة منصة ميدورا لتجديده قبل توقّف الخدمة.</span>
    </div>
  );
}

export default function Layout() {
  const s = useStore(); const nav = useNavigate(); const loc = useLocation();
  const allowed = ROUTES.filter(r => !r.perm || can(...r.perm));
  const logout = async () => {
    if (s.pending && !confirm('يوجد ' + s.pending + ' عملية لم تُرسَل بعد وستبقى محفوظة على هذا الجهاز. تسجيل الخروج؟')) return;
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* offline: just drop local state */ }
    vault.clearCache(); resetCsrf(); set({ user: null, perms: [], unread: 0, expiredMsg: null }); location.hash = '#/';
  };
  const first = (allowed.find(r => r.perm) || allowed[0])?.p;
  const cur = allowed.find(r => loc.pathname.startsWith('/' + r.p));
  const hosp = s.user.hospital || 'منصة ميدورا';
  return (
    <div className="shell">
      <aside className="side">
        <div className="logo"><Logo size={42} /><div><b>Medora</b><small>ميدورا</small></div></div>
        <div className="sec">مساحة العمل</div>
        <nav>{allowed.filter(r => r.g === 1).map(r => <NavLink key={r.p} to={'/' + r.p} className={({ isActive }) => isActive ? 'act' : ''}><Icon n={r.i} /><span>{r.t}</span></NavLink>)}
          {allowed.some(r => r.g === 2) ? <div className="sec">العمليات والإدارة</div> : null}
          {allowed.filter(r => r.g === 2).map(r => <NavLink key={r.p} to={'/' + r.p} className={({ isActive }) => isActive ? 'act' : ''}><Icon n={r.i} /><span>{r.t}</span></NavLink>)}</nav>
        <div className="help"><Icon n="help" size={22} /><b>مركز المساعدة</b><span>نحن هنا لدعمك دائماً</span><a href="mailto:support@medora.ps">تواصل معنا</a></div>
      </aside>
      <div className="mcol">
        <header className="top">
          <div className="ttl"><span className="who">{hosp + ' · نظام Medora'}</span><h1>{cur ? cur.t : 'ميدورا'}</h1></div>
          <div className="tools">
            {can('EMERGENCY_DISPENSE') ? <button className="btn emg" onClick={() => openModal(<EmergencyDialog />)}>🚨 طوارئ</button> : null}
            <div className="tsearch"><Icon n="search" size={18} /><input aria-label="بحث سريع" placeholder="بحث سريع عن صنف…" onKeyDown={e => { if (e.key === 'Enter' && e.target.value.trim()) { sessionStorage.setItem('q', e.target.value.trim()); e.target.value = ''; nav('/inventory'); set({ sq: Date.now() }); } }} /></div>
            <button className="ibtn" title="الإشعارات" onClick={() => nav('/notifications')}><Icon n="bell" />{s.unread ? <i className="bdg">{s.unread > 9 ? '9+' : s.unread}</i> : null}</button>
            <button className="ibtn" title="الوضع الليلي" onClick={toggleTheme}><Icon n="moon" /></button>
            <div className="usr"><span className="av">{initials(s.user.name)}</span><div><b>{s.user.name}</b><small>{L.role[s.user.role] || s.user.role}</small></div></div>
            <button className="ibtn" title="خروج" onClick={logout}><Icon n="out" /></button>
          </div>
        </header>
        <StatusBar />
        <SubBanner sub={s.user.subscription} />
        <main id="main">
          <Routes>
            {allowed.map(r => <Route key={r.p} path={'/' + r.p} element={<>{r.bare ? null : <PageHead kick={r.k} title={r.t} sub={r.s} />}<Boundary key={loc.pathname + s.sq}><r.C /></Boundary></>} />)}
            <Route index element={first ? <Navigate to={'/' + first} replace /> : null} />
            <Route path="*" element={first ? <Navigate to={'/' + first} replace /> : null} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
