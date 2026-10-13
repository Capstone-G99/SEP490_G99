import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardList,
  Package,
  UserRound,
  Wrench,
  CheckCircle,
  XCircle,
  AlertTriangle,
  AlertCircle,
  X,
  Truck,
  Printer
} from "lucide-react";
import repairService from "../../api/repairService";
import sparePartService from "../../api/sparePartService";
import { warehouseLocationService } from "../../api/masterDataService";
import { getCurrentUser } from "../../api/authService";
import { autoAllocateContainers, parsePickingSlip, savePickingSlip } from "../../utils/repairPickingHelper";
import repairOutboundService from "../../api/repairOutboundService";
import { apiErrorMessage } from "../../api/apiError";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import "./RepairManagement.css";

const STATUS_LABELS = {
  PENDING: "Chờ kiểm định",
  INSPECTING: "Đang kiểm định",
  PENDING_REVIEW: "Chờ xem xét",
  REJECTED: "Từ chối",
  APPROVED: "Đã duyệt (Chờ LK)",
  IN_PROGRESS: "Đang sửa chữa",
  PENDING_QA: "Chờ QC",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy"
};

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("vi-VN")
  : "Chưa cập nhật";

const formatCurrency = (value) => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} đ`;

export default function RepairDetail() {
  const { repairOrderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [parts, setParts] = useState([]);
  const [cost, setCost] = useState(null);
  const [sparePartsDb, setSparePartsDb] = useState([]);
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [pickingSlip, setPickingSlip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Modals state
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelUsageReport, setCancelUsageReport] = useState("RETURNED"); // "RETURNED" | "WASTED"
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [allocatedParts, setAllocatedParts] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    const loadDetail = async () => {
      setLoading(true);
      setError("");
      try {
        const [orderData, partData, costData, spData, locData] = await Promise.all([
          repairService.getOrderById(repairOrderId),
          repairService.getParts({ repairOrderId }),
          repairService.getCostByOrder(repairOrderId),
          sparePartService.getAll(),
          warehouseLocationService.getAll({ locationType: 'SPARE_PART' }).catch(() => [])
        ]);
        if (!active) return;
        setOrder(orderData);
        setParts(partData);
        setCost(costData);
        const spList = Array.isArray(spData) ? spData : [];
        const locList = Array.isArray(locData) ? locData : [];
        setSparePartsDb(spList);
        setWarehouseLocations(locList);

        // Đọc hoặc tự động tạo phiếu xuất kho linh kiện
        const slip = parsePickingSlip(orderData);
        if (slip) {
          setPickingSlip(slip);
        } else if (['APPROVED', 'IN_PROGRESS', 'PENDING_QA', 'COMPLETED'].includes(orderData?.status) && partData.length > 0) {
          const autoAlloc = autoAllocateContainers(partData, spList, locList);
          setPickingSlip({
            slipCode: `XK-LK-${orderData.repairOrderId}`,
            createdAt: orderData.updatedAt || orderData.createdAt,
            approvedBy: 'Manager',
            repairOrderId: orderData.repairOrderId,
            instrumentSerial: orderData.inventoryNumber || `#${orderData.instrumentId}`,
            technicianName: orderData.technicianUsername || 'Kỹ thuật viên',
            status: orderData.status === 'APPROVED' ? 'PENDING_PICKING' : 'PICKED',
            items: autoAlloc.flatMap(p => p.allocations)
          });
        }
      } catch (cause) {
        if (active) setError(apiErrorMessage(cause, "Không thể tải chi tiết đơn sửa chữa."));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadDetail();
    return () => { active = false; };
  }, [repairOrderId]);

  const partsByDetail = useMemo(() => parts.reduce((result, part) => {
    const key = String(part.repairDetailId);
    result[key] = [...(result[key] || []), part];
    return result;
  }, {}), [parts]);

  const displayedCostAfterRepair = order?.status === "COMPLETED"
    ? Number(cost?.currentCostPrice) || 0
    : (Number(cost?.currentCostPrice) || 0) + (Number(cost?.repairOrderPartsCost) || 0);

  // Kiểm tra tồn kho của từng phụ tùng
  const getStockStatus = (part) => {
    const sp = sparePartsDb.find(s => 
      (part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId)) ||
      (s.partName && s.partName.trim().toLowerCase() === part.partName?.trim().toLowerCase())
    );
    if (!sp) {
      return { stock: null, isShortage: false, text: "Không rõ tồn kho", sp: null };
    }
    const stock = Number(sp.stockQuantity) || 0;
    const required = Number(part.quantity) || 0;
    const isShortage = required > stock;
    return {
      stock,
      required,
      deficit: Math.max(0, required - stock),
      isShortage,
      text: `Tồn kho: ${stock}`,
      sp
    };
  };

  // Tổng hợp và kiểm tra danh sách phụ tùng thiếu tồn kho
  const partsStockCheck = useMemo(() => {
    const shortageMap = new Map();

    parts.forEach(part => {
      const sp = sparePartsDb.find(s => 
        (part.sparePartId && Number(s.sparePartId) === Number(part.sparePartId)) ||
        (s.partName && s.partName.trim().toLowerCase() === part.partName?.trim().toLowerCase())
      );
      const key = sp ? `sp-${sp.sparePartId}` : `name-${part.partName}`;
      const current = shortageMap.get(key) || {
        partName: part.partName,
        sparePartId: sp?.sparePartId,
        partCode: sp?.partCode,
        required: 0,
        stock: sp ? (Number(sp.stockQuantity) || 0) : 0,
        foundInDb: Boolean(sp)
      };
      current.required += Number(part.quantity) || 0;
      shortageMap.set(key, current);
    });

    const shortages = [];
    for (const item of shortageMap.values()) {
      if (item.foundInDb && item.required > item.stock) {
        shortages.push({
          ...item,
          deficit: item.required - item.stock
        });
      }
    }

    return {
      shortages,
      hasShortage: shortages.length > 0
    };
  }, [parts, sparePartsDb]);

  // Click Duyệt kiểm định: Nếu có linh kiện thì mở modal chọn vị trí & phân bổ thùng
  const handleApproveInspectionClick = () => {
    if (parts.length > 0) {
      const autoAlloc = autoAllocateContainers(parts, sparePartsDb, warehouseLocations);
      setAllocatedParts(autoAlloc);
      setShowLocationModal(true);
    } else {
      setShowApproveModal(true);
    }
  };

  // Đổi thùng cho một dòng phân bổ linh kiện trong modal
  const handleContainerChange = (partIndex, allocIndex, targetContainerName) => {
    setAllocatedParts(prev => {
      const updated = [...prev];
      const partItem = { ...updated[partIndex] };
      const allocs = [...partItem.allocations];
      const selectedBox = partItem.candidateOptions.find(b => b.containerName === targetContainerName);
      if (selectedBox) {
        allocs[allocIndex] = {
          ...allocs[allocIndex],
          containerName: selectedBox.containerName,
          receivingCode: selectedBox.receivingCode,
          locationId: selectedBox.locationId,
          locationCode: selectedBox.locationCode,
          locationName: selectedBox.locationName,
          zone: selectedBox.zone,
          aisle: selectedBox.aisle,
          rack: selectedBox.rack,
          locationFull: selectedBox.locationFull,
          boxTotalQty: selectedBox.quantity,
          isDepleted: allocs[allocIndex].pickedQty === selectedBox.quantity,
          note: allocs[allocIndex].pickedQty === selectedBox.quantity ? 'Dùng hết trọn thùng (100%)' : `Lấy ${allocs[allocIndex].pickedQty}/${selectedBox.quantity} từ thùng`
        };
      }
      partItem.allocations = allocs;
      updated[partIndex] = partItem;
      return updated;
    });
  };

  // Cập nhật số lượng lấy cho một dòng phân bổ
  const handlePickedQtyChange = (partIndex, allocIndex, newQty) => {
    setAllocatedParts(prev => {
      const updated = [...prev];
      const partItem = { ...updated[partIndex] };
      const allocs = [...partItem.allocations];
      const qty = Math.max(1, Number(newQty) || 1);
      const isDep = allocs[allocIndex].boxTotalQty ? qty === allocs[allocIndex].boxTotalQty : false;
      allocs[allocIndex] = {
        ...allocs[allocIndex],
        pickedQty: qty,
        isDepleted: isDep,
        note: isDep ? 'Dùng hết trọn thùng (100%)' : (allocs[allocIndex].boxTotalQty ? `Lấy ${qty}/${allocs[allocIndex].boxTotalQty} từ thùng` : allocs[allocIndex].note)
      };
      partItem.allocations = allocs;
      updated[partIndex] = partItem;
      return updated;
    });
  };

  // Thực thi duyệt báo cáo kiểm định kèm chỉ định vị trí kho và tạo phiếu xuất kho linh kiện
  const executeApproveInspectionWithLocations = async () => {
    setSubmitting(true);
    try {
      const flattenedItems = allocatedParts.flatMap(p => p.allocations);
      const currentUser = getCurrentUser();
      const newSlip = {
        slipCode: `XK-LK-${order.repairOrderId}`,
        createdAt: new Date().toISOString(),
        approvedBy: currentUser?.fullName || currentUser?.username || "Manager",
        repairOrderId: order.repairOrderId,
        instrumentSerial: order.inventoryNumber || `#${order.instrumentId}`,
        technicianName: order.technicianUsername || "Kỹ thuật viên",
        status: "PENDING_PICKING",
        items: flattenedItems
      };

      savePickingSlip(order.repairOrderId, newSlip);

      // Ghi lại lịch sử đơn xuất linh kiện vào màn hình Quản lý xuất kho với trạng thái "Chờ repair technician nhận hàng"
      repairOutboundService.createOutbound(order, flattenedItems, newSlip.approvedBy);

      // Loại bỏ các khối phiếu cũ nếu có để tránh tràn ký tự
      const baseNotes = (order.notes || '')
        .replace(/\[PHIẾU XUẤT KHO LINH KIỆN[\s\S]*?(?:<!--PICKING_SLIP_JSON:.*?-->|$)/g, '')
        .trim();

      const slipNote = `[PHIẾU XUẤT KHO LINH KIỆN #${newSlip.slipCode}]
Ngày duyệt: ${new Date().toLocaleDateString('vi-VN')}
Người duyệt: ${newSlip.approvedBy}
Vị trí lấy hàng:
${flattenedItems.map((a, i) => `${i + 1}. ${a.partName} x${a.pickedQty} -> Thùng: ${a.containerName || 'Kệ'} | Kệ: ${a.locationCode || 'Chưa gán'}`).join('\n')}`;

      const finalNotes = baseNotes ? `${baseNotes}\n\n${slipNote}` : slipNote;

      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: "APPROVED",
        notes: finalNotes
      });

      setShowLocationModal(false);
      setShowWarningModal(false);
      setShowApproveModal(false);
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể duyệt báo cáo kiểm định."));
    } finally {
      setSubmitting(false);
    }
  };

  // Thực thi duyệt báo cáo kiểm định khi không có phụ tùng thay thế
  const executeApproveInspection = async () => {
    setSubmitting(true);
    try {
      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: "APPROVED",
        notes: order.notes
      });
      setShowWarningModal(false);
      setShowApproveModal(false);
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể duyệt báo cáo kiểm định."));
    } finally {
      setSubmitting(false);
    }
  };

  // Thực thi hủy đơn sửa chữa theo yêu cầu nghiệp vụ
  const executeCancelOrder = async () => {
    setSubmitting(true);
    try {
      const outbound = repairOutboundService.getByRepairOrderId(order.repairOrderId);
      const isPicked = outbound?.status === 'TECHNICIAN_PICKED' || ['IN_PROGRESS', 'PENDING_QA'].includes(order.status);

      let cancelTypeNote = "";
      if (outbound) {
        if (!isPicked) {
          // Trước khi KTV nhận: Xóa lịch sử đơn xuất này khỏi quản lý xuất kho
          repairOutboundService.removeByRepairOrderId(order.repairOrderId);
          cancelTypeNote = "[Hủy khi KTV chưa nhận hàng - Đã xóa lịch sử đơn xuất kho]";
        } else {
          // Sau khi KTV đã nhận: TH1 hoặc TH2
          if (cancelUsageReport === "WASTED") {
            repairOutboundService.cancelWithWasted(order.repairOrderId, cancelReason);
            cancelTypeNote = "[Hủy đơn sau khi KTV đã lấy linh kiện: KTV báo cáo ĐÃ DÙNG - Ghi nhận hao hụt]";
          } else {
            repairOutboundService.cancelWithReturned(order.repairOrderId, cancelReason);
            cancelTypeNote = "[Hủy đơn sau khi KTV đã lấy linh kiện: KTV báo cáo CHƯA DÙNG - Đã hoàn lại thùng và vị trí]";
          }
        }
      }

      const noteParts = [
        order.notes ? order.notes : '',
        cancelTypeNote,
        cancelReason.trim() ? `[Lý do hủy đơn]: ${cancelReason.trim()}` : ''
      ].filter(Boolean).join('\n\n');

      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: "CANCELLED",
        notes: noteParts
      });

      setShowCancelModal(false);
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể hủy đơn sửa chữa."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveQA = async () => {
    if (!window.confirm("Xác nhận duyệt sửa chữa thành công?")) return;
    try {
      await repairService.completeOrder(order.repairOrderId, {
        completionDate: new Date().toISOString(),
        notes: order.notes
      });
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể duyệt sửa chữa."));
    }
  };

  const handleRejectQA = async () => {
    const reason = window.prompt("Nhập yêu cầu sửa chữa lại:");
    if (!reason) return;
    try {
      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: "INSPECTING",
        notes: (order.notes ? order.notes + "\n" : "") + "[Yêu cầu sửa lại]: " + reason
      });
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể tạo yêu cầu sửa lại."));
    }
  };

  const canCancel = order && order.status !== "COMPLETED" && order.status !== "CANCELLED";

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="repair-detail-page">
          <button type="button" className="repair-back-button" onClick={() => navigate("/repair")}>
            <ArrowLeft size={17} /> Quay lại quản lý sửa chữa
          </button>

          {loading && <div className="repair-detail-state">Đang tải chi tiết sửa chữa...</div>}
          {error && <div className="repair-detail-state repair-detail-state-error" role="alert">{error}</div>}

          {order && !loading && (
            <>
              <section className="repair-detail-hero">
                <div className="repair-detail-title">
                  <div className="repair-detail-icon"><Wrench size={26} /></div>
                  <div>
                    <span>CHI TIẾT ĐƠN SỬA CHỮA</span>
                    <h1>Đơn #{order.repairOrderId}</h1>
                    <p>Đàn {order.inventoryNumber || `#${order.instrumentId}`}</p>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <span className={`repair-detail-status repair-detail-status-${order.status?.toLowerCase()}`}>
                    {STATUS_LABELS[order.status] || order.status}
                  </span>
                  
                  {/* Nút Duyệt kiểm định */}
                  {order.status === "PENDING_REVIEW" && (
                    <button 
                      onClick={handleApproveInspectionClick} 
                      style={{ 
                        padding: '8px 16px', 
                        background: '#10b981', 
                        color: '#fff', 
                        border: 'none', 
                        borderRadius: '6px', 
                        cursor: 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '6px', 
                        fontWeight: 'bold',
                        fontSize: '13px'
                      }}
                    >
                      <CheckCircle size={16} /> Duyệt kiểm định để sửa chữa
                    </button>
                  )}

                  {/* Nút Duyệt QA / Yêu cầu sửa lại */}
                  {order.status === "PENDING_QA" && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        onClick={handleApproveQA} 
                        style={{ 
                          padding: '8px 16px', 
                          background: '#10b981', 
                          color: '#fff', 
                          border: 'none', 
                          borderRadius: '6px', 
                          cursor: 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '6px', 
                          fontWeight: 'bold',
                          fontSize: '13px'
                        }}
                      >
                        <CheckCircle size={16} /> Duyệt hoàn thành
                      </button>
                      <button 
                        onClick={handleRejectQA} 
                        style={{ 
                          padding: '8px 16px', 
                          background: '#f97316', 
                          color: '#fff', 
                          border: 'none', 
                          borderRadius: '6px', 
                          cursor: 'pointer', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '6px', 
                          fontWeight: 'bold',
                          fontSize: '13px'
                        }}
                      >
                        <XCircle size={16} /> Yêu cầu sửa lại
                      </button>
                    </div>
                  )}

                  {/* Nút Hủy đơn sửa chữa */}
                  {canCancel && (
                    <button 
                      type="button"
                      onClick={() => setShowCancelModal(true)} 
                      style={{ 
                        padding: '8px 16px', 
                        background: '#ef4444', 
                        color: '#fff', 
                        border: 'none', 
                        borderRadius: '6px', 
                        cursor: 'pointer', 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '6px', 
                        fontWeight: 'bold',
                        fontSize: '13px'
                      }}
                    >
                      <XCircle size={16} /> Hủy đơn sửa chữa
                    </button>
                  )}
                </div>
              </section>

              <section className="repair-summary-grid">
                <article><UserRound size={19} /><span>Kỹ thuật viên</span><strong>{order.technicianUsername || "Chưa phân công"}</strong></article>
                <article><CalendarDays size={19} /><span>Ngày bắt đầu</span><strong>{formatDate(order.startDate)}</strong></article>
                <article><CalendarDays size={19} /><span>Ngày hoàn thành</span><strong>{formatDate(order.completionDate)}</strong></article>
                <article><ClipboardList size={19} /><span>Số hạng mục</span><strong>{order.details?.length || 0}</strong></article>
              </section>

              {order.notes && (
                <section className="repair-note-card">
                  <span>Ghi chú đơn sửa chữa</span>
                  <p>{order.notes}</p>
                </section>
              )}

              {/* Banner cảnh báo nếu thiếu phụ tùng thay thế */}
              {partsStockCheck.hasShortage && (
                <div className="repair-stock-warning-banner">
                  <div className="repair-stock-warning-icon">
                    <AlertTriangle size={24} />
                  </div>
                  <div className="repair-stock-warning-content">
                    <h4>Cảnh báo: Có {partsStockCheck.shortages.length} phụ tùng vượt quá số lượng tồn kho!</h4>
                    <p>
                      Số lượng phụ tùng cần thiết vượt quá tồn kho thực tế. Vui lòng kiểm tra hoặc đề xuất mua bổ sung linh kiện trước khi tiến hành sửa chữa.
                    </p>
                    <div className="repair-stock-warning-list">
                      {partsStockCheck.shortages.map(item => (
                        <span key={item.partName} className="repair-stock-shortage-badge">
                          <strong>{item.partName}</strong>: Cần {item.required} / Tồn {item.stock} (Thiếu: {item.deficit})
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <section className="repair-detail-section">
                <div className="repair-section-heading">
                  <div><ClipboardList size={20} /><h2>Nội dung sửa chữa</h2></div>
                  <span>{order.details?.length || 0} hạng mục</span>
                </div>

                {!order.details?.length ? (
                  <div className="repair-empty-state">Chưa có hạng mục sửa chữa nào được cập nhật.</div>
                ) : (
                  <div className="repair-work-list">
                    {order.details.map((detail, index) => {
                      const detailParts = partsByDetail[String(detail.repairDetailId)] || [];
                      return (
                        <article className="repair-work-card" key={detail.repairDetailId}>
                          <div className="repair-work-index">{index + 1}</div>
                          <div className="repair-work-content">
                            <div className="repair-work-header">
                              <div>
                                <span>{detail.repairType || "Hạng mục sửa chữa"}</span>
                                <h3>{detail.description}</h3>
                              </div>
                              <span className={`repair-work-status repair-work-status-${detail.status?.toLowerCase()}`}>
                                {STATUS_LABELS[detail.status] || detail.status}
                              </span>
                            </div>
                            {detail.notes && <p className="repair-work-note">{detail.notes}</p>}
                            <div className="repair-work-parts">
                              <strong><Package size={15} /> Phụ tùng sử dụng ({detailParts.length})</strong>
                              {detailParts.length ? detailParts.map((part) => {
                                const stockInfo = getStockStatus(part);
                                return (
                                  <div className="repair-inline-part" key={part.repairPartId}>
                                    <span>
                                      {part.partName}
                                      {stockInfo.isShortage ? (
                                        <span style={{ fontSize: '0.85em', color: '#dc2626', fontWeight: 'bold', marginLeft: 6 }}>
                                          (Tồn: {stockInfo.stock} - Thiếu {stockInfo.deficit})
                                        </span>
                                      ) : (
                                        <span style={{ fontSize: '0.85em', color: '#047857', marginLeft: 6 }}>
                                          (Tồn: {stockInfo.stock ?? '—'})
                                        </span>
                                      )}
                                    </span>
                                    <span>{Number(part.quantity).toLocaleString("vi-VN")} × {formatCurrency(part.unitCost)}</span>
                                    <strong>{formatCurrency(part.totalCost)}</strong>
                                  </div>
                                );
                              }) : <p>Không sử dụng phụ tùng thay thế.</p>}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="repair-detail-section">
                <div className="repair-section-heading">
                  <div><Package size={20} /><h2>Danh sách phụ tùng thay thế</h2></div>
                  <span>{parts.length} phụ tùng</span>
                </div>
                {!parts.length ? (
                  <div className="repair-empty-state">Đơn sửa chữa này không có phụ tùng thay thế.</div>
                ) : (
                  <div className="repair-parts-table-wrap">
                    <table className="repair-parts-table">
                      <thead><tr><th>Phụ tùng</th><th>Hạng mục</th><th>Số lượng</th><th>Đơn giá</th><th>Thành tiền</th><th>Ghi chú</th></tr></thead>
                      <tbody>{parts.map((part) => {
                        const detail = order.details?.find((item) => item.repairDetailId === part.repairDetailId);
                        const stockInfo = getStockStatus(part);
                        return (
                          <tr key={part.repairPartId}>
                            <td data-label="Phụ tùng">
                              <strong>{part.partName}</strong>
                              <div style={{ marginTop: '4px' }}>
                                {stockInfo.isShortage ? (
                                  <span style={{ 
                                    display: 'inline-flex', 
                                    alignItems: 'center', 
                                    gap: '4px', 
                                    fontSize: '11px', 
                                    color: '#b91c1c', 
                                    background: '#fef2f2', 
                                    border: '1px solid #fecaca', 
                                    padding: '2px 8px', 
                                    borderRadius: '6px', 
                                    fontWeight: 700 
                                  }}>
                                    <AlertTriangle size={12} /> Tồn kho: {stockInfo.stock} (Thiếu {stockInfo.deficit})
                                  </span>
                                ) : (
                                  <span style={{ 
                                    fontSize: '11px', 
                                    color: '#047857', 
                                    background: '#ecfdf5', 
                                    padding: '2px 8px', 
                                    borderRadius: '6px', 
                                    fontWeight: 600 
                                  }}>
                                    Tồn kho: {stockInfo.stock ?? "—"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td data-label="Hạng mục">{detail?.repairType || detail?.description || "—"}</td>
                            <td data-label="Số lượng">{Number(part.quantity).toLocaleString("vi-VN")}</td>
                            <td data-label="Đơn giá">{formatCurrency(part.unitCost)}</td>
                            <td data-label="Thành tiền"><strong>{formatCurrency(part.totalCost)}</strong></td>
                            <td data-label="Ghi chú">{part.notes || "—"}</td>
                          </tr>
                        );
                      })}</tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* ================= PHIẾU XUẤT KHO LINH KIỆN (PICKING SLIP) ================= */}
              {pickingSlip && pickingSlip.items && pickingSlip.items.length > 0 && (
                <section className="repair-picking-slip-card">
                  <div className="repair-picking-header">
                    <div className="repair-picking-title-area">
                      <div className="repair-picking-icon-box">
                        <Package size={24} />
                      </div>
                      <div>
                        <h3>Phiếu Xuất Kho Linh Kiện #{pickingSlip.slipCode}</h3>
                        <p>Chỉ dẫn lấy linh kiện sửa chữa cho đàn {order.inventoryNumber || `#${order.instrumentId}`}</p>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span className={`repair-picking-badge ${order.status === 'APPROVED' ? 'repair-picking-badge-pending' : 'repair-picking-badge-completed'}`}>
                        {order.status === 'APPROVED' ? '🟡 Chờ kỹ thuật viên lấy hàng' : '🟢 Đã lấy linh kiện'}
                      </span>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="repair-btn-secondary"
                        style={{ padding: '6px 12px', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '5px' }}
                      >
                        <Printer size={14} /> In phiếu
                      </button>
                    </div>
                  </div>

                  <div className="repair-picking-meta-row">
                    <div><span>Người duyệt:</span> <strong>{pickingSlip.approvedBy || "Manager"}</strong></div>
                    <div><span>Ngày tạo phiếu:</span> <strong>{formatDate(pickingSlip.createdAt)}</strong></div>
                    <div><span>Kỹ thuật viên phụ trách:</span> <strong>{order.technicianUsername || "Chưa phân công"}</strong></div>
                    <div><span>Tổng số vị trí nhặt hàng:</span> <strong>{pickingSlip.items.length} thùng/kệ</strong></div>
                  </div>

                  <div className="repair-parts-table-wrap">
                    <table className="repair-parts-table">
                      <thead>
                        <tr>
                          <th style={{ width: '40px' }}>STT</th>
                          <th>Linh Kiện</th>
                          <th>Mã Phụ Tùng</th>
                          <th>Số Lượng Lấy</th>
                          <th>Mã Thùng (Container)</th>
                          <th>Vị Trí Kệ Kho</th>
                          <th>Chỉ Dẫn Nhặt Hàng</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pickingSlip.items.map((item, idx) => (
                          <tr key={idx}>
                            <td>{idx + 1}</td>
                            <td><strong>{item.partName}</strong></td>
                            <td>{item.partCode || "—"}</td>
                            <td><strong style={{ color: '#047857' }}>{item.pickedQty} cái</strong></td>
                            <td>
                              <span className="repair-box-chip">
                                📦 {item.containerName || 'Kệ chung'}
                              </span>
                            </td>
                            <td>
                              <div>
                                <strong>{item.locationCode || 'Chưa gán kệ'}</strong>
                                {item.locationFull && <div style={{ fontSize: '11px', color: '#64748b' }}>{item.locationFull}</div>}
                              </div>
                            </td>
                            <td>
                              {item.isDepleted ? (
                                <span className="repair-deplete-badge repair-deplete-badge-full">
                                  ✓ Dùng hết trọn thùng (100%)
                                </span>
                              ) : item.containerName && item.containerName !== 'Kệ lưu trữ chung' ? (
                                <span className="repair-deplete-badge repair-deplete-badge-partial">
                                  {item.note || `Lấy ${item.pickedQty}/${item.boxTotalQty || item.pickedQty}`}
                                </span>
                              ) : (
                                <span className="repair-deplete-badge repair-deplete-badge-rack">
                                  {item.note || 'Lấy từ kệ lưu trữ'}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section className="repair-cost-summary">
                <div><span>Giá nhập đàn</span><strong>{formatCurrency(cost?.purchasePrice)}</strong></div>
                <div><span>Chi phí phụ tùng đơn này</span><strong>{formatCurrency(cost?.repairOrderPartsCost)}</strong></div>
                <div className="repair-cost-total">
                  <span>{order.status === "COMPLETED" ? "Giá trị đàn sau sửa chữa" : "Giá dự kiến sau sửa chữa"}</span>
                  <strong>{formatCurrency(displayedCostAfterRepair)}</strong>
                </div>
              </section>
            </>
          )}

          {/* ================= MODAL CẢNH BÁO THIẾU TỒN KHO KHI DUYỆT ================= */}
          {showWarningModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card">
                <div className="repair-modal-header">
                  <h3 style={{ color: '#dc2626' }}>
                    <AlertTriangle size={22} color="#dc2626" />
                    Cảnh Báo Thiếu Tồn Kho Phụ Tùng
                  </h3>
                  <button type="button" className="repair-modal-close-btn" onClick={() => setShowWarningModal(false)}>
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ marginTop: 0 }}>
                    Danh sách phụ tùng thay thế trong đơn này có <strong>{partsStockCheck.shortages.length}</strong> linh kiện vượt quá số lượng tồn kho hiện tại:
                  </p>
                  <div className="repair-shortage-table-list">
                    {partsStockCheck.shortages.map((item) => (
                      <div key={item.partName} className="repair-shortage-item">
                        <div>
                          <strong>{item.partName}</strong>
                          {item.partCode && <span style={{ marginLeft: 6, fontSize: 11, color: '#666' }}>({item.partCode})</span>}
                        </div>
                        <span>
                          Cần: {item.required} · Tồn kho: {item.stock} <b style={{ color: '#dc2626' }}>(Thiếu: {item.deficit})</b>
                        </span>
                      </div>
                    ))}
                  </div>
                  <p style={{ marginBottom: 0, color: '#b91c1c', fontSize: '13px', background: '#fff5f5', padding: '10px 12px', borderRadius: '8px', border: '1px solid #fed7d7' }}>
                    Lưu ý: Nếu vẫn duyệt báo cáo kiểm định, kỹ thuật viên có thể sẽ phải chờ nhập thêm linh kiện mới có thể hoàn tất việc sửa chữa. Bạn có chắc chắn muốn tiếp tục duyệt không?
                  </p>
                </div>
                <div className="repair-modal-footer">
                  <button 
                    type="button" 
                    className="repair-btn-secondary" 
                    onClick={() => setShowWarningModal(false)}
                    disabled={submitting}
                  >
                    Quay lại kiểm tra
                  </button>
                  <button 
                    type="button" 
                    className="repair-btn-primary" 
                    style={{ background: '#d97706' }}
                    onClick={executeApproveInspection}
                    disabled={submitting}
                  >
                    {submitting ? "Đang xử lý..." : "Vẫn tiếp tục duyệt"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL XÁC NHẬN DUYỆT (KHI ĐỦ TỒN KHO) ================= */}
          {showApproveModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card">
                <div className="repair-modal-header">
                  <h3 style={{ color: '#059669' }}>
                    <CheckCircle size={22} color="#059669" />
                    Xác Nhận Duyệt Kiểm Định
                  </h3>
                  <button type="button" className="repair-modal-close-btn" onClick={() => setShowApproveModal(false)}>
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ margin: 0 }}>
                    Xác nhận duyệt báo cáo kiểm định cho đơn sửa chữa #{order.repairOrderId}? Hệ thống sẽ chuyển trạng thái đơn sang <strong>ĐÃ DUYỆT (APPROVED)</strong> để kỹ thuật viên bắt đầu tiến hành sửa chữa.
                  </p>
                </div>
                <div className="repair-modal-footer">
                  <button 
                    type="button" 
                    className="repair-btn-secondary" 
                    onClick={() => setShowApproveModal(false)}
                    disabled={submitting}
                  >
                    Hủy bỏ
                  </button>
                  <button 
                    type="button" 
                    className="repair-btn-primary" 
                    style={{ background: '#10b981' }}
                    onClick={executeApproveInspection}
                    disabled={submitting}
                  >
                    {submitting ? "Đang duyệt..." : "Xác nhận duyệt"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL CHỈ ĐỊNH VỊ TRÍ XUẤT KHO LINH KIỆN ================= */}
          {showLocationModal && (
            <div className="repair-modal-overlay">
              <div className="repair-modal-card repair-modal-wide">
                <div className="repair-modal-header">
                  <h3 style={{ color: '#047857', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Package size={22} color="#059669" />
                    Duyệt Báo Cáo & Chỉ Định Vị Trí Xuất Kho Linh Kiện
                  </h3>
                  <button type="button" className="repair-modal-close-btn" onClick={() => setShowLocationModal(false)}>
                    <X size={18} />
                  </button>
                </div>
                <div className="repair-modal-body">
                  <p style={{ marginTop: 0, fontSize: '13px', color: '#475569' }}>
                    Hệ thống tự động phân bổ theo nguyên tắc: <strong>Ưu tiên dùng hết từng thùng một (Deplete-Box First)</strong> để giải phóng thùng và tránh tồn dư phân tán. Bạn có thể kiểm tra hoặc điều chỉnh vị trí xuất kho trước khi tạo đơn xuất:
                  </p>

                  {partsStockCheck.hasShortage && (
                    <div style={{ background: '#fef2f2', border: '1px solid #fecaca', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px', fontSize: '13px', color: '#b91c1c' }}>
                      <strong style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><AlertTriangle size={15} /> Cảnh báo thiếu tồn kho:</strong>
                      Có linh kiện yêu cầu vượt quá tồn kho hiện tại. Kỹ thuật viên sẽ nhận phiếu xuất kho với số lượng hiện có và cần nhập bổ sung số còn thiếu.
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '50vh', overflowY: 'auto' }}>
                    {allocatedParts.map((partItem, pIdx) => (
                      <div key={partItem.partName} className="repair-alloc-part-card">
                        <div className="repair-alloc-part-header">
                          <div>
                            <h4>{partItem.partName} {partItem.partCode ? `(${partItem.partCode})` : ''}</h4>
                            <span style={{ fontSize: '12px', color: '#64748b' }}>
                              Cần xuất: <strong style={{ color: '#047857' }}>{partItem.requiredQty}</strong> cái | Tồn kho hệ thống: <strong>{partItem.stockQuantity}</strong>
                            </span>
                          </div>
                        </div>

                        <table className="repair-alloc-sub-table">
                          <thead>
                            <tr>
                              <th>Mã Thùng (Container)</th>
                              <th>Vị Trí Kệ Kho</th>
                              <th style={{ width: '90px' }}>Số Lượng</th>
                              <th>Quy Cách Nhặt</th>
                              <th>Đổi Thùng Khác</th>
                            </tr>
                          </thead>
                          <tbody>
                            {partItem.allocations.map((alloc, aIdx) => (
                              <tr key={alloc.allocationId || aIdx}>
                                <td>
                                  <span className="repair-box-chip">
                                    📦 {alloc.containerName || 'Kệ chung'}
                                  </span>
                                </td>
                                <td>
                                  <span style={{ fontWeight: 600 }}>{alloc.locationCode || 'Chưa gán'}</span>
                                  {alloc.locationFull && <div style={{ fontSize: '11px', color: '#64748b' }}>{alloc.locationFull}</div>}
                                </td>
                                <td>
                                  <input
                                    type="number"
                                    min="1"
                                    value={alloc.pickedQty}
                                    onChange={(e) => handlePickedQtyChange(pIdx, aIdx, e.target.value)}
                                    style={{ width: '65px', padding: '4px 6px', borderRadius: '4px', border: '1px solid #cbd5e1', textAlign: 'center' }}
                                  />
                                </td>
                                <td>
                                  {alloc.isDepleted ? (
                                    <span className="repair-deplete-badge repair-deplete-badge-full">
                                      ✓ Dùng hết trọn thùng (100%)
                                    </span>
                                  ) : alloc.containerName && alloc.containerName !== 'Kệ lưu trữ chung' ? (
                                    <span className="repair-deplete-badge repair-deplete-badge-partial">
                                      {alloc.note || `Lấy ${alloc.pickedQty}/${alloc.boxTotalQty || alloc.pickedQty}`}
                                    </span>
                                  ) : (
                                    <span className="repair-deplete-badge repair-deplete-badge-rack">
                                      Lấy từ kệ lưu trữ
                                    </span>
                                  )}
                                </td>
                                <td>
                                  {partItem.candidateOptions && partItem.candidateOptions.length > 0 ? (
                                    <select
                                      value={alloc.containerName || ''}
                                      onChange={(e) => handleContainerChange(pIdx, aIdx, e.target.value)}
                                      style={{ padding: '4px 6px', fontSize: '12px', borderRadius: '4px', border: '1px solid #cbd5e1' }}
                                    >
                                      {partItem.candidateOptions.map(opt => (
                                        <option key={opt.containerName} value={opt.containerName}>
                                          {opt.containerName} (Tồn: {opt.quantity}) - {opt.locationCode}
                                        </option>
                                      ))}
                                    </select>
                                  ) : (
                                    <span style={{ fontSize: '12px', color: '#94a3b8', fontStyle: 'italic' }}>Không có thùng khác</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '16px', background: '#ecfdf5', padding: '10px 14px', borderRadius: '8px', border: '1px solid #a7f3d0', fontSize: '13px', color: '#065f46' }}>
                    Hệ thống sẽ tự động tạo đơn xuất kho mã <strong>XK-LK-{order.repairOrderId}</strong> với các vị trí trên để kỹ thuật viên biết chính xác kệ và thùng cần lấy.
                  </div>
                </div>
                <div className="repair-modal-footer">
                  <button 
                    type="button" 
                    className="repair-btn-secondary" 
                    onClick={() => setShowLocationModal(false)}
                    disabled={submitting}
                  >
                    Hủy bỏ
                  </button>
                  <button 
                    type="button" 
                    className="repair-btn-primary" 
                    style={{ background: '#059669' }}
                    onClick={executeApproveInspectionWithLocations}
                    disabled={submitting}
                  >
                    {submitting ? "Đang tạo phiếu xuất kho..." : "Xác nhận duyệt & Tạo phiếu xuất kho linh kiện"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= MODAL XÁC NHẬN HỦY ĐƠN SỬA CHỮA ================= */}
          {showCancelModal && (() => {
            const outbound = repairOutboundService.getByRepairOrderId(order?.repairOrderId);
            const isPicked = outbound?.status === 'TECHNICIAN_PICKED' || ['IN_PROGRESS', 'PENDING_QA'].includes(order?.status);

            return (
              <div className="repair-modal-overlay">
                <div className="repair-modal-card">
                  <div className="repair-modal-header">
                    <h3 style={{ color: '#dc2626' }}>
                      <XCircle size={22} color="#dc2626" />
                      Hủy Đơn Sửa Chữa #{order.repairOrderId}
                    </h3>
                    <button type="button" className="repair-modal-close-btn" onClick={() => setShowCancelModal(false)}>
                      <X size={18} />
                    </button>
                  </div>
                  <div className="repair-modal-body">
                    <p style={{ marginTop: 0 }}>
                      Bạn có chắc chắn muốn hủy đơn sửa chữa này không? Hành động này sẽ chuyển trạng thái đơn sang <strong>ĐÃ HỦY (CANCELLED)</strong>.
                    </p>

                    {outbound && !isPicked && (
                      <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: '8px', padding: '10px 12px', marginBottom: '14px', fontSize: '13px', color: '#92400e' }}>
                        ℹ️ <strong>Lưu ý về xuất kho:</strong> Phiếu xuất linh kiện đang ở trạng thái <em>"Chờ repair technician nhận hàng"</em> (Kỹ thuật viên chưa lấy linh kiện). Khi hủy đơn, hệ thống sẽ <strong>tự động xóa lịch sử đơn xuất này</strong> khỏi màn hình Quản lý xuất kho.
                      </div>
                    )}

                    {outbound && isPicked && (
                      <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '12px 14px', marginBottom: '14px' }}>
                        <strong style={{ display: 'block', fontSize: '13px', color: '#1e293b', marginBottom: '8px' }}>
                          ⚠️ Kỹ thuật viên đã nhận linh kiện khỏi kho. Vui lòng chọn tình trạng linh kiện:
                        </strong>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#334155' }}>
                            <input
                              type="radio"
                              name="cancelUsageReport"
                              value="WASTED"
                              checked={cancelUsageReport === "WASTED"}
                              onChange={() => setCancelUsageReport("WASTED")}
                              style={{ marginTop: '3px' }}
                            />
                            <div>
                              <strong style={{ color: '#b91c1c' }}>Trường hợp 1: Kỹ thuật viên báo cáo ĐÃ DÙNG</strong>
                              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                                Đơn xuất sẽ chuyển sang trạng thái: <strong>"Hủy sửa chữa và hao hụt linh kiện"</strong> (Linh kiện không hoàn lại kho).
                              </p>
                            </div>
                          </label>

                          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#334155' }}>
                            <input
                              type="radio"
                              name="cancelUsageReport"
                              value="RETURNED"
                              checked={cancelUsageReport === "RETURNED"}
                              onChange={() => setCancelUsageReport("RETURNED")}
                              style={{ marginTop: '3px' }}
                            />
                            <div>
                              <strong style={{ color: '#047857' }}>Trường hợp 2: Kỹ thuật viên báo cáo CHƯA DÙNG &amp; HOÀN LẠI LINH KIỆN</strong>
                              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#64748b' }}>
                                Đơn xuất sẽ chuyển sang trạng thái: <strong>"Hủy đơn sửa chữa và hoàn hàng"</strong>. Hệ thống sẽ <strong>cộng lại vào đúng thùng và vị trí kho ban đầu</strong>.
                              </p>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}

                    <div style={{ marginTop: 14 }}>
                      <label style={{ display: 'block', fontWeight: 700, fontSize: '13px', marginBottom: '6px' }}>
                        Lý do hủy đơn (tùy chọn):
                      </label>
                      <textarea
                        rows="3"
                        className="repair-form-textarea"
                        placeholder="Nhập lý do hủy (ví dụ: Khách đổi ý, đàn không đủ điều kiện phục hồi...)"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="repair-modal-footer">
                    <button 
                      type="button" 
                      className="repair-btn-secondary" 
                      onClick={() => setShowCancelModal(false)}
                      disabled={submitting}
                    >
                      Đóng
                    </button>
                    <button 
                      type="button" 
                      className="repair-btn-primary" 
                      style={{ background: '#dc2626' }}
                      onClick={executeCancelOrder}
                      disabled={submitting}
                    >
                      {submitting ? "Đang hủy đơn..." : "Xác nhận hủy đơn"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

        </div>
      </main>
    </div>
  );
}
