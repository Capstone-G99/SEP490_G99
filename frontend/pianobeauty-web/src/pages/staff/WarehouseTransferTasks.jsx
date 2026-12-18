import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Search,
  PackageCheck,
  MapPin,
  X,
  AlertCircle,
  Music,
  User,
  ArrowRight,
  ArrowLeft,
  Filter,
  Check,
  Eye,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import { getCurrentUser } from '../../api/authStorage.js';
import warehouseTransferService, {
  canManageArrangement,
  isArrangementTask,
  isTaskAssignedToUser,
} from '../../services/warehouseTransferService';
import modal from '../../services/modalService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import './WarehouseTransferTasks.css';

function ArrangementMoves({ task }) {
  return (
    <ol className="wtt-arrangement-moves">
      {task.moves.map((move) => (
        <li key={move.instrumentId}>
          <strong>
            {move.instrumentName} · {move.serialNumber}
          </strong>
          <span>
            {move.fromLocationCode}{' '}
            <ArrowRight
              size={13}
              aria-label="sang"
            />{' '}
            {move.toLocationCode}
          </span>
        </li>
      ))}
    </ol>
  );
}

function TransferTaskDetail({ task, onBack }) {
  return (
    <div className="wtt-detail-page">
      <div className="wtt-detail-page-header">
        <button
          type="button"
          className="wtt-detail-back"
          onClick={onBack}
        >
          <ArrowLeft size={17} /> Quay lại danh sách
        </button>
        <div>
          <h1>Chi Tiết Nhiệm Vụ Điều Chuyển</h1>
          <p>
            {task.taskId} · {task.typeLabel || 'Điều chuyển'}
          </p>
        </div>
      </div>

      <div className="wtt-detail-grid">
        <section className="wtt-detail-card">
          <h2>
            <Music size={18} /> Thông tin nhiệm vụ
          </h2>
          <div className="wtt-detail-fields">
            <div>
              <span>Mã nhiệm vụ</span>
              <strong>{task.taskId}</strong>
            </div>
            <div>
              <span>Loại nhiệm vụ</span>
              <strong>{task.typeLabel || 'Điều chuyển'}</strong>
            </div>
            <div>
              <span>Thông tin đàn</span>
              <strong>{task.instrumentName || `${task.moves?.length || 0} cây đàn`}</strong>
            </div>
            {!isArrangementTask(task) && (
              <div>
                <span>Số Serial</span>
                <strong>{task.serialNumber || '—'}</strong>
              </div>
            )}
            <div>
              <span>Người giao</span>
              <strong>{task.assignedBy || 'Owner'}</strong>
            </div>
            <div>
              <span>Thời gian giao</span>
              <strong>{formatDateTime(task.assignedAt)}</strong>
            </div>
            <div>
              <span>Nhân viên thực hiện</span>
              <strong>{task.assignedStaffName || 'Chưa phân công'}</strong>
            </div>
            {task.deadline && (
              <div>
                <span>Hạn hoàn thành</span>
                <strong>{formatDateTime(task.deadline)}</strong>
              </div>
            )}
          </div>
        </section>

        <section className="wtt-detail-card wtt-detail-status-card">
          <h2>
            <Clock size={18} /> Trạng thái
          </h2>
          {task.status === 'Pending' ? (
            <span className="wtt-status-badge pending">
              <Clock size={12} /> Chờ thực hiện
            </span>
          ) : task.status === 'Cancelled' ? (
            <span className="wtt-status-badge cancelled">
              <X size={12} /> Đã hủy
            </span>
          ) : (
            <span className="wtt-status-badge completed">
              <CheckCircle2 size={12} /> Đã hoàn thành
            </span>
          )}
          {task.status === 'Completed' && (
            <p>
              Hoàn thành bởi: <strong>{task.completedBy || 'Staff'}</strong>
              <br />
              {formatDateTime(task.completedAt)}
            </p>
          )}
          {task.status === 'Cancelled' && (
            <p>
              Đã hủy bởi: <strong>{task.cancelledBy || 'Owner'}</strong>
              <br />
              {formatDateTime(task.cancelledAt, '')}
            </p>
          )}
        </section>
      </div>

      <section
        className="wtt-detail-card wtt-detail-route"
        aria-labelledby="wtt-detail-route-title"
      >
        <h2 id="wtt-detail-route-title">
          <MapPin size={18} /> Lộ trình điều chuyển
        </h2>
        {isArrangementTask(task) ? (
          <ArrangementMoves task={task} />
        ) : (
          <div className="wtt-route-col">
            <div className="wtt-route-item">
              <span className="wtt-route-tag">Từ vị trí</span>
              <span className="wtt-route-value">{task.fromLocationLabel || '—'}</span>
            </div>
            <div
              className="wtt-route-arrow"
              aria-hidden="true"
            >
              <ArrowRight size={18} />
            </div>
            <div className="wtt-route-item">
              <span className="wtt-route-tag">Đến vị trí</span>
              <span className="wtt-route-value destination">{task.toLocationLabel || '—'}</span>
            </div>
          </div>
        )}
      </section>

      {task.notes && (
        <div className="wtt-detail-notes">
          <strong>Ghi chú:</strong> {task.notes}
        </div>
      )}
    </div>
  );
}

