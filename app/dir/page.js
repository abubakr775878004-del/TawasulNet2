'use client';

import { useEffect, useMemo, useState } from 'react';

const WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029Vb0mRnQ6xCSIdsTNHg0m';
const NETWORK_STATUS = 'http://t.net/status.html';

function whatsappNumber(value) {
  let number = String(value || '').replace(/[^0-9]/g, '');
  if (number.startsWith('00')) number = number.slice(2);
  if (number.startsWith('0')) number = '967' + number.slice(1);
  else if (number.startsWith('7') && number.length === 9) number = '967' + number;
  return number;
}

export default function PublicDirectoryPage() {
  const [data, setData] = useState({ distributors: [], winners: [], ads: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [selectedAd, setSelectedAd] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch('/api/directory/public', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'تعذّر تحميل الدليل');
        if (alive) setData({ distributors: json.distributors || [], winners: json.winners || [], ads: json.ads || [] });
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
  const medalColors = ['#e9bd55', '#aeb9c8', '#c78a55'];
  const ranks = ['المركز الأول', 'المركز الثاني', 'المركز الثالث'];

  return (
    <main className="directory" dir="rtl">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="شبكة تواصل - الرئيسية">
          <span className="brand-symbol">ت</span>
          <span className="brand-copy"><strong>شبكة تواصل</strong><small>معك أينما كنت</small></span>
        </a>
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          <a href="#home">الرئيسية</a>
          <a href="#winners">الفائزون</a>
          <a href="#distributors">الموزعون</a>
        </nav>
      </header>

      <section className="hero" id="home">
        <div className="hero-glow glow-one" />
        <div className="hero-glow glow-two" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-kicker"><i /> بوابتك إلى شبكة تواصل</span>
            <h1>شبكة أقرب إليك،<br /><em>وخدمة تستحقها.</em></h1>
            <p>اكتشف أماكن بيع كروت تواصل المعتمدة بالقرب منك، وتابع الفائزين في السحب الأسبوعي بكل سهولة.</p>
            <div className="hero-actions">
              <a className="gold-button" href="#distributors">اكتشف نقاط البيع <span>←</span></a>
              <a className="ghost-button" href="#winners">شاهد الفائزين</a>
            </div>
            <div className="hero-note"><span className="note-check">✓</span> دليل موثوق لنقاط البيع المعتمدة</div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-ring ring-a" />
            <div className="art-ring ring-b" />
            <div className="art-card">
              <div className="art-card-top"><span className="art-dot" /><span>TAWASUL NETWORK</span></div>
              <div className="art-logo">تواصل</div>
              <div className="art-line" />
              <div className="art-bottom"><span>اتصالك أسهل</span><b>NET</b></div>
            </div>
            <span className="floating-star star-a">✦</span>
            <span className="floating-star star-b">✧</span>
          </div>
        </div>
        <div className="hero-bottom"><span>شبكة تواصل</span><span className="bottom-line" /><span>خدمتكم أقرب، وتجربتكم أفضل</span></div>
      </section>

      <section className="network-strip" aria-label="بوابة الشبكة">
        <div className="network-symbol">⌁</div>
        <div className="network-copy"><strong>بوابة شبكة تواصل</strong><small>للدخول إلى صفحة حالة الشبكة</small></div>
        <a href={NETWORK_STATUS} target="_blank" rel="noreferrer">فتح صفحة الشبكة <span>↗</span></a>
      </section>

      <section className="content-section winners-section" id="winners">
        <div className="section-heading">
          <div><span className="section-kicker">لحظات تستحق الاحتفال</span><h2>الفائزون هذا الأسبوع</h2><p>نحتفي بالفائزين ونشارككم فرحة الفوز.</p></div>
          <span className="heading-decoration">✦</span>
        </div>
        {data.winners.length ? (
          <div className="winner-grid">
            {data.winners.slice(0, 3).map((winner, index) => (
              <article className={'winner-card winner-' + (index + 1)} key={winner.id}>
                <div className="winner-topline"><span className="winner-rank">{ranks[index]}</span><span className="winner-medal" style={{ color: medalColors[index] }}>{medals[index]}</span></div>
                <div className="winner-avatar">{String(winner.customer_name || 'ف').trim().charAt(0)}</div>
                <h3>{winner.customer_name || 'فائز شبكة تواصل'}</h3>
                <p>عن طريق الموزع</p>
                <strong className="winner-distributor">{winner.distributor_name || '—'}</strong>
                <div className="winner-shine" />
              </article>
            ))}
          </div>
        ) : <div className="empty-winners"><span>✧</span><strong>ترقبوا إعلان الفائزين</strong><p>لم يتم إعلان نتائج السحب لهذا الأسبوع بعد.</p></div>}
      </section>


      {data.ads.length > 0 && (
        <section className="content-section ads-section" id="local-ads">
          <div className="section-heading">
            <div><span className="section-kicker">إعلانات شركائنا</span><h2>إعلانات محلية مميزة</h2><p>اكتشف عروض وخدمات المحلات والأنشطة التجارية.</p></div>
            <span className="heading-decoration">✧</span>
          </div>
          <div className="ads-grid">
            {data.ads.map((ad) => (
              <article className="local-ad-card" key={ad.id} role="button" tabIndex={0} onClick={() => setSelectedAd(ad)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedAd(ad); } }}>
                {ad.image_url && <img src={ad.image_url} alt={ad.business_name} />}
                <div className="local-ad-content">
                  <span className="ad-label">إعلان محلي</span>
                  <h3>{ad.title}</h3>
                  <strong>{ad.business_name}</strong>
                  {ad.description && <p>{ad.description}</p>}
                  <div className="local-ad-actions">
                    {ad.phone && <a href={'tel:' + ad.phone} onClick={(e) => e.stopPropagation()}>اتصال</a>}
                    {ad.whatsapp && <a href={'https://wa.me/' + whatsappNumber(ad.whatsapp)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>واتساب</a>}
                    {ad.target_url && <a href={ad.target_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>التفاصيل ↗</a>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {selectedAd && (
        <div className="ad-modal-backdrop" role="presentation" onClick={() => setSelectedAd(null)}>
          <section className="ad-modal" role="dialog" aria-modal="true" aria-label="تفاصيل الإعلان" onClick={(e) => e.stopPropagation()}>
            <button className="ad-modal-close" type="button" onClick={() => setSelectedAd(null)} aria-label="إغلاق">×</button>
            <div className="ad-modal-image-wrap">
              {selectedAd.image_url ? <img className="ad-modal-image" src={selectedAd.image_url} alt={selectedAd.business_name || selectedAd.title} /> : <div className="ad-modal-no-image">لا توجد صورة لهذا الإعلان</div>}
            </div>
            <div className="ad-modal-details">
              <span className="ad-label">إعلان محلي</span>
              <h2>{selectedAd.title}</h2>
              <strong>{selectedAd.business_name}</strong>
              {selectedAd.description && <p>{selectedAd.description}</p>}
              <div className="local-ad-actions">
                {selectedAd.phone && <a href={'tel:' + selectedAd.phone}>اتصال</a>}
                {selectedAd.whatsapp && <a href={'https://wa.me/' + whatsappNumber(selectedAd.whatsapp)} target="_blank" rel="noreferrer">واتساب</a>}
                {selectedAd.target_url && <a href={selectedAd.target_url} target="_blank" rel="noreferrer">زيارة الرابط ↗</a>}
              </div>
            </div>
          </section>
        </div>
      )}

      <section className="content-section distributor-section" id="distributors">
        <div className="section-heading">
          <div><span className="section-kicker">قريب منك دائمًا</span><h2>اعثر على موزع معتمد</h2><p>ابحث باسم المحل أو المنطقة أو اسم الموزع للوصول إلى أقرب نقطة بيع.</p></div>
          <span className="heading-decoration">⌖</span>
        </div>
        <label className="search-wrap">
          <span className="search-icon">⌕</span>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="اكتب اسم المحل أو المنطقة..." aria-label="البحث عن موزع" />
          <span className="search-hint">بحث</span>
        </label>
        {loading ? <div className="empty-state">جاري تحميل الدليل...</div> :
          error ? <div className="empty-state error">{error}</div> :
          filtered.length ? <div className="dealer-grid">
            {filtered.map((dealer) => (
              <article className="dealer-card" key={dealer.id}>
                <div className="dealer-visual">
                  {dealer.image_url ? <img className="dealer-image" src={dealer.image_url} alt={dealer.shop_name} /> : <div className="dealer-placeholder"><span>تواصل</span><small>نقطة بيع معتمدة</small></div>}
                  <span className="approved-label"><i /> معتمد</span>
                </div>
                <div className="dealer-info">
                  <h3>{dealer.shop_name}</h3>
                  {dealer.distributor_name && <p className="dealer-person">الموزع: {dealer.distributor_name}</p>}
                  <p className="dealer-area"><span>⌖</span>{dealer.area}</p>
                  <div className="dealer-actions">
                    <a href={'tel:' + dealer.phone} className="call-action"><span>☎</span> اتصال</a>
                    <a href={'https://wa.me/' + whatsappNumber(dealer.phone)} target="_blank" rel="noreferrer" className="whatsapp-action"><span>◉</span> واتساب</a>
                  </div>
                </div>
              </article>
            ))}
          </div> : <div className="empty-state">{search ? 'لا توجد نتائج مطابقة لبحثك.' : 'سيتم عرض أماكن البيع بعد اعتمادها من الإدارة.'}</div>}
      </section>

      <section className="channel-banner">
        <div className="channel-icon">◉</div>
        <div><span>ابقَ على تواصل</span><h2>تابع أخبار شبكة تواصل أولًا بأول</h2><p>انضم إلى قناتنا الرسمية لتصلك آخر الأخبار والإعلانات.</p></div>
        <a href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">قناة واتساب الرسمية <span>↗</span></a>
      </section>

      <footer className="footer">
        <div className="footer-main">
          <a className="footer-brand" href="#home"><span>ت</span><b>شبكة تواصل</b></a>
          <p>خدمتكم أقرب، وتجربتكم أفضل.</p>
          <a className="footer-channel" href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">قناة تواصل الرسمية على واتساب ↗</a>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} شبكة تواصل. جميع الحقوق محفوظة.</span><a href="#home">العودة للأعلى ↑</a></div>
      </footer>

      <style jsx>{`
        *{box-sizing:border-box}

        .ads-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
        .local-ad-card{overflow:hidden;border:1px solid #ead9ae;border-radius:16px;background:#fff;box-shadow:0 9px 26px #172b4d0a}
        .local-ad-card>img{display:block;width:100%;height:155px;object-fit:cover;background:#eef2f7}
        .local-ad-content{padding:15px}
        .ad-label{display:inline-block;padding:5px 8px;border-radius:6px;background:#fff3d2;color:#946b17;font-size:9px;font-weight:900}
        .local-ad-content h3{font-size:16px;color:#152f50;margin:9px 0 5px}
        .local-ad-content>strong{font-size:11px;color:#b0872c}
        .local-ad-content p{font-size:11px;color:#74839a;line-height:1.8}
        .local-ad-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}
        .local-ad-actions a{flex:1;text-align:center;padding:9px 7px;border-radius:8px;background:#edf3fa;color:#174477;text-decoration:none;font-size:10px;font-weight:900}
        .local-ad-actions a:nth-child(2){background:#e9f6ee;color:#16734a}
        @media(max-width:760px){.ads-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.local-ad-card>img{height:120px}.local-ad-content{padding:11px}.local-ad-content h3{font-size:13px}}
        @media(max-width:390px){.ads-grid{grid-template-columns:1fr}.local-ad-card>img{height:175px}}

        .directory{min-height:100vh;background:#f6f7fa;color:#172b49;font-family:Arial,system-ui,sans-serif;overflow:hidden}
        .topbar{height:76px;max-width:1200px;margin:auto;padding:0 26px;display:flex;align-items:center;justify-content:space-between;gap:24px;background:#fff}
        .brand,.footer-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#102747}
        .brand-symbol,.footer-brand span{width:42px;height:42px;border-radius:13px;background:linear-gradient(145deg,#f2d47d,#d6a93f);display:grid;place-items:center;color:#102747;font-size:25px;font-weight:900;box-shadow:0 5px 14px #d6a93f33}
        .brand-copy strong,.brand-copy small{display:block}.brand-copy strong{font-size:15px;font-weight:900}.brand-copy small{font-size:10px;color:#8994a5;margin-top:4px}
        .main-nav{display:flex;align-items:center;gap:30px}.main-nav a{font-size:12px;color:#53627a;text-decoration:none;font-weight:800;transition:color .2s}.main-nav a:hover{color:#b58a2e}
        
        .hero{background:radial-gradient(ellipse at 75% 50%,#1b4678 0%,transparent 38%),linear-gradient(115deg,#071a36,#0d2b50 65%,#12375e);color:#fff;position:relative;overflow:hidden}
        .hero-inner{max-width:1150px;min-height:440px;margin:auto;padding:60px 30px 45px;display:grid;grid-template-columns:1.15fr .85fr;align-items:center;position:relative;z-index:1}
        .hero-copy{position:relative;z-index:2}.hero-kicker{display:inline-flex;align-items:center;gap:9px;color:#e9c76e;font-size:11px;font-weight:900;letter-spacing:.3px}.hero-kicker i,.approved-label i{width:7px;height:7px;border-radius:50%;background:#e9c76e;box-shadow:0 0 0 4px #e9c76e20}
        .hero h1{font-size:clamp(37px,5vw,60px);line-height:1.25;letter-spacing:-1.5px;margin:20px 0 15px;font-weight:900}.hero h1 em{font-style:normal;color:#eac66b}
        .hero-copy>p{max-width:520px;color:#c8d5e6;font-size:14px;line-height:2;margin:0}
        .hero-actions{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:27px}.hero-actions a{padding:13px 19px;border-radius:10px;text-decoration:none;font-size:12px;font-weight:900}.gold-button{background:linear-gradient(120deg,#f3d783,#d9ad4d);color:#142b4a;box-shadow:0 8px 22px #d9ad4d2c}.gold-button span{margin-right:12px}.ghost-button{border:1px solid #6b84a2;color:#fff;background:#ffffff08}
        .hero-note{display:flex;align-items:center;gap:9px;margin-top:27px;color:#aebfd3;font-size:10px}.note-check{width:18px;height:18px;border-radius:50%;display:grid;place-items:center;background:#1d5a57;color:#8ce0bc;font-size:11px}
        .hero-art{height:310px;position:relative;display:grid;place-items:center}.art-ring{position:absolute;border:1px solid #e8c66c2c;border-radius:50%;transform:rotate(-22deg)}.ring-a{width:310px;height:230px}.ring-b{width:390px;height:290px}
        .art-card{width:250px;height:165px;border-radius:19px;padding:18px 20px;background:linear-gradient(140deg,#f2d783,#d6a744 75%,#b9842d);color:#132b4a;box-shadow:0 24px 55px #0005;transform:rotate(-8deg);position:relative;z-index:1;overflow:hidden}.art-card:after{content:'';position:absolute;width:150px;height:150px;border:1px solid #ffffff70;border-radius:50%;left:-45px;bottom:-80px}.art-card-top,.art-bottom{display:flex;justify-content:space-between;align-items:center}.art-card-top{font-size:8px;font-weight:900;letter-spacing:2px}.art-dot{width:8px;height:8px;border-radius:50%;background:#17385e;box-shadow:0 0 0 5px #17385e18}.art-logo{font-size:39px;font-weight:900;text-align:center;margin:14px 0 8px;letter-spacing:-2px}.art-line{height:1px;background:#18395d35}.art-bottom{font-size:9px;font-weight:800;margin-top:10px}.art-bottom b{letter-spacing:3px}.floating-star{position:absolute;color:#f0d27b;font-size:29px}.star-a{top:36px;right:45px}.star-b{bottom:35px;left:45px;font-size:38px}
        .hero-glow{position:absolute;border-radius:50%;filter:blur(2px);pointer-events:none}.glow-one{width:360px;height:360px;background:#2d60901c;top:-190px;right:18%}.glow-two{width:300px;height:300px;border:1px solid #e8c66c15;bottom:-220px;left:5%}
        .hero-bottom{max-width:1150px;margin:auto;padding:0 30px 20px;display:flex;align-items:center;gap:13px;color:#8298b3;font-size:9px;position:relative;z-index:1}.bottom-line{height:1px;background:#ffffff20;flex:1}
        .network-strip{max-width:1090px;margin:24px auto 0;padding:17px 21px;background:#fff;border:1px solid #e7ebf1;border-radius:14px;display:flex;align-items:center;gap:13px;box-shadow:0 8px 25px #14213d08}.network-symbol{width:42px;height:42px;border-radius:12px;background:#edf2f8;color:#193c65;display:grid;place-items:center;font-size:27px}.network-copy{flex:1}.network-copy strong,.network-copy small{display:block}.network-copy strong{font-size:12px}.network-copy small{font-size:10px;color:#8a96a7;margin-top:5px}.network-strip>a{background:#102e54;color:#fff;padding:12px 17px;border-radius:9px;text-decoration:none;font-size:11px;font-weight:900}.network-strip>a span{color:#edc96c;margin-right:9px}
        .content-section{max-width:1090px;margin:64px auto;padding:0 20px}.section-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:24px}.section-kicker{color:#b18a36;font-size:10px;font-weight:900;letter-spacing:.4px}.section-heading h2{font-size:27px;margin:8px 0;color:#122b4c;font-weight:900}.section-heading p{font-size:11px;color:#8490a1;margin:0;line-height:1.8}.heading-decoration{font-size:40px;color:#d5b25e}
        .winner-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px;align-items:stretch}.winner-card{background:#fff;border:1px solid #e8ebf0;border-radius:17px;padding:21px 22px 23px;text-align:center;position:relative;overflow:hidden;box-shadow:0 9px 27px #14213d08}.winner-card:before{content:'';height:4px;position:absolute;inset:0 0 auto;background:#bdc6d1}.winner-1{border:2px solid #e6bd50;background:linear-gradient(155deg,#fffdf5,#fff7df);box-shadow:0 15px 38px #c99b3028;transform:translateY(-9px)}.winner-1:before{height:6px;background:linear-gradient(90deg,#c58d22,#ffe28a,#c58d22)}.winner-3:before{background:#c78a55}.winner-topline{display:flex;justify-content:space-between;align-items:center}.winner-rank{font-size:10px;color:#9a7c3b;font-weight:900}.winner-medal{font-size:27px}.winner-avatar{width:55px;height:55px;border-radius:50%;margin:13px auto 10px;background:linear-gradient(145deg,#f4e8c7,#e5d4a8);display:grid;place-items:center;color:#6b5121;font-size:22px;font-weight:900;border:4px solid #fff;box-shadow:0 0 0 1px #eadcb9}.winner-2{background:linear-gradient(155deg,#fff,#f0f3f7);border-color:#c7d0dc}.winner-2 .winner-avatar{background:linear-gradient(145deg,#f5f7fa,#cbd4df);color:#586577;box-shadow:0 0 0 1px #c2ccd8}.winner-3{background:linear-gradient(155deg,#fff,#fbf0e8);border-color:#d9b092}.winner-3 .winner-avatar{background:linear-gradient(145deg,#f8e8dc,#d7b49a);color:#815b3f;box-shadow:0 0 0 1px #d8b095}.winner-card h3{font-size:17px;color:#162f50;margin:7px 0}.winner-card p{font-size:10px;color:#8994a4;margin:0 0 5px}.winner-distributor{font-size:11px;color:#b18a36}.winner-shine{position:absolute;width:110px;height:110px;border:1px solid #d7b85c18;border-radius:50%;bottom:-75px;left:-40px}
        .empty-winners,.empty-state{background:#fff;border:1px dashed #d9e0e9;padding:30px 18px;border-radius:14px;text-align:center;color:#7d899a;font-size:12px}.empty-winners>span{display:block;font-size:27px;color:#c6a14d}.empty-winners strong{display:block;color:#243c5c;margin-top:8px}.empty-winners p{margin:7px 0 0;font-size:11px}.distributor-section{margin-top:72px}.search-wrap{height:53px;max-width:560px;background:#fff;border:1px solid #e0e6ee;border-radius:12px;display:flex;align-items:center;padding:0 14px;margin:25px 0;box-shadow:0 5px 17px #172b4d06}.search-icon{font-size:25px;color:#9ba8b8}.search-wrap input{border:0;outline:0;background:transparent;width:100%;padding:10px 12px;font-size:12px;color:#1b2d48;font-family:inherit}.search-wrap input::placeholder{color:#a0aab8}.search-hint{font-size:10px;color:#b18a36;font-weight:900}
        .dealer-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px}.dealer-card{background:#fff;border:1px solid #e7ebf1;border-radius:15px;overflow:hidden;box-shadow:0 8px 24px #172b4d08;transition:transform .2s,box-shadow .2s}.dealer-card:hover{transform:translateY(-3px);box-shadow:0 13px 30px #172b4d12}.dealer-visual{height:165px;position:relative;background:#102b50}.dealer-image,.dealer-placeholder{width:100%;height:100%;object-fit:cover}.dealer-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 20%,#28517b,#0d284c 70%);color:#eac76e}.dealer-placeholder span{font-size:30px;font-weight:900}.dealer-placeholder small{font-size:9px;color:#c2d0e0;margin-top:5px}.approved-label{position:absolute;top:12px;right:12px;padding:7px 9px;border-radius:7px;background:#fff;color:#187452;font-size:9px;font-weight:900;display:flex;align-items:center;gap:7px;box-shadow:0 3px 12px #0002}.approved-label i{width:6px;height:6px;background:#1c9b6a;box-shadow:0 0 0 3px #1c9b6a20}
        .dealer-info{padding:16px}.dealer-info h3{font-size:16px;margin:0 0 8px;color:#142d4e}.dealer-person,.dealer-area{font-size:10px;color:#7e8a9c;margin:7px 0}.dealer-area span{color:#b18a36;font-size:15px;margin-left:6px}.dealer-actions{display:flex;gap:8px;margin-top:15px}.dealer-actions a{flex:1;text-align:center;text-decoration:none;padding:10px 7px;border-radius:8px;font-size:10px;font-weight:900}.dealer-actions a span{margin-left:5px}.call-action{background:#edf2f8;color:#24496f}.whatsapp-action{background:#e9f6ee;color:#16734a}
        .channel-banner{max-width:1050px;margin:70px auto 65px;padding:25px 28px;border-radius:17px;background:linear-gradient(110deg,#0a2344,#17436c);color:#fff;display:flex;align-items:center;gap:18px;box-shadow:0 14px 35px #0b2a4d20}.channel-icon{width:48px;height:48px;border-radius:14px;background:#ffffff12;border:1px solid #ffffff20;display:grid;place-items:center;color:#eac76e;font-size:25px}.channel-banner>div:nth-child(2){flex:1}.channel-banner>div>span{font-size:9px;color:#eac76e;font-weight:900}.channel-banner h2{font-size:17px;margin:5px 0}.channel-banner p{font-size:10px;color:#c2d0e0;margin:0}.channel-banner>a{background:#eac76e;color:#152d4c;text-decoration:none;padding:12px 16px;border-radius:9px;font-size:10px;font-weight:900;white-space:nowrap}.channel-banner>a span{margin-right:9px}
        .footer{background:#071a34;color:#fff;padding:34px max(22px,calc((100% - 1090px)/2)) 18px}.footer-main{text-align:center;padding-bottom:25px}.footer-brand{justify-content:center;color:#fff}.footer-brand span{width:34px;height:34px;font-size:20px;border-radius:10px}.footer-brand b{font-size:16px}.footer-main p{font-size:11px;color:#aebdd0;margin:12px 0}.footer-channel{font-size:10px;color:#eac76e;text-decoration:none;font-weight:800}.footer-bottom{border-top:1px solid #ffffff18;padding-top:16px;display:flex;justify-content:space-between;gap:12px;color:#7f94ad;font-size:9px}.footer-bottom a{color:#c6d2e1;text-decoration:none}
        @media(max-width:760px){.topbar{height:auto;min-height:68px;padding:12px 15px;gap:10px;flex-wrap:wrap}.brand-symbol{width:37px;height:37px}.brand-copy strong{font-size:13px}.main-nav{order:3;width:100%;justify-content:center;gap:28px;padding:8px 0 2px;border-top:1px solid #edf0f4}.main-nav a{font-size:10px}.hero-inner{min-height:0;padding:43px 20px 24px;grid-template-columns:1fr}.hero h1{font-size:clamp(36px,9vw,48px);margin:16px 0 12px}.hero-copy>p{font-size:12px}.hero-art{height:215px;margin-top:10px}.art-card{transform:rotate(-6deg) scale(.88)}.ring-a{width:260px;height:190px}.ring-b{width:320px;height:235px}.star-a{right:15%}.star-b{left:15%}.hero-bottom{padding:0 20px 17px;font-size:8px}.network-strip{margin:15px 13px 0;padding:13px;gap:10px}.network-symbol{width:37px;height:37px}.network-copy strong{font-size:11px}.network-copy small{font-size:9px}.network-strip>a{padding:11px 12px;font-size:10px;white-space:nowrap}.content-section{margin:48px auto;padding:0 14px}.section-heading h2{font-size:22px}.section-heading p{max-width:300px;font-size:10px}.heading-decoration{font-size:32px}.winner-grid{grid-template-columns:1fr;gap:11px}.winner-card{padding:15px 17px;display:grid;grid-template-columns:48px 1fr auto;align-items:center;text-align:right;column-gap:12px}.winner-1{transform:none}.winner-topline{display:contents}.winner-rank{grid-column:2;grid-row:1;font-size:9px}.winner-medal{grid-column:1;grid-row:1;font-size:25px}.winner-avatar{grid-column:1;grid-row:2;width:43px;height:43px;margin:2px auto 0}.winner-card h3{grid-column:2;grid-row:2;font-size:14px;margin:0}.winner-card p{grid-column:2;grid-row:3;margin:3px 0 0}.winner-distributor{grid-column:3;grid-row:2/4;font-size:10px}.winner-shine{display:none}.distributor-section{margin-top:55px}.search-wrap{height:48px;margin:19px 0}.dealer-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.dealer-visual{height:125px}.dealer-info{padding:11px}.dealer-info h3{font-size:13px}.dealer-person,.dealer-area{font-size:9px}.dealer-actions{gap:5px;margin-top:11px}.dealer-actions a{font-size:9px;padding:9px 3px}.channel-banner{margin:48px 13px;padding:18px;gap:12px;flex-wrap:wrap}.channel-icon{width:40px;height:40px}.channel-banner>div:nth-child(2){min-width:calc(100% - 60px)}.channel-banner h2{font-size:14px}.channel-banner p{font-size:9px}.channel-banner>a{width:100%;text-align:center;padding:11px}.footer{padding:28px 16px 15px}.footer-bottom{font-size:8px}}
        @media(max-width:390px){.dealer-grid{grid-template-columns:1fr}.dealer-visual{height:175px}.network-strip{flex-wrap:wrap}.network-copy{min-width:calc(100% - 55px)}.network-strip>a{width:100%;text-align:center}.winner-card{grid-template-columns:42px 1fr auto;column-gap:8px}.winner-distributor{font-size:9px}}

        .directory{background:#f4f8f6;color:#173b38}
        .brand,.footer-brand{color:#103b3a}
        .brand-symbol,.footer-brand span{background:linear-gradient(145deg,#bce8d9,#159b83);color:#103b3a;box-shadow:0 5px 14px #159b8325}
        .main-nav a:hover{color:#159b83}
        .hero{background:radial-gradient(ellipse at 75% 50%,#1b7066 0%,transparent 39%),linear-gradient(115deg,#0b302f,#103b3a 65%,#14534d)}
        .hero-kicker{color:#bce8d9}.hero h1 em{color:#a8e2ce}
        .gold-button{background:linear-gradient(120deg,#bce8d9,#159b83);color:#103b3a;box-shadow:0 8px 22px #159b832c}
        .ghost-button{border-color:#6eaaa0}.note-check{background:#1c6d5c;color:#c6f1df}
        .art-ring{border-color:#bce8d933}.art-card{background:linear-gradient(140deg,#c7ecdc,#69c3a8 75%,#27977f);color:#103b3a}
        .art-dot{background:#103b3a;box-shadow:0 0 0 5px #103b3a18}.floating-star{color:#bce8d9}
        .network-strip{border-color:#dcebe5}.network-symbol{background:#e4f3ed;color:#126b5e}
        .network-strip>a{background:#103b3a;color:#fff}.network-strip>a span{color:#a8e2ce}
        .section-kicker,.search-hint{color:#159b83}.section-heading h2{color:#103b3a}.heading-decoration{color:#70bda6}
        .winner-card{border-color:#dcebe5;box-shadow:0 9px 27px #103b3a0a}
        .winner-1{border-color:#78c6a9;background:linear-gradient(155deg,#fff,#eaf7f1);box-shadow:0 15px 38px #159b8318}
        .winner-1:before{background:linear-gradient(90deg,#159b83,#bce8d9,#159b83)}
        .winner-2{background:linear-gradient(155deg,#fff,#f0f7f4);border-color:#c8ddd5}
        .winner-3{background:linear-gradient(155deg,#fff,#f1f8f5);border-color:#b9d8cb}
        .winner-avatar{background:linear-gradient(145deg,#d9f0e5,#b5dfcd);color:#17634f;box-shadow:0 0 0 1px #b5dfcd}
        .winner-2 .winner-avatar,.winner-3 .winner-avatar{background:linear-gradient(145deg,#edf7f2,#c9e7d8);color:#17634f;box-shadow:0 0 0 1px #c9e7d8}
        .winner-rank,.winner-distributor{color:#16866f}
        .empty-winners,.empty-state{border-color:#d5e8df;color:#66877b}.empty-winners strong{color:#103b3a}
        .search-wrap{border-color:#d8e9e1;box-shadow:0 5px 17px #103b3a08}.search-icon{color:#5d9c88}.search-wrap input{color:#173b38}
        .local-ad-card{border-color:#d8e9e1;box-shadow:0 9px 26px #103b3a0b;cursor:pointer;transition:transform .2s,box-shadow .2s}
        .local-ad-card:hover{transform:translateY(-3px);box-shadow:0 15px 32px #103b3a18}
        .ad-label{background:#e3f4ec;color:#14725e}.local-ad-content h3{color:#103b3a}.local-ad-content>strong{color:#16866f}
        .local-ad-actions a{background:#e4f2ed;color:#145d50}.local-ad-actions a:nth-child(2){background:#e1f4e9;color:#16734a}
        .dealer-card{border-color:#dcebe5;box-shadow:0 8px 24px #103b3a0b}.dealer-visual{background:#103b3a}
        .dealer-placeholder{background:radial-gradient(circle at 50% 20%,#28796c,#103b3a 70%);color:#bce8d9}
        .approved-label{color:#14725e}.approved-label i{background:#159b83;box-shadow:0 0 0 3px #159b8320}
        .dealer-info h3{color:#103b3a}.dealer-area span{color:#159b83}.call-action{background:#e5f1ed;color:#145d50}.whatsapp-action{background:#e2f4e9;color:#16734a}
        .channel-banner{background:linear-gradient(110deg,#0b302f,#14534d);box-shadow:0 14px 35px #103b3a20}
        .channel-banner>div>span{color:#bce8d9}.channel-banner>a{background:#bce8d9;color:#103b3a}
        .footer{background:#082b2a}.footer-channel{color:#a8e2ce}.footer-brand{color:#fff}
        .ad-modal-backdrop{position:fixed;inset:0;z-index:1000;background:rgba(4,24,22,.78);display:flex;align-items:center;justify-content:center;padding:22px;overflow-y:auto}
        .ad-modal{position:relative;width:min(920px,100%);max-height:calc(100vh - 44px);overflow:auto;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);background:#fff;border:1px solid #d8e9e1;border-radius:18px;box-shadow:0 25px 80px #0005;direction:rtl}
        .ad-modal-close{position:absolute;top:10px;left:10px;z-index:2;width:38px;height:38px;border:0;border-radius:50%;background:#fff;color:#103b3a;font-size:27px;line-height:1;box-shadow:0 2px 12px #0002;cursor:pointer}
        .ad-modal-image-wrap{min-height:360px;background:#f4f8f6;display:flex;align-items:center;justify-content:center;padding:14px}
        .ad-modal-image{display:block;width:100%;height:100%;max-height:calc(100vh - 100px);object-fit:contain;opacity:1;filter:none;background:#fff;border-radius:10px}
        .ad-modal-no-image{color:#66877b;font-size:13px;padding:40px;text-align:center}
        .ad-modal-details{padding:30px 24px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center}
        .ad-modal-details h2{font-size:23px;line-height:1.5;color:#103b3a;margin:14px 0 7px}
        .ad-modal-details>strong{font-size:14px;color:#16866f}.ad-modal-details>p{font-size:13px;line-height:2;color:#58736b;white-space:pre-wrap}
        .ad-modal-details .local-ad-actions{width:100%;margin-top:18px}
        @media(max-width:650px){.ad-modal-backdrop{padding:10px}.ad-modal{grid-template-columns:1fr;max-height:calc(100vh - 20px);border-radius:14px}.ad-modal-image-wrap{min-height:180px;padding:10px}.ad-modal-image{max-height:48vh}.ad-modal-details{padding:18px}.ad-modal-details h2{font-size:19px}.ad-modal-details>p{font-size:12px}}

      `}</style>
    </main>
  );
}
