import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  X,
  Search,
  RefreshCw,
  ChevronDown,
  Wrench,
  User,
  ClipboardCheck,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { businessPost, businessError } from '../../api/businessService';
import axiosClient from '../../api/axiosClient';
import sparePartService from '../../api/sparePartService';
import { isWarrantyEligible } from '../../utils/warrantyEligibility';
import MobileSelect from '../common/MobileSelect';
import Pagination from '../common/Pagination';
import './WarrantyWorkflow.css';

const technicianLabel = (user) =>
  `${user.fullName || user.username} · ${user.activeRepairCount ?? 0} đàn đang sửa`;

export function WarrantyOrderSection({ order, technicianUsers, isSale, onChanged, children }) {
  const [open, setOpen] = useState(false);
  const [instrumentIds, setInstrumentIds] = useState([]);
  const [technicianId, setTechnicianId] = useState('');
  const [issue, setIssue] = useState('');
  const [issueError, setIssueError] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 600px)');
    const update = (event) => setIsMobile(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!message || refreshFailed) {
      return undefined;
    }
    const timer = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(timer);
  }, [message, refreshFailed]);
  const requests = Array.isArray(order.warrantyRequests) ? order.warrantyRequests : [];
  const eligible = (order.items || []).filter(
    (item) =>
      isWarrantyEligible(item) &&
      !requests.some(
        (request) =>
          Number(request.instrumentId) === Number(item.instrumentId) &&
          request.status === 'Assigned',
      ),
  );

  async function submit(event) {
    event.preventDefault();
    if (busy) {
      return;
    }
    if (!issue.trim()) {
      setIssueError('Vui lòng nhập mô tả sự cố hoặc yêu cầu của khách.');
      setError('');
      document.getElementById('warranty-issue')?.focus();
      return;
    }
    setIssueError('');
    if (!instrumentIds.length) {
      setError('Vui lòng chọn ít nhất một đàn cần bảo hành.');
      return;
    }
    if (!technicianId) {
      setError('Vui lòng chọn kỹ thuật viên phụ trách.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    setRefreshFailed(false);
    try {
      await businessPost(`dispatch-orders/${order.dispatchOrderId}/warranty`, {
        revision: order.revision,
        instrumentIds,
        technicianId: Number(technicianId),
        issueDescription: issue.trim(),
      });
      setOpen(false);
      setInstrumentIds([]);
      setTechnicianId('');
      setIssue('');
      setMessage('Đã giao yêu cầu bảo hành cho kỹ thuật viên.');
      try {
        await onChanged();
      } catch {
        setRefreshFailed(true);
        setMessage('Đã giao bảo hành, nhưng chưa tải lại được đơn. Vui lòng làm mới trang.');
      }
    } catch (cause) {
      setError(
        cause.response?.status === 404
          ? 'API bảo hành chưa khả dụng. Hãy khởi động lại backend và thử lại.'
          : businessError(cause) || 'Không thể giao bảo hành. Vui lòng thử lại.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="warranty-order-section"
      aria-label="Bảo hành đàn"
    >
      <div className="warranty-summary-row">
        {children}
        {isSale && order.status === 'Delivered' && eligible.length > 0 && (
          <button
            type="button"
            className="dispatch-btn primary warranty-request-button"
            onClick={() => {
              setError('');
              setIssueError('');
              setMessage('');
              setOpen(true);
            }}
          >
            <ShieldCheck size={16} /> Bảo hành</button>
        )}
      </div>
      {requests.length > 0 && (
        <details className="dispatch-sale-repair-request warranty-history">
          <summary className="dispatch-sale-repair-request-header">
            <span className="dispatch-sale-repair-request-icon">
              <ShieldCheck size={18} />
            </span>
            <div>
              <span className="dispatch-sale-repair-request-eyebrow">Bảo hành đàn</span>
              <strong>Yêu cầu bảo hành của khách</strong>
            </div>
            <span className="dispatch-sale-repair-request-status status-assigned">
              {requests.length} yêu cầu</span>
            <ChevronDown
              size={18}
              className="dispatch-sale-request-chevron"
              aria-hidden="true"
            />
          </summary>
          <div className="warranty-history-list">
            {requests.map((request) => {
              const instrument = order.items.find(
                (item) => Number(item.instrumentId) === Number(request.instrumentId),
              );
              const completed = request.status === 'Completed';
              return (
                <section
                  className="warranty-history-item"
                  key={request.id}
                >
                  <div className="warranty-history-item-header">
                    <strong>
                      {instrument?.modelName || 'Đàn'} · {instrument?.serialNumber || `#${request.instrumentId}`}
                    </strong>
                    <span
                      className={`dispatch-sale-repair-request-status ${completed ? 'status-approved' : 'status-assigned'}`}
                    >
                      {completed
                        ? request.result === 'Repaired'
                          ? 'Đã sửa được'
                          : 'Không sửa được'
                        : 'Đang bảo hành'}
                    </span>
                  </div>
                  <div className="dispatch-sale-repair-request-body">
                    <span>Mô tả sự cố / yêu cầu</span>
                    <p>{request.issueDescription || 'Đã ghi nhận yêu cầu bảo hành.'}</p>
                    <div className="dispatch-sale-repair-request-meta">
                      <Wrench size={14} />
                      <span>KTV phụ trách: {request.technicianName || 'Đang cập nhật'}.</span>
                    </div>
                    {completed && request.result === 'Repaired' && (
                      <div className="dispatch-sale-repair-request-meta">
                        <span>Linh kiện đã dùng: {request.parts?.length
                            ? request.parts
                                .map(
                                  (part) =>
                                    `${part.partName} × ${part.quantity} ${part.unit || ''}`,
                                )
                                .join(', ')
                            : 'Không dùng'}
                        </span>
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </details>
      )}
      {message && (
        <div
          role="status"
          className={`warranty-notice ${refreshFailed ? 'is-warning' : ''}`}
        >
          {refreshFailed ? (
            <AlertTriangle
              size={17}
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              size={17}
              aria-hidden="true"
            />
          )}
          <span>{message}</span>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setMessage('')}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {open && (
        <div
          className="dispatch-modal-backdrop"
          onMouseDown={() => !busy && setOpen(false)}
        >
          <div
            className="dispatch-modal dispatch-receive-return-modal dispatch-assign-repair-modal warranty-request-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="warranty-request-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="dispatch-modal-header">
              <div>
                <h3 id="warranty-request-title">
                  <ShieldCheck size={20} /> Yêu cầu bảo hành</h3>
                <p className="assign-repair-order">Đơn xuất {order.orderCode}</p>
              </div>
              <button
                type="button"
                className="dispatch-modal-close"
                onClick={() => setOpen(false)}
                disabled={busy}
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submit} noValidate>
              <div className="dispatch-modal-body">
                <p className="dispatch-modal-hint">Sales ghi nhận sự cố và chọn kỹ thuật viên phụ trách bảo hành tại nhà khách.</p>
                {error && (
                  <div
                    role="alert"
                    className="dispatch-form-error"
                  >
                    {error}
                  </div>
                )}
                <div className="dispatch-form-group">
                  <label htmlFor="warranty-issue">Mô tả sự cố / Yêu cầu của khách <span className="req">*</span>
                  </label>
                  <textarea
                    id="warranty-issue"
                    required
                    aria-invalid={Boolean(issueError)}
                    aria-describedby={issueError ? 'warranty-issue-error' : undefined}
                    rows={3}
                    maxLength={2000}
                    placeholder="Ví dụ: Phím bị kẹt, pedal bị kêu rè..."
                    value={issue}
                    onChange={(event) => {
                      setIssue(event.target.value);
                      if (event.target.value.trim()) setIssueError('');
                    }}
                  />
                  {issueError && <div id="warranty-issue-error" className="warranty-issue-error" role="alert">{issueError}</div>}
                </div>
                <fieldset
                  className="dispatch-form-group assign-repair-instruments"
                  disabled={busy}
                >
                  <legend>Chọn đàn cần bảo hành <span className="req">*</span>
                    <span className="assign-repair-count">Đã chọn {instrumentIds.length}/{eligible.length}
                    </span>
                  </legend>
                  <div className="assign-repair-instrument-list">
                    {eligible.map((item) => {
                      const id = Number(item.instrumentId);
                      const selected = instrumentIds.includes(id);
                      return (
                        <label
                          key={id}
                          className={`assign-repair-instrument ${selected ? 'is-selected' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={(event) =>
                              setInstrumentIds((current) =>
                                event.target.checked
                                  ? [...current, id]
                                  : current.filter((value) => value !== id),
                              )
                            }
                          />
                          <span className="assign-repair-instrument-info">
                            <strong>
                              {[item.brandName, item.modelName].filter(Boolean).join(' ') ||
                                'Đàn piano'}
                            </strong>
                            <span>Serial: <b>{item.serialNumber || 'Chưa có'}</b>
                            </span>
                          </span>
                          {selected && <span className="assign-repair-selected">Đã chọn</span>}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                <div className="dispatch-form-group warranty-technician-field">
                  <label htmlFor="warranty-technician">Kỹ thuật viên phụ trách <span className="req">*</span>
                  </label>
                  {isMobile ? (
                    <MobileSelect
                      id="warranty-technician"
                      label="Kỹ thuật viên phụ trách"
                      value={technicianId}
                      onChange={setTechnicianId}
                      disabled={busy}
                      options={[
                        { value: '', label: 'Chọn kỹ thuật viên' },
                        ...technicianUsers.map((user) => ({
                          value: String(user.userId || user.id),
                          label: technicianLabel(user),
                        })),
                      ]}
                    />
                  ) : (
                    <select
                      id="warranty-technician"
                      required
                      value={technicianId}
                      onChange={(event) => setTechnicianId(event.target.value)}
                    >
                      <option value="">Chọn kỹ thuật viên</option>
                      {technicianUsers.map((user) => (
                        <option
                          key={user.userId || user.id}
                          value={user.userId || user.id}
                        >
                          {technicianLabel(user)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <div className="dispatch-modal-footer">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setOpen(false)}
                  disabled={busy}
                >Hủy</button>
                <button
                  type="submit"
                  className="btn-primary"
                  disabled={busy}
                >
                  <ShieldCheck size={16} /> {busy ? 'Đang gửi...' : 'Giao bảo hành'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

export function technicianWarrantyRequests(orders, currentUserId) {
  return (Array.isArray(orders) ? orders : []).flatMap(order =>
    (order.warrantyRequests || [])
      .filter(request => String(request.technicianId) === String(currentUserId))
      .map(request => ({ order, request })),
  );
}

export function WarrantyTechnicianTasks({ currentUserId, onCountChange }) {
  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const [parts, setParts] = useState([]);
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState('Repaired');
  const [usedParts, setUsedParts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  async function load() {
    setLoading(true);
    try {
      const [response, partList] = await Promise.all([
        axiosClient.get('/api/v1/dispatch-orders', { cacheTtl: 0, deduplicate: false }),
        sparePartService.getAll(),
      ]);
      const found = technicianWarrantyRequests(response.data, currentUserId).map(
        ({ order, request }) => ({
          order,
          request,
          instrument: order.items.find(item => Number(item.instrumentId) === Number(request.instrumentId)),
        }),
      );
      found.sort((a, b) => {
        const statusOrder =
          Number(b.request.status === 'Assigned') - Number(a.request.status === 'Assigned');
        if (statusOrder) {
          return statusOrder;
        }
        const time = (value) => {
          const parsed = Date.parse(value || '');
          return Number.isFinite(parsed) ? parsed : 0;
        };
        return (
          time(b.request.requestedAt) - time(a.request.requestedAt) ||
          String(a.request.id).localeCompare(String(b.request.id))
        );
      });
      setTasks(found);
      onCountChange?.(found.length);
      setParts(Array.isArray(partList) ? partList : partList?.items || []);
      setSelected((current) =>
        found.some((task) => task.request.id === current) ? current : found[0]?.request.id || '',
      );
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, [currentUserId]);
  const filteredTasks = tasks.filter((item) => {
    const query = search.trim().toLocaleLowerCase('vi');
    const text = [
      item.order.orderCode,
      item.order.handoverInfo?.customerName,
      item.order.handoverInfo?.customerPhone,
      item.instrument?.modelName,
      item.instrument?.serialNumber,
    ]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase('vi');
    return (
      (statusFilter === 'ALL' || item.request.status === statusFilter) &&
      (!query || text.includes(query))
    );
  });
  const groups = [...filteredTasks.reduce((map, item) => {
    const id = String(item.order.dispatchOrderId);
    if (!map.has(id)) map.set(id, { order: item.order, tasks: [] });
    map.get(id).tasks.push(item);
    return map;
  }, new Map()).values()];
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
  const activePage = Math.min(page, totalPages);
  const visibleGroups = groups.slice((activePage - 1) * pageSize, activePage * pageSize);
  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);
  const task = filteredTasks.find((item) => item.request.id === selected);
  async function submit(event) {
    event.preventDefault();
    if (!task || busy) {
      return;
    }
    setError('');
    setMessage('');
    const selectedParts =
      result === 'Repaired'
        ? usedParts.map((part) => ({
            sparePartId: Number(part.sparePartId),
            quantity: Number(part.quantity),
          }))
        : [];
    if (
      selectedParts.some(
        (part) => !part.sparePartId || !Number.isInteger(part.quantity) || part.quantity <= 0,
      ) ||
      new Set(selectedParts.map((part) => part.sparePartId)).size !== selectedParts.length
    ) {
      setError('Chọn linh kiện khác nhau và nhập số lượng nguyên lớn hơn 0.');
      return;
    }
    setBusy(true);
    try {
      await businessPost(
        `dispatch-orders/${task.order.dispatchOrderId}/warranty/${task.request.id}/report`,
        {
          revision: task.order.revision,
          result,
          parts: selectedParts,
        },
      );
      setUsedParts([]);
      setMessage('Đã lưu kết quả bảo hành.');
      await load();
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div
        className="repair-task-filter-pills warranty-filters"
        aria-label="Lọc nhiệm vụ bảo hành"
      >
        {[
          ['ALL', 'Tất cả'],
          ['Assigned', 'Chờ báo kết quả'],
          ['Completed', 'Đã báo kết quả'],
        ].map(([value, label]) => (
          <button
            type="button"
            key={value}
            className={`repair-pill-btn ${statusFilter === value ? 'active' : ''}`}
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilter(value)}
          >
            {label} <span className="repair-pill-badge">
              {value === 'ALL'
                ? tasks.length
                : tasks.filter((item) => item.request.status === value).length}
            </span>
          </button>
        ))}
      </div>
      <div className="repair-task-split-view warranty-workspace">
        <aside className="repair-task-sidebar-card mobile-expanded warranty-task-list">
          <div className="repair-task-list-heading">
            <strong>Danh sách bảo hành</strong>
            <span>{groups.length} đơn/nhóm</span>
          </div>
          <div className="repair-task-search-bar">
            <Search
              size={18}
              aria-hidden="true"
            />
            <input
              aria-label="Tìm nhiệm vụ bảo hành"
              placeholder="Tìm mã đơn, khách hàng, số điện thoại..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <button
              type="button"
              className="warranty-refresh"
              onClick={load}
              disabled={loading}
              aria-label="Làm mới danh sách"
              title="Làm mới danh sách"
            >
              <RefreshCw size={17} />
            </button>
          </div>
          <div className="repair-task-list-container">
            {loading ? (
              <div className="warranty-list-empty">Đang tải...</div>
            ) : !filteredTasks.length ? (
              <div className="warranty-list-empty">
                <ShieldCheck
                  size={32}
                  aria-hidden="true"
                />
                <span>
                  {tasks.length
                    ? 'Không tìm thấy nhiệm vụ bảo hành.'
                    : 'Chưa có nhiệm vụ bảo hành.'}
                </span>
              </div>
            ) : (
              visibleGroups.map((group) => (
                <div key={group.order.dispatchOrderId} className="repair-task-group handover">
                  <div className="repair-task-group-header">
                    <div><span>Đơn xuất hàng</span><strong>{group.order.orderCode}</strong></div>
                    <span className="repair-task-group-count">{group.tasks.length} đàn</span>
                  </div>
                  <div className="repair-task-group-items">
                  {group.tasks.map((item) => (
                <button
                  type="button"
                  key={item.request.id}
                  className={`repair-task-item-card warranty-task-item ${selected === item.request.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelected(item.request.id);
                    setUsedParts([]);
                    setResult('Repaired');
                    setError('');
                    setMessage('');
                  }}
                >
                  <span className="warranty-item-header">
                    <strong>{item.request.ticketCode || `#${item.request.id}`}</strong>
                    <span
                      className={`warranty-status ${item.request.status === 'Assigned' ? 'pending' : 'done'}`}
                    >
                      {item.request.status === 'Assigned' ? 'Chờ báo kết quả' : 'Đã báo kết quả'}
                    </span>
                  </span>
                  <span>
                    {[item.instrument?.brandName, item.instrument?.modelName]
                      .filter(Boolean)
                      .join(' ') || 'Đàn piano'}
                  </span>
                  <small>Serial: {item.instrument?.serialNumber || item.request.instrumentId}
                  </small>
                </button>
                  ))}
                  </div>
                </div>
              ))
            )}
          </div>
          {!loading && filteredTasks.length > 0 && (
            <div className="repair-task-pagination">
              <span>Hiển thị {visibleGroups.length} / {groups.length} đơn/nhóm</span>
              <Pagination
                page={activePage}
                totalPages={totalPages}
                onChange={setPage}
                label="Phân trang nhiệm vụ bảo hành"
              />
            </div>
          )}
        </aside>
        <section className="repair-task-workspace-card warranty-task-detail">
          {task ? (
            <>
              <header className="repair-task-workspace-header warranty-detail-header">
                <div>
                  <h2>Bảo hành đàn - {task.order.orderCode}</h2>
                  <div className="warranty-header-meta">
                    <span>Khách hàng: <b>{task.order.handoverInfo?.customerName || '—'}</b>
                    </span>
                    <span>Trạng thái: <span
                        className={`warranty-status ${task.request.status === 'Assigned' ? 'pending' : 'done'}`}
                      >
                        {task.request.status === 'Assigned' ? 'Chờ báo kết quả' : 'Đã báo kết quả'}
                      </span>
                    </span>
                  </div>
                </div>
              </header>
              <div className="repair-task-workspace-body warranty-detail-body">
                <div className="warranty-info-grid">
                  <div className="warranty-info-card">
                    <h4>
                      <User size={17} /> Thông tin khách hàng</h4>
                    <p>
                      <strong>Tên khách:</strong> {task.order.handoverInfo?.customerName || '—'}
                    </p>
                    <p>
                      <strong>Số điện thoại:</strong> {task.order.handoverInfo?.customerPhone || '—'}
                    </p>
                    <p>
                      <strong>Địa chỉ:</strong> {task.order.handoverInfo?.deliveryAddress || '—'}
                    </p>
                  </div>
                  <div className="warranty-info-card">
                    <h4>
                      <Wrench size={17} /> Yêu cầu bảo hành</h4>
                    <p>
                      <strong>Sự cố khách phản ánh:</strong>
                    </p>
                    <p className="warranty-issue">{task.request.issueDescription || '—'}</p>
                  </div>
                </div>
                <div className="warranty-instrument-section">
                  <h4>Nhạc cụ cần bảo hành (1)</h4>
                  <div className="warranty-instrument-table">
                    <div>
                      <span>Mã đàn / Serial</span>
                      <span>Thương hiệu &amp; Model</span>
                    </div>
                    <div>
                      <strong>{task.instrument?.serialNumber || task.request.instrumentId}</strong>
                      <span>
                        {[task.instrument?.brandName, task.instrument?.modelName]
                          .filter(Boolean)
                          .join(' ') || 'Đàn piano'}
                      </span>
                    </div>
                  </div>
                </div>
                {task.request.status === 'Completed' ? (
                  <div className="warranty-result">
                    <strong>
                      <ClipboardCheck size={18} /> Kết quả: {task.request.result === 'Repaired' ? 'Sửa được' : 'Không sửa được'}
                    </strong>
                    {task.request.result === 'Repaired' && (
                      <p>Linh kiện đã dùng: {task.request.parts?.length
                          ? task.request.parts
                              .map(
                                (part) => `${part.partName} × ${part.quantity} ${part.unit || ''}`,
                              )
                              .join(', ')
                          : 'Không dùng'}
                      </p>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={submit}
                    className="warranty-form warranty-report-form"
                  >
                    <h4>
                      <ClipboardCheck size={18} /> Báo cáo kết quả bảo hành</h4>
                    <label>Kết quả<select
                        value={result}
                        onChange={(event) => {
                          setResult(event.target.value);
                          setUsedParts([]);
                        }}
                      >
                        <option value="Repaired">Sửa được</option>
                        <option value="Unrepairable">Không sửa được</option>
                      </select>
                    </label>
                    {result === 'Repaired' && (
                      <div className="warranty-parts">
                        <strong>Linh kiện đã dùng</strong>
                        <p>Để trống nếu không dùng linh kiện. Số lượng sẽ được trừ khỏi kho khi gửi báo cáo.</p>
                        {usedParts.map((part, index) => (
                          <div
                            className="warranty-part-row"
                            key={index}
                          >
                            <label>Linh kiện<select
                                aria-label={`Linh kiện ${index + 1}`}
                                required
                                value={part.sparePartId}
                                onChange={(event) =>
                                  setUsedParts((current) =>
                                    current.map((row, i) =>
                                      i === index
                                        ? { ...row, sparePartId: event.target.value }
                                        : row,
                                    ),
                                  )
                                }
                              >
                                <option value="">Chọn linh kiện</option>
                                {parts.map((item) => (
                                  <option
                                    key={item.sparePartId}
                                    value={item.sparePartId}
                                  >
                                    {item.partName} · Tồn {item.stockQuantity} {item.unit || ''}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <label>Số lượng<input
                                aria-label={`Số lượng linh kiện ${index + 1}`}
                                type="number"
                                min="1"
                                step="1"
                                required
                                value={part.quantity}
                                onChange={(event) =>
                                  setUsedParts((current) =>
                                    current.map((row, i) =>
                                      i === index ? { ...row, quantity: event.target.value } : row,
                                    ),
                                  )
                                }
                              />
                            </label>
                            <button
                              type="button"
                              className="warranty-part-remove"
                              aria-label={`Xóa linh kiện ${index + 1}`}
                              title="Xóa linh kiện"
                              onClick={() =>
                                setUsedParts((current) => current.filter((_, i) => i !== index))
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          className="repair-task-btn secondary warranty-add-part"
                          onClick={() =>
                            setUsedParts((current) => [
                              ...current,
                              { sparePartId: '', quantity: 1 },
                            ])
                          }
                        >
                          <Plus size={16} /> Thêm linh kiện</button>
                      </div>
                    )}
                    <div className="warranty-report-actions">
                      <button
                        type="submit"
                        className="repair-task-btn primary"
                        disabled={busy}
                      >
                        <ClipboardCheck size={16} /> {busy ? 'Đang gửi...' : 'Gửi kết quả bảo hành'}
                      </button>
                    </div>
                  </form>
                )}
                {message && <p role="status">{message}</p>}
              </div>
            </>
          ) : (
            <div className="repair-task-empty-state warranty-empty">
              <ShieldCheck
                size={48}
                aria-hidden="true"
              />
              <h3>Chưa chọn nhiệm vụ bảo hành</h3>
              <p>Chọn một nhiệm vụ ở danh sách bên trái để xem thông tin và báo kết quả.</p>
            </div>
          )}
          {error && (
            <p
              role="alert"
              className="warranty-error warranty-task-error"
            >
              {error}
            </p>
          )}
        </section>
      </div>
    </>
  );
}
