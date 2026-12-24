'use client';

import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';

const ERRORS = {
  'bridge offline':
    'الجسر غير متصل. تأكد أن هاتف Termux شغّال وأن النفق يعمل.',
  'bridge unreachable':
    'تعذّر الوصول إلى الجسر. تأكد من رابط BRIDGE_URL ومن الإنترنت على الهاتف.',
  'bridge not configured':
    'لم يتم ضبط BRIDGE_URL و BRIDGE_KEY في إعدادات Vercel.',
  unauthorized:
    'المفتاح BRIDGE_KEY في Vercel لا يطابق مفتاح الجسر على الهاتف.',
};

function arabicError(message) {
  return ERRORS[message] ?? message ?? 'حدث خطأ غير معروف.';
}

async function callBridge(path, options = {}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
  }

  const res = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(options.headers ?? {}),
    },
    cache: 'no-store',
  });

  let data = null;

  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    throw new Error(data?.error ?? `خطأ ${res.status}`);
  }

  return data;
}

export default function MikrotikPage() {
  const { profile, loading } = useProfile('admin');

  const [conn, setConn] = useState({
    state: 'checking',
    message: '',
    at: null,
  });

  const [card, setCard] = useState('');
  const [looking, setLooking] = useState(false);
  const [result, setResult] = useState(null);
  const [lookupError, setLookupError] = useState('');

  // إحصائيات مباشرة من MikroTik User Manager
  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [statsUpdatedAt, setStatsUpdatedAt] = useState(null);

  const checkConnection = useCallback(async () => {
    setConn((c) => ({
      ...c,
      state: 'checking',
    }));

    try {
      await callBridge('/api/bridge/status?card=pingcheck');

      setConn({
        state: 'ok',
        message: '',
        at: new Date(),
      });
    } catch (e) {
      setConn({
        state: 'down',
        message: arabicError(e.message),
        at: new Date(),
      });
    }
  }, []);

  useEffect(() => {
    if (!profile) return undefined;

    checkConnection();

    const timer = setInterval(checkConnection, 1800000);

    return () => clearInterval(timer);
  }, [profile, checkConnection]);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    setStatsError('');

    try {
      const data = await callBridge('/api/bridge/stats');
      setStats(data);
      setStatsUpdatedAt(new Date());
    } catch (err) {
      setStatsError(arabicError(err.message));
    } finally {
      setStatsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!profile) return undefined;

    loadStats();
    const timer = setInterval(loadStats, 1800000);
    return () => clearInterval(timer);
  }, [profile, loadStats]);

  async function lookup(e) {
    e.preventDefault();

    const code = card.trim();

    setResult(null);
    setLookupError('');

    if (!/^[A-Za-z0-9]{3,20}$/.test(code)) {
      setLookupError(
        'رقم الكرت يجب أن يكون أرقاماً أو حروفاً إنجليزية فقط (من 3 إلى 20 خانة).'
      );
      return;
    }

    setLooking(true);

    try {
      const data = await callBridge(
        '/api/bridge/status?card=' + encodeURIComponent(code)
      );

      setResult(data);
    } catch (err) {
      setLookupError(arabicError(err.message));
    } finally {
      setLooking(false);
    }
  }

  if (loading || !profile) return null;

  const pillClass =
    conn.state === 'ok'
      ? 'green'
      : conn.state === 'down'
      ? 'red'
      : 'amber';

  const pillText =
    conn.state === 'ok'
      ? 'متصل بالراوتر'
      : conn.state === 'down'
      ? 'الجسر غير متصل'
      : 'جاري الفحص...';

  const used = result && result.found
    ? result.used === true
    : false;

  return (
    <div className="app">
      <Sidebar role="admin" active="/admin/mikrotik" name={profile.full_name} />

      <main className="main mk-main" dir="rtl">
        <section className="mk-hero">
          <div className="mk-hero-content">
            <span className="mk-eyebrow">لوحة إدارة الشبكة</span>
            <h1>إدارة MikroTik</h1>
            <p>مراقبة User Manager وفحص بيانات كرت محدد من مكان واحد.</p>
          </div>
          <div className="mk-hero-status">
            <span className={`mk-status-dot ${conn.state}`} />
            <span>{pillText}</span>
            <small>{conn.at ? conn.at.toLocaleTimeString('ar') : 'بانتظار الفحص'}</small>
          </div>
        </section>

        {conn.state === 'down' && (
          <div className="mk-alert mk-alert-error">{conn.message}</div>
        )}

        <section className="mk-connection">
          <div className="mk-connection-copy">
            <span className="mk-icon">⌁</span>
            <div>
              <strong>اتصال الراوتر</strong>
              <p>{conn.state === 'ok' ? 'الاتصال يعمل ويمكن جلب البيانات المباشرة.' : conn.state === 'down' ? 'تعذر الوصول إلى الجسر، تحقق من الهاتف والنفق.' : 'يتم التحقق من الاتصال بالراوتر...'}</p>
            </div>
          </div>
          <button type="button" className="mk-outline-btn" onClick={checkConnection} disabled={conn.state === 'checking'}>
            {conn.state === 'checking' ? 'جارٍ الفحص...' : 'إعادة فحص الاتصال'}
          </button>
        </section>

        <section className="mk-section">
          <div className="mk-section-head">
            <div>
              <span className="mk-kicker">نظرة عامة</span>
              <h2>إحصائيات الشبكة</h2>
              <p>أرقام مباشرة من MikroTik User Manager</p>
            </div>
            <button type="button" className="mk-refresh-btn" onClick={loadStats} disabled={statsLoading}>
              <span className={statsLoading ? 'mk-spin' : ''}>↻</span>
              {statsLoading ? 'جارٍ التحديث' : 'تحديث الآن'}
            </button>
          </div>

          {statsError && <div className="mk-alert mk-alert-error">{statsError}</div>}
          {!stats && !statsError && <div className="mk-loading">جارٍ تحميل الإحصائيات من User Manager...</div>}

          {stats && (
            <>
              <div className="mk-stats-grid">
                <article className="mk-stat-card mk-stat-primary">
                  <span className="mk-stat-icon">▦</span>
                  <span className="mk-stat-label">إجمالي الكروت</span>
                  <strong>{stats.totalCards === null || stats.totalCards === undefined ? '—' : Number(stats.totalCards).toLocaleString('en-US')}</strong>
                  <small>كل الكروت المسجلة</small>
                </article>
                <article className="mk-stat-card">
                  <span className="mk-stat-icon">✓</span>
                  <span className="mk-stat-label">الكروت المستخدمة</span>
                  <strong>{stats.used === null || stats.used === undefined ? '—' : Number(stats.used).toLocaleString('en-US')}</strong>
                  <small>سبق استخدامها</small>
                </article>
                <article className="mk-stat-card">
                  <span className="mk-stat-icon">○</span>
                  <span className="mk-stat-label">الكروت الجديدة</span>
                  <strong>{stats.unused === null || stats.unused === undefined ? '—' : Number(stats.unused).toLocaleString('en-US')}</strong>
                  <small>لم يبدأ استخدامها</small>
                </article>
                <article className="mk-stat-card">
                  <span className="mk-stat-icon">⌁</span>
                  <span className="mk-stat-label">الجلسات النشطة</span>
                  <strong>{stats.activeSessions === null || stats.activeSessions === undefined ? '—' : Number(stats.activeSessions).toLocaleString('en-US')}</strong>
                  <small>اتصالات نشطة حالياً</small>
                </article>
              </div>

              <div className="mk-note">
                <span>ⓘ</span>
                <p>الكروت المنتهية أو المستهلكة بالكامل لم يتم احتسابها بعد. سنضيفها بعد التحقق من حقول الصلاحية والاستهلاك الفعلية حتى لا تظهر أرقام غير دقيقة.</p>
              </div>
              <div className="mk-updated">
                <span>آخر تحديث: {statsUpdatedAt ? statsUpdatedAt.toLocaleTimeString('ar') : '—'}</span>
                <span>تحديث تلقائي كل 30 دقيقة</span>
              </div>
            </>
          )}
        </section>

        <section className="mk-search-panel">
          <div className="mk-section-head">
            <div>
              <span className="mk-kicker">إدارة كرت منفرد</span>
              <h2>البحث عن كرت</h2>
              <p>أدخل رقم كرت واحد لعرض معلوماته من الراوتر.</p>
            </div>
            <span className="mk-search-symbol">⌕</span>
          </div>

          <form className="mk-search-form" onSubmit={lookup}>
            <label htmlFor="mikrotik-card-number">رقم الكرت</label>
            <div className="mk-search-row">
              <input
                id="mikrotik-card-number"
                value={card}
                onChange={(e) => setCard(e.target.value)}
                placeholder="أدخل رقم الكرت هنا"
                dir="ltr"
                inputMode="text"
                autoComplete="off"
              />
              <button type="submit" className="mk-search-btn" disabled={looking}>
                {looking ? 'جارٍ البحث...' : 'بحث عن الكرت'}
              </button>
            </div>
          </form>

          {lookupError && <div className="mk-alert mk-alert-error">{lookupError}</div>}
          {result && !result.found && (
            <div className="mk-alert mk-alert-warning">لم يتم العثور على هذا الكرت في MikroTik User Manager.</div>
          )}

          {result && result.found && (
            <div className="mk-result">
              <div className="mk-result-head">
                <div>
                  <span className="mk-kicker">نتيجة البحث</span>
                  <h3 className="mono" dir="ltr">{result.username}</h3>
                </div>
                <span className={`mk-result-badge ${result.disabled ? 'is-disabled' : used ? 'is-used' : 'is-new'}`}>
                  {result.disabled ? 'معطّل' : used ? 'مستخدم' : 'جديد'}
                </span>
              </div>
              <div className="mk-detail-grid">
                <div className="mk-detail">
                  <span>الباقة الحالية</span>
                  <strong dir="ltr">{result.profile ?? 'غير متاح'}</strong>
                </div>
                <div className="mk-detail">
                  <span>حالة الاتصال الفعلية</span>
                  <strong className={result.active ? 'mk-live-value' : ''}>
                    {result.active ? 'متصل الآن' : 'غير متصل حالياً'}
                  </strong>
                </div>
                <div className="mk-detail">
                  <span>الجلسات النشطة لهذا الكرت</span>
                  <strong>{result.activeSessions === null || result.activeSessions === undefined ? 'غير متاح' : Number(result.activeSessions).toLocaleString('en-US')}</strong>
                </div>
                <div className="mk-detail">
                  <span>إجمالي سجلات الجلسات</span>
                  <strong>{result.sessionCount === null || result.sessionCount === undefined ? 'غير متاح' : Number(result.sessionCount).toLocaleString('en-US')}</strong>
                </div>
                <div className="mk-detail">
                  <span>حالة التعطيل</span>
                  <strong>{result.disabled ? 'معطّل' : 'غير معطّل'}</strong>
                </div>
                <div className="mk-detail">
                  <span>آخر استخدام</span>
                  <strong dir="ltr">{result.lastSeen === 'never' ? 'لم يُستخدم بعد' : result.lastSeen ?? 'غير متاح'}</strong>
                </div>
              </div>
              <div className="mk-note mk-note-muted">
                <span>ⓘ</span>
                <p>تفاصيل الاستهلاك والرفع والتنزيل والتعديل والحذف ستظهر بعد التحقق من البيانات والأوامر المدعومة في إصدار الراوتر.</p>
              </div>
            </div>
          )}
        </section>

        <footer className="mk-footer">تتم مزامنة البيانات من الراوتر مباشرة، ولا يتم تعديل أي كرت بمجرد البحث عنه.</footer>
      </main>

      <style jsx>{`
        .mk-main{max-width:1180px;padding:28px 30px 42px;color:#102a2a}
        .mk-hero{display:flex;align-items:center;justify-content:space-between;gap:22px;padding:27px 30px;margin-bottom:18px;border-radius:22px;background:linear-gradient(120deg,#062e2b 0%,#0f766e 62%,#159b83 100%);color:#fff;box-shadow:0 16px 34px rgba(6,46,43,.16)}
        .mk-eyebrow,.mk-kicker{display:block;font-size:11px;font-weight:800;letter-spacing:.4px;color:#83d8c7;margin-bottom:7px}
        .mk-hero h1{font-size:27px;font-weight:900;margin:0 0 7px;color:#fff}
        .mk-hero p{margin:0;color:#d3eee8;font-size:13px;line-height:1.8}
        .mk-hero-status{display:flex;align-items:center;gap:9px;flex-wrap:wrap;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);padding:11px 14px;border-radius:14px;font-size:12px;font-weight:800;white-space:nowrap}
        .mk-hero-status small{width:100%;padding-right:17px;color:#c6e8e1;font-size:10px;font-weight:500}
        .mk-status-dot{width:9px;height:9px;border-radius:50%;background:#fbbf24;box-shadow:0 0 0 4px rgba(255,255,255,.1)}
        .mk-status-dot.ok{background:#4ade80}.mk-status-dot.down{background:#fb7185}
        .mk-connection{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 19px;margin-bottom:28px;border:1px solid #dceae6;border-radius:17px;background:#fff;box-shadow:0 8px 22px rgba(15,65,59,.05)}
        .mk-connection-copy{display:flex;align-items:center;gap:12px}.mk-icon{display:grid;place-items:center;width:39px;height:39px;border-radius:12px;background:#e8f7f2;color:#0f766e;font-size:24px;font-weight:900}
        .mk-connection strong{display:block;font-size:13px}.mk-connection p{margin:4px 0 0;color:#718783;font-size:11px}
        .mk-outline-btn,.mk-refresh-btn{border:1px solid #cce5dd;background:#f4fbf8;color:#087d6c;border-radius:11px;padding:10px 14px;font-family:inherit;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}
        .mk-outline-btn:disabled,.mk-refresh-btn:disabled,.mk-search-btn:disabled{opacity:.6;cursor:wait}
        .mk-section{margin-bottom:28px}
        .mk-section-head{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:16px}
        .mk-section-head h2{margin:0;color:#102f2c;font-size:19px;font-weight:900}
        .mk-section-head p{margin:5px 0 0;color:#78908b;font-size:12px}
        .mk-section-head .mk-kicker{color:#0c9b83}
        .mk-refresh-btn{display:flex;align-items:center;gap:7px}
        .mk-refresh-btn span{font-size:18px;line-height:12px}
        .mk-spin{animation:mkspin 1s linear infinite}
        @keyframes mkspin{to{transform:rotate(360deg)}}
        .mk-stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:13px}
        .mk-stat-card{position:relative;overflow:hidden;min-width:0;padding:18px;border:1px solid #e1ece8;border-radius:17px;background:#fff;box-shadow:0 8px 24px rgba(15,65,59,.045)}
        .mk-stat-card:after{content:'';position:absolute;top:0;right:0;width:4px;height:100%;background:#20b58e}
        .mk-stat-primary{background:linear-gradient(145deg,#0a554d,#0e8071);border-color:#0e8071;color:#fff}
        .mk-stat-primary:after{background:#69e2bf}
        .mk-stat-icon{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:#e8f7f2;color:#0b8a76;font-size:18px;margin-bottom:13px}
        .mk-stat-primary .mk-stat-icon{background:rgba(255,255,255,.15);color:#fff}
        .mk-stat-label{display:block;color:#728983;font-size:11px;font-weight:700}
        .mk-stat-primary .mk-stat-label{color:#d1eee7}
        .mk-stat-card strong{display:block;margin:5px 0;font-size:29px;font-weight:900;line-height:1.2;direction:ltr;text-align:right}
        .mk-stat-card small{display:block;color:#9aaca7;font-size:10px}
        .mk-stat-primary small{color:#b8e3d9}
        .mk-note{display:flex;align-items:flex-start;gap:9px;padding:12px 14px;margin-top:15px;border:1px solid #f4e5b3;border-radius:13px;background:#fffaf0;color:#916b1c;font-size:11px;line-height:1.8}
        .mk-note span{font-size:15px;font-weight:900}.mk-note p{margin:0}
        .mk-note-muted{background:#f4faf8;border-color:#e0eee9;color:#718781}
        .mk-updated{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px;color:#91a39e;font-size:10px}
        .mk-search-panel{padding:23px;border:1px solid #deebe6;border-radius:20px;background:#fff;box-shadow:0 12px 30px rgba(15,65,59,.06)}
        .mk-search-symbol{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:#e9f8f3;color:#0b8c77;font-size:29px}
        .mk-search-form{padding:16px;border-radius:15px;background:#f6faf8}
        .mk-search-form label{display:block;margin-bottom:8px;color:#55716a;font-size:11px;font-weight:800}
        .mk-search-row{display:flex;gap:10px}
        .mk-search-row input{flex:1;min-width:0;height:46px;padding:0 14px;border:1px solid #d9e8e2;border-radius:11px;background:#fff;color:#123b35;font-family:inherit;font-size:14px;outline:none}
        .mk-search-row input:focus{border-color:#16a58b;box-shadow:0 0 0 3px rgba(22,165,139,.1)}
        .mk-search-btn{min-width:145px;padding:0 18px;border:0;border-radius:11px;background:linear-gradient(120deg,#0f766e,#16a982);color:#fff;font-family:inherit;font-size:12px;font-weight:900;cursor:pointer}
        .mk-alert{padding:12px 14px;margin-top:14px;border-radius:12px;font-size:12px;line-height:1.8}
        .mk-alert-error{background:#fff1f2;border:1px solid #fecdd3;color:#be123c}
        .mk-alert-warning{background:#fffbeb;border:1px solid #fde68a;color:#a16207}
        .mk-loading{padding:22px;text-align:center;color:#7d918b;font-size:12px}
        .mk-result{margin-top:18px;padding:18px;border:1px solid #dcebe5;border-radius:16px;background:#fcfefd}
        .mk-result-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid #e5efeb}
        .mk-result-head h3{margin:0;font-size:19px;color:#123b35}
        .mk-result-badge{padding:6px 12px;border-radius:30px;font-size:11px;font-weight:900}
        .is-new{background:#dcfce7;color:#15803d}.is-used{background:#fef3c7;color:#a16207}.is-disabled{background:#ffe4e6;color:#be123c}
        .mk-detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}
        .mk-detail{padding:13px;border:1px solid #e7efeb;border-radius:12px;background:#fff;min-width:0}
        .mk-detail span{display:block;margin-bottom:6px;color:#80948e;font-size:10px}
        .mk-detail strong{display:block;color:#23453f;font-size:12px;overflow-wrap:anywhere}
        .mk-detail strong.mk-live-value{color:#07845f}
        .mk-footer{padding:18px 4px;text-align:center;color:#9aaba6;font-size:10px}
        @media(max-width:900px){.mk-main{padding:22px 18px 34px}.mk-stats-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
        @media(max-width:560px){.mk-main{padding:16px 13px 28px}.mk-hero{align-items:flex-start;flex-direction:column;padding:21px;border-radius:18px}.mk-hero h1{font-size:23px}.mk-hero-status{width:100%;white-space:normal}.mk-connection{align-items:flex-start;flex-direction:column}.mk-outline-btn{width:100%}.mk-section-head{align-items:flex-start}.mk-section-head h2{font-size:17px}.mk-stats-grid{gap:9px}.mk-stat-card{padding:14px}.mk-stat-card strong{font-size:24px}.mk-stat-card small{font-size:9px}.mk-search-panel{padding:16px}.mk-search-row{flex-direction:column}.mk-search-btn{height:45px;width:100%}.mk-detail-grid{grid-template-columns:1fr}.mk-updated{flex-direction:column}}
      `}</style>
    </div>
  );
}
