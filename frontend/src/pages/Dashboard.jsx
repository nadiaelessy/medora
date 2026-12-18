import { useNavigate } from 'react-router-dom';
import { apiCached } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { can, useStore } from '../lib/store.js';
import { num } from '../lib/utils.js';
import { Load, Stale, Tbl, Td } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

const Stat = ({ n, l, sub, icon, tone, warn, go }) => (
  <button className="stat" onClick={go}>
    <span className="sh"><span className={'chip ' + tone}><Icon n={icon} size={22} /></span><span className="sl">{l}</span><Icon n="chev" size={16} className="arr" /></span>
    <span className={'sn' + (warn && n ? ' bad' : '')}>{num(n)}</span>
    <span className="ss">{sub}</span>
  </button>
);

const ACT = { RECEIVE: ['plus', 'g', 'تم استلام'], DISPENSE: ['pill', 'b', 'تم صرف'], EMERGENCY: ['alert', 'r', 'صرف طوارئ'], TRANSFER: ['swap', 'p', 'تم نقل'], ADJUST: ['gear', 'o', 'تم تعديل'] };
function ago(v) {
  const m = Math.max(0, Math.round((Date.now() - new Date(String(v).replace(' ', 'T')).getTime()) / 60000));
  if (m < 1) return 'الآن'; if (m < 60) return 'منذ ' + m + ' دقيقة'; if (m < 1440) return 'منذ ' + Math.round(m / 60) + ' ساعة'; return 'منذ ' + Math.round(m / 1440) + ' يوم';
}

function Bars({ data }) {
  const max = Math.max(1, ...data.map(x => x.count)); const top = Math.max(4, Math.ceil(max / 4) * 4);
  return (
    <div className="chart" role="img" aria-label="عدد حركات المخزون خلال الاثني عشر شهراً الأخيرة">
      <div className="yax">{[4, 3, 2, 1, 0].map(i => <span key={i}>{num(Math.round(top * i / 4))}</span>)}</div>
      <div className="plot">
        <div className="gls">{[0, 1, 2, 3, 4].map(i => <i key={i} className="gl" style={{ bottom: i * 25 + '%' }} />)}</div>
        <div className="bars">{data.map(x => (
          <div key={x.month} className="bcol" title={x.month + ': ' + x.count}><div className="bar" style={{ height: Math.max(x.count ? 4 : 0, x.count / top * 100) + '%' }} /></div>))}
        </div>
        <div className="xax">{data.map(x => <span key={x.month}>{new Date(x.month + '-15').toLocaleDateString('ar', { month: 'short' })}</span>)}</div>
      </div>
    </div>
  );
}

function Donut({ pct }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={'نسبة الأصناف السليمة ' + pct + '%'}>
      <circle cx="70" cy="70" r={r} fill="none" stroke="var(--line)" strokeWidth="14" />
      <circle cx="70" cy="70" r={r} fill="none" stroke="url(#dg)" strokeWidth="14" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 70 70)" />
      <defs><linearGradient id="dg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#35d0e6" /><stop offset="1" stopColor="#0a8fb0" /></linearGradient></defs>
      <text x="70" y="68" textAnchor="middle" className="dp">{pct}%</text><text x="70" y="88" textAnchor="middle" className="ds">سليمة</text>
    </svg>
  );
}

