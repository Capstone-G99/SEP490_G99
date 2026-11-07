import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Package,
  Play,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import placementTaskService from "../../api/placementTaskService";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authStorage";
import { notificationService } from "../../services/notificationService";
import modal from "../../services/modalService";
import "./PlacementTaskManagement.css";

const STATUS_LABELS = {
  Assigned: "Chờ nhận việc",
  InProgress: "Đang xếp kho",
  Completed: "Hoàn thành",
};

const STATUS_BADGE_CLASS = {
  Assigned: "ptt-badge-gray",
  InProgress: "ptt-badge-purple",
  Completed: "ptt-badge-green",
};

const ITEM_STATUS_LABELS = {
  Pending: "Chờ xếp",
  Completed: "Đã xếp",
};

const PAGE_SIZE = 15;

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getCurrentRole = () => {
  const user = getCurrentUser();
  return String(user?.role || user?.roleCode || user?.roleName || "").trim().toUpperCase();
};

const isManagerRole = (role) => ["BUSINESS_OWNER", "OWNER", "ADMIN"].includes(role);

/**
 * UC-58A / FE6.1 — "Danh sách phiếu xếp kho".
 *
 * Business Owner: xem toàn bộ phiếu, lọc theo trạng thái / người được giao.
 * Warehouse Staff: chỉ thấy phiếu được giao cho chính mình (server đã giới hạn),
 * bắt đầu phiếu, xác nhận từng đàn và hoàn thành phiếu khi mọi mục đã xếp.
 */
