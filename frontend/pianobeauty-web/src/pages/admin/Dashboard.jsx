import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Package,
  PackageCheck,
  Truck,
  Warehouse,
  Wrench,
} from 'lucide-react';
import dashboardService from '../../api/dashboardService';
import { getCurrentUser } from '../../api/authStorage';
import { getInstrumentStatusLabel } from '../../api/instrumentAdapter';
import { statisticsInstrumentName } from '../../services/dashboardPresentation';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import './Dashboard.css';

const numberFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });
const warehousePath = '/warehouse-management/instruments';
const quickLinks = [
  {
    title: 'Quản lý kho',
    description: 'Tra cứu nhạc cụ và vị trí kho',
    path: warehousePath,
    icon: Warehouse,
  },
  {
    title: 'Quản lý sửa chữa',
    description: 'Theo dõi các lệnh sửa chữa',
    path: '/repair',
    icon: Wrench,
  },
  {
    title: 'Quản lý nhập hàng',
    description: 'Xem phiếu tiếp nhận hàng',
    path: '/supplier-batch-management?tab=receiving',
    icon: PackageCheck,
  },
];

function statusTone(status) {
  const key = String(status || '')
    .trim()
    .toLowerCase();
  if (['available', 'có sẵn', 'repaired', 'đã sửa chữa', 'sold', 'scrapped'].includes(key)) {
    return 'success';
  }
  if (
    [
      'under-repair',
      'in-repair',
      'đang sửa chữa',
      'pendingdisposal',
      'pendingdisposaltransfer',
      'pendinginspection',
      'lost',
    ].includes(key)
  ) {
    return 'warning';
  }
  return 'info';
}

function formatCost(value) {
  return value != null && value !== '' && Number.isFinite(Number(value))
    ? `${numberFormat.format(Number(value))} đ`
    : 'Chưa ghi nhận';
}

