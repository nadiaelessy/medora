import { L, ROLE_DEFAULTS } from '../lib/labels.js';
import { Icon } from '../components/Icon.jsx';

const ROLES = ['Hospital Administrator', 'Inventory Manager', 'Pharmacist', 'Medical Staff'];
const DESC = { 'Hospital Administrator': 'تحكم كامل بالمستشفى', 'Inventory Manager': 'إدارة الجرد والتوريد', Pharmacist: 'صرف ومتابعة الأدوية', 'Medical Staff': 'عرض والطوارئ فقط' };

/** مصفوفة الصلاحيات: what each role may do by default (Table 2.1). Per-person exceptions are set from the users page. */
export default function Permissions() {
  return (
    <div>
      <div className="cards stats">
        {ROLES.map(r => <div key={r} className="stat" style={{ cursor: 'default' }}><span className="sh"><span className="chip t"><Icon n="shield" size={22} /></span><span className="sl">{L.role[r]}</span></span><span className="sn">{ROLE_DEFAULTS[r].length}</span><span className="ss">{DESC[r]}</span></div>)}
      </div>
      <section className="pnl">
        <table className="matrix">
          <thead><tr><th>الإجراء / الصلاحية</th>{ROLES.map(r => <th key={r}>{L.role[r]}</th>)}</tr></thead>
          <tbody>{Object.entries(L.perm).map(([c, t]) => (
            <tr key={c}><td>{t}</td>{ROLES.map(r => <td key={r}>{ROLE_DEFAULTS[r].includes(c) ? <span className="yes"><Icon n="shield" size={14} /></span> : <span className="no">×</span>}</td>)}</tr>))}</tbody>
        </table>
        <p className="sub" style={{ margin: '14px 0 0' }}>هذه الصلاحيات الافتراضية لكل دور. لتعديل صلاحيات شخص بعينه افتحي «إدارة المستخدمين» ثم «الصلاحيات».</p>
      </section>
    </div>
  );
}