export default function WarehouseTransferTasks() {
  const currentUser = getCurrentUser();
  const role = (currentUser?.role || currentUser?.roleCode || '').trim().toUpperCase();
  const isWarehouseStaff = ['WAREHOUSE_STAFF', 'STAFF'].includes(role);
  const isOwner = ['BUSINESS_OWNER', 'OWNER', 'ADMIN'].includes(role);
  const canArrange = canManageArrangement(role);

  const [tasks, setTasks] = useState(() => warehouseTransferService.getAll());
  const [activeTab, setActiveTab] = useState('ALL'); // ALL | PENDING | COMPLETED
  const [searchTerm, setSearchTerm] = useState('');
  const [completingTask, setCompletingTask] = useState(null);
  const [cancellingTaskId, setCancellingTaskId] = useState(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [viewingTask, setViewingTask] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    // 1. Nạp từ local storage trước
    setTasks(warehouseTransferService.getAll());

    // 2. Tự động đồng bộ với backend để nạp các đàn đang chờ điều chuyển
    warehouseTransferService
      .syncWithBackend()
      .then((synced) => {
        if (synced && Array.isArray(synced)) {
          setTasks(synced);
        }
      })
      .catch((error) => setToastMessage('Không thể tải nhiệm vụ: ' + error.message));

    // 3. Đăng ký lắng nghe sự kiện cập nhật
    const unsubscribe = warehouseTransferService.subscribe((updated) => {
      setTasks(updated);
    });

    const handleFocus = () => {
      setTasks(warehouseTransferService.getAll());
      warehouseTransferService
        .syncWithBackend()
        .then((synced) => {
          if (synced && Array.isArray(synced)) {
            setTasks(synced);
          }
        })
        .catch((error) => setToastMessage('Không thể tải nhiệm vụ: ' + error.message));
    };
    window.addEventListener('focus', handleFocus);
    window.addEventListener('storage', handleFocus);

    let channel = null;
    try {
      channel = new BroadcastChannel('pb_warehouse_transfer_channel');
      channel.onmessage = () => {
        handleFocus();
      };
    } catch {}

    return () => {
      unsubscribe();
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('storage', handleFocus);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleConfirmComplete = async () => {
    if (!completingTask) {
      return;
    }
    setIsSubmitting(true);
    try {
      await warehouseTransferService.completeTask(
        completingTask.taskId,
        currentUser,
        completionNotes,
      );
      showToast(
        isArrangementTask(completingTask)
          ? 'Đã hoàn thành sắp xếp kho và cập nhật vị trí đàn.'
          : `Đã hoàn tất điều chuyển đàn [Serial: ${completingTask.serialNumber}] sang vị trí thanh lý thành công!`,
      );
      setCompletingTask(null);
      setCompletionNotes('');
    } catch (err) {
      alert(apiErrorMessage(err, 'Đã xảy ra lỗi khi hoàn thành nhiệm vụ.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const cancelArrangement = async (task) => {
    const confirmed = await modal.confirm({
      title: 'Hủy nhiệm vụ sắp xếp kho',
      message: 'Nhân viên sẽ không còn có thể xác nhận nhiệm vụ này.',
      variant: 'danger',
      confirmText: 'Hủy nhiệm vụ',
    });
    if (!confirmed) {
      return;
    }
    setCancellingTaskId(task.taskId);
    try {
      await warehouseTransferService.cancelTask(task.taskId);
      showToast('Đã hủy nhiệm vụ sắp xếp kho.');
    } catch (cause) {
      alert(apiErrorMessage(cause, 'Không thể hủy nhiệm vụ.'));
    } finally {
      setCancellingTaskId(null);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (isWarehouseStaff && !isTaskAssignedToUser(t, currentUser)) {
        return false;
      }
      if (activeTab === 'PENDING' && t.status !== 'Pending') {
        return false;
      }
      if (activeTab === 'COMPLETED' && t.status !== 'Completed') {
        return false;
      }
      if (activeTab === 'CANCELLED' && t.status !== 'Cancelled') {
        return false;
      }

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchesSerial = (t.serialNumber || '').toLowerCase().includes(q);
        const matchesName = (t.instrumentName || '').toLowerCase().includes(q);
        const matchesId = (t.taskId || '').toLowerCase().includes(q);
        const matchesFrom = (t.fromLocationLabel || '').toLowerCase().includes(q);
        const matchesTo = (t.toLocationLabel || '').toLowerCase().includes(q);
        const matchesMove = t.moves?.some((move) =>
          [move.instrumentName, move.serialNumber, move.fromLocationCode, move.toLocationCode].some(
            (value) =>
              String(value || '')
                .toLowerCase()
                .includes(q),
          ),
        );
        return matchesSerial || matchesName || matchesId || matchesFrom || matchesTo || matchesMove;
      }
      return true;
    });
  }, [tasks, activeTab, searchTerm, isWarehouseStaff, currentUser]);

  const visibleTasks = tasks.filter(
    (task) => !isWarehouseStaff || isTaskAssignedToUser(task, currentUser),
  );
  const totalCount = visibleTasks.length;
  const pendingCount = visibleTasks.filter((t) => t.status === 'Pending').length;
  const completedCount = visibleTasks.filter((t) => t.status === 'Completed').length;
  const cancelledCount = visibleTasks.filter((t) => t.status === 'Cancelled').length;

  if (viewingTask) {
    return (
      <div className="personnel-layout wtt-layout">
        <Sidebar />
        <main className="personnel-main">
          <Header />
          <div className="im-main-content">
            <div className="wtt-container">
              <TransferTaskDetail
                task={viewingTask}
                onBack={() => setViewingTask(null)}
              />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="personnel-layout wtt-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="im-main-content">
          <div className="wtt-container">
            {toastMessage && (
              <div
                className="wtt-toast"
                role="status"
              >
                <CheckCircle2 size={18} />
                {toastMessage}
              </div>
            )}

            <div className="wtt-header">
              <h1 className="wtt-title">Nhiệm Vụ Điều Chuyển Kho</h1>
              <p className="wtt-subtitle">
                Quản lý và thực hiện các nhiệm vụ điều chuyển, sắp xếp vị trí đàn và hàng hóa trong
                kho
              </p>
            </div>

            {/* Thống kê KPIs */}
            <div className="wtt-stats-grid">
              <div className="wtt-stat-card">
                <div className="wtt-stat-icon-wrap total">
                  <ArrowLeftRight size={22} />
                </div>
                <div>
                  <div className="wtt-stat-val">{totalCount}</div>
                  <div className="wtt-stat-label">Tổng số nhiệm vụ</div>
                </div>
              </div>

              <div className="wtt-stat-card">
                <div className="wtt-stat-icon-wrap pending">
                  <Clock size={22} />
                </div>
                <div>
                  <div className="wtt-stat-val">{pendingCount}</div>
                  <div className="wtt-stat-label">Chờ thực hiện</div>
                </div>
              </div>

              <div className="wtt-stat-card">
                <div className="wtt-stat-icon-wrap completed">
                  <CheckCircle2 size={22} />
                </div>
                <div>
                  <div className="wtt-stat-val">{completedCount}</div>
                  <div className="wtt-stat-label">Đã hoàn thành</div>
                </div>
              </div>

              <div className="wtt-stat-card">
                <div className="wtt-stat-icon-wrap cancelled">
                  <X size={22} />
                </div>
                <div>
                  <div className="wtt-stat-val">{cancelledCount}</div>
                  <div className="wtt-stat-label">Đã hủy</div>
                </div>
              </div>
            </div>

            {/* Toolbar: Tabs & Search */}
            <div
              className="wtt-toolbar"
              role="search"
              aria-label="Lọc nhiệm vụ điều chuyển"
            >
              <div
                className="wtt-tabs"
                role="group"
                aria-label="Trạng thái nhiệm vụ"
              >
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === 'ALL' ? 'active' : ''}`}
                  aria-pressed={activeTab === 'ALL'}
                  onClick={() => setActiveTab('ALL')}
                >
                  Tất cả ({totalCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === 'PENDING' ? 'active' : ''}`}
                  aria-pressed={activeTab === 'PENDING'}
                  onClick={() => setActiveTab('PENDING')}
                >
                  Chờ thực hiện ({pendingCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === 'COMPLETED' ? 'active' : ''}`}
                  aria-pressed={activeTab === 'COMPLETED'}
                  onClick={() => setActiveTab('COMPLETED')}
                >
                  Đã hoàn thành ({completedCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === 'CANCELLED' ? 'active' : ''}`}
                  aria-pressed={activeTab === 'CANCELLED'}
                  onClick={() => setActiveTab('CANCELLED')}
                >
                  Đã hủy ({cancelledCount})
                </button>
              </div>

              <div className="wtt-search-box">
                <Search
                  size={15}
                  className="wtt-search-icon"
                />
                <input
                  type="search"
                  className="wtt-search-input"
                  aria-label="Tìm theo mã nhiệm vụ, serial, model hoặc vị trí"
                  placeholder="Tìm kiếm theo serial, model, vị trí..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            {/* Bảng danh sách nhiệm vụ */}
            <div className="wtt-card-container">
              {filteredTasks.length === 0 ? (
                <div className="wtt-empty-state">
                  <div className="wtt-empty-icon">
                    <PackageCheck size={48} />
                  </div>
                  <h3>Không có nhiệm vụ điều chuyển nào</h3>
                  <p>Hiện không tìm thấy nhiệm vụ phù hợp với điều kiện lọc hiện tại.</p>
                </div>
              ) : (
                <table
                  className="wtt-table"
                  role="table"
                  aria-label="Danh sách nhiệm vụ điều chuyển"
                >
                  <thead role="rowgroup">
                    <tr role="row">
                      <th
                        role="columnheader"
                        scope="col"
                        className="wtt-row-number"
                        style={{ width: '40px', textAlign: 'center' }}
                      >
                        #
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                      >
                        MÃ NHIỆM VỤ
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                      >
                        THÔNG TIN ĐÀN
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                      >
                        NGƯỜI GIAO
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                      >
                        NHÂN VIÊN THỰC HIỆN
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                        style={{ textAlign: 'center' }}
                      >
                        TRẠNG THÁI
                      </th>
                      <th
                        role="columnheader"
                        scope="col"
                        style={{ textAlign: 'center', width: '260px' }}
                      >
                        THAO TÁC
                      </th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {filteredTasks.map((task, idx) => (
                      <tr
                        role="row"
                        key={task.taskId || idx}
                      >
                        <td
                          role="cell"
                          className="wtt-row-number"
                          style={{ textAlign: 'center', color: '#64748b' }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          role="cell"
                          className="wtt-task-identity"
                        >
                          <div className="wtt-task-id">{task.taskId}</div>
                          <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                            {task.typeLabel || 'Điều chuyển'}
                          </div>
                        </td>
                        <td
                          role="cell"
                          className="wtt-task-instrument"
                        >
                          <div className="wtt-instrument-title">{task.instrumentName}</div>
                          {!isArrangementTask(task) && (
                            <span className="wtt-serial-badge">
                              Serial: {task.serialNumber || '—'}
                            </span>
                          )}
                        </td>
                        <td
                          role="cell"
                          data-label="Người giao"
                        >
                          <strong>{task.assignedBy || 'Owner'}</strong>
                          <div style={{ fontSize: '11px', color: '#64748b' }}>
                            {formatDateTime(task.assignedAt)}
                          </div>
                        </td>
                        <td
                          role="cell"
                          data-label="Nhân viên thực hiện"
                        >
                          <strong>{task.assignedStaffName || 'Chưa phân công'}</strong>
                          {task.deadline && (
                            <div className="wtt-task-deadline">
                              Hạn: {formatDateTime(task.deadline)}
                              {task.status === 'Pending' &&
                                Date.parse(task.deadline) < Date.now() && (
                                  <strong> · Quá hạn</strong>
                                )}
                            </div>
                          )}
                        </td>
                        <td
                          role="cell"
                          className="wtt-task-status"
                        >
                          {task.status === 'Pending' ? (
                            <span className="wtt-status-badge pending">
                              <Clock size={12} /> Chờ thực hiện
                            </span>
                          ) : task.status === 'Cancelled' ? (
                            <span className="wtt-status-badge cancelled">
                              <X size={12} /> Đã hủy
                            </span>
                          ) : (
                            <span className="wtt-status-badge completed">
                              <CheckCircle2 size={12} /> Đã hoàn thành
                            </span>
                          )}
                        </td>
                        <td
                          role="cell"
                          className="wtt-task-action"
                        >
                          <div className="wtt-action-group">
                            <button
                              type="button"
                              className="wtt-btn-detail"
                              onClick={() => setViewingTask(task)}
                            >
                              <Eye size={14} /> Xem chi tiết
                            </button>
                            {task.status === 'Pending' &&
                            isWarehouseStaff &&
                            isTaskAssignedToUser(task, currentUser) ? (
                              <button
                                type="button"
                                className="wtt-btn-confirm"
                                onClick={() => {
                                  setCompletingTask(task);
                                  setCompletionNotes(
                                    isArrangementTask(task)
                                      ? ''
                                      : 'Đã chuyển đàn vào vị trí lưu trữ thanh lý an toàn.',
                                  );
                                }}
                              >
                                <Check size={14} /> Xác nhận hoàn thành
                              </button>
                            ) : task.status === 'Pending' &&
                              isArrangementTask(task) &&
                              canArrange ? (
                              <button
                                type="button"
                                className="wtt-btn-confirm"
                                disabled={cancellingTaskId === task.taskId}
                                onClick={() => cancelArrangement(task)}
                              >
                                <X size={14} /> Hủy nhiệm vụ
                              </button>
                            ) : task.status === 'Pending' ? (
                              <span>Chờ nhân viên được giao xác nhận</span>
                            ) : task.status === 'Cancelled' ? (
                              <div style={{ fontSize: '11px', color: '#b91c1c', fontWeight: 600 }}>
                                <div>Đã hủy bởi: {task.cancelledBy || 'Owner'}</div>
                                <div>{formatDateTime(task.cancelledAt, '')}</div>
                              </div>
                            ) : (
                              <div style={{ fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                                <div>Hoàn thành bởi: {task.completedBy || 'Staff'}</div>
                                <div>{formatDateTime(task.completedAt)}</div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modal xác nhận hoàn thành nhiệm vụ */}
      {completingTask && (
        <div
          className="im-modal-overlay wtt-confirm-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) {
              setCompletingTask(null);
            }
          }}
        >
          <div
            className="im-modal wtt-confirm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="wtt-confirm-title"
          >
            <div className="im-modal-header">
              <h3
                id="wtt-confirm-title"
                className="im-modal-title"
              >
                <CheckCircle2
                  size={20}
                  style={{ color: '#059669' }}
                />
                Xác Nhận Hoàn Thành Điều Chuyển
              </h3>
              <button
                type="button"
                className="im-close-btn"
                aria-label="Đóng xác nhận điều chuyển"
                onClick={() => setCompletingTask(null)}
                disabled={isSubmitting}
              >
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              <p style={{ margin: '0 0 14px 0', color: '#334155' }}>
                {isArrangementTask(completingTask)
                  ? 'Xác nhận sau khi tất cả đàn đã ở đúng vị trí trong phương án:'
                  : 'Vui lòng xác nhận bạn đã hoàn thành vận chuyển cây đàn vào đúng vị trí thanh lý theo chỉ định:'}
              </p>

              {isArrangementTask(completingTask) ? (
                <ArrangementMoves task={completingTask} />
              ) : (
                <div className="wtt-confirm-summary">
                  <div className="wtt-confirm-row">
                    <span>Cây đàn:</span>
                    <strong>{completingTask.instrumentName}</strong>
                  </div>
                  <div className="wtt-confirm-row">
                    <span>Số Serial:</span>
                    <strong style={{ fontFamily: 'monospace' }}>
                      {completingTask.serialNumber}
                    </strong>
                  </div>
                  <div className="wtt-confirm-row">
                    <span>Từ vị trí:</span>
                    <strong>{completingTask.fromLocationLabel}</strong>
                  </div>
                  <div className="wtt-confirm-row">
                    <span>Đến vị trí thanh lý:</span>
                    <strong style={{ color: '#059669' }}>{completingTask.toLocationLabel}</strong>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label
                  htmlFor="wtt-completion-notes"
                  style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}
                >
                  Ghi chú hoàn thành (tùy chọn)
                </label>
                <textarea
                  id="wtt-completion-notes"
                  className="im-input wtt-completion-notes"
                  placeholder="Nhập ghi chú hoặc tình trạng đàn sau khi xếp vào vị trí..."
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="im-modal-footer">
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={() => setCompletingTask(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="im-btn im-btn-primary"
                style={{ background: '#059669', borderColor: '#059669' }}
                onClick={handleConfirmComplete}
                disabled={isSubmitting}
              >
                <Check
                  size={15}
                  style={{ marginRight: '6px' }}
                />
                {isSubmitting ? 'Đang xử lý...' : 'Xác nhận hoàn thành'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
