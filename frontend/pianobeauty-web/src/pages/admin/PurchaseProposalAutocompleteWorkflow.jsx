import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ClipboardList,
  FilePlus2, Plus, RefreshCw, Send, Trash2, X,
} from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authService";
import purchaseProposalService from "../../api/purchaseProposalService";
import { supplierService } from "../../api/supplyService";
import {
  brandService, instrumentModelService, instrumentTypeService, warehouseService,
} from "../../api/masterDataService";
import "./PersonnelManagement.css";
import "./PurchaseProposalManagement.css";

const statusLabel = { PendingApproval: "Chờ duyệt", Approved: "Đã duyệt", Rejected: "Từ chối" };
const normalize = (value) => String(value || "").trim().toLocaleLowerCase("vi");
const formatDateTime = (value) => value
  ? new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(value))
  : "—";

export function AutocompleteField({ label, value, options, placeholder, onInput, onSelect, required = false, disabled = false }) {
  const [open, setOpen] = useState(false);
  const query = normalize(value);
  const exact = options.some((option) => normalize(option.label) === query);
  const matches = [...options]
    .filter((option) => !query || normalize(option.label).includes(query))
    .sort((a, b) => {
      const aStarts = normalize(a.label).startsWith(query) ? 0 : 1;
      const bStarts = normalize(b.label).startsWith(query) ? 0 : 1;
      return aStarts - bStarts || a.label.localeCompare(b.label, "vi");
    })
    .slice(0, 8);

  return <label className="ppm-autocomplete-field">
    <span>{label}</span>
    <input
      value={value}
      placeholder={placeholder}
      required={required}
      disabled={disabled}
      autoComplete="off"
      onFocus={() => !disabled && setOpen(true)}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
      onChange={(event) => { onInput(event.target.value); setOpen(true); }}
    />
    {open && !disabled && <div className="ppm-suggestions">
      {matches.map((option) => <button
        type="button"
        key={option.id}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => { onSelect(option); setOpen(false); }}
      >
        <span>{option.label}</span>{option.meta && <small>{option.meta}</small>}
      </button>)}
      {query && !exact && <div className="ppm-new-value"><Plus size={14} /> Sẽ thêm mới: <b>{value.trim()}</b></div>}
      {!matches.length && !query && <div className="ppm-no-suggestion">Bắt đầu nhập để tìm kiếm</div>}
    </div>}
  </label>;
}

