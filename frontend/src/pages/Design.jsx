import { Logo, Icon } from '../components/Icon.jsx';

const COL = [['Petrol', '#0A4552'], ['Dark cyan', '#0A8FB0'], ['Cyan', '#2CC4DC'], ['Ice', '#D9F3F8'], ['Background', '#F3F8FA'], ['Success', '#1B7F4B'], ['Warning', '#C47A00'], ['Error', '#CF3A40']];

/** نظام التصميم: the visual reference every screen follows (colors, type, buttons, badges, cards). */
export default function Design() {
  return (
    <div className="dsys">
      <div className="g2e">
        <section className="pnl brandp"><Logo size={56} /><div><b>Medora</b><small>ميدورا</small><p>Smart Healthcare Administrative &amp; Storage Management System</p></div></section>
        <section className="pnl brandp dark"><Logo size={56} /><div><b>Medora</b><small>ميدورا</small><p>شعار ميدورا: منصة موحّدة لإدارة موارد ومخزون المستشفيات</p></div></section>
      </div>
      <div className="g2e">
        <section className="pnl"><div className="ph"><div><h3>الطباعة</h3><p>خط Tajawal العربي</p></div></div><h1 style={{ margin: '6px 0' }}>عنوان رئيسي واضح</h1><h3 style={{ margin: '6px 0' }}>عنوان القسم المتوسط</h3><p>نص المحتوى مصمم لقراءة عربية مريحة في الواجهات الكثيفة.</p><small style={{ color: 'var(--mut)' }}>نص توضيحي صغير</small></section>
        <section className="pnl"><div className="ph"><div><h3>لوحة الألوان</h3></div></div><div className="swatches">{COL.map(([n, h]) => <div key={n}><i style={{ background: h }} /><b>{n}</b><small dir="ltr">{h}</small></div>)}</div></section>
      </div>
      <section className="pnl">
        <div className="ph"><div><h3>المكوّنات</h3><p>أزرار وشارات وبطاقات</p></div></div>
        <div className="dsrow"><button className="btn grad"><Icon n="plus" size={18} /> زر رئيسي</button><button className="btn outl">زر ثانوي</button><button className="btn ghost">زر شفاف</button><button className="btn emg">طوارئ</button></div>
        <div className="dsrow"><span className="badge b-ok">سليم</span><span className="badge b-low">منخفض</span><span className="badge b-near_expiry">قريب الانتهاء</span><span className="badge b-expired">منتهي</span></div>
        <div className="dsrow">{['db', 'doc', 'users', 'shield', 'bell', 'gear'].map(i => <span key={i} className="chip t"><Icon n={i} size={22} /></span>)}</div>
      </section>
    </div>
  );
}
