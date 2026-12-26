'use client';

import { useEffect, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';
import ShareDirectory from '../../../components/ShareDirectory';

const BUCKET = 'distributor-directory';

export default function DistributorDirectoryPage() {
  const { profile, loading } = useProfile('distributor');
  const [form, setForm] = useState({ distributor_name: '', shop_name: '', area: '', phone: '', public_consent: false, image_path: '' });
  const [current, setCurrent] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function load() {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;
    const res = await fetch('/api/directory/manage', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const result = await res.json();
    if (!res.ok) { setMessage(result.error || 'تعذّر تحميل بيانات الدليل'); return; }
    if (result.profile) {
      setCurrent(result.profile);
      setForm({
        distributor_name: result.profile.distributor_name || '',
        shop_name: result.profile.shop_name || '',
        area: result.profile.area || '',
        phone: result.profile.phone || '',
        public_consent: result.profile.public_consent === true,
        image_path: result.profile.image_path || '',
      });
    }
  }

  useEffect(() => { if (profile) load(); }, [profile]);

  async function save(e) {
    e.preventDefault();
    if (!profile || busy) return;
    setBusy(true); setMessage('');
    try {
      let image_path = form.image_path;
      if (imageFile) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(imageFile.type) || imageFile.size > 5 * 1024 * 1024) {
          throw new Error('الصورة يجب أن تكون JPG أو PNG أو WEBP وبحجم لا يتجاوز 5 ميجابايت');
        }
        const ext = imageFile.type === 'image/png' ? 'png' : imageFile.type === 'image/webp' ? 'webp' : 'jpg';
        image_path = `${profile.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage.from(BUCKET).upload(image_path, imageFile, { upsert: false, contentType: imageFile.type });
        if (uploadError) throw uploadError;
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      const res = await fetch('/api/directory/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ...form, image_path }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'تعذّر حفظ البيانات');
      setCurrent(result.profile);
      setForm((v) => ({ ...v, image_path }));
      setImageFile(null);
      setMessage('تم إرسال بياناتك للمراجعة. لن تظهر للعامة حتى توافق الإدارة.');
      await load();
    } catch (error) {
      setMessage(error.message || 'حدث خطأ أثناء الحفظ');
    } finally { setBusy(false); }
  }

  if (loading || !profile) return null;

  return <div className="app" dir="rtl">
    <Sidebar role="distributor" active="/distributor/directory" name={profile.full_name} />
    <main className="main directory-manage">
      <div className="panel">
        <span className="kicker">دليل شبكة تواصل</span>
        <h1>بيانات مكان البيع</h1>
        <p className="intro">أضف بيانات المحل أو مكان بيع الكروت ليتمكن العملاء من الوصول إليك. يمكنك استخدام اسم المحل أو البقالة أو المكتب أو حتى نقطة بيع مستقلة.</p>
        <ShareDirectory compact />
        {current && <div className={`status status-${current.status}`}>حالة طلبك: {({pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض',suspended:'موقوف'})[current.status] || current.status}{current.admin_note ? ` — ملاحظة الإدارة: ${current.admin_note}` : ''}</div>}
        {message && <div className="notice">{message}</div>}
        <form onSubmit={save}>
          <label>اسم الموزع (اختياري)<input value={form.distributor_name} onChange={(e)=>setForm({...form,distributor_name:e.target.value})} placeholder="اسمك أو الاسم الذي تريد ظهوره" /></label>
          <label>اسم المحل أو مكان البيع *<input required value={form.shop_name} onChange={(e)=>setForm({...form,shop_name:e.target.value})} placeholder="مثال: بقالة النور" /></label>
          <label>المنطقة أو الحي *<input required value={form.area} onChange={(e)=>setForm({...form,area:e.target.value})} placeholder="مثال: حي الجامعة" /></label>
          <label>رقم الهاتف للتواصل *<input required type="tel" value={form.phone} onChange={(e)=>setForm({...form,phone:e.target.value})} placeholder="رقم الاتصال أو واتساب" /></label>
          <label>صورة المحل أو نقطة البيع (اختياري)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e)=>setImageFile(e.target.files?.[0] || null)} /></label>
          <div className="hint">يمكنك اختيار صورة من المعرض أو التقاط صورة بالكاميرا من هاتفك. الحد الأقصى 5 ميجابايت.</div>
          <label className="consent"><input type="checkbox" checked={form.public_consent} onChange={(e)=>setForm({...form,public_consent:e.target.checked})} /> أوافق صراحةً على نشر بيانات مكان البيع ورقم الهاتف والصورة (إن وجدت) للعامة بعد موافقة الإدارة.</label>
          <button disabled={busy}>{busy ? 'جارٍ الحفظ...' : 'حفظ وإرسال للمراجعة'}</button>
        </form>
      </div>
    </main>
    <style jsx>{`
      .directory-manage{padding:28px;max-width:900px}.panel{background:#fff;border:1px solid #e6eaf0;border-radius:18px;padding:26px;box-shadow:0 12px 35px #1027470a}.kicker{font-size:11px;font-weight:900;color:#b0872c}.panel h1{font-size:26px;color:#102747;margin:8px 0}.intro{font-size:13px;color:#718096;line-height:1.9;margin-bottom:22px}.panel form{display:grid;grid-template-columns:1fr 1fr;gap:16px}.panel form>label{display:flex;flex-direction:column;gap:8px;font-size:12px;font-weight:800;color:#263b58}.panel input:not([type=checkbox]):not([type=file]){width:100%;height:44px;border:1px solid #dce3ed;border-radius:10px;padding:0 12px;font:inherit;outline-color:#b8913f}.panel input[type=file]{border:1px dashed #cbd5e1;border-radius:10px;padding:12px;background:#f8fafc}.hint{font-size:11px;color:#77869a;align-self:center;line-height:1.7}.consent{grid-column:1/-1;display:flex!important;flex-direction:row!important;align-items:flex-start;line-height:1.8}.consent input{margin-top:4px}.panel button{grid-column:1/-1;background:#102f60;color:#fff;border:0;border-radius:11px;min-height:48px;font-weight:900;cursor:pointer}.panel button:disabled{opacity:.6}.notice,.status{padding:12px;border-radius:10px;background:#eef5ff;color:#194477;font-size:12px;margin:14px 0;line-height:1.7}.status-approved{background:#e8f7ee;color:#187449}.status-rejected,.status-suspended{background:#fff0ef;color:#a83228}.status-pending{background:#fff8e6;color:#8a681e}@media(max-width:650px){.directory-manage{padding:15px 12px}.panel{padding:18px}.panel h1{font-size:22px}.panel form{grid-template-columns:1fr}.consent,.panel button{grid-column:auto}}
    `}</style>
  </div>;
}