export default function PurchaseProposalAutocompleteWorkflow() {
  const navigate = useNavigate();
  const role = getCurrentUser()?.role?.trim().toUpperCase();
  const canReview = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(role);
  const [proposals, setProposals] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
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
      const [proposalData, warehouseData, supplierData, typeData, modelData, brandData] = await Promise.all([
        purchaseProposalService.getAll(), warehouseService.getAll(), supplierService.getAll(),
        instrumentTypeService.getAll(), instrumentModelService.getAll(), brandService.getAll(),
      ]);
      setProposals(proposalData); setWarehouses(warehouseData); setSuppliers(supplierData);
      setTypes(typeData); setModels(modelData); setBrands(brandData);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tải dữ liệu đề xuất mua hàng.")); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadData(); }, []);

  const knownInstrumentNames = useMemo(() => [...new Set(proposals.flatMap((proposal) => proposal.items || []).map((item) => item.instrumentName).filter(Boolean))], [proposals]);
  const createEmptyItem = () => ({
    localId: `${Date.now()}-${Math.random()}`, instrumentTypeId: null, instrumentTypeName: "",
    modelId: null, modelName: "", brandId: "", brandName: "", instrumentName: "", recommendedQuantity: "1", note: "",
  });
  const patchItem = (localId, patch) => setItems((current) => current.map((item) => item.localId === localId ? { ...item, ...patch } : item));
  const typeOptions = types.map((type) => ({ id: type.instrumentTypeId, label: type.typeName, value: type }));
  const brandOptions = brands.map((brand) => ({ id: brand.brandId, label: brand.brandName, value: brand }));
  const modelOptionsFor = (item) => models
    .filter((model) => item.instrumentTypeId && Number(model.instrumentTypeId) === Number(item.instrumentTypeId))
    .map((model) => ({ id: model.modelId, label: model.modelName, meta: model.brand?.brandName || brands.find((brand) => brand.brandId === model.brandId)?.brandName, value: model }));

  const openCreate = () => {
    setError(""); setSuccessMessage(""); setTitle(`Đề xuất mua hàng ${new Date().toLocaleDateString("vi-VN")}`);
    setDescription(""); setItems([createEmptyItem()]); setModal({ type: "create" });
  };
  const totalQuantity = useMemo(() => items.reduce((sum, item) => sum + (Number(item.recommendedQuantity) || 0), 0), [items]);

  const createProposal = async (event) => {
    event.preventDefault();
    if (!warehouses[0]) return setError("Không tìm thấy kho để tạo đề xuất.");
    if (!title.trim() || !items.length) return setError("Vui lòng nhập tiêu đề và ít nhất một dòng đàn.");
    if (items.some((item) => !item.instrumentTypeName.trim() || !item.modelName.trim() || !item.instrumentName.trim() || Number(item.recommendedQuantity) <= 0)) return setError("Vui lòng nhập đủ Loại đàn, Model, Tên đàn và số lượng.");
    if (items.some((item) => !item.modelId && !item.brandName.trim())) return setError("Model mới cần nhập Hãng sản xuất.");
    const uniqueKeys = items.map((item) => `${normalize(item.modelName)}:${normalize(item.instrumentName)}`);
    if (new Set(uniqueKeys).size !== uniqueKeys.length) return setError("Tên đàn trong cùng Model không được nhập trùng.");

    setSaving(true); setError("");
    try {
      const created = await purchaseProposalService.create({
        warehouseId: warehouses[0].warehouseId,
        title: title.trim(), description: description.trim() || null,
        items: items.map((item) => ({
          instrumentTypeId: item.instrumentTypeId || null, instrumentTypeName: item.instrumentTypeName.trim(),
          modelId: item.modelId || null, modelName: item.modelName.trim(), brandId: item.modelId ? item.brandId || null : item.brandId ? Number(item.brandId) : null, brandName: item.brandName.trim(),
          instrumentName: item.instrumentName.trim(), recommendedQuantity: Number(item.recommendedQuantity), note: item.note.trim() || null,
        })),
      });
      setModal(null); await loadData(); setExpandedIds(new Set([created.purchaseProposalId]));
      setSuccessMessage(`${created.proposalCode} đã được gửi và đang chờ Manager duyệt.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tạo đề xuất mua hàng.")); }
    finally { setSaving(false); }
  };

  const review = async (proposal, approve) => {
    if (!approve && !reason.trim()) return setError("Vui lòng nhập lý do từ chối.");
    setSaving(true); setError("");
    try {
      if (approve) await purchaseProposalService.approve(proposal.purchaseProposalId);
      else await purchaseProposalService.reject(proposal.purchaseProposalId, reason.trim());
      setModal(null); setReason(""); await loadData();
      setSuccessMessage(approve ? `Đã duyệt ${proposal.proposalCode}.` : `Đã từ chối ${proposal.proposalCode}.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể xử lý đề xuất.")); }
    finally { setSaving(false); }
  };
  const openPo = (proposal) => {
    setError(""); setPoForm({ supplierId: String(suppliers[0]?.supplierId || ""), expectedShipDate: "", paymentMethod: "", notes: `Tạo từ ${proposal.proposalCode}` });
    setModal({ type: "po", proposal });
  };
  const createPo = async (event) => {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const created = await purchaseProposalService.createPurchaseOrder(modal.proposal.purchaseProposalId, {
        supplierId: Number(poForm.supplierId), expectedShipDate: poForm.expectedShipDate || null,
        paymentMethod: poForm.paymentMethod.trim() || null, notes: poForm.notes.trim() || null,
      });
      setModal(null); await loadData(); setSuccessMessage(`Đã tạo ${created.batchCode} ở trạng thái Chờ giao hàng.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tạo Purchase Order.")); }
    finally { setSaving(false); }
  };
  const toggleProposal = (id) => setExpandedIds((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  return <div className="personnel-management-page purchase-proposal-page"><Sidebar /><main className="personnel-main"><Header /><div className="personnel-content ppm-content">
    <section className="ppm-page-header"><div><div className="ppm-eyebrow"><ClipboardList size={16} /> Purchase Proposal</div><h1>Danh Sách Đề Xuất Mua Hàng</h1><p>Nhập nhanh theo dữ liệu gợi ý hoặc bổ sung danh mục mới ngay trong đề xuất.</p></div><div className="ppm-header-actions"><button className="ppm-refresh" onClick={loadData}><RefreshCw size={17} />Làm mới</button><button className="ppm-create" onClick={openCreate}><FilePlus2 size={17} />Tạo đề xuất</button></div></section>
    {error && <div className="ppm-alert error"><AlertTriangle size={18} />{error}</div>}{successMessage && <div className="ppm-alert success"><CheckCircle2 size={18} />{successMessage}</div>}
    <section className="ppm-summary"><span className="ppm-summary-icon"><ClipboardList size={23} /></span><div><small>TỔNG PURCHASE PROPOSAL</small><strong>{proposals.length}</strong><span>{proposals.filter((item) => item.status === "PendingApproval").length} đơn chờ duyệt</span></div></section>
    <section className="ppm-list">{loading ? <div className="ppm-empty"><RefreshCw className="ppm-spin" />Đang tải...</div> : proposals.map((proposal) => {
      const expanded = expandedIds.has(proposal.purchaseProposalId);
      return <article className="ppm-card" key={proposal.purchaseProposalId}><button className="ppm-card-summary" onClick={() => toggleProposal(proposal.purchaseProposalId)}><span className="ppm-card-icon"><ClipboardList size={20} /></span><span className="ppm-card-title"><strong>{proposal.title}</strong><small>{proposal.proposalCode} · {proposal.warehouseName}</small></span><span className="ppm-stat"><b>{proposal.items.length}</b><small>dòng</small></span><span className="ppm-stat"><b>{proposal.items.reduce((sum, item) => sum + item.recommendedQuantity, 0)}</b><small>cây</small></span><span className={`ppm-status status-${proposal.status}`}>{statusLabel[proposal.status] || proposal.status}</span><span className="ppm-date">{formatDateTime(proposal.createdAt)}</span>{expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}</button>{expanded && <div className="ppm-details">{proposal.rejectionReason && <div className="ppm-rejection"><b>Lý do từ chối:</b> {proposal.rejectionReason}</div>}<div className="ppm-detail-grid">{proposal.items.map((item) => <div className="ppm-detail-item" key={item.purchaseProposalItemId}><div><strong>{item.instrumentName}</strong><small>{item.instrumentTypeName} · {item.modelName}</small></div><b>{item.recommendedQuantity} cây</b><p>{item.note}</p></div>)}</div><div className="ppm-workflow-actions">{canReview && proposal.status === "PendingApproval" && <><button className="ppm-approve" onClick={() => review(proposal, true)}>Duyệt đề xuất</button><button className="ppm-reject" onClick={() => setModal({ type: "reject", proposal })}>Từ chối</button></>}{proposal.status === "Approved" && !proposal.purchaseOrderId && <button className="ppm-create" onClick={() => openPo(proposal)}>Tạo Purchase Order</button>}{proposal.purchaseOrderId && <button className="ppm-refresh" onClick={() => navigate("/supplier-batch-management")}>Xem PO {proposal.purchaseOrderCode}</button>}</div></div>}</article>;
    })}</section>
  </div></main>

  {modal?.type === "create" && <div className="ppm-overlay"><form className="ppm-modal ppm-catalog-modal" onSubmit={createProposal}><header><div><span>ĐỀ XUẤT MUA HÀNG</span><h2>Tạo Purchase Proposal</h2></div><button type="button" onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body">{error && <div className="ppm-modal-error"><AlertTriangle size={16} />{error}</div>}<div className="ppm-modal-stats"><div><span>Số dòng</span><strong>{items.length}</strong></div><div><span>Tổng số lượng</span><strong>{totalQuantity} cây</strong></div><div><span>Trạng thái</span><strong>Chờ duyệt</strong></div></div><label className="ppm-field"><span>Tiêu đề *</span><input value={title} onChange={(event) => setTitle(event.target.value)} required /></label><label className="ppm-field"><span>Mô tả</span><textarea rows="3" value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="ppm-lines"><div className="ppm-lines-header"><div><strong>Danh sách đàn đề xuất mua</strong><small>Gõ để tìm; giá trị chưa tồn tại sẽ được thêm mới.</small></div><button type="button" onClick={() => setItems((current) => [...current, createEmptyItem()])}><Plus size={15} />Thêm dòng</button></div>{items.map((item, index) => {
      const modelOptions = modelOptionsFor(item);
      const nameOptions = knownInstrumentNames.map((name) => ({ id: name, label: name }));
      return <div className="ppm-line ppm-catalog-line" key={item.localId}><span className="ppm-number">{index + 1}</span><AutocompleteField label="Loại đàn *" value={item.instrumentTypeName} options={typeOptions} placeholder="VD: Digital Piano" required onInput={(value) => { const exact = types.find((type) => normalize(type.typeName) === normalize(value)); patchItem(item.localId, { instrumentTypeName: value, instrumentTypeId: exact?.instrumentTypeId || null, modelName: "", modelId: null, brandId: "", brandName: "" }); }} onSelect={(option) => patchItem(item.localId, { instrumentTypeName: option.label, instrumentTypeId: option.id, modelName: "", modelId: null, brandId: "", brandName: "" })} /><AutocompleteField label="Model *" value={item.modelName} options={modelOptions} placeholder="VD: ES120" required onInput={(value) => { const exact = modelOptions.find((option) => normalize(option.label) === normalize(value)); const exactBrand = brands.find((brand) => Number(brand.brandId) === Number(exact?.value.brandId)); patchItem(item.localId, { modelName: value, modelId: exact?.id || null, brandId: exact?.value.brandId || "", brandName: exactBrand?.brandName || "" }); }} onSelect={(option) => { const modelBrand = brands.find((brand) => Number(brand.brandId) === Number(option.value.brandId)); patchItem(item.localId, { modelName: option.label, modelId: option.id, brandId: option.value.brandId, brandName: modelBrand?.brandName || option.meta || "" }); }} /><AutocompleteField label="Tên đàn *" value={item.instrumentName} options={nameOptions} placeholder="Nhập tên đàn" required onInput={(value) => patchItem(item.localId, { instrumentName: value })} onSelect={(option) => patchItem(item.localId, { instrumentName: option.label })} /><label><span>Số lượng *</span><input type="number" min="1" value={item.recommendedQuantity} onChange={(event) => patchItem(item.localId, { recommendedQuantity: event.target.value })} /></label><button type="button" className="ppm-delete" onClick={() => setItems((current) => current.filter((line) => line.localId !== item.localId))}><Trash2 size={16} /></button><AutocompleteField label="Hãng sản xuất *" value={item.brandName} options={brandOptions} placeholder="Nhập hoặc chọn Hãng" required disabled={Boolean(item.modelId)} onInput={(value) => { const exact = brands.find((brand) => normalize(brand.brandName) === normalize(value)); patchItem(item.localId, { brandName: value, brandId: exact?.brandId || "" }); }} onSelect={(option) => patchItem(item.localId, { brandName: option.label, brandId: option.id })} /><label className="ppm-line-note"><span>Ghi chú</span><input value={item.note} onChange={(event) => patchItem(item.localId, { note: event.target.value })} placeholder="Yêu cầu thêm..." /></label></div>;
    })}</div></div><footer><button type="button" className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-submit" disabled={saving}><Send size={17} />{saving ? "Đang lưu..." : "Gửi chờ duyệt"}</button></footer></form></div>}

  {modal?.type === "reject" && <div className="ppm-overlay"><div className="ppm-modal ppm-small-modal"><header><div><span>MANAGER REVIEW</span><h2>Từ chối {modal.proposal.proposalCode}</h2></div><button onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body"><label className="ppm-field"><span>Lý do *</span><textarea rows="5" value={reason} onChange={(event) => setReason(event.target.value)} /></label></div><footer><button className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-reject" onClick={() => review(modal.proposal, false)}>Xác nhận từ chối</button></footer></div></div>}
  {modal?.type === "po" && <div className="ppm-overlay"><form className="ppm-modal ppm-small-modal" onSubmit={createPo}><header><div><span>PP ĐÃ DUYỆT</span><h2>Tạo Purchase Order</h2></div><button type="button" onClick={() => setModal(null)}><X size={20} /></button></header><div className="ppm-modal-body"><label className="ppm-field"><span>Nhà cung cấp *</span><select required value={poForm.supplierId} onChange={(event) => setPoForm({ ...poForm, supplierId: event.target.value })}><option value="">Chọn nhà cung cấp</option>{suppliers.map((supplier) => <option key={supplier.supplierId} value={supplier.supplierId}>{supplier.supplierName}</option>)}</select></label><label className="ppm-field"><span>Dự kiến giao</span><input type="date" value={poForm.expectedShipDate} onChange={(event) => setPoForm({ ...poForm, expectedShipDate: event.target.value })} /></label><label className="ppm-field"><span>Thanh toán</span><input value={poForm.paymentMethod} onChange={(event) => setPoForm({ ...poForm, paymentMethod: event.target.value })} /></label><label className="ppm-field"><span>Ghi chú</span><textarea rows="3" value={poForm.notes} onChange={(event) => setPoForm({ ...poForm, notes: event.target.value })} /></label></div><footer><button type="button" className="ppm-cancel" onClick={() => setModal(null)}>Hủy</button><button className="ppm-submit" disabled={saving}>Tạo PO</button></footer></form></div>}
  </div>;
}
