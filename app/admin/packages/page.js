'use client';

import { useEffect, useMemo, useState } from 'react';
import Sidebar from '../../../components/Sidebar';
import NotificationBell from '../../../components/NotificationBell';
import { useProfile } from '../../../lib/useProfile';
import { supabase } from '../../../lib/supabase';

function PackageIcon() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m21 8-9-5-9 5 9 5 9-5Z" />
      <path d="m3 8 9 5 9-5" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </svg>
  );
}

function CardIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h3" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

function RefreshIcon({ spinning = false }) {
  return (
    <svg
      className={spinning ? 'refresh-icon spinning' : 'refresh-icon'}
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 11a8.1 8.1 0 0 0-15.5-2" />
      <path d="M4 5v4h4" />
      <path d="M4 13a8.1 8.1 0 0 0 15.5 2" />
      <path d="M20 19v-4h-4" />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </svg>
  );
}

function StatCard({ icon, title, value, accent }) {
  return (
    <div
      style={{
        background: '#fafbfc',
        border: '1px solid #dfe3e8',
        borderRadius: 14,
        padding: '16px 17px',
        minWidth: 0,
        boxShadow: '0 3px 12px rgba(38, 50, 56, 0.035)'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 11,
            background: accent.background,
            color: accent.color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          {icon}
        </div>

        <div
          style={{
            minWidth: 0,
            flex: 1,
            textAlign: 'right'
          }}
        >
          <div
            style={{
              fontSize: 12,
              color: '#78909c',
              marginBottom: 5,
              fontWeight: 600
            }}
          >
            {title}
          </div>

          <div
            style={{
              fontSize: 23,
              lineHeight: 1,
              fontWeight: 900,
              color: '#263238'
            }}
          >
            {value}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PackagesPage() {
  const { profile, loading } = useProfile('admin');

  const [packages, setPackages] = useState([]);

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');

  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [addingPackage, setAddingPackage] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [packagesLoading, setPackagesLoading] = useState(true);

  async function loadPackages(showRefreshState = false) {
    if (showRefreshState) {
      setRefreshing(true);
    }

    setPackagesLoading(true);
    setError('');

    const { data, error: fetchError } = await supabase
      .from('packages')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError || !data) {
      setPackages([]);
      setPackagesLoading(false);
      setRefreshing(false);
      setError('تعذّر تحميل الباقات');
      return;
    }

    setPackages(data);
    setPackagesLoading(false);
    setRefreshing(false);
  }

  useEffect(() => {
    if (profile) {
      loadPackages();
    }
  }, [profile]);

  async function handleRefresh() {
    await loadPackages(true);
  }

  async function addPackage(e) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    const numericPrice = parseFloat(price);

    if (!trimmedName || !price) {
      setError('يرجى إدخال اسم الباقة والسعر');
      return;
    }

    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError('السعر يجب أن يكون رقمًا أكبر من صفر');
      return;
    }

    setAddingPackage(true);

    const { error: insertError } = await supabase
      .from('packages')
      .insert({
        name: trimmedName,
        price: numericPrice
      });

    setAddingPackage(false);

    if (insertError) {
      setError(insertError.message);
      return;
    }

    setName('');
    setPrice('');

    await loadPackages();
  }

  async function deletePackage(id, packageName) {
    if (
      !window.confirm(
        `سيتم حذف باقة "${packageName}" نهائيًا.\n\nلا يمكن حذف باقة مرتبطة بكروت موجودة حاليًا.\n\nهل تريد المتابعة؟`
      )
    ) {
      return;
    }

    setError('');
    setBusyId(id);

    const { error: deleteError } = await supabase
      .from('packages')
      .delete()
      .eq('id', id);

    setBusyId(null);

    if (deleteError) {
      setError(
        'تعذّر حذف الباقة — على الأغلب توجد كروت أو بيانات مرتبطة بها حاليًا.'
      );
      return;
    }

    await loadPackages();
  }


  if (loading) return null;

  return (
    <div
      className="app"
      style={{
        background: '#f1f3f5',
        minHeight: '100vh',
        direction: 'rtl'
      }}
    >
      <Sidebar
        role="admin"
        active="/admin/packages"
        name={profile?.full_name}
      />

      <div
        className="main"
        style={{
          paddingBottom: 40,
          marginRight: 250,
          minHeight: '100vh',
          boxSizing: 'border-box'
        }}
      >
        {/* رأس الصفحة */}
        <div
          className="page-header"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 18,
            marginBottom: 22,
            flexWrap: 'wrap'
          }}
        >
          <div
            style={{
              minWidth: 0,
              flex: 1
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 11
              }}
            >
              <div
                style={{
                  width: 43,
                  height: 43,
                  borderRadius: 12,
                  background:
                    'linear-gradient(135deg, #607f9e, #6f8faa)',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow:
                    '0 5px 14px rgba(96, 127, 158, 0.14)',
                  flexShrink: 0
                }}
              >
                <PackageIcon />
              </div>

              <div
                style={{
                  minWidth: 0
                }}
              >
                <h1
                  style={{
                    margin: 0,
                    color: '#263238',
                    fontSize: 25,
                    fontWeight: 900,
                    letterSpacing: '-0.3px'
                  }}
                >
                  إدارة الباقات والكروت
                </h1>

                <p
                  style={{
                    margin: '5px 0 0',
                    color: '#78909c',
                    fontSize: 13.5
                  }}
                >
                  إدارة أسماء الباقات وأسعار الكروت
                </p>
              </div>
            </div>
          </div>

          <div
            className="header-actions"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              flexShrink: 0
            }}
          >
            <div
              style={{
                background: '#fafbfc',
                border: '1px solid #dfe3e8',
                borderRadius: 12,
                padding: '9px 13px',
                color: '#54636b',
                fontSize: 13,
                fontWeight: 700,
                boxShadow:
                  '0 3px 10px rgba(38, 50, 56, 0.03)',
                whiteSpace: 'nowrap'
              }}
            >
              {packages.length} باقة
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || packagesLoading}
              title="تحديث البيانات"
              aria-label="تحديث البيانات"
              style={{
                width: 42,
                height: 42,
                borderRadius: 11,
                border: '1px solid #dfe3e8',
                background: '#fafbfc',
                color: '#607f9e',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor:
                  refreshing || packagesLoading
                    ? 'not-allowed'
                    : 'pointer',
                opacity:
                  refreshing || packagesLoading ? 0.65 : 1,
                boxShadow:
                  '0 3px 10px rgba(38, 50, 56, 0.03)'
              }}
            >
              <RefreshIcon spinning={refreshing} />
            </button>

            {profile?.id && (
              <NotificationBell userId={profile.id} />
            )}
          </div>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 18,
              padding: '12px 14px',
              borderRadius: 11,
              background: '#f9eeee',
              color: '#a65f5f',
              border: '1px solid #e7caca',
              fontSize: 13,
              fontWeight: 700,
              whiteSpace: 'pre-line'
            }}
          >
            {error}
          </div>
        )}

        {/* إضافة باقة */}
        <div
          style={{
            background: '#fafbfc',
            border: '1px solid #dfe3e8',
            borderRadius: 15,
            padding: 18,
            marginBottom: 18,
            boxShadow:
              '0 3px 12px rgba(38, 50, 56, 0.035)'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              marginBottom: 15
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: 9,
                background: '#edf3f7',
                color: '#607f9e',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <PlusIcon />
            </div>

            <div>
              <h3
                style={{
                  margin: 0,
                  color: '#263238',
                  fontSize: 16,
                  fontWeight: 850
                }}
              >
                إضافة باقة جديدة
              </h3>

              <div
                style={{
                  color: '#90a0a8',
                  fontSize: 12,
                  marginTop: 3
                }}
              >
                أضف اسم الباقة وسعر الكرت
              </div>
            </div>
          </div>

          <form
            onSubmit={addPackage}
            style={{
              display: 'grid',
              gridTemplateColumns:
                'minmax(180px, 1fr) 160px 130px',
              gap: 10,
              alignItems: 'end'
            }}
          >
            <div
              className="field"
              style={{
                marginBottom: 0
              }}
            >
              <label>اسم الباقة</label>

              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: باقة 20GB"
                style={{
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <div
              className="field"
              style={{
                marginBottom: 0
              }}
            >
              <label>السعر لكل كرت</label>

              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="200"
                style={{
                  width: '100%',
                  boxSizing: 'border-box'
                }}
              />
            </div>

            <button
              type="submit"
              disabled={addingPackage}
              style={{
                height: 42,
                border: 'none',
                borderRadius: 9,
                background:
                  'linear-gradient(135deg, #607f9e, #6f8faa)',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: 14,
                cursor: addingPackage
                  ? 'not-allowed'
                  : 'pointer',
                opacity: addingPackage ? 0.7 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                boxShadow:
                  '0 4px 10px rgba(96, 127, 158, 0.13)'
              }}
            >
              <PlusIcon />

              {addingPackage
                ? 'جاري الإضافة...'
                : 'إضافة الباقة'}
            </button>
          </form>
        </div>

        {/* الباقات */}
        <div
          style={{
            background: '#fafbfc',
            border: '1px solid #dfe3e8',
            borderRadius: 15,
            padding: 18,
            boxShadow:
              '0 3px 12px rgba(38, 50, 56, 0.035)'
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              marginBottom: 16,
              flexWrap: 'wrap'
            }}
          >
            <div>
              <h3
                style={{
                  margin: 0,
                  color: '#263238',
                  fontSize: 17,
                  fontWeight: 850
                }}
              >
                الباقات الحالية
              </h3>

              <p
                style={{
                  margin: '4px 0 0',
                  color: '#90a0a8',
                  fontSize: 12
                }}
              >
                أسماء الباقات وأسعار الكروت المسجلة
              </p>
            </div>

            <div
              style={{
                minWidth: 34,
                height: 30,
                padding: '0 10px',
                borderRadius: 8,
                background: '#edf3f7',
                color: '#607f9e',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 12,
                fontWeight: 850
              }}
            >
              {packages.length}
            </div>
          </div>

          {packagesLoading ? (
            <div
              style={{
                padding: 40,
                textAlign: 'center',
                color: '#78909c',
                fontSize: 13
              }}
            >
              جاري تحميل الباقات...
            </div>
          ) : packages.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: 40,
                border: '1px dashed #c9d1d6',
                borderRadius: 12,
                background: '#f4f6f8'
              }}
            >
              <div
                style={{
                  color: '#455a64',
                  fontWeight: 800,
                  marginBottom: 5
                }}
              >
                لا توجد باقات حاليًا
              </div>

              <div
                style={{
                  color: '#90a0a8',
                  fontSize: 12
                }}
              >
                يمكنك إضافة أول باقة من النموذج أعلاه.
              </div>
            </div>
          ) : (
            <div
              className="packages-grid"
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(300px, 1fr))',
                gap: 13
              }}
            >
              {packages.map((p) => (
                <div
                  key={p.id}
                  style={{
                    background: '#fafbfc',
                    border: '1px solid #dfe3e8',
                    borderRadius: 13,
                    padding: 15,
                    boxShadow: '0 3px 10px rgba(38, 50, 56, 0.03)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div
                      style={{
                        color: '#263238',
                        fontSize: 15,
                        fontWeight: 900,
                        wordBreak: 'break-word'
                      }}
                    >
                      {p.name}
                    </div>
                    <div
                      style={{
                        color: '#607f9e',
                        fontSize: 13,
                        fontWeight: 800,
                        marginTop: 5
                      }}
                    >
                      {p.price} ريال للكرت
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => deletePackage(p.id, p.name)}
                    style={{
                      height: 37,
                      padding: '0 13px',
                      borderRadius: 8,
                      border: '1px solid #e7caca',
                      background: '#f9eeee',
                      color: '#b87878',
                      fontWeight: 850,
                      fontSize: 12,
                      cursor: busyId === p.id ? 'not-allowed' : 'pointer',
                      opacity: busyId === p.id ? 0.65 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5
                    }}
                  >
                    <TrashIcon />
                    {busyId === p.id ? 'حذف...' : 'حذف الباقة'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .refresh-icon {
          transition: transform 0.25s ease;
        }

        .refresh-icon.spinning {
          animation: refresh-spin 0.8s linear infinite;
        }

        @keyframes refresh-spin {
          from {
            transform: rotate(0deg);
          }

          to {
            transform: rotate(360deg);
          }
        }

        @media (max-width: 850px) {
          .main {
            margin-right: 0 !important;
          }
        }

        @media (max-width: 700px) {
          .main {
            padding-left: 12px !important;
            padding-right: 12px !important;
          }

          form {
            grid-template-columns: 1fr !important;
          }

          .page-header {
            align-items: flex-start !important;
          }

          .header-actions {
            width: 100%;
            justify-content: flex-start;
          }

          .packages-grid {
            grid-template-columns: 1fr !important;
          }
        }

        @media (max-width: 520px) {
          h1 {
            font-size: 21px !important;
          }

          .page-header {
            margin-bottom: 18px !important;
          }
        }

        @media (max-width: 390px) {
          .main {
            padding-left: 9px !important;
            padding-right: 9px !important;
          }

          .header-actions {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
}
