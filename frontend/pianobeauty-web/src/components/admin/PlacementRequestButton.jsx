import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Loader2, Send, X } from "lucide-react";
import placementTaskService from "../../api/placementTaskService";
import { apiErrorMessage } from "../../api/apiError";
import "./PlacementTaskRequestPanel.css";

/**
 * UC-58A — Nút "Gửi yêu cầu sắp xếp" cho màn hình phiếu nhập kho.
 *
 * Panel `PlacementTaskRequestPanel` hiển thị form chọn nhân viên kho ngay dưới
 * danh sách container. Nút này là phiên bản rút gọn nằm trên đầu trang: mở
 * modal chọn nhân viên kho + ghi chú, rồi gửi yêu cầu xếp kho.
 *
 * Điều kiện gửi được (giống `CreateWarehousePlacementTaskCommand`):
 *   - Phiếu nhập đang ở trạng thái "Chờ xếp kho" (PendingPlacement);
 *   - Mọi cây đàn đã có vị trí đích.
 *
 * Khi phiếu xếp kho được tạo, phiếu nhập chuyển sang "Đang chuyển vào kho"
 * (InTransitToWarehouse). Đàn chỉ được ghi vào kho khi nhân viên kho hoàn thành
 * phiếu xếp kho.
 */
export default function PlacementRequestButton({
  receivingRecordId,
  status,
  staffUsers = [],
  missingLocationCount = 0,
  onCreated,
  label = "Gửi yêu cầu sắp xếp",
}) {
  const [open, setOpen] = useState(false);
  const [assigneeId, setAssigneeId] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const isPendingPlacement = status === "PendingPlacement";
  const canRequest = isPendingPlacement && missingLocationCount === 0 && staffUsers.length > 0;

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => setSuccess(""), 6000);
    return () => clearTimeout(timer);
  }, [success]);

  const title = useMemo(() => {
    if (!isPendingPlacement) return "Phiếu nhập phải ở trạng thái \"Chờ xếp kho\" thì mới gửi yêu cầu sắp xếp.";
    if (missingLocationCount > 0) return `Còn ${missingLocationCount} cây đàn chưa được chọn vị trí lưu kho.`;
    if (staffUsers.length === 0) return "Không tìm thấy nhân viên nào có vai trò Nhân viên kho (WAREHOUSE_STAFF).";
    return undefined;
  }, [isPendingPlacement, missingLocationCount, staffUsers.length]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!assigneeId) {
      setError("Vui lòng chọn nhân viên kho thực hiện sắp xếp.");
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
      setSuccess(
        `Đã gửi yêu cầu sắp xếp ${created?.taskCode || ""}. Phiếu nhập chuyển sang "Đang chuyển vào kho".`,
      );
      setAssigneeId("");
      setNotes("");
      onCreated?.(created);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể gửi yêu cầu sắp xếp."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className="sbm-btn sbm-btn-primary"
        disabled={!canRequest}
        title={title}
        onClick={() => {
          setError("");
          setSuccess("");
          setOpen(true);
        }}
        style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
      >
        <ClipboardList size={17} /> {label}
      </button>

      {open && (
        <div className="sbm-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="sbm-modal-container" style={{ maxWidth: "560px", width: "95%" }} role="dialog" aria-modal="true">
            <div className="sbm-modal-header-dark">
              <div>
                <h2 className="sbm-modal-title-light">Gửi yêu cầu sắp xếp</h2>
                <p className="sbm-modal-subtitle">
                  Giao cho nhân viên kho đưa đàn về đúng vị trí đã chọn. Đàn chỉ được ghi nhận vào kho khi nhân viên kho hoàn thành phiếu sắp xếp.
                </p>
              </div>
              <button type="button" className="sbm-modal-close-light" onClick={() => setOpen(false)} aria-label="Đóng">
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="sbm-modal-body" style={{ maxHeight: "70vh", overflowY: "auto", padding: "20px" }}>
                {error && <div className="ptr-alert ptr-alert-error" style={{ marginBottom: "12px" }}>{error}</div>}
                {success && <div className="ptr-alert ptr-alert-success" style={{ marginBottom: "12px" }}>{success}</div>}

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
                    <span>Còn {missingLocationCount} cây đàn chưa được chọn vị trí đích — cần chọn vị trí cho tất cả trước khi gửi yêu cầu sắp xếp.</span>
                  </div>
                )}
              </div>

              <div className="sbm-modal-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "10px", padding: "14px 20px", borderTop: "1px solid #e2e8f0" }}>
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setOpen(false)} disabled={submitting}>
                  Đóng
                </button>
                <button
                  type="submit"
                  className="ptr-btn ptr-btn-primary"
                  disabled={submitting || !assigneeId || missingLocationCount > 0}
                >
                  {submitting ? <Loader2 size={15} className="ptr-spin" /> : <Send size={15} />}
                  {submitting ? "Đang gửi..." : "Gửi yêu cầu sắp xếp"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
