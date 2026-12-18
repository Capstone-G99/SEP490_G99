import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import MobileSelect from '../../components/common/MobileSelect';
import UnifiedLoading from '../../components/common/UnifiedLoading';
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
  ChevronDown,
  ChevronUp,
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
import modal from '../../services/modalService';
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

const MOBILE_QUERY = '(max-width: 768px)';
const STATUS_FILTER_ID = 'repair-instrument-status-filter';
const repairGroupKey = (repair) => {
  if (repair.repairAssignmentId) {
    return `assignment-${repair.repairAssignmentId}`;
  }
  const handoverCode = String(repair.sourceHandoverCode || '').trim();
  if (handoverCode) {
    return `handover-${handoverCode}`;
  }
  return repair.sourceOutboundOrderId
    ? `outbound-${repair.sourceOutboundOrderId}`
    : `repair-${repair.repairOrderId}`;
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
const technicianName = (repair) =>
  repair.technicianName || repair.technicianUsername || 'Chưa phân công';

function RepairGroupCard({ group, now, onChanged, onShowHistory, onCancel, renderStatus }) {
  const [showDeadlineActions, setShowDeadlineActions] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { allRepairs, visibleRepairs } = group;
  const first = allRepairs[0];
  const hasOutbound = first.sourceHandoverCode || first.sourceOutboundOrderId;
  const code = first.repairAssignmentId
    ? `SC-${first.repairAssignmentId}`
    : `#${first.repairOrderId}`;
  const title =
    hasOutbound && !first.repairAssignmentId
      ? `Sửa chữa theo đơn xuất ${first.sourceHandoverCode || first.sourceOutboundOrderCode || `#${first.sourceOutboundOrderId}`}`
      : `Đơn sửa chữa ${code}`;
  const open = allRepairs.filter((repair) => !CLOSED_STATUSES.includes(repair.status));
  const assigned = [...new Set((open.length ? open : allRepairs).map(technicianName))];
  const overdue = open.find((repair) => isRepairOverdue(repair, now));
  const overdueLabel = overdue?.isUnassigned
    ? 'Chưa phân công KTV'
    : overdue?.overdueRequestedAt
      ? 'Quá hạn · Chờ Owner xử lý'
      : 'Quá hạn · Chờ KTV gửi lý do';
  const completed = allRepairs.filter((repair) => repair.status === 'COMPLETED').length;
  const earliest = allRepairs.reduce(
    (oldest, repair) =>
      Date.parse(repair.createdAt) < Date.parse(oldest.createdAt) ? repair : oldest,
    first,
  );
  const headingId = `repair-group-${first.repairOrderId}`;
  const contentId = `${headingId}-content`;

  return (
    <article
      className="repair-order-group"
      aria-labelledby={headingId}
    >
      <header className="repair-order-group-header">
        <div className="repair-order-group-title">
          <h3 id={headingId}>{title}</h3>
          <span>{allRepairs.length} nhạc cụ</span>
          {allRepairs.length > 1 && (
            <span className="repair-order-progress">
              {completed}/{allRepairs.length} hoàn thành</span>
          )}
        </div>
        <div className="repair-order-group-actions">
          {!hasOutbound &&
            first.repairAssignmentId &&
            open.length > 0 &&
            open.every((repair) => repair.status === 'PENDING') && (
              <button
                type="button"
                className="repair-handover-group-link repair-icon-danger"
                title="Hủy đơn sửa chữa"
                aria-label="Hủy đơn sửa chữa"
                onClick={() => onCancel(first, null)}
              >
                <X
                  size={16}
                  aria-hidden="true"
                />
              </button>
            )}
          {(first.repairAssignmentId || allRepairs.length === 1) && (
            <button
              type="button"
              className="repair-handover-group-link"
              title="Lịch sử đơn"
              aria-label="Lịch sử đơn"
              onClick={() => onShowHistory(first)}
            >
              <History
                size={16}
                aria-hidden="true"
              />
            </button>
          )}
          {hasOutbound && first.sourceOutboundOrderId && (
            <Link
              className="repair-handover-group-link"
              title="Xem đơn xuất"
              aria-label="Xem đơn xuất"
              to={`/outbound-orders/${first.sourceOutboundOrderId}`}
            >
              <ExternalLink
                size={16}
                aria-hidden="true"
              />
            </Link>
          )}
          <button
            type="button"
            className="repair-group-collapse-button"
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
            aria-label={isCollapsed ? 'Mở rộng' : 'Thu gọn'}
            aria-controls={contentId}
            onClick={() => setIsCollapsed((current) => !current)}
          >
            {isCollapsed ? (
              <ChevronDown
                size={16}
                aria-hidden="true"
              />
            ) : (
              <ChevronUp
                size={16}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
        <dl className="repair-order-group-meta">
          <div>
            <dt>KTV phụ trách</dt>
            <dd>{assigned.join(', ')}</dd>
          </div>
          <div>
            <dt>Tiếp nhận</dt>
            <dd>{formatDateTime(earliest.createdAt)}</dd>
          </div>
          {first.deadline && (
            <div>
              <dt>Hạn hoàn thành</dt>
              <dd>{formatDateTime(first.deadline)}</dd>
            </div>
          )}
        </dl>
        {overdue && (
          <details
            className="repair-overdue-disclosure"
            onToggle={(event) => setShowDeadlineActions(event.currentTarget.open)}
          >
            <summary>
              <AlertTriangle
                size={15}
                aria-hidden="true"
              /> {overdueLabel}
              <span>
                {showDeadlineActions
                  ? 'Thu gọn'
                  : overdue.isUnassigned
                    ? 'Phân công KTV'
                    : 'Xử lý quá hạn'}
              </span>
            </summary>
            {showDeadlineActions && (
              <RepairDeadlinePanel
                order={overdue}
                owner
                now={now}
                onChanged={onChanged}
                showHeading={false}
              />
            )}
          </details>
        )}
      </header>

      <div
        id={contentId}
        hidden={isCollapsed}
      >
        {visibleRepairs.length < allRepairs.length && (
          <p className="repair-order-filtered-count">Đang hiển thị {visibleRepairs.length}/{allRepairs.length} nhạc cụ theo bộ lọc</p>
        )}
        <div className="repair-table-wrap">
          <table
            className="repair-table"
            role="table"
            aria-label={`Nhạc cụ trong ${title}`}
          >
            <thead role="rowgroup">
              <tr role="row">
                <th scope="col">Nhạc cụ</th>
                <th scope="col">Kỹ thuật viên</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Ghi chú yêu cầu</th>
                <th
                  scope="col"
                  className="repair-actions-column"
                >Thao tác</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {visibleRepairs.map((repair) => {
                const serial =
                  repair.serialNumber || repair.inventoryNumber || `Đàn #${repair.instrumentId}`;
                const instrumentName = [repair.makerName, repair.modelName]
                  .filter(Boolean)
                  .join(' ');
                const notes = getRepairRequestNotes(repair.notes);
                return (
                  <tr
                    className="repair-list-row"
                    role="row"
                    key={repair.repairOrderId}
                  >
                    <td
                      role="cell"
                      data-label="Nhạc cụ"
                      className="repair-list-instrument"
                    >
                      <div className="repair-instrument-cell">
                        <strong>{instrumentName || serial}</strong>
                        {instrumentName && (
                          <small>
                            {repair.serialNumber ? 'Serial' : 'Mã nhạc cụ'} {serial}
                          </small>
                        )}
                        {allRepairs.length > 1 && <small>Hạng mục #{repair.repairOrderId}</small>}
                        {repair.createdAt !== earliest.createdAt && (
                          <small>Tiếp nhận {formatDateTime(repair.createdAt)}</small>
                        )}
                      </div>
                    </td>
                    <td
                      role="cell"
                      data-label="Kỹ thuật viên"
                    >
                      {technicianName(repair)}
                    </td>
                    <td
                      role="cell"
                      data-label="Trạng thái"
                    >
                      {renderStatus(repair)}
                    </td>
                    <td
                      role="cell"
                      data-label="Ghi chú yêu cầu"
                      className="repair-list-notes"
                    >
                      <span className="repair-request-notes">{notes || '—'}</span>
                    </td>
                    <td
                      role="cell"
                      className="repair-list-actions"
                    >
                      <div className="repair-row-action-buttons">
                        <Link
                          className="repair-action-btn"
                          title="Xem chi tiết"
                          aria-label={`Xem chi tiết ${serial}, hạng mục ${repair.repairOrderId}`}
                          to={`/repair/${repair.repairOrderId}`}
                        >
                          <Eye
                            size={16}
                            aria-hidden="true"
                          />
                        </Link>
                        {!hasOutbound &&
                          first.repairAssignmentId &&
                          repair.status === 'PENDING' && (
                            <button
                              type="button"
                              className="repair-action-btn repair-icon-danger"
                              title="Hủy sửa chữa đàn"
                              onClick={() => onCancel(first, repair)}
                              aria-label={`Hủy sửa chữa ${serial}`}
                            >
                              <X
                                size={16}
                                aria-hidden="true"
                              />
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [search, setSearch] = useState('');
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
  const GROUPS_PER_PAGE = 10;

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
      const instrumentList = Array.isArray(instruments) ? instruments : instruments?.items || [];
      const modelList = Array.isArray(modelsResponse)
        ? modelsResponse
        : modelsResponse?.items || [];
      const brandList = Array.isArray(brandsResponse)
        ? brandsResponse
        : brandsResponse?.items || [];
      const instrumentById = new Map(
        instrumentList.map((item) => [String(item.instrumentId), item]),
      );
      const modelById = new Map(modelList.map((item) => [String(item.modelId), item]));
      const brandById = new Map(brandList.map((item) => [String(item.brandId), item]));

      const enrichedRepairs = (Array.isArray(data) ? data : []).map((repair) => {
        const instrument = instrumentById.get(String(repair.instrumentId));
        const model = modelById.get(String(instrument?.modelId));
        const maker = model?.brand || brandById.get(String(model?.brandId));
        return {
          ...repair,
          modelName: repair.modelName || instrument?.modelName || model?.modelName || null,
          makerName:
            repair.makerName ||
            instrument?.makerName ||
            instrument?.brandName ||
            maker?.brandName ||
            null,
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
    if (role && !isOwner) {
      return;
    }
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

  const handleCancel = async (first, repair) => {
    const reason = await modal.prompt({
      title: repair ? 'Hủy sửa chữa đàn' : 'Hủy đơn sửa chữa',
      message: repair
        ? 'Nhập lý do hủy sửa chữa nhạc cụ này.'
        : 'Nhập lý do hủy tất cả nhạc cụ đang chờ kiểm định trong phiếu.',
      placeholder: 'Lý do hủy...',
      required: true,
      confirmText: 'Xác nhận hủy',
      variant: 'danger',
    });
    if (!reason?.trim()) {
      return;
    }
    try {
      await repairService.cancelAssignment(
        first.repairAssignmentId,
        reason.trim(),
        repair?.repairOrderId ?? null,
      );
      await loadRepairs();
    } catch (error) {
      await modal.alert(apiErrorMessage(error, 'Không thể hủy sửa chữa.'), 'Không thể hủy', {
        variant: 'danger',
      });
    }
  };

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
      {repair.isSourceCancelled &&
        !['CANCELLED', 'UNREPAIRABLE'].includes(repair.status) &&
        formatStatusPill('CANCELLED')}
      {formatStatusPill(getRepairDisplayStatus(repair))}
      {repair.isSourceCancelled &&
        repair.canContinueAfterCancellation &&
        !['COMPLETED', 'CANCELLED', 'UNREPAIRABLE'].includes(repair.status) && (
          <span className="repair-status-pill in_progress">
            <Wrench size={12} /> Tiếp tục sửa</span>
        )}
    </span>
  );

  const overdueRepairs = useMemo(
    () => repairs.filter((repair) => isRepairOverdue(repair, now)),
    [repairs, now],
  );
  const filteredRepairs = useMemo(() => {
    const term = search.trim().toLowerCase().replace(/^#/, '');
    return repairs.filter((repair) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'OVERDUE'
          ? overdueRepairs.includes(repair)
          : getRepairDisplayStatus(repair) === statusFilter);
      const matchesCode =
        !term ||
        [
          String(repair.repairOrderId || ''),
          repair.repairAssignmentId ? `sc-${repair.repairAssignmentId}` : '',
          repair.repairAssignmentId ? String(repair.repairAssignmentId) : '',
          repair.sourceHandoverCode || '',
          repair.sourceOutboundOrderCode || '',
          repair.sourceOutboundOrderId ? String(repair.sourceOutboundOrderId) : '',
        ].some((code) => code.toLowerCase().includes(term));
      const outbound = Boolean(repair.sourceOutboundOrderId || repair.sourceHandoverCode);
      const matchesSource =
        sourceFilter === 'ALL' ||
        (sourceFilter === 'OUTBOUND' ? outbound : !outbound && !!repair.repairAssignmentId);
      return matchesStatus && matchesCode && matchesSource;
    });
  }, [repairs, overdueRepairs, statusFilter, sourceFilter, search]);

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
      if (!groups.has(key)) {
        groups.set(key, { key, allRepairs: [], visibleRepairs: [] });
      }
      const group = groups.get(key);
      group.allRepairs.push(repair);
      if (visible.has(repair)) {
        group.visibleRepairs.push(repair);
      }
    }
    return [...groups.values()].filter((group) => group.visibleRepairs.length > 0);
  }, [repairs, filteredRepairs]);

  const totalPages = Math.max(1, Math.ceil(groupedRepairs.length / GROUPS_PER_PAGE));
  const pagedRepairGroups = useMemo(() => {
    return groupedRepairs.slice((page - 1) * GROUPS_PER_PAGE, page * GROUPS_PER_PAGE);
  }, [groupedRepairs, page, GROUPS_PER_PAGE]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, sourceFilter, search]);

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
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
                <p
                  className="repair-linked-error"
                  role="alert"
                >
                  {linkedOrderError}
                </p>
              )}
              {linkedOrder && !linkedOrderLoading && (
                <>
                  <div className="repair-linked-grid">
                    <div>
                      <span>Nhạc cụ (Serial)</span>
                      <strong>
                        {linkedOrder.serialNumber ||
                          linkedOrder.inventoryNumber ||
                          `#${linkedOrder.instrumentId}`}
                      </strong>
                      {linkedOrder.serialNumber && linkedOrder.inventoryNumber && (
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Mã định danh: {linkedOrder.inventoryNumber}
                        </div>
                      )}
                    </div>
                    <div>
                      <span>Kỹ thuật viên phụ trách</span>
                      <strong>
                        {linkedOrder.technicianName ||
                          linkedOrder.technicianUsername ||
                          'Chưa phân công'}
                      </strong>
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

          <section
            className="repair-card"
            aria-labelledby="repair-list-title"
            aria-busy={repairsLoading}
          >
            <div className="repair-toolbar">
              <div className="repair-toolbar-heading">
                <div className="repair-toolbar-title">
                  <span className="repair-toolbar-icon">
                    <ClipboardList
                      size={17}
                      aria-hidden="true"
                    />
                  </span>
                  <h2 id="repair-list-title">Danh sách đơn sửa chữa</h2>
                </div>
                <div className="repair-toolbar-actions">
                  <label className="repair-code-search">
                    <Search
                      size={16}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                      placeholder="Tìm mã sửa chữa, đơn xuất"
                      aria-label="Tìm mã phiếu sửa chữa hoặc đơn xuất"
                    />
                  </label>
                  <div className="repair-status-filter">
                    <label
                      className="repair-filter-label"
                      htmlFor="repair-source-filter"
                    >Nguồn đơn sửa</label>
                    <select
                      id="repair-source-filter"
                      value={sourceFilter}
                      onChange={(event) => setSourceFilter(event.target.value)}
                    >
                      <option value="ALL">Tất cả nguồn đơn</option>
                      <option value="OWNER">Sửa chữa nội bộ</option>
                      <option value="OUTBOUND">Theo đơn xuất</option>
                    </select>
                  </div>
                  <div className="repair-status-filter">
                    <label
                      className="repair-filter-label"
                      htmlFor={STATUS_FILTER_ID}
                    >Trạng thái nhạc cụ</label>
                    {isMobile ? (
                      <MobileSelect
                        id={STATUS_FILTER_ID}
                        label="Trạng thái nhạc cụ"
                        value={statusFilter}
                        onChange={setStatusFilter}
                        options={STATUS_OPTIONS.map(({ value, label }) => ({
                          value,
                          label: `${label} (${value === 'ALL' ? repairs.length : (statusCounts.get(value) ?? 0)})`,
                        }))}
                      />
                    ) : (
                      <select
                        id={STATUS_FILTER_ID}
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                      >
                        {STATUS_OPTIONS.map(({ value, label }) => (
                          <option
                            key={value}
                            value={value}
                          >
                            {label} ({value === 'ALL' ? repairs.length : (statusCounts.get(value) ?? 0)})
                        </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <span className="repair-toolbar-counter">
                    <strong>{groupedRepairs.length}</strong> đơn/nhóm · {filteredRepairs.length} nhạc cụ
                  </span>
                </div>
              </div>
            </div>

            <div className="repair-order-groups">
              {repairsLoading ? (
                <UnifiedLoading message="Đang tải danh sách đơn sửa chữa..." />
              ) : pagedRepairGroups.length === 0 ? (
                !repairsError && (
                  <div className="repair-empty">
                    <PackageOpen
                      size={36}
                      aria-hidden="true"
                    />
                    <p>Không tìm thấy đơn sửa chữa phù hợp.</p>
                  </div>
                )
              ) : (
                pagedRepairGroups.map((group) => (
                  <RepairGroupCard
                    key={group.key}
                    group={group}
                    now={now}
                    onChanged={loadRepairs}
                    onShowHistory={setHistoryOrder}
                    onCancel={handleCancel}
                    renderStatus={formatRepairStatus}
                  />
                ))
              )}
            </div>

            {/* Pagination */}
            {!repairsLoading && filteredRepairs.length > 0 && (
              <footer className="repair-pagination">
                <PaginationSummary
                  count={Math.min(
                    GROUPS_PER_PAGE,
                    Math.max(0, groupedRepairs.length - (page - 1) * GROUPS_PER_PAGE),
                  )}
                  total={groupedRepairs.length}
                  label="đơn sửa chữa"
                />

                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onChange={setPage}
                />
              </footer>
            )}
          </section>
        </div>
      </main>
      {historyOrder && (
        <RepairHistoryModal
          repairOrderId={historyOrder.repairOrderId}
          repairAssignmentId={historyOrder.repairAssignmentId}
          onClose={() => setHistoryOrder(null)}
        />
      )}
    </div>
  );
}
