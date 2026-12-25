'use client';

import { useEffect, useMemo, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import NotificationBell from '../../../components/NotificationBell';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';

const statusLabel = {
  available: ['متاح', 'green'],
  with_distributor: ['مع موزع', 'amber'],
  sold: ['مباع', 'red'],
};

export default function CardsPage() {
  const { profile, loading } = useProfile('admin');

  const [packages, setPackages] = useState([]);
  const [cards, setCards] = useState([]);
  const [selected, setSelected] = useState(new Set());
  const [openPackageId, setOpenPackageId] = useState(null);
  const [statistics, setStatistics] = useState({ total: 0, available: 0, withDistributor: 0, sold: 0 });

  const [previewDate, setPreviewDate] = useState('');
  const [previewPackageId, setPreviewPackageId] = useState('');
  const [previewStatus, setPreviewStatus] = useState('');
  const [searchCode, setSearchCode] = useState('');

  const [code, setCode] = useState('');
  const [packageId, setPackageId] = useState('');
  const [error, setError] = useState('');

  const [bulkText, setBulkText] = useState('');
  const [bulkPackageId, setBulkPackageId] = useState('');
  const [bulkError, setBulkError] = useState('');
  const [bulkDone, setBulkDone] = useState('');

  const [deletingId, setDeletingId] = useState(null);
  const [loadingData, setLoadingData] = useState(false);
  const [addingCard, setAddingCard] = useState(false);
  const [addingBulk, setAddingBulk] = useState(false);

  // تحميل الباقات والكروت على دفعات، مع عدّ دقيق من قاعدة البيانات
  async function loadAll() {
    setLoadingData(true);

    try {
      // الإبقاء على الحذف التلقائي الحالي للكروت المباعة كما هو دون تغيير
      const oneDayAgo = new Date();
      oneDayAgo.setHours(oneDayAgo.getHours() - 24);

      await supabase
        .from('cards')
        .delete()
        .eq('status', 'sold')
        .lt('sold_at', oneDayAgo.toISOString());

      const [
        { data: pkgs, error: packagesError },
        totalCount,
        availableCount,
        distributorCount,
        soldCount,
      ] = await Promise.all([
        supabase
          .from('packages')
          .select('*')
          .order('created_at', { ascending: true }),

        supabase.from('cards').select('id', { count: 'exact', head: true }),
        supabase.from('cards').select('id', { count: 'exact', head: true }).eq('status', 'available'),
        supabase.from('cards').select('id', { count: 'exact', head: true }).eq('status', 'with_distributor'),
        supabase.from('cards').select('id', { count: 'exact', head: true }).eq('status', 'sold'),
      ]);

      if (packagesError) throw packagesError;

      for (const result of [totalCount, availableCount, distributorCount, soldCount]) {
        if (result.error) throw result.error;
      }

      setStatistics({
        total: totalCount.count || 0,
        available: availableCount.count || 0,
        withDistributor: distributorCount.count || 0,
        sold: soldCount.count || 0,
      });

      // جلب جميع الكروت للعرض والبحث، دون تعديل أو نقل أي كرت
      const allCards = [];
      const pageSize = 1000;
      let offset = 0;

      while (true) {
        const { data, error: cardsError } = await supabase
          .from('cards')
          .select('*, packages(name)')
          .order('created_at', { ascending: false })
          .order('id', { ascending: true })
          .range(offset, offset + pageSize - 1);

        if (cardsError) throw cardsError;

        const page = data || [];
        allCards.push(...page);

        if (page.length < pageSize) break;
        offset += pageSize;
      }

      setPackages(pkgs || []);
      setCards(allCards);
    } catch (err) {
      console.error('Load error:', err);
    } finally {
      setLoadingData(false);
    }
  }

  useEffect(() => {
    if (profile) {
      loadAll();
    }
  }, [profile]);

  // البحث والتصفية حسب الكود والباقة والتاريخ والحالة
  const filteredCards = useMemo(() => {
    return cards.filter((c) => {
      const cardDate = c.created_at
        ? c.created_at.split('T')[0]
        : '';

      const matchDate =
        !previewDate || cardDate === previewDate;

      const matchPackage =
        !previewPackageId ||
        c.package_id === previewPackageId;

      const matchStatus =
        !previewStatus ||
        c.status === previewStatus;

      const normalizedSearch = searchCode
        .trim()
        .toLowerCase();

      const matchSearch =
        !normalizedSearch ||
        String(c.code || '')
          .toLowerCase()
          .includes(normalizedSearch);

      return (
        matchDate &&
        matchPackage &&
        matchStatus &&
        matchSearch
      );
    });
  }, [
    cards,
    previewDate,
    previewPackageId,
    previewStatus,
    searchCode,
  ]);

  // تجميع الكروت الفعلية حسب الباقة لعرض الأرقام الموجودة في النظام
  const packageGroups = useMemo(() => {
    const grouped = new Map();
    for (const pkg of packages) grouped.set(pkg.id, { ...pkg, cards: [] });
    for (const card of cards) {
      const group = grouped.get(card.package_id);
      if (group) group.cards.push(card);
    }
    return Array.from(grouped.values()).filter((group) => group.cards.length > 0);
  }, [packages, cards]);

  function toggleAll() {
    if (
      selected.size === filteredCards.length &&
      filteredCards.length > 0
    ) {
      setSelected(new Set());
    } else {
      setSelected(
        new Set(filteredCards.map((c) => c.id))
      );
    }
  }

  function toggle(id) {
    const next = new Set(selected);

    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }

    setSelected(next);
  }

  // إضافة كرت واحد
  async function addCard(e) {
    e.preventDefault();

    setError('');

    if (!code || !packageId) {
      setError('أدخل رقم الكرت واختر الباقة');
      return;
    }

    setAddingCard(true);

    try {
      const { error: insertError } = await supabase
        .from('cards')
        .insert({
          code,
          package_id: packageId,
        });

      if (insertError) {
        console.error(insertError);

        if (insertError.code === '23505') {
          setError('هذا الكرت موجود مسبقًا');
        } else {
          setError('تعذّرت إضافة الكرت');
        }

        return;
      }

      setCode('');
      await loadAll();
    } finally {
      setAddingCard(false);
    }
  }

  // إضافة مجموعة كروت
  async function addBulkCards(e) {
    e.preventDefault();

    setBulkError('');
    setBulkDone('');

    if (!bulkPackageId) {
      setBulkError('اختر الباقة أولًا');
      return;
    }

    const codes = [
      ...new Set(
        bulkText
          .split(/\r?\n/)
          .map((line) =>
            line
              .trim()
              .replace(/\s/g, '')
              .toUpperCase()
          )
          .filter((c) => c.length >= 5)
      ),
    ];

    if (codes.length === 0) {
      setBulkError(
        'لم يتم العثور على أرقام كروت صحيحة'
      );
      return;
    }

    setAddingBulk(true);

    try {
      const {
        error: insertError,
        data,
      } = await supabase
        .from('cards')
        .insert(
          codes.map((c) => ({
            code: c,
            package_id: bulkPackageId,
          }))
        )
        .select();

      if (insertError) {
        console.error(insertError);

        if (insertError.code === '23505') {
          setBulkError(
            'يوجد كرت مكرر أو كرت موجود مسبقًا'
          );
        } else {
          setBulkError(
            'حدث خطأ أثناء إضافة الكروت'
          );
        }

        return;
      }

      setBulkDone(
        `تمت إضافة ${data?.length || codes.length} كرت بنجاح`
      );

      setBulkText('');

      await loadAll();
    } finally {
      setAddingBulk(false);
    }
  }

  // حذف كرت واحد
  async function deleteSingleCard(id) {
    if (
      !confirm(
        'هل أنت متأكد من حذف هذا الكرت نهائيًا؟'
      )
    ) {
      return;
    }

    setDeletingId(id);

    try {
      const { error: deleteError } =
        await supabase
          .from('cards')
          .delete()
          .eq('id', id);

      if (deleteError) {
        alert(
          'فشل حذف الكرت: ' +
            deleteError.message
        );
        return;
      }

      setSelected((previous) => {
        const next = new Set(previous);
        next.delete(id);
        return next;
      });

      await loadAll();
    } finally {
      setDeletingId(null);
    }
  }

  // حذف الكروت المحددة
  async function deleteSelected() {
    if (selected.size === 0) {
      return;
    }

    if (
      !confirm(
        `هل أنت متأكد من حذف ${selected.size} كرت المحددة نهائيًا؟`
      )
    ) {
      return;
    }

    const ids = Array.from(selected);

    const { error: deleteError } =
      await supabase
        .from('cards')
        .delete()
        .in('id', ids);

    if (deleteError) {
      alert(
        'فشل الحذف الجماعي: ' +
          deleteError.message
      );
      return;
    }

    setSelected(new Set());

    await loadAll();
  }

  function clearFilters() {
    setPreviewDate('');
    setPreviewPackageId('');
    setPreviewStatus('');
    setSearchCode('');
    setSelected(new Set());
  }

  async function copyCode(codeToCopy) {
    if (!codeToCopy) return;

    try {
      await navigator.clipboard.writeText(String(codeToCopy));
    } catch (err) {
      console.error('Copy error:', err);
    }
  }

  function formatDate(dateString) {
    if (!dateString) {
      return '—';
    }

    return new Date(
      dateString
    ).toLocaleDateString('ar-YE', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  }

  if (loading || !profile) {
    return null;
  }

  return (
    <div className="cards-page">
      <style jsx>{`
        .cards-page {
          min-height: 100vh;
          background: #f4f7f6;
          color: #111827;
          direction: rtl;

          /* تعديل وضع القائمة الجانبية على الكمبيوتر */
          display: flex;
          align-items: flex-start;
          width: 100%;
          min-width: 0;
        }

        .main {
          min-height: 100vh;
          padding: 28px;
          flex: 1;
          min-width: 0;
        }

        .page-header {
          margin-bottom: 22px;
        }

        .page-header h1 {
          margin: 0 0 7px;
          font-size: 27px;
          font-weight: 900;
        }

        .page-header p {
          margin: 0;
          color: #64748b;
          font-size: 14px;
        }

        .header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .header-content {
          min-width: 0;
        }

        .header-actions {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }

        .refresh-btn {
          width: 43px;
          height: 43px;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: #fff;
          color: #475569;
          cursor: pointer;
          font-size: 17px;
          box-shadow: 0 4px 14px rgba(15,23,42,0.06);
        }

        .refresh-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        /* الإحصائيات */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 14px;
          margin-bottom: 20px;
        }

        .stat-card {
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 16px;
          padding: 17px;
          box-shadow: 0 5px 18px rgba(15, 23, 42, 0.04);
        }

        .stat-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
        }

        .stat-title {
          color: #64748b;
          font-size: 12px;
          font-weight: 700;
        }

        .stat-value {
          margin-top: 8px;
          font-size: 25px;
          font-weight: 900;
        }

        .stat-icon {
          width: 38px;
          height: 38px;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f1f5f9;
          border-radius: 11px;
          font-size: 17px;
        }

        /* عرض الباقات وأرقام الكروت */
        .packages-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 12px;
        }

        .package-card {
          min-width: 0;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          background: #fbfdff;
          overflow: hidden;
        }

        .package-toggle {
          width: 100%;
          border: 0;
          background: transparent;
          padding: 15px;
          color: #0f172a;
          text-align: right;
          cursor: pointer;
        }

        .package-toggle:focus-visible {
          outline: 3px solid #93c5fd;
          outline-offset: -3px;
        }

        .package-title-row,
        .package-count-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .package-title {
          font-size: 14px;
          font-weight: 900;
          overflow-wrap: anywhere;
        }

        .package-total {
          flex-shrink: 0;
          border-radius: 999px;
          background: #eff6ff;
          color: #1d4ed8;
          padding: 4px 9px;
          font-size: 12px;
          font-weight: 900;
        }

        .package-count-row {
          justify-content: flex-start;
          flex-wrap: wrap;
          margin-top: 11px;
          color: #64748b;
          font-size: 11px;
          font-weight: 800;
        }

        .package-count-row span {
          white-space: nowrap;
        }

        .package-card-list {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
          gap: 8px;
          padding: 12px;
          border-top: 1px solid #e2e8f0;
          background: #fff;
          max-height: 420px;
          overflow: auto;
        }

        .package-code {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 7px;
          min-width: 0;
          border: 1px solid #e5e7eb;
          border-radius: 9px;
          padding: 8px;
          background: #f8fafc;
        }

        .package-code-value {
          min-width: 0;
          overflow-wrap: anywhere;
          direction: ltr;
          text-align: left;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          font-weight: 800;
        }

        .package-code .copy-btn {
          flex-shrink: 0;
          height: 29px;
          padding: 0 8px;
        }

        .package-empty {
          padding: 18px;
          color: #64748b;
          text-align: center;
          font-size: 13px;
        }

        /* البطاقات العامة */
        .panel {
          background: #fff;
          border: 1px solid #e5e7eb;
          border-radius: 17px;
          padding: 20px;
          margin-bottom: 18px;
          box-shadow: 0 5px 18px rgba(15, 23, 42, 0.035);
        }

        .panel-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 16px;
        }

        .panel-head h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 900;
        }

        .muted {
          color: #94a3b8;
          font-size: 12px;
        }

        /* النماذج */
        .form-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 190px auto;
          gap: 12px;
          align-items: end;
        }

        .field {
          min-width: 0;
        }

        .field label {
          display: block;
          margin-bottom: 7px;
          color: #475569;
          font-size: 12px;
          font-weight: 800;
        }

        .input,
        .select,
        .textarea {
          width: 100%;
          box-sizing: border-box;
          border: 1px solid #dbe2ea;
          background: #fff;
          color: #111827;
          border-radius: 11px;
          outline: none;
          font-size: 14px;
          transition: 0.2s;
        }

        .input,
        .select {
          height: 44px;
          padding: 0 12px;
        }

        .textarea {
          min-height: 125px;
          padding: 12px;
          resize: vertical;
          line-height: 1.8;
        }

        .input:focus,
        .select:focus,
        .textarea:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
        }

        .mono {
          font-family:
            ui-monospace,
            SFMono-Regular,
            Menlo,
            Monaco,
            Consolas,
            monospace;
          direction: ltr;
          text-align: left;
        }

        .btn-primary {
          height: 44px;
          border: 0;
          border-radius: 11px;
          padding: 0 22px;
          background: #2563eb;
          color: white;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
          transition: 0.2s;
        }

        .btn-primary:hover {
          background: #1d4ed8;
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        /* الرسائل */
        .note {
          border-radius: 11px;
          padding: 11px 13px;
          margin-bottom: 14px;
          font-size: 13px;
          font-weight: 800;
        }

        .error-note {
          background: #fef2f2;
          border: 1px solid #fecaca;
          color: #b91c1c;
        }

        .success-note {
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
          color: #047857;
        }

        /* الفلاتر */
        .filter-box {
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 14px;
          padding: 14px;
        }

        .filters {
          display: grid;
          grid-template-columns: minmax(220px, 1.4fr) 170px 170px 170px auto;
          gap: 10px;
          align-items: end;
        }

        .filter-control label {
          display: block;
          margin-bottom: 6px;
          color: #64748b;
          font-size: 11px;
          font-weight: 900;
        }

        .filter-control select,
        .filter-control input {
          width: 100%;
          height: 40px;
          box-sizing: border-box;
          border: 1px solid #dbe2ea;
          border-radius: 9px;
          background: white;
          padding: 0 10px;
        }

        .clear-btn {
          height: 40px;
          padding: 0 16px;
          border: 0;
          border-radius: 9px;
          background: #e2e8f0;
          color: #334155;
          font-weight: 800;
          cursor: pointer;
        }

        /* الجدول */
        .table-wrap {
          width: 100%;
          overflow-x: auto;
          -webkit-overflow-scrolling: touch;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          min-width: 720px;
        }

        th {
          background: #f8fafc;
          color: #64748b;
          font-size: 11px;
          font-weight: 900;
          padding: 13px 10px;
          border-bottom: 1px solid #e2e8f0;
          text-align: right;
          white-space: nowrap;
        }

        td {
          padding: 13px 10px;
          border-bottom: 1px solid #f1f5f9;
          font-size: 13px;
          vertical-align: middle;
        }

        tbody tr:hover {
          background: #fafafa;
        }

        .code-cell {
          font-family:
            ui-monospace,
            SFMono-Regular,
            Menlo,
            Monaco,
            Consolas,
            monospace;
          font-weight: 800;
          direction: ltr;
          text-align: right;
          white-space: nowrap;
        }

        /* الحالات */
        .status-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          border-radius: 999px;
          padding: 5px 9px;
          font-size: 11px;
          font-weight: 900;
          white-space: nowrap;
        }

        .status-pill.green {
          background: #dcfce7;
          color: #15803d;
        }

        .status-pill.amber {
          background: #fef3c7;
          color: #b45309;
        }

        .status-pill.red {
          background: #fee2e2;
          color: #b91c1c;
        }

        .row-actions {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
        }

        .copy-btn {
          height: 34px;
          padding: 0 11px;
          border: 0;
          border-radius: 9px;
          background: #eff6ff;
          color: #2563eb;
          font-size: 12px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
        }

        .copy-btn:hover {
          background: #dbeafe;
        }

        .filter-summary {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          margin-top: 10px;
          color: #64748b;
          font-size: 11px;
          font-weight: 700;
        }

        .filter-summary span {
          background: #fff;
          border: 1px solid #e2e8f0;
          border-radius: 999px;
          padding: 5px 9px;
        }

        .filter-summary strong {
          color: #1e293b;
        }

        /* الحذف */
        .delete-btn {
          height: 34px;
          padding: 0 12px;
          border: 0;
          border-radius: 9px;
          background: #fee2e2;
          color: #dc2626;
          font-size: 12px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
        }

        .delete-btn:hover {
          background: #fecaca;
        }

        .delete-btn:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        .bulk-delete {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-top: 15px;
          padding: 13px;
          border-radius: 12px;
          background: #fff1f2;
          border: 1px solid #fecdd3;
        }

        .bulk-delete-text {
          color: #9f1239;
          font-size: 13px;
          font-weight: 900;
        }

        .bulk-delete-btn {
          border: 0;
          border-radius: 9px;
          background: #dc2626;
          color: white;
          padding: 9px 15px;
          font-size: 12px;
          font-weight: 900;
          cursor: pointer;
          white-space: nowrap;
        }

        /* نسخة الهاتف */
        .mobile-list {
          display: none;
        }

        .mobile-card {
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          padding: 14px;
          margin-bottom: 10px;
          background: #fff;
        }

        .mobile-card-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-bottom: 12px;
        }

        .mobile-code {
          font-family:
            ui-monospace,
            SFMono-Regular,
            Menlo,
            Monaco,
            Consolas,
            monospace;
          direction: ltr;
          text-align: left;
          font-size: 14px;
          font-weight: 900;
          overflow-wrap: anywhere;
        }

        .mobile-info {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 9px;
          margin-bottom: 13px;
        }

        .mobile-info-item {
          background: #f8fafc;
          border-radius: 9px;
          padding: 9px;
          min-width: 0;
        }

        .mobile-info-label {
          display: block;
          color: #94a3b8;
          font-size: 10px;
          margin-bottom: 3px;
        }

        .mobile-info-value {
          font-size: 12px;
          font-weight: 900;
          overflow-wrap: anywhere;
        }

        .mobile-actions {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }

        .mobile-copy {
          width: 100%;
          height: 38px;
          border: 0;
          border-radius: 9px;
          background: #eff6ff;
          color: #2563eb;
          font-weight: 900;
          cursor: pointer;
        }

        .mobile-delete {
          width: 100%;
          height: 38px;
          border: 0;
          border-radius: 9px;
          background: #fee2e2;
          color: #dc2626;
          font-weight: 900;
          cursor: pointer;
        }

        .empty-state {
          padding: 40px 15px;
          text-align: center;
          color: #94a3b8;
          font-size: 13px;
        }

        @media (max-width: 1100px) {
          .main {
            padding: 22px;
          }

          .stats-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 768px) {
          /* إعادة الوضع الطبيعي للهاتف */
          .cards-page {
            display: block;
          }

          .main {
            min-height: 100vh;
            padding: 15px;
          }

          .page-header h1 {
            font-size: 22px;
          }

          .header-row {
            align-items: flex-start;
          }

          .header-actions {
            gap: 7px;
          }

          .page-header p {
            font-size: 12px;
            line-height: 1.7;
          }

          .stats-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 9px;
          }

          .packages-grid {
            grid-template-columns: 1fr;
          }

          .package-card-list {
            grid-template-columns: repeat(2, minmax(0, 1fr));
            max-height: 360px;
          }

          .package-toggle {
            padding: 13px;
          }

          .stat-card {
            padding: 13px;
            border-radius: 13px;
          }

          .stat-icon {
            width: 32px;
            height: 32px;
            font-size: 14px;
          }

          .stat-value {
            font-size: 20px;
          }

          .stat-title {
            font-size: 10px;
          }

          .panel {
            padding: 14px;
            border-radius: 14px;
            margin-bottom: 13px;
          }

          .panel-head {
            align-items: flex-start;
            flex-direction: column;
          }

          .panel-head h3 {
            font-size: 14px;
          }

          .form-grid {
            grid-template-columns: 1fr;
            gap: 10px;
          }

          .btn-primary {
            width: 100%;
          }

          .filters {
            grid-template-columns: 1fr;
          }

          .clear-btn {
            width: 100%;
          }

          /* إخفاء الجدول على الهاتف */
          .table-wrap {
            display: none;
          }

          /* إظهار الكروت بشكل مناسب للهاتف */
          .mobile-list {
            display: block;
          }

          .bulk-delete {
            flex-direction: column;
            align-items: stretch;
          }

          .bulk-delete-btn {
            width: 100%;
          }
        }

        @media (max-width: 420px) {
          .main {
            padding: 11px;
          }

          .stats-grid {
            gap: 7px;
          }

          .stat-card {
            padding: 11px;
          }

          .stat-value {
            font-size: 18px;
          }

          .mobile-info {
            grid-template-columns: 1fr;
          }

          .panel {
            padding: 12px;
          }
        }
      `}</style>

      {/* القائمة الجانبية الحالية للمشروع */}
      <Sidebar
        role="admin"
        active="/admin/cards"
        name={profile.full_name}
      />

      <main className="main">
        <header className="page-header">
          <div className="header-row">
            <div className="header-content">
              <h1>المخزون والكروت</h1>

              <p>
                إدارة الكروت ومتابعة حالات المخزون وإضافة الكروت والبحث عنها بسهولة.
              </p>
            </div>

            <div className="header-actions">
              <NotificationBell userId={profile.id} />

              <button
                type="button"
                className="refresh-btn"
                onClick={loadAll}
                disabled={loadingData}
                aria-label="تحديث الكروت"
                title="تحديث"
              >
                {loadingData ? '⏳' : '↻'}
              </button>
            </div>
          </div>
        </header>

        {/* الباقات وأرقام الكروت الفعلية */}
        <section className="panel">
          <div className="panel-head">
            <h3>الكروت حسب الباقة</h3>
            <span className="muted">
              {loadingData ? 'جارٍ تحميل البيانات...' : `إجمالي الباقات التي تحتوي كروت: ${packageGroups.length}`}
            </span>
          </div>

          {packageGroups.length > 0 ? (
            <div className="packages-grid">
              {packageGroups.map((group) => {
                const isOpen = openPackageId === group.id;
                const available = group.cards.filter((card) => card.status === 'available').length;
                const withDistributor = group.cards.filter((card) => card.status === 'with_distributor').length;
                const sold = group.cards.filter((card) => card.status === 'sold').length;

                return (
                  <div className="package-card" key={group.id}>
                    <button
                      type="button"
                      className="package-toggle"
                      onClick={() => setOpenPackageId(isOpen ? null : group.id)}
                      aria-expanded={isOpen}
                    >
                      <span className="package-title-row">
                        <span className="package-title">{group.name}</span>
                        <span className="package-total">{group.cards.length} كرت</span>
                      </span>
                      <span className="package-count-row">
                        <span>🟢 عند المدير: {available}</span>
                        <span>🟠 مع الموزعين: {withDistributor}</span>
                        <span>🔴 مباع: {sold}</span>
                      </span>
                    </button>

                    {isOpen && (
                      <div className="package-card-list">
                        {group.cards.map((card) => {
                          const status = statusLabel[card.status] || [card.status || 'غير معروف', 'amber'];
                          return (
                            <div className="package-code" key={card.id}>
                              <span className="package-code-value">{card.code}</span>
                              <button
                                type="button"
                                className="copy-btn"
                                onClick={() => copyCode(card.code)}
                                title="نسخ رقم الكرت"
                              >
                                نسخ
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="package-empty">
              {loadingData ? 'جارٍ تحميل الكروت...' : 'لا توجد كروت مسجلة ضمن الباقات حاليًا.'}
            </div>
          )}
        </section>

        {/* الإحصائيات */}
        <section className="stats-grid">
          <div className="stat-card">
            <div className="stat-top">
              <div>
                <div className="stat-title">
                  إجمالي الكروت
                </div>
                <div className="stat-value">
                  {statistics.total}
                </div>
              </div>

              <div className="stat-icon">
                🎫
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <div>
                <div className="stat-title">
                  متاح
                </div>
                <div className="stat-value">
                  {statistics.available}
                </div>
              </div>

              <div className="stat-icon">
                🟢
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <div>
                <div className="stat-title">
                  مع موزع
                </div>
                <div className="stat-value">
                  {statistics.withDistributor}
                </div>
              </div>

              <div className="stat-icon">
                🟠
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-top">
              <div>
                <div className="stat-title">
                  مباع
                </div>
                <div className="stat-value">
                  {statistics.sold}
                </div>
              </div>

              <div className="stat-icon">
                🔴
              </div>
            </div>
          </div>
        </section>

        {/* إضافة كرت واحد */}
        <section className="panel">
          <div className="panel-head">
            <h3>إضافة كرت يدويًا</h3>

            <span className="muted">
              إضافة كرت واحد إلى المخزون
            </span>
          </div>

          {error && (
            <div className="note error-note">
              {error}
            </div>
          )}

          <form onSubmit={addCard}>
            <div className="form-grid">
              <div className="field">
                <label>رقم الكرت</label>

                <input
                  className="input mono"
                  value={code}
                  onChange={(e) =>
                    setCode(
                      e.target.value
                        .replace(/\s/g, '')
                        .toUpperCase()
                    )
                  }
                  placeholder="72419038221501"
                  inputMode="numeric"
                />
              </div>

              <div className="field">
                <label>الباقة</label>

                <select
                  className="select"
                  value={packageId}
                  onChange={(e) =>
                    setPackageId(
                      e.target.value
                    )
                  }
                >
                  <option value="">
                    اختر باقة
                  </option>

                  {packages.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                    >
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="btn-primary"
                type="submit"
                disabled={addingCard}
              >
                {addingCard
                  ? 'جارٍ الإضافة...'
                  : 'إضافة الكرت'}
              </button>
            </div>
          </form>
        </section>

        {/* إضافة جماعية */}
        <section className="panel">
          <div className="panel-head">
            <h3>إضافة مجموعة كروت</h3>

            <span className="muted">
              ضع رقم كرت واحد في كل سطر
            </span>
          </div>

          {bulkError && (
            <div className="note error-note">
              {bulkError}
            </div>
          )}

          {bulkDone && (
            <div className="note success-note">
              ✓ {bulkDone}
            </div>
          )}

          <form onSubmit={addBulkCards}>
            <textarea
              className="textarea mono"
              value={bulkText}
              onChange={(e) =>
                setBulkText(e.target.value)
              }
              placeholder={
                '72419038221501\n72419038221502\n72419038221503'
              }
            />

            <div
              className="form-grid"
              style={{
                marginTop: 10,
                gridTemplateColumns:
                  '190px auto',
              }}
            >
              <div className="field">
                <label>الباقة</label>

                <select
                  className="select"
                  value={bulkPackageId}
                  onChange={(e) =>
                    setBulkPackageId(
                      e.target.value
                    )
                  }
                >
                  <option value="">
                    اختر باقة
                  </option>

                  {packages.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                    >
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                className="btn-primary"
                type="submit"
                disabled={addingBulk}
              >
                {addingBulk
                  ? 'جارٍ إضافة الكروت...'
                  : 'إضافة الكل'}
              </button>
            </div>
          </form>
        </section>

        {/* التصفية */}
        <section className="panel">
          <div className="panel-head">
            <h3>البحث والتصفية</h3>

            <span className="muted">
              حسب الباقة والتاريخ
            </span>
          </div>

          <div className="filter-box">
            <div className="filters">
              <div className="filter-control search-control">
                <label>بحث برقم الكرت</label>

                <input
                  value={searchCode}
                  onChange={(e) => {
                    setSearchCode(e.target.value);
                    setSelected(new Set());
                  }}
                  placeholder="ابحث بالكود أو جزء منه"
                  inputMode="text"
                />
              </div>

              <div className="filter-control">
                <label>الحالة</label>

                <select
                  value={previewStatus}
                  onChange={(e) => {
                    setPreviewStatus(e.target.value);
                    setSelected(new Set());
                  }}
                >
                  <option value="">كل الحالات</option>
                  <option value="available">متاح</option>
                  <option value="with_distributor">مع موزع</option>
                  <option value="sold">مباع</option>
                </select>
              </div>

              <div className="filter-control">
                <label>الباقة</label>

                <select
                  value={previewPackageId}
                  onChange={(e) => {
                    setPreviewPackageId(
                      e.target.value
                    );
                    setSelected(new Set());
                  }}
                >
                  <option value="">
                    كل الباقات
                  </option>

                  {packages.map((p) => (
                    <option
                      key={p.id}
                      value={p.id}
                    >
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="filter-control">
                <label>التاريخ</label>

                <input
                  type="date"
                  value={previewDate}
                  onChange={(e) => {
                    setPreviewDate(
                      e.target.value
                    );
                    setSelected(new Set());
                  }}
                />
              </div>

              <button
                className="clear-btn"
                type="button"
                onClick={clearFilters}
              >
                إلغاء التصفية
              </button>
            </div>

            <div className="filter-summary">
              <span>
                النتائج الحالية:{' '}
                <strong>
                  {filteredCards.length}
                </strong>
              </span>

              {searchCode && (
                <span>
                  بحث:{' '}
                  <strong>
                    {searchCode}
                  </strong>
                </span>
              )}

              {previewStatus && (
                <span>
                  الحالة:{' '}
                  <strong>
                    {statusLabel[
                      previewStatus
                    ]?.[0] ||
                      previewStatus}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </section>

        {/* قائمة الكروت */}
        <section className="panel">
          <div className="panel-head">
            <h3>
              الكروت ({filteredCards.length})
            </h3>

            {loadingData && (
              <span className="muted">
                جارٍ تحديث الكروت...
              </span>
            )}
          </div>

          {/* الكمبيوتر */}
          <div className="table-wrap">
            {filteredCards.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        checked={
                          selected.size ===
                            filteredCards.length &&
                          filteredCards.length > 0
                        }
                        onChange={toggleAll}
                      />
                    </th>

                    <th>الكود</th>
                    <th>الباقة</th>
                    <th>التاريخ</th>
                    <th>الحالة</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredCards.map((c) => {
                    const status =
                      statusLabel[c.status] || [
                        c.status ||
                          'غير معروف',
                        'amber',
                      ];

                    return (
                      <tr key={c.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={selected.has(
                              c.id
                            )}
                            onChange={() =>
                              toggle(c.id)
                            }
                          />
                        </td>

                        <td className="code-cell">
                          {c.code}
                        </td>

                        <td>
                          {c.packages?.name ||
                            '—'}
                        </td>

                        <td>
                          {formatDate(
                            c.created_at
                          )}
                        </td>

                        <td>
                          <span
                            className={`status-pill ${status[1]}`}
                          >
                            {status[0]}
                          </span>
                        </td>

                        <td>
                          <div className="row-actions">
                            <button
                              className="copy-btn"
                              type="button"
                              onClick={() =>
                                copyCode(c.code)
                              }
                              title="نسخ الكود"
                            >
                              📋 نسخ
                            </button>

                            <button
                              className="delete-btn"
                              onClick={() =>
                                deleteSingleCard(
                                  c.id
                                )
                              }
                              disabled={
                                deletingId ===
                                c.id
                              }
                            >
                              {deletingId ===
                              c.id
                                ? 'جارٍ الحذف...'
                                : '🗑 حذف'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <div className="empty-state">
                لا توجد كروت مطابقة
                للتصفية الحالية.
              </div>
            )}
          </div>

          {/* الهاتف */}
          <div className="mobile-list">
            {filteredCards.length > 0 ? (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 12,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={
                      selected.size ===
                        filteredCards.length &&
                      filteredCards.length > 0
                    }
                    onChange={toggleAll}
                  />

                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: '#64748b',
                    }}
                  >
                    تحديد كل الكروت الظاهرة
                  </span>
                </div>

                {filteredCards.map((c) => {
                  const status =
                    statusLabel[c.status] || [
                      c.status ||
                        'غير معروف',
                      'amber',
                    ];

                  return (
                    <div
                      className="mobile-card"
                      key={c.id}
                    >
                      <div className="mobile-card-top">
                        <div
                          style={{
                            display: 'flex',
                            alignItems:
                              'center',
                            gap: 9,
                            minWidth: 0,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selected.has(
                              c.id
                            )}
                            onChange={() =>
                              toggle(c.id)
                            }
                          />

                          <div className="mobile-code">
                            {c.code}
                          </div>
                        </div>

                        <span
                          className={`status-pill ${status[1]}`}
                        >
                          {status[0]}
                        </span>
                      </div>

                      <div className="mobile-info">
                        <div className="mobile-info-item">
                          <span className="mobile-info-label">
                            الباقة
                          </span>

                          <span className="mobile-info-value">
                            {c.packages?.name ||
                              '—'}
                          </span>
                        </div>

                        <div className="mobile-info-item">
                          <span className="mobile-info-label">
                            تاريخ الإضافة
                          </span>

                          <span className="mobile-info-value">
                            {formatDate(
                              c.created_at
                            )}
                          </span>
                        </div>
                      </div>

                      <div className="mobile-actions">
                        <button
                          className="mobile-copy"
                          type="button"
                          onClick={() =>
                            copyCode(c.code)
                          }
                        >
                          📋 نسخ الكود
                        </button>

                        <button
                          className="mobile-delete"
                          onClick={() =>
                            deleteSingleCard(
                              c.id
                            )
                          }
                          disabled={
                            deletingId === c.id
                          }
                        >
                          {deletingId === c.id
                            ? 'جارٍ حذف الكرت...'
                            : '🗑 حذف الكرت'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </>
            ) : (
              <div className="empty-state">
                لا توجد كروت مطابقة
                للتصفية الحالية.
              </div>
            )}
          </div>

          {/* الحذف الجماعي */}
          {selected.size > 0 && (
            <div className="bulk-delete">
              <div className="bulk-delete-text">
                تم تحديد {selected.size} كرت
                من النتائج الحالية
              </div>

              <button
                className="bulk-delete-btn"
                onClick={deleteSelected}
              >
                🗑 حذف المحدد نهائيًا
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
