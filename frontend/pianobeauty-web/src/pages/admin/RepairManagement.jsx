import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import MobileSelect from '../../components/common/MobileSelect';
import {
  Wrench,
  Plus,
  Eye,
  X,
  Search,
  RefreshCw,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  PackageCheck,
  PackageOpen,
  ExternalLink,
  ClipboardList,
  History,
} from 'lucide-react';
import { getCurrentUser } from '../../api/authStorage';
import repairService from '../../api/repairService';
import instrumentService from '../../api/instrumentService';
import { brandService, instrumentModelService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import { getRepairDisplayStatus } from '../../utils/repairDisplayStatus';
import { getRepairRequestNotes } from '../../services/repairOrderNotes';
import RepairDeadlinePanel from '../../components/repairs/RepairDeadlinePanel';
import RepairHistoryModal from '../../components/repairs/RepairHistoryModal';
import { isRepairOverdue, useRepairClock } from '../../utils/repairDeadline';
import './RepairManagement.css';

const GROUPS_PER_PAGE = 12;
const MOBILE_QUERY = '(max-width: 768px)';
const STATUS_FILTER_ID = 'repair-instrument-status-filter';
const repairGroupKey = repair => {
  if (repair.repairAssignmentId) return `assignment-${repair.repairAssignmentId}`;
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

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'Tất cả trạng thái' },
  { value: 'OVERDUE', label: 'Quá hạn' },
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
  { value: 'REJECTED', label: 'Từ chối' },
  { value: 'CANCELLED', label: 'Đã hủy' },
];

const CLOSED_STATUSES = ['COMPLETED', 'CANCELLED', 'REJECTED', 'UNREPAIRABLE'];
const technicianName = repair => repair.technicianName || repair.technicianUsername || 'Chưa phân công';

