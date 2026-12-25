'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function NotificationBell({ userId }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hiddenNotificationIds, setHiddenNotificationIds] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const containerRef = useRef(null);
  const toastTimerRef = useRef(null);

  async function loadNotifications() {
    if (!userId) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, type, reference_id, is_read, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) {
        console.error('Error loading notifications:', error);
        return;
      }

      const rows = data || [];
      setNotifications(rows);
      setUnreadCount(rows.filter((item) => !item.is_read).length);
    } catch (error) {
      console.error('Unexpected notifications error:', error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setUnreadCount(0);
      setHiddenNotificationIds(new Set());
      setToast(null);
      return;
    }

    loadNotifications();

    const channel = supabase
      .channel('notifications-live-' + userId)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: 'user_id=eq.' + userId,
        },
        (payload) => {
          const incoming = payload.new;
          if (!incoming || !incoming.id) return;

          setNotifications((current) => {
            if (current.some((item) => item.id === incoming.id)) return current;
            return [incoming, ...current].slice(0, 20);
          });

          if (!incoming.is_read) {
            setUnreadCount((current) => current + 1);
          }

          setToast(incoming);
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => setToast(null), 7000);
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error('Notifications realtime connection:', status);
        }
      });

    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      supabase.removeChannel(channel);
    };
  }, [userId]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  async function markAsRead(notificationId) {
    if (!userId || !notificationId) return;
    const notification = notifications.find((item) => item.id === notificationId);
    if (!notification || notification.is_read) return;

    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', notificationId)
      .eq('user_id', userId);

    if (error) {
      console.error('Error marking notification as read:', error);
      return;
    }

    setNotifications((current) =>
      current.map((item) => item.id === notificationId ? { ...item, is_read: true } : item)
    );
    setUnreadCount((current) => Math.max(0, current - 1));
  }

  function hideNotification(notificationId) {
    setHiddenNotificationIds((current) => {
      const next = new Set(current);
      next.add(notificationId);
      return next;
    });
  }

  function formatTime(createdAt) {
    if (!createdAt) return '';
    try {
      return new Date(createdAt).toLocaleString('ar-YE', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }

  function getMeta(type) {
    switch (type) {
      case 'debt_payment':
        return { icon: '💰', label: 'سداد دين', color: '#15803D', soft: '#DCFCE7' };
      case 'card_request_created':
        return { icon: '📥', label: 'طلب جديد', color: '#1D4ED8', soft: '#DBEAFE' };
      case 'card_request_approved':
        return { icon: '✓', label: 'طلب مقبول', color: '#15803D', soft: '#DCFCE7' };
      case 'card_request_rejected':
        return { icon: '×', label: 'طلب مرفوض', color: '#B91C1C', soft: '#FEE2E2' };
      default:
        return { icon: '🔔', label: 'إشعار', color: '#6D28D9', soft: '#EDE9FE' };
    }
  }

  const visibleNotifications = notifications.filter(
    (notification) => !hiddenNotificationIds.has(notification.id)
  );

  const styles = {
    shell: { position: 'relative', zIndex: 300, direction: 'rtl', fontFamily: 'inherit' },
    bell: {
      position: 'relative', width: 44, height: 44, borderRadius: 15,
      border: '1px solid #E2E8F0', background: '#FFFFFF', color: '#334155',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 20, cursor: 'pointer', boxShadow: '0 5px 18px rgba(15,23,42,.08)',
      transition: 'transform .18s ease, box-shadow .18s ease',
    },
    panel: {
      position: 'absolute', top: 53, right: 0,
      width: 'min(390px, calc(100vw - 24px))',
      background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 20,
      boxShadow: '0 24px 70px rgba(15,23,42,.20)', overflow: 'hidden',
    },
    header: {
      padding: '16px 17px', color: '#FFFFFF',
      background: 'linear-gradient(135deg, #14532D 0%, #16A34A 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    },
    list: { maxHeight: 'min(440px, 65vh)', overflowY: 'auto', overscrollBehavior: 'contain' },
    toast: {
      position: 'fixed', zIndex: 9999, top: 16, right: 16,
      width: 'min(390px, calc(100vw - 32px))',
      display: 'flex', alignItems: 'flex-start', gap: 12,
      padding: 14, borderRadius: 17, background: '#FFFFFF',
      border: '1px solid #BBF7D0', boxShadow: '0 18px 55px rgba(15,23,42,.22)',
      direction: 'rtl', fontFamily: 'inherit',
    },
  };

  return (
    <div ref={containerRef} style={styles.shell}>
      <button
        type="button"
        onClick={() => {
          setOpen((current) => !current);
          if (!open) loadNotifications();
        }}
        aria-label="الإشعارات"
        aria-expanded={open}
        style={styles.bell}
      >
        <span aria-hidden="true">🔔</span>
        {unreadCount > 0 && (
          <span style={{
            position: 'absolute', top: -5, left: -5, minWidth: 20, height: 20,
            padding: '0 5px', borderRadius: 20, background: '#DC2626',
            color: '#FFFFFF', border: '2px solid #FFFFFF', fontSize: 10,
            fontWeight: 900, display: 'flex', alignItems: 'center',
            justifyContent: 'center', lineHeight: 1,
          }}>
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {toast && (() => {
        const meta = getMeta(toast.type);
        return (
          <div role="status" aria-live="polite" style={styles.toast}>
            <div style={{
              width: 42, height: 42, flexShrink: 0, borderRadius: 13,
              background: meta.soft, color: meta.color, display: 'flex',
              alignItems: 'center', justifyContent: 'center', fontSize: 21, fontWeight: 900,
            }}>{meta.icon}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, color: meta.color, fontWeight: 900, marginBottom: 4 }}>
                {meta.label} جديد
              </div>
              <div style={{ fontSize: 13, color: '#0F172A', fontWeight: 900, lineHeight: 1.6 }}>
                {toast.title}
              </div>
              <div style={{ fontSize: 12, color: '#475569', lineHeight: 1.7, marginTop: 3, overflowWrap: 'anywhere' }}>
                {toast.message}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="إغلاق التنبيه"
              style={{
                width: 27, height: 27, flexShrink: 0, border: '1px solid #E2E8F0',
                borderRadius: 9, background: '#FFFFFF', color: '#64748B',
                fontSize: 18, cursor: 'pointer',
              }}
            >×</button>
          </div>
        );
      })()}

      {open && (
        <section style={styles.panel} aria-label="قائمة الإشعارات">
          <div style={styles.header}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 900 }}>مركز الإشعارات</div>
              <div style={{ marginTop: 4, fontSize: 11, color: '#DCFCE7' }}>
                تحديث مباشر لإشعارات حسابك
              </div>
            </div>
            <div style={{
              padding: '6px 10px', borderRadius: 10, background: 'rgba(255,255,255,.16)',
              color: '#FFFFFF', fontSize: 11, fontWeight: 900, whiteSpace: 'nowrap',
            }}>{unreadCount} غير مقروء</div>
          </div>

          <div style={styles.list}>
            {loading ? (
              <div style={{ padding: 28, textAlign: 'center', color: '#64748B', fontSize: 13 }}>
                جارٍ تحميل الإشعارات...
              </div>
            ) : visibleNotifications.length === 0 ? (
              <div style={{ padding: 34, textAlign: 'center', color: '#94A3B8' }}>
                <div style={{ fontSize: 30, marginBottom: 8 }}>🔔</div>
                <div style={{ fontSize: 13, fontWeight: 800, color: '#475569' }}>لا توجد إشعارات حاليًا</div>
                <div style={{ fontSize: 11, marginTop: 5 }}>ستظهر الإشعارات الجديدة هنا فور وصولها</div>
              </div>
            ) : (
              visibleNotifications.map((notification) => {
                const meta = getMeta(notification.type);
                const isUnread = !notification.is_read;
                return (
                  <article
                    key={notification.id}
                    style={{
                      position: 'relative', padding: '14px 14px 13px',
                      borderBottom: '1px solid #F1F5F9',
                      background: isUnread ? meta.soft + '66' : '#FFFFFF',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start', paddingLeft: 29 }}>
                      <div style={{
                        width: 42, height: 42, flexShrink: 0, borderRadius: 14,
                        background: meta.soft, color: meta.color, display: 'flex',
                        alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 900,
                      }}>{meta.icon}</div>
                      <button
                        type="button"
                        onClick={() => markAsRead(notification.id)}
                        aria-label={'قراءة إشعار: ' + notification.title}
                        style={{
                          flex: 1, minWidth: 0, textAlign: 'right', border: 0,
                          padding: 0, background: 'transparent', cursor: isUnread ? 'pointer' : 'default',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12, fontWeight: 900, color: '#0F172A', lineHeight: 1.6 }}>
                            {notification.title}
                          </span>
                          {isUnread && <span style={{ width: 7, height: 7, borderRadius: 9, background: meta.color }} />}
                        </div>
                        <div style={{
                          display: 'inline-flex', marginTop: 5, padding: '3px 8px',
                          borderRadius: 7, background: meta.soft, color: meta.color,
                          fontSize: 10, fontWeight: 900,
                        }}>{meta.label}</div>
                        <div style={{
                          marginTop: 6, fontSize: 11.5, lineHeight: 1.85, color: '#475569',
                          overflowWrap: 'anywhere',
                        }}>{notification.message}</div>
                        <div style={{ marginTop: 7, fontSize: 10, color: '#94A3B8' }}>
                          {formatTime(notification.created_at)}
                        </div>
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="إخفاء الإشعار"
                      title="إخفاء من القائمة دون حذف"
                      onClick={() => hideNotification(notification.id)}
                      style={{
                        position: 'absolute', top: 12, left: 12, width: 25, height: 25,
                        border: '1px solid #E2E8F0', borderRadius: 8, background: '#FFFFFF',
                        color: '#64748B', fontSize: 17, lineHeight: 1, cursor: 'pointer',
                      }}
                    >×</button>
                  </article>
                );
              })
            )}
          </div>
          <div style={{
            padding: '10px 14px', background: '#F8FAFC', borderTop: '1px solid #E2E8F0',
            color: '#94A3B8', fontSize: 10, textAlign: 'center',
          }}>إغلاق الإشعار يخفيه من العرض فقط ولا يحذفه من السجل</div>
        </section>
      )}
    </div>
  );
}