function csvCell(value) {
  // Names and codes remain text when the CSV is opened in a spreadsheet.
  const raw = String(value ?? '');
  const safe = typeof value === 'string' && /^[=+\-@\t\r\n]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const role = getCurrentUser()?.role?.trim().toUpperCase();
  const canView = ['BUSINESS_OWNER', 'OWNER'].includes(role);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    if (!role || canView) {
      return;
    }
    const destinations = {
      ADMIN: '/personnel-management',
      STAFF: '/staff/inventory-stocktake',
      WAREHOUSE_STAFF: '/staff/inventory-stocktake',
      REPAIR_TECHNICIAN: '/staff/repair-tasks',
      SALE_STAFF: '/outbound-orders?tab=handovers',
      SALE: '/outbound-orders?tab=handovers',
      ACCOUNTANT: '/accounting',
    };
    navigate(destinations[role] || '/login', { replace: true });
  }, [role, canView, navigate]);

  useEffect(() => {
    if (!canView) {
      return;
    }
    let active = true;
    setLoading(true);
    setError(false);
    setOverview(null);
    dashboardService
      .getStatistics()
      .then((result) => {
        if (active) {
          setOverview(result);
        }
      })
      .catch(() => {
        if (active) {
          setError(true);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [canView, loadAttempt]);

  const instruments = overview?.instruments;
  const total = instruments?.length ?? 0;
  const receivingAvailable = overview?.receivingTotalAvailable !== false;
  const receivingTotal = receivingAvailable ? (overview?.receivingTotal ?? 0) : null;
  const outboundAvailable = overview?.outboundOrdersAvailable !== false;
  const outboundTotal = outboundAvailable ? (overview?.outboundOrders?.length ?? 0) : null;
  const waitingRepairCount = (instruments || []).filter(
    (item) => getInstrumentStatusLabel(item.status) === 'CHỜ SỬA CHỮA',
  ).length;

  const latestInstruments = useMemo(() => {
    if (!overview) {
      return [];
    }
    const models = new Map(overview.models.map((item) => [String(item.modelId), item]));
    const brands = new Map(overview.brands.map((item) => [String(item.brandId), item]));
    const types = new Map(overview.types.map((item) => [String(item.instrumentTypeId), item]));
    return [...overview.instruments]
      .sort((a, b) => {
        const aTime = Date.parse(a.createdAt),
          bTime = Date.parse(b.createdAt);
        if (Number.isFinite(aTime) && Number.isFinite(bTime) && aTime !== bTime) {
          return bTime - aTime;
        }
        return (Number(b.instrumentId) || 0) - (Number(a.instrumentId) || 0);
      })
      .slice(0, 5)
      .map((item) => {
        const model = models.get(String(item.modelId));
        const brand = brands.get(String(model?.brandId));
        return {
          key: item.instrumentId,
          code: item.inventoryNumber || item.serialNumber || `#${item.instrumentId}`,
          name: statisticsInstrumentName(item, model, brand),
          type: types.get(String(item.instrumentTypeId))?.typeName || 'Chưa phân loại',
          cost: item.currentCostPrice,
          status: getInstrumentStatusLabel(item.status, { sentenceCase: true }) || 'Chưa ghi nhận',
          tone: statusTone(item.status),
        };
      });
  }, [overview]);

  const statusBreakdown = useMemo(() => {
    const counts = new Map();
    for (const instrument of instruments || []) {
      const label =
        getInstrumentStatusLabel(instrument.status, { sentenceCase: true }) || 'Chưa ghi nhận';
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    const sorted = [...counts].sort((a, b) => b[1] - a[1]);
    const result = sorted.slice(0, 4).map(([label, count]) => ({ label, count }));
    const others = sorted.slice(4).reduce((sum, [, count]) => sum + count, 0);
    if (others) {
      result.push({ label: 'Trạng thái khác', count: others });
    }
    return result;
  }, [instruments]);

  const stats = [
    {
      title: 'Tổng nhạc cụ',
      value: total,
      description: 'Toàn bộ nhạc cụ đã ghi nhận',
      icon: Package,
    },
    {
      title: 'Chờ sửa chữa',
      value: waitingRepairCount,
      description: 'Nhạc cụ đang chờ sửa chữa',
      icon: Wrench,
    },
    {
      title: 'Phiếu tiếp nhận',
      value: receivingTotal,
      description: receivingAvailable
        ? 'Gồm phiếu nhập nhạc cụ, linh kiện và phụ kiện'
        : 'Tạm thời không tải được dữ liệu tiếp nhận',
      icon: PackageCheck,
    },
    {
      title: 'Đơn xuất hàng',
      value: outboundTotal,
      description: outboundAvailable
        ? 'Tổng số đơn xuất đã ghi nhận'
        : 'Tạm thời không tải được dữ liệu đơn xuất',
      icon: Truck,
    },
  ];
  const empty =
    !loading &&
    !error &&
    total === 0 &&
    (receivingTotal === 0 || receivingTotal === null) &&
    (outboundTotal === 0 || outboundTotal === null);

  const handleExport = () => {
    if (loading || error || latestInstruments.length === 0) {
      return;
    }
    const rows = [
      ['Mã đàn', 'Tên đàn', 'Loại nhạc cụ', 'Giá vốn hiện tại (VND)', 'Trạng thái'],
      ...latestInstruments.map((item) => [item.code, item.name, item.type, item.cost, item.status]),
    ];
    const blob = new Blob(['\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.href = url;
    link.download = 'pianobeauty-dashboard.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!canView) {
    return null;
  }
  return (
    <div className="dashboard-layout statistics-page">
      <Sidebar />
      <main className="dashboard-main">
        <Header />
        <div className="statistics-content">
          <header className="statistics-page-head">
            <div>
              <span className="statistics-eyebrow">TỔNG QUAN HOẠT ĐỘNG</span>
              <h1>Thống kê</h1>
              <p>Theo dõi nhạc cụ, sửa chữa và hoạt động kho tại một nơi.</p>
            </div>
            <div className="statistics-page-actions">
              <span className="statistics-snapshot">
                <Clock3
                  aria-hidden="true"
                  size={14}
                />Dữ liệu hiện tại</span>
              <button
                className="statistics-button statistics-button-primary export-file-button export-file-green"
                type="button"
                onClick={handleExport}
                disabled={loading || error || latestInstruments.length === 0}
              >
                <Download
                  size={18}
                  aria-hidden="true"
                />Xuất danh sách gần đây</button>
            </div>
          </header>
          {error && (
            <div
              className="statistics-error"
              role="alert"
            >
              <CircleAlert
                size={20}
                aria-hidden="true"
              />
              <div>
                <strong>Không tải được số liệu thống kê</strong>
                <p>Kiểm tra kết nối và thử tải lại.</p>
              </div>
              <button
                className="statistics-button"
                type="button"
                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
              >Thử lại</button>
            </div>
          )}
          {empty || error ? (
            <section className="statistics-state">
              <h2>{empty ? 'Chưa có dữ liệu thống kê' : 'Chưa thể hiển thị số liệu'}</h2>
              <p>
                {empty
                  ? 'Số liệu sẽ xuất hiện khi hệ thống ghi nhận nhạc cụ và phiếu tiếp nhận.'
                  : 'Tải lại để xem dữ liệu kho và tình trạng tiếp nhận.'}
              </p>
              {empty && (
                <Link
                  className="statistics-button"
                  to="/supplier-batch-management?tab=receiving"
                >Mở quản lý nhập hàng</Link>
              )}
            </section>
          ) : (
            <div
              className="statistics-grid"
              aria-busy={loading}
            >
              {loading && (
                <span
                  className="statistics-sr-only"
                  role="status"
                >Đang tải số liệu thống kê…</span>
              )}
              <section
                className="statistics-summary"
                aria-label="Số liệu tổng hợp"
              >
                <div className="statistics-cards">
                  {stats.map(({ title, value, description, icon: Icon }) => (
                    <article
                      className="statistics-card"
                      key={title}
                    >
                      <div className="statistics-card-top">
                        <span className="statistics-stat-icon">
                          <Icon
                            size={18}
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      {loading ? (
                        <div
                          className="statistics-skeleton-stat"
                          aria-hidden="true"
                        >
                          <span className="statistics-skeleton" />
                          <span className="statistics-skeleton statistics-skeleton-large" />
                          <span className="statistics-skeleton statistics-skeleton-small" />
                        </div>
                      ) : (
                        <>
                          <p className="statistics-stat-label">{title}</p>
                          <p className="statistics-stat-value">
                            {value === null ? '—' : numberFormat.format(value)}
                          </p>
                          <p className="statistics-stat-detail">{description}</p>
                        </>
                      )}
                    </article>
                  ))}
                </div>
              </section>
              <section
                className="statistics-panel statistics-status-area"
                aria-labelledby="statistics-status-heading"
              >
                <header className="statistics-panel-head">
                  <div>
                    <span className="statistics-section-label">TÌNH TRẠNG KHO</span>
                    <h2 id="statistics-status-heading">Trạng thái nhạc cụ</h2>
                    <p>Phân bố theo trạng thái hiện tại</p>
                  </div>
                  {!loading && (
                    <span className="statistics-status-total">
                      <strong>{numberFormat.format(total)}</strong> nhạc cụ</span>
                  )}
                </header>
                {loading ? (
                  <div className="statistics-status-loading">
                    <span className="statistics-skeleton" />
                    <span className="statistics-skeleton" />
                    <span className="statistics-skeleton" />
                  </div>
                ) : statusBreakdown.length ? (
                  <div className="statistics-status-list">
                    {statusBreakdown.map(({ label, count }, index) => (
                      <div
                        className={`statistics-status-row statistics-status-color-${index}`}
                        key={label}
                      >
                        <div className="statistics-status-meta">
                          <span>
                            <i aria-hidden="true" />
                            {label}
                          </span>
                          <strong>
                            {numberFormat.format(count)} <small>· {Math.round((count / total) * 100)}%</small>
                          </strong>
                        </div>
                        <div
                          className="statistics-status-track"
                          aria-hidden="true"
                        >
                          <span style={{ width: `${(count / total) * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="statistics-status-empty">Chưa có nhạc cụ để thống kê trạng thái.</p>
                )}
              </section>
              <section
                className="statistics-panel statistics-table-area"
                aria-labelledby="latest-instruments-heading"
              >
                <header className="statistics-panel-head">
                  <div>
                    <h2 id="latest-instruments-heading">Nhạc cụ mới nhất</h2>
                    <p>
                      {loading
                        ? 'Đang tải danh sách nhạc cụ'
                        : `${latestInstruments.length} nhạc cụ được ghi nhận gần nhất`}
                    </p>
                  </div>
                  {!loading && total > 0 && (
                    <Link
                      className="statistics-text-link"
                      to={warehousePath}
                    >Xem tất cả <ArrowUpRight
                        size={16}
                        aria-hidden="true"
                      />
                    </Link>
                  )}
                </header>
                {loading ? (
                  <div
                    className="statistics-skeleton-table"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <div
                        className="statistics-skeleton-row"
                        key={index}
                      >
                        <span className="statistics-skeleton" />
                        <span className="statistics-skeleton" />
                        <span className="statistics-skeleton" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="statistics-table-wrap">
                      <table className="statistics-table">
                        <caption className="statistics-sr-only">Nhạc cụ mới nhất, giá vốn hiện tại và trạng thái</caption>
                        <thead>
                          <tr>
                            <th scope="col">Thông tin đàn</th>
                            <th scope="col">Giá vốn</th>
                            <th scope="col">Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          {latestInstruments.length === 0 ? (
                            <tr className="statistics-empty-row">
                              <td colSpan={3}>Chưa có nhạc cụ nào được ghi nhận.</td>
                            </tr>
                          ) : (
                            latestInstruments.map((item) => (
                              <tr key={item.key}>
                                <td>
                                  <p className="statistics-instrument-name">{item.name}</p>
                                  <p className="statistics-instrument-type">
                                    {item.code} · {item.type}
                                  </p>
                                </td>
                                <td>
                                  <span className="statistics-money">{formatCost(item.cost)}</span>
                                </td>
                                <td>
                                  <span
                                    className={`statistics-badge statistics-badge-${item.tone}`}
                                  >
                                    {item.status}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                    <footer className="statistics-table-foot">
                      {latestInstruments.length} trong {numberFormat.format(total)} nhạc cụ</footer>
                  </>
                )}
              </section>
              <section
                className="statistics-panel statistics-links-area"
                aria-labelledby="statistics-links-heading"
              >
                <header className="statistics-panel-head">
                  <h2 id="statistics-links-heading">Truy cập nghiệp vụ</h2>
                </header>
                <div className="statistics-links-list">
                  {quickLinks.map(({ title, description, path, icon: Icon }) => (
                    <Link
                      className="statistics-quick-link"
                      to={path}
                      key={path}
                    >
                      <span className="statistics-line-icon">
                        <Icon
                          size={18}
                          aria-hidden="true"
                        />
                      </span>
                      <div>
                        <strong>{title}</strong>
                        <p>{description}</p>
                      </div>
                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                      />
                    </Link>
                  ))}
                </div>
                <p className="statistics-links-note">Tổng quan kho, sửa chữa và tiếp nhận từ dữ liệu hiện có.</p>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
