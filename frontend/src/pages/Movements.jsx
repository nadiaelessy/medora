import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { L } from '../lib/labels.js';
import { dt, num, qs } from '../lib/utils.js';
import { Load, Pager, Tbl, Td } from '../components/ui.jsx';

// FR-31, FR-32
export default function Movements() {
  const [type, setType] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [page, setPage] = useState(1);
  const p = { type, from, to };
  const st = useAsync(() => api('/movements' + qs({ ...p, page })), [type, from, to, page]);
  const reset = set => e => { set(e.target.value); setPage(1); };
  return (
    <div>
      <div className="toolbar">
        <select value={type} onChange={reset(setType)}><option value="">كل الأنواع</option>{Object.entries(L.move).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <label style={{ margin: 0, alignSelf: 'center' }}>من</label><input type="date" value={from} onChange={reset(setFrom)} />
        <label style={{ margin: 0, alignSelf: 'center' }}>إلى</label><input type="date" value={to} onChange={reset(setTo)} />
      </div>
      <div className="toolbar"><span style={{ color: 'var(--mut)' }}>تصدير / طباعة:</span>
        {[['html', 'طباعة / PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([f, t]) => <a key={f} className="btn ghost sm" href={'/api/movements' + qs({ ...p, format: f })} target="_blank" rel="noopener">{t}</a>)}
      </div>
      <Load st={st}>{d => (<>
        <Tbl head={['الوقت', 'النوع', 'الصنف', 'الكمية', 'المستخدم']}>
          {d.data.map((m, i) => <tr key={m.id ?? i}><Td l="الوقت">{dt(m.created_at)}</Td><Td l="النوع">{L.move[m.movement_type] || m.movement_type}</Td><Td l="الصنف">{m.item?.name}</Td><Td l="الكمية">{num(m.quantity)}</Td><Td l="المستخدم">{m.user?.full_name}</Td></tr>)}
        </Tbl>
        <Pager d={d} go={setPage} /></>)}</Load>
    </div>
  );
}
