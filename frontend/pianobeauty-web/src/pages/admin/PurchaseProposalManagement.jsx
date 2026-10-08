import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, FilePlus2, Plus, RefreshCw, Send, Trash2, X } from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import { apiErrorMessage } from "../../api/apiError";
import purchaseProposalService from "../../api/purchaseProposalService";
import { instrumentModelService, instrumentTypeService, warehouseService } from "../../api/masterDataService";
import "./PersonnelManagement.css";
import "./PurchaseProposalManagement.css";

const formatDateTime = (value) => value ? new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
}).format(new Date(value)) : "—";

export default function PurchaseProposalManagement() {
  const [proposals, setProposals] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [items, setItems] = useState([]);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [proposalResult, warehouseResult, typeResult, modelResult] = await Promise.all([
        purchaseProposalService.getAll(), warehouseService.getAll(), instrumentTypeService.getAll(), instrumentModelService.getAll(),
      ]);
      setProposals(proposalResult);
      setWarehouses(warehouseResult);
      setTypes(typeResult);
      setModels(modelResult);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải danh sách Purchase Proposal."));
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const createEmptyItem = () => {
    const firstType = types[0];
    const firstModel = models.find((model) => model.instrumentTypeId === firstType?.instrumentTypeId);
    return { localId: `${Date.now()}-${Math.random()}`, instrumentTypeId: String(firstType?.instrumentTypeId || ""), modelId: String(firstModel?.modelId || ""), recommendedQuantity: "1", note: "" };
  };

  const openModal = () => {
    setError("");
    setSuccessMessage("");
    setTitle(`Đề xuất mua hàng ${new Date().toLocaleDateString("vi-VN")}`);
    setDescription("");
    setItems([createEmptyItem()]);
    setShowModal(true);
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
    if (!warehouses[0]) return setError("Không tìm thấy kho để tạo Purchase Proposal.");
    if (!title.trim()) return setError("Tiêu đề không được để trống.");
    if (items.length === 0) return setError("Phải thêm ít nhất một dòng đàn.");
    if (items.some((item) => !Number(item.instrumentTypeId) || !Number(item.modelId) || !Number.isInteger(Number(item.recommendedQuantity)) || Number(item.recommendedQuantity) <= 0)) {
      return setError("Vui lòng nhập đầy đủ loại đàn, Model và số lượng hợp lệ.");
    }
    const modelIds = items.map((item) => item.modelId);
    if (new Set(modelIds).size !== modelIds.length) return setError("Mỗi Model chỉ được xuất hiện một lần trong Proposal.");

    setSaving(true);
    setError("");
    try {
      const created = await purchaseProposalService.create({
        warehouseId: warehouses[0].warehouseId,
        title: title.trim(),
        description: description.trim() || null,
        items: items.map((item) => ({ instrumentTypeId: Number(item.instrumentTypeId), modelId: Number(item.modelId), recommendedQuantity: Number(item.recommendedQuantity), note: item.note.trim() || null })),
      });
      setShowModal(false);
      setItems([]);
      await loadData();
      setExpandedIds(new Set([created.purchaseProposalId]));
      setSuccessMessage(`Đã tạo ${created.proposalCode} với ${created.items.length} dòng đàn.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tạo Purchase Proposal.")); }
    finally { setSaving(false); }
  };

  const toggleProposal = (id) => setExpandedIds((current) => {
    const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next;
  });

  return (
    <div className="personnel-management-page purchase-proposal-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="personnel-content ppm-content">
          <section className="ppm-page-header">
            <div><div className="ppm-eyebrow"><ClipboardList size={16} /> Purchase Proposal</div><h1>Danh Sách Đề Xuất Mua Hàng</h1><p>Tạo đề xuất trực tiếp theo loại đàn và Model cần mua.</p></div>
            <div className="ppm-header-actions"><button type="button" className="ppm-refresh" onClick={loadData} disabled={loading}><RefreshCw size={17} className={loading ? "ppm-spin" : ""} />Làm mới</button><button type="button" className="ppm-create" onClick={openModal}><FilePlus2 size={17} />Tạo Purchase Proposal</button></div>
          </section>
          {error && <div className="ppm-alert error"><AlertTriangle size={18} />{error}</div>}
          {successMessage && <div className="ppm-alert success"><CheckCircle2 size={18} />{successMessage}</div>}
          <section className="ppm-summary"><span className="ppm-summary-icon"><ClipboardList size={23} /></span><div><small>TỔNG PURCHASE PROPOSAL</small><strong>{proposals.length}</strong><span>Đề xuất mua hàng đã tạo</span></div></section>
          <section className="ppm-list">
            {loading ? <div className="ppm-empty"><RefreshCw size={24} className="ppm-spin" />Đang tải dữ liệu...</div> : proposals.length === 0 ? <div className="ppm-empty"><ClipboardList size={34} />Chưa có Purchase Proposal.</div> : proposals.map((proposal) => {
              const expanded = expandedIds.has(proposal.purchaseProposalId);
              const quantity = proposal.items.reduce((sum, item) => sum + item.recommendedQuantity, 0);
              return <article className="ppm-card" key={proposal.purchaseProposalId}>
                <button type="button" className="ppm-card-summary" onClick={() => toggleProposal(proposal.purchaseProposalId)}>
                  <span className="ppm-card-icon"><ClipboardList size={20} /></span><span className="ppm-card-title"><strong>{proposal.title}</strong><small>{proposal.proposalCode} · {proposal.warehouseName}</small></span><span className="ppm-stat"><b>{proposal.items.length}</b><small>dòng</small></span><span className="ppm-stat"><b>{quantity}</b><small>cây</small></span><span className="ppm-status">{proposal.status}</span><span className="ppm-date">{formatDateTime(proposal.createdAt)}</span>{expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {expanded && <div className="ppm-details">{proposal.description && <p>{proposal.description}</p>}<div className="ppm-detail-grid">{proposal.items.map((item) => <div className="ppm-detail-item" key={item.purchaseProposalItemId}><div><strong>{item.modelName}</strong><small>{item.instrumentTypeName}</small></div><b>{item.recommendedQuantity} cây</b><p>{item.note}</p></div>)}</div></div>}
              </article>;
            })}
          </section>
        </div>
      </main>

      {showModal && <div className="ppm-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setShowModal(false); }}>
        <form className="ppm-modal" onSubmit={createProposal} role="dialog" aria-modal="true">
          <header><div><span>ĐỀ XUẤT MUA HÀNG</span><h2>Tạo Purchase Proposal</h2></div><button type="button" onClick={() => setShowModal(false)} disabled={saving}><X size={20} /></button></header>
          <div className="ppm-modal-body">
            {error && <div className="ppm-modal-error"><AlertTriangle size={16} />{error}</div>}
            <div className="ppm-modal-stats"><div><span>Số dòng</span><strong>{items.length}</strong></div><div><span>Tổng số lượng</span><strong>{totalQuantity} cây</strong></div><div><span>Kho</span><strong>{warehouses[0]?.warehouseName || "—"}</strong></div></div>
            <label className="ppm-field"><span>Tiêu đề *</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength="200" required /></label>
            <label className="ppm-field"><span>Mô tả</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength="2000" rows="3" /></label>
            <div className="ppm-lines">
              <div className="ppm-lines-header"><div><strong>Danh sách đàn đề xuất mua</strong><small>Chọn loại đàn, Model và số lượng.</small></div><button type="button" onClick={() => setItems((current) => [...current, createEmptyItem()])}><Plus size={15} />Thêm dòng</button></div>
              {items.map((item, index) => { const filteredModels = models.filter((model) => String(model.instrumentTypeId) === item.instrumentTypeId); return <div className="ppm-line" key={item.localId}>
                <span className="ppm-number">{index + 1}</span>
                <label><span>Loại đàn</span><select value={item.instrumentTypeId} onChange={(event) => updateItem(item.localId, "instrumentTypeId", event.target.value)} required><option value="">Chọn loại</option>{types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}</select></label>
                <label><span>Model</span><select value={item.modelId} onChange={(event) => updateItem(item.localId, "modelId", event.target.value)} required><option value="">Chọn Model</option>{filteredModels.map((model) => <option key={model.modelId} value={model.modelId}>{model.modelName}</option>)}</select></label>
                <label><span>Số lượng</span><input type="number" min="1" step="1" value={item.recommendedQuantity} onChange={(event) => updateItem(item.localId, "recommendedQuantity", event.target.value)} required /></label>
                <button type="button" className="ppm-delete" onClick={() => setItems((current) => current.filter((line) => line.localId !== item.localId))} title="Xóa dòng"><Trash2 size={16} /></button>
                <label className="ppm-line-note"><span>Ghi chú</span><input value={item.note} onChange={(event) => updateItem(item.localId, "note", event.target.value)} maxLength="2000" placeholder="Yêu cầu hoặc lý do mua..." /></label>
              </div>; })}
              {items.length === 0 && <button type="button" className="ppm-add-empty" onClick={() => setItems([createEmptyItem()])}><Plus size={17} />Thêm dòng đàn</button>}
            </div>
          </div>
          <footer><button type="button" className="ppm-cancel" onClick={() => setShowModal(false)} disabled={saving}>Hủy bỏ</button><button type="submit" className="ppm-submit" disabled={saving}>{saving ? <RefreshCw size={17} className="ppm-spin" /> : <Send size={17} />}{saving ? "Đang tạo..." : "Tạo Proposal Draft"}</button></footer>
        </form>
      </div>}
    </div>
  );
}
