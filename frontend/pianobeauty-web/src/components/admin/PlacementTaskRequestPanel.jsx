import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Loader2,
  MapPin,
  PackageCheck,
  Send,
  Truck,
} from "lucide-react";
import placementTaskService from "../../api/placementTaskService";
import { receivingService } from "../../api/supplyService";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authService";
import "./PlacementTaskRequestPanel.css";

const MANAGER_ROLES = ["BUSINESS_OWNER", "OWNER", "ADMIN"];

const TASK_STATUS_LABELS = {
  Assigned: "Chờ nhận việc",
  InProgress: "Đang xếp kho",
  Completed: "Đã xếp kho xong",
};

const TASK_STATUS_BADGES = {
  Assigned: "ptr-badge-gray",
  InProgress: "ptr-badge-purple",
  Completed: "ptr-badge-green",
};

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

/**
 * UC-58A / FE6.1 — Panel "Gửi yêu cầu xếp kho" hiển thị inline ngay dưới phần
 * container của phiếu nhập.
 *
 * Vòng đời mà panel này điều khiển:
 *   1. Business Owner đã xác nhận đủ số lượng thực tế → phiếu nhập chuyển sang
 *      "Chờ xếp kho" (<c>PendingPlacement</c>); đàn CHƯA vào kho.
 *   2. Owner xếp kho thủ công (chọn vị trí đích cho từng cây đàn ngay trên trang
 *      chi tiết phiếu nhập) → panel cho phép chọn nhân viên kho và gửi yêu cầu
 *      xếp kho ngay tại chỗ (không cần mở modal).
 *   3. Khi phiếu xếp kho được tạo, phiếu nhập chuyển sang "Đang chuyển vào kho"
 *      → panel hiển thị mã phiếu, người được giao và tiến độ xếp kho.
 *   4. Khi nhân viên kho bấm "Hoàn thành", đàn mới thực sự được ghi vào kho và
 *      phiếu nhập chuyển sang "Chờ xác nhận nhập kho" → panel hiển thị nút
 *      "Xác nhận nhập kho thành công" cho Business Owner.
 *
 * Panel không giữ state nghiệp vụ riêng: mọi thứ đọc từ server (task hiện có)
 * và chỉ gửi lệnh khi người dùng thao tác.
 */
