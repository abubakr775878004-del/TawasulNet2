
'use client';

import { useCallback, useEffect, useState } from 'react';
import Sidebar from '../../../../components/Sidebar';
import { useProfile } from '../../../../lib/useProfile';
import { supabase } from '../../../../lib/supabase';

const EXCLUDED_PHONE_NUMBERS = new Set(['775878004']);
const PRICE_WORDS = [
  'السعر', 'سعر', 'ريال', 'ريال يمني', 'yemen', 'yer', 'price',
];
const NETWORK_WORDS = [
  'شبكة', 'تواصل', 'الاحباب', 'الأحباب', 'خدمات',
  'الإنترنت', 'الانترنت', 'internet', 'network',
];
const MIKROTIK_PROFILES = [
  'new 700m-1d-200r',
  'new 1g-3d-300r',
  'new 2g-5d-500r',
  'new 4g-10d-1000r',
  'new 12g-30d-3000r',
  'new 20g-30d-5000r',
  'new 30g-30d-7000r',
  '1Day_500',
  'شهر مفتوح',
  'hour-1',
  'new20',
  '500-1Day',
];

const MIN_CODE_LENGTH = 4;
const MAX_CODE_LENGTH = 80;

function normalizeDigits(value) {
  if (!value) return '';
  return String(value)
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

function normalizeText(text) {
  return normalizeDigits(text)
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .trim();
}

function cleanCode(value) {
  if (!value) return '';
  return String(value)
    .trim()
    .replace(/^[\s"'`()[\]{}<>]+/, '')
    .replace(/[\s"'`()[\]{}<>.,:;]+$/, '')
    .trim();
}

function isValidCodeFormat(value) {
  const code = cleanCode(value);
  if (!code) return false;
  if (code.length < MIN_CODE_LENGTH || code.length > MAX_CODE_LENGTH) {
    return false;
  }
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return false;
  if (!/\d/.test(code)) return false;
  return true;
}

function isPhoneNumber(value) {
  const number = normalizeDigits(value).replace(/\D/g, '');
  if (!number) return false;
  if (EXCLUDED_PHONE_NUMBERS.has(number)) return true;
  if (/^7\d{8}$/.test(number)) return true;
  if (/^07\d{8}$/.test(number)) return true;
  return false;
}

function isPriceNumber(value, ctx = '') {
  const number = normalizeDigits(value).replace(/\D/g, '');
  if (!number) return false;
  if (/^\d{1,4}$/.test(number)) return true;

  const context = String(ctx).toLowerCase();
  return PRICE_WORDS.some((word) =>
    context.includes(word.toLowerCase())
  );
}

function isNetworkNumber(value, ctx = '') {
  const number = normalizeDigits(value).replace(/\D/g, '');
  if (!number) return false;
  return EXCLUDED_PHONE_NUMBERS.has(number);
}

function addCode(code, set) {
  const cleaned = cleanCode(code);
  if (!isValidCodeFormat(cleaned)) return;
  if (isPhoneNumber(cleaned)) return;
  set.add(cleaned);
}

function extractByNetworkPattern(text, set) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    const isNetworkLine = NETWORK_WORDS.some((word) =>
      lines[i].toLowerCase().includes(word.toLowerCase())
    );

    if (!isNetworkLine) continue;

    for (let j = i + 1; j <= Math.min(i + 3, lines.length - 1); j++) {
      const line = lines[j];

      if (
        PRICE_WORDS.some((word) =>
          line.toLowerCase().includes(word.toLowerCase())
        )
      ) {
        break;
      }

      const candidates = line.match(/[A-Za-z0-9_-]{4,80}/g) || [];

      for (const candidate of candidates) {
        const cleaned = cleanCode(candidate);

        if (!isValidCodeFormat(cleaned)) continue;
        if (isPhoneNumber(cleaned)) continue;
        if (isPriceNumber(cleaned, line)) continue;

        addCode(cleaned, set);
      }
    }
  }
}

function extractNumeric(text, set) {
  const regex = /\b\d{4,80}\b/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    const raw = match[0];
    const index = match.index;
    const number = normalizeDigits(raw);

    if (isPhoneNumber(number)) continue;
    if (number.length <= 4) continue;

    const start = Math.max(0, index - 50);
    const end = Math.min(text.length, index + raw.length + 50);
    const context = text.slice(start, end);

    if (isPriceNumber(number, context)) continue;
    if (isNetworkNumber(number, context)) continue;

    addCode(number, set);
  }
}

function extractAlphaNumeric(text, set) {
  const matches = text.match(/\b[A-Za-z][A-Za-z0-9_-]{3,79}\b/g) || [];
  const ignored = new Set([
    'price', 'network', 'internet', 'card', 'real', 'yer', 'tawasul',
  ]);

  for (const match of matches) {
    const cleaned = cleanCode(match);

    if (!isValidCodeFormat(cleaned)) continue;
    if (ignored.has(cleaned.toLowerCase())) continue;
    if (isPhoneNumber(cleaned)) continue;

    addCode(cleaned, set);
  }
}

function finalFilter(codes) {
  return codes.filter((code) => {
    const cleaned = cleanCode(code);

    if (!isValidCodeFormat(cleaned)) return false;
    if (isPhoneNumber(cleaned)) return false;
    if (/^\d{1,4}$/.test(cleaned)) return false;
    if (EXCLUDED_PHONE_NUMBERS.has(cleaned)) return false;

    return true;
  });
}

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return date.toLocaleString('ar-YE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function parseRpcResult(data) {
  if (typeof data === 'string') {
    try {
      return JSON.parse(data);
    } catch {
      return { message: data };
    }
  }

  return data || {};
}

export default function ImportPdfPage() {
  const { profile, loading } = useProfile('admin');

  const [file, setFile] = useState(null);
  const [codes, setCodes] = useState([]);
  const [packageId, setPackageId] = useState('');
  const [packages, setPackages] = useState([]);

  const [error, setError] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');

  const [batches, setBatches] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');

  const [expandedBatchId, setExpandedBatchId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [mkCount, setMkCount] = useState('1');
  const [mkLength, setMkLength] = useState('8');
  const [mkPrefix, setMkPrefix] = useState('');
  const [mkType, setMkType] = useState('digits');
  const [mkProfile, setMkProfile] = useState(MIKROTIK_PROFILES[0]);
  const [mkBusy, setMkBusy] = useState(false);
  const [mkError, setMkError] = useState('');
  const [mkResult, setMkResult] = useState(null);
  const [mkBatches, setMkBatches] = useState([]);
  const [mkHistoryLoading, setMkHistoryLoading] = useState(true);
  const [mkHistoryError, setMkHistoryError] = useState('');
  const [mkPackageSelections, setMkPackageSelections] = useState({});
  const [mkActionBusy, setMkActionBusy] = useState('');
  const [mkDeleteTarget, setMkDeleteTarget] = useState(null);
  const [mkDeleteBusy, setMkDeleteBusy] = useState(false);
  const [mkConnectionState, setMkConnectionState] = useState('checking');
  const [mkConnectionMessage, setMkConnectionMessage] = useState('');
  const [mkConnectionCheckedAt, setMkConnectionCheckedAt] = useState(null);

  const checkMikrotikConnection = useCallback(async () => {
    setMkConnectionState('checking');
    setMkConnectionMessage('جارٍ فحص اتصال الراوتر...');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
      }
      const response = await fetch('/api/bridge/status', {
        method: 'GET',
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: 'no-store',
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.error) {
        throw new Error(data?.error || `تعذّر فحص الراوتر (HTTP ${response.status}).`);
      }
      setMkConnectionState('connected');
      setMkConnectionMessage('تم الاتصال بالراوتر بنجاح. يمكنك إنشاء الكروت.');
      setMkConnectionCheckedAt(new Date().toISOString());
    } catch (err) {
      setMkConnectionState('disconnected');
      setMkConnectionMessage(err?.message || 'تعذّر الوصول إلى الراوتر.');
      setMkConnectionCheckedAt(new Date().toISOString());
    }
  }, []);

  useEffect(() => {
    checkMikrotikConnection();
  }, [checkMikrotikConnection]);

  useEffect(() => {
    let active = true;

    async function loadPackages() {
      const { data, error: queryError } = await supabase
        .from('packages')
        .select('id, name, price, active')
        .order('name');

      if (!active) return;

      if (queryError) {
        setError('تعذّر تحميل الباقات: ' + queryError.message);
        return;
      }

      setPackages(data || []);
    }

    loadPackages();

    return () => {
      active = false;
    };
  }, []);

  const loadBatches = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError('');

    try {
      const { data, error: queryError } = await supabase
        .from('card_import_batches')
        .select(`
          id,
          package_id,
          package_name,
          cards_added,
          created_at,
          card_import_batch_cards (
            card_id,
            cards (
              code
            )
          )
        `)
        .order('created_at', { ascending: false });

      if (queryError) throw queryError;

      setBatches(data || []);
    } catch (err) {
      setHistoryError(
        'تعذّر تحميل سجل الاستيراد: ' +
          (err?.message || 'خطأ غير معروف')
      );
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  const loadMikrotikHistory = useCallback(async () => {
    setMkHistoryLoading(true);
    setMkHistoryError('');
    try {
      const [batchResult, cardResult] = await Promise.all([
        supabase
          .from('mikrotik_card_batches')
          .select('id, profile_name, requested_count, status, package_id, package_name, cards_added, created_at, imported_at')
          .order('created_at', { ascending: false }),
        supabase
          .from('mikrotik_generated_cards')
          .select('id, batch_id, code, status, inventory_card_id, error_message, created_at, imported_at')
          .order('created_at', { ascending: true }),
      ]);
      if (batchResult.error) throw batchResult.error;
      if (cardResult.error) throw cardResult.error;
      const cardsByBatch = new Map();
      for (const card of cardResult.data || []) {
        const list = cardsByBatch.get(card.batch_id) || [];
        list.push(card);
        cardsByBatch.set(card.batch_id, list);
      }
      setMkBatches((batchResult.data || []).map((batch) => ({
        ...batch,
        cards: cardsByBatch.get(batch.id) || [],
      })));
    } catch (err) {
      setMkHistoryError('تعذّر تحميل سجل MikroTik: ' + (err?.message || 'خطأ غير معروف'));
    } finally {
      setMkHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMikrotikHistory();
  }, [loadMikrotikHistory]);

  async function createMikrotikCards(event) {
    event.preventDefault();
    setMkError('');
    setMkResult(null);

    const count = Number(mkCount);
    const length = Number(mkLength);
    const prefix = mkPrefix.trim();
    const profileName = mkProfile.trim();

    if (!Number.isInteger(count) || count < 1 || count > 500) {
      setMkError('عدد الكروت يجب أن يكون من 1 إلى 500.');
      return;
    }
    if (!Number.isInteger(length) || length < 6 || length > 12) {
      setMkError('طول الكرت يجب أن يكون من 6 إلى 12 حسب إعداد الجسر.');
      return;
    }
    if (prefix.length > length || !/^[A-Za-z0-9]*$/.test(prefix)) {
      setMkError('البادئة يجب أن تكون أحرفًا أو أرقامًا إنجليزية، وألا تتجاوز طول الكرت.');
      return;
    }
    if (!profileName) {
      setMkError('اكتب اسم البروفايل كما هو تمامًا في MikroTik User Manager.');
      return;
    }

    setMkBusy(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
      }

      const response = await fetch('/api/bridge/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: 'no-store',
        body: JSON.stringify({
          count,
          length,
          ...(prefix ? { prefix } : {}),
          type: mkType,
          profile: profileName,
        }),
      });

      let data = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (data?.batch_id) {
        setMkResult(data);
        await loadMikrotikHistory();
      }
      if (!response.ok) {
        throw new Error(data?.error || `تعذّر إنشاء الكروت (HTTP ${response.status}).`);
      }
      if (data?.error) {
        setMkError(data.error);
      } else {
        setMkResult(data ?? { message: 'تم إنشاء الطلب، لكن لم ترجع تفاصيل.' });
      }
    } catch (err) {
      setMkError(err?.message || 'حدث خطأ أثناء الاتصال بالراوتر.');
    } finally {
      setMkBusy(false);
    }
  }

  async function importMikrotikBatch(batchId) {
    const selectedPackageId = mkPackageSelections[batchId];
    if (!selectedPackageId || mkActionBusy) {
      setMkHistoryError('اختر باقة قبل استيراد الكروت.');
      return;
    }
    setMkActionBusy(batchId);
    setMkHistoryError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
      const response = await fetch('/api/bridge/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: 'no-store',
        body: JSON.stringify({ action: 'import', batch_id: batchId, package_id: selectedPackageId }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.error || data?.success === false) {
        throw new Error(data?.error || 'تعذّر استيراد الدفعة إلى المخزون.');
      }
      const added = Number(data.added_now ?? data.cards_added ?? 0);
      setDone(`تم استيراد ${added} كرت إلى المخزون. راجع حالة الكروت في سجل MikroTik.`);
      await loadMikrotikHistory();
    } catch (err) {
      setMkHistoryError(err?.message || 'حدث خطأ أثناء استيراد كروت MikroTik.');
    } finally {
      setMkActionBusy('');
    }
  }

  async function deleteMikrotikReviewCard(batchId, cardId) {
    if (mkActionBusy) return;
    setMkActionBusy(cardId);
    setMkHistoryError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
      const response = await fetch('/api/bridge/create', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: 'no-store',
        body: JSON.stringify({ batch_id: batchId, card_id: cardId }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.error) {
        throw new Error(data?.error || 'تعذّر إزالة الكرت من قائمة المراجعة.');
      }
      await loadMikrotikHistory();
    } catch (err) {
      setMkHistoryError(err?.message || 'حدث خطأ أثناء إزالة الكرت.');
    } finally {
      setMkActionBusy('');
    }
  }

  async function confirmDeleteMikrotikBatch() {
    if (!mkDeleteTarget || mkDeleteBusy || mkActionBusy) return;
    setMkDeleteBusy(true);
    setMkHistoryError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('انتهت جلسة الدخول. سجّل الدخول من جديد.');
      const response = await fetch('/api/bridge/create', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        cache: 'no-store',
        body: JSON.stringify({ action: 'delete_batch', batch_id: mkDeleteTarget.id }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || data?.error) {
        throw new Error(data?.error || 'تعذّر حذف الدفعة من سجل الموقع.');
      }
      setMkDeleteTarget(null);
      setDone(`تم حذف الدفعة من سجل الموقع فقط، وعدد الأكواد المحذوفة من السجل: ${data.deleted_cards ?? 0}. لم يتم حذف أي كرت من الراوتر أو المخزون.`);
      await loadMikrotikHistory();
    } catch (err) {
      setMkHistoryError(err?.message || 'حدث خطأ أثناء حذف الدفعة.');
    } finally {
      setMkDeleteBusy(false);
    }
  }

  async function extractCodes() {
    if (!file) return;

    setError('');
    setDone('');
    setCodes([]);
    setBusy(true);
    setProgress('جاري تحميل قارئ الملفات...');

    try {
      const pdfjsLib = await import('pdfjs-dist/build/pdf.mjs');

      pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs';

      const arrayBuffer = await file.arrayBuffer();

      setProgress('جاري فتح الملف...');

      const pdf = await pdfjsLib.getDocument({
        data: arrayBuffer,
      }).promise;

      let fullText = '';

      for (let i = 1; i <= pdf.numPages; i++) {
        setProgress(`جاري قراءة الصفحة ${i} من ${pdf.numPages}...`);

        const page = await pdf.getPage(i);
        const content = await page.getTextContent();

        fullText += content.items.map((item) => item.str).join(' ') + '\n';
      }

      setProgress('جاري استخراج أرقام الكروت...');

      const text = normalizeText(fullText);
      const extracted = new Set();

      extractByNetworkPattern(text, extracted);
      extractNumeric(text, extracted);
      extractAlphaNumeric(text, extracted);

      const uniqueCodes = Array.from(
        new Set(finalFilter(Array.from(extracted)))
      );

      if (uniqueCodes.length === 0) {
        setError(
          'لم يتم العثور على أكواد صالحة. تأكد أن الملف يحتوي على نص وليس صورًا ممسوحة ضوئيًا فقط.'
        );
      } else {
        setCodes(uniqueCodes);
      }
    } catch (err) {
      setError(
        'تعذّرت قراءة الملف: ' +
          (err?.message || 'خطأ غير معروف')
      );
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  function removeCode(code) {
    setCodes((current) => current.filter((item) => item !== code));
  }

  async function confirmImport() {
    if (!packageId || codes.length === 0 || busy) return;

    setError('');
    setDone('');
    setBusy(true);
    setProgress('جاري إضافة الكروت وتسجيل عملية الاستيراد...');

    try {
      /*
       * الدالة الموجودة في قاعدة البيانات مسؤولة عن:
       * 1. تسجيل عملية الاستيراد.
       * 2. إضافة الكروت الجديدة فقط.
       * 3. ربط الكروت المضافة فعليًا بسجل العملية.
       *
       * لا ننفّذ INSERT منفصلًا على cards حتى لا يحدث
       * تعارض أو يفقد سجل الاستيراد علاقته بالكروت.
       */
      const { data, error: rpcError } = await supabase.rpc(
        'create_card_import_batch',
        {
          p_package_id: packageId,
          p_codes: codes,
        }
      );

      if (rpcError) throw rpcError;

      const result = parseRpcResult(data);

      if (result.success === false || result.error) {
        throw new Error(
          result.message || result.error || 'لم تكتمل عملية الاستيراد.'
        );
      }

      const batchId = result.batch_id;
      const addedCount = Number(result.cards_added);

      if (!batchId || !Number.isFinite(addedCount)) {
        throw new Error(
          'استجابت قاعدة البيانات دون بيانات تأكيد الاستيراد المتوقعة. تحقّق من سجل الاستيراد قبل إعادة المحاولة.'
        );
      }

      setDone(
        addedCount > 0
          ? `تمت إضافة ${addedCount} كرت فعليًا وتسجيل عملية الاستيراد بنجاح.`
          : 'اكتملت العملية، لكن لم تتم إضافة كروت جديدة. قد تكون الأكواد موجودة مسبقًا.'
      );

      setCodes([]);
      setFile(null);

      await loadBatches();
    } catch (err) {
      setError(
        'تعذّر إكمال الاستيراد: ' +
          (err?.message || 'خطأ غير معروف') +
          ' إذا لم تتأكد من النتيجة، راجع سجل الاستيراد قبل إعادة المحاولة.'
      );
    } finally {
      setBusy(false);
      setProgress('');
    }
  }

  async function confirmDeleteBatch() {
    if (!deleteTarget || deleteBusy) return;

    setDeleteBusy(true);
    setHistoryError('');

    try {
      /*
       * false = حذف سجل الاستيراد وروابطه فقط.
       * لا نطلب حذف الكروت مطلقًا.
       */
      const { data, error: rpcError } = await supabase.rpc(
        'delete_card_import_batch',
        {
          p_batch_id: deleteTarget.id,
          p_delete_cards: false,
        }
      );

      if (rpcError) throw rpcError;

      const result = parseRpcResult(data);

      if (result.success === false || result.error) {
        throw new Error(
          result.message || result.error || 'تعذّر حذف سجل الاستيراد.'
        );
      }

      setDeleteTarget(null);

      if (expandedBatchId === deleteTarget.id) {
        setExpandedBatchId(null);
      }

      setDone(
        'تم حذف سجل الاستيراد فقط. جميع الكروت باقية في النظام.'
      );
      setError('');

      await loadBatches();
    } catch (err) {
      setHistoryError(
        'تعذّر حذف سجل الاستيراد: ' +
          (err?.message || 'خطأ غير معروف')
      );
    } finally {
      setDeleteBusy(false);
    }
  }

  if (loading) return null;

  return (
    <div className="app">
      <Sidebar
        role="admin"
        active="/admin/cards/import"
        name={profile?.full_name}
      />

      <div className="main">
        <h1>استيراد كروت من PDF</h1>

        <p className="greet" style={{ marginBottom: 20 }}>
          يتم استخراج الأكواد على جهازك مباشرة، ثم إضافة الكروت إلى الباقة المحددة.
        </p>

        <p className="greet" style={{ marginBottom: 20 }}>
          إنشاء كروت MikroTik وحفظها للمراجعة قبل اختيار الباقة والاستيراد إلى المخزون، أو استيراد أكواد PDF بالطريقة المعتادة.
        </p>

        <div className="panel" style={{ marginBottom: 22, border: '1px solid #b9ded3' }}>
          <div className="panel-head">
            <div>
              <h3>إنشاء كروت على MikroTik</h3>
              <p className="muted" style={{ marginTop: 6 }}>
                تُنشأ الكروت على الراوتر ثم تُحفظ هنا للمراجعة. لن تدخل مخزون الموقع إلا بعد اختيار الباقة والضغط على استيراد.
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              flexWrap: 'wrap',
              padding: '14px 16px',
              margin: '14px 0 18px',
              borderRadius: 14,
              border: `1px solid ${mkConnectionState === 'connected' ? '#86d6b0' : mkConnectionState === 'disconnected' ? '#efb0b0' : 'var(--line)'}`,
              background: mkConnectionState === 'connected' ? 'rgba(22,163,74,0.07)' : mkConnectionState === 'disconnected' ? 'rgba(220,38,38,0.06)' : 'var(--bg, rgba(127,127,127,0.05))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 12,
                  height: 12,
                  flex: '0 0 12px',
                  borderRadius: '50%',
                  background: mkConnectionState === 'connected' ? '#16a34a' : mkConnectionState === 'disconnected' ? '#dc2626' : '#d97706',
                  boxShadow: mkConnectionState === 'connected' ? '0 0 0 4px rgba(22,163,74,0.12)' : mkConnectionState === 'disconnected' ? '0 0 0 4px rgba(220,38,38,0.10)' : '0 0 0 4px rgba(217,119,6,0.10)',
                }}
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: 14 }}>حالة اتصال الراوتر</strong>
                  <span style={{
                    padding: '4px 10px',
                    borderRadius: 999,
                    fontSize: 12,
                    fontWeight: 800,
                    color: mkConnectionState === 'connected' ? '#15803d' : mkConnectionState === 'disconnected' ? '#b91c1c' : '#a16207',
                    background: mkConnectionState === 'connected' ? 'rgba(22,163,74,0.12)' : mkConnectionState === 'disconnected' ? 'rgba(220,38,38,0.10)' : 'rgba(217,119,6,0.12)',
                  }}>
                    {mkConnectionState === 'connected' ? 'متصل' : mkConnectionState === 'disconnected' ? 'غير متصل' : 'جارٍ الفحص'}
                  </span>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 5, lineHeight: 1.7 }}>
                  {mkConnectionMessage || 'سيتم التحقق من اتصال MikroTik قبل إنشاء الكروت.'}
                  {mkConnectionCheckedAt ? ` · آخر فحص: ${formatDate(mkConnectionCheckedAt)}` : ''}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn-primary"
              onClick={checkMikrotikConnection}
              disabled={mkConnectionState === 'checking'}
              style={{ minWidth: 132, minHeight: 40, whiteSpace: 'nowrap' }}
            >
              {mkConnectionState === 'checking' ? 'جارٍ الفحص...' : 'فحص الاتصال'}
            </button>
          </div>

          {mkError && <div className="error-note">{mkError}</div>}

          <form onSubmit={createMikrotikCards}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 12 }}>
              <div className="field">
                <label>عدد الكروت (1–500)</label>
                <input type="number" min="1" max="500" value={mkCount} onChange={(e) => setMkCount(e.target.value)} disabled={mkBusy} required />
              </div>
              <div className="field">
                <label>طول الكرت (6–12)</label>
                <input type="number" min="6" max="12" value={mkLength} onChange={(e) => setMkLength(e.target.value)} disabled={mkBusy} required />
              </div>
              <div className="field">
                <label>البادئة (اختياري)</label>
                <input value={mkPrefix} onChange={(e) => setMkPrefix(e.target.value.replace(/[^A-Za-z0-9]/g, ''))} maxLength={32} placeholder="مثال: 77" dir="ltr" disabled={mkBusy} />
              </div>
              <div className="field">
                <label>نوع التوليد</label>
                <select value={mkType} onChange={(e) => setMkType(e.target.value)} disabled={mkBusy}>
                  <option value="digits">أرقام فقط</option>
                  <option value="lower">حروف صغيرة</option>
                  <option value="upper">حروف كبيرة</option>
                  <option value="any">حروف وأرقام</option>
                </select>
              </div>
            </div>

            <div className="field" style={{ maxWidth: 520 }}>
              <label>اختر البروفايل الموجود في MikroTik User Manager</label>
              <select
                value={mkProfile}
                onChange={(e) => setMkProfile(e.target.value)}
                disabled={mkBusy}
                required
                style={{ width: '100%', minHeight: 48, fontSize: 15 }}
              >
                {MIKROTIK_PROFILES.map((profileName) => (
                  <option key={profileName} value={profileName}>
                    {profileName}
                  </option>
                ))}
              </select>
            </div>

            <div className="pending-note" style={{ marginBottom: 14 }}>
              اختر البروفايل كما هو مسجل في الراوتر. بعد الإنشاء ستجد الأكواد في سجل المراجعة أدناه، ولن تُضاف تلقائيًا إلى المخزون.
            </div>

            <button type="submit" className="btn-primary" disabled={mkBusy || !mkProfile.trim()}>
              {mkBusy ? 'جارٍ الاتصال بالراوتر والإنشاء...' : 'إنشاء الكروت على MikroTik'}
            </button>
          </form>

          {mkResult && Array.isArray(mkResult.created) && mkResult.created.length > 0 && (
            <div
              dir="ltr"
              className="pending-note"
              style={{
                marginTop: 16,
                whiteSpace: 'pre-wrap',
                overflowWrap: 'anywhere',
                fontFamily: 'monospace',
                fontSize: 16,
                lineHeight: 2,
                textAlign: 'left',
              }}
            >
              {mkResult.created.map((item) =>
                typeof item === 'string'
                  ? item
                  : item?.username || item?.user || item?.name || ''
              ).filter(Boolean).join('\n')}
            </div>
          )}
        </div>

        <div className="panel" style={{ marginTop: 22 }}>
          <div className="panel-head" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h3>مراجعة كروت MikroTik وسجلها</h3>
              <p className="muted" style={{ marginTop: 6 }}>
                احذف الأكواد غير المطلوبة من قائمة المراجعة، ثم اختر باقة لاستيراد الباقي إلى المخزون.
              </p>
            </div>
            <button type="button" className="btn-primary" onClick={loadMikrotikHistory} disabled={mkHistoryLoading}>
              {mkHistoryLoading ? 'جاري التحديث...' : 'تحديث سجل MikroTik'}
            </button>
          </div>

          {mkHistoryError && <div className="error-note">{mkHistoryError}</div>}
          {mkHistoryLoading ? (
            <p className="muted">جاري تحميل دفعات MikroTik...</p>
          ) : mkBatches.length === 0 ? (
            <p className="muted">لا توجد دفعات MikroTik محفوظة حتى الآن.</p>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {mkBatches.map((batch) => {
                const reviewCards = batch.cards.filter((card) => card.status === 'review');
                const importedCards = batch.cards.filter((card) => card.status === 'imported');
                const failedCards = batch.cards.filter((card) => card.status === 'failed');
                const deletedCards = batch.cards.filter((card) => card.status === 'deleted');
                const statusText = {
                  review: 'بانتظار المراجعة',
                  imported: 'مستورد',
                  partial: 'استيراد جزئي',
                  failed: 'فشل',
                }[batch.status] || batch.status;

                return (
                  <div key={batch.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong>{batch.profile_name || 'بروفايل غير محدد'}</strong>
                        <div className="muted" style={{ marginTop: 5, fontSize: 13 }}>
                          {formatDate(batch.created_at)} · المطلوب: {batch.requested_count}
                        </div>
                        <div className="muted" style={{ marginTop: 5, fontSize: 13 }}>
                          الحالة: {statusText} · للمراجعة: {reviewCards.length} · مستورد: {importedCards.length} · فاشل: {failedCards.length} · مستبعد: {deletedCards.length}
                        </div>
                        {batch.package_name && (
                          <div className="muted" style={{ marginTop: 5, fontSize: 13 }}>
                            الباقة: {batch.package_name} · أضيف للمخزون: {batch.cards_added ?? 0}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={Boolean(mkActionBusy) || mkDeleteBusy || importedCards.length > 0}
                          onClick={() => setMkDeleteTarget(batch)}
                          title={importedCards.length > 0 ? 'لا يمكن حذف دفعة تحتوي كروت مستوردة إلى المخزون' : 'حذف الدفعة من سجل الموقع فقط'}
                          style={{
                            border: '1px solid var(--line)',
                            borderRadius: 8,
                            padding: '8px 11px',
                            color: importedCards.length > 0 ? 'var(--muted, #888)' : 'var(--red)',
                            background: 'transparent',
                            fontWeight: 700,
                            cursor: importedCards.length > 0 ? 'not-allowed' : 'pointer',
                          }}
                        >
                          {importedCards.length > 0 ? 'دفعة مستوردة — محمية' : 'حذف الدفعة بالكامل'}
                        </button>
                      </div>
                    </div>

                    <div style={{ marginTop: 12 }}>
                      <div style={{
                        maxHeight: 320,
                        overflowY: 'auto',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
                        gap: 8,
                        padding: 10,
                        border: '1px solid var(--line)',
                        borderRadius: 10,
                      }}>
                        {batch.cards.map((card) => {
                          const cardStatusText = {
                            review: 'للمراجعة',
                            imported: 'مستورد للمخزون',
                            failed: 'فشل',
                            deleted: 'مستبعد من المراجعة',
                          }[card.status] || card.status;

                          return (
                            <div key={card.id} style={{ minWidth: 0, padding: 9, border: '1px solid var(--line)', borderRadius: 8, background: 'var(--bg, transparent)' }}>
                              <div className="mono" dir="ltr" style={{ overflowWrap: 'anywhere', textAlign: 'center', fontWeight: 700 }}>{card.code}</div>
                              <div className="muted" style={{ fontSize: 11, marginTop: 5, textAlign: 'center' }}>
                                {cardStatusText}
                              </div>
                              {card.error_message && (
                                <div className="muted" style={{ fontSize: 10, marginTop: 4, overflowWrap: 'anywhere' }}>{card.error_message}</div>
                              )}
                              {card.status === 'review' && (
                                <button
                                  type="button"
                                  disabled={Boolean(mkActionBusy)}
                                  onClick={() => deleteMikrotikReviewCard(batch.id, card.id)}
                                  style={{ display: 'block', width: '100%', marginTop: 7, border: '1px solid var(--line)', borderRadius: 7, padding: '5px 7px', color: 'var(--red)', background: 'transparent', fontWeight: 700, fontSize: 11 }}
                                >
                                  {mkActionBusy === card.id ? '...' : 'إزالة'}
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {batch.cards.length === 0 && <p className="muted">لا توجد أكواد محفوظة لهذه الدفعة.</p>}
                      </div>

                      {reviewCards.length > 0 && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                          <div style={{ minWidth: 190, flex: '1 1 190px' }}>
                            <label style={{ display: 'block', marginBottom: 5, fontSize: 13 }}>اختر باقة الموقع لإضافة الكروت</label>
                            <select
                              value={mkPackageSelections[batch.id] || ''}
                              onChange={(event) => setMkPackageSelections((current) => ({ ...current, [batch.id]: event.target.value }))}
                              disabled={Boolean(mkActionBusy)}
                              style={{ width: '100%', minHeight: 42 }}
                            >
                              <option value="">اختر باقة الموقع</option>
                              {packages.filter((item) => item.active === true).map((item) => (
                                <option key={item.id} value={item.id}>{item.name} — {item.price} ريال</option>
                              ))}
                            </select>
                          </div>
                          <button
                            type="button"
                            className="btn-primary"
                            disabled={!mkPackageSelections[batch.id] || Boolean(mkActionBusy)}
                            onClick={() => importMikrotikBatch(batch.id)}
                            style={{ minHeight: 42 }}
                          >
                            {mkActionBusy === batch.id ? 'جاري الاستيراد...' : `إضافة ${reviewCards.length} كرت إلى المخزون`}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="panel">
          {error && <div className="error-note">{error}</div>}

          {done && <div className="pending-note">✅ {done}</div>}

          {progress && (
            <div className="pending-note">⏳ {progress}</div>
          )}

          <div
            style={{
              display: 'flex',
              gap: 12,
              flexWrap: 'wrap',
              alignItems: 'center',
            }}
          >
            <input
              type="file"
              accept="application/pdf"
              onChange={(event) => {
                setFile(event.target.files?.[0] || null);
                setError('');
                setDone('');
                setCodes([]);
              }}
              style={{ flex: 1, minWidth: 200 }}
            />

            <button
              className="btn-primary"
              style={{ width: 180 }}
              disabled={!file || busy}
              onClick={extractCodes}
            >
              {busy ? '...جاري القراءة' : 'استخراج الأكواد'}
            </button>
          </div>
        </div>

        {codes.length > 0 && (
          <div className="panel">
            <div className="panel-head">
              <h3>راجع الأكواد قبل الإضافة</h3>
              <span className="muted">
                {codes.length} كود مستخرج
              </span>
            </div>

            <div
              style={{
                maxHeight: 320,
                overflowY: 'auto',
                border: '1.5px solid var(--line)',
                borderRadius: 12,
                padding: 10,
                marginBottom: 16,
              }}
            >
              {codes.map((code) => (
                <div
                  key={code}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '6px 4px',
                  }}
                >
                  <span className="mono" style={{ fontSize: 13 }}>
                    {code}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeCode(code)}
                    disabled={busy}
                    aria-label={`إزالة الكود ${code}`}
                    style={{
                      border: 'none',
                      background: 'transparent',
                      color: 'var(--red)',
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                gap: 12,
                alignItems: 'flex-end',
                flexWrap: 'wrap',
              }}
            >
              <div
                className="field"
                style={{ marginBottom: 0, width: 240 }}
              >
                <label>أضف الكروت إلى الباقة</label>

                <select
                  value={packageId}
                  onChange={(event) => setPackageId(event.target.value)}
                  disabled={busy}
                >
                  <option value="">اختر باقة</option>

                  {packages.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — {item.price} ريال
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="btn-primary"
                style={{ width: 220 }}
                disabled={!packageId || busy || codes.length === 0}
                onClick={confirmImport}
              >
                {busy ? 'جاري الإضافة...' : `تأكيد الإضافة (${codes.length})`}
              </button>
            </div>
          </div>
        )}

        <div className="panel" style={{ marginTop: 24 }}>
          <div
            className="panel-head"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}
          >
            <div>
              <h3>سجل عمليات الاستيراد</h3>
              <p className="muted" style={{ marginTop: 6 }}>
                سجل كل عملية ناجحة، مع الباقة وعدد الكروت المضافة وأكوادها.
              </p>
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={loadBatches}
              disabled={historyLoading}
            >
              {historyLoading ? 'جاري التحديث...' : 'تحديث السجل'}
            </button>
          </div>

          {historyError && (
            <div className="error-note">{historyError}</div>
          )}

          {historyLoading ? (
            <p className="muted">جاري تحميل عمليات الاستيراد...</p>
          ) : batches.length === 0 ? (
            <p className="muted">
              لا توجد عمليات استيراد مسجلة حتى الآن.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 14 }}>
              {batches.map((batch) => {
                const links = batch.card_import_batch_cards || [];
                const linkedCodes = links
                  .map((link) => link.cards?.code)
                  .filter(Boolean);

                const expanded = expandedBatchId === batch.id;

                return (
                  <div
                    key={batch.id}
                    style={{
                      border: '1px solid var(--line)',
                      borderRadius: 12,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 12,
                      }}
                    >
                      <div style={{ minWidth: 180, flex: 1 }}>
                        <h4 style={{ margin: '0 0 8px' }}>
                          {batch.package_name || 'باقة غير محددة'}
                        </h4>

                        <div className="muted" style={{ fontSize: 13 }}>
                          تاريخ الاستيراد: {formatDate(batch.created_at)}
                        </div>

                        <div
                          style={{
                            marginTop: 8,
                            fontWeight: 700,
                          }}
                        >
                          عدد الكروت المضافة: {batch.cards_added ?? 0}
                        </div>

                        <div className="muted" style={{ marginTop: 5 }}>
                          الأكواد المرتبطة حاليًا: {linkedCodes.length}
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <button
                          type="button"
                          className="btn-primary"
                          onClick={() =>
                            setExpandedBatchId(expanded ? null : batch.id)
                          }
                        >
                          {expanded ? 'إخفاء الأكواد' : 'عرض الأكواد'}
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(batch)}
                          disabled={deleteBusy}
                          style={{
                            border: '1px solid var(--line)',
                            borderRadius: 8,
                            padding: '8px 12px',
                            background: 'transparent',
                            color: 'var(--red)',
                            cursor: 'pointer',
                            fontWeight: 700,
                          }}
                        >
                          حذف السجل
                        </button>
                      </div>
                    </div>

                    {expanded && (
                      <div
                        style={{
                          marginTop: 14,
                          padding: 12,
                          borderRadius: 8,
                          background: 'var(--bg, transparent)',
                          border: '1px solid var(--line)',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 8,
                            marginBottom: 10,
                          }}
                        >
                          <strong>أكواد هذه العملية</strong>

                          <button
                            type="button"
                            onClick={() =>
                              GenUI.copy(linkedCodes.join('\n'))
                            }
                            disabled={linkedCodes.length === 0}
                            style={{
                              border: '1px solid var(--line)',
                              borderRadius: 8,
                              padding: '6px 10px',
                              background: 'transparent',
                              cursor: 'pointer',
                            }}
                          >
                            نسخ الأكواد
                          </button>
                        </div>

                        {linkedCodes.length === 0 ? (
                          <p className="muted">
                            لا توجد أكواد مرتبطة بهذا السجل حاليًا.
                            قد تكون روابط السجل قد حُذفت سابقًا.
                          </p>
                        ) : (
                          <div
                            style={{
                              maxHeight: 260,
                              overflowY: 'auto',
                              display: 'grid',
                              gridTemplateColumns:
                                'repeat(auto-fill, minmax(150px, 1fr))',
                              gap: 8,
                            }}
                          >
                            {linkedCodes.map((code, index) => (
                              <div
                                key={`${batch.id}-${code}-${index}`}
                                className="mono"
                                style={{
                                  padding: 8,
                                  border: '1px solid var(--line)',
                                  borderRadius: 6,
                                  fontSize: 13,
                                  overflowWrap: 'anywhere',
                                }}
                              >
                                {code}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {mkDeleteTarget && (
          <div
            role="presentation"
            onClick={() => { if (!mkDeleteBusy) setMkDeleteTarget(null); }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1100,
              background: 'rgba(0,0,0,0.58)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-mikrotik-batch-title"
              onClick={(event) => event.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: 460,
                padding: 22,
                borderRadius: 16,
                background: 'var(--panel, #fff)',
                color: 'var(--text, #222)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
              }}
            >
              <h3 id="delete-mikrotik-batch-title" style={{ marginTop: 0 }}>تأكيد حذف دفعة MikroTik</h3>
              <p style={{ lineHeight: 1.9 }}>
                هل تريد حذف مجموعة الأكواد هذه من سجل الموقع؟
              </p>
              <div style={{ padding: 12, border: '1px solid var(--line)', borderRadius: 9, lineHeight: 1.9, marginBottom: 18 }}>
                <div>البروفايل: <strong>{mkDeleteTarget.profile_name || 'غير محدد'}</strong></div>
                <div>تاريخ الإنشاء: {formatDate(mkDeleteTarget.created_at)}</div>
                <div>عدد الأكواد المسجلة: {mkDeleteTarget.cards.length}</div>
                <p style={{ marginBottom: 0, fontWeight: 700 }}>
                  سيُحذف سجل الدفعة وأكواد المراجعة التابعة لها من الموقع فقط. لن يُحذف أي كرت من MikroTik User Manager أو من مخزون الموقع.
                </p>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" disabled={mkDeleteBusy} onClick={() => setMkDeleteTarget(null)} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '10px 14px', background: 'transparent' }}>
                  إلغاء
                </button>
                <button type="button" className="btn-primary" disabled={mkDeleteBusy} onClick={confirmDeleteMikrotikBatch} style={{ background: 'var(--red, #c62828)' }}>
                  {mkDeleteBusy ? 'جارٍ الحذف...' : 'حذف الدفعة من الموقع'}
                </button>
              </div>
            </div>
          </div>
        )}

        {deleteTarget && (
          <div
            role="presentation"
            onClick={() => {
              if (!deleteBusy) setDeleteTarget(null);
            }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 1000,
              background: 'rgba(0,0,0,0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-import-title"
              onClick={(event) => event.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: 440,
                padding: 22,
                borderRadius: 16,
                background: 'var(--panel, #fff)',
                color: 'var(--text, #222)',
                boxShadow: '0 20px 60px rgba(0,0,0,0.25)',
              }}
            >
              <h3 id="delete-import-title" style={{ marginTop: 0 }}>
                تأكيد حذف سجل الاستيراد
              </h3>

              <p style={{ lineHeight: 1.9 }}>
                هل تريد حذف سجل استيراد باقة{' '}
                <strong>
                  {deleteTarget.package_name || 'غير محددة'}
                </strong>
                ؟
              </p>

              <div
                style={{
                  padding: 12,
                  borderRadius: 8,
                  border: '1px solid var(--line)',
                  lineHeight: 1.9,
                  marginBottom: 18,
                }}
              >
                <div>
                  تاريخ العملية: {formatDate(deleteTarget.created_at)}
                </div>

                <div>
                  عدد الكروت المسجل: {deleteTarget.cards_added ?? 0}
                </div>

                <p style={{ marginBottom: 0, fontWeight: 700 }}>
                  ستُحذف بيانات سجل العملية وروابطها فقط. لن تُحذف الكروت
                  من المخزون، ولن تتغير حالتها أو المبيعات أو الديون أو
                  العمولات أو نتائج السحب الأسبوعي.
                </p>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => setDeleteTarget(null)}
                  style={{
                    border: '1px solid var(--line)',
                    borderRadius: 8,
                    padding: '10px 14px',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  إلغاء
                </button>

                <button
                  type="button"
                  className="btn-primary"
                  disabled={deleteBusy}
                  onClick={confirmDeleteBatch}
                  style={{
                    background: 'var(--red, #c62828)',
                  }}
                >
                  {deleteBusy ? 'جاري الحذف...' : 'حذف السجل فقط'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
