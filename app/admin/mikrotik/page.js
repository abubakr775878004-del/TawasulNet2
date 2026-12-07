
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

async function callBridge(path) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
  }

  const res = await fetch(path, {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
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

    const timer = setInterval(checkConnection, 60000);

    return () => clearInterval(timer);
  }, [profile, checkConnection]);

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
      <Sidebar
        role="admin"
        active="/admin/mikrotik"
        name={profile.full_name}
      />

      <div className="main">
        <h1>ميكروتك</h1>

        <p className="greet" style={{ marginBottom: 20 }}>
          الربط مع الراوتر عبر الجسر — هذه الصفحة للقراءة فقط حالياً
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
              {' — يُعاد الفحص تلقائياً كل دقيقة'}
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

        {/* فحص حالة كرت - قراءة فقط */}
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
      </div>
    </div>
  );
}
