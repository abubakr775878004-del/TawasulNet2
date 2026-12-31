'use client';

import { useState } from 'react';

export default function PublicPromoSection() {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage('');
    setMessageType('');

    const name = fullName.trim();
    const mobile = phone.trim();

    if (name.length < 2 || name.length > 100) {
      setMessage('يرجى كتابة الاسم بشكل صحيح.');
      setMessageType('error');
      return;
    }

    if (!/^[+0-9()\s-]{8,20}$/.test(mobile)) {
      setMessage('يرجى إدخال رقم واتساب صحيح.');
      setMessageType('error');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/public-promo/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: name, phone: mobile }),
        cache: 'no-store',
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'تعذر إكمال التسجيل الآن.');
      }

      setMessage(result.message || 'تم تسجيل مشاركتك بنجاح.');
      setMessageType('success');
      setFullName('');
      setPhone('');
    } catch (error) {
      setMessage(error.message || 'حدث خطأ أثناء التسجيل.');
      setMessageType('error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="public-promo" id="public-promo" dir="rtl" aria-labelledby="public-promo-title">
      <div className="promo-shell">
        <div className="promo-copy">
          <span className="promo-kicker"><i /> مسابقة مفتوحة لزوار الموقع</span>
          <h2 id="public-promo-title">سحب تواصل <em>الخاص</em></h2>
          <p>شارك في السحب الخاص بموقع شبكة تواصل مباشرة. سجّل اسمك ورقم الواتساب مرة واحدة خلال دورة المشاركة.</p>
          <div className="promo-facts">
            <div><span className="fact-icon">🎁</span><span><b>فرصة للفوز</b><small>فائز واحد في كل دورة</small></span></div>
            <div><span className="fact-icon">🗓</span><span><b>كل يوم جمعة</b><small>السحب الساعة 8:00 صباحًا</small></span></div>
            <div><span className="fact-icon">🔒</span><span><b>بياناتك خاصة</b><small>لا يظهر رقمك للزوار</small></span></div>
          </div>
        </div>

        <form className="promo-form" onSubmit={handleSubmit}>
          <div className="form-heading">
            <span>ابدأ مشاركتك</span>
            <small>التسجيل مجاني</small>
          </div>
          <label htmlFor="promo-full-name">الاسم الكامل</label>
          <input
            id="promo-full-name"
            type="text"
            autoComplete="name"
            maxLength={100}
            placeholder="اكتب اسمك"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
          />
          <label htmlFor="promo-phone">رقم الواتساب</label>
          <input
            id="promo-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={20}
            placeholder="مثال: 7XXXXXXXX"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            required
          />
          <button type="submit" disabled={submitting}>
            {submitting ? 'جارٍ تسجيل المشاركة...' : 'اشترك في سحب تواصل'}
            {!submitting && <span>←</span>}
          </button>
          <p className="promo-privacy">بإرسال بياناتك، أنت تطلب إدراج مشاركتك في دورة السحب الحالية.</p>
          {message && <div className={'promo-message ' + messageType} role="status">{message}</div>}
        </form>
      </div>

      <style jsx>{`
        .public-promo{margin:68px auto 0;padding:0 20px;max-width:1160px;color:#173b38;font-family:Arial,system-ui,sans-serif}
        .promo-shell{position:relative;overflow:hidden;display:grid;grid-template-columns:1.05fr .95fr;gap:38px;align-items:center;padding:34px;border:1px solid #cfe5d9;border-radius:18px;background:linear-gradient(120deg,#103b3a 0%,#174e49 58%,#206b5b 100%);box-shadow:0 18px 45px #103b3a18}
        .promo-shell:before{content:'';position:absolute;width:360px;height:360px;border:1px solid #ffffff18;border-radius:50%;left:-130px;top:-190px;box-shadow:0 0 0 35px #ffffff08,0 0 0 75px #ffffff05;pointer-events:none}
        .promo-copy,.promo-form{position:relative;z-index:1}
        .promo-kicker{display:inline-flex;align-items:center;gap:9px;color:#bce6d2;font-size:11px;font-weight:800}
        .promo-kicker i{width:7px;height:7px;border-radius:50%;background:#e6b95c;box-shadow:0 0 0 4px #e6b95c25}
        .promo-copy h2{font-size:clamp(30px,4vw,46px);line-height:1.3;color:#fff;margin:17px 0 10px;font-weight:900}
        .promo-copy h2 em{font-style:normal;color:#e6c77f}
        .promo-copy>p{max-width:480px;color:#d0e5dc;font-size:13px;line-height:2;margin:0}
        .promo-facts{display:grid;gap:13px;margin-top:25px}
        .promo-facts>div{display:flex;align-items:center;gap:11px}
        .fact-icon{width:37px;height:37px;border:1px solid #ffffff25;background:#ffffff12;border-radius:10px;display:grid;place-items:center;font-size:17px}
        .promo-facts b,.promo-facts small{display:block}
        .promo-facts b{color:#fff;font-size:11px}
        .promo-facts small{color:#b9d8ca;font-size:9px;margin-top:4px}
        .promo-form{background:#fff;border:1px solid #e2eee7;border-radius:14px;padding:23px;box-shadow:0 14px 35px #06252225}
        .form-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:19px}
        .form-heading span{font-size:17px;font-weight:900;color:#103b3a}
        .form-heading small{font-size:9px;color:#238b78;background:#eaf6ef;padding:6px 9px;border-radius:20px}
        .promo-form label{display:block;color:#365c50;font-size:10px;font-weight:800;margin:13px 0 7px}
        .promo-form input{display:block;width:100%;height:44px;border:1px solid #dce9e1;border-radius:8px;background:#fbfdfb;padding:0 12px;color:#173b38;font-size:13px;outline:none;transition:border-color .2s,box-shadow .2s}
        .promo-form input:focus{border-color:#238b78;box-shadow:0 0 0 3px #238b7818}
        .promo-form input::placeholder{color:#9aaba2}
        .promo-form button{width:100%;height:46px;margin-top:19px;border:0;border-radius:8px;background:#159b83;color:#fff;font-size:12px;font-weight:900;cursor:pointer;transition:background .2s,transform .2s}
        .promo-form button:hover:not(:disabled){background:#117d6d;transform:translateY(-1px)}
        .promo-form button:disabled{opacity:.65;cursor:wait}
        .promo-form button span{margin-right:10px}
        .promo-privacy{font-size:9px;line-height:1.8;color:#899b91;text-align:center;margin:11px 0 0}
        .promo-message{margin-top:12px;padding:10px;border-radius:7px;font-size:10px;line-height:1.7}
        .promo-message.success{background:#e9f7ef;color:#176a48}
        .promo-message.error{background:#fff0ed;color:#a13c31}
        @media(max-width:720px){.public-promo{margin-top:48px;padding:0 13px}.promo-shell{grid-template-columns:1fr;gap:23px;padding:22px 17px}.promo-copy h2{font-size:34px}.promo-copy>p{font-size:11px}.promo-facts{grid-template-columns:1fr 1fr;gap:12px}.promo-facts>div:last-child{grid-column:1/-1}.promo-form{padding:18px}}
        @media(max-width:390px){.promo-facts{grid-template-columns:1fr}.promo-facts>div:last-child{grid-column:auto}}
      `}</style>
    </section>
  );
}
