'use client';

import { useState } from 'react';

const DIRECTORY_URL = 'https://tawasul-net2.vercel.app/dir';
const SHARE_TEXT = '🌟 تعرّف على شبكة تواصل!\nاعثر على أماكن بيع كروت تواصل وتابع الفائزين الأسبوعيين من دليلنا الرسمي:';

export default function ShareDirectory({ compact = false }) {
  const [message, setMessage] = useState('');
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(DIRECTORY_URL);
      setMessage('تم نسخ رابط الدليل');
    } catch {
      setMessage('تعذّر النسخ تلقائيًا؛ يمكنك نسخ الرابط: ' + DIRECTORY_URL);
    }
  }
  async function shareLink() {
    const payload = { title: 'دليل شبكة تواصل', text: SHARE_TEXT, url: DIRECTORY_URL };
    try {
      if (navigator.share) await navigator.share(payload);
      else window.open('https://wa.me/?text=' + encodeURIComponent(SHARE_TEXT + '\n' + DIRECTORY_URL), '_blank', 'noopener,noreferrer');
    } catch (error) {
      if (error?.name !== 'AbortError') setMessage('تعذّرت المشاركة؛ استخدم زر نسخ الرابط.');
    }
  }
  return (
    <section className={compact ? 'share-directory compact' : 'share-directory'} dir="rtl">
      <div><strong>شارك دليل شبكة تواصل</strong><p>انشر رابط الدليل مع عملائك وأصدقائك بسهولة.</p></div>
      <div className="share-actions">
        <button type="button" onClick={shareLink}>مشاركة</button>
        <button type="button" onClick={copyLink}>نسخ الرابط</button>
        <a href={'https://wa.me/?text=' + encodeURIComponent(SHARE_TEXT + '\n' + DIRECTORY_URL)} target="_blank" rel="noreferrer">واتساب</a>
      </div>
      {message && <small role="status">{message}</small>}
      <style jsx>{`
        .share-directory{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:16px 18px;margin:14px 0 20px;border:1px solid #e8d8ae;border-radius:14px;background:linear-gradient(110deg,#fffdf6,#fff);box-shadow:0 7px 20px #10274708}
        .share-directory strong{font-size:13px;color:#173353}.share-directory p{font-size:10px;color:#77869a;margin:5px 0 0}
        .share-actions{display:flex;gap:7px;flex-wrap:wrap}.share-actions button,.share-actions a{border:0;border-radius:8px;padding:10px 13px;background:#12365e;color:#fff;text-decoration:none;font:800 10px Arial;cursor:pointer}.share-actions button:nth-child(2){background:#f2e4bf;color:#6d5019}.share-actions a{background:#e7f5eb;color:#176c43}
        .share-directory small{width:100%;font-size:10px;color:#24724d}
        .compact{margin-top:0}
        @media(max-width:600px){.share-directory{align-items:stretch}.share-actions{width:100%}.share-actions>*{flex:1;text-align:center}}
      `}</style>
    </section>
  );
}
