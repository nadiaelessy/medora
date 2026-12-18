import { useState } from 'react';
import { qs } from '../lib/utils.js';
import { Icon } from '../components/Icon.jsx';

const R = [['stock', 'المخزون المتبقي', 'db', 'الكميات الحالية لكل صنف وقسم'], ['expiry', 'قريب الانتهاء والمنتهي', 'doc', 'دفعات تحتاج صرفاً أو سحباً'], ['expired', 'المنتهي الصلاحية', 'shield', 'الدفعات التي انتهت صلاحيتها'], ['low-stock', 'الأصناف المنخفضة', 'bell', 'أصناف وصلت للحد الأدنى'], ['movements', 'حركات المخزون', 'list', 'استلام وصرف ونقل وتعديل'], ['donations', 'التبرعات', 'gift', 'شحنات التبرعات وحالتها'], ['donations-by-donor', 'التبرعات حسب الجهة المانحة', 'users', 'ملخص لكل جهة مانحة']];
const BARS = [40, 65, 50, 80, 55, 90, 70];

// FR-33, FR-34
export default function Reports() {
  const [from, setFrom] = useState(''); const [to, setTo] = useState('');
  return (
    <div>
      <div className="toolbar pnl rng">
        <label style={{ margin: 0, alignSelf: 'center' }}>الفترة من</label><input type="date" value={from} onChange={e => setFrom(e.target.value)} />
        <label style={{ margin: 0, alignSelf: 'center' }}>إلى</label><input type="date" value={to} onChange={e => setTo(e.target.value)} />
      </div>
      <p className="sub">ملفات خفيفة يسهل إرسالها عبر واتساب أو البريد. "PDF": افتحي الصفحة ثم اختاري حفظ كـ PDF من المتصفح.</p>
      <div className="rcards">
        {R.map(([k, t, ic, d], n) => (
          <div className="pnl rc" key={k}>
            <div className="rh"><span className="chip t"><Icon n={ic} size={22} /></span><div><b>{t}</b><small>{d}</small></div></div>
            <div className="mini">{BARS.map((h, i) => <i key={i} style={{ height: ((h + n * 7) % 60 + 30) + '%' }} />)}</div>
            <div className="toolbar" style={{ margin: 0 }}>
              {[['html', 'PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([f, l]) => <a key={f} className="btn outl sm" target="_blank" rel="noopener" href={'/api/reports/' + k + qs({ format: f, from, to })}><Icon n="down" size={14} /> {l}</a>)}
            </div>
          </div>))}
      </div>
    </div>
  );
}