// FR-11, FR-12
export default function Dashboard() {
  const st = useAsync(() => apiCached('/dashboard')); const nav = useNavigate(); const { user } = useStore();
  const first = (user.name || '').split(' ')[0];
  const date = new Date().toLocaleDateString('ar', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return <Load st={st}>{d => {
    const lows = d.low_stock.length; const okPct = d.total_items ? Math.round((d.total_items - lows) / d.total_items * 100) : 100;
    const quick = [['plus', 'الجرد وإضافة صنف', '/inventory', 'INVENTORY_VIEW'], ['pill', 'صرف دواء', '/dispense', 'DISPENSE'], ['doc', 'التقارير', '/reports', 'REPORT_VIEW'], ['bell', 'عرض الإشعارات', '/notifications', null]].filter(q => !q[3] || can(q[3]));
    return (
      <div className="dash">
        <Stale d={d} />
        <section className="hero">
          <div className="hl"><span className="dt">{date}</span><h2>{user.hospital || 'منصة ميدورا'}</h2><p>مرحباً {first}، إليك ملخص أداء النظام اليوم.</p></div>
          <div className="hb">
            {can('INVENTORY_EDIT') ? <button className="btn grad" onClick={() => nav('/inventory')}><Icon n="plus" size={18} /> إضافة سجل</button> : null}
            {can('REPORT_VIEW') ? <button className="btn outl" onClick={() => nav('/reports')}><Icon n="doc" size={18} /> تقرير جديد</button> : null}
          </div>
        </section>
        <div className="cards stats">
          <Stat n={d.total_items} l="إجمالي الأصناف" sub="صنف مسجّل في المخزون" icon="db" tone="t" go={() => nav('/inventory')} />
          <Stat n={lows} l="أصناف منخفضة" sub="تحت الحد الأدنى" icon="alert" tone="o" warn go={() => nav('/inventory')} />
          <Stat n={d.near_expiry} l="دفعات قريبة الانتهاء" sub="تحتاج صرفاً قريباً" icon="clock" tone="p" warn go={() => nav('/inventory')} />
          <Stat n={d.expired} l="دفعات منتهية" sub="يجب سحبها من المخزون" icon="shield" tone="r" warn go={() => nav('/inventory')} />
        </div>
        <div className="g2">
          <section className="pnl">
            <div className="ph"><div><h3>آخر الأنشطة</h3><p>حركات المخزون المباشرة</p></div>{can('MOVEMENT_LOG_VIEW') ? <a className="lnk" href="#/movements">عرض الكل</a> : null}</div>
            <ul className="acts">
              {(d.recent || []).length ? d.recent.map((x, i) => { const a = ACT[x.type] || ACT.ADJUST; return (
                <li key={i}><span className={'chip sm ' + a[1]}><Icon n={a[0]} size={18} /></span><div><b>{a[2]} {num(x.quantity)} × {x.item}</b><small>{x.user} · {ago(x.at)}</small></div></li>); })
                : <li className="empty">لا توجد حركات بعد</li>}
            </ul>
          </section>
          <section className="pnl">
            <div className="ph"><div><h3>نشاط المخزون</h3><p>عدد الحركات خلال الاثني عشر شهراً الأخيرة</p></div></div>
            <div className="kpi"><b>{num(d.movements_total)}</b><span>إجمالي الحركات</span></div>
            <Bars data={d.monthly || []} />
          </section>
        </div>
        <div className="g3">
          <section className="pnl">
            <div className="ph"><div><h3>سلامة المخزون</h3><p>نسبة الأصناف فوق الحد الأدنى</p></div><span className={'pill ' + (lows ? 'w' : 'g')}>{lows ? 'يحتاج متابعة' : 'مستقر'}</span></div>
            <div className="dn"><Donut pct={okPct} /><ul className="lg"><li><i className="d1" />سليمة <b>{num(d.total_items - lows)}</b></li><li><i className="d2" />منخفضة <b>{num(lows)}</b></li><li><i className="d3" />أقسام فعّالة <b>{num(d.active_departments)}</b></li>{can('DONATION_MANAGE') ? <li><i className="d4" />تبرعات معلّقة <b>{num(d.pending_donations)}</b></li> : null}</ul></div>
          </section>
          <section className="pnl">
            <div className="ph"><div><h3>إجراءات سريعة</h3><p>اختصارات لأكثر المهام استخداماً</p></div></div>
            <div className="qa">{quick.map(([ic, t, to]) => <button key={to} onClick={() => nav(to)}><span className="chip sm t"><Icon n={ic} size={18} /></span><span>{t}</span><Icon n="chev" size={14} className="arr" /></button>)}</div>
          </section>
        </div>
        <section className="pnl">
          <div className="ph"><div><h3>تنبيهات حرجة</h3><p>أصناف وصلت للحد الأدنى أو أقل</p></div></div>
          <Tbl head={['الصنف', 'المتوفر', 'الحد الأدنى']}>
            {d.low_stock.map((x, i) => <tr key={i} className="click" onClick={() => nav('/inventory')}><Td l="الصنف">{x.name}</Td><Td l="المتوفر">{num(x.quantity)}</Td><Td l="الحد الأدنى">{num(x.min)}</Td></tr>)}
          </Tbl>
        </section>
      </div>);
  }}</Load>;
}
