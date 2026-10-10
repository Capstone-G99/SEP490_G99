import React, { useEffect, useState } from "react";
import {
  Wrench,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Package,
  Plus,
  Trash2,
  FileText
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import repairService from "../../api/repairService";
import sparePartService from "../../api/sparePartService";
import { getCurrentUser } from "../../api/authService";
import { apiErrorMessage } from "../../api/apiError";
import "./RepairTaskStaff.css";

export default function RepairTaskStaff() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [taskDetails, setTaskDetails] = useState({});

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
        params.technicianId = currentUser.userId;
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
  }, []);

  const loadTaskDetails = async (id) => {
    if (taskDetails[id]) return;
    try {
      const detail = await repairService.getOrderById(id);
      setTaskDetails(prev => ({ ...prev, [id]: detail }));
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

  const handleUpdateStatus = async (newStatus) => {
    if (!selectedTaskId) return;
    setSubmitting(true);
    try {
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
    return (t.inventoryNumber?.toLowerCase().includes(term) || t.repairOrderId.toString().includes(term));
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case "PENDING": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef3c7', color: '#d97706' }}>Chờ kiểm định</span>;
      case "INSPECTING": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#e0e7ff', color: '#4f46e5' }}>Đang kiểm định</span>;
      case "PENDING_REVIEW": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef08a', color: '#854d0e' }}>Chờ xem xét</span>;
      case "REJECTED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fecaca', color: '#b91c1c' }}>Từ chối</span>;
      case "APPROVED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#bbf7d0', color: '#166534' }}>Đã duyệt (Chờ LK)</span>;
      case "IN_PROGRESS": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#dbeafe', color: '#2563eb' }}>Đang sửa</span>;
      case "PENDING_QA": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fef08a', color: '#a16207' }}>Chờ QC</span>;
      case "COMPLETED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#d1fae5', color: '#059669' }}>Hoàn thành</span>;
      case "CANCELLED": return <span style={{ padding: '2px 8px', borderRadius: '12px', fontSize: '12px', background: '#fee2e2', color: '#dc2626' }}>Đã hủy</span>;
      default: return <span>{status}</span>;
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main" style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        <Header />
        <div className="repair-task-staff-layout" style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          
          <aside className="repair-task-staff-sidebar" style={{ width: '350px', borderRight: '1px solid #ddd', display: 'flex', flexDirection: 'column', background: '#fafafa' }}>
            <div className="repair-task-sidebar-header" style={{ padding: '16px', borderBottom: '1px solid #ddd' }}>
              <h2 style={{ fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px', margin: '0 0 16px 0' }}>
                <Wrench size={20} color="#8f55d9" /> Nhiệm Vụ Sửa Chữa
              </h2>
              <div className="repair-task-search" style={{ display: 'flex', alignItems: 'center', background: '#fff', border: '1px solid #ccc', borderRadius: '4px', padding: '6px 10px' }}>
                <Search size={16} color="#888" />
                <input 
                  type="text" 
                  placeholder="Tìm mã đơn hoặc mã đàn..." 
                  value={search} 
                  onChange={(e) => setSearch(e.target.value)}
                  style={{ border: 'none', outline: 'none', marginLeft: '8px', width: '100%' }}
                />
              </div>
            </div>
            
            <div className="repair-task-task-list" style={{ flex: 1, overflowY: 'auto', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {loading && <div style={{ textAlign: 'center', color: '#666' }}>Đang tải...</div>}
              {!loading && filteredTasks.length === 0 && <div style={{ textAlign: 'center', color: '#666' }}>Không có nhiệm vụ nào.</div>}
              {filteredTasks.map(task => (
                <div 
                  key={task.repairOrderId}
                  className={`repair-task-task-item ${selectedTaskId === task.repairOrderId ? 'active' : ''}`}
                  onClick={() => setSelectedTaskId(task.repairOrderId)}
                  style={{ padding: '12px', border: '1px solid #ddd', borderRadius: '6px', background: selectedTaskId === task.repairOrderId ? '#e0e7ff' : '#fff', cursor: 'pointer', transition: 'background 0.2s' }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <strong style={{ fontSize: '15px' }}>#{task.repairOrderId} - {task.inventoryNumber || `Đàn ${task.instrumentId}`}</strong>
                    {getStatusBadge(task.status)}
                  </div>
                  <div style={{ fontSize: '13px', color: '#666', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}><Clock3 size={14} /> Ngày nhận: {new Date(task.createdAt).toLocaleDateString('vi-VN')}</span>
                    {isAdmin && <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>Kỹ thuật viên: {task.technicianUsername || 'Chưa phân công'}</span>}
                  </div>
                </div>
              ))}
            </div>
          </aside>

          <section className="repair-task-staff-main" style={{ flex: 1, overflowY: 'auto', padding: '24px', background: '#fff', position: 'relative' }}>
            {selectedTask ? (
              <div className="repair-task-workspace" style={{ maxWidth: '800px', margin: '0 auto' }}>
                <div className="repair-task-main-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #ddd', paddingBottom: '16px', marginBottom: '24px' }}>
                  <div>
                    <h1 style={{ fontSize: '24px', margin: '0 0 8px 0' }}>Chi tiết đơn sửa chữa #{details.repairOrderId}</h1>
                    <div style={{ display: 'flex', gap: '16px', color: '#666', fontSize: '14px' }}>
                      <span>Mã đàn: <strong>{details.inventoryNumber || details.instrumentId}</strong></span>
                      <span>Trạng thái: <strong>{details.status}</strong></span>
                      {details.completionDate && <span>Hoàn thành: {new Date(details.completionDate).toLocaleDateString('vi-VN')}</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {details.status === "PENDING" && (
                      <button 
                        onClick={() => handleUpdateStatus("INSPECTING")}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#3b82f6', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <Search size={16} /> Bắt đầu kiểm định
                      </button>
                    )}
                    {details.status === "INSPECTING" && (
                      <button 
                        onClick={() => setShowReportModal(true)}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#8b5cf6', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={16} /> Tạo báo cáo kiểm định
                      </button>
                    )}
                    {details.status === "APPROVED" && (
                      <button 
                        onClick={() => handleUpdateStatus("IN_PROGRESS")}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <CheckCircle2 size={16} /> Đã nhận linh kiện & Bắt đầu sửa
                      </button>
                    )}
                    {details.status === "IN_PROGRESS" && (
                      <button 
                        onClick={() => {
                          if (window.confirm('Bạn có chắc chắn muốn gửi báo cáo chất lượng lên Manager?')) {
                            handleUpdateStatus("PENDING_QA");
                          }
                        }}
                        disabled={submitting}
                        style={{ padding: '8px 16px', background: '#f59e0b', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
                      >
                        <FileText size={16} /> Gửi báo cáo QC
                      </button>
                    )}
                  </div>
                </div>

                <div className="repair-task-main-content">
                  <div style={{ background: '#f9fafb', padding: '16px', borderRadius: '6px', border: '1px solid #e5e7eb', marginBottom: '24px' }}>
                    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}><AlertTriangle size={18} color="#eab308" /> Yêu cầu kiểm định / Sửa chữa</h3>
                    <p style={{ margin: 0, color: '#4b5563', whiteSpace: 'pre-wrap' }}>{details.notes || 'Không có ghi chú'}</p>
                  </div>

                  
                  {details.status === "APPROVED" && (
                    <div style={{ background: '#ecfdf5', padding: '16px', borderRadius: '6px', border: '1px solid #10b981', marginBottom: '24px' }}>
                      <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#047857' }}>Đơn báo cáo đã được duyệt</h3>
                      <p style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#065f46' }}>Vui lòng tới Kho chung để nhận các linh kiện sau trước khi bấm "Đã nhận linh kiện":</p>
                      <ul style={{ margin: 0, paddingLeft: '20px', color: '#047857', fontSize: '14px' }}>
                        {details.details?.map(d => d.repairType === 'Báo cáo kiểm định' ? null : null)}
                        {/* We don't have parts list directly easily, wait, details.details hasn't parts directly. Let's just instruct them */}
                        {details.details?.flatMap(d => d.repairParts || []).map((p, i) => (
                           <li key={i}>{p.partName} - Số lượng: {p.quantity}</li>
                        ))}
                      </ul>
                      {(details.details?.flatMap(d => d.repairParts || []).length === 0) && <p style={{fontStyle:'italic', fontSize:'13px', margin:0}}>Không có linh kiện nào.</p>}
                    </div>
                  )}
                  <h3 style={{ fontSize: '18px', borderBottom: '1px solid #eee', paddingBottom: '8px', marginBottom: '16px' }}>Hạng mục công việc</h3>

                  {details.details && details.details.length > 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      {details.details.map((d, i) => (
                        <div key={d.repairDetailId} style={{ padding: '12px', border: '1px solid #e5e7eb', borderRadius: '6px', background: '#fff' }}>
                          <strong style={{ display: 'block', marginBottom: '4px' }}>{i + 1}. {d.repairType || 'Sửa chữa'}</strong>
                          <div style={{ color: '#4b5563', fontSize: '14px' }}>{d.description}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div style={{ color: '#6b7280', fontStyle: 'italic', padding: '16px', background: '#f9fafb', borderRadius: '6px', border: '1px dashed #ccc' }}>Chưa có hạng mục công việc cụ thể.</div>
                  )}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', color: '#9ca3af' }}>
                <Package size={48} style={{ marginBottom: '16px', opacity: 0.5 }} />
                <p>Chọn một nhiệm vụ ở danh sách bên trái để xem chi tiết.</p>
              </div>
            )}

            {showReportModal && (
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50 }}>
                <div style={{ background: '#fff', width: '600px', borderRadius: '8px', padding: '24px', boxShadow: '0 10px 25px rgba(0,0,0,0.2)' }}>
                  <h2 style={{ margin: '0 0 16px 0', fontSize: '20px' }}>Tạo Báo Cáo Kiểm Định</h2>
                  
                  <div style={{ marginBottom: '16px' }}>
                    <label style={{ display: 'block', fontWeight: 'bold', marginBottom: '8px' }}>Nội dung báo cáo <span style={{color:'red'}}>*</span></label>
                    <textarea 
                      style={{ width: '100%', padding: '10px', borderRadius: '4px', border: '1px solid #ccc' }}
                      rows="3"
                      value={reportNote}
                      onChange={e => setReportNote(e.target.value)}
                      placeholder="Ghi rõ tình trạng đàn, lỗi phát hiện..."
                    />
                  </div>

                  <div style={{ marginBottom: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <label style={{ fontWeight: 'bold' }}>Linh kiện cần thiết</label>
                      <button type="button" onClick={handleAddReportPart} style={{ display: 'flex', alignItems: 'center', gap: '4px', background: 'none', border: 'none', color: '#3b82f6', cursor: 'pointer', fontWeight: 'bold' }}><Plus size={16}/> Thêm linh kiện</button>
                    </div>
                    {reportParts.length === 0 ? (
                      <div style={{ fontSize: '13px', color: '#666', fontStyle: 'italic' }}>Không cần linh kiện thay thế.</div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {reportParts.map((p, idx) => (
                          <div key={idx} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <select 
                              style={{ flex: 1, padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                              value={p.sparePartId}
                              onChange={(e) => handleReportPartChange(idx, "sparePartId", e.target.value)}
                            >
                              <option value="">-- Chọn linh kiện --</option>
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
                              style={{ width: '80px', padding: '8px', borderRadius: '4px', border: '1px solid #ccc' }}
                              title="Số lượng"
                            />
                            <button onClick={() => setReportParts(reportParts.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}><Trash2 size={18}/></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                    <button onClick={() => setShowReportModal(false)} style={{ padding: '8px 16px', border: '1px solid #ccc', background: '#fff', borderRadius: '4px', cursor: 'pointer' }}>Hủy</button>
                    <button onClick={submitReport} disabled={submitting} style={{ padding: '8px 16px', border: 'none', background: '#8b5cf6', color: '#fff', borderRadius: '4px', cursor: 'pointer' }}>{submitting ? 'Đang gửi...' : 'Gửi Báo Cáo'}</button>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
