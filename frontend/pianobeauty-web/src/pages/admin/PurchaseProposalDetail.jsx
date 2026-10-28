import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Boxes, ClipboardList, ExternalLink, Check, CheckCircle2, X, XCircle, PlusCircle } from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import purchaseProposalService from "../../api/purchaseProposalService";
import modal from "../../services/modalService";
import sparePartService from "../../api/sparePartService";
import { batchService, supplierService } from "../../api/supplyService";
import { apiErrorMessage } from "../../api/apiError";
import "./PersonnelManagement.css";
import "./SupplierBatchManagement.css";

const statusLabel = {
  PendingApproval: "Chờ duyệt",
  Pending: "Chờ duyệt",
  Approved: "Đã duyệt",
  PoCreated: "Đã tạo đơn nhập hàng",
  Ordered: "Đã tạo đơn nhập hàng",
  Rejected: "Từ chối"
};

export default function PurchaseProposalDetail() {
  const { proposalId } = useParams();
  const navigate = useNavigate();
  const [proposal, setProposal] = useState(null);
  const [suppliers, setSuppliers] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const [showCreatePoModal, setShowCreatePoModal] = useState(false);
  const [createPoForm, setCreatePoForm] = useState({
    supplierId: "",
    orderDate: new Date().toISOString().slice(0, 10),
    expectedShipDate: "",
    paymentMethod: "Chuyển khoản",
    notes: "",
  });
  const [createPoLoading, setCreatePoLoading] = useState(false);

  useEffect(() => {
    supplierService.getAll()
      .then((data) => setSuppliers(data || []))
      .catch(() => {});
    sparePartService.getAll()
      .then((data) => setSpareParts(Array.isArray(data) ? data : (data?.items || [])))
      .catch(() => setSpareParts([]));
  }, []);

  const fetchProposalDetail = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await purchaseProposalService.getById(proposalId);
      setProposal(data);
    } catch (cause) {
      try {
        const list = await purchaseProposalService.getAll();
        const items = Array.isArray(list) ? list : (list?.items || []);
        const match = items.find((item) =>
          String(item.purchaseProposalId) === String(proposalId) ||
          String(item.proposalId) === String(proposalId) ||
          item.proposalCode === proposalId
        );
        if (match) {
          setProposal(match);
          setError("");
          return;
        }
      } catch (e) {}
      setError(apiErrorMessage(cause, "Không thể tải chi tiết đơn đề xuất."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProposalDetail();
  }, [proposalId]);

  const handleApprove = async () => {
    const targetId = proposal?.purchaseProposalId || proposal?.proposalId || proposalId;
    setActionLoading(true);
    try {
      await purchaseProposalService.approve(targetId);
      setShowApproveModal(false);
      await fetchProposalDetail();
    } catch (cause) {
      await modal.alert(apiErrorMessage(cause, "Không thể duyệt đơn đề xuất."), "Lỗi", { variant: "danger" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    const targetId = proposal?.purchaseProposalId || proposal?.proposalId || proposalId;
    if (!rejectionReason.trim()) {
      await modal.alert("Vui lòng nhập lý do từ chối.", "Thông báo", { variant: "warning" });
      return;
    }
    setActionLoading(true);
    try {
      await purchaseProposalService.reject(targetId, rejectionReason.trim());
      setShowRejectModal(false);
      setRejectionReason("");
      await fetchProposalDetail();
    } catch (cause) {
      await modal.alert(apiErrorMessage(cause, "Không thể từ chối đơn đề xuất."), "Lỗi", { variant: "danger" });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreatePoFromProposal = async (e) => {
    e.preventDefault();
    if (!createPoForm.supplierId) {
      await modal.alert("Vui lòng chọn Nhà cung cấp.", "Thông báo", { variant: "warning" });
      return;
    }
    const targetId = proposal?.purchaseProposalId || proposal?.proposalId || proposalId;
    setCreatePoLoading(true);
    try {
      const createdPo = await purchaseProposalService.createPurchaseOrder(targetId, {
        supplierId: Number(createPoForm.supplierId),
        orderDate: createPoForm.orderDate ? new Date(createPoForm.orderDate).toISOString() : null,
        expectedShipDate: createPoForm.expectedShipDate ? new Date(createPoForm.expectedShipDate).toISOString() : null,
        paymentMethod: createPoForm.paymentMethod?.trim() || null,
        notes: createPoForm.notes?.trim() || null,
      });
      setShowCreatePoModal(false);
      if (createdPo?.batchId) {
        navigate(`/supplier-batch-management/orders/${createdPo.batchId}`);
      } else {
        await fetchProposalDetail();
      }
    } catch (cause) {
      await modal.alert(apiErrorMessage(cause, "Không thể tạo đơn nhập hàng từ đề xuất."), "Lỗi", { variant: "danger" });
    } finally {
      setCreatePoLoading(false);
    }
  };

  const handleNavigateToPO = async () => {
    const poId = proposal?.purchaseOrderId || proposal?.batchId;
    if (poId) {
      navigate(`/supplier-batch-management/orders/${poId}`);
      return;
    }
    const code = proposal?.purchaseOrderCode;
    if (!code || code === "Chưa tạo PO") return;
    try {
      const list = await batchService.getAll();
      const items = Array.isArray(list) ? list : (list?.items || []);
      const match = items.find(
        (item) => item.batchCode === code || String(item.batchId) === String(code)
      );
      if (match) {
        navigate(`/supplier-batch-management/orders/${match.batchId}`);
      } else {
        navigate(`/supplier-batch-management/orders/${code}`);
      }
    } catch (e) {
      navigate(`/supplier-batch-management/orders/${code}`);
    }
  };

  const formatDate = (value) => value ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "—";
  const items = proposal?.items || [];
  const sparePartItems = proposal?.sparePartItems || [];
  const sparePartCodeById = new Map(
    spareParts.map((part) => [String(part.sparePartId), part.partCode])
  );
  const totalInstrumentQty = items.reduce((sum, item) => sum + Number(item.recommendedQuantity || 0), 0);
  const totalSparePartQty = sparePartItems.reduce((sum, item) => sum + Number(item.recommendedQuantity || 0), 0);
  const totalLineCount = items.length + sparePartItems.length;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="sbm-container sbm-detail-page">
          <div className="sbm-detail-page-header">
            <div>
              <button type="button" className="sbm-back-link" onClick={() => navigate("/supplier-batch-management?tab=proposals")}>
                <ArrowLeft size={17} /> Quay lại danh sách đề xuất
              </button>
              <div className="sbm-detail-page-title">
                <ClipboardList size={28} />
                <div>
                  <h1>Chi tiết đơn đề xuất mua hàng</h1>
                  <p>{proposal?.proposalCode || `Mã đề xuất: ${proposalId}`}</p>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              {(proposal?.status === "PendingApproval" || proposal?.status === "Pending") && (
                <>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    style={{ color: "#dc2626", borderColor: "#fca5a5", background: "#fef2f2" }}
                    onClick={() => {
                      setRejectionReason("");
                      setShowRejectModal(true);
                    }}
                  >
                    <XCircle size={17} /> Từ chối đơn
                  </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary"
                    style={{ background: "#16a34a", borderColor: "#16a34a" }}
                    onClick={() => setShowApproveModal(true)}
                  >
                    <CheckCircle2 size={17} /> Duyệt đơn
                  </button>
                </>
              )}
              {proposal?.status === "Approved" && !proposal?.purchaseOrderId && (!proposal?.purchaseOrderCode || proposal?.purchaseOrderCode === "Chưa tạo PO") && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary"
                  style={{ background: "#7c3aed", borderColor: "#7c3aed" }}
                  onClick={() => {
                    setCreatePoForm({
                      supplierId: suppliers[0]?.supplierId ? String(suppliers[0].supplierId) : "",
                      orderDate: new Date().toISOString().slice(0, 10),
                      expectedShipDate: "",
                      paymentMethod: "Chuyển khoản",
                      notes: `Tạo từ đề xuất ${proposal.proposalCode || ""} - ${proposal.title || ""}`,
                    });
                    setShowCreatePoModal(true);
                  }}
                >
                  <PlusCircle size={17} /> Tạo đơn đặt hàng
                </button>
              )}
              {(proposal?.purchaseOrderId || (proposal?.purchaseOrderCode && proposal?.purchaseOrderCode !== "Chưa tạo PO")) && (
                <button type="button" className="sbm-btn sbm-btn-primary" onClick={handleNavigateToPO}>
                  <ExternalLink size={17} /> Xem PO {proposal.purchaseOrderCode || proposal.purchaseOrderId}
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="login-error" style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-start' }}>
              <span>{error}</span>
              <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" onClick={() => navigate("/supplier-batch-management?tab=proposals")}>
                Quay lại danh sách đề xuất mua hàng
              </button>
            </div>
          )}

          {loading ? (
            <div className="sbm-page-loading">Đang tải đơn đề xuất...</div>
          ) : proposal ? (
            <>
              <section className="sbm-detail-section">
                <h2 className="sbm-section-title">Thông tin đề xuất</h2>
                <div className="sbm-detail-grid">
                  <div className="sbm-detail-field"><span>Mã PP</span><strong>{proposal.proposalCode}</strong></div>
                  <div className="sbm-detail-field">
                    <span>Trạng thái</span>
                    <strong>
                      <span className={`sbm-badge ${
                        proposal.status === "PoCreated" || proposal.status === "Ordered" || (proposal.purchaseOrderId || (proposal.purchaseOrderCode && proposal.purchaseOrderCode !== "Chưa tạo PO"))
                          ? "sbm-badge-purple"
                          : proposal.status === "Approved"
                          ? "sbm-badge-green"
                          : proposal.status === "Rejected"
                          ? "sbm-badge-red"
                          : "sbm-badge-yellow"
                      }`}>
                        {(proposal.status === "PoCreated" || proposal.status === "Ordered" || (proposal.purchaseOrderId || (proposal.purchaseOrderCode && proposal.purchaseOrderCode !== "Chưa tạo PO")))
                          ? "Đã tạo đơn nhập hàng"
                          : (statusLabel[proposal.status] || proposal.status)}
                      </span>
                    </strong>
                  </div>
                  <div className="sbm-detail-field"><span>Kho đề xuất</span><strong>PianoBeauty</strong></div>
                  <div className="sbm-detail-field"><span>Người tạo</span><strong>{proposal.createdByUsername || "—"}</strong></div>
                  <div className="sbm-detail-field"><span>Ngày tạo</span><strong>{formatDate(proposal.createdAt)}</strong></div>
                  <div className="sbm-detail-field"><span>Người duyệt</span><strong>{proposal.reviewedByUsername || "Chưa duyệt"}</strong></div>
                  <div className="sbm-detail-field"><span>Ngày duyệt</span><strong>{formatDate(proposal.reviewedAt)}</strong></div>
                  <div className="sbm-detail-field">
                    <span>PO liên kết</span>
                    <strong>
                      {(proposal.purchaseOrderCode && proposal.purchaseOrderCode !== "Chưa tạo PO") || proposal.purchaseOrderId || proposal.batchId ? (
                        <span
                          style={{ color: "#7c3aed", cursor: "pointer", textDecoration: "underline", display: "inline-flex", alignItems: "center", gap: "4px" }}
                          onClick={handleNavigateToPO}
                        >
                          {proposal.purchaseOrderCode || `PO #${proposal.purchaseOrderId || proposal.batchId}`}
                          <ExternalLink size={14} />
                        </span>
                      ) : (
                        "Chưa tạo PO"
                      )}
                    </strong>
                  </div>
                </div>
                <div className="sbm-detail-notes"><span>Tiêu đề</span><p><strong>{proposal.title}</strong></p></div>
                {proposal.description && <div className="sbm-detail-notes"><span>Mô tả</span><p>{proposal.description}</p></div>}
                {proposal.rejectionReason && <div className="sbm-detail-notes sbm-rejection-note"><span>Lý do từ chối</span><p>{proposal.rejectionReason}</p></div>}
              </section>

              <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h2 className="sbm-section-title">Danh sách đàn đề xuất mua</h2>
                  <span className="sbm-badge sbm-badge-purple">{items.length} dòng · {totalInstrumentQty} cây</span>
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Loại đàn</th>
                        <th>Brand</th>
                        <th>Model</th>
                        <th>Tình trạng</th>
                        <th>Số lượng</th>
                        <th>Giá nhập</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.length === 0 ? (
                        <tr><td colSpan="8" className="sbm-empty-cell">Không có dòng đàn nào.</td></tr>
                      ) : (
                        items.map((item, index) => {
                          const brandDisplay =
                            item.brandName ||
                            (item.instrumentName && item.modelName && item.instrumentName.includes(item.modelName)
                              ? item.instrumentName.replace(item.modelName, "").trim()
                              : item.brand || "—");
                          const typeDisplay = item.instrumentTypeName || item.typeName || "—";
                          const modelDisplay = item.modelName || "—";

                          return (
                            <tr key={item.purchaseProposalItemId || index}>
                              <td>{index + 1}</td>
                              <td>{typeDisplay}</td>
                              <td className="sbm-text-bold">{brandDisplay || "—"}</td>
                              <td className="sbm-text-bold">{modelDisplay}</td>
                              <td>{item.condition === "Used" ? "Đàn cũ" : "Đàn mới"}</td>
                              <td className="sbm-text-bold">{item.recommendedQuantity} cây</td>
                              <td>{new Intl.NumberFormat("vi-VN").format(item.purchasePrice || 0)} đ</td>
                              <td>{item.note || "—"}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* F-3: Section Linh kiện — trước đây chỉ hiện đàn, LK bị ẩn */}
              <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h2 className="sbm-section-title" style={{ color: "#0e7c66" }}>
                    <Boxes size={18} style={{ verticalAlign: "middle", marginRight: 6 }} />
                    Danh sách linh kiện đề xuất mua
                  </h2>
                  <span className="sbm-badge" style={{ background: "#dcfce7", color: "#0e7c66", border: "1px solid #bbf7d0" }}>
                    {sparePartItems.length} dòng · {totalSparePartQty} linh kiện
                    {sparePartItems.some((i) => i.packageQuantity)
                      ? ` (${sparePartItems.reduce((s, i) => s + (Number(i.packageQuantity) || 0), 0)} thùng)`
                      : ""}
                  </span>
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Mã linh kiện</th>
                        <th>Tên linh kiện</th>
                        <th>Đơn vị</th>
                        <th>Quy cách đóng gói</th>
                        <th>Tổng số lượng</th>
                        <th>Đơn giá dự kiến</th>
                        <th>Thành tiền dự kiến</th>
                        <th>Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sparePartItems.length === 0 ? (
                        <tr><td colSpan="9" className="sbm-empty-cell">Không có dòng linh kiện nào.</td></tr>
                      ) : (
                        sparePartItems.map((item, index) => {
                          const hasPkg = item.packageQuantity && item.quantityPerPackage;
                          const totalLineCost = (Number(item.recommendedQuantity) || 0) * (Number(item.purchasePrice) || 0);
                          return (
                            <tr key={item.purchaseProposalSparePartItemId || index}>
                              <td>{index + 1}</td>
                              <td><span className="sbm-id-badge">{sparePartCodeById.get(String(item.sparePartId)) || item.partCode || "—"}</span></td>
                              <td className="sbm-text-bold">{item.partName || "—"}</td>
                              <td>{item.unit || "Cái"}</td>
                              <td>
                                {hasPkg ? (
                                  <span style={{ fontWeight: 600, color: "#2563eb" }}>
                                    {item.packageQuantity} thùng × {item.quantityPerPackage} {item.unit || "cái"}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="sbm-text-bold" style={{ color: "#0e7c66" }}>
                                {item.recommendedQuantity} {item.unit || "Cái"}
                              </td>
                              <td>{new Intl.NumberFormat("vi-VN").format(item.purchasePrice || 0)} đ</td>
                              <td style={{ fontWeight: 600, color: "#047857" }}>
                                {new Intl.NumberFormat("vi-VN").format(totalLineCost)} đ
                              </td>
                              <td>{item.note || "—"}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          ) : null}

          {/* Approve Modal */}
          {showApproveModal && (
            <div
              className="sbm-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget && !actionLoading) setShowApproveModal(false);
              }}
              style={{
                position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
                backgroundColor: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(4px)",
                display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
              }}
            >
              <div
                className="sbm-modal-container"
                style={{
                  width: "100%", maxWidth: "480px", background: "#ffffff",
                  borderRadius: "16px", overflow: "hidden", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)"
                }}
              >
                <div
                  style={{
                    padding: "18px 24px",
                    background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
                    color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "space-between"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <CheckCircle2 size={22} style={{ color: "#bbf7d0" }} />
                    <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#ffffff" }}>
                      Xác nhận duyệt đơn đề xuất
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => !actionLoading && setShowApproveModal(false)}
                    style={{ background: "transparent", border: "none", color: "rgba(255, 255, 255, 0.8)", cursor: "pointer" }}
                  >
                    <X size={20} />
                  </button>
                </div>
                <div style={{ padding: "24px" }}>
                  <p style={{ margin: 0, fontSize: "14px", lineHeight: "1.5", color: "#334155" }}>
                    Bạn có chắc chắn muốn duyệt đơn đề xuất <strong>{proposal?.proposalCode || proposal?.title}</strong> không? Đơn sau khi duyệt có thể dùng để tạo Đơn nhập hàng (PO).
                  </p>
                </div>
                <div
                  style={{
                    padding: "16px 24px", background: "#f8fafc",
                    borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "12px"
                  }}
                >
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    disabled={actionLoading}
                    onClick={() => setShowApproveModal(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary"
                    style={{ background: "#16a34a", borderColor: "#16a34a" }}
                    disabled={actionLoading}
                    onClick={handleApprove}
                  >
                    <Check size={16} /> {actionLoading ? "Đang duyệt..." : "Xác nhận duyệt"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Reject Modal */}
          {showRejectModal && (
            <div
              className="sbm-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget && !actionLoading) setShowRejectModal(false);
              }}
              style={{
                position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
                backgroundColor: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(4px)",
                display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
              }}
            >
              <div
                className="sbm-modal-container"
                style={{
                  width: "100%", maxWidth: "480px", background: "#ffffff",
                  borderRadius: "16px", overflow: "hidden", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)"
                }}
              >
                <div
                  style={{
                    padding: "18px 24px",
                    background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)",
                    color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "space-between"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <XCircle size={22} style={{ color: "#fecaca" }} />
                    <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#ffffff" }}>
                      Từ chối đơn đề xuất
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => !actionLoading && setShowRejectModal(false)}
                    style={{ background: "transparent", border: "none", color: "rgba(255, 255, 255, 0.8)", cursor: "pointer" }}
                  >
                    <X size={20} />
                  </button>
                </div>
                <div style={{ padding: "24px" }}>
                  <p style={{ margin: "0 0 14px 0", fontSize: "14px", color: "#334155" }}>
                    Bạn có chắc chắn muốn từ chối đơn đề xuất <strong>{proposal?.proposalCode || proposal?.title}</strong>?
                  </p>
                  <div className="sbm-form-group">
                    <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                      Lý do từ chối (tùy chọn)
                    </label>
                    <textarea
                      className="sbm-input"
                      rows="3"
                      placeholder="Nhập lý do từ chối..."
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      style={{ width: "100%", padding: "10px" }}
                    />
                  </div>
                </div>
                <div
                  style={{
                    padding: "16px 24px", background: "#f8fafc",
                    borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "12px"
                  }}
                >
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    disabled={actionLoading}
                    onClick={() => setShowRejectModal(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-danger"
                    style={{ background: "#dc2626", borderColor: "#dc2626" }}
                    disabled={actionLoading}
                    onClick={handleReject}
                  >
                    <X size={16} /> {actionLoading ? "Đang xử lý..." : "Xác nhận từ chối"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Create PO from Proposal Modal */}
          {showCreatePoModal && (
            <div
              className="sbm-modal-overlay"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget && !createPoLoading) setShowCreatePoModal(false);
              }}
              style={{
                position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
                backgroundColor: "rgba(15, 23, 42, 0.6)", backdropFilter: "blur(4px)",
                display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: "16px"
              }}
            >
              <div
                className="sbm-modal-container"
                style={{
                  width: "100%", maxWidth: "540px", background: "#ffffff",
                  borderRadius: "16px", overflow: "hidden", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)"
                }}
              >
                <div
                  style={{
                    padding: "18px 24px",
                    background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                    color: "#ffffff", display: "flex", alignItems: "center", justifyContent: "space-between"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <PlusCircle size={22} style={{ color: "#fef08a" }} />
                    <h3 style={{ margin: 0, fontSize: "17px", fontWeight: "700", color: "#ffffff" }}>
                      Tạo đơn đặt hàng (PO) từ đề xuất
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => !createPoLoading && setShowCreatePoModal(false)}
                    style={{ background: "transparent", border: "none", color: "rgba(255, 255, 255, 0.8)", cursor: "pointer" }}
                  >
                    <X size={20} />
                  </button>
                </div>

                <form onSubmit={handleCreatePoFromProposal}>
                  <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                    <div
                      style={{
                        background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px",
                        padding: "12px 16px", fontSize: "13px", color: "#334155"
                      }}
                    >
                      <div style={{ marginBottom: "4px" }}>
                        <strong>Đề xuất:</strong> {proposal?.proposalCode} - {proposal?.title}
                      </div>
                      <div>
                        <strong>Sản phẩm:</strong> {totalLineCount} dòng ({totalInstrumentQty} đàn &amp; {totalSparePartQty} linh kiện)
                      </div>
                    </div>

                    <div className="sbm-form-group">
                      <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                        Nhà cung cấp *
                      </label>
                      <select
                        className="sbm-input"
                        required
                        value={createPoForm.supplierId}
                        onChange={(e) => setCreatePoForm((prev) => ({ ...prev, supplierId: e.target.value }))}
                      >
                        <option value="">-- Chọn nhà cung cấp --</option>
                        {suppliers.map((s) => (
                          <option key={s.supplierId} value={s.supplierId}>
                            {s.supplierName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                      <div className="sbm-form-group">
                        <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                          Ngày đặt hàng *
                        </label>
                        <input
                          type="date"
                          className="sbm-input"
                          required
                          value={createPoForm.orderDate}
                          onChange={(e) => setCreatePoForm((prev) => ({ ...prev, orderDate: e.target.value }))}
                        />
                      </div>
                      <div className="sbm-form-group">
                        <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                          Ngày giao dự kiến
                        </label>
                        <input
                          type="date"
                          className="sbm-input"
                          value={createPoForm.expectedShipDate}
                          onChange={(e) => setCreatePoForm((prev) => ({ ...prev, expectedShipDate: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div className="sbm-form-group">
                      <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                        Phương thức thanh toán
                      </label>
                      <select
                        className="sbm-input"
                        value={createPoForm.paymentMethod}
                        onChange={(e) => setCreatePoForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                      >
                        <option value="Chuyển khoản">Chuyển khoản</option>
                        <option value="Tiền mặt">Tiền mặt</option>
                        <option value="Thẻ">Thẻ</option>
                        <option value="Trả chậm">Trả chậm</option>
                      </select>
                    </div>

                    <div className="sbm-form-group">
                      <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                        Ghi chú đơn PO
                      </label>
                      <textarea
                        className="sbm-input"
                        rows="2"
                        value={createPoForm.notes}
                        onChange={(e) => setCreatePoForm((prev) => ({ ...prev, notes: e.target.value }))}
                        placeholder="Ghi chú thêm cho đơn PO..."
                      />
                    </div>
                  </div>

                  <div
                    style={{
                      padding: "16px 24px", background: "#f8fafc",
                      borderTop: "1px solid #e2e8f0", display: "flex", justifyContent: "flex-end", gap: "12px"
                    }}
                  >
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline"
                      disabled={createPoLoading}
                      onClick={() => setShowCreatePoModal(false)}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="sbm-btn sbm-btn-primary"
                      style={{ background: "#7c3aed", borderColor: "#7c3aed" }}
                      disabled={createPoLoading}
                    >
                      <PlusCircle size={16} /> {createPoLoading ? "Đang tạo PO..." : "Xác nhận tạo đơn PO"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
