import React, { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  Wrench,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  RotateCcw,
  ExternalLink,
  ClipboardCheck,
  Building,
  Calendar,
  Check,
  ChevronRight,
  Package
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { receivingService } from "../../api/supplyService.js";
import { getCurrentUser } from "../../api/authService.js";
import { apiErrorMessage } from "../../api/apiError.js";
import "./UsedPianoAssessmentStaff.css";

function isUsedInstrument(inst) {
  const cond = (inst?.condition || "").trim().toLowerCase();
  return ["used", "old", "cu", "cũ"].includes(cond);
}

export function getRecordAssessmentStatus(rec, currentDetail) {
  // If this record is currently open in detail workspace, compute from detail for instantaneous UI reactivity
  if (currentDetail && Number(currentDetail.receivingRecordId) === Number(rec.receivingRecordId)) {
    const used = (currentDetail.instruments || []).filter(isUsedInstrument);
    const total = used.length;
    const assessed = used.filter(
      (i) => i.repairAssessmentStatus === "Repairable" || i.repairAssessmentStatus === "Unrepairable"
    ).length;

    if (total === 0) {
      return { status: "NONE", label: "Không có đàn cũ", badgeClass: "badge-gray", total, assessed };
    }
    if (assessed === total) {
      return { status: "COMPLETED", label: "Đã hoàn tất", badgeClass: "badge-completed", total, assessed };
    }
    if (assessed > 0) {
      return { status: "IN_PROGRESS", label: `Đang đánh giá (${assessed}/${total})`, badgeClass: "badge-in-progress", total, assessed };
    }
    return { status: "PENDING", label: `Chờ đánh giá (0/${total})`, badgeClass: "badge-pending", total, assessed };
  }

  // From backend summary fields
  const total = rec.totalUsedInstruments ?? 0;
  const assessed = rec.assessedUsedInstruments ?? 0;
  const overall = rec.repairAssessmentOverallStatus;

  if (overall === "Completed" || (total > 0 && assessed === total)) {
    return { status: "COMPLETED", label: "Đã hoàn tất", badgeClass: "badge-completed", total, assessed };
  }
  if (overall === "InProgress" || (total > 0 && assessed > 0)) {
    return { status: "IN_PROGRESS", label: `Đang đánh giá (${assessed}/${total})`, badgeClass: "badge-in-progress", total, assessed };
  }
  if (total > 0 || overall === "Pending") {
    return { status: "PENDING", label: total > 0 ? `Chờ đánh giá (0/${total})` : "Chờ đánh giá", badgeClass: "badge-pending", total, assessed };
  }

  // Fallback for general status
  if (rec.status === "AwaitingRepairAssessment") {
    return { status: "PENDING", label: "Chờ đánh giá", badgeClass: "badge-pending", total: 0, assessed: 0 };
  }
  return { status: "COMPLETED", label: "Đã hoàn tất", badgeClass: "badge-completed", total: 0, assessed: 0 };
}

export default function UsedPianoAssessmentStaff() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const currentUser = getCurrentUser();

  const currentUserId = currentUser?.userId ? Number(currentUser.userId) : 0;
  const currentRole = (currentUser?.role || "").toUpperCase();
  const isTechnician = currentRole === "REPAIR_TECHNICIAN";
  const isAdminOrManager = ["ADMIN", "WAREHOUSE_MANAGER", "MANAGER"].includes(currentRole);

  const [records, setRecords] = useState([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedRecordId, setSelectedRecordId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | PENDING | COMPLETED
  const [notes, setNotes] = useState({});
  const [assessingId, setAssessingId] = useState(null);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Load list of receiving records
  const loadRecords = async () => {
    setLoadingList(true);
    try {
      const data = await receivingService.getAll({ pageSize: 100 });
      const items = Array.isArray(data) ? data : data?.items || [];
      
      // Filter records that need repair assessment or are assigned to this technician
      const relevant = items.filter((r) => {
        if (isTechnician) {
          // Technician sees records assigned to them or awaiting assessment
          return Number(r.repairTechnicianId) === currentUserId || r.status === "AwaitingRepairAssessment";
        }
        // Admins/managers see any with a repair technician assigned or active receiving records
        return Boolean(r.repairTechnicianId) || ["AwaitingRepairAssessment", "Draft", "Inspecting"].includes(r.status);
      });

      setRecords(relevant);

      // Select initial record from URL or first available
      const urlRecordId = searchParams.get("recordId");
      if (urlRecordId && relevant.some((r) => Number(r.receivingRecordId) === Number(urlRecordId))) {
        setSelectedRecordId(Number(urlRecordId));
      } else if (relevant.length > 0 && !selectedRecordId) {
        setSelectedRecordId(Number(relevant[0].receivingRecordId));
      }
    } catch (err) {
      setErrorMsg(apiErrorMessage(err, "Không thể tải danh sách phiếu nhập cần đánh giá."));
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [currentUserId]);

  // Load detail when selectedRecordId changes
  useEffect(() => {
    if (!selectedRecordId) {
      setDetail(null);
      return;
    }

    let isMounted = true;
    setLoadingDetail(true);
    setErrorMsg("");
    setSuccessMsg("");

    receivingService
      .getById(selectedRecordId)
      .then((record) => {
        if (!isMounted) return;
        setDetail(record);
        // Pre-fill notes from record
        const initialNotes = {};
        (record.instruments || []).forEach((inst) => {
          if (inst.repairAssessmentNotes) {
            initialNotes[inst.receivingInstrumentId] = inst.repairAssessmentNotes;
          }
        });
        setNotes(initialNotes);
      })
      .catch((err) => {
        if (isMounted) {
          setErrorMsg(apiErrorMessage(err, "Không thể tải chi tiết phiếu nhập."));
        }
      })
      .finally(() => {
        if (isMounted) setLoadingDetail(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedRecordId]);

  // Handle assessing an instrument
  const handleAssess = async (instrumentId, isRepairable) => {
    if (!selectedRecordId) return;
    setAssessingId(instrumentId);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const note = notes[instrumentId] || null;
      const updated = await receivingService.assessRepair(
        selectedRecordId,
        instrumentId,
        isRepairable,
        note
      );
      setDetail(updated);
      setSuccessMsg(
        isRepairable
          ? "Đã xác nhận: Đàn có thể sửa chữa!"
          : "Đã đánh dấu: Đàn không thể sửa chữa!"
      );
      // Refresh list to update counts / status
      loadRecords();
    } catch (err) {
      setErrorMsg(apiErrorMessage(err, "Không thể gửi kết quả đánh giá."));
    } finally {
      setAssessingId(null);
    }
  };

  // Used instruments in the selected record
  const usedInstruments = useMemo(() => {
    if (!detail?.instruments) return [];
    return detail.instruments.filter(isUsedInstrument);
  }, [detail]);

  const totalUsed = usedInstruments.length;
  const pendingCount = usedInstruments.filter(
    (i) => !i.repairAssessmentStatus || i.repairAssessmentStatus === "Pending"
  ).length;
  const repairableCount = usedInstruments.filter((i) => i.repairAssessmentStatus === "Repairable").length;
  const unrepairableCount = usedInstruments.filter((i) => i.repairAssessmentStatus === "Unrepairable").length;
  const assessedCount = totalUsed - pendingCount;
  const isAllAssessed = totalUsed > 0 && pendingCount === 0;

  // Counts for each assessment state
  const statusCounts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let completed = 0;

    records.forEach((r) => {
      const { status } = getRecordAssessmentStatus(r, detail);
      if (status === "PENDING") pending++;
      else if (status === "IN_PROGRESS") inProgress++;
      else if (status === "COMPLETED") completed++;
    });

    return { pending, inProgress, completed, total: records.length };
  }, [records, detail]);

  // Filtered records list
  const filteredRecords = records.filter((r) => {
    const term = search.toLowerCase();
    const matchSearch =
      r.receivingCode?.toLowerCase().includes(term) ||
      r.notes?.toLowerCase().includes(term) ||
      String(r.receivingRecordId).includes(term);

    if (!matchSearch) return false;

    const { status } = getRecordAssessmentStatus(r, detail);
    if (statusFilter === "PENDING") {
      return status === "PENDING";
    }
    if (statusFilter === "IN_PROGRESS") {
      return status === "IN_PROGRESS";
    }
    if (statusFilter === "COMPLETED") {
      return status === "COMPLETED";
    }
    return true;
  });

  const isAssignedTechnician =
    currentUserId > 0 && Number(detail?.repairTechnicianId) === currentUserId;

  return (
    <div className="personnel-layout assessment-layout">
      <Sidebar />
      <main className="personnel-main assessment-main">
        <Header />
        <div className="assessment-content-wrapper">
          {/* Left Panel: List of Receiving Records */}
          <aside className="assessment-sidebar">
            <div className="assessment-sidebar-header">
              <h2 className="assessment-sidebar-title">
                <Wrench size={20} color="#7c3aed" /> Đánh Giá Đàn Cũ
              </h2>
              <p className="assessment-sidebar-sub">
                Phiếu nhập đàn đã qua sử dụng cần kiểm định
              </p>

              <div className="assessment-search-box">
                <Search size={16} color="#64748b" />
                <input
                  type="text"
                  placeholder="Tìm mã phiếu nhập..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="assessment-filter-pills">
                <button
                  type="button"
                  className={`assessment-pill-btn ${statusFilter === "ALL" ? "active" : ""}`}
                  onClick={() => setStatusFilter("ALL")}
                >
                  Tất cả ({statusCounts.total})
                </button>
                <button
                  type="button"
                  className={`assessment-pill-btn ${statusFilter === "PENDING" ? "active" : ""}`}
                  onClick={() => setStatusFilter("PENDING")}
                >
                  Chờ đánh giá ({statusCounts.pending})
                </button>
                <button
                  type="button"
                  className={`assessment-pill-btn ${statusFilter === "IN_PROGRESS" ? "active" : ""}`}
                  onClick={() => setStatusFilter("IN_PROGRESS")}
                >
                  Đang đánh giá ({statusCounts.inProgress})
                </button>
                <button
                  type="button"
                  className={`assessment-pill-btn ${statusFilter === "COMPLETED" ? "active" : ""}`}
                  onClick={() => setStatusFilter("COMPLETED")}
                >
                  Đã hoàn tất ({statusCounts.completed})
                </button>
              </div>
            </div>

            <div className="assessment-list-scroll">
              {loadingList && (
                <div style={{ textAlign: "center", padding: "20px", color: "#64748b" }}>
                  Đang tải danh sách...
                </div>
              )}

              {!loadingList && filteredRecords.length === 0 && (
                <div className="assessment-empty-state">
                  <ClipboardCheck className="assessment-empty-icon" />
                  <p>Không có phiếu nhập nào cần đánh giá.</p>
                </div>
              )}

              {filteredRecords.map((rec) => {
                const isActive = Number(rec.receivingRecordId) === selectedRecordId;
                const isMine = Number(rec.repairTechnicianId) === currentUserId;
                const st = getRecordAssessmentStatus(rec, detail);

                return (
                  <div
                    key={rec.receivingRecordId}
                    className={`assessment-card-item ${isActive ? "active" : ""}`}
                    onClick={() => {
                      setSelectedRecordId(Number(rec.receivingRecordId));
                      setSearchParams({ recordId: String(rec.receivingRecordId) });
                    }}
                  >
                    <div className="assessment-card-top">
                      <span className="assessment-card-code">#{rec.receivingCode}</span>
                      <span className={`badge-pill ${st.badgeClass}`}>
                        {st.status === "PENDING" && <Clock size={11} />}
                        {st.status === "IN_PROGRESS" && <RotateCcw size={11} />}
                        {st.status === "COMPLETED" && <CheckCircle2 size={11} />}
                        {st.label}
                      </span>
                    </div>

                    <div className="assessment-card-supplier">
                      <Building size={14} color="#64748b" />
                      <span>{rec.supplierName || rec.batchCode || "Nhà cung cấp"}</span>
                    </div>

                    <div className="assessment-card-footer">
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <Calendar size={13} />{" "}
                        {rec.receivedDate
                          ? new Date(rec.receivedDate).toLocaleDateString("vi-VN")
                          : "Hôm nay"}
                      </span>
                      {isMine && (
                        <span style={{ color: "#7c3aed", fontWeight: "600" }}>
                          Bạn phụ trách
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Right Panel: Workspace Detail */}
          <section className="assessment-workspace">
            {errorMsg && (
              <div className="assessment-alert assessment-alert-danger">
                <AlertTriangle size={18} />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="assessment-alert assessment-alert-success">
                <CheckCircle2 size={18} />
                <span>{successMsg}</span>
              </div>
            )}

            {loadingDetail && (
              <div style={{ textAlign: "center", padding: "60px", color: "#64748b" }}>
                Đang tải chi tiết phiếu nhập...
              </div>
            )}

            {!loadingDetail && !detail && (
              <div className="assessment-empty-state">
                <Package className="assessment-empty-icon" />
                <h3>Chọn một phiếu nhập từ danh sách bên trái để bắt đầu đánh giá</h3>
                <p>Kỹ thuật viên sẽ kiểm tra trực tiếp tình trạng đàn cũ và đưa ra quyết định phục hồi hay báo hỏng.</p>
              </div>
            )}

            {!loadingDetail && detail && (
              <div>
                {/* Header Banner */}
                <div className="assessment-header-banner">
                  <div className="assessment-header-meta">
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "8px" }}>
                        <h1 className="assessment-rec-title" style={{ margin: 0 }}>
                          Phiếu nhập kho: {detail.receivingCode}
                        </h1>
                        <span
                          className={`badge-pill ${
                            isAllAssessed
                              ? "badge-completed"
                              : assessedCount > 0
                              ? "badge-in-progress"
                              : "badge-pending"
                          }`}
                          style={{ fontSize: "13px", padding: "4px 12px" }}
                        >
                          {isAllAssessed ? (
                            <>
                              <CheckCircle2 size={13} /> Đã hoàn tất
                            </>
                          ) : assessedCount > 0 ? (
                            <>
                              <RotateCcw size={13} /> Đang đánh giá ({assessedCount}/{totalUsed})
                            </>
                          ) : (
                            <>
                              <Clock size={13} /> Chờ đánh giá
                            </>
                          )}
                        </span>
                      </div>
                      <div className="assessment-rec-tags">
                        <span>Kho: <b>{detail.warehouseName || "Kho chính"}</b></span>
                        <span>•</span>
                        <span>Nhà cung cấp: <b>{detail.supplierName || "Đối tác"}</b></span>
                        <span>•</span>
                        <span>
                          KTV phụ trách:{" "}
                          <b>{detail.repairTechnicianUsername || "Chưa phân công"}</b>
                        </span>
                        {isAdminOrManager && (
                          <>
                            <span>•</span>
                            <span style={{ color: "#7c3aed", fontWeight: "600", background: "#f5f3ff", padding: "2px 8px", borderRadius: "12px", border: "1px solid #ddd6fe", fontSize: "12px" }}>
                              Admin: Toàn quyền đánh giá
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="assessment-pill-btn"
                      style={{ display: "flex", alignItems: "center", gap: "6px" }}
                      onClick={() =>
                        navigate(`/supplier-batch-management/receiving/${detail.receivingRecordId}`)
                      }
                    >
                      <ExternalLink size={14} /> Xem phiếu gốc
                    </button>
                  </div>

                  {/* Progress Box */}
                  <div className="assessment-progress-box">
                    <div className="assessment-progress-labels">
                      <span>
                        Tiến độ đánh giá: {assessedCount} / {totalUsed} đàn đã hoàn tất ({
                          isAllAssessed
                            ? "Đã hoàn tất"
                            : assessedCount > 0
                            ? "Đang đánh giá"
                            : "Chờ đánh giá"
                        })
                      </span>
                      <span style={{ color: isAllAssessed ? "#10b981" : assessedCount > 0 ? "#2563eb" : "#d97706" }}>
                        {isAllAssessed
                          ? "100% Hoàn thành"
                          : assessedCount > 0
                          ? `Đang đánh giá: còn ${pendingCount} đàn chờ`
                          : "Chờ bắt đầu đánh giá"}
                      </span>
                    </div>
                    <div className="assessment-progress-bar-bg">
                      <div
                        className="assessment-progress-bar-fill"
                        style={{
                          width: totalUsed > 0 ? `${(assessedCount / totalUsed) * 100}%` : "0%",
                          background: isAllAssessed ? "#10b981" : assessedCount > 0 ? "#3b82f6" : "#f59e0b",
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Status Notice */}
                {isAllAssessed && unrepairableCount === 0 && (
                  <div className="assessment-alert assessment-alert-success">
                    <CheckCircle2 size={20} />
                    <div>
                      <b>Trạng thái: Đã hoàn tất đánh giá toàn bộ {totalUsed} đàn cũ!</b>
                      <div>Tất cả đàn đều có thể sửa chữa. Phiếu nhập đã đủ điều kiện để thủ kho nghiệm thu và nhập kho.</div>
                    </div>
                  </div>
                )}

                {isAllAssessed && unrepairableCount > 0 && (
                  <div className="assessment-alert assessment-alert-warning">
                    <AlertTriangle size={20} />
                    <div>
                      <b>Trạng thái: Đã hoàn tất đánh giá — Phát hiện {unrepairableCount} đàn không thể sửa chữa!</b>
                      <div>Vui lòng thông báo Quản lý kho / Business Owner để lập biên bản sai lệch và xử lý trả hàng.</div>
                    </div>
                  </div>
                )}

                {!isAllAssessed && assessedCount > 0 && (
                  <div className="assessment-alert assessment-alert-info">
                    <RotateCcw size={20} />
                    <div>
                      <b>Trạng thái: Đang đánh giá ({assessedCount}/{totalUsed} đàn đã có kết quả)</b>
                      <div>Còn lại {pendingCount} đàn cũ đang chờ đánh giá. Vui lòng hoàn tất đánh giá các đàn còn lại bên dưới.</div>
                    </div>
                  </div>
                )}

                {!isAllAssessed && assessedCount === 0 && totalUsed > 0 && (
                  <div className="assessment-alert assessment-alert-pending">
                    <Clock size={20} />
                    <div>
                      <b>Trạng thái: Chờ đánh giá ({totalUsed} đàn cũ)</b>
                      <div>Chưa có sản phẩm nào được đánh giá. Kỹ thuật viên phụ trách vui lòng kiểm tra từng đàn và đưa ra quyết định đánh giá.</div>
                    </div>
                  </div>
                )}

                {!isAssignedTechnician && !isAdminOrManager && (
                  <div className="assessment-alert assessment-alert-warning">
                    <AlertTriangle size={18} />
                    <span>
                      Bạn chỉ có quyền xem. Chỉ Repair Technician được phân công (
                      <b>{detail.repairTechnicianUsername}</b>) mới có thể thực hiện đánh giá.
                    </span>
                  </div>
                )}

                {/* Used Pianos List */}
                <h2 className="assessment-section-title">
                  <Wrench size={18} color="#7c3aed" /> Danh sách đàn cũ cần đánh giá ({totalUsed})
                </h2>

                {totalUsed === 0 && (
                  <div className="assessment-empty-state">
                    <p>Phiếu nhập này không có đàn cũ cần đánh giá kỹ thuật.</p>
                  </div>
                )}

                <div className="assessment-piano-grid">
                  {usedInstruments.map((item, index) => {
                    const isPending =
                      !item.repairAssessmentStatus || item.repairAssessmentStatus === "Pending";
                    const isRepairable = item.repairAssessmentStatus === "Repairable";
                    const isUnrepairable = item.repairAssessmentStatus === "Unrepairable";
                    const canEdit = isAssignedTechnician || isAdminOrManager;

                    return (
                      <div key={item.receivingInstrumentId} className="assessment-piano-card">
                        <div className="assessment-piano-header">
                          <div>
                            <h3 className="assessment-piano-model">
                              #{index + 1}. {item.modelName || "Đàn Piano"}
                            </h3>
                            <div className="assessment-piano-sub">
                              <span>Loại: <b>{item.instrumentTypeName || "Piano"}</b></span>
                              <span>•</span>
                              <span>
                                Serial: <b>{item.serialNumber || "Chưa gán Serial"}</b>
                              </span>
                              <span>•</span>
                              <span className="badge-pill badge-gray">Tình trạng: Cũ</span>
                            </div>
                          </div>

                          <div>
                            {isPending && (
                              <span className="badge-pill badge-pending">
                                <Clock size={12} /> Chờ đánh giá
                              </span>
                            )}
                            {isRepairable && (
                              <span className="badge-pill badge-repairable">
                                <CheckCircle2 size={12} /> Có thể sửa
                              </span>
                            )}
                            {isUnrepairable && (
                              <span className="badge-pill badge-unrepairable">
                                <XCircle size={12} /> Không thể sửa
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="assessment-piano-body">
                          <div className="assessment-notes-field">
                            <label>Nhận xét chuyên môn / tình trạng kỹ thuật:</label>
                            <textarea
                              className="assessment-textarea"
                              placeholder={
                                isPending
                                  ? "Nhập ghi chú chi tiết: tình trạng bộ cơ, búa đàn, dây đàn, bàn phím, bảng cộng hưởng..."
                                  : "Không có ghi chú đánh giá"
                              }
                              value={notes[item.receivingInstrumentId] ?? ""}
                              disabled={!canEdit || !isPending || assessingId === item.receivingInstrumentId}
                              readOnly={!isPending}
                              onChange={(e) =>
                                setNotes((curr) => ({
                                  ...curr,
                                  [item.receivingInstrumentId]: e.target.value,
                                }))
                              }
                            />
                          </div>

                          {canEdit && isPending && (
                            <div className="assessment-actions-row">
                              <button
                                type="button"
                                className="btn-assess-repairable"
                                disabled={assessingId === item.receivingInstrumentId}
                                onClick={() =>
                                  handleAssess(item.receivingInstrumentId, true)
                                }
                              >
                                <Check size={16} /> Có thể sửa
                              </button>

                              <button
                                type="button"
                                className="btn-assess-unrepairable"
                                disabled={assessingId === item.receivingInstrumentId}
                                onClick={() =>
                                  handleAssess(item.receivingInstrumentId, false)
                                }
                              >
                                <XCircle size={16} /> Không thể sửa
                              </button>
                            </div>
                          )}

                          {!isPending && item.repairAssessedAt && (
                            <div className="assessment-assessed-time">
                              <Clock size={13} />
                              <span>
                                Đã đánh giá lúc: {new Date(item.repairAssessedAt).toLocaleString("vi-VN")}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
