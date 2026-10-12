import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, FilePlus2, Plus, RefreshCw, Send, Trash2, X } from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authService";
import purchaseProposalService from "../../api/purchaseProposalService";
import { supplierService } from "../../api/supplyService";
import { instrumentModelService, instrumentTypeService, warehouseService } from "../../api/masterDataService";
import "./PersonnelManagement.css";
import "./PurchaseProposalManagement.css";

const statusLabel = { PendingApproval: "Chờ duyệt", Approved: "Đã duyệt", Rejected: "Từ chối" };
const formatDateTime = (value) => value ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value)) : "—";

export default function PurchaseProposalWorkflow() {
  const navigate = useNavigate();
  const role = getCurrentUser()?.role?.trim().toUpperCase();
  const canReview = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(role);
  const [proposals, setProposals] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [modal, setModal] = useState(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState([]);
  const [reason, setReason] = useState("");
  const [poForm, setPoForm] = useState({ supplierId: "", expectedShipDate: "", paymentMethod: "", notes: "" });

  const loadData = async () => {
    setLoading(true); setError("");
    try {
      const [proposalResult, warehouseResult, supplierResult, typeResult, modelResult] = await Promise.all([
        purchaseProposalService.getAll(), warehouseService.getAll(), supplierService.getAll(), instrumentTypeService.getAll(), instrumentModelService.getAll(),
      ]);
      setProposals(proposalResult); setWarehouses(warehouseResult); setSuppliers(supplierResult); setTypes(typeResult); setModels(modelResult);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tải dữ liệu đề xuất mua hàng.")); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadData(); }, []);

  const createEmptyItem = () => {
    const firstType = types[0];
    const firstModel = models.find((model) => model.instrumentTypeId === firstType?.instrumentTypeId);
    return { localId: `${Date.now()}-${Math.random()}`, instrumentTypeId: String(firstType?.instrumentTypeId || ""), modelId: String(firstModel?.modelId || ""), recommendedQuantity: "1", note: "" };
  };
  const openCreate = () => {
    setError(""); setSuccessMessage(""); setTitle(`Đề xuất mua hàng ${new Date().toLocaleDateString("vi-VN")}`);
    setDescription(""); setItems([createEmptyItem()]); setModal({ type: "create" });
  };
  const updateItem = (localId, field, value) => setItems((current) => current.map((item) => {
    if (item.localId !== localId) return item;
    if (field === "instrumentTypeId") {
      const firstModel = models.find((model) => String(model.instrumentTypeId) === String(value));
      return { ...item, instrumentTypeId: value, modelId: String(firstModel?.modelId || "") };
    }
    return { ...item, [field]: value };
  }));
  const totalQuantity = useMemo(() => items.reduce((sum, item) => sum + (Number(item.recommendedQuantity) || 0), 0), [items]);

  const createProposal = async (event) => {
    event.preventDefault();
    if (!warehouses[0]) return setError("Không tìm thấy kho để tạo đề xuất.");
    if (!title.trim() || !items.length) return setError("Vui lòng nhập tiêu đề và ít nhất một dòng đàn.");
    if (items.some((item) => !Number(item.instrumentTypeId) || !Number(item.modelId) || Number(item.recommendedQuantity) <= 0)) return setError("Dữ liệu dòng đàn không hợp lệ.");
    if (new Set(items.map((item) => item.modelId)).size !== items.length) return setError("Mỗi Model chỉ được xuất hiện một lần.");
    setSaving(true); setError("");
    try {
      const created = await purchaseProposalService.create({ warehouseId: warehouses[0].warehouseId, title: title.trim(), description: description.trim() || null, items: items.map((item) => ({ instrumentTypeId: Number(item.instrumentTypeId), modelId: Number(item.modelId), recommendedQuantity: Number(item.recommendedQuantity), note: item.note.trim() || null })) });
      setModal(null); await loadData(); setExpandedIds(new Set([created.purchaseProposalId])); setSuccessMessage(`${created.proposalCode} đã được gửi và đang chờ Manager duyệt.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tạo đề xuất mua hàng.")); }
    finally { setSaving(false); }
  };

  const review = async (proposal, approve) => {
    if (!approve && !reason.trim()) return setError("Vui lòng nhập lý do từ chối.");
    setSaving(true); setError("");
    try {
      if (approve) await purchaseProposalService.approve(proposal.purchaseProposalId);
      else await purchaseProposalService.reject(proposal.purchaseProposalId, reason.trim());
      setModal(null); setReason(""); await loadData(); setSuccessMessage(approve ? `Đã duyệt ${proposal.proposalCode}.` : `Đã từ chối ${proposal.proposalCode}.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể xử lý đề xuất.")); }
    finally { setSaving(false); }
  };
  const openPo = (proposal) => {
    setError(""); setPoForm({ supplierId: String(suppliers[0]?.supplierId || ""), expectedShipDate: "", paymentMethod: "", notes: `Tạo từ ${proposal.proposalCode}` }); setModal({ type: "po", proposal });
  };
  const createPo = async (event) => {
    event.preventDefault();
    if (!poForm.supplierId) return setError("Vui lòng chọn nhà cung cấp.");
    setSaving(true); setError("");
    try {
      const created = await purchaseProposalService.createPurchaseOrder(modal.proposal.purchaseProposalId, { supplierId: Number(poForm.supplierId), expectedShipDate: poForm.expectedShipDate || null, paymentMethod: poForm.paymentMethod.trim() || null, notes: poForm.notes.trim() || null });
      setModal(null); await loadData(); setSuccessMessage(`Đã tạo ${created.batchCode} ở trạng thái Chờ giao hàng.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tạo Purchase Order.")); }
    finally { setSaving(false); }
  };
  const toggleProposal = (id) => setExpandedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return <div className="personnel-management-page purchase-proposal-page"><Sidebar /><main className="personnel-main"><Header /><div className="personnel-content ppm-content">
    <section className="ppm-page-header"><div><div className="ppm-eyebrow"><ClipboardList size={16} /> Purchase Proposal</div><h1>Danh Sách Đề Xuất Mua Hàng</h1><p>Luồng duyệt đề xuất trước khi tạo Purchase Order.</p></div><div className="ppm-header-actions"><button type="button" className="ppm-refresh" onClick={loadData} disabled={loading}><RefreshCw size={17} />Làm mới</button><button type="button" className="ppm-create" onClick={openCreate}><FilePlus2 size={17} />Tạo đề xuất</button></div></section>
    {error && <div className="ppm-alert error"><AlertTriangle size={18} />{error}</div>}{successMessage && <div className="ppm-alert success"><CheckCircle2 size={18} />{successMessage}</div>}
    <section className="ppm-summary"><span className="ppm-summary-icon"><ClipboardList size={23} /></span><div><small>TỔNG PURCHASE PROPOSAL</small><strong>{proposals.length}</strong><span>{proposals.filter((item) => item.status === "PendingApproval").length} đơn chờ duyệt</span></div></section>
    <section className="ppm-list">{loading ? <div className="ppm-empty"><RefreshCw size={24} className="ppm-spin" />Đang tải dữ liệu...</div> : proposals.length === 0 ? <div className="ppm-empty"><ClipboardList size={34} />Chưa có đề xuất mua hàng.</div> : proposals.map((proposal) => {
      const expanded = expandedIds.has(proposal.purchaseProposalId); const quantity = proposal.items.reduce((sum, item) => sum + item.recommendedQuantity, 0);
      return <article className={`ppm-card ppm-card-${proposal.status}`} key={proposal.purchaseProposalId}><button type="button" className="ppm-card-summary" onClick={() => toggleProposal(proposal.purchaseProposalId)}><span className="ppm-card-icon"><ClipboardList size={20} /></span><span className="ppm-card-title"><strong>{proposal.title}</strong><small>{proposal.proposalCode} · {proposal.warehouseName === "Main Piano Warehouse" || !proposal.warehouseName ? "PianoBeauty" : proposal.warehouseName}</small></span><span className="ppm-stat"><b>{proposal.items.length}</b><small>dòng</small></span><span className="ppm-stat"><b>{quantity}</b><small>cây</small></span><span className={`ppm-status status-${proposal.status}`}>{statusLabel[proposal.status] || proposal.status}</span><span className="ppm-date">{formatDateTime(proposal.createdAt)}</span>{expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>{expanded && <div className="ppm-details">{proposal.description && <p>{proposal.description}</p>}{proposal.rejectionReason && <div className="ppm-rejection"><b>Lý do từ chối:</b> {proposal.rejectionReason}</div>}{proposal.reviewedAt && <p>Duyệt bởi {proposal.reviewedByUsername || "Manager"} lúc {formatDateTime(proposal.reviewedAt)}</p>}<div className="ppm-detail-grid">{proposal.items.map((item) => <div className="ppm-detail-item" key={item.purchaseProposalItemId}><div><strong>{item.modelName}</strong><small>{item.instrumentTypeName}</small></div><b>{item.recommendedQuantity} cây</b><p>{item.note}</p></div>)}</div><div className="ppm-workflow-actions">{canReview && proposal.status === "PendingApproval" && <><button className="ppm-approve" onClick={() => review(proposal, true)}>Duyệt đề xuất</button><button className="ppm-reject" onClick={() => { setReason(""); setModal({ type: "reject", proposal }); }}>Từ chối</button></>}{proposal.status === "Approved" && !proposal.purchaseOrderId && <button className="ppm-create" onClick={() => openPo(proposal)}>Tạo Purchase Order</button>}{proposal.purchaseOrderId && <button className="ppm-refresh" onClick={() => navigate("/supplier-batch-management")}>Xem PO {proposal.purchaseOrderCode}</button>}</div></div>}</article>;
    })}</section>
  </div></main>

  {modal?.type === "create" && <div className="ppm-overlay"><form className="ppm-modal" onSubmit={createProposal}><header><div><span>ĐỀ XUẤT MUA HÀNG</span><h2>Tạo Purchase Proposal</h2></div><button type="button" onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body">{error && <div className="ppm-modal-error"><AlertTriangle size={16} />{error}</div>}<div className="ppm-modal-stats"><div><span>Số dòng</span><strong>{items.length}</strong></div><div><span>Tổng số lượng</span><strong>{totalQuantity} cây</strong></div><div><span>Trạng thái</span><strong>Chờ duyệt</strong></div></div><label className="ppm-field"><span>Tiêu đề *</span><input value={title} onChange={(event) => setTitle(event.target.value)} required /></label><label className="ppm-field"><span>Mô tả</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows="3" /></label><div className="ppm-lines"><div className="ppm-lines-header"><strong>Danh sách đàn đề xuất mua</strong><button type="button" onClick={() => setItems((current) => [...current, createEmptyItem()])}><Plus size={15} />Thêm dòng</button></div>{items.map((item, index) => <div className="ppm-line" key={item.localId}><span className="ppm-number">{index + 1}</span><label><span>Loại đàn</span><select value={item.instrumentTypeId} onChange={(event) => updateItem(item.localId, "instrumentTypeId", event.target.value)}>{types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}</select></label><label><span>Model</span><select value={item.modelId} onChange={(event) => updateItem(item.localId, "modelId", event.target.value)}>{models.filter((model) => String(model.instrumentTypeId) === item.instrumentTypeId).map((model) => <option key={model.modelId} value={model.modelId}>{model.modelName}</option>)}</select></label><label><span>Số lượng</span><input type="number" min="1" value={item.recommendedQuantity} onChange={(event) => updateItem(item.localId, "recommendedQuantity", event.target.value)} /></label><button type="button" className="ppm-delete" onClick={() => setItems((current) => current.filter((line) => line.localId !== item.localId))}><Trash2 size={16} /></button><label className="ppm-line-note"><span>Ghi chú</span><input value={item.note} onChange={(event) => updateItem(item.localId, "note", event.target.value)} /></label></div>)}</div></div><footer><button type="button" className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-submit" disabled={saving}><Send size={17} />Gửi chờ duyệt</button></footer></form></div>}
  {modal?.type === "reject" && <div className="ppm-overlay"><div className="ppm-modal ppm-small-modal"><header><div><span>MANAGER REVIEW</span><h2>Từ chối {modal.proposal.proposalCode}</h2></div><button onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body"><label className="ppm-field"><span>Lý do từ chối *</span><textarea rows="5" value={reason} onChange={(event) => setReason(event.target.value)} autoFocus /></label></div><footer><button className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-reject" disabled={saving} onClick={() => review(modal.proposal, false)}>Xác nhận từ chối</button></footer></div></div>}
  {modal?.type === "po" && <div className="ppm-overlay"><form className="ppm-modal ppm-small-modal" onSubmit={createPo}><header><div><span>PP ĐÃ DUYỆT</span><h2>Tạo Purchase Order</h2></div><button type="button" onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body">{error && <div className="ppm-modal-error">{error}</div>}<div className="ppm-modal-stats"><div><span>Proposal</span><strong>{modal.proposal.proposalCode}</strong></div><div><span>Số dòng</span><strong>{modal.proposal.items.length}</strong></div><div><span>Tổng số lượng</span><strong>{modal.proposal.items.reduce((sum, item) => sum + item.recommendedQuantity, 0)} cây</strong></div></div><label className="ppm-field"><span>Nhà cung cấp *</span><select value={poForm.supplierId} onChange={(event) => setPoForm({ ...poForm, supplierId: event.target.value })}>{suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}</select></label><label className="ppm-field"><span>Dự kiến giao hàng</span><input type="date" value={poForm.expectedShipDate} onChange={(event) => setPoForm({ ...poForm, expectedShipDate: event.target.value })} /></label><label className="ppm-field"><span>Phương thức thanh toán</span><input value={poForm.paymentMethod} onChange={(event) => setPoForm({ ...poForm, paymentMethod: event.target.value })} /></label><label className="ppm-field"><span>Ghi chú</span><textarea rows="3" value={poForm.notes} onChange={(event) => setPoForm({ ...poForm, notes: event.target.value })} /></label></div><footer><button type="button" className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-submit" disabled={saving}>Tạo PO</button></footer></form></div>}
  </div>;
}
