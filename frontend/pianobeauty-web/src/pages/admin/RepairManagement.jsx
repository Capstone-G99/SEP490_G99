import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import {
  Wrench,
  Plus,
  Eye,
  X,
  Search,
  RefreshCw,
  RotateCcw,
  FilterX,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  PackageOpen,
  User,
  Calendar,
  ExternalLink,
  ClipboardList,
} from 'lucide-react';
import { getCurrentUser } from '../../api/authStorage';
import repairService from '../../api/repairService';
import instrumentService from '../../api/instrumentService';
import { brandService, instrumentModelService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import { getRepairDisplayStatus } from '../../utils/repairDisplayStatus';
import { getRepairRequestNotes } from '../../services/repairOrderNotes';
import './RepairManagement.css';

const GROUPS_PER_PAGE = 12;
const repairGroupKey = repair => {
  const handoverCode = String(repair.sourceHandoverCode || '').trim();
  if (handoverCode) return `handover-${handoverCode}`;
  return repair.sourceOutboundOrderId ? `outbound-${repair.sourceOutboundOrderId}` : `repair-${repair.repairOrderId}`;
};

const STATUS_CONFIG = {
  NOT_FOUND: { label: 'Không tìm thấy', class: 'rejected', icon: AlertTriangle },
  PENDING: { label: 'Chờ kiểm định', class: 'pending', icon: Clock },
  INSPECTING: { label: 'Đang kiểm định', class: 'inspecting', icon: Search },
  REWORK_REQUESTED: { label: 'Yêu cầu sửa lại', class: 'inspecting', icon: RotateCcw },
  PENDING_REVIEW: { label: 'Chờ xem xét', class: 'pending_review', icon: AlertTriangle },
  REPORT_SUBMITTED: { label: 'Đã gửi báo cáo', class: 'approved', icon: ClipboardList },
  REJECTED: { label: 'Từ chối', class: 'rejected', icon: X },
  APPROVED: { label: 'Đã duyệt (Chờ LK)', class: 'approved', icon: PackageCheck },
  IN_PROGRESS: { label: 'Đang sửa chữa', class: 'in_progress', icon: Wrench },
  PENDING_QA: { label: 'Chờ QC', class: 'pending_qa', icon: AlertTriangle },
  COMPLETED: { label: 'Hoàn thành', class: 'completed', icon: CheckCircle2 },
  UNREPAIRABLE: { label: 'Không thể sửa chữa', class: 'rejected', icon: X },
  CANCELLED: { label: 'Đã hủy', class: 'cancelled', icon: X },
};

const STATUS_PILLS = [
  { value: 'ALL', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ kiểm định' },
  { value: 'NOT_FOUND', label: 'Không tìm thấy' },
  { value: 'INSPECTING', label: 'Đang kiểm định' },
  { value: 'REWORK_REQUESTED', label: 'Yêu cầu sửa lại' },
  { value: 'PENDING_REVIEW', label: 'Chờ xem xét' },
  { value: 'REPORT_SUBMITTED', label: 'Đã gửi báo cáo' },
  { value: 'APPROVED', label: 'Đã duyệt (Chờ LK)' },
  { value: 'IN_PROGRESS', label: 'Đang sửa chữa' },
  { value: 'PENDING_QA', label: 'Chờ QC' },
  { value: 'COMPLETED', label: 'Hoàn thành' },
  { value: 'UNREPAIRABLE', label: 'Không thể sửa chữa' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

export default function RepairManagement() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const [searchParams] = useSearchParams();
  const linkedRepairOrderId = searchParams.get('repairOrderId');

  const [repairs, setRepairs] = useState([]);
  const [repairsLoading, setRepairsLoading] = useState(true);
  const [repairsError, setRepairsError] = useState('');

  const [linkedOrder, setLinkedOrder] = useState(null);
  const [linkedOrderLoading, setLinkedOrderLoading] = useState(false);
  const [linkedOrderError, setLinkedOrderError] = useState('');

  // Filters & Pagination
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const loadRepairs = useCallback(async () => {
    setRepairsLoading(true);
    setRepairsError('');
    try {
      const [data, instruments, modelsResponse, brandsResponse] = await Promise.all([
        repairService.getOrders(),
        instrumentService.getEveryItem().catch(() => []),
        instrumentModelService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
        brandService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
      ]);
      const instrumentList = Array.isArray(instruments) ? instruments : (instruments?.items || []);
      const modelList = Array.isArray(modelsResponse) ? modelsResponse : (modelsResponse?.items || []);
      const brandList = Array.isArray(brandsResponse) ? brandsResponse : (brandsResponse?.items || []);
      const instrumentById = new Map(instrumentList.map((item) => [String(item.instrumentId), item]));
      const modelById = new Map(modelList.map((item) => [String(item.modelId), item]));
      const brandById = new Map(brandList.map((item) => [String(item.brandId), item]));

      const enrichedRepairs = (Array.isArray(data) ? data : []).map((repair) => {
        const instrument = instrumentById.get(String(repair.instrumentId));
        const model = modelById.get(String(instrument?.modelId));
        const maker = model?.brand || brandById.get(String(model?.brandId));
        return {
          ...repair,
          modelName: repair.modelName || instrument?.modelName || model?.modelName || null,
          makerName: repair.makerName || instrument?.makerName || instrument?.brandName || maker?.brandName || null,
        };
      });
      setRepairs(enrichedRepairs);
    } catch (cause) {
      setRepairsError(apiErrorMessage(cause, 'Không thể tải danh sách đơn sửa chữa.'));
    } finally {
      setRepairsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role && !isOwner) return;
    loadRepairs();
  }, [role, isOwner, loadRepairs]);

  useEffect(() => {
    if (!linkedRepairOrderId) {
      setLinkedOrder(null);
      setLinkedOrderError('');
      return;
    }

    const loadLinkedOrder = async () => {
      setLinkedOrderLoading(true);
      setLinkedOrderError('');
      try {
        setLinkedOrder(await repairService.getOrderById(linkedRepairOrderId));
      } catch (cause) {
        setLinkedOrderError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn sửa chữa.'));
      } finally {
        setLinkedOrderLoading(false);
      }
    };

    loadLinkedOrder();
  }, [linkedRepairOrderId]);

  const formatDate = (value) => formatDateTime(value);

  const formatStatusPill = (status) => {
    const config = STATUS_CONFIG[status] || { label: status, class: 'pending', icon: Clock };
    const IconComponent = config.icon;
    return (
      <span className={`repair-status-pill ${config.class}`}>
        <IconComponent size={12} />
        {config.label}
      </span>
    );
  };

  const formatRepairStatus = (repair) => (
    <span style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 6 }}>
      {repair.isSourceCancelled && repair.status !== 'CANCELLED' && formatStatusPill('CANCELLED')}
      {formatStatusPill(getRepairDisplayStatus(repair))}
      {repair.isSourceCancelled && repair.canContinueAfterCancellation
        && !['COMPLETED', 'CANCELLED', 'UNREPAIRABLE'].includes(repair.status) && (
          <span className="repair-status-pill in_progress"><Wrench size={12} /> Tiếp tục sửa</span>
        )}
    </span>
  );

  // Filter logic
  const keyword = search.trim().toLowerCase();
  const filteredRepairs = useMemo(() => {
    return repairs.filter((r) => {
      const matchKeyword =
        !keyword ||
        String(r.repairOrderId).includes(keyword) ||
        String(r.serialNumber || '').toLowerCase().includes(keyword) ||
        String(r.modelName || '').toLowerCase().includes(keyword) ||
        String(r.makerName || '').toLowerCase().includes(keyword) ||
        String(r.inventoryNumber || '').toLowerCase().includes(keyword) ||
        String(r.instrumentId || '').includes(keyword) ||
        String(r.technicianName || '').toLowerCase().includes(keyword) ||
        String(r.technicianUsername || '').toLowerCase().includes(keyword) ||
        String(r.sourceHandoverCode || '').toLowerCase().includes(keyword) ||
        String(r.sourceOutboundOrderCode || '').toLowerCase().includes(keyword) ||
        String(r.notes || '').toLowerCase().includes(keyword);

      const matchStatus = statusFilter === 'ALL' || getRepairDisplayStatus(r) === statusFilter;

      const createdTime = r.createdAt ? new Date(r.createdAt).getTime() : 0;
      const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
      const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
      const matchDate =
        (fromTime === null || createdTime >= fromTime) &&
        (toTime === null || createdTime <= toTime);

      return matchKeyword && matchStatus && matchDate;
    });
  }, [repairs, keyword, statusFilter, dateFrom, dateTo]);

  const groupedRepairs = useMemo(() => {
    const totals = new Map();
    repairs.forEach(repair => {
      const key = repairGroupKey(repair);
      totals.set(key, (totals.get(key) || 0) + 1);
    });
    const groups = new Map();
    filteredRepairs.forEach(repair => {
      const key = repairGroupKey(repair);
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          handoverCode: repair.sourceHandoverCode,
          outboundOrderId: repair.sourceOutboundOrderId,
          outboundOrderCode: repair.sourceOutboundOrderCode,
          totalCount: totals.get(key),
          repairs: [],
        });
      }
      groups.get(key).repairs.push(repair);
    });
    let rowOffset = 0;
    return [...groups.values()].map(group => {
      const result = { ...group, rowOffset };
      rowOffset += group.repairs.length;
      return result;
    });
  }, [repairs, filteredRepairs]);

  const totalPages = Math.max(1, Math.ceil(groupedRepairs.length / GROUPS_PER_PAGE));
  const pagedRepairGroups = useMemo(() => {
    return groupedRepairs.slice((page - 1) * GROUPS_PER_PAGE, page * GROUPS_PER_PAGE);
  }, [groupedRepairs, page]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const hasFilters = Boolean(search || statusFilter !== 'ALL' || dateFrom || dateTo);
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  // Stats computation
  const stats = useMemo(() => {
    return {
      total: repairs.length,
      pending: repairs.filter((r) => r.status === 'PENDING').length,
      reviewing: repairs.filter((r) => ['INSPECTING', 'PENDING_REVIEW'].includes(r.status)).length,
      inProgress: repairs.filter((r) => ['APPROVED', 'IN_PROGRESS', 'PENDING_QA'].includes(r.status)).length,
      completed: repairs.filter((r) => r.status === 'COMPLETED').length,
    };
  }, [repairs]);

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main repair-page">
        <Header />
        <div className="repair-content">

          {/* Heading */}
          <header className="repair-heading">
            <div>
              <span className="repair-eyebrow">
                <Wrench size={15} /> Quản lý sửa chữa
              </span>
              <h1>Quản Lý Đơn Kiểm Định & Sửa Chữa</h1>
            </div>
            <div className="repair-heading-actions">
              <button
                type="button"
                className="repair-btn primary"
                onClick={() => navigate('/repair/create')}
              >
                <Plus size={18} /> Tạo Đơn Kiểm Định / Sửa Chữa
              </button>
            </div>
          </header>

          {/* Filter Pills */}
          <div className="repair-filter-pills">
            {STATUS_PILLS.map((pill) => {
              const count =
                pill.value === 'ALL'
                  ? repairs.length
                  : repairs.filter((r) => getRepairDisplayStatus(r) === pill.value).length;
              return (
                <button
                  type="button"
                  key={pill.value}
                  className={`repair-pill-btn ${statusFilter === pill.value ? 'active' : ''}`}
                  onClick={() => setStatusFilter(pill.value)}
                >
                  {pill.label}
                  <span className="repair-pill-badge">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Linked Order Preview Card (if deep-linked via URL) */}
          {linkedRepairOrderId && (
            <section className="repair-linked-card">
              <div className="repair-linked-header">
                <div>
                  <span>Đơn sửa chữa được chọn xem</span>
                  <h2>Đơn #{linkedRepairOrderId}</h2>
                </div>
                <div className="repair-linked-actions">
                  <button
                    type="button"
                    className="repair-btn secondary repair-linked-open"
                    onClick={() => navigate(`/repair/${linkedRepairOrderId}`)}
                  >
                    <ExternalLink size={14} /> Xem trang chi tiết đầy đủ
                  </button>
                  <button
                    type="button"
                    className="repair-linked-close"
                    aria-label="Đóng chi tiết"
                    onClick={() => navigate('/repair', { replace: true })}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {linkedOrderLoading && (
                <p className="repair-linked-message">Đang tải chi tiết đơn sửa chữa...</p>
              )}
              {linkedOrderError && (
                <p className="repair-linked-error" role="alert">
                  {linkedOrderError}
                </p>
              )}
              {linkedOrder && !linkedOrderLoading && (
                <>
                  <div className="repair-linked-grid">
                    <div>
                      <span>Nhạc cụ (Serial)</span>
                      <strong>{linkedOrder.serialNumber || linkedOrder.inventoryNumber || `#${linkedOrder.instrumentId}`}</strong>
                      {linkedOrder.serialNumber && linkedOrder.inventoryNumber && (
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Mã định danh: {linkedOrder.inventoryNumber}
                        </div>
                      )}
                    </div>
                    <div>
                      <span>Kỹ thuật viên phụ trách</span>
                      <strong>{linkedOrder.technicianName || linkedOrder.technicianUsername || 'Chưa phân công'}</strong>
                    </div>
                    <div>
                      <span>Trạng thái đơn</span>
                      <div>{formatRepairStatus(linkedOrder)}</div>
                    </div>
                    <div>
                      <span>Ngày tiếp nhận</span>
                      <strong>{formatDate(linkedOrder.createdAt)}</strong>
                    </div>
                    <div>
                      <span>Ngày hoàn thành</span>
                      <strong>{formatDate(linkedOrder.completionDate)}</strong>
                    </div>
                    <div>
                      <span>Số hạng mục công việc</span>
                      <strong>{linkedOrder.details?.length || 0} mục</strong>
                    </div>
                  </div>
                  {getRepairRequestNotes(linkedOrder.notes) && (
                    <div className="repair-linked-notes">
                      <strong>Ghi chú yêu cầu:</strong> {getRepairRequestNotes(linkedOrder.notes)}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {repairsError && (
            <div
              style={{
                marginBottom: '20px',
                padding: '14px 18px',
                borderRadius: '10px',
                background: '#fee2e2',
                color: '#b91c1c',
                border: '1px solid #fecaca',
                fontWeight: '600',
                fontSize: '13px',
              }}
              role="alert"
            >
              {repairsError}
            </div>
          )}

          {/* Main Card with Toolbar & Table */}
          <section className="repair-card">
            
            {/* Toolbar */}
            <div className="repair-toolbar">
              <div className="repair-toolbar-heading">
                <div>
                  <span className="repair-toolbar-icon"><Search size={17} /></span>
                  <div>
                    <strong>Tìm kiếm và lọc</strong>
                    <small>Kết quả được cập nhật ngay theo điều kiện đã chọn</small>
                  </div>
                </div>
                <span className="repair-toolbar-counter">
                  <strong>{filteredRepairs.length}</strong> / {repairs.length} nhiệm vụ · {groupedRepairs.length} nhóm
                </span>
              </div>

              <div className="repair-filters">
                <div className="repair-filter-field repair-search-field">
                  <span>Tìm kiếm</span>
                  <label className="repair-search">
                    <Search size={17} />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Mã bàn giao, mã đơn, serial, kỹ thuật viên..."
                    />
                    {search && (
                      <button type="button" onClick={() => setSearch('')} aria-label="Xóa nội dung tìm kiếm">
                        <X size={14} />
                      </button>
                    )}
                  </label>
                </div>

                <div className="repair-filter-field">
                  <span>Trạng thái</span>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    {STATUS_PILLS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="repair-date-filter-group">
                  <span className="repair-date-filter-label"><Calendar size={13} /> Ngày nhận</span>
                  <div>
                    <label className="repair-filter-field">
                      <span>Từ ngày</span>
                      <input
                        type="date"
                        value={dateFrom}
                        max={dateTo || undefined}
                        onChange={(e) => setDateFrom(e.target.value)}
                      />
                    </label>
                    <span className="repair-date-separator">→</span>
                    <label className="repair-filter-field">
                      <span>Đến ngày</span>
                      <input
                        type="date"
                        value={dateTo}
                        min={dateFrom || undefined}
                        onChange={(e) => setDateTo(e.target.value)}
                      />
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  className="repair-clear-filter"
                  onClick={clearFilters}
                  disabled={!hasFilters}
                >
                  <FilterX size={15} /> Xóa lọc
                </button>
              </div>
            </div>

            {/* Table */}
            <div className="repair-table-wrap">
              <table className="repair-table" role="table" aria-label="Danh sách đơn sửa chữa">
                <thead role="rowgroup">
                  <tr role="row">
                    <th className="repair-index-column">STT</th>
                    <th>Mã Đơn</th>
                    <th>Nhạc Cụ (Serial)</th>
                    <th>Kỹ Thuật Viên</th>
                    <th>Ngày Tiếp Nhận</th>
                    <th>Ghi Chú Yêu Cầu</th>
                    <th>Trạng Thái</th>
                    <th className="repair-actions-column">Thao Tác</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {repairsLoading && (
                    <tr role="row">
                      <td colSpan="8" className="repair-empty" role="cell">
                        <RefreshCw size={28} className="spin" />
                        <p>Đang tải danh sách đơn sửa chữa...</p>
                      </td>
                    </tr>
                  )}

                  {!repairsLoading && pagedRepairGroups.length === 0 && (
                    <tr role="row">
                      <td colSpan="8" className="repair-empty" role="cell">
                        <PackageOpen size={36} />
                        <p>Không tìm thấy đơn sửa chữa nào phù hợp.</p>
                      </td>
                    </tr>
                  )}

                  {!repairsLoading &&
                    pagedRepairGroups.map(group => (
                      <React.Fragment key={group.key}>
                        {(group.handoverCode || group.outboundOrderId) && (
                          <tr className="repair-handover-group-row" role="row">
                            <td colSpan="8" role="cell">
                              <div className="repair-handover-group-header">
                                <div className="repair-handover-group-title">
                                  <ClipboardList size={18} aria-hidden="true" />
                                  <strong>Đơn xuất hàng {group.handoverCode || group.outboundOrderCode || `#${group.outboundOrderId}`}</strong>
                                  <span className="repair-handover-group-count">
                                    {group.repairs.length === group.totalCount ? group.totalCount : `${group.repairs.length} / ${group.totalCount}`} nhiệm vụ
                                  </span>
                                </div>
                                {group.outboundOrderId && (
                                  <button type="button" className="repair-handover-group-link" onClick={() => navigate(`/outbound-orders/${group.outboundOrderId}`)}>
                                    Xem đơn xuất <ExternalLink size={14} aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                        {group.repairs.map((r, index) => {
                          const itemIndex = group.rowOffset + index + 1;
                          const requestNotes = getRepairRequestNotes(r.notes);
                          return (
                            <tr className="repair-list-row" role="row" key={r.repairOrderId}>
                              <td role="cell" data-label="STT" style={{ color: '#64748b', fontWeight: '600' }}>{itemIndex}</td>
                              <td role="cell" data-label="Mã đơn">
                                <span className="repair-order-code">#{r.repairOrderId}</span>
                              </td>
                              <td role="cell" data-label="Nhạc cụ (Serial)">
                                <div className="repair-instrument-cell">
                                  <strong>{r.serialNumber || r.inventoryNumber || `Đàn #${r.instrumentId}`}</strong>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                                    {[r.modelName, r.makerName].filter(Boolean).join(' - ') || 'Chưa có Model - Maker'}
                                  </span>
                                </div>
                              </td>
                              <td role="cell" data-label="Kỹ thuật viên">
                                <span className="repair-staff-badge">
                                  <User size={13} color="#64748b" />
                                  {r.technicianName || r.technicianUsername || 'Chưa phân công'}
                                </span>
                              </td>
                              <td role="cell" data-label="Ngày tiếp nhận">
                                <span className="repair-received-date">
                                  <Calendar size={13} color="#94a3b8" />
                                  {formatDate(r.createdAt)}
                                </span>
                              </td>
                              <td role="cell" data-label="Ghi chú yêu cầu">
                                <span
                                  className="repair-request-notes"
                                  title={requestNotes}
                                  style={{ color: requestNotes ? '#334155' : '#94a3b8' }}
                                >
                                  {requestNotes || '—'}
                                </span>
                              </td>
                              <td role="cell" data-label="Trạng thái">{formatRepairStatus(r)}</td>
                              <td role="cell" data-label="Thao tác">
                                <div className="repair-row-actions">
                                  <button
                                    type="button"
                                    className="repair-action-btn"
                                    title={`Xem chi tiết đơn sửa chữa #${r.repairOrderId}`}
                                    aria-label={`Xem chi tiết đơn sửa chữa #${r.repairOrderId}`}
                                    onClick={() => navigate(`/repair/${r.repairOrderId}`)}
                                  >
                                    <Eye size={17} aria-hidden="true" />
                                    <span className="repair-mobile-action-label" aria-hidden="true">Xem chi tiết</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {!repairsLoading && filteredRepairs.length > 0 && (
              <footer className="repair-pagination">
                <span>
                  Trang <strong>{page}</strong> / {totalPages} · {groupedRepairs.length} nhóm · {filteredRepairs.length} nhiệm vụ
                </span>

                <div className="repair-pagination-controls">
                  <button
                    type="button"
                    className="repair-pagination-btn"
                    disabled={page === 1}
                    onClick={() => setPage((p) => p - 1)}
                    aria-label="Trang trước"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      const showEllipsis = prev && p - prev > 1;
                      return (
                        <React.Fragment key={p}>
                          {showEllipsis && <span style={{ padding: '0 4px', color: '#94a3b8' }}>...</span>}
                          <button
                            type="button"
                            className={`repair-pagination-btn ${page === p ? 'active' : ''}`}
                            onClick={() => setPage(p)}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}

                  <button
                    type="button"
                    className="repair-pagination-btn"
                    disabled={page === totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    aria-label="Trang sau"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </footer>
            )}

          </section>

        </div>
      </main>
    </div>
  );
}
