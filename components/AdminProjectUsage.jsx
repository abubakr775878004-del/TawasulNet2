'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

const MB = 1024 * 1024;
const DATABASE_QUOTA = 500 * MB;
const STORAGE_QUOTA = 1024 * MB;

function formatSize(bytes) {
  const value = Math.max(0, Number(bytes) || 0);
  if (value < MB) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / MB).toFixed(2)} MB`;
}

function UsageCard({ title, icon, usedBytes, quotaBytes, color, note }) {
  const used = Math.max(0, Number(usedBytes) || 0);
  const remaining = Math.max(0, quotaBytes - used);
  const percent = Math.min(100, (used / quotaBytes) * 100);

  return (
    <section style={{ background: '#fff', border: '1px solid #e8eaf0', borderRadius: 16, padding: 18, minWidth: 0, boxShadow: '0 5px 18px rgba(15,23,42,.045)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <div style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: color + '14', color, fontSize: 20 }}>{icon}</div>
        <div style={{ fontWeight: 900, color: '#243047', fontSize: 15 }}>{title}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <strong style={{ fontSize: 23, color: '#172033' }}>{formatSize(used)}</strong>
        <span style={{ fontSize: 12, color: '#64748b' }}>من {formatSize(quotaBytes)}</span>
      </div>
      <div style={{ height: 9, borderRadius: 20, background: '#edf0f5', overflow: 'hidden', margin: '13px 0 10px' }}>
        <div style={{ width: `${percent}%`, height: '100%', background: color, borderRadius: 20, transition: 'width .25s ease' }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, flexWrap: 'wrap' }}>
        <span style={{ color, fontWeight: 800 }}>{percent.toFixed(2)}% مستخدم</span>
        <span style={{ color: '#64748b' }}>المتبقي {formatSize(remaining)}</span>
      </div>
      <p style={{ margin: '12px 0 0', fontSize: 11, color: '#8993a5', lineHeight: 1.7 }}>{note}</p>
    </section>
  );
}

export default function AdminProjectUsage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('انتهت جلسة الدخول. يرجى تسجيل الدخول مجددًا.');

      const response = await fetch('/api/admin/project-usage', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result?.error || 'تعذر جلب إحصائيات المشروع.');
      setData(result);
    } catch (err) {
      setError(err?.message || 'حدث خطأ أثناء جلب الإحصائيات.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const updatedAt = data?.updatedAt
    ? new Date(data.updatedAt).toLocaleString('ar-YE', { dateStyle: 'medium', timeStyle: 'short' })
    : 'لم يتم التحديث بعد';

  return (
    <section dir="rtl" style={{ marginTop: 22, marginBottom: 22, padding: 18, borderRadius: 18, background: 'linear-gradient(135deg,#f8fafc 0%,#f4f7ff 100%)', border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 17, fontWeight: 900, color: '#202b42' }}>استهلاك مساحة المشروع</div>
          <div style={{ marginTop: 4, color: '#64748b', fontSize: 12 }}>متابعة استخدام قاعدة البيانات والتخزين والمشاركين لهذا الأسبوع</div>
        </div>
        <button type="button" onClick={refresh} disabled={loading} style={{ border: 0, borderRadius: 11, padding: '10px 15px', background: loading ? '#94a3b8' : '#4f46e5', color: '#fff', fontWeight: 800, cursor: loading ? 'wait' : 'pointer' }}>
          {loading ? 'جاري التحديث…' : '↻ تحديث الإحصائيات'}
        </button>
      </div>

      {error && <div role="alert" style={{ padding: 12, borderRadius: 11, background: '#fff1f2', border: '1px solid #fecdd3', color: '#be123c', fontSize: 13, fontWeight: 700, marginBottom: 14 }}>{error}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))', gap: 13 }}>
        <UsageCard title="قاعدة البيانات" icon="🗄️" usedBytes={data?.database?.usedBytes} quotaBytes={DATABASE_QUOTA} color="#6366f1" note="الحصة المرجعية المعروضة: 500 MB." />
        <UsageCard title="مساحة Storage" icon="📦" usedBytes={data?.storage?.usedBytes} quotaBytes={STORAGE_QUOTA} color="#0d9488" note="الحجم محسوب من أحجام الملفات المسجلة في التخزين؛ وقد يختلف قليلًا عن رقم الفوترة الرسمي." />
        <section style={{ background: '#fff', border: '1px solid #e8eaf0', borderRadius: 16, padding: 18, minWidth: 0, boxShadow: '0 5px 18px rgba(15,23,42,.045)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', background: '#fef3c7', fontSize: 20 }}>🎟️</div>
            <div style={{ fontWeight: 900, color: '#243047', fontSize: 15 }}>المشاركون هذا الأسبوع</div>
          </div>
          <div style={{ fontSize: 34, fontWeight: 900, color: '#b45309', marginTop: 15 }}>{data?.weeklyParticipants ?? (loading ? '…' : '—')}</div>
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 5 }}>أسماء فريدة مسجلة في دورة الجمعة الحالية</div>
          {data?.weekKey && <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 9 }}>دورة السحب: {new Date(`${data.weekKey}T00:00:00`).toLocaleDateString('ar-YE')}</div>}
        </section>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginTop: 13, fontSize: 11, color: '#8792a5' }}>
        <span>آخر تحديث: {updatedAt}</span>
        <span>الأرقام تُجلب مباشرة عند فتح اللوحة أو الضغط على التحديث.</span>
      </div>
    </section>
  );
}
