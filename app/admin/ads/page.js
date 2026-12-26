'use client';

import { useEffect, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';

const BUCKET = 'directory-ads';

export default function AdminAdsPage() {
  const { profile, loading } = useProfile('admin');
  const [ads, setAds] = useState([]);
  const [title, setTitle] = useState('');
  const [business, setBusiness] = useState('');
  const [description, setDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [start, setStart] = useState(() => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0,16));
  const [durationUnit, setDurationUnit] = useState('day');
  const [durationValue, setDurationValue] = useState('7');
  const [image, setImage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function token() {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || '';
  }
  async function load() {
    const access = await token();
    if (!access) return;
    const res = await fetch('/api/directory/admin/ads', { headers: { Authorization: 'Bearer ' + access }, cache: 'no-store' });
    const json = await res.json();
    if (res.ok) setAds(json.ads || []);
    else setMessage(json.error || 'تعذّر تحميل الإعلانات');
  }
  useEffect(() => { if (profile) load(); }, [profile]);

  async function createAd(e) {
    e.preventDefault();
    if (!profile || busy) return;
    setBusy(true); setMessage('');
    try {
      const startDate = new Date(start);
      const amount = Math.max(1, Number(durationValue) || 1);
      const multipliers = { hour: 3600000, day: 86400000, week: 604800000, month: 30 * 86400000 };
      const ends = new Date(startDate.getTime() + amount * (multipliers[durationUnit] || 86400000));
      if (!title.trim() || !business.trim() || !Number.isFinite(startDate.getTime())) throw new Error('أكمل عنوان الإعلان واسم النشاط ووقت البداية.');
      let image_path = null;
      if (image) {
        if (!['image/jpeg','image/png','image/webp'].includes(image.type) || image.size > 15 * 1024 * 1024) throw new Error('الصورة JPG أو PNG أو WEBP وبحد أقصى 15 ميجابايت.');
        const ext = image.type === 'image/png' ? 'png' : image.type === 'image/webp' ? 'webp' : 'jpg';
        image_path = profile.id + '/' + Date.now() + '.' + ext;
        const { error } = await supabase.storage.from(BUCKET).upload(image_path, image, { upsert: false, contentType: image.type });
        if (error) throw error;
      }
      const access = await token();
      const res = await fetch('/api/directory/admin/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + access },
        body: JSON.stringify({ title, business_name: business, description, phone, whatsapp, target_url: targetUrl, image_path, starts_at: startDate.toISOString(), ends_at: ends.toISOString(), is_active: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذّر إنشاء الإعلان');
      setTitle(''); setBusiness(''); setDescription(''); setPhone(''); setWhatsapp(''); setTargetUrl(''); setImage(null);
      setMessage('تم إنشاء الإعلان. سيظهر في الصفحة العامة خلال المدة المحددة.');
      await load();
    } catch (error) { setMessage(error.message || 'حدث خطأ'); }
    finally { setBusy(false); }
  }

  async function updateAd(ad, patch) {
    const access = await token();
    const res = await fetch('/api/directory/admin/ads', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + access },
      body: JSON.stringify({ id: ad.id, ...patch }),
    });
    const json = await res.json();
    if (!res.ok) setMessage(json.error || 'تعذّر تحديث الإعلان');
    else { setMessage('تم تحديث الإعلان.'); await load(); }
  }
  async function editAd(ad) {
    const nextTitle = window.prompt('عنوان الإعلان:', ad.title);
    if (nextTitle === null) return;
    const nextBusiness = window.prompt('اسم النشاط التجاري:', ad.business_name);
    if (nextBusiness === null) return;
    const nextDescription = window.prompt('وصف الإعلان:', ad.description || '');
    if (nextDescription === null) return;
    await updateAd(ad, { title: nextTitle.trim(), business_name: nextBusiness.trim(), description: nextDescription.trim() });
  }
  async function extendAd(ad, days) {
    const nextEnd = new Date(new Date(ad.ends_at).getTime() + days * 86400000).toISOString();
    await updateAd(ad, { ends_at: nextEnd });
  }

  async function deleteAd(ad) {
    if (!window.confirm('هل تريد حذف هذا الإعلان نهائيًا؟')) return;
    const access = await token();
    const res = await fetch('/api/directory/admin/ads', {
      method: 'DELETE', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + access },
      body: JSON.stringify({ id: ad.id }),
    });
    const json = await res.json();
    if (!res.ok) setMessage(json.error || 'تعذّر حذف الإعلان');
    else { setMessage('تم حذف الإعلان.'); await load(); }
  }

  if (loading || !profile) return null;
  return <div className="app" dir="rtl">
    <Sidebar role="admin" active="/admin/ads" name={profile.full_name} />
    <main className="main ads-admin">
      <header><span>إدارة التسويق المحلي</span><h1>الإعلانات المحلية</h1><p>المدير وحده ينشئ الإعلانات ويحدد مدة عرضها. تختفي تلقائيًا عند انتهاء المدة.</p></header>
      {message && <div className="notice">{message}</div>}
      <form className="ad-form" onSubmit={createAd}>
        <h2>إضافة إعلان جديد</h2>
        <div className="form-grid">
          <label>عنوان الإعلان *<input required value={title} onChange={e=>setTitle(e.target.value)} maxLength={120} /></label>
          <label>اسم المحل أو النشاط *<input required value={business} onChange={e=>setBusiness(e.target.value)} maxLength={120} /></label>
          <label className="wide">وصف الإعلان<textarea value={description} onChange={e=>setDescription(e.target.value)} rows={3} maxLength={500} /></label>
          <label>رقم الاتصال<input value={phone} onChange={e=>setPhone(e.target.value)} /></label>
          <label>رقم واتساب<input value={whatsapp} onChange={e=>setWhatsapp(e.target.value)} /></label>
          <label className="wide">رابط خارجي اختياري<input type="url" value={targetUrl} onChange={e=>setTargetUrl(e.target.value)} placeholder="https://" /></label>
          <label>صورة الإعلان<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImage(e.target.files?.[0] || null)} /></label>
          <label>بداية العرض<input required type="datetime-local" value={start} onChange={e=>setStart(e.target.value)} /></label>
          <label>مدة الإعلان
            <div className="duration"><input type="number" min="1" value={durationValue} onChange={e=>setDurationValue(e.target.value)} /><select value={durationUnit} onChange={e=>setDurationUnit(e.target.value)}><option value="hour">ساعة</option><option value="day">يوم</option><option value="week">أسبوع</option><option value="month">شهر (30 يومًا)</option></select></div>
          </label>
        </div>
        <button disabled={busy}>{busy ? 'جارٍ إنشاء الإعلان...' : 'نشر الإعلان'}</button>
      </form>
      <section className="ad-list"><h2>الإعلانات المسجلة</h2>{ads.length ? ads.map(ad=><article className="ad-item" key={ad.id}>
        {ad.image_url && <img src={ad.image_url} alt={ad.business_name} />}
        <div className="ad-info"><span className={'state ' + (ad.is_active ? 'on' : 'off')}>{ad.is_active ? 'مفعّل' : 'متوقف'}</span><h3>{ad.title}</h3><strong>{ad.business_name}</strong><p>من {new Date(ad.starts_at).toLocaleString('ar-YE')} إلى {new Date(ad.ends_at).toLocaleString('ar-YE')}</p><small>{Date.parse(ad.ends_at) <= Date.now() ? 'انتهت المدة' : 'مدة العرض محددة'}</small></div>
        <div className="ad-controls"><button onClick={()=>editAd(ad)}>تعديل</button><button onClick={()=>extendAd(ad,1)}>+ يوم</button><button onClick={()=>extendAd(ad,7)}>+ أسبوع</button><button onClick={()=>extendAd(ad,30)}>+ شهر</button><button onClick={()=>updateAd(ad,{is_active:!ad.is_active})}>{ad.is_active ? 'إيقاف' : 'تفعيل'}</button><button className="danger" onClick={()=>deleteAd(ad)}>حذف</button></div>
      </article>) : <p className="empty">لا توجد إعلانات حتى الآن.</p>}</section>
    </main>
    <style jsx>{`
      .ads-admin{padding:26px;max-width:1100px}.ads-admin header>span{font-size:11px;color:#b0872c;font-weight:900}.ads-admin h1{font-size:27px;color:#102747;margin:7px 0}.ads-admin header p{font-size:12px;color:#718096}.notice,.empty{padding:13px;background:#fff8e7;color:#75571b;border-radius:10px;font-size:12px;margin:15px 0}
      .ad-form,.ad-list{background:#fff;border:1px solid #e5eaf1;border-radius:16px;padding:20px;margin-top:18px;box-shadow:0 8px 22px #10274708}.ad-form h2,.ad-list h2{font-size:17px;color:#173353;margin:0 0 16px}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px}.form-grid label{display:flex;flex-direction:column;gap:7px;font-size:11px;font-weight:800;color:#40536d}.form-grid input,.form-grid textarea,.form-grid select{width:100%;min-height:42px;border:1px solid #dce3ed;border-radius:9px;padding:9px;font:inherit;box-sizing:border-box}.form-grid input[type=file]{padding:10px;background:#f8fafc}.wide{grid-column:1/-1}.duration{display:flex;gap:7px}.duration input{max-width:85px}.ad-form>button{margin-top:17px;width:100%;min-height:46px;border:0;border-radius:10px;background:#12365e;color:#fff;font-weight:900;cursor:pointer}.ad-form>button:disabled{opacity:.6}
      .ad-item{display:flex;align-items:center;gap:14px;padding:14px 0;border-top:1px solid #edf0f4}.ad-item>img{width:115px;height:90px;object-fit:cover;border-radius:10px}.ad-info{flex:1;min-width:0}.ad-info h3{font-size:15px;color:#173353;margin:7px 0 3px}.ad-info strong{font-size:11px;color:#b0872c}.ad-info p,.ad-info small{display:block;font-size:10px;color:#77869a;margin:6px 0}.state{display:inline-block;padding:4px 7px;border-radius:6px;font-size:9px;font-weight:900}.state.on{background:#e8f7ee;color:#187449}.state.off{background:#fff0ef;color:#a83228}.ad-controls{display:flex;gap:7px;flex-wrap:wrap}.ad-controls button{border:0;border-radius:8px;padding:9px 12px;background:#edf2f8;color:#24496f;font-size:10px;font-weight:900}.ad-controls .danger{background:#fff0ef;color:#a83228}
      @media(max-width:650px){.ads-admin{padding:15px 12px}.ad-form,.ad-list{padding:15px}.form-grid{grid-template-columns:1fr}.wide{grid-column:auto}.ad-item{align-items:flex-start;flex-wrap:wrap}.ad-item>img{width:90px;height:80px}.ad-info{min-width:calc(100% - 110px)}.ad-controls{width:100%}.ad-controls button{flex:1}}
    `}</style>
  </div>;
}