export default function PlacementTaskManagement() {
  const navigate = useNavigate();
  const role = getCurrentRole();
  const isManager = isManagerRole(role);

  const [tasks, setTasks] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await placementTaskService.getAll({
        page,
        pageSize: PAGE_SIZE,
        status: statusFilter || undefined,
        search: search.trim() || undefined,
      });
      setTasks(result?.items || []);
      setTotal(result?.totalCount ?? result?.total ?? 0);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải danh sách phiếu xếp kho."));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = setTimeout(() => setSuccessMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [successMessage]);

  const totalPages = Math.max(1, Math.ceil((total || 0) / PAGE_SIZE));

  const openDetail = async (task) => {
    setDetailLoading(true);
    setError("");
    try {
      const result = await placementTaskService.getById(task.placementTaskId);
      setDetail(result);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải chi tiết phiếu xếp kho."));
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => setDetail(null);

  const handleStart = async (task) => {
    setActionLoading(true);
    setError("");
    try {
      const updated = await placementTaskService.start(task.placementTaskId);
      setDetail(updated);
      setSuccessMessage(`Đã bắt đầu phiếu ${updated.taskCode}.`);
      await loadTasks();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể bắt đầu phiếu xếp kho."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteItem = async (task, item) => {
    setActionLoading(true);
    setError("");
    try {
      const updated = await placementTaskService.completeItem(
        task.placementTaskId,
        item.placementTaskItemId,
        item.note || null,
      );
      setDetail(updated);
      setSuccessMessage(`Đã xác nhận xếp kho ${item.serialNumber || "mục"} vào vị trí đích.`);
      await loadTasks();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xác nhận mục xếp kho."));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompleteTask = async (task) => {
    setActionLoading(true);
    setError("");
    try {
      const updated = await placementTaskService.complete(task.placementTaskId);
      setDetail(updated);
      setSuccessMessage(
        `Đã hoàn thành phiếu ${updated.taskCode}. Đàn đã được ghi nhận vào kho — `
        + "Business Owner cần xác nhận nhập kho thành công.",
      );
      // UC-58A — Báo cho Business Owner (người tạo phiếu) xác nhận nhập kho.
      // Thông báo được lưu client-side (localStorage) theo pattern hiện có của dự án;
      // trạng thái server-side "Chờ xác nhận nhập kho" mới là nguồn chân lý.
      if (updated?.createdByUserId) {
        notificationService.add({
          type: "WAREHOUSE_PLACEMENT_COMPLETED",
          role: "OWNER",
          targetUserId: updated.createdByUserId,
          title: "Phiếu xếp kho hoàn thành — cần xác nhận nhập kho",
          desc: `Phiếu xếp kho ${updated.taskCode} đã hoàn thành (${updated.completedItemCount}/${updated.totalItemCount} đàn). `
            + "Đàn đã vào kho, vui lòng xác nhận nhập kho thành công.",
          time: "Vừa xong",
          data: {
            receivingRecordId: updated.receivingRecordId,
            receivingCode: updated.receivingCode,
            placementTaskId: updated.placementTaskId,
            taskCode: updated.taskCode,
          },
        });
      }
      await loadTasks();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể hoàn thành phiếu xếp kho."));
    } finally {
      setActionLoading(false);
    }
  };

  const pendingCount = useMemo(
    () => (detail?.items || []).filter((item) => item.status !== "Completed").length,
    [detail],
  );

  const canStart = detail && detail.status === "Assigned";
  const canCompleteTask = detail && detail.status !== "Completed" && pendingCount === 0 && (detail.items || []).length > 0;

  return (
    <div className="ptt-container">
      <div className="ptt-header">
        <div>
          <h1 className="ptt-title">
            <Package size={26} style={{ color: "#7c3aed" }} />
            Danh Sách Phiếu Xếp Kho
          </h1>
          <p className="ptt-subtitle">
            {isManager
              ? "Theo dõi và giao việc xếp kho cho nhân viên kho. Dữ liệu được lưu trên server."
              : "Các phiếu xếp kho được giao cho bạn. Xác nhận từng đàn đã vào vị trí đích để hoàn thành phiếu."}
          </p>
        </div>
        <button type="button" className="ptt-btn ptt-btn-outline" onClick={loadTasks} disabled={loading}>
          <RefreshCw size={15} className={loading ? "ptt-spin" : ""} /> Làm mới
        </button>
      </div>

      {error && <div className="ptt-alert ptt-alert-error">{error}</div>}
      {successMessage && <div className="ptt-alert ptt-alert-success">{successMessage}</div>}

      <div className="ptt-filter-bar">
        <div className="ptt-filter-item ptt-filter-grow">
          <label htmlFor="ptt-search">Tìm Kiếm</label>
          <div className="ptt-input-wrapper">
            <Search className="ptt-input-icon left" size={16} />
            <input
              id="ptt-search"
              type="text"
              placeholder="Tìm mã phiếu xếp kho, mã phiếu nhập, tên nhân viên..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>

        <div className="ptt-filter-item">
          <label htmlFor="ptt-status">Trạng Thái</label>
          <div className="ptt-input-wrapper">
            <select
              id="ptt-status"
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="Assigned">Chờ nhận việc</option>
              <option value="InProgress">Đang xếp kho</option>
              <option value="Completed">Hoàn thành</option>
            </select>
          </div>
        </div>
      </div>

      <div className="ptt-table-wrapper">
        <table className="ptt-table">
          <thead>
            <tr>
              <th>Mã Phiếu</th>
              <th>Phiếu Nhập</th>
              <th>Nhân Viên Được Giao</th>
              <th>Tiến Độ</th>
              <th>Trạng Thái</th>
              <th>Ngày Tạo</th>
              <th style={{ textAlign: "center" }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {loading && tasks.length === 0 && (
              <tr><td colSpan={7} className="ptt-empty"><Loader2 size={16} className="ptt-spin" /> Đang tải dữ liệu...</td></tr>
            )}
            {!loading && tasks.length === 0 && (
              <tr><td colSpan={7} className="ptt-empty">Không có phiếu xếp kho nào phù hợp.</td></tr>
            )}
            {tasks.map((task) => (
              <tr key={task.placementTaskId}>
                <td><strong>{task.taskCode}</strong></td>
                <td>{task.receivingCode || `Receiving #${task.receivingRecordId}`}</td>
                <td>{task.assignedToName || task.assignedToUsername || "—"}</td>
                <td>{task.completedItemCount}/{task.totalItemCount} đàn</td>
                <td>
                  <span className={`ptt-badge ${STATUS_BADGE_CLASS[task.status] || "ptt-badge-gray"}`}>
                    {STATUS_LABELS[task.status] || task.status}
                  </span>
                </td>
                <td>{formatDateTime(task.createdAt)}</td>
                <td className="ptt-actions-cell">
                  <button
                    type="button"
                    className="ptt-btn ptt-btn-primary ptt-btn-sm"
                    onClick={() => openDetail(task)}
                  >
                    <Archive size={14} /> Chi tiết
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ptt-pagination">
        <span>Tổng {total} phiếu · Trang {page}/{totalPages}</span>
        <div className="ptt-pagination-actions">
          <button type="button" className="ptt-btn ptt-btn-outline ptt-btn-sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            <ChevronLeft size={14} /> Trước
          </button>
          <button type="button" className="ptt-btn ptt-btn-outline ptt-btn-sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
            Sau <ChevronRight size={14} />
          </button>
        </div>
      </div>

      {detail && (
        <div className="ptt-modal-overlay" onClick={closeDetail}>
          <div className="ptt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="ptt-modal-header">
              <div>
                <h2 className="ptt-modal-title">Phiếu xếp kho {detail.taskCode}</h2>
                <p className="ptt-modal-subtitle">
                  Phiếu nhập: {detail.receivingCode || detail.receivingRecordId} · Nhân viên: {detail.assignedToName || "—"}
                </p>
              </div>
              <button type="button" className="ptt-modal-close" onClick={closeDetail} aria-label="Đóng">
                <X size={18} />
              </button>
            </div>

            {detail.notes && <div className="ptt-notes">Ghi chú: {detail.notes}</div>}

            <div className="ptt-modal-body">
              <div className="ptt-detail-summary">
                <span className={`ptt-badge ${STATUS_BADGE_CLASS[detail.status] || "ptt-badge-gray"}`}>
                  {STATUS_LABELS[detail.status] || detail.status}
                </span>
                <span>Tiến độ: {detail.completedItemCount}/{detail.totalItemCount} đàn</span>
                <span>Bắt đầu: {formatDateTime(detail.startedAt)}</span>
                <span>Hoàn thành: {formatDateTime(detail.completedAt)}</span>
              </div>

              <div className="ptt-detail-table-wrapper">
                <table className="ptt-table">
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Serial</th>
                      <th>Thương Hiệu / Model</th>
                      <th>Vị Trí Đích</th>
                      <th>Trạng Thái</th>
                      <th>Thời Điểm Xác Nhận</th>
                      <th style={{ textAlign: "center" }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.items || []).map((item, index) => (
                      <tr key={item.placementTaskItemId}>
                        <td>{index + 1}</td>
                        <td>{item.serialNumber || "—"}</td>
                        <td>
                          {[item.brandName, item.modelName].filter(Boolean).join(" ") || item.instrumentTypeName || "—"}
                        </td>
                        <td>
                          <span className="ptt-location">
                            <MapPin size={13} /> {item.targetLocationCode || "—"}
                          </span>
                          {item.targetLocationName && <small className="ptt-location-name">{item.targetLocationName}</small>}
                        </td>
                        <td>
                          <span className={`ptt-badge ${item.status === "Completed" ? "ptt-badge-green" : "ptt-badge-gray"}`}>
                            {ITEM_STATUS_LABELS[item.status] || item.status}
                          </span>
                        </td>
                        <td>{formatDateTime(item.completedAt)}</td>
                        <td className="ptt-actions-cell">
                          {item.status === "Completed" ? (
                            <span className="ptt-done-mark"><CheckCircle2 size={15} /> Đã xếp</span>
                          ) : (
                            <button
                              type="button"
                              className="ptt-btn ptt-btn-primary ptt-btn-sm"
                              disabled={actionLoading || detail.status === "Completed"}
                              onClick={() => handleCompleteItem(detail, item)}
                            >
                              <CheckCircle2 size={14} /> Xác nhận
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {(detail.items || []).length === 0 && (
                      <tr><td colSpan={7} className="ptt-empty">Phiếu không có mục xếp kho nào.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ptt-modal-footer">
              <button type="button" className="ptt-btn ptt-btn-outline" onClick={closeDetail}>Đóng</button>
              {canStart && (
                <button type="button" className="ptt-btn ptt-btn-primary" disabled={actionLoading} onClick={() => handleStart(detail)}>
                  <Play size={15} /> Bắt đầu
                </button>
              )}
              <button
                type="button"
                className="ptt-btn ptt-btn-success"
                disabled={!canCompleteTask || actionLoading}
                title={pendingCount > 0 ? "Còn mục chưa xác nhận" : ""}
                onClick={() => handleCompleteTask(detail)}
              >
                <CheckCircle2 size={15} /> Hoàn thành phiếu
              </button>
            </div>
          </div>
        </div>
      )}

      {detailLoading && (
        <div className="ptt-modal-overlay">
          <div className="ptt-modal ptt-modal-loading">
            <Loader2 size={22} className="ptt-spin" /> Đang tải chi tiết phiếu...
          </div>
        </div>
      )}
    </div>
  );
}
