import { useEffect, useMemo, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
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
  Filter,
  Check,
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import { getCurrentUser } from "../../api/authStorage.js";
import warehouseTransferService, { isTaskAssignedToUser } from "../../services/warehouseTransferService";
import "./WarehouseTransferTasks.css";

export default function WarehouseTransferTasks() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = getCurrentUser();
  const role = (currentUser?.role || currentUser?.roleCode || "").trim().toUpperCase();
  const isWarehouseStaff = ["WAREHOUSE_STAFF", "STAFF"].includes(role);
  const isOwner = ["BUSINESS_OWNER", "OWNER", "ADMIN"].includes(role);

  const [tasks, setTasks] = useState(() => warehouseTransferService.getAll());
  const [activeTab, setActiveTab] = useState("ALL"); // ALL | PENDING | COMPLETED
  const [searchTerm, setSearchTerm] = useState("");
  const [completingTask, setCompletingTask] = useState(null);
  const [completionNotes, setCompletionNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  useEffect(() => {
    // 1. Nạp từ local storage trước
    setTasks(warehouseTransferService.getAll());

    // 2. Tự động đồng bộ với backend để nạp các đàn đang chờ điều chuyển
    warehouseTransferService.syncWithBackend().then((synced) => {
      if (synced && Array.isArray(synced)) {
        setTasks(synced);
      }
    }).catch((error) => setToastMessage("Không thể tải nhiệm vụ: " + error.message));

    // 3. Đăng ký lắng nghe sự kiện cập nhật
    const unsubscribe = warehouseTransferService.subscribe((updated) => {
      setTasks(updated);
    });

    const handleFocus = () => {
      setTasks(warehouseTransferService.getAll());
      warehouseTransferService.syncWithBackend().then((synced) => {
        if (synced && Array.isArray(synced)) {
          setTasks(synced);
        }
      }).catch((error) => setToastMessage("Không thể tải nhiệm vụ: " + error.message));
    };
    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleFocus);

    let channel = null;
    try {
      channel = new BroadcastChannel("pb_warehouse_transfer_channel");
      channel.onmessage = () => {
        handleFocus();
      };
    } catch {}

    return () => {
      unsubscribe();
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleFocus);
      if (channel) {
        try { channel.close(); } catch {}
      }
    };
  }, []);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const handleConfirmComplete = async () => {
    if (!completingTask) return;
    setIsSubmitting(true);
    try {
      await warehouseTransferService.completeTask(
        completingTask.taskId,
        currentUser,
        completionNotes
      );
      showToast(`Đã hoàn tất điều chuyển đàn [Serial: ${completingTask.serialNumber}] sang vị trí thanh lý thành công!`);
      setCompletingTask(null);
      setCompletionNotes("");
    } catch (err) {
      alert("Đã xảy ra lỗi khi hoàn thành nhiệm vụ: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (isWarehouseStaff && !isTaskAssignedToUser(t, currentUser)) return false;
      if (activeTab === "PENDING" && t.status !== "Pending") return false;
      if (activeTab === "COMPLETED" && t.status !== "Completed") return false;
      if (activeTab === "CANCELLED" && t.status !== "Cancelled") return false;

      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const matchesSerial = (t.serialNumber || "").toLowerCase().includes(q);
        const matchesName = (t.instrumentName || "").toLowerCase().includes(q);
        const matchesId = (t.taskId || "").toLowerCase().includes(q);
        const matchesFrom = (t.fromLocationLabel || "").toLowerCase().includes(q);
        const matchesTo = (t.toLocationLabel || "").toLowerCase().includes(q);
        return matchesSerial || matchesName || matchesId || matchesFrom || matchesTo;
      }
      return true;
    });
  }, [tasks, activeTab, searchTerm, isWarehouseStaff, currentUser]);

  const visibleTasks = tasks.filter((task) => !isWarehouseStaff || isTaskAssignedToUser(task, currentUser));
  const totalCount = visibleTasks.length;
  const pendingCount = visibleTasks.filter((t) => t.status === "Pending").length;
  const completedCount = visibleTasks.filter((t) => t.status === "Completed").length;
  const cancelledCount = visibleTasks.filter((t) => t.status === "Cancelled").length;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="im-main-content">
          <div className="wtt-container">
            {toastMessage && (
              <div
                style={{
                  position: "fixed",
                  top: "80px",
                  right: "30px",
                  zIndex: 9999,
                  background: "#059669",
                  color: "#ffffff",
                  padding: "12px 20px",
                  borderRadius: "8px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontWeight: 600,
                  fontSize: "14px",
                }}
              >
                <CheckCircle2 size={18} />
                {toastMessage}
              </div>
            )}

            <div className="wtt-header">
              <h1 className="wtt-title">Nhiệm Vụ Điều Chuyển Kho</h1>
              <p className="wtt-subtitle">
                Quản lý và thực hiện các nhiệm vụ điều chuyển, sắp xếp vị trí đàn và hàng hóa trong kho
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
            <div className="wtt-toolbar">
              <div className="wtt-tabs">
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === "ALL" ? "active" : ""}`}
                  onClick={() => setActiveTab("ALL")}
                >
                  Tất cả ({totalCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === "PENDING" ? "active" : ""}`}
                  onClick={() => setActiveTab("PENDING")}
                >
                  Chờ thực hiện ({pendingCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === "COMPLETED" ? "active" : ""}`}
                  onClick={() => setActiveTab("COMPLETED")}
                >
                  Đã hoàn thành ({completedCount})
                </button>
                <button
                  type="button"
                  className={`wtt-tab-btn ${activeTab === "CANCELLED" ? "active" : ""}`}
                  onClick={() => setActiveTab("CANCELLED")}
                >
                  Đã hủy ({cancelledCount})
                </button>
              </div>

              <div className="wtt-search-box">
                <Search size={15} className="wtt-search-icon" />
                <input
                  type="text"
                  className="wtt-search-input"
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
                <table className="wtt-table">
                  <thead>
                    <tr>
                      <th style={{ width: "40px", textAlign: "center" }}>#</th>
                      <th>MÃ NHIỆM VỤ</th>
                      <th>THÔNG TIN ĐÀN</th>
                      <th>LỘ TRÌNH ĐIỀU CHUYỂN</th>
                      <th>NGƯỜI GIAO</th>
                      <th>NHÂN VIÊN THỰC HIỆN</th>
                      <th style={{ textAlign: "center" }}>TRẠNG THÁI</th>
                      <th style={{ textAlign: "center", width: "180px" }}>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTasks.map((task, idx) => (
                      <tr key={task.taskId || idx}>
                        <td style={{ textAlign: "center", color: "#64748b" }}>{idx + 1}</td>
                        <td>
                          <div className="wtt-task-id">{task.taskId}</div>
                          <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                            {task.typeLabel || "Điều chuyển"}
                          </div>
                        </td>
                        <td>
                          <div className="wtt-instrument-title">
                            {task.instrumentName}
                          </div>
                          <span className="wtt-serial-badge">
                            Serial: {task.serialNumber || "—"}
                          </span>
                        </td>
                        <td>
                          <div className="wtt-route-col">
                            <div className="wtt-route-item">
                              <span className="wtt-route-tag">Từ vị trí</span>
                              <span className="wtt-route-value">{task.fromLocationLabel}</span>
                            </div>
                            <div className="wtt-route-arrow">
                              <ArrowRight size={15} />
                            </div>
                            <div className="wtt-route-item">
                              <span className="wtt-route-tag">Đến vị trí thanh lý</span>
                              <span className="wtt-route-value destination">{task.toLocationLabel}</span>
                            </div>
                          </div>
                          {task.notes && (
                            <div style={{ fontSize: "11px", color: "#64748b", marginTop: "4px", fontStyle: "italic" }}>
                              Ghi chú: {task.notes}
                            </div>
                          )}
                        </td>
                        <td>
                          <strong>{task.assignedBy || "Owner"}</strong>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            {new Date(task.assignedAt).toLocaleDateString("vi-VN")}
                          </div>
                        </td>
                        <td>
                          <strong>{task.assignedStaffName || "Chưa phân công"}</strong>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {task.status === "Pending" ? (
                            <span className="wtt-status-badge pending">
                              <Clock size={12} /> Chờ thực hiện
                            </span>
                          ) : task.status === "Cancelled" ? (
                            <span className="wtt-status-badge" style={{ background: "#fee2e2", color: "#b91c1c" }}>
                              <X size={12} /> Đã hủy
                            </span>
                          ) : (
                            <span className="wtt-status-badge completed">
                              <CheckCircle2 size={12} /> Đã hoàn thành
                            </span>
                          )}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          {task.status === "Pending" && isWarehouseStaff && isTaskAssignedToUser(task, currentUser) ? (
                            <button
                              type="button"
                              className="wtt-btn-confirm"
                              onClick={() => {
                                setCompletingTask(task);
                                setCompletionNotes("Đã chuyển đàn vào vị trí lưu trữ thanh lý an toàn.");
                              }}
                            >
                              <Check size={14} /> Xác nhận hoàn thành
                            </button>
                          ) : task.status === "Pending" ? (
                            <span>Chờ nhân viên được giao xác nhận</span>
                          ) : task.status === "Cancelled" ? (
                            <div style={{ fontSize: "11px", color: "#b91c1c", fontWeight: 600 }}>
                              <div>Đã hủy bởi: {task.cancelledBy || "Owner"}</div>
                              <div>{task.cancelledAt ? new Date(task.cancelledAt).toLocaleDateString("vi-VN") : ""}</div>
                            </div>
                          ) : (
                            <div style={{ fontSize: "11px", color: "#059669", fontWeight: 600 }}>
                              <div>Hoàn thành bởi: {task.completedBy || "Staff"}</div>
                              <div>{new Date(task.completedAt).toLocaleDateString("vi-VN")}</div>
                            </div>
                          )}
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
          className="im-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isSubmitting) setCompletingTask(null);
          }}
        >
          <div className="im-modal wtt-confirm-modal" role="dialog" aria-modal="true">
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                <CheckCircle2 size={20} style={{ color: "#059669" }} />
                Xác Nhận Hoàn Thành Điều Chuyển
              </h3>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setCompletingTask(null)}
                disabled={isSubmitting}
              >
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              <p style={{ margin: "0 0 14px 0", color: "#334155" }}>
                Vui lòng xác nhận bạn đã hoàn thành vận chuyển cây đàn vào đúng vị trí thanh lý theo chỉ định:
              </p>

              <div className="wtt-confirm-summary">
                <div className="wtt-confirm-row">
                  <span>Cây đàn:</span>
                  <strong>{completingTask.instrumentName}</strong>
                </div>
                <div className="wtt-confirm-row">
                  <span>Số Serial:</span>
                  <strong style={{ fontFamily: "monospace" }}>{completingTask.serialNumber}</strong>
                </div>
                <div className="wtt-confirm-row">
                  <span>Từ vị trí:</span>
                  <strong>{completingTask.fromLocationLabel}</strong>
                </div>
                <div className="wtt-confirm-row">
                  <span>Đến vị trí thanh lý:</span>
                  <strong style={{ color: "#059669" }}>{completingTask.toLocationLabel}</strong>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "12px", fontWeight: 600, color: "#475569" }}>
                  Ghi chú hoàn thành (tùy chọn)
                </label>
                <textarea
                  className="im-input"
                  style={{ height: "70px", resize: "vertical", fontSize: "13px" }}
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
                style={{ background: "#059669", borderColor: "#059669" }}
                onClick={handleConfirmComplete}
                disabled={isSubmitting}
              >
                <Check size={15} style={{ marginRight: "6px" }} />
                {isSubmitting ? "Đang xử lý..." : "Xác nhận hoàn thành"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