export default function PlacementTaskRequestPanel({
  receivingRecordId,
  receivingCode,
  status,
  instruments = [],
  staffUsers = [],
  onChanged,
  onReloadRecord,
}) {
  const [task, setTask] = useState(null);
  const [loadingTask, setLoadingTask] = useState(false);
  const [assigneeId, setAssigneeId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const currentUser = useMemo(() => getCurrentUser() || {}, []);
  const currentRole = String(
    currentUser.role || currentUser.roleCode || currentUser.roleName || "",
  ).trim().toUpperCase();
  const isManager = MANAGER_ROLES.includes(currentRole);

  const missingLocationCount = useMemo(
    () => instruments.filter((inst) => !inst?.locationId).length,
    [instruments],
  );

  const loadTask = useCallback(async () => {
    if (!receivingRecordId) return;
    setLoadingTask(true);
    try {
      const result = await placementTaskService.getAll({
        receivingRecordId,
        page: 1,
        pageSize: 5,
      });
      const items = result?.items || [];
      // Ưu tiên phiếu chưa hoàn thành; nếu không có thì lấy phiếu mới nhất.
      const active = items.find((item) => item.status !== "Completed");
      setTask(active || items[0] || null);
    } catch {
      // Không chặn hiển thị panel nếu lỗi tải task.
      setTask(null);
    } finally {
      setLoadingTask(false);
    }
  }, [receivingRecordId]);

  useEffect(() => {
    loadTask();
  }, [loadTask]);

  useEffect(() => {
    if (!success) return undefined;
    const timer = setTimeout(() => setSuccess(""), 6000);
    return () => clearTimeout(timer);
  }, [success]);

  // Chỉ gửi yêu cầu xếp kho được khi phiếu đã ở trạng thái "Chờ xếp kho"
  // (Owner đã xác nhận đủ số lượng thực tế và đã xếp kho thủ công).
  const isPendingPlacement = status === "PendingPlacement";
  const awaitingQuantityConfirmation =
    status === "Draft" || status === "Inspecting" || status === "AwaitingManager";

  const canCreate = isManager
    && isPendingPlacement
    && instruments.length > 0
    && missingLocationCount === 0
    && !task;

  const awaitingConfirmation = status === "AwaitingWarehouseConfirmation";

  const handleCreate = async (event) => {
    event.preventDefault();
    if (!assigneeId) {
      setError("Vui lòng chọn nhân viên kho thực hiện xếp kho.");
      return;
    }

    setSubmitting(true);
    setError("");
    setSuccess("");
    try {
      const created = await placementTaskService.create(receivingRecordId, {
        assignedToUserId: Number(assigneeId),
        notes: notes?.trim() ? notes.trim() : null,
      });
      setTask(created);
      setAssigneeId("");
      setNotes("");
      setSuccess(
        `Đã gửi yêu cầu xếp kho ${created?.taskCode || ""}. Phiếu nhập chuyển sang "Đang chuyển vào kho".`,
      );
      await loadTask();
      onChanged?.();
      onReloadRecord?.();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo phiếu xếp kho."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReceipt = async () => {
    setConfirming(true);
    setError("");
    setSuccess("");
    try {
      await receivingService.confirmWarehouseReceipt(receivingRecordId);
      setSuccess("Đã xác nhận nhập kho thành công. Phiếu nhập đã hoàn tất.");
      onChanged?.();
      onReloadRecord?.();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xác nhận nhập kho."));
    } finally {
      setConfirming(false);
    }
  };

  const completedCount = task?.completedItemCount ?? 0;
  const totalCount = task?.totalItemCount ?? 0;

  return (
    <section className="ptr-panel">
      <header className="ptr-panel-header">
        <div>
          <span className="ptr-panel-eyebrow">XẾP KHO · UC-58A</span>
          <h3 className="ptr-panel-title">
            <ClipboardList size={18} /> Gửi yêu cầu xếp kho
          </h3>
          <p className="ptr-panel-help">
            {receivingCode ? `Phiếu nhập ${receivingCode} · ` : ""}
            Chọn nhân viên kho để giao việc đưa đàn về đúng vị trí đã chọn.
            Đàn chỉ được ghi nhận vào kho khi nhân viên kho hoàn thành phiếu xếp kho.
          </p>
        </div>
        {task && (
          <span className={`ptr-badge ${TASK_STATUS_BADGES[task.status] || "ptr-badge-gray"}`}>
            {TASK_STATUS_LABELS[task.status] || task.status}
          </span>
        )}
      </header>

      {error && <div className="ptr-alert ptr-alert-error">{error}</div>}
      {success && <div className="ptr-alert ptr-alert-success">{success}</div>}

      {loadingTask && (
        <div className="ptr-loading">
          <Loader2 size={15} className="ptr-spin" /> Đang tải phiếu xếp kho...
        </div>
      )}

      {!loadingTask && task && (
        <div className="ptr-task-summary">
          <div className="ptr-task-row">
            <span className="ptr-task-label">Mã phiếu</span>
            <strong>{task.taskCode || "—"}</strong>
          </div>
          <div className="ptr-task-row">
            <span className="ptr-task-label">Nhân viên được giao</span>
            <strong>{task.assignedToName || task.assignedToUsername || "—"}</strong>
          </div>
          <div className="ptr-task-row">
            <span className="ptr-task-label">Tiến độ</span>
            <strong>{completedCount}/{totalCount} đàn</strong>
          </div>
          {task.notes && (
            <div className="ptr-task-row">
              <span className="ptr-task-label">Ghi chú</span>
              <span>{task.notes}</span>
            </div>
          )}
          {task.status !== "Completed" && (
            <div className="ptr-transit-hint">
              <Truck size={15} />
              <span>
                Đàn đang chuyển vào kho. Đàn sẽ được ghi nhận vào tồn kho khi
                nhân viên kho bấm "Hoàn thành" phiếu xếp kho.
              </span>
            </div>
          )}
          {task.status === "Completed" && (
            <div className="ptr-transit-hint ptr-transit-hint-done">
              <PackageCheck size={15} />
              <span>Đàn đã được ghi nhận vào kho.</span>
            </div>
          )}
        </div>
      )}

      {!loadingTask && !task && canCreate && (
        <form className="ptr-form" onSubmit={handleCreate}>
          <label className="ptr-field">
            <span className="ptr-field-label">Nhân viên kho thực hiện *</span>
            <select
              className="ptr-input"
              required
              disabled={submitting}
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="">-- Chọn nhân viên kho --</option>
              {staffUsers.map((u) => (
                <option key={u.userId || u.id} value={u.userId || u.id}>
                  {u.fullName || u.username} ({u.username})
                </option>
              ))}
            </select>
            {staffUsers.length === 0 && (
              <small className="ptr-hint ptr-hint-warn">
                * Không tìm thấy nhân viên nào có vai trò Nhân viên kho (WAREHOUSE_STAFF).
              </small>
            )}
          </label>

          <label className="ptr-field">
            <span className="ptr-field-label">Ghi chú cho nhân viên kho</span>
            <input
              className="ptr-input"
              placeholder="VD: xếp theo thứ tự hàng A, ưu tiên khu trưng bày..."
              disabled={submitting}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>

          {missingLocationCount > 0 && (
            <div className="ptr-alert ptr-alert-warn">
              <MapPin size={14} />
              <span>
                Còn {missingLocationCount} nhạc cụ chưa được chọn vị trí đích — cần chọn
                vị trí cho tất cả trước khi tạo phiếu xếp kho.
              </span>
            </div>
          )}

          <div className="ptr-actions">
            <button
              type="submit"
              className="ptr-btn ptr-btn-primary"
              disabled={submitting || !assigneeId || missingLocationCount > 0}
            >
              {submitting ? <Loader2 size={15} className="ptr-spin" /> : <Send size={15} />}
              {submitting ? "Đang gửi..." : "Gửi yêu cầu xếp kho"}
            </button>
          </div>
        </form>
      )}

      {!loadingTask && !task && !canCreate && instruments.length > 0 && isManager
        && (isPendingPlacement || awaitingQuantityConfirmation) && (
        <div className="ptr-alert ptr-alert-warn">
          <MapPin size={14} />
          <span>
            {awaitingQuantityConfirmation
              ? "Hãy bấm \"Xác nhận đủ số lượng thực tế\" để phiếu chuyển sang \"Chờ xếp kho\", "
                + "sau đó chọn vị trí lưu kho cho từng cây đàn và gửi yêu cầu xếp kho."
              : `Còn ${missingLocationCount} nhạc cụ chưa được chọn vị trí đích.`}
          </span>
        </div>
      )}

      {awaitingConfirmation && (
        <div className="ptr-confirm-box">
          <div className="ptr-confirm-text">
            <CheckCircle2 size={16} />
            <span>
              Đàn đã được nhân viên kho xếp vào vị trí và ghi nhận vào kho.
              Vui lòng xác nhận nhập kho thành công để hoàn tất phiếu.
            </span>
          </div>
          {isManager && (
            <button
              type="button"
              className="ptr-btn ptr-btn-success"
              disabled={confirming}
              onClick={handleConfirmReceipt}
            >
              {confirming ? <Loader2 size={15} className="ptr-spin" /> : <CheckCircle2 size={15} />}
              {confirming ? "Đang xác nhận..." : "Xác nhận nhập kho thành công"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