function RepairGroupCard({ group, now, onChanged, onShowHistory, renderStatus }) {
  const [showDeadlineActions, setShowDeadlineActions] = useState(false);
  const { allRepairs, visibleRepairs } = group;
  const first = allRepairs[0];
  const hasOutbound = first.sourceHandoverCode || first.sourceOutboundOrderId;
  const code = first.repairAssignmentId ? `SC-${first.repairAssignmentId}` : `#${first.repairOrderId}`;
  const title = hasOutbound && !first.repairAssignmentId
    ? `Sửa chữa theo đơn xuất ${first.sourceHandoverCode || first.sourceOutboundOrderCode || `#${first.sourceOutboundOrderId}`}`
    : `Đơn sửa chữa ${code}`;
  const open = allRepairs.filter(repair => !CLOSED_STATUSES.includes(repair.status));
  const assigned = [...new Set((open.length ? open : allRepairs).map(technicianName))];
  const overdue = open.find(repair => isRepairOverdue(repair, now));
  const overdueLabel = overdue?.isUnassigned ? 'Chưa phân công KTV'
    : overdue?.overdueRequestedAt ? 'Quá hạn · Chờ Owner xử lý' : 'Quá hạn · Chờ KTV gửi lý do';
  const completed = allRepairs.filter(repair => repair.status === 'COMPLETED').length;
  const earliest = allRepairs.reduce((oldest, repair) => Date.parse(repair.createdAt) < Date.parse(oldest.createdAt) ? repair : oldest, first);
  const headingId = `repair-group-${first.repairOrderId}`;

  return (
    <article className="repair-order-group" aria-labelledby={headingId}>
      <header className="repair-order-group-header">
        <div className="repair-order-group-title">
          <h3 id={headingId}>{title}</h3>
          <span>{allRepairs.length} nhạc cụ</span>
          {allRepairs.length > 1 && <span className="repair-order-progress">{completed}/{allRepairs.length} hoàn thành</span>}
        </div>
        <div className="repair-order-group-actions">
          {(first.repairAssignmentId || allRepairs.length === 1) && (
            <button type="button" className="repair-handover-group-link" onClick={() => onShowHistory(first)}>
              <History size={14} aria-hidden="true" /> Lịch sử đơn
            </button>
          )}
          {hasOutbound && first.sourceOutboundOrderId && (
            <Link className="repair-handover-group-link" to={`/outbound-orders/${first.sourceOutboundOrderId}`}>
              Xem đơn xuất <ExternalLink size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
        <dl className="repair-order-group-meta">
          <div><dt>KTV phụ trách</dt><dd>{assigned.join(', ')}</dd></div>
          <div><dt>Tiếp nhận</dt><dd>{formatDateTime(earliest.createdAt)}</dd></div>
          {first.deadline && <div><dt>Hạn hoàn thành</dt><dd>{formatDateTime(first.deadline)}</dd></div>}
        </dl>
        {overdue && (
          <details className="repair-overdue-disclosure" onToggle={event => setShowDeadlineActions(event.currentTarget.open)}>
            <summary><AlertTriangle size={15} aria-hidden="true" /> {overdueLabel}
              <span>{showDeadlineActions ? 'Thu gọn' : overdue.isUnassigned ? 'Phân công KTV' : 'Xử lý quá hạn'}</span>
            </summary>
            {showDeadlineActions && <RepairDeadlinePanel order={overdue} owner now={now} onChanged={onChanged} showHeading={false} />}
          </details>
        )}
      </header>

      {visibleRepairs.length < allRepairs.length && (
        <p className="repair-order-filtered-count">Đang hiển thị {visibleRepairs.length}/{allRepairs.length} nhạc cụ theo bộ lọc</p>
      )}
      <div className="repair-table-wrap">
        <table className="repair-table" role="table" aria-label={`Nhạc cụ trong ${title}`}>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col">Nhạc cụ</th>
              <th scope="col">Kỹ thuật viên</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Ghi chú yêu cầu</th>
              <th scope="col" className="repair-actions-column">Chi tiết</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {visibleRepairs.map(repair => {
              const serial = repair.serialNumber || repair.inventoryNumber || `Đàn #${repair.instrumentId}`;
              const instrumentName = [repair.makerName, repair.modelName].filter(Boolean).join(' ');
              const notes = getRepairRequestNotes(repair.notes);
              return (
                <tr className="repair-list-row" role="row" key={repair.repairOrderId}>
                  <td role="cell" data-label="Nhạc cụ" className="repair-list-instrument">
                    <div className="repair-instrument-cell">
                      <strong>{instrumentName || serial}</strong>
                      {instrumentName && <small>{repair.serialNumber ? 'Serial' : 'Mã nhạc cụ'} {serial}</small>}
                      {allRepairs.length > 1 && <small>Hạng mục #{repair.repairOrderId}</small>}
                      {repair.createdAt !== earliest.createdAt && <small>Tiếp nhận {formatDateTime(repair.createdAt)}</small>}
                    </div>
                  </td>
                  <td role="cell" data-label="Kỹ thuật viên">{technicianName(repair)}</td>
                  <td role="cell" data-label="Trạng thái">{renderStatus(repair)}</td>
                  <td role="cell" data-label="Ghi chú yêu cầu" className="repair-list-notes"><span className="repair-request-notes">{notes || '—'}</span></td>
                  <td role="cell" className="repair-list-actions">
                    <Link className="repair-action-btn" aria-label={`Xem chi tiết ${serial}, hạng mục ${repair.repairOrderId}`} to={`/repair/${repair.repairOrderId}`}>
                      <Eye size={16} aria-hidden="true" /> Xem chi tiết
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </article>
  );
}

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
  const [historyOrder, setHistoryOrder] = useState(null);

  const [linkedOrder, setLinkedOrder] = useState(null);
  const [linkedOrderLoading, setLinkedOrderLoading] = useState(false);
  const [linkedOrderError, setLinkedOrderError] = useState('');

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const now = useRepairClock();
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

  const overdueRepairs = useMemo(() => repairs.filter(repair => isRepairOverdue(repair, now)), [repairs, now]);
  const filteredRepairs = useMemo(() => {
    if (statusFilter === 'ALL') return repairs;
    if (statusFilter === 'OVERDUE') return overdueRepairs;
    return repairs.filter(repair => getRepairDisplayStatus(repair) === statusFilter);
  }, [repairs, overdueRepairs, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts = new Map();
    for (const repair of repairs) {
      const status = getRepairDisplayStatus(repair);
      counts.set(status, (counts.get(status) || 0) + 1);
    }
    counts.set('OVERDUE', overdueRepairs.length);
    return counts;
  }, [repairs, overdueRepairs]);

  const groupedRepairs = useMemo(() => {
    const visible = new Set(filteredRepairs);
    const groups = new Map();
    for (const repair of repairs) {
      const key = repairGroupKey(repair);
      if (!groups.has(key)) groups.set(key, { key, allRepairs: [], visibleRepairs: [] });
      const group = groups.get(key);
      group.allRepairs.push(repair);
      if (visible.has(repair)) group.visibleRepairs.push(repair);
    }
    return [...groups.values()].filter(group => group.visibleRepairs.length > 0);
  }, [repairs, filteredRepairs]);

  const totalPages = Math.max(1, Math.ceil(groupedRepairs.length / GROUPS_PER_PAGE));
  const pagedRepairGroups = useMemo(() => {
    return groupedRepairs.slice((page - 1) * GROUPS_PER_PAGE, page * GROUPS_PER_PAGE);
  }, [groupedRepairs, page]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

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

          <section className="repair-card" aria-labelledby="repair-list-title" aria-busy={repairsLoading}>
            <div className="repair-toolbar">
              <div className="repair-toolbar-heading">
                <div className="repair-toolbar-title">
                  <span className="repair-toolbar-icon"><ClipboardList size={17} aria-hidden="true" /></span>
                  <h2 id="repair-list-title">Danh sách đơn sửa chữa</h2>
                </div>
                <div className="repair-toolbar-actions">
                  <div className="repair-status-filter">
                    <label htmlFor={STATUS_FILTER_ID}>Trạng thái nhạc cụ</label>
                    {isMobile ? <MobileSelect id={STATUS_FILTER_ID} label="Trạng thái nhạc cụ"
                      value={statusFilter} onChange={setStatusFilter}
                      options={STATUS_OPTIONS.map(({ value, label }) => ({ value,
                        label: `${label} (${value === 'ALL' ? repairs.length : (statusCounts.get(value) ?? 0)})`,
                      }))} /> : <select id={STATUS_FILTER_ID} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                      {STATUS_OPTIONS.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {label} ({value === 'ALL' ? repairs.length : (statusCounts.get(value) ?? 0)})
                        </option>
                      ))}
                    </select>}
                  </div>
                  <span className="repair-toolbar-counter">
                    <strong>{groupedRepairs.length}</strong> đơn/nhóm · {filteredRepairs.length} nhạc cụ
                  </span>
                </div>
              </div>
            </div>

            <div className="repair-order-groups">
              {repairsLoading ? (
                <div className="repair-empty" role="status"><RefreshCw size={28} className="spin" aria-hidden="true" />
                  <p>Đang tải danh sách đơn sửa chữa…</p></div>
              ) : pagedRepairGroups.length === 0 ? (
                !repairsError && <div className="repair-empty"><PackageOpen size={36} aria-hidden="true" />
                  <p>Không tìm thấy đơn sửa chữa phù hợp.</p></div>
              ) : pagedRepairGroups.map(group => (
                <RepairGroupCard key={group.key} group={group} now={now} onChanged={loadRepairs}
                  onShowHistory={setHistoryOrder} renderStatus={formatRepairStatus} />
              ))}
            </div>

            {/* Pagination */}
            {!repairsLoading && filteredRepairs.length > 0 && (
              <footer className="repair-pagination">
                <span>
                  Trang <strong>{page}</strong> / {totalPages}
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
      {historyOrder && <RepairHistoryModal repairOrderId={historyOrder.repairOrderId}
        repairAssignmentId={historyOrder.repairAssignmentId} onClose={() => setHistoryOrder(null)} />}
    </div>
  );
}
