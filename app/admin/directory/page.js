'use client';

import { useEffect, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';

const statuses = [
  ['approved', 'موافقة ونشر'], ['rejected', 'رفض'], ['suspended', 'إيقاف النشر'], ['pending', 'إعادة للمراجعة'],
];

export default function AdminDirectoryPage() {
  const { profile, loading } = useProfile('admin');
  const [rows, setRows] = useState([]);
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  async function load() {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    if (!token) return;
    const res = await fetch('/api/directory/admin', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    const json = await res.json();
    if (!res.ok) { setMessage(json.error || 'تعذّر تحميل الدليل'); return; }
    setRows(json.rows || []);
    setEdits(Object.fromEntries((json.rows || []).map((row) => [row.id, {
      distributor_name: row.distributor_name || '',
      shop_name: row.shop_name || '',
      area: row.area || '',
      phone: row.phone || '',
      admin_note: row.admin_note || '',
    }])));
  }

  useEffect(() => { if (profile) load(); }, [profile]);

  function change(id, key, value) {
    setEdits((old) => ({ ...old, [id]: { ...old[id], [key]: value } }));
  }

  async function review(row, status) {
    if (busy) return;
    setBusy(row.id); setMessage('');
    try {
      const { data } = await supabase.auth.getSession();
      const res = await fetch('/api/directory/admin', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token}` },
        body: JSON.stringify({ id: row.id, status, ...(edits[row.id] || {}) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذّرت المراجعة');
      setMessage('تم حفظ التعديلات وتحديث حالة طلب الدليل.');
      await load();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(''); }
  }

  if (loading || !profile) return null;
  return <div className="app" dir="rtl">
    <Sidebar role="admin" active="/admin/directory" name={profile.full_name} />
    <main className="main admin-directory">
      <header><span>إدارة نقاط البيع</span><h1>مراجعة دليل الموزعين</h1><p>راجع بيانات الموزع وصححها عند الحاجة. لا تظهر البيانات للعامة إلا بموافقة الموزع والإدارة.</p></header>
      {message && <div className="notice">{message}</div>}
      {!rows.length ? <div className="empty">لا توجد طلبات في الدليل حتى الآن.</div> : <div className="rows">
        {rows.map((row) => <article className="entry" key={row.id}>
          <div className="entry-top">
            {row.image_url ? <a href={row.image_url} target="_blank" rel="noreferrer"><img src={row.image_url} alt={row.shop_name} /></a> : <div className="no-image">بدون صورة</div>}
            <div className="entry-details"><span className={`pill pill-${row.status}`}>{({pending:'قيد المراجعة',approved:'معتمد',rejected:'مرفوض',suspended:'موقوف'})[row.status] || row.status}</span><h2>{row.shop_name}</h2><p>رقم حساب الموزع: {row.distributor_id}</p><p>موافقة النشر: {row.public_consent ? 'نعم' : 'لا'}</p></div>
          </div>
          <div className="edit-grid">
            <label>اسم الموزع<input value={edits[row.id]?.distributor_name || ''} onChange={(e)=>change(row.id,'distributor_name',e.target.value)} /></label>
            <label>اسم المحل / مكان البيع<input value={edits[row.id]?.shop_name || ''} onChange={(e)=>change(row.id,'shop_name',e.target.value)} /></label>
            <label>المنطقة / الحي<input value={edits[row.id]?.area || ''} onChange={(e)=>change(row.id,'area',e.target.value)} /></label>
            <label>رقم الهاتف<input value={edits[row.id]?.phone || ''} onChange={(e)=>change(row.id,'phone',e.target.value)} /></label>
            <label className="wide">ملاحظة الإدارة<textarea value={edits[row.id]?.admin_note || ''} onChange={(e)=>change(row.id,'admin_note',e.target.value)} rows={2} /></label>
          </div>
          <div className="actions">{statuses.map(([status,label]) => <button key={status} disabled={!!busy || (status==='approved' && !row.public_consent)} onClick={()=>review(row,status)}>{busy===row.id ? 'جارٍ الحفظ...' : label}</button>)}</div>
          {!row.public_consent && <small className="warning">لم يمنح الموزع موافقة النشر؛ لن يمكن إظهار بياناته للعامة حتى يوافق.</small>}
        </article>)}
      </div>}
    </main>
    <style jsx>{`
      .admin-directory{padding:26px;max-width:1100px}header span{color:#b0872c;font-size:11px;font-weight:900}header h1{color:#102747;font-size:27px;margin:7px 0}header p{font-size:12px;color:#74839a}.notice,.empty{background:#fff;padding:15px;border-radius:12px;color:#315477;font-size:12px;margin:18px 0}.rows{display:grid;gap:15px;margin-top:20px}.entry{background:#fff;border:1px solid #e5eaf1;border-radius:16px;padding:18px;box-shadow:0 8px 22px #10274708}.entry-top{display:flex;gap:16px}.entry-top img,.no-image{width:145px;height:125px;object-fit:cover;border-radius:12px;background:#edf2f8}.no-image{display:grid;place-items:center;color:#8290a3;font-size:11px}.entry-details h2{font-size:18px;margin:8px 0;color:#142b49}.entry-details p{font-size:11px;color:#6e7d91;margin:5px 0}.pill{display:inline-block;padding:5px 9px;border-radius:7px;font-size:10px;font-weight:900;background:#fff4d9;color:#8a681e}.pill-approved{background:#e8f7ee;color:#187449}.pill-rejected,.pill-suspended{background:#fff0ef;color:#a83228}.edit-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:15px}.edit-grid label{font-size:11px;font-weight:800;color:#40536d}.edit-grid input,.edit-grid textarea{display:block;width:100%;margin-top:6px;border:1px solid #dce3ed;border-radius:9px;padding:10px;font:inherit;box-sizing:border-box}.wide{grid-column:1/-1}.actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.actions button{border:0;border-radius:8px;background:#102f60;color:#fff;padding:10px 13px;font-size:11px;font-weight:800;cursor:pointer}.actions button:first-child{background:#168052}.actions button:disabled{opacity:.45;cursor:not-allowed}.warning{display:block;color:#a36b13;margin-top:10px;font-size:10px}@media(max-width:600px){.admin-directory{padding:15px 12px}.entry{padding:13px}.entry-top img,.no-image{width:105px;height:105px}.entry-details h2{font-size:15px}.edit-grid{grid-template-columns:1fr}.wide{grid-column:auto}.actions button{flex:1}.entry-top{gap:10px}}
    `}</style>
  </div>;
}
