'use client';

import { useEffect, useMemo, useState } from 'react';

const WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029Vb0mRnQ6xCSIdsTNHg0m';
const NETWORK_STATUS = 'http://t.net/status.html';
const NETWORK_IP = 'http://10.0.0.1';

function whatsappNumber(value) {
  let number = String(value || '').replace(/[^0-9]/g, '');
  if (number.startsWith('00')) number = number.slice(2);
  if (number.startsWith('0')) number = '967' + number.slice(1);
  else if (number.startsWith('7') && number.length === 9) number = '967' + number;
  return number;
}

export default function PublicDirectoryPage() {
  const [data, setData] = useState({ distributors: [], winners: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let alive = true;
    fetch('/api/directory/public', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'تعذّر تحميل الدليل');
        if (alive) setData({ distributors: json.distributors || [], winners: json.winners || [] });
      })
      .catch((err) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.distributors;
    return data.distributors.filter((d) =>
      [d.shop_name, d.distributor_name, d.area, d.phone].some((v) => String(v || '').toLowerCase().includes(q))
    );
  }, [data.distributors, search]);

  const medals = ['🥇', '🥈', '🥉'];
  const medalColors = ['#f4c542', '#c4cbd4', '#c78a55'];

  return (
    <main className="directory" dir="rtl">
      <header className="hero">
        <div className="hero-inner">
          <div className="brand-mark">تواصل<span>NET</span></div>
          <div className="eyebrow">شبكة تواصل • دليل الخدمة والعملاء</div>
          <h1>دائمًا أقرب إليك</h1>
          <p>اعثر على أقرب مكان لشراء كروت تواصل، وتابع أسماء الفائزين في السحب الأسبوعي.</p>
          <div className="hero-actions">
            <a href="#distributors" className="primary-link">اعثر على موزع</a>
            <a href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer" className="outline-link">قناة واتساب الرسمية ↗</a>
          </div>
          <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        </div>
      </header>

      <section className="network-strip">
        <div><span className="network-icon">◉</span><div><strong>بوابة شبكة تواصل</strong><small>روابط الدخول إلى صفحة الشبكة</small></div></div>
        <a href={NETWORK_STATUS} target="_blank" rel="noreferrer">فتح صفحة الشبكة <b>↗</b></a>
        <a href={NETWORK_IP} target="_blank" rel="noreferrer">الدخول عبر IP اليدوي <b>↗</b></a>
      </section>

      <section className="content-section winners-section">
        <div className="section-heading"><div><span className="section-kicker">أبطال الأسبوع</span><h2>الفائزون الثلاثة</h2></div><span className="heading-symbol">✦</span></div>
        {data.winners.length ? (
          <div className="winner-grid">
            {data.winners.slice(0, 3).map((winner, index) => (
              <article className={`winner-card winner-${index + 1}`} key={winner.id}>
                <div className="winner-medal" style={{ color: medalColors[index] }}>{medals[index]}</div>
                <span className="winner-rank">{['المركز الأول','المركز الثاني','المركز الثالث'][index]}</span>
                <h3>{winner.customer_name || 'فائز شبكة تواصل'}</h3>
                <p>عن طريق الموزع: <strong>{winner.distributor_name || '—'}</strong></p>
              </article>
            ))}
          </div>
        ) : <div className="empty-winners">⏳ لم يتم إعلان نتائج السحب لهذا الأسبوع بعد. ترقبوا الفائزين هنا.</div>}
      </section>

      <section className="content-section distributor-section" id="distributors">
        <div className="section-heading"><div><span className="section-kicker">نقاط البيع المعتمدة</span><h2>أماكن بيع كروت تواصل</h2><p>ابحث باسم المحل أو المنطقة أو اسم الموزع.</p></div><span className="heading-symbol">⌖</span></div>
        <div className="search-wrap"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ابحث عن محل أو منطقة..." aria-label="البحث عن موزع" /></div>
        {loading ? <div className="empty-state">جاري تحميل الدليل...</div> :
          error ? <div className="empty-state error">{error}</div> :
          filtered.length ? <div className="dealer-grid">
            {filtered.map((dealer) => (
              <article className="dealer-card" key={dealer.id}>
                {dealer.image_url ? <img className="dealer-image" src={dealer.image_url} alt={dealer.shop_name} /> : <div className="dealer-placeholder">تواصل</div>}
                <div className="dealer-info">
                  <span className="approved-label">✓ نقطة بيع معتمدة</span>
                  <h3>{dealer.shop_name}</h3>
                  {dealer.distributor_name && <p className="dealer-person">الموزع: {dealer.distributor_name}</p>}
                  <p className="dealer-area">⌖ {dealer.area}</p>
                  <div className="dealer-actions">
                    <a href={`tel:${dealer.phone}`}>اتصال</a>
                    <a href={`https://wa.me/${whatsappNumber(dealer.phone)}`} target="_blank" rel="noreferrer">واتساب</a>
                  </div>
                </div>
              </article>
            ))}
          </div> : <div className="empty-state">{search ? 'لا توجد نتائج مطابقة لبحثك.' : 'سيتم عرض أماكن البيع بعد اعتمادها من الإدارة.'}</div>}
      </section>

      <footer className="footer">
        <div className="footer-brand">شبكة تواصل</div>
        <p>خدمتكم أقرب، وتجربتكم أفضل.</p>
        <a href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">تابعوا قناة تواصل الرسمية على واتساب ↗</a>
        <small>© {new Date().getFullYear()} شبكة تواصل</small>
      </footer>

      <style jsx>{`
        *{box-sizing:border-box}.directory{min-height:100vh;background:#f5f7fb;color:#14213d;font-family:Arial,system-ui,sans-serif}.hero{background:linear-gradient(118deg,#071b3c,#102f60 62%,#173f70);color:#fff;overflow:hidden;position:relative}.hero-inner{max-width:1120px;margin:auto;padding:44px 24px 58px;position:relative;min-height:310px}.brand-mark{font-size:21px;font-weight:900;letter-spacing:.3px}.brand-mark span{font-size:10px;color:#e9bd55;margin-right:7px;letter-spacing:2px}.eyebrow{color:#e6c66e;font-size:12px;font-weight:800;margin-top:40px}.hero h1{font-size:clamp(32px,5vw,54px);margin:10px 0 12px;font-weight:900}.hero p{color:#d7e2f2;max-width:580px;line-height:1.9;font-size:15px}.hero-actions{display:flex;gap:11px;flex-wrap:wrap;margin-top:23px}.hero-actions a{padding:12px 19px;border-radius:11px;text-decoration:none;font-weight:800;font-size:13px}.primary-link{background:#e8bd55;color:#14213d}.outline-link{border:1px solid #7892b4;color:#fff}.hero-orbit{position:absolute;border:1px solid rgba(235,198,103,.18);border-radius:50%;pointer-events:none}.orbit-one{width:390px;height:390px;left:-80px;top:5px}.orbit-two{width:280px;height:280px;left:-25px;top:60px}.network-strip{max-width:1120px;margin:22px auto 0;padding:17px 20px;background:#fff;border:1px solid #e5eaf2;border-radius:15px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;box-shadow:0 8px 24px #14213d0a}.network-strip>div{display:flex;align-items:center;gap:10px;flex:1;min-width:180px}.network-icon{width:38px;height:38px;border-radius:11px;background:#eaf1fb;color:#164078;display:grid;place-items:center;font-size:22px}.network-strip strong,.network-strip small{display:block}.network-strip strong{font-size:13px}.network-strip small{font-size:11px;color:#78869b;margin-top:4px}.network-strip>a{padding:10px 13px;background:#f2f6fc;border-radius:9px;color:#174477;text-decoration:none;font-weight:800;font-size:11px}.content-section{max-width:1120px;margin:45px auto;padding:0 24px}.section-heading{display:flex;align-items:center;justify-content:space-between;margin-bottom:20px}.section-kicker{color:#b0872c;font-size:11px;font-weight:900}.section-heading h2{font-size:25px;margin:6px 0;color:#102747}.section-heading p{font-size:12px;color:#75839a;margin:0}.heading-symbol{font-size:35px;color:#d5ac4b}.winner-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px}.winner-card{background:#fff;border:1px solid #e8eaf0;border-radius:17px;padding:22px;box-shadow:0 8px 24px #172b4d09;position:relative;overflow:hidden}.winner-card:before{content:'';position:absolute;inset:0 0 auto;height:4px;background:#c4cbd4}.winner-1:before{background:#e8bd55}.winner-3:before{background:#c78a55}.winner-medal{font-size:29px}.winner-rank{font-size:11px;color:#9a7b35;font-weight:900;display:block;margin-top:12px}.winner-card h3{font-size:19px;margin:7px 0;color:#142a49}.winner-card p{font-size:11px;color:#7b8798;margin:0}.empty-winners,.empty-state{background:#fff;border:1px dashed #d4dce8;padding:24px;border-radius:14px;text-align:center;color:#77859a;font-size:13px}.distributor-section{margin-top:55px}.search-wrap{height:48px;max-width:520px;background:#fff;border:1px solid #dfe6f0;border-radius:12px;display:flex;align-items:center;padding:0 14px;margin:22px 0}.search-wrap span{font-size:24px;color:#9aa8bb}.search-wrap input{border:0;outline:0;background:transparent;width:100%;padding:10px;font-size:13px;color:#1b2d48}.dealer-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.dealer-card{background:#fff;border:1px solid #e7ebf2;border-radius:16px;overflow:hidden;box-shadow:0 8px 24px #172b4d08}.dealer-image,.dealer-placeholder{width:100%;height:165px;object-fit:cover}.dealer-placeholder{display:grid;place-items:center;background:linear-gradient(135deg,#0b2449,#1c4779);color:#e8bd55;font-size:30px;font-weight:900}.dealer-info{padding:15px}.approved-label{color:#16805c;font-size:10px;font-weight:900}.dealer-info h3{font-size:17px;margin:7px 0;color:#142a49}.dealer-person,.dealer-area{font-size:11px;color:#78869b;margin:6px 0}.dealer-actions{display:flex;gap:8px;margin-top:14px}.dealer-actions a{flex:1;text-align:center;text-decoration:none;padding:10px;border-radius:9px;background:#edf3fb;color:#174477;font-size:11px;font-weight:900}.dealer-actions a:last-child{background:#e8f6ee;color:#147447}.error{color:#b42318}.footer{background:#081d3b;color:#fff;text-align:center;padding:35px 18px;margin-top:65px}.footer-brand{font-size:20px;font-weight:900}.footer p{font-size:12px;color:#c5d2e4}.footer a{display:inline-block;color:#e8bd55;text-decoration:none;font-size:12px;font-weight:800;margin:8px}.footer small{display:block;color:#8fa3bd;margin-top:20px;font-size:10px}@media(max-width:760px){.hero-inner{padding:30px 18px 42px;min-height:300px}.eyebrow{margin-top:35px}.hero p{font-size:13px}.network-strip{margin:14px 12px 0;padding:13px}.network-strip>div{flex-basis:100%}.network-strip>a{flex:1;text-align:center}.content-section{padding:0 13px;margin:35px auto}.section-heading h2{font-size:21px}.winner-grid{grid-template-columns:1fr;gap:10px}.winner-card{padding:17px}.winner-card h3{font-size:17px}.dealer-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.dealer-image,.dealer-placeholder{height:125px}.dealer-info{padding:11px}.dealer-info h3{font-size:14px}.dealer-actions{gap:5px}.dealer-actions a{padding:9px 4px;font-size:10px}}@media(max-width:390px){.dealer-grid{grid-template-columns:1fr}.dealer-image,.dealer-placeholder{height:175px}}
      `}</style>
    </main>
  );
}
