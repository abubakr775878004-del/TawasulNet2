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

  // بيانات إنشاء الكروت
  const [createCount, setCreateCount] = useState('1');
  const [createLength, setCreateLength] = useState('7');
  const [createPrefix, setCreatePrefix] = useState('6');
  const [createProfile, setCreateProfile] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createResult, setCreateResult] = useState(null);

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

  async function createCards(e) {
    e.preventDefault();

    setCreateError('');
    setCreateResult(null);

    const count = Number(createCount);
    const length = Number(createLength);
    const prefix = createPrefix.trim();
    const profileName = createProfile.trim();

    if (!Number.isInteger(count) || count < 1 || count > 500) {
      setCreateError('عدد الكروت يجب أن يكون من 1 إلى 500.');
      return;
    }

    if (!Number.isInteger(length) || length < 4 || length > 32) {
      setCreateError('طول الكرت يجب أن يكون من 4 إلى 32 خانة.');
      return;
    }

    if (prefix.length > length || !/^[0-9]*$/.test(prefix)) {
      setCreateError('البادئة يجب أن تكون أرقاماً فقط وألا تتجاوز طول الكرت.');
      return;
    }

    if (!profileName) {
      setCreateError('اكتب اسم الباقة الموجودة في MikroTik.');
      return;
    }

    if (conn.state !== 'ok') {
      setCreateError('الجسر غير متصل. افحص الاتصال أولاً.');
      return;
    }

    setCreating(true);

    try {
      const data = await callBridge('/api/bridge/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          count,
          length,
          prefix,
          type: 'digits',
          profile: profileName,
        }),
      });

      if (!Array.isArray(data?.created)) {
        throw new Error('استجابة إنشاء الكروت غير متوقعة.');
      }

      setCreateResult(data);
    } catch (err) {
      setCreateError(arabicError(err.message));
    } finally {
      setCreating(false);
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
      <Sidebar
        role="admin"
        active="/admin/mikrotik"
        name={profile.full_name}
      />

      <div className="main">
        <h1>ميكروتك</h1>

        <p className="greet" style={{ marginBottom: 20 }}>
          الربط مع الراوتر وإدارة إنشاء وفحص الكروت
        </p>

        {/* حالة الاتصال */}
        <div className="panel">
          <div className="panel-head">
            <h3>حالة الاتصال</h3>

            <span className={`pill ${pillClass}`}>
              {pillText}
            </span>
          </div>

          {conn.state === 'down' && (
            <div className="error-note">
              {conn.message}
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <span className="muted">
              {conn.at
                ? `آخر فحص: ${conn.at.toLocaleTimeString('ar')}`
                : 'لم يتم الفحص بعد'}
              {' — يُعاد الفحص تلقائياً كل 30 دقيقة'}
            </span>

            <button
              type="button"
              className="btn-sm btn-approve"
              onClick={checkConnection}
              disabled={conn.state === 'checking'}
            >
              فحص الاتصال
            </button>
          </div>
        </div>

        {/* إحصائيات مباشرة من MikroTik */}
        <div className="panel">
          <div className="panel-head">
            <h3>إحصائيات MikroTik المباشرة</h3>
            <button
              type="button"
              className="btn-sm btn-approve"
              onClick={loadStats}
              disabled={statsLoading}
            >
              {statsLoading ? 'جاري التحديث...' : 'تحديث الإحصائيات'}
            </button>
          </div>

          {statsError && (
            <div className="error-note">{statsError}</div>
          )}

          {!stats && !statsError && (
            <p className="muted">جاري تحميل الإحصائيات من User Manager...</p>
          )}

          {stats && (
            <>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                gap: 12,
                marginTop: 12,
              }}>
                {[
                  ['إجمالي الكروت', stats.totalCards],
                  ['الكروت المستخدمة', stats.used],
                  ['الكروت غير المستخدمة', stats.unused],
                  ['الجلسات النشطة', stats.activeSessions],
                ].map(([label, value]) => (
                  <div key={label} style={{
                    border: '1px solid var(--border, #e5e7eb)',
                    borderRadius: 12,
                    padding: 14,
                    minWidth: 0,
                  }}>
                    <div className="muted" style={{ marginBottom: 8 }}>{label}</div>
                    <strong style={{ fontSize: 25, direction: 'ltr', display: 'block' }}>
                      {value === null || value === undefined ? 'غير متاح' : Number(value).toLocaleString('en-US')}
                    </strong>
                  </div>
                ))}
              </div>

              <div className="pending-note" style={{ marginTop: 14 }}>
                الكروت المنتهية أو المستهلكة بالكامل: لم يتم احتسابها بعد؛ نحتاج أولاً إلى التحقق من حقول الصلاحية والاستهلاك الفعلية في User Manager حتى لا تظهر أرقام غير دقيقة.
              </div>

              <p className="muted" style={{ marginTop: 12 }}>
                {statsUpdatedAt
                  ? `آخر تحديث: ${statsUpdatedAt.toLocaleTimeString('ar')}`
                  : 'لم يتم التحديث بعد'}
                {' — تحديث تلقائي كل 30 دقيقة'}
              </p>
            </>
          )}
        </div>

        {/* فحص حالة كرت */}
        <div className="panel">
          <div className="panel-head">
            <h3>فحص حالة كرت</h3>
          </div>

          <form onSubmit={lookup}>
            <div className="field">
              <label>رقم الكرت</label>

              <input
                value={card}
                onChange={(e) => setCard(e.target.value)}
                placeholder="مثال: 7458446"
                dir="ltr"
                inputMode="text"
                autoComplete="off"
              />
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={looking}
            >
              {looking ? 'جاري الفحص...' : 'فحص'}
            </button>
          </form>

          {lookupError && (
            <div
              className="error-note"
              style={{ marginTop: 16 }}
            >
              {lookupError}
            </div>
          )}

          {result && !result.found && (
            <div className="pending-note">
              هذا الكرت غير موجود في الراوتر (User Manager).
            </div>
          )}

          {result && result.found && (
            <div style={{ marginTop: 18 }}>
              <table>
                <tbody>
                  <tr>
                    <td>رقم الكرت</td>
                    <td className="mono" dir="ltr">
                      {result.username}
                    </td>
                  </tr>

                  <tr>
                    <td>الباقة (Profile)</td>
                    <td dir="ltr">
                      {result.profile ?? '—'}
                    </td>
                  </tr>

                  <tr>
                    <td>هل استُخدم؟</td>
                    <td>
                      <span
                        className={`pill ${used ? 'amber' : 'green'}`}
                      >
                        {used ? 'مستخدم' : 'جديد — لم يُستخدم'}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td>متصل الآن</td>
                    <td>
                      {result.active ? 'نعم' : 'لا'}
                    </td>
                  </tr>

                  <tr>
                    <td>معطّل</td>
                    <td>
                      <span
                        className={`pill ${
                          result.disabled ? 'red' : 'green'
                        }`}
                      >
                        {result.disabled ? 'معطّل' : 'غير معطّل'}
                      </span>
                    </td>
                  </tr>

                  <tr>
                    <td>آخر ظهور</td>
                    <td dir="ltr">
                      {result.lastSeen === 'never'
                        ? 'لم يُستخدم بعد'
                        : result.lastSeen ?? '—'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* إنشاء كروت جديدة */}
        <div className="panel">
          <div className="panel-head">
            <h3>إنشاء كروت جديدة في MikroTik</h3>
          </div>

          <form onSubmit={createCards}>
            <div className="field">
              <label>عدد الكروت</label>
              <input
                type="number"
                min="1"
                max="500"
                value={createCount}
                onChange={(e) => setCreateCount(e.target.value)}
                dir="ltr"
                inputMode="numeric"
              />
            </div>

            <div className="field">
              <label>طول رقم الكرت</label>
              <input
                type="number"
                min="4"
                max="32"
                value={createLength}
                onChange={(e) => setCreateLength(e.target.value)}
                dir="ltr"
                inputMode="numeric"
              />
            </div>

            <div className="field">
              <label>بادئة الكرت</label>
              <input
                value={createPrefix}
                onChange={(e) => setCreatePrefix(e.target.value)}
                placeholder="مثال: 6"
                dir="ltr"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>

            <div className="field">
              <label>اسم الباقة في MikroTik (Profile)</label>
              <input
                value={createProfile}
                onChange={(e) => setCreateProfile(e.target.value)}
                placeholder="مثال: new 1g-3d-300r"
                dir="ltr"
                autoComplete="off"
              />
            </div>

            <div className="muted" style={{ marginBottom: 14 }}>
              نوع الكروت: أرقام فقط. اكتب اسم الباقة مطابقاً للاسم الموجود في User Manager.
            </div>

            <button
              type="submit"
              className="btn-primary"
              disabled={creating || conn.state !== 'ok'}
            >
              {creating ? 'جاري إنشاء الكروت...' : 'إنشاء الكروت'}
            </button>
          </form>

          {createError && (
            <div
              className="error-note"
              style={{ marginTop: 16 }}
            >
              {createError}
            </div>
          )}

          {createResult && (
            <div style={{ marginTop: 18 }}>
              <div className="pending-note">
                تم إنشاء {createResult.created.length} كرت في MikroTik بنجاح.
              </div>

              <div className="field" style={{ marginTop: 14 }}>
                <label>أرقام الكروت التي تم إنشاؤها</label>

                <textarea
                  readOnly
                  value={createResult.created.join('\n')}
                  rows={Math.min(
                    Math.max(createResult.created.length, 3),
                    12
                  )}
                  dir="ltr"
                  style={{
                    width: '100%',
                    fontFamily: 'monospace',
                    resize: 'vertical',
                  }}
                />
              </div>

              <button
                type="button"
                className="btn-sm btn-approve"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(
                      createResult.created.join('\n')
                    );
                  }
                }}
              >
                نسخ أرقام الكروت
              </button>

              <p className="muted" style={{ marginTop: 12 }}>
                هذه الكروت موجودة في MikroTik فقط حالياً، ولم تُضف بعد إلى مخزون الموقع.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
