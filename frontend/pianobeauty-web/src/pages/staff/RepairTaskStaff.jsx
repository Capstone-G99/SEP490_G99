import React, { useEffect, useMemo, useState } from "react";
import {
  Wrench,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Package,
  Plus,
  Trash2,
  FileText,
  RefreshCw,
  X,
  User,
  Calendar,
  Layers,
  ArrowRight
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import repairService from "../../api/repairService";
import sparePartService from "../../api/sparePartService";
import repairOutboundService from "../../api/repairOutboundService";
import { warehouseLocationService } from "../../api/masterDataService";
import { getCurrentUser } from "../../api/authService";
import { parsePickingSlip, autoAllocateContainers } from "../../utils/repairPickingHelper";
import { apiErrorMessage } from "../../api/apiError";
import "./RepairTaskStaff.css";

const STATUS_FILTERS = [
  { value: "ALL", label: "Tất cả" },
  { value: "PENDING", label: "Chờ kiểm định" },
  { value: "INSPECTING", label: "Đang kiểm định" },
  { value: "PENDING_REVIEW", label: "Chờ xem xét" },
  { value: "APPROVED", label: "Chờ lấy linh kiện" },
  { value: "IN_PROGRESS", label: "Đang sửa chữa" },
  { value: "PENDING_QA", label: "Chờ QC" },
  { value: "COMPLETED", label: "Hoàn thành" },
];

export default function RepairTaskStaff() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [taskDetails, setTaskDetails] = useState({});
  const [taskParts, setTaskParts] = useState({});
  const [warehouseLocations, setWarehouseLocations] = useState([]);

  // Report Modal states
  const [showReportModal, setShowReportModal] = useState(false);
  const [sparePartsDb, setSparePartsDb] = useState([]);
  const [reportNote, setReportNote] = useState("");
  const [reportParts, setReportParts] = useState([]);

  const currentUser = getCurrentUser();
  const isAdmin = currentUser?.roleId === 1 || currentUser?.roleId === 2;

  const loadTasks = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (!isAdmin) {
        params.technicianId = currentUser?.userId;
      }
      const data = await repairService.getOrders(params);
      setTasks(data);
      if (data.length > 0 && !selectedTaskId) {
        setSelectedTaskId(data[0].repairOrderId);
      }
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tải danh sách nhiệm vụ."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    sparePartService.getAll().then(setSparePartsDb).catch(console.error);
    warehouseLocationService.getAll({ locationType: 'SPARE_PART' }).then(setWarehouseLocations).catch(console.error);
  }, []);

  const loadTaskDetails = async (id) => {
    if (taskDetails[id] && taskParts[id]) return;
    try {
      const [detail, parts] = await Promise.all([
        repairService.getOrderById(id),
        repairService.getParts({ repairOrderId: id }).catch(() => [])
      ]);
      setTaskDetails(prev => ({ ...prev, [id]: detail }));
      setTaskParts(prev => ({ ...prev, [id]: Array.isArray(parts) ? parts : [] }));
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (selectedTaskId) {
      loadTaskDetails(selectedTaskId);
    }
  }, [selectedTaskId]);

  const selectedTask = tasks.find(t => t.repairOrderId === selectedTaskId);
  const details = taskDetails[selectedTaskId] || selectedTask;

  const currentPickingSlip = useMemo(() => {
    if (!details) return null;
    const parsed = parsePickingSlip(details);
    if (parsed) return parsed;
    const parts = taskParts[details.repairOrderId] || [];
    if (['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status) && parts.length > 0) {
      const alloc = autoAllocateContainers(parts, sparePartsDb, warehouseLocations);
      return {
        slipCode: `XK-LK-${details.repairOrderId}`,
        items: alloc.flatMap(p => p.allocations)
      };
    }
    return null;
  }, [details, taskParts, sparePartsDb, warehouseLocations]);

  // Check picking status in repairOutboundService
  const outboundRecord = useMemo(() => {
    if (!details?.repairOrderId) return null;
    return repairOutboundService.getByRepairOrderId(details.repairOrderId);
  }, [details?.repairOrderId, submitting]);

  const isTechnicianPicked = outboundRecord?.status === 'TECHNICIAN_PICKED' || ['IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details?.status);

  const handleConfirmPickedParts = () => {
    if (!selectedTaskId) return;
    repairOutboundService.markTechnicianPicked(selectedTaskId);
    alert('Đã xác nhận lấy linh kiện thành công!');
    setTaskDetails(prev => ({ ...prev }));
  };

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedTaskId) return;
    setSubmitting(true);
    try {
      if (newStatus === "IN_PROGRESS") {
        repairOutboundService.markTechnicianPicked(selectedTaskId);
      }

      if (newStatus === "COMPLETED") {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: "PENDING_REVIEW",
          notes: details.notes
        });
      } else {
        await repairService.updateOrder(selectedTaskId, {
          technicianId: details.technicianId,
          status: newStatus,
          notes: details.notes
        });
      }
      
      await loadTasks(); 
      const detail = await repairService.getOrderById(selectedTaskId);
      setTaskDetails(prev => ({ ...prev, [selectedTaskId]: detail }));
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể cập nhật trạng thái."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReportPart = () => {
    setReportParts([...reportParts, { sparePartId: "", quantity: 1, partName: "", unitCost: 0, stockQuantity: 0 }]);
  };

  const handleReportPartChange = (index, field, value) => {
    const newParts = [...reportParts];
    if (field === "sparePartId") {
      const dbPart = sparePartsDb.find(p => p.sparePartId.toString() === value.toString());
      if (dbPart) {
        newParts[index] = { ...newParts[index], sparePartId: value, partName: dbPart.partName, unitCost: dbPart.unitPrice, stockQuantity: dbPart.stockQuantity };
      } else {
        newParts[index] = { ...newParts[index], sparePartId: value };
      }
    } else {
      newParts[index][field] = value;
    }
    setReportParts(newParts);
  };

  const submitReport = async () => {
    if (!reportNote.trim()) {
      alert("Vui lòng nhập nội dung báo cáo.");
      return;
    }
    setSubmitting(true);
    try {
      const detail = await repairService.createDetail({
        repairOrderId: selectedTaskId,
        repairType: "Báo cáo kiểm định",
        description: reportNote,
      });

      for (const p of reportParts) {
        if (!p.sparePartId) continue;
        await repairService.createPart({
          repairDetailId: detail.repairDetailId,
          sparePartId: p.sparePartId,
          partName: p.partName,
          quantity: Number(p.quantity),
          unitCost: Number(p.unitCost) || 0,
        });
      }

      await repairService.updateOrder(selectedTaskId, {
        technicianId: details.technicianId,
        status: "PENDING_REVIEW",
        notes: details.notes
      });
      
      setShowReportModal(false);
      setReportNote("");
      setReportParts([]);
      
      await loadTasks();
      const updated = await repairService.getOrderById(selectedTaskId);
      setTaskDetails(prev => ({ ...prev, [selectedTaskId]: updated }));
      alert("Đã gửi báo cáo kiểm định thành công!");
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể gửi báo cáo."));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTasks = tasks.filter(t => {
    const term = search.toLowerCase();
    const matchSearch = (t.inventoryNumber?.toLowerCase().includes(term) || t.repairOrderId.toString().includes(term));
    const matchStatus = statusFilter === "ALL" || t.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING":
        return <span className="repair-status-badge pending"><Clock3 size={12} /> Chờ kiểm định</span>;
      case "INSPECTING":
        return <span className="repair-status-badge inspecting"><Search size={12} /> Đang kiểm định</span>;
      case "PENDING_REVIEW":
        return <span className="repair-status-badge pending_review"><AlertTriangle size={12} /> Chờ xem xét</span>;
      case "REJECTED":
        return <span className="repair-status-badge rejected"><X size={12} /> Từ chối</span>;
      case "APPROVED":
        return <span className="repair-status-badge approved"><Package size={12} /> Đã duyệt (Chờ LK)</span>;
      case "IN_PROGRESS":
        return <span className="repair-status-badge in_progress"><Wrench size={12} /> Đang sửa chữa</span>;
      case "PENDING_QA":
        return <span className="repair-status-badge pending_qa"><CheckCircle2 size={12} /> Chờ QC</span>;
      case "COMPLETED":
        return <span className="repair-status-badge completed"><CheckCircle2 size={12} /> Hoàn thành</span>;
      case "CANCELLED":
        return <span className="repair-status-badge cancelled"><X size={12} /> Đã hủy</span>;
      default:
        return <span className="repair-status-badge">{status}</span>;
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main repair-task-page">
        <Header />
        <div className="repair-task-container">
          
          {/* Header */}
          <div className="repair-task-header">
            <div>
              <span className="repair-task-eyebrow"><Wrench size={15} /> Công việc kỹ thuật</span>
              <h1>Nhiệm Vụ Kiểm Định & Sửa Chữa</h1>
              <p>Tiếp nhận kiểm định tình trạng đàn, lập đề xuất linh kiện và thực hiện sửa chữa.</p>
            </div>
            <div className="repair-task-header-actions">
              <button
                type="button"
                className="repair-task-btn secondary"
                onClick={loadTasks}
                disabled={loading}
              >
                <RefreshCw size={15} className={loading ? "spin" : ""} /> Làm mới
              </button>
            </div>
          </div>

          {/* Stat Cards */}
          <div className="repair-task-stats">
            <div className="repair-stat-card">
              <div className="repair-stat-icon purple"><Wrench size={19} /></div>
              <div className="repair-stat-info">
                <span>Tổng nhiệm vụ</span>
                <strong>{tasks.length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon amber"><Clock3 size={19} /></div>
              <div className="repair-stat-info">
                <span>Chờ kiểm định</span>
                <strong>{tasks.filter(t => t.status === 'PENDING').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon indigo"><Search size={19} /></div>
              <div className="repair-stat-info">
                <span>Đang kiểm định</span>
                <strong>{tasks.filter(t => t.status === 'INSPECTING').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon blue"><Package size={19} /></div>
              <div className="repair-stat-info">
                <span>Cần sửa / Đang sửa</span>
                <strong>{tasks.filter(t => t.status === 'APPROVED' || t.status === 'IN_PROGRESS').length}</strong>
              </div>
            </div>
            <div className="repair-stat-card">
              <div className="repair-stat-icon green"><CheckCircle2 size={19} /></div>
              <div className="repair-stat-info">
                <span>Đã hoàn thành</span>
                <strong>{tasks.filter(t => t.status === 'COMPLETED').length}</strong>
              </div>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="repair-task-filter-pills">
            {STATUS_FILTERS.map(f => {
              const count = f.value === "ALL" ? tasks.length : tasks.filter(t => t.status === f.value).length;
              return (
                <button
                  type="button"
                  key={f.value}
                  className={`repair-pill-btn ${statusFilter === f.value ? 'active' : ''}`}
                  onClick={() => setStatusFilter(f.value)}
                >
                  {f.label}
                  <span className="repair-pill-badge">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Main 2-Column Split View */}
          <div className="repair-task-split-view">
            
            {/* Left Column: Task List */}
            <aside className="repair-task-sidebar-card">
              <div className="repair-task-search-bar">
                <Search size={16} color="#64748b" />
                <input
                  type="text"
                  placeholder="Tìm mã đơn hoặc số serial đàn..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div className="repair-task-list-container">
                {loading && (
                  <div style={{ textAlign: "center", padding: "30px", color: "#64748b", fontSize: "13px" }}>
                    Đang tải danh sách nhiệm vụ...
                  </div>
                )}
                {!loading && filteredTasks.length === 0 && (
                  <div style={{ textAlign: "center", padding: "40px 20px", color: "#94a3b8", fontSize: "13px" }}>
                    <Package size={32} style={{ margin: "0 auto 8px", opacity: 0.5 }} />
                    Không có nhiệm vụ nào phù hợp.
                  </div>
                )}
                {filteredTasks.map((task) => {
                  const isSelected = selectedTaskId === task.repairOrderId;
                  const hasSlip = ['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(task.status);
                  return (
                    <div
                      key={task.repairOrderId}
                      className={`repair-task-item-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedTaskId(task.repairOrderId)}
                    >
                      <div className="repair-task-item-header">
                        <span className="repair-task-item-code">#{task.repairOrderId}</span>
                        {getStatusBadge(task.status)}
                      </div>

                      <div className="repair-task-item-sub">
                        <strong style={{ color: '#0f172a' }}>{task.inventoryNumber || `Đàn #${task.instrumentId}`}</strong>
                        {hasSlip && (
                          <span style={{ fontSize: '10px', background: '#ecfdf5', color: '#047857', padding: '1px 6px', borderRadius: '4px', fontWeight: 'bold' }}>
                            📦 Có phiếu LK
                          </span>
                        )}
                      </div>

                      <div className="repair-task-item-meta">
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Clock3 size={13} /> {new Date(task.createdAt).toLocaleDateString('vi-VN')}
                        </span>
                        {isAdmin && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <User size={13} /> {task.technicianUsername || 'Chưa phân công'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* Right Column: Task Detail Workspace */}
            <section className="repair-task-workspace-card">
              {selectedTask ? (
                <>
                  <div className="repair-task-workspace-header">
                    <div>
                      <h2>Đơn sửa chữa #{details.repairOrderId}</h2>
                      <div className="repair-task-header-meta">
                        <span>Nhạc cụ: <strong style={{ color: '#0f172a' }}>{details.inventoryNumber || details.instrumentId}</strong></span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          Trạng thái: {getStatusBadge(details.status)}
                        </span>
                        <span>Ngày nhận: {new Date(details.createdAt).toLocaleDateString('vi-VN')}</span>
                        {details.completionDate && (
                          <span>Hoàn thành: {new Date(details.completionDate).toLocaleDateString('vi-VN')}</span>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {details.status === "PENDING" && (
                        <button
                          type="button"
                          className="repair-task-btn info"
                          onClick={() => handleUpdateStatus("INSPECTING")}
                          disabled={submitting}
                        >
                          <Search size={15} /> Bắt đầu kiểm định
                        </button>
                      )}
                      {details.status === "INSPECTING" && (
                        <button
                          type="button"
                          className="repair-task-btn primary"
                          onClick={() => setShowReportModal(true)}
                          disabled={submitting}
                        >
                          <FileText size={15} /> Tạo báo cáo kiểm định
                        </button>
                      )}
                      {details.status === "APPROVED" && (
                        <button
                          type="button"
                          className="repair-task-btn success"
                          onClick={() => handleUpdateStatus("IN_PROGRESS")}
                          disabled={submitting}
                        >
                          <CheckCircle2 size={15} /> Đã nhận linh kiện & Bắt đầu sửa
                        </button>
                      )}
                      {details.status === "IN_PROGRESS" && (
                        <button
                          type="button"
                          className="repair-task-btn warning"
                          onClick={() => {
                            if (window.confirm("Bạn có chắc chắn muốn gửi báo cáo chất lượng lên Manager?")) {
                              handleUpdateStatus("PENDING_QA");
                            }
                          }}
                          disabled={submitting}
                        >
                          <FileText size={15} /> Gửi báo cáo QC
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="repair-task-workspace-body">
                    
                    {/* Yêu cầu tiếp nhận ban đầu */}
                    <div className="repair-section-box">
                      <h3 className="repair-section-title">
                        <AlertTriangle size={17} color="#f59e0b" /> Yêu cầu kiểm định / Sửa chữa ban đầu
                      </h3>
                      <div style={{ color: "#334155", fontSize: "13px", lineHeight: "1.6", whiteSpace: "pre-wrap", background: "#f8fafc", padding: "12px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                        {details.notes || "Không có ghi chú nào khi tiếp nhận đơn."}
                      </div>
                    </div>

                    {/* Phiếu xuất kho linh kiện chỉ dẫn vị trí thùng và kệ kho */}
                    {['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(details.status) && (
                      <div className="repair-picking-box">
                        <div className="repair-picking-box-header">
                          <h3 className="repair-picking-box-title">
                            <Package size={20} color="#059669" />
                            Phiếu Xuất Kho Linh Kiện #{currentPickingSlip?.slipCode || `XK-LK-${details.repairOrderId}`}
                          </h3>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{
                              fontSize: '12px',
                              fontWeight: 'bold',
                              background: isTechnicianPicked ? '#d1fae5' : '#fef3c7',
                              color: isTechnicianPicked ? '#065f46' : '#92400e',
                              padding: '4px 10px',
                              borderRadius: '12px',
                              border: isTechnicianPicked ? '1px solid #a7f3d0' : '1px solid #fde68a'
                            }}>
                              {isTechnicianPicked ? '🟢 KTV đã nhận linh kiện' : '🟡 Chờ lấy linh kiện'}
                            </span>
                            {!isTechnicianPicked && details.status === 'APPROVED' && (
                              <button
                                type="button"
                                className="repair-task-btn success"
                                style={{ height: '30px', padding: '0 10px', fontSize: '11px' }}
                                onClick={handleConfirmPickedParts}
                              >
                                <CheckCircle2 size={13} /> Xác nhận đã lấy hàng
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="repair-picking-box-sub">
                          {isTechnicianPicked
                            ? 'Linh kiện sửa chữa đã được cấp và kỹ thuật viên đã tiếp nhận theo chỉ dẫn vị trí kho dưới đây:'
                            : 'Đơn đã được duyệt xuất kho. Kỹ thuật viên vui lòng đến đúng các thùng và kệ kho bên dưới để lấy linh kiện:'}
                        </p>

                        {currentPickingSlip && currentPickingSlip.items && currentPickingSlip.items.length > 0 ? (
                          <div style={{ overflowX: 'auto' }}>
                            <table className="repair-picking-table">
                              <thead>
                                <tr>
                                  <th style={{ width: '40px' }}>STT</th>
                                  <th>Tên Linh Kiện</th>
                                  <th>Số Lượng Lấy</th>
                                  <th>Mã Thùng (Container)</th>
                                  <th>Vị Trí Kệ Kho</th>
                                  <th>Chỉ Dẫn Nhặt Hàng</th>
                                </tr>
                              </thead>
                              <tbody>
                                {currentPickingSlip.items.map((item, idx) => (
                                  <tr key={idx}>
                                    <td><strong>{idx + 1}</strong></td>
                                    <td><strong style={{ color: '#0f172a' }}>{item.partName}</strong></td>
                                    <td><strong style={{ color: '#047857' }}>{item.pickedQty} cái</strong></td>
                                    <td>
                                      <span className="repair-box-badge">
                                        📦 {item.containerName || 'Kệ chung'}
                                      </span>
                                    </td>
                                    <td>
                                      <div className="repair-location-tag">
                                        <strong>{item.locationCode || 'Chưa gán kệ'}</strong>
                                        {item.locationFull && <small>{item.locationFull}</small>}
                                      </div>
                                    </td>
                                    <td>
                                      {item.isDepleted ? (
                                        <span style={{ background: '#ecfdf5', color: '#065f46', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                          ✓ Dùng hết trọn thùng (100%)
                                        </span>
                                      ) : item.containerName && item.containerName !== 'Kệ lưu trữ chung' ? (
                                        <span style={{ background: '#eff6ff', color: '#1e40af', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #bfdbfe' }}>
                                          {item.note || `Lấy ${item.pickedQty}/${item.boxTotalQty || item.pickedQty}`}
                                        </span>
                                      ) : (
                                        <span style={{ background: '#f8fafc', color: '#475569', padding: '3px 8px', borderRadius: '4px', fontSize: '11px' }}>
                                          {item.note || 'Lấy từ kệ lưu trữ'}
                                        </span>
                                      )}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        ) : (
                          <div style={{ fontSize: '13px', color: '#047857', fontStyle: 'italic' }}>
                            Không yêu cầu phụ tùng thay thế.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Hạng mục công việc & Lịch sử kiểm định */}
                    <div className="repair-section-box">
                      <h3 className="repair-section-title">
                        <Layers size={17} color="#7c3aed" /> Hạng mục công việc & Báo cáo kỹ thuật
                      </h3>

                      {details.details && details.details.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {details.details.map((d, i) => (
                            <div
                              key={d.repairDetailId}
                              style={{
                                padding: '14px 16px',
                                border: '1px solid #e2e8f0',
                                borderRadius: '8px',
                                background: '#f8fafc'
                              }}
                            >
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                <strong style={{ color: '#0f172a', fontSize: '14px' }}>
                                  {i + 1}. {d.repairType || 'Báo cáo kiểm định'}
                                </strong>
                              </div>
                              <div style={{ color: '#475569', fontSize: '13px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                                {d.description}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div style={{ color: '#94a3b8', fontStyle: 'italic', padding: '20px', background: '#f8fafc', borderRadius: '8px', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '13px' }}>
                          Chưa có hạng mục công việc hoặc báo cáo nào được ghi nhận.
                        </div>
                      )}
                    </div>

                  </div>
                </>
              ) : (
                <div className="repair-task-empty-state">
                  <Package size={52} />
                  <h3 style={{ margin: '0 0 6px', color: '#475569' }}>Chưa chọn nhiệm vụ</h3>
                  <p style={{ margin: 0, fontSize: '13px' }}>Chọn một nhiệm vụ ở danh sách bên trái để bắt đầu kiểm định hoặc xem chi tiết.</p>
                </div>
              )}
            </section>
          </div>

          {/* Modal Tạo Báo Cáo Kiểm Định */}
          {showReportModal && (
            <div className="repair-task-modal-backdrop" onMouseDown={() => setShowReportModal(false)}>
              <div className="repair-task-modal" onMouseDown={(e) => e.stopPropagation()}>
                <div className="repair-task-modal-header">
                  <h3>Tạo Báo Cáo Kiểm Định Nhạc Cụ #{selectedTaskId}</h3>
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    style={{ border: 0, background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="repair-task-modal-body">
                  <div className="repair-task-form-group">
                    <label>
                      Nội dung báo cáo chi tiết <span style={{ color: 'red' }}>*</span>
                    </label>
                    <textarea
                      rows="4"
                      value={reportNote}
                      onChange={(e) => setReportNote(e.target.value)}
                      placeholder="Mô tả cụ thể tình trạng phím đàn, âm thanh, búa đàn, vết trầy xước và các lỗi phát hiện..."
                    />
                  </div>

                  <div className="repair-task-form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label>Linh kiện cần thay thế (nếu có)</label>
                      <button
                        type="button"
                        onClick={handleAddReportPart}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          border: 0,
                          background: 'transparent',
                          color: '#7c3aed',
                          fontWeight: '700',
                          fontSize: '12px',
                          cursor: 'pointer'
                        }}
                      >
                        <Plus size={15} /> Thêm linh kiện
                      </button>
                    </div>

                    {reportParts.length === 0 ? (
                      <div style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic', padding: '10px 0' }}>
                        Không yêu cầu linh kiện thay thế (chỉ cần căn chỉnh hoặc xử lý kỹ thuật).
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '6px' }}>
                        {reportParts.map((p, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <select
                              style={{ flex: 1 }}
                              value={p.sparePartId}
                              onChange={(e) => handleReportPartChange(idx, "sparePartId", e.target.value)}
                            >
                              <option value="">-- Chọn linh kiện thay thế --</option>
                              {sparePartsDb.map(sp => (
                                <option key={sp.sparePartId} value={sp.sparePartId}>
                                  {sp.partName} (Tồn kho: {sp.stockQuantity})
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              min="1"
                              value={p.quantity}
                              onChange={(e) => handleReportPartChange(idx, "quantity", e.target.value)}
                              style={{ width: '80px' }}
                              placeholder="Số lượng"
                            />
                            <button
                              type="button"
                              onClick={() => setReportParts(reportParts.filter((_, i) => i !== idx))}
                              style={{ border: 0, background: 'transparent', color: '#ef4444', cursor: 'pointer', padding: '6px' }}
                              title="Xóa"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="repair-task-modal-footer">
                  <button
                    type="button"
                    className="repair-task-btn secondary"
                    onClick={() => setShowReportModal(false)}
                  >
                    Hủy bỏ
                  </button>
                  <button
                    type="button"
                    className="repair-task-btn primary"
                    onClick={submitReport}
                    disabled={submitting}
                  >
                    {submitting ? 'Đang gửi báo cáo...' : 'Gửi Báo Cáo Kiểm Định'}
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
