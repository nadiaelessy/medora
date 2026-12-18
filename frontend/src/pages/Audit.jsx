import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync } from '../lib/hooks.js';
import { dt, qs } from '../lib/utils.js';
import { Load, Pager, Tbl, Td } from '../components/ui.jsx';

export default function Audit() {
  const [page, setPage] = useState(1);
  const st = useAsync(() => api('/audit' + qs({ page })), [page]);
  return (
    <div>
      <div className="toolbar">{[['html', 'طباعة / PDF'], ['xlsx', 'Excel'], ['csv', 'CSV']].map(([f, t]) => <a key={f} className="btn ghost sm" href={'/api/audit?format=' + f} target="_blank" rel="noopener">{t}</a>)}</div>
      <Load st={st}>{d => (<>
        <Tbl head={['الوقت', 'المستخدم', 'الإجراء', 'الكيان', 'IP']}>
          {d.data.map((a, i) => <tr key={a.id ?? i}><Td l="الوقت">{dt(a.created_at)}</Td><Td l="المستخدم">{a.user || '—'}</Td><Td l="الإجراء">{a.action}</Td><Td l="الكيان">{a.entity || '—'}</Td><Td l="IP"><span dir="ltr">{a.ip_address || '—'}</span></Td></tr>)}
        </Tbl>
        <Pager d={d} go={setPage} /></>)}</Load>
    </div>
  );
}
