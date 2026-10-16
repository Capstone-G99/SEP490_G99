import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, CheckCircle2, ChevronDown, ChevronUp, ClipboardList, FilePlus2, Plus, RefreshCw, Send, Trash2, X } from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import { apiErrorMessage } from "../../api/apiError";
import purchaseProposalService from "../../api/purchaseProposalService";
import { instrumentModelService, instrumentTypeService, warehouseService } from "../../api/masterDataService";
import sparePartService from "../../api/sparePartService";
import "./PersonnelManagement.css";
import "./PurchaseProposalManagement.css";

const formatDateTime = (value) => value ? new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
}).format(new Date(value)) : "—";

// Loại dòng trong Proposal: "instrument" (đàn) hoặc "sparePart" (linh kiện)
const LINE_KIND = { INSTRUMENT: "instrument", SPARE_PART: "sparePart" };

export default function PurchaseProposalManagement() {
  const [proposals, setProposals] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [expandedIds, setExpandedIds] = useState(() => new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  // items bây giờ là mảng hỗn hợp: mỗi phần tử có kind=INSTRUMENT|SPARE_PART
  const [items, setItems] = useState([]);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [proposalResult, warehouseResult, typeResult, modelResult, sparePartResult] = await Promise.all([
        purchaseProposalService.getAll(),
        warehouseService.getAll(),
        instrumentTypeService.getAll(),
        instrumentModelService.getAll(),
        sparePartService.getAll(),
      ]);
      setProposals(proposalResult);
      setWarehouses(warehouseResult);
      setTypes(typeResult);
      setModels(modelResult);
      setSpareParts(sparePartResult);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải danh sách Purchase Proposal."));
    } finally { setLoading(false); }
  };

  useEffect(() => { loadData(); }, []);

  const createEmptyItem = (kind = LINE_KIND.INSTRUMENT) => {
    if (kind === LINE_KIND.SPARE_PART) {
      const firstPart = spareParts[0];
      return {
        kind: LINE_KIND.SPARE_PART,
        localId: `${Date.now()}-${Math.random()}`,
        sparePartId: String(firstPart?.sparePartId || ""),
        recommendedQuantity: "1",
        note: "",
      };
    }
    const firstType = types[0];
    const firstModel = models.find((model) => model.instrumentTypeId === firstType?.instrumentTypeId);
    return {
      kind: LINE_KIND.INSTRUMENT,
      localId: `${Date.now()}-${Math.random()}`,
      instrumentTypeId: String(firstType?.instrumentTypeId || ""),
      modelId: String(firstModel?.modelId || ""),
      recommendedQuantity: "1",
      note: "",
    };
  };

  const openModal = () => {
    setError("");
    setSuccessMessage("");
    setTitle(`Đề xuất mua hàng ${new Date().toLocaleDateString("vi-VN")}`);
    setDescription("");
    setItems([createEmptyItem(LINE_KIND.INSTRUMENT)]);
    setShowModal(true);
  };

  const updateItem = (localId, field, value) => setItems((current) => current.map((item) => {
    if (item.localId !== localId) return item;
    if (item.kind === LINE_KIND.INSTRUMENT && field === "instrumentTypeId") {
      const firstModel = models.find((model) => String(model.instrumentTypeId) === String(value));
      return { ...item, instrumentTypeId: value, modelId: String(firstModel?.modelId || "") };
    }
    return { ...item, [field]: value };
  }));

  const totalInstrumentQuantity = useMemo(
    () => items.filter((it) => it.kind === LINE_KIND.INSTRUMENT)
      .reduce((sum, item) => sum + (Number(item.recommendedQuantity) || 0), 0),
    [items]
  );
  const totalSparePartQuantity = useMemo(
    () => items.filter((it) => it.kind === LINE_KIND.SPARE_PART)
      .reduce((sum, item) => sum + (Number(item.recommendedQuantity) || 0), 0),
    [items]
  );

  const createProposal = async (event) => {
    event.preventDefault();
    if (!warehouses[0]) return setError("Không tìm thấy kho để tạo Purchase Proposal.");
    if (!title.trim()) return setError("Tiêu đề không được để trống.");
    if (items.length === 0) return setError("Phải thêm ít nhất một dòng.");

    const instrumentItems = items.filter((it) => it.kind === LINE_KIND.INSTRUMENT);
    const sparePartItems = items.filter((it) => it.kind === LINE_KIND.SPARE_PART);

    if (instrumentItems.length === 0 && sparePartItems.length === 0) {
      return setError("Phải có ít nhất một dòng đàn hoặc linh kiện.");
    }

    if (instrumentItems.some((item) => !Number(item.instrumentTypeId) || !Number(item.modelId) || !Number.isInteger(Number(item.recommendedQuantity)) || Number(item.recommendedQuantity) <= 0)) {
      return setError("Vui lòng nhập đầy đủ loại đàn, Model và số lượng hợp lệ.");
    }
    if (sparePartItems.some((item) => !Number(item.sparePartId) || !Number.isInteger(Number(item.recommendedQuantity)) || Number(item.recommendedQuantity) <= 0)) {
      return setError("Vui lòng chọn linh kiện và số lượng hợp lệ (> 0).");
    }
    const modelIds = instrumentItems.map((item) => item.modelId);
    if (new Set(modelIds).size !== modelIds.length) return setError("Mỗi Model đàn chỉ được xuất hiện một lần trong Proposal.");
    const partIds = sparePartItems.map((item) => item.sparePartId);
    if (new Set(partIds).size !== partIds.length) return setError("Mỗi linh kiện chỉ được xuất hiện một lần trong Proposal.");

    setSaving(true);
    setError("");
    try {
      const created = await purchaseProposalService.create({
        warehouseId: warehouses[0].warehouseId,
        title: title.trim(),
        description: description.trim() || null,
        items: instrumentItems.map((item) => ({
          instrumentTypeId: Number(item.instrumentTypeId),
          modelId: Number(item.modelId),
          // F-3 fix: các field dưới đây backend yêu cầu, đặt default an toàn
          instrumentName: `Model #${item.modelId}`,
          condition: "New",
          recommendedQuantity: Number(item.recommendedQuantity),
          note: item.note?.trim() || null,
        })),
        sparePartItems: sparePartItems.map((item) => ({
          sparePartId: Number(item.sparePartId),
          recommendedQuantity: Number(item.recommendedQuantity),
          note: item.note?.trim() || null,
        })),
      });
      setShowModal(false);
      setItems([]);
      await loadData();
      setExpandedIds(new Set([created.purchaseProposalId]));
      const total = (created.items?.length || 0) + (created.sparePartItems?.length || 0);
      setSuccessMessage(`Đã tạo ${created.proposalCode} với ${total} dòng.`);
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
            <div><div className="ppm-eyebrow"><ClipboardList size={16} /> Purchase Proposal</div><h1>Danh Sách Đề Xuất Mua Hàng</h1><p>Tạo đề xuất trực tiếp theo loại đàn, Model hoặc linh kiện cần mua.</p></div>
            <div className="ppm-header-actions"><button type="button" className="ppm-refresh" onClick={loadData} disabled={loading}><RefreshCw size={17} className={loading ? "ppm-spin" : ""} />Làm mới</button><button type="button" className="ppm-create" onClick={openModal}><FilePlus2 size={17} />Tạo Purchase Proposal</button></div>
          </section>
          {error && <div className="ppm-alert error"><AlertTriangle size={18} />{error}</div>}
          {successMessage && <div className="ppm-alert success"><CheckCircle2 size={18} />{successMessage}</div>}
          <section className="ppm-summary"><span className="ppm-summary-icon"><ClipboardList size={23} /></span><div><small>TỔNG PURCHASE PROPOSAL</small><strong>{proposals.length}</strong><span>Đề xuất mua hàng đã tạo</span></div></section>
          <section className="ppm-list">
            {loading ? <div className="ppm-empty"><RefreshCw size={24} className="ppm-spin" />Đang tải dữ liệu...</div> : proposals.length === 0 ? <div className="ppm-empty"><ClipboardList size={34} />Chưa có Purchase Proposal.</div> : proposals.map((proposal) => {
              const expanded = expandedIds.has(proposal.purchaseProposalId);
              const instrumentCount = (proposal.items || []).length;
              const sparePartCount = (proposal.sparePartItems || []).length;
              const instrumentQuantity = (proposal.items || []).reduce((sum, item) => sum + item.recommendedQuantity, 0);
              const sparePartQuantity = (proposal.sparePartItems || []).reduce((sum, item) => sum + item.recommendedQuantity, 0);
              return <article className="ppm-card" key={proposal.purchaseProposalId}>
                <button type="button" className="ppm-card-summary" onClick={() => toggleProposal(proposal.purchaseProposalId)}>
                  <span className="ppm-card-icon"><ClipboardList size={20} /></span>
                  <span className="ppm-card-title">
                    <strong>{proposal.title}</strong>
                    <small>{proposal.proposalCode} · {proposal.warehouseName === "Main Piano Warehouse" || !proposal.warehouseName ? "PianoBeauty" : proposal.warehouseName}</small>
                  </span>
                  <span className="ppm-stat">
                    <b>{instrumentCount + sparePartCount}</b>
                    <small>dòng</small>
                  </span>
                  {instrumentCount > 0 && (
                    <span className="ppm-stat" title="Đàn">
                      <b>{instrumentQuantity}</b>
                      <small><ClipboardList size={11} style={{ verticalAlign: "middle" }} /> đàn</small>
                    </span>
                  )}
                  {sparePartCount > 0 && (
                    <span className="ppm-stat" title="Linh kiện">
                      <b>{sparePartQuantity}</b>
                      <small><Boxes size={11} style={{ verticalAlign: "middle" }} /> linh kiện</small>
                    </span>
                  )}
                  <span className="ppm-status">{proposal.status}</span>
                  <span className="ppm-date">{formatDateTime(proposal.createdAt)}</span>
                  {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                {expanded && <div className="ppm-details">
                  {proposal.description && <p>{proposal.description}</p>}

                  {(proposal.items || []).length > 0 && (
                    <div className="ppm-detail-section">
                      <h4 className="ppm-detail-heading"><ClipboardList size={14} /> Đàn ({instrumentCount})</h4>
                      <div className="ppm-detail-grid">
                        {(proposal.items || []).map((item) => <div className="ppm-detail-item" key={item.purchaseProposalItemId}>
                          <div><strong>{item.modelName}</strong><small>{item.instrumentTypeName}</small></div>
                          <b>{item.recommendedQuantity} cây</b>
                          {item.note && <p>{item.note}</p>}
                        </div>)}
                      </div>
                    </div>
                  )}

                  {(proposal.sparePartItems || []).length > 0 && (
                    <div className="ppm-detail-section">
                      <h4 className="ppm-detail-heading"><Boxes size={14} /> Linh kiện ({sparePartCount})</h4>
                      <div className="ppm-detail-grid">
                        {(proposal.sparePartItems || []).map((item) => <div className="ppm-detail-item sparepart" key={item.purchaseProposalSparePartItemId}>
                          <div>
                            <strong>{item.partName}</strong>
                            <small>Mã: {item.partCode || "—"} · ĐV: {item.unit || "Cái"}</small>
                          </div>
                          <b>{item.recommendedQuantity} {item.unit || "Cái"}</b>
                          {item.note && <p>{item.note}</p>}
                        </div>)}
                      </div>
                    </div>
                  )}

                  {instrumentCount === 0 && sparePartCount === 0 && (
                    <p style={{ color: "#94a3b8", fontStyle: "italic" }}>(Chưa có dòng nào trong proposal này)</p>
                  )}
                </div>}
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
            <div className="ppm-modal-stats">
              <div><span>Số dòng</span><strong>{items.length}</strong></div>
              <div><span>SL đàn</span><strong>{totalInstrumentQuantity} cây</strong></div>
              <div><span>SL linh kiện</span><strong>{totalSparePartQuantity}</strong></div>
              <div><span>Kho</span><strong>PianoBeauty</strong></div>
            </div>
            <label className="ppm-field"><span>Tiêu đề *</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength="200" required /></label>
            <label className="ppm-field"><span>Mô tả</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength="2000" rows="3" /></label>
            <div className="ppm-lines">
              <div className="ppm-lines-header">
                <div><strong>Danh sách đề xuất</strong><small>Thêm dòng đàn hoặc linh kiện cần mua.</small></div>
                <div className="ppm-add-buttons">
                  <button type="button" onClick={() => setItems((current) => [...current, createEmptyItem(LINE_KIND.INSTRUMENT)])}>
                    <Plus size={15} /> Đàn
                  </button>
                  <button type="button" onClick={() => setItems((current) => [...current, createEmptyItem(LINE_KIND.SPARE_PART)])}>
                    <Plus size={15} /> Linh kiện
                  </button>
                </div>
              </div>
              {items.map((item, index) => {
                const isSparePart = item.kind === LINE_KIND.SPARE_PART;
                const filteredModels = isSparePart ? [] : models.filter((model) => String(model.instrumentTypeId) === item.instrumentTypeId);
                return <div className={`ppm-line ${isSparePart ? "sparepart" : ""}`} key={item.localId}>
                  <span className="ppm-number">{index + 1}</span>
                  <span className="ppm-kind-tag">
                    {isSparePart ? (<><Boxes size={12} /> Linh kiện</>) : (<><ClipboardList size={12} /> Đàn</>)}
                  </span>
                  {isSparePart ? (
                    <label><span>Linh kiện</span>
                      <select value={item.sparePartId} onChange={(event) => updateItem(item.localId, "sparePartId", event.target.value)} required>
                        <option value="">Chọn linh kiện</option>
                        {spareParts.map((p) => (
                          <option key={p.sparePartId} value={p.sparePartId}>
                            {p.partCode} — {p.partName} {Number(p.stockQuantity) === 0 ? "⚠️ hết" : `(tồn: ${p.stockQuantity})`}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <>
                      <label><span>Loại đàn</span><select value={item.instrumentTypeId} onChange={(event) => updateItem(item.localId, "instrumentTypeId", event.target.value)} required><option value="">Chọn loại</option>{types.map((type) => <option key={type.instrumentTypeId} value={type.instrumentTypeId}>{type.typeName}</option>)}</select></label>
                      <label><span>Model</span><select value={item.modelId} onChange={(event) => updateItem(item.localId, "modelId", event.target.value)} required><option value="">Chọn Model</option>{filteredModels.map((model) => <option key={model.modelId} value={model.modelId}>{model.modelName}</option>)}</select></label>
                    </>
                  )}
                  <label><span>Số lượng</span><input type="number" min="1" step="1" value={item.recommendedQuantity} onChange={(event) => updateItem(item.localId, "recommendedQuantity", event.target.value)} required /></label>
                  <button type="button" className="ppm-delete" onClick={() => setItems((current) => current.filter((line) => line.localId !== item.localId))} title="Xóa dòng"><Trash2 size={16} /></button>
                  <label className="ppm-line-note"><span>Ghi chú</span><input value={item.note} onChange={(event) => updateItem(item.localId, "note", event.target.value)} maxLength="2000" placeholder="Yêu cầu hoặc lý do mua..." /></label>
                </div>;
              })}
              {items.length === 0 && <div className="ppm-add-empty-row">
                <button type="button" onClick={() => setItems([createEmptyItem(LINE_KIND.INSTRUMENT)])}><Plus size={17} />Thêm dòng đàn</button>
                <button type="button" onClick={() => setItems([createEmptyItem(LINE_KIND.SPARE_PART)])}><Plus size={17} />Thêm dòng linh kiện</button>
              </div>}
            </div>
          </div>
          <footer><button type="button" className="ppm-cancel" onClick={() => setShowModal(false)} disabled={saving}>Hủy bỏ</button><button type="submit" className="ppm-submit" disabled={saving}>{saving ? <RefreshCw size={17} className="ppm-spin" /> : <Send size={17} />}{saving ? "Đang tạo..." : "Tạo Proposal Draft"}</button></footer>
        </form>
      </div>}
    </div>
  );
}
