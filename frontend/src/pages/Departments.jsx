import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAsync, useSubmit } from '../lib/hooks.js';
import { openModal, closeModal, toast, refresh } from '../lib/store.js';
import { Cancel, Dialog, ErrBox, Field, Load, Tbl, Td } from '../components/ui.jsx';

// FR-08
export default function Departments() {
  const st = useAsync(() => api('/departments?all=1'));
  const toggle = async d => { try { await api('/departments/' + d.department_id, { method: 'PATCH', body: { is_visible: !d.is_visible } }); refresh(); } catch (e) { toast(e.message); } };
  return <Load st={st}>{list => (
    <div>
      <div className="toolbar"><button className="btn" onClick={() => openModal(<DeptForm />)}>+ قسم جديد</button></div>
      <Tbl head={['القسم', 'الحالة', 'إجراء']}>
        {list.map(d => <tr key={d.department_id}><Td l="القسم">{d.name}</Td><Td l="الحالة"><span className={'badge b-' + (d.is_visible ? 'ok' : 'expired')}>{d.is_visible ? 'ظاهر' : 'مخفي'}</span></Td>
          <Td l="إجراء"><span><button className="btn sm ghost" onClick={() => openModal(<DeptForm d={d} />)}>إعادة تسمية</button> <button className="btn sm ghost" onClick={() => toggle(d)}>{d.is_visible ? 'إخفاء' : 'إظهار'}</button></span></Td></tr>)}
      </Tbl>
    </div>)}</Load>;
}

function DeptForm({ d }) {
  const [n, setN] = useState(d?.name || ''); const { err, busy, run } = useSubmit();
  const save = () => run(async () => { await api(d ? '/departments/' + d.department_id : '/departments', { method: d ? 'PATCH' : 'POST', body: { name: n.trim() } }); closeModal(); refresh(); });
  return (
    <Dialog title={d ? 'تعديل القسم' : 'قسم جديد'} actions={[<Cancel key="c" />, <button key="s" className="btn" disabled={busy} onClick={save}>حفظ</button>]}>
      <Field label="اسم القسم"><input value={n} onChange={e => setN(e.target.value)} /></Field>
      <ErrBox e={err} />
    </Dialog>
  );
}
