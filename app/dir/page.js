'use client';

import PublicPromoSection from '../../components/PublicPromoSection';

import { useEffect, useState } from 'react';

const WHATSAPP_CHANNEL = 'https://whatsapp.com/channel/0029Vb0mRnQ6xCSIdsTNHg0m';
const NETWORK_STATUS = 'http://t.net/status.html';

function whatsappNumber(value) {
  let number = String(value || '').replace(/[^0-9]/g, '');
  if (number.startsWith('00')) number = number.slice(2);
  if (number.startsWith('0')) number = '967' + number.slice(1);
  else if (number.startsWith('7') && number.length === 9) number = '967' + number;
  return number;
}

function mapsSearch(area, shopName) {
  const query = [shopName, area].filter(Boolean).join(' ');
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

export default function PublicDirectoryPage() {
  const [data, setData] = useState({ distributors: [], winners: [], ads: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedAd, setSelectedAd] = useState(null);

  useEffect(() => {
    let alive = true;

    async function loadDirectory() {
      try {
        const res = await fetch('/api/directory/public', { cache: 'no-store' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'تعذّر تحميل الدليل');
        if (alive) {
          setData({
            distributors: json.distributors || [],
            winners: json.winners || [],
            ads: json.ads || [],
          });
          setError('');
        }
      } catch (err) {
        if (alive) setError(err.message);
      } finally {
        if (alive) setLoading(false);
      }
    }

    loadDirectory();
    const refreshId = setInterval(loadDirectory, 5 * 60 * 1000);
    return () => {
      alive = false;
      clearInterval(refreshId);
    };
  }, []);

  const medals = ['🥇', '🥈', '🥉'];
  const ranks = ['المركز الأول', 'المركز الثاني', 'المركز الثالث'];

  return (
    <main className="directory" dir="rtl">
      <div className="utility-bar">
        <div className="utility-inner">
          <span><i className="status-dot" /> بوابتك الرسمية لخدمات شبكة تواصل</span>
          <a href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">قناة واتساب الرسمية <b>↗</b></a>
        </div>
      </div>

      <header className="topbar">
        <a className="brand" href="#home" aria-label="شبكة تواصل - الرئيسية">
          <span className="brand-symbol" aria-hidden="true"><i /><i /><i /></span>
          <span className="brand-copy"><strong>شبكة تواصل</strong><small>TAWASUL NETWORK</small></span>
        </a>
        <nav className="main-nav" aria-label="التنقل الرئيسي">
          <a className="active" href="#home">الرئيسية</a>
          <a href="#distributors">الموزعون</a>
          <a href="#local-ads">الإعلانات</a>
          <a href="#winners">الفائزون</a>
        </nav>
      </header>

      <section className="content-section winners-section" id="winners">
        <div className="winners-heading">
          <div className="winners-heading-copy">
            <span className="winners-kicker">فرحة نشاركها معكم</span>
            <h2>الفائزون في السحوبات</h2>
            <p>نحتفي بالفائزين ونشارككم لحظات الفوز.</p>
          </div>
          <span className="winners-count">WINNERS — 03</span>
        </div>
        {data.winners.length ? (
          <div className="podium-stage">
            <div className="podium-halo podium-halo-one" aria-hidden="true" />
            <div className="podium-halo podium-halo-two" aria-hidden="true" />
            <div className="podium-sparkle sparkle-one" aria-hidden="true">✦</div>
            <div className="podium-sparkle sparkle-two" aria-hidden="true">✧</div>
            <div className="winner-grid">
              {data.winners.slice(0, 3).map((winner, index) => (
                <article className={'winner-card winner-' + (index + 1)} key={winner.id}>
                  <div className="winner-crown" aria-hidden="true">{index === 0 ? '♛' : '✦'}</div>
                  <div className="winner-rank">{medals[index]} <span>{ranks[index]}</span></div>
                  <div className="winner-avatar">
                    <span>{String(winner.customer_name || 'ف').trim().charAt(0)}</span>
                    <i aria-hidden="true" />
                  </div>
                  <div className="winner-details">
                    <h3>{winner.customer_name || 'فائز شبكة تواصل'}</h3>
                    <p>الفائز عبر موزع شبكة تواصل</p>
                    <strong>{winner.distributor_name || '—'}</strong>
                  </div>
                  <div className="winner-plinth">
                    <span>المركز</span><b>{index + 1}</b>
                  </div>
                </article>
              ))}
            </div>
            <div className="podium-floor" aria-hidden="true"><span /><span /><span /></div>
          </div>
        ) : <div className="empty-winners"><span>✧</span><strong>ترقبوا إعلان الفائزين</strong><p>لم يتم إعلان نتائج السحب لهذا الأسبوع بعد.</p></div>}
      </section>

      <section className="hero" id="home">
        <div className="hero-backdrop" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow"><i /> شبكة تواصل • أقرب إليك</span>
            <h1>إنترنت أسرع،<br /><em>وتواصل أفضل.</em></h1>
            <p>تعرّف على الموزعين المعتمدين، واكتشف العروض المحلية، وتابع أخبار وفائزي شبكة تواصل من مكان واحد.</p>
            <div className="hero-footnote"><span>✓</span> دليل نقاط البيع المعتمدة من شبكة تواصل</div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="signal-mark"><i /><i /><i /><b /></div>
            <div className="visual-caption"><strong>شبكة أقرب</strong><span>خدمات موثوقة أينما كنت</span></div>
            <div className="visual-glass"><span>TAWASUL</span><b>تواصل</b><i>CONNECTED WITH YOU</i></div>
          </div>
        </div>
        <div className="hero-bottomline"><span>شبكة تواصل</span><i /><span>خدمتكم أقرب، وتجربتكم أفضل</span></div>
      </section>

      <section className="quick-links" aria-label="روابط الخدمات">
        <a href="#distributors" className="quick-link"><span className="quick-icon">⌖</span><span><b>الموزعون المعتمدون</b><small>اعثر على نقطة البيع الأقرب</small></span><i>←</i></a>
        <a href="#local-ads" className="quick-link"><span className="quick-icon">▤</span><span><b>الإعلانات المحلية</b><small>عروض وخدمات شركائنا</small></span><i>←</i></a>
        <a href="#winners" className="quick-link"><span className="quick-icon">♛</span><span><b>الفائزون</b><small>تعرف على الفائزين بالسحب</small></span><i>←</i></a>
        <a href={NETWORK_STATUS} target="_blank" rel="noreferrer" className="quick-link"><span className="quick-icon">⌁</span><span><b>حالة الشبكة</b><small>فتح بوابة حالة الشبكة</small></span><i>↗</i></a>
      </section>

      <section className="content-section distributor-section" id="distributors">
        <div className="section-heading">
          <div><span className="section-kicker">نقاط البيع المعتمدة</span><h2>موزعو شبكة تواصل</h2><p>تعرّف على نقاط البيع المعتمدة وبيانات التواصل معها.</p></div>
          <span className="section-index">01 <i /> DIRECTORY</span>
        </div>
        <div className="directory-count"><b>{data.distributors.length}</b><span>موزع معتمد</span></div>
        {loading ? <div className="empty-state">جاري تحميل الدليل...</div> :
          error ? <div className="empty-state error">{error}</div> :
          data.distributors.length ? <div className="dealer-grid">
            {data.distributors.map((dealer) => (
              <article className="dealer-card" key={dealer.id}>
                <div className="dealer-visual">
                  {dealer.image_url ? <img className="dealer-image" src={dealer.image_url} alt={dealer.shop_name || 'صورة الموزع'} /> : <div className="dealer-placeholder"><span>تواصل</span><small>نقطة بيع معتمدة</small></div>}
                  <span className="approved-label"><i /> موزع معتمد</span>
                </div>
                <div className="dealer-info">
                  <h3>{dealer.shop_name}</h3>
                  {dealer.distributor_name && <p className="dealer-person">الموزع: {dealer.distributor_name}</p>}
                  <p className="dealer-area"><span>⌖</span>{dealer.area || 'المنطقة غير محددة'}</p>
                  <div className="dealer-actions">
                    {dealer.phone && <a href={'tel:' + dealer.phone} className="call-action">اتصال <span>↗</span></a>}
                    {dealer.phone && <a href={'https://wa.me/' + whatsappNumber(dealer.phone)} target="_blank" rel="noreferrer" className="whatsapp-action">واتساب <span>↗</span></a>}
                    {dealer.area && <a href={mapsSearch(dealer.area, dealer.shop_name)} target="_blank" rel="noreferrer" className="map-action">الخريطة <span>⌖</span></a>}
                  </div>
                </div>
              </article>
            ))}
          </div> : <div className="empty-state">سيتم عرض أماكن البيع بعد اعتمادها من الإدارة.</div>}
        <p className="map-note"><span>⌖</span> روابط الخريطة تبحث باسم المحل والمنطقة المسجلين؛ تحديد الدبوس بدقة يحتاج إلى إحداثيات الموقع.</p>
      </section>

      {data.ads.length > 0 && (
        <section className="content-section ads-section" id="local-ads">
          <div className="section-heading">
            <div><span className="section-kicker">مساحة شركائنا</span><h2>إعلانات وعروض محلية</h2><p>اكتشف الأنشطة التجارية والعروض المنشورة عبر شبكة تواصل.</p></div>
            <span className="section-index">02 <i /> LOCAL ADS</span>
          </div>
          <div className="ads-grid">
            {data.ads.map((ad) => (
              <article className="local-ad-card" key={ad.id} role="button" tabIndex={0} onClick={() => setSelectedAd(ad)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedAd(ad); } }}>
                <div className="ad-image-wrap">
                  {ad.image_url ? <img src={ad.image_url} alt={ad.business_name || ad.title} /> : <div className="ad-no-image">شبكة تواصل</div>}
                  <span className="ad-label">إعلان محلي</span>
                </div>
                <div className="local-ad-content">
                  <h3>{ad.title}</h3>
                  <strong>{ad.business_name}</strong>
                  {ad.description && <p>{ad.description}</p>}
                  <span className="ad-more">عرض تفاصيل الإعلان <i>←</i></span>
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

      <PublicPromoSection />



      <section className="channel-banner">
        <div className="channel-emblem">ت</div>
        <div><span>ابقَ على اطلاع</span><h2>أخبار شبكة تواصل تصلك أولًا بأول</h2><p>انضم إلى قناتنا الرسمية لمتابعة آخر الأخبار والإعلانات.</p></div>
        <a href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">انضم إلى قناة واتساب <span>↗</span></a>
      </section>

      <footer className="footer">
        <div className="footer-main">
          <a className="footer-brand" href="#home"><span className="footer-symbol">ت</span><b>شبكة تواصل</b></a>
          <p>إنترنت أسرع، وتواصل أفضل.</p>
          <a className="footer-channel" href={WHATSAPP_CHANNEL} target="_blank" rel="noreferrer">قناة تواصل الرسمية على واتساب ↗</a>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} شبكة تواصل. جميع الحقوق محفوظة.</span><a href="#home">العودة للأعلى ↑</a></div>
      </footer>

      <style jsx>{`
        *{box-sizing:border-box}
        .directory{--deep:#103b3a;--deep2:#174e49;--teal:#238b78;--mint:#dcefe8;--pale:#f4f8f6;--ink:#173b38;--muted:#71847e;min-height:100vh;background:var(--pale);color:var(--ink);font-family:Arial,system-ui,sans-serif;overflow:hidden}
        .utility-bar{background:#0b302f;color:#d9ebe5;font-size:10px}
        .utility-inner{max-width:1160px;margin:auto;padding:9px 24px;display:flex;justify-content:space-between;align-items:center;gap:15px}
        .utility-inner>span{display:flex;align-items:center;gap:8px}.status-dot{width:7px;height:7px;border-radius:50%;background:#7fd0ac;box-shadow:0 0 0 4px #7fd0ac20}
        .utility-inner a{color:#d9ebe5;text-decoration:none}.utility-inner a b{color:#9bd8c1;margin-right:7px}
        .topbar{max-width:1200px;margin:auto;min-height:82px;padding:12px 25px;display:flex;align-items:center;justify-content:space-between;gap:25px;background:#fff}
        .brand,.footer-brand{display:flex;align-items:center;gap:11px;text-decoration:none;color:var(--deep);flex-shrink:0}
        .brand-symbol{width:44px;height:44px;border:1px solid #d7eae2;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;background:#f3faf6}
        .brand-symbol i{display:block;height:4px;border:2px solid #238b78;border-bottom:0;border-radius:12px 12px 0 0}.brand-symbol i:nth-child(1){width:13px}.brand-symbol i:nth-child(2){width:22px}.brand-symbol i:nth-child(3){width:31px}
        .brand-copy strong,.brand-copy small{display:block}.brand-copy strong{font-size:17px;font-weight:900}.brand-copy small{font-size:8px;color:#80938b;letter-spacing:1.5px;margin-top:4px}
        .main-nav{display:flex;align-items:center;gap:27px}.main-nav a{font-size:12px;color:#63756e;text-decoration:none;font-weight:800;transition:color .2s}.main-nav a:hover,.main-nav a.active{color:var(--teal)}
        .hero{position:relative;overflow:hidden;background:linear-gradient(112deg,#eaf4ef 0%,#f7faf8 49%,#dceee7 100%);border-top:1px solid #edf4f0}
        .hero:after{content:'';position:absolute;width:560px;height:560px;border:1px solid #9fcdbb55;border-radius:50%;left:-190px;top:-260px;box-shadow:0 0 0 35px #b9ddce18,0 0 0 75px #b9ddce12}
        .hero-backdrop{position:absolute;inset:0;background:radial-gradient(ellipse at 85% 48%,#b9e0d133,transparent 38%),linear-gradient(90deg,transparent,#ffffff40 65%,transparent);pointer-events:none}
        .hero-inner{max-width:1160px;min-height:405px;margin:auto;padding:48px 28px 35px;display:grid;grid-template-columns:1.08fr .92fr;align-items:center;position:relative;z-index:1}
        .hero-copy{max-width:590px}.eyebrow{display:inline-flex;align-items:center;gap:9px;color:#238b78;font-size:11px;font-weight:900}.eyebrow i{width:7px;height:7px;border-radius:50%;background:#238b78;box-shadow:0 0 0 4px #238b781c}
        .hero h1{font-size:clamp(40px,5.2vw,64px);line-height:1.22;letter-spacing:-1.8px;margin:20px 0 14px;color:#103b3a;font-weight:900}.hero h1 em{font-style:normal;color:#238b78}
        .hero-copy>p{max-width:510px;color:#617a70;font-size:14px;line-height:2.1;margin:0}
        .hero-footnote{display:flex;align-items:center;gap:9px;margin-top:18px;color:#7b9187;font-size:10px}.hero-footnote span{width:17px;height:17px;display:grid;place-items:center;border-radius:50%;background:#dcefe6;color:#238b78;font-weight:900}
        .hero-visual{height:300px;position:relative;display:grid;place-items:center}.visual-orbit{position:absolute;border:1px solid #8bbda855;border-radius:50%;transform:rotate(-20deg)}.orbit-one{width:340px;height:230px}.orbit-two{width:440px;height:290px}
        .signal-mark{position:absolute;top:27px;right:17%;width:90px;height:90px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:7px;transform:rotate(180deg)}.signal-mark i{display:block;height:18px;border:7px solid #238b78;border-bottom:0;border-radius:50px 50px 0 0}.signal-mark i:nth-child(1){width:28px}.signal-mark i:nth-child(2){width:53px}.signal-mark i:nth-child(3){width:80px}.signal-mark b{width:13px;height:13px;border-radius:50%;background:#238b78}
        .visual-caption{position:absolute;bottom:20px;right:10%;display:flex;flex-direction:column;gap:5px;color:#174e49}.visual-caption strong{font-size:17px}.visual-caption span{font-size:10px;color:#76948a}
        .visual-glass{width:230px;height:145px;border-radius:17px;background:linear-gradient(140deg,#ffffffd9,#e1f2e9d9);border:1px solid #fff;box-shadow:0 22px 50px #174e4920, inset 0 0 25px #fff;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-8deg);position:relative;z-index:1;color:var(--deep)}
        .visual-glass span{font-size:9px;letter-spacing:4px;color:#71988a;font-weight:900}.visual-glass b{font-size:43px;margin:4px 0;font-weight:900;letter-spacing:-2px}.visual-glass i{font-size:7px;letter-spacing:2px;color:#83a398;font-style:normal}
        .hero-bottomline{max-width:1160px;margin:auto;padding:0 28px 17px;display:flex;align-items:center;gap:13px;color:#819a8e;font-size:9px;position:relative;z-index:1}.hero-bottomline i{height:1px;background:#bcd9cc;flex:1}
        .quick-links{max-width:1120px;margin:22px auto 0;padding:0 20px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
        .quick-link{min-height:82px;padding:15px 14px;background:#fff;border:1px solid #e1eee7;border-radius:12px;display:flex;align-items:center;gap:12px;text-decoration:none;box-shadow:0 6px 20px #103b3a07;transition:transform .2s,border-color .2s}.quick-link:hover{transform:translateY(-3px);border-color:#a9d4c2}
        .quick-icon{width:39px;height:39px;display:grid;place-items:center;border-radius:10px;background:#edf7f2;color:#238b78;font-size:23px;flex-shrink:0}.quick-link>span:nth-child(2){flex:1;min-width:0}.quick-link b,.quick-link small{display:block}.quick-link b{font-size:11px;color:var(--deep)}.quick-link small{font-size:9px;color:#8b9c94;margin-top:6px}.quick-link>i{font-size:15px;color:#8bb9a5;font-style:normal}
        .content-section{max-width:1120px;margin:65px auto;padding:0 20px}.section-heading{display:flex;justify-content:space-between;align-items:end;gap:20px;margin-bottom:24px}.section-kicker{color:#238b78;font-size:10px;font-weight:900;letter-spacing:.5px}.section-heading h2{font-size:27px;margin:8px 0;color:var(--deep);font-weight:900}.section-heading p{font-size:11px;color:#81948b;margin:0;line-height:1.9}.section-index{display:flex;align-items:center;gap:8px;color:#9bb1a6;font-size:9px;letter-spacing:1.5px;white-space:nowrap}.section-index i{width:26px;height:1px;background:#a8cdbb}
        .directory-count{display:flex;align-items:baseline;gap:7px;color:#8a9c93;font-size:10px;margin:22px 0}.directory-count b{font-size:22px;color:#238b78}
        .dealer-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:17px}.dealer-card{background:#fff;border:1px solid #e1eee7;border-radius:13px;overflow:hidden;box-shadow:0 8px 24px #103b3a08;transition:transform .2s,box-shadow .2s}.dealer-card:hover{transform:translateY(-3px);box-shadow:0 13px 30px #103b3a12}.dealer-visual{height:174px;position:relative;background:#e7f2ec}.dealer-image,.dealer-placeholder{width:100%;height:100%;object-fit:cover}.dealer-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;background:linear-gradient(145deg,#e4f2eb,#c7e4d6);color:#176b59}.dealer-placeholder span{font-size:30px;font-weight:900}.dealer-placeholder small{font-size:9px;color:#648b7b;margin-top:5px}.approved-label{position:absolute;top:11px;right:11px;padding:7px 9px;border-radius:6px;background:#ffffffed;color:#18745f;font-size:9px;font-weight:900;display:flex;align-items:center;gap:7px;box-shadow:0 3px 12px #00000010}.approved-label i{width:6px;height:6px;border-radius:50%;background:#269878}
        .dealer-info{padding:15px}.dealer-info h3{font-size:15px;margin:0 0 8px;color:var(--deep)}.dealer-person,.dealer-area{font-size:10px;color:#82948b;margin:7px 0}.dealer-area span{color:#238b78;font-size:15px;margin-left:6px}.dealer-actions{display:flex;gap:7px;margin-top:14px}.dealer-actions a{flex:1;text-align:center;text-decoration:none;padding:9px 5px;border-radius:7px;font-size:9px;font-weight:900}.dealer-actions a span{margin-right:5px}.call-action{background:#edf4f0;color:#285d4f}.whatsapp-action{background:#e6f4ec;color:#18734d}.map-action{background:#f0f5f2;color:#52776a}
        .map-note{display:flex;align-items:center;gap:8px;margin:17px 0 0;color:#84988e;font-size:10px;line-height:1.8}.map-note span{font-size:17px;color:#238b78}
        .empty-state{background:#fff;border:1px dashed #d5e8df;padding:30px 18px;border-radius:12px;text-align:center;color:#71877c;font-size:12px}.empty-state.error{color:#a34b4b}
        .ads-section{margin-top:72px}.ads-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.local-ad-card{overflow:hidden;border:1px solid #e1eee7;border-radius:13px;background:#fff;box-shadow:0 8px 24px #103b3a08;cursor:pointer;transition:transform .2s,box-shadow .2s}.local-ad-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px #103b3a12}.ad-image-wrap{height:175px;position:relative;background:#e8f2ed}.ad-image-wrap>img{display:block;width:100%;height:100%;object-fit:cover}.ad-no-image{height:100%;display:grid;place-items:center;color:#238b78;font-size:22px;font-weight:900}.ad-label{position:absolute;top:11px;right:11px;display:inline-block;padding:6px 9px;border-radius:6px;background:#ffffffed;color:#18745f;font-size:9px;font-weight:900}.local-ad-content{padding:15px}.local-ad-content h3{font-size:15px;color:var(--deep);margin:0 0 7px}.local-ad-content>strong{font-size:10px;color:#238b78}.local-ad-content p{font-size:10px;color:#82948b;line-height:1.8;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.ad-more{display:block;margin-top:13px;padding-top:11px;border-top:1px solid #edf3ef;color:#238b78;font-size:10px;font-weight:900}.ad-more i{font-style:normal;margin-right:8px}
        .ad-modal-backdrop{position:fixed;inset:0;z-index:1000;background:rgba(5,29,27,.78);display:flex;align-items:center;justify-content:center;padding:22px;overflow-y:auto}.ad-modal{position:relative;width:min(920px,100%);max-height:calc(100vh - 44px);overflow:auto;display:grid;grid-template-columns:minmax(0,1.25fr) minmax(260px,.75fr);background:#fff;border:1px solid #d8e9e1;border-radius:16px;box-shadow:0 25px 80px #0005;direction:rtl}.ad-modal-close{position:absolute;top:10px;left:10px;z-index:2;width:38px;height:38px;border:0;border-radius:50%;background:#fff;color:var(--deep);font-size:27px;line-height:1;box-shadow:0 2px 12px #0002;cursor:pointer}.ad-modal-image-wrap{min-height:360px;background:#f4f8f6;display:flex;align-items:center;justify-content:center;padding:14px}.ad-modal-image{display:block;width:100%;height:100%;max-height:calc(100vh - 100px);object-fit:contain;opacity:1;filter:none;background:#fff;border-radius:8px}.ad-modal-no-image{color:#66877b;font-size:13px;padding:40px;text-align:center}.ad-modal-details{padding:30px 24px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center}.ad-modal-details .ad-label{position:static;background:#e3f4ec}.ad-modal-details h2{font-size:23px;line-height:1.5;color:var(--deep);margin:14px 0 7px}.ad-modal-details>strong{font-size:14px;color:#238b78}.ad-modal-details>p{font-size:13px;line-height:2;color:#58736b;white-space:pre-wrap}.local-ad-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:15px;width:100%}.local-ad-actions a{flex:1;text-align:center;padding:10px 7px;border-radius:7px;background:#edf4f0;color:#285d4f;text-decoration:none;font-size:10px;font-weight:900}.local-ad-actions a:nth-child(2){background:#e6f4ec;color:#18734d}
        .winners-section{position:relative;isolation:isolate;max-width:1160px;margin:22px auto 30px;padding:42px 28px 46px;overflow:hidden;border:1px solid rgba(218,181,91,.45);border-radius:28px;background:radial-gradient(ellipse at 50% 52%,rgba(35,133,91,.45),transparent 52%),linear-gradient(135deg,#073b30 0%,#0b2c24 52%,#061b17 100%);box-shadow:0 25px 65px rgba(3,22,17,.28),inset 0 1px 0 rgba(255,255,255,.12)}
        .winners-section:before{content:'';position:absolute;inset:0;z-index:-1;opacity:.22;background-image:linear-gradient(30deg,transparent 48%,rgba(218,181,91,.22) 49%,rgba(218,181,91,.22) 50%,transparent 51%),linear-gradient(150deg,transparent 48%,rgba(218,181,91,.16) 49%,rgba(218,181,91,.16) 50%,transparent 51%);background-size:54px 54px;mask-image:linear-gradient(to bottom,#000,transparent 92%);pointer-events:none}
        .winners-section:after{content:'';position:absolute;z-index:-1;top:16%;left:50%;width:460px;height:460px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(246,211,125,.16),transparent 68%);filter:blur(18px);pointer-events:none}
        .winners-heading{position:relative;z-index:2;display:flex;align-items:flex-start;justify-content:space-between;gap:18px;max-width:1080px;margin:0 auto 26px}
        .winners-heading-copy{text-align:right}.winners-kicker{display:block;margin-bottom:8px;color:#f0d181;font-size:12px;font-weight:900;letter-spacing:.5px}
        .winners-heading h2{margin:0;color:#fff9e9;font-size:clamp(25px,3.2vw,34px);font-weight:900;line-height:1.4;text-shadow:0 4px 20px rgba(0,0,0,.28)}
        .winners-heading p{margin:8px 0 0;color:rgba(235,231,211,.78);font-size:12px;line-height:1.8}
        .winners-count{flex-shrink:0;padding:9px 15px;border:1px solid rgba(239,207,119,.58);border-radius:999px;background:rgba(5,28,22,.72);color:#f4d989;font-size:10px;font-weight:900;letter-spacing:1.2px;direction:ltr;box-shadow:inset 0 1px 0 rgba(255,255,255,.12)}
        .podium-stage{position:relative;isolation:isolate;max-width:920px;margin:0 auto;padding:24px 0 0}
        .podium-halo{position:absolute;z-index:-1;left:50%;top:5%;transform:translateX(-50%);border:1px solid rgba(239,207,119,.18);border-radius:50%;pointer-events:none}
        .podium-halo-one{width:510px;height:300px}.podium-halo-two{top:13%;width:390px;height:230px;border-color:rgba(255,255,255,.1)}
        .podium-sparkle{position:absolute;color:#f4d989;text-shadow:0 0 18px rgba(244,217,137,.8);pointer-events:none}
        .sparkle-one{top:10px;left:17%;font-size:25px}.sparkle-two{top:76px;right:15%;font-size:20px}
        .winner-grid{position:relative;z-index:1;direction:ltr;display:grid;grid-template-columns:1fr 1.13fr 1fr;gap:18px;align-items:end;max-width:900px;margin:0 auto}
        .winner-card{position:relative;isolation:isolate;display:flex;flex-direction:column;align-items:center;min-width:0;overflow:visible;padding:24px 15px 0;text-align:center;direction:rtl;border:1px solid rgba(218,226,222,.72);border-radius:22px 22px 9px 9px;background:linear-gradient(155deg,rgba(227,235,231,.20),rgba(11,31,26,.91) 72%);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 18px 38px rgba(0,0,0,.34),inset 0 1px 0 rgba(255,255,255,.2);color:#fff;transition:transform .25s ease,box-shadow .25s ease}
        .winner-card:hover{transform:translateY(-7px);box-shadow:0 25px 48px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.25)}
        .winner-card:before{content:'';position:absolute;z-index:-1;inset:0 0 auto;height:3px;border-radius:22px 22px 0 0;background:linear-gradient(90deg,transparent,#dbe4e0,transparent)}
        .winner-crown{display:grid;place-items:center;width:43px;height:43px;margin:-45px auto 12px;border:1px solid #d9e0df;border-radius:50%;background:radial-gradient(circle at 35% 25%,#71817b,#172a24 75%);color:#f4f0df;font-size:23px;box-shadow:0 0 0 6px rgba(220,230,224,.1),0 9px 22px rgba(0,0,0,.4)}
        .winner-rank{display:flex;align-items:center;justify-content:center;gap:6px;min-height:28px;padding:5px 12px;border-radius:999px;background:linear-gradient(100deg,#8e9b96,#eef2ec,#9ba9a2);color:#14231d;font-size:10px;font-weight:900;box-shadow:0 5px 14px rgba(0,0,0,.22)}
        .winner-rank span{white-space:nowrap}
        .winner-avatar{position:relative;display:grid;place-items:center;width:70px;height:70px;margin:16px auto 12px;border:2px solid #d4dfd9;border-radius:50%;background:radial-gradient(circle at 35% 25%,#47735d,#10291e 75%);color:#fff6d9;font-size:27px;font-weight:900;box-shadow:0 0 0 6px rgba(218,230,222,.1),0 0 22px rgba(216,229,220,.18)}
        .winner-avatar span{position:relative;z-index:1}.winner-avatar i{position:absolute;inset:-8px;border:1px solid rgba(255,255,255,.2);border-radius:50%}
        .winner-details{width:100%;min-height:91px}
        .winner-card h3{margin:5px 0 7px;color:#fff;font-size:16px;line-height:1.5;overflow-wrap:anywhere}
        .winner-card p{margin:0 0 5px;color:rgba(237,242,237,.68);font-size:10px;line-height:1.7}
        .winner-card .winner-details>strong{display:block;color:#d6e2da;font-size:11px;line-height:1.6;overflow-wrap:anywhere}
        .winner-plinth{display:flex;align-items:center;justify-content:center;gap:8px;width:calc(100% + 30px);height:48px;margin:15px -15px 0;border-top:2px solid #edf1ed;border-radius:0 0 8px 8px;background:linear-gradient(180deg,#c8d1cc,#65766e);color:#17251e;box-shadow:0 8px 16px rgba(0,0,0,.22)}
        .winner-plinth span{font-size:9px;font-weight:800}.winner-plinth b{font-size:22px}
        .winner-1{grid-column:2;grid-row:1;min-height:340px;padding-top:28px;border:1.5px solid #f1d17e;background:linear-gradient(155deg,rgba(221,181,76,.28),rgba(13,43,30,.95) 75%);box-shadow:0 25px 52px rgba(0,0,0,.42),0 0 36px rgba(232,194,93,.22),inset 0 1px 0 rgba(255,249,222,.3)}
        .winner-1:before{height:4px;background:linear-gradient(90deg,#9b7019,#f1d17e,#fff1b5,#9b7019)}
        .winner-1 .winner-crown{width:52px;height:52px;margin-top:-49px;border-color:#f1d17e;background:radial-gradient(circle at 35% 25%,#a9822e,#33240d 75%);color:#fff0b5;font-size:29px;box-shadow:0 0 0 7px rgba(241,209,126,.14),0 0 28px rgba(241,209,126,.38)}
        .winner-1 .winner-rank{background:linear-gradient(100deg,#a8791b,#ffe7a0,#c18b25);color:#33230b}
        .winner-1 .winner-avatar{width:82px;height:82px;border-color:#f1d17e;background:radial-gradient(circle at 35% 25%,#6c8c59,#182c19 75%);box-shadow:0 0 0 7px rgba(241,209,126,.13),0 0 30px rgba(241,209,126,.32)}
        .winner-1 h3{color:#fff4d3;font-size:19px}.winner-1 .winner-details>strong{color:#f1d17e}
        .winner-1 .winner-plinth{height:55px;border-color:#fff0b2;background:linear-gradient(180deg,#f0cf72,#9a6e1c);color:#2a1d08}.winner-1 .winner-plinth b{font-size:26px}
        .winner-2{grid-column:1;grid-row:1;min-height:292px;border-color:#c4cfca;background:linear-gradient(155deg,rgba(192,205,199,.24),rgba(12,31,27,.94) 75%)}
        .winner-2 .winner-plinth{background:linear-gradient(180deg,#d8dfdc,#788982);border-color:#f0f4f1}
        .winner-3{grid-column:3;grid-row:1;min-height:272px;border-color:#c58b5d;background:linear-gradient(155deg,rgba(180,117,72,.27),rgba(34,25,19,.94) 75%)}
        .winner-3:before{background:linear-gradient(90deg,transparent,#d29a6b,transparent)}
        .winner-3 .winner-crown{border-color:#c58b5d;color:#ffe3c9;background:radial-gradient(circle at 35% 25%,#966440,#2b1b11 75%)}
        .winner-3 .winner-rank{background:linear-gradient(100deg,#86512e,#e6b58d,#86512e);color:#2b180b}
        .winner-3 .winner-avatar{border-color:#c58b5d;box-shadow:0 0 0 6px rgba(197,139,93,.13),0 0 23px rgba(197,139,93,.25)}
        .winner-3 .winner-details>strong{color:#e6b58d}.winner-3 .winner-plinth{background:linear-gradient(180deg,#c48a5c,#70452b);border-color:#efc29e;color:#27170d}
        .podium-floor{position:relative;z-index:0;display:grid;grid-template-columns:1fr 1.13fr 1fr;gap:18px;height:13px;max-width:900px;margin:0 auto;background:linear-gradient(180deg,rgba(232,201,119,.4),rgba(6,25,19,.3));border-radius:0 0 50% 50%;filter:drop-shadow(0 8px 9px rgba(0,0,0,.3))}
        .podium-floor span{border-top:1px solid rgba(255,255,255,.24)}
        .empty-winners{position:relative;z-index:1;padding:32px 18px;border:1px dashed rgba(239,207,119,.5);border-radius:17px;background:rgba(255,255,255,.05);text-align:center;color:#d2dfd6}
        .empty-winners>span{display:block;color:#f4d989;font-size:29px}.empty-winners strong{display:block;margin-top:8px;color:#fff8e8}.empty-winners p{margin:7px 0 0;color:#bdcec3;font-size:11px}
        .channel-banner{max-width:1080px;margin:70px auto 65px;padding:25px 28px;border-radius:14px;background:linear-gradient(110deg,#0b302f,#174e49);color:#fff;display:flex;align-items:center;gap:18px;box-shadow:0 14px 35px #103b3a18}.channel-emblem{width:48px;height:48px;border-radius:12px;background:#ffffff12;border:1px solid #ffffff25;display:grid;place-items:center;color:#c6e8d8;font-size:25px;font-weight:900}.channel-banner>div:nth-child(2){flex:1}.channel-banner>div>span{font-size:9px;color:#a9d9c4;font-weight:900}.channel-banner h2{font-size:17px;margin:5px 0}.channel-banner p{font-size:10px;color:#c2d8ce;margin:0}.channel-banner>a{background:#dcefe5;color:#103b3a;text-decoration:none;padding:12px 16px;border-radius:8px;font-size:10px;font-weight:900;white-space:nowrap}.channel-banner>a span{margin-right:8px}
        .footer{background:#082b2a;color:#fff;padding:34px max(22px,calc((100% - 1080px)/2)) 18px}.footer-main{text-align:center;padding-bottom:25px}.footer-brand{justify-content:center;color:#fff}.footer-symbol{width:35px;height:35px;border-radius:10px;background:#dcefe5;color:#103b3a;display:grid;place-items:center;font-size:20px;font-weight:900}.footer-brand b{font-size:16px}.footer-main p{font-size:11px;color:#b1c9bf;margin:12px 0}.footer-channel{font-size:10px;color:#a9d9c4;text-decoration:none;font-weight:800}.footer-bottom{border-top:1px solid #ffffff1c;padding-top:16px;display:flex;justify-content:space-between;gap:12px;color:#9bb7aa;font-size:9px}.footer-bottom a{color:#d3e4dc;text-decoration:none}
        @media(max-width:850px){.topbar{gap:14px}.main-nav{gap:15px}.main-nav a{font-size:10px}.hero-inner{min-height:365px}.hero-visual{transform:scale(.9)}.quick-links{grid-template-columns:repeat(2,minmax(0,1fr))}.dealer-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:650px){.utility-inner{padding:8px 14px;font-size:9px}.topbar{min-height:0;padding:12px 15px;gap:10px;flex-wrap:wrap}.brand-symbol{width:39px;height:39px}.brand-copy strong{font-size:14px}.main-nav{order:3;width:100%;justify-content:space-between;gap:8px;padding:10px 0 2px;border-top:1px solid #edf3ef}.main-nav a{font-size:10px}.hero-inner{min-height:0;padding:38px 19px 20px;grid-template-columns:1fr}.hero h1{font-size:clamp(38px,10vw,49px);margin:16px 0 12px}.hero-copy>p{font-size:12px}.hero-visual{height:205px;margin-top:6px;transform:scale(.86)}.hero-bottomline{padding:0 19px 14px;font-size:8px}.quick-links{margin-top:14px;padding:0 12px;gap:8px}.quick-link{min-height:72px;padding:11px 9px;gap:8px}.quick-icon{width:34px;height:34px;font-size:19px}.quick-link b{font-size:10px}.quick-link small{font-size:8px}.quick-link>i{font-size:12px}.content-section{margin:48px auto;padding:0 13px}.section-heading{margin-bottom:19px}.section-heading h2{font-size:22px}.section-heading p{font-size:10px;max-width:290px}.section-index{font-size:8px;gap:5px}.section-index i{width:15px}.directory-count{font-size:9px}.directory-count b{font-size:19px}.dealer-grid{gap:10px}.dealer-visual{height:125px}.dealer-info{padding:11px}.dealer-info h3{font-size:13px}.dealer-person,.dealer-area{font-size:9px}.dealer-actions{gap:5px;margin-top:10px;flex-wrap:wrap}.dealer-actions a{font-size:8px;padding:9px 3px}.map-note{font-size:9px;align-items:flex-start}.ads-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ad-image-wrap{height:125px}.local-ad-content{padding:11px}.local-ad-content h3{font-size:13px}.local-ad-content p{font-size:9px}.ad-more{font-size:9px}.winners-section{margin:18px 10px 24px;padding:30px 12px 34px;border-radius:21px}.winners-heading{margin-bottom:22px;gap:8px}.winners-kicker{font-size:10px}.winners-heading h2{font-size:23px}.winners-heading p{font-size:10px}.winners-count{padding:7px 9px;font-size:8px}.podium-stage{padding-top:21px}.winner-grid{grid-template-columns:minmax(0,1fr) minmax(0,1.08fr) minmax(0,1fr);gap:7px;align-items:end}.winner-card,.winner-1,.winner-2,.winner-3{min-height:0;padding:21px 5px 0;border-radius:13px 13px 7px 7px}.winner-1{padding-top:25px}.winner-crown{width:31px;height:31px;margin-top:-39px;margin-bottom:9px;font-size:17px}.winner-1 .winner-crown{width:37px;height:37px;margin-top:-43px;font-size:21px}.winner-rank{gap:3px;min-height:23px;padding:4px 5px;font-size:8px}.winner-avatar,.winner-1 .winner-avatar{width:43px;height:43px;font-size:18px;margin:11px auto 8px}.winner-1 .winner-avatar{width:49px;height:49px}.winner-details{min-height:83px}.winner-card h3,.winner-1 h3{font-size:10px;line-height:1.5;margin:4px 0 5px}.winner-card p{font-size:8px;line-height:1.5}.winner-card .winner-details>strong{font-size:8px;line-height:1.5}.winner-plinth,.winner-1 .winner-plinth{height:33px;width:calc(100% + 10px);margin:10px -5px 0;gap:4px}.winner-plinth span{font-size:7px}.winner-plinth b{font-size:17px}.winner-1 .winner-plinth{height:37px}.winner-1 .winner-plinth b{font-size:20px}.podium-floor{grid-template-columns:minmax(0,1fr) minmax(0,1.08fr) minmax(0,1fr);gap:7px;height:9px}.podium-halo-one{width:95%;height:220px}.podium-halo-two{width:78%;height:180px}.sparkle-one{left:4%;top:0}.sparkle-two{right:4%;top:45px}}
        @media(max-width:390px){.utility-inner>span{font-size:8px}.utility-inner a{font-size:8px}.dealer-grid{grid-template-columns:1fr}.dealer-visual{height:175px}.ads-grid{grid-template-columns:1fr}.ad-image-wrap{height:175px}.directory-count{}.quick-link small{font-size:7px}}
        @media(max-width:650px){.ad-modal-backdrop{padding:10px}.ad-modal{grid-template-columns:1fr;max-height:calc(100vh - 20px);border-radius:13px}.ad-modal-image-wrap{min-height:180px;padding:10px}.ad-modal-image{max-height:48vh}.ad-modal-details{padding:18px}.ad-modal-details h2{font-size:19px}.ad-modal-details>p{font-size:12px}}
      `}</style>
    </main>
  );
}
