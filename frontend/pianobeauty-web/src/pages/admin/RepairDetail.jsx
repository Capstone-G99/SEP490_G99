import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {  ArrowLeft, CalendarDays, ClipboardList, Package, UserRound, Wrench , CheckCircle, XCircle } from "lucide-react";
import repairService from "../../api/repairService";
import sparePartService from "../../api/sparePartService";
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadDetail = async () => {
      setLoading(true);
      setError("");
      try {
        const [orderData, partData, costData, spData] = await Promise.all([
          repairService.getOrderById(repairOrderId),
          repairService.getParts({ repairOrderId }),
          repairService.getCostByOrder(repairOrderId),
          sparePartService.getAll(),
        ]);
        if (!active) return;
        setOrder(orderData);
        setParts(partData);
        setCost(costData);
        setSparePartsDb(spData);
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

  const getStockInfo = (partName) => {
    const sp = sparePartsDb.find(s => s.partName === partName);
    if (!sp) return "";
    return ` (Tồn: ${sp.stockQuantity})`;
  };

  const handleApproveInspection = async () => {
    if (!window.confirm("Xác nhận duyệt báo cáo kiểm định? Hệ thống sẽ báo nhân viên bắt đầu sửa chữa.")) return;
    try {
      await repairService.updateOrder(order.repairOrderId, {
        technicianId: order.technicianId,
        status: "APPROVED",
        notes: order.notes
      });
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể duyệt báo cáo kiểm định."));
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
        status: "INSPECTING", // Quay lại kiểm định
        notes: (order.notes ? order.notes + "\n" : "") + "[Yêu cầu sửa lại]: " + reason
      });
      window.location.reload();
    } catch (err) {
      alert(apiErrorMessage(err, "Không thể tạo yêu cầu sửa lại."));
    }
  };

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
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <span className={`repair-detail-status repair-detail-status-${order.status?.toLowerCase()}`}>
                    {STATUS_LABELS[order.status] || order.status}
                  </span>
                  
                  {order.status === "PENDING_REVIEW" && (
                    <button onClick={handleApproveInspection} style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold' }}>
                      <CheckCircle size={16} /> Duyệt kiểm định để sửa chữa
                    </button>
                  )}
                  {order.status === "PENDING_QA" && (
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button onClick={handleApproveQA} style={{ padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold' }}>
                        <CheckCircle size={16} /> Duyệt hoàn thành
                      </button>
                      <button onClick={handleRejectQA} style={{ padding: '8px 16px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 'bold' }}>
                        <XCircle size={16} /> Yêu cầu sửa lại
                      </button>
                    </div>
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
                              {detailParts.length ? detailParts.map((part) => (
                                <div className="repair-inline-part" key={part.repairPartId}>
                                  <span>{part.partName}<span style={{fontSize: '0.9em', color: '#666'}}>{getStockInfo(part.partName)}</span></span>
                                  <span>{Number(part.quantity).toLocaleString("vi-VN")} × {formatCurrency(part.unitCost)}</span>
                                  <strong>{formatCurrency(part.totalCost)}</strong>
                                </div>
                              )) : <p>Không sử dụng phụ tùng thay thế.</p>}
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
                        return (
                          <tr key={part.repairPartId}>
                            <td data-label="Phụ tùng">
                              <strong>{part.partName}</strong>
                              <div style={{fontSize: '0.85em', color: '#666', marginTop: '2px'}}>{getStockInfo(part.partName)}</div>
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
        </div>
      </main>
    </div>
  );
}
