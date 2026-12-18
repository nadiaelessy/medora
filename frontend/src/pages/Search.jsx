import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiCached } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { L } from '../lib/labels.js';
import { num, qs } from '../lib/utils.js';
import { Badge, Load, Stale, Tbl, Td } from '../components/ui.jsx';
import { Icon } from '../components/Icon.jsx';

const EMPTY = { q: '', cat: '', stt: '', dept: '', from: '', to: '', order: 'name' };

/** البحث والتصفية المتقدمة: several criteria at once over the inventory (FR-14, FR-15). */
export default function Search() {
  const [f, setF] = useState(EMPTY); const [applied, setApplied] = useState(EMPTY); const nav = useNavigate();
  const depts = useAsync(() => apiCached('/departments'));
  const st = useAsync(() => apiCached('/inventory' + qs({ q: applied.q.trim(), department_id: applied.dept, status: applied.stt, category: applied.cat })), [applied.q, applied.dept, applied.stt, applied.cat]);
  const on = k => e => setF(x => ({ ...x, [k]: e.target.value }));
  const cats = useMemo(() => [...new Set((st.data || []).map(r => r.category).filter(Boolean))], [st.data]);
  const rows = useMemo(() => {
    let r = [...(st.data || [])];
    if (applied.from) r = r.filter(x => x.earliest_expiry && x.earliest_expiry >= applied.from);
    if (applied.to) r = r.filter(x => x.earliest_expiry && x.earliest_expiry <= applied.to);
    const cmp = { name: (a, b) => a.name.localeCompare(b.name, 'ar'), qty: (a, b) => b.quantity - a.quantity, qtyasc: (a, b) => a.quantity - b.quantity, exp: (a, b) => (a.earliest_expiry || '9999').localeCompare(b.earliest_expiry || '9999') }[applied.order];
    return r.sort(cmp);
  }, [st.data, applied]);
  return (
    <div>
      <form className="pnl sform" onSubmit={e => { e.preventDefault(); setApplied(f); }}>
        <div className="bigsearch"><Icon n="search" size={20} /><input placeholder="ابحثي باسم الصنف أو الباركود أو القسم…" value={f.q} onChange={on('q')} /><button className="btn grad" type="submit">بحث</button></div>
        <div className="sgrid">
          <div><label>الفئة</label><select value={f.cat} onChange={on('cat')}><option value="">جميع الفئات</option>{cats.map(c => <option key={c}>{c}</option>)}</select></div>
          <div><label>الحالة</label><select value={f.stt} onChange={on('stt')}><option value="">جميع الحالات</option>{Object.entries(L.status).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label>القسم</label><select value={f.dept} onChange={on('dept')}><option value="">جميع الأقسام</option>{(depts.data || []).map(d => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}</select></div>
          <div><label>الترتيب</label><select value={f.order} onChange={on('order')}><option value="name">الاسم</option><option value="exp">الأقرب انتهاءً</option><option value="qty">الأكثر كمية</option><option value="qtyasc">الأقل كمية</option></select></div>
          <div><label>انتهاء من تاريخ</label><input type="date" value={f.from} onChange={on('from')} /></div>
          <div><label>انتهاء إلى تاريخ</label><input type="date" value={f.to} onChange={on('to')} /></div>
        </div>
        <div className="sfoot"><button type="button" className="lnk" onClick={() => { setF(EMPTY); setApplied(EMPTY); }}>إعادة تعيين الحقول</button><span>{st.data ? 'النتائج: ' + num(rows.length) : ''}</span></div>
      </form>
      <Load st={st}>{() => (<>
        <Stale d={st.data} />
        <Tbl head={['الصنف', 'الباركود', 'الفئة', 'الكمية', 'أقرب انتهاء', 'الحالة']}>
          {rows.map(r => (
            <tr key={r.item_id} className="click" onClick={() => nav('/inventory')}>
              <Td l="الصنف">{(r.is_emergency ? '🚨 ' : '') + r.name}</Td><Td l="الباركود"><span dir="ltr">{r.barcode}</span></Td><Td l="الفئة">{r.category || '—'}</Td>
              <Td l="الكمية"><span dir="ltr">{num(r.quantity) + ' ' + r.unit}</span></Td><Td l="أقرب انتهاء">{r.earliest_expiry || '—'}</Td><Td l="الحالة"><Badge s={r.status} /></Td>
            </tr>))}
        </Tbl></>)}</Load>
    </div>
  );
}
