import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowDown, ArrowLeft, ArrowUp, Check, ChevronDown, ChevronUp, Edit2, Eye, Filter, MapPin, Package, PlusCircle, RotateCcw, Save, Search, ShieldCheck, Trash2, X } from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import { receivingService } from "../../api/supplyService";
import { instrumentModelService, instrumentTypeService, warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import sparePartService from "../../api/sparePartService";
import { getCurrentUser } from "../../api/authStorage";
import SparePartReceivingView from "../../components/admin/SparePartReceivingView";
import "./PersonnelManagement.css";
import "./SupplierBatchManagement.css";

const normalize = (value) => String(value || "").trim().toLocaleLowerCase("vi");
const isInstrumentZone = (location) => !location.aisleCode
  && !location.rackCode
  && !location.binCode
  && location.storageType !== "SparePart"
  && !normalize(location.description).includes("linh kiện");
const storageLocationLevel = (location) => location.binCode
  ? "Ngăn"
  : location.rackCode
    ? "Kệ"
    : location.aisleCode
      ? "Dãy"
      : "Zone";
const isSparePartStorageLocation = (location) => (location.storageType !== "Instrument" || Boolean(location.aisleCode))
  && !normalize(location.description).includes("nhạc cụ");

function StorageLocationPicker({ locations, value, recommendedLocationId, recommendedQuantity = 0, type, onChange, onOpen }) {
  const selected = locations.find((location) => Number(location.locationId) === Number(value));
  const isInstrument = type === "Instrument";
  const selectedIsRecommended = selected && Number(selected.locationId) === Number(recommendedLocationId);

  return <div className={`sbm-location-picker ${selected ? "has-selection" : ""} ${selectedIsRecommended ? "is-recommended" : ""}`}>
    <div className="sbm-location-picker-summary">
      <span className="sbm-location-picker-icon"><MapPin size={15} /></span>
      <span><small>{isInstrument ? "ZONE LƯU ĐÀN" : `${selected ? storageLocationLevel(selected).toUpperCase() : "VỊ TRÍ"} LƯU LINH KIỆN`}</small><strong>{selected?.locationCode || "Chưa chọn vị trí"}</strong></span>
      {selectedIsRecommended && <b>Ưu tiên</b>}
    </div>
    {selected && <div className="sbm-location-picker-meta"><span>{selected.locationName || (isInstrument ? "Khu vực lưu nhạc cụ" : "Vị trí lưu linh kiện")}</span><span>{isInstrument ? `${selected.instrumentCount ?? 0} đàn` : selected.locationCode?.split("-").join(" › ")}</span></div>}
    <div className="sbm-location-picker-control">
      {onOpen ? <button type="button" className="sbm-location-picker-open" onClick={onOpen}><MapPin size={14} /> {selected ? `Đổi ${isInstrument ? "Zone" : "vị trí"} lưu kho` : `Chọn ${isInstrument ? "Zone" : "vị trí"} lưu kho`}</button> : <><select required value={value || ""} onChange={onChange} aria-label="Vị trí lưu kho linh kiện">
        <option value="">{isInstrument ? "Chọn Zone" : "Chọn Zone → Dãy → Kệ → Ngăn"}</option>
        {locations.map((location) => {
          const recommended = Number(location.locationId) === Number(recommendedLocationId);
          const level = storageLocationLevel(location);
          return <option key={location.locationId} value={location.locationId}>{recommended ? `★ Ưu tiên · [${level}] ${location.locationCode} · đang có ${recommendedQuantity} ${isInstrument ? "đàn cùng model" : "linh kiện cùng mã"}` : `[${level}] ${location.locationCode}${location.locationName ? ` — ${location.locationName}` : ""}${isInstrument ? ` (${location.instrumentCount ?? 0} đàn)` : ""}`}</option>;
        })}
      </select><ChevronDown size={15} /></>}
    </div>
  </div>;
}

function InstrumentLocationModal({ picker, locations, onCancel, onConfirm }) {
  const [selectedId, setSelectedId] = useState(String(picker.currentLocationId || picker.recommendedLocationId || ""));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const zones = locations
    .filter(isInstrumentZone)
    .filter((location) => {
      const matchesQuery = !normalize(query) || normalize(`${location.locationCode} ${location.locationName}`).includes(normalize(query));
      const matchesFilter = filter === "all"
        || (filter === "recommended" && Number(location.locationId) === Number(picker.recommendedLocationId))
        || (filter === "empty" && Number(location.instrumentCount || 0) === 0);
      return matchesQuery && matchesFilter;
    })
    .sort((a, b) => Number(b.locationId === picker.recommendedLocationId) - Number(a.locationId === picker.recommendedLocationId)
      || String(a.locationCode).localeCompare(String(b.locationCode), "vi"));
  const selected = locations.find((location) => Number(location.locationId) === Number(selectedId));

  return <div className="sbm-modal-overlay"><section className="sbm-location-modal">
    <div className="sbm-location-modal-header"><div><span><MapPin size={17} /> CHỌN VỊ TRÍ LƯU ĐÀN</span><h2>{picker.instrumentName}</h2><p>Model {picker.modelName || "—"} · Đàn được lưu theo Zone</p></div><button type="button" aria-label="Đóng" onClick={onCancel}><X size={20} /></button></div>
    <div className="sbm-location-modal-toolbar">
      <label><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm theo mã hoặc tên Zone..." /></label>
      <select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="all">Tất cả Zone</option><option value="recommended">Vị trí đề xuất</option><option value="empty">Zone đang trống</option></select>
    </div>
    <div className="sbm-location-modal-body">{zones.map((location) => {
      const recommended = Number(location.locationId) === Number(picker.recommendedLocationId);
      const isSelected = Number(location.locationId) === Number(selectedId);
      return <button type="button" key={location.locationId} className={`sbm-location-option ${recommended ? "recommended" : ""} ${isSelected ? "selected" : ""}`} onClick={() => setSelectedId(String(location.locationId))}><span className="sbm-location-option-icon"><MapPin size={19} /></span><span><small>ZONE</small><strong>{location.locationCode}</strong><em>{location.locationName || "Khu vực lưu nhạc cụ"}</em></span><span className="sbm-location-option-stats"><b>{location.instrumentCount ?? 0} đàn</b>{recommended && <em>Ưu tiên · {picker.recommendedQuantity || 0} đàn cùng model</em>}{isSelected && <small><Check size={13} /> Đã chọn</small>}</span></button>;
    })}{zones.length === 0 && <div className="sbm-location-modal-empty"><MapPin size={30} /><strong>Không tìm thấy Zone phù hợp</strong><span>Hãy đổi từ khóa/bộ lọc hoặc tạo Zone tại trang Vị trí lưu kho.</span></div>}</div>
    <div className="sbm-modal-footer sbm-location-modal-footer"><div className="sbm-location-selection-summary"><small>VỊ TRÍ ĐÃ CHỌN</small><strong>{selected ? `${selected.locationCode}${selected.locationName ? ` · ${selected.locationName}` : ""}` : "Chưa chọn Zone"}</strong></div><button type="button" className="sbm-btn sbm-btn-outline" onClick={onCancel}>Hủy</button><button type="button" className="sbm-btn sbm-btn-primary" disabled={!selectedId} onClick={() => onConfirm(selectedId)}><Check size={15} /> Xác nhận vị trí</button></div>
  </section></div>;
}

function SparePartLocationModal({ picker, locations, onCancel, onConfirm }) {
  const [selectedId, setSelectedId] = useState(String(picker.currentLocationId || picker.recommendedLocationId || ""));
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [expanded, setExpanded] = useState(() => new Set());
  const allLocations = locations.filter(isSparePartStorageLocation);
  const selected = allLocations.find((location) => Number(location.locationId) === Number(selectedId));
  const matches = (location) => (!normalize(query) || normalize(`${location.locationCode} ${location.locationName}`).includes(normalize(query)))
    && (levelFilter === "all" || storageLocationLevel(location) === levelFilter);
  const zoneCodes = [...new Set(allLocations.map((location) => location.zoneCode || String(location.locationCode || "").split("-")[0]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
  const toggle = (key) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  const isOpen = (key) => Boolean(query) || levelFilter !== "all" || expanded.has(key);
  const renderChoice = (location, level) => {
    if (!location) return null;
    const isSelected = Number(location.locationId) === Number(selectedId);
    return <button
      type="button"
      className={`sbm-tree-choose ${isSelected ? "selected" : ""}`}
      aria-pressed={isSelected}
      title={isSelected ? "Bấm để bỏ chọn vị trí này" : `Chọn ${level}`}
      onClick={() => setSelectedId(isSelected ? "" : String(location.locationId))}
    >
      {Number(location.locationId) === Number(picker.recommendedLocationId) && <span>Ưu tiên</span>}
      {isSelected ? <><X size={13} /> Bỏ chọn</> : `Chọn ${level}`}
    </button>;
  };

  return <div className="sbm-modal-overlay"><section className="sbm-location-modal sbm-location-modal-tree">
    <div className="sbm-location-modal-header sbm-location-modal-header-part"><div><span><Package size={17} /> CHỌN VỊ TRÍ LƯU LINH KIỆN</span><h2>{picker.partName}</h2><p>Mã {picker.partCode} · Có thể lưu tại Zone, Dãy, Kệ hoặc Ngăn</p></div><button type="button" aria-label="Đóng" onClick={onCancel}><X size={20} /></button></div>
    <div className="sbm-location-modal-toolbar"><label><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm mã hoặc tên vị trí..." /></label><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="all">Tất cả cấp</option><option value="Zone">Zone</option><option value="Dãy">Dãy</option><option value="Kệ">Kệ</option><option value="Ngăn">Ngăn</option></select></div>
    <div className="sbm-location-breadcrumb"><MapPin size={14} /><span>{selected ? selected.locationCode?.split("-").join(" › ") : "Chưa chọn vị trí"}</span></div>
    <div className="sbm-location-modal-body sbm-storage-tree">{zoneCodes.map((zoneCode) => {
      const zoneLocations = allLocations.filter((location) => (location.zoneCode || String(location.locationCode || "").split("-")[0]) === zoneCode);
      if (!zoneLocations.some(matches)) return null;
      const zoneLocation = zoneLocations.find((location) => !location.aisleCode && !location.rackCode && !location.binCode);
      const zoneKey = `zone-${zoneCode}`;
      const aisleCodes = [...new Set(zoneLocations.map((location) => location.aisleCode).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
      return <section className="sbm-tree-group" key={zoneKey}><div className="sbm-tree-row sbm-tree-zone-row"><button type="button" className="sbm-tree-toggle" onClick={() => toggle(zoneKey)}>{isOpen(zoneKey) ? <ChevronUp size={16} /> : <ChevronDown size={16} />}<strong>Zone {zoneCode}</strong><small>{aisleCodes.length} dãy</small></button>{renderChoice(zoneLocation, "Zone")}</div>{isOpen(zoneKey) && <div className="sbm-tree-children">{aisleCodes.map((aisleCode) => {
        const aisleLocations = zoneLocations.filter((location) => location.aisleCode === aisleCode);
        if (!aisleLocations.some(matches)) return null;
        const aisleLocation = aisleLocations.find((location) => !location.rackCode && !location.binCode);
        const aisleKey = `${zoneKey}-aisle-${aisleCode}`;
        const rackCodes = [...new Set(aisleLocations.map((location) => location.rackCode).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
        return <div className="sbm-tree-branch" key={aisleKey}><div className="sbm-tree-row"><button type="button" className="sbm-tree-toggle" onClick={() => toggle(aisleKey)}>{rackCodes.length ? (isOpen(aisleKey) ? <ChevronUp size={15} /> : <ChevronDown size={15} />) : <span className="sbm-tree-spacer" />}<strong>Dãy {aisleCode}</strong><small>{rackCodes.length} kệ</small></button>{renderChoice(aisleLocation, "Dãy")}</div>{isOpen(aisleKey) && <div className="sbm-tree-children">{rackCodes.map((rackCode) => {
          const rackLocations = aisleLocations.filter((location) => location.rackCode === rackCode);
          if (!rackLocations.some(matches)) return null;
          const rackLocation = rackLocations.find((location) => !location.binCode);
          const rackKey = `${aisleKey}-rack-${rackCode}`;
          const bins = rackLocations.filter((location) => location.binCode).sort((a, b) => String(a.binCode).localeCompare(String(b.binCode), "vi"));
          return <div className="sbm-tree-branch" key={rackKey}><div className="sbm-tree-row"><button type="button" className="sbm-tree-toggle" onClick={() => toggle(rackKey)}>{bins.length ? (isOpen(rackKey) ? <ChevronUp size={14} /> : <ChevronDown size={14} />) : <span className="sbm-tree-spacer" />}<strong>Kệ {rackCode}</strong><small>{bins.length} ngăn</small></button>{renderChoice(rackLocation, "Kệ")}</div>{isOpen(rackKey) && <div className="sbm-tree-bins">{bins.filter(matches).map((bin) => <div className="sbm-tree-row" key={bin.locationId}><span className="sbm-tree-bin-label"><Package size={14} /> Ngăn {bin.binCode}<small>{bin.locationCode}</small></span>{renderChoice(bin, "Ngăn")}</div>)}</div>}</div>;
        })}</div>}</div>;
      })}</div>}</section>;
    })}{allLocations.length === 0 && <div className="sbm-location-modal-empty"><Package size={30} /><strong>Chưa có vị trí lưu linh kiện</strong><span>Vui lòng thiết lập vị trí tại trang Vị trí lưu kho trước.</span></div>}</div>
    <div className="sbm-modal-footer sbm-location-modal-footer"><div className="sbm-location-selection-summary"><small>VỊ TRÍ ĐÃ CHỌN</small><strong>{selected ? `${storageLocationLevel(selected)} · ${selected.locationCode}` : "Chưa chọn vị trí"}</strong></div><button type="button" className="sbm-btn sbm-btn-outline" onClick={onCancel}>Hủy</button><button type="button" className="sbm-btn sbm-btn-primary" disabled={!selectedId} onClick={() => onConfirm(selectedId)}><Check size={15} /> Xác nhận vị trí</button></div>
  </section></div>;
}

export const receivingStatusLabels = {
  Draft: "Bản nháp",
  Inspecting: "Đang kiểm hàng",
  Inspected: "Đã kiểm hàng",
  AwaitingManager: "Chờ quản lý duyệt",
  PendingManager: "Chờ quản lý duyệt",
  Discrepancy: "Có sai lệch",
  DiscrepancyReported: "Đã báo cáo sai lệch",
  Completed: "Hoàn tất",
  Cancelled: "Đã hủy",
  Pending: "Chờ xử lý",
  PartiallyReceived: "Đã nhận một phần",
  AwaitingDelivery: "Chờ giao hàng",
  WaitingSupplemental: "Chờ PO bổ sung",
  PendingSupplementalPO: "Chờ PO bổ sung",
  AwaitingRepairAssessment: "Chờ kỹ thuật viên đánh giá",
  AwaitingBusinessOwner: "Chờ Business Owner duyệt",
};

export const formatReceivingStatus = (status) => {
  if (!status) return "—";
  return receivingStatusLabels[status] || receivingStatusLabels[String(status).trim()] || status;
};

export const getReceivingStatusBadgeClass = (status) => {
  switch (status) {
    case "Completed":
      return "sbm-badge-green";
    case "Inspecting":
    case "WaitingSupplemental":
    case "PendingSupplementalPO":
      return "sbm-badge-purple";
    case "Discrepancy":
    case "DiscrepancyReported":
      return "sbm-badge-orange";
    case "Cancelled":
      return "sbm-badge-red";
    default:
      return "sbm-badge-gray";
  }
};

const currentLocalDateTime = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

function ReceivingAutocompleteField({ label, value, options, placeholder, onInput, onSelect, required = false, disabled = false, style, className = "" }) {
  const [open, setOpen] = useState(false);
  const query = normalize(value);
  const exact = options.some((opt) => normalize(opt.label) === query);

  const matches = [...options]
    .filter((opt) => !query || normalize(opt.label).includes(query))
    .sort((a, b) => {
      const aStarts = normalize(a.label).startsWith(query) ? 0 : 1;
      const bStarts = normalize(b.label).startsWith(query) ? 0 : 1;
      return aStarts - bStarts || String(a.label).localeCompare(String(b.label), "vi");
    })
    .slice(0, 8);

  return (
    <div className={`sbm-autocomplete-field ${className}`.trim()} style={style}>
      <span className="sbm-field-label">{label}</span>
      <div className="sbm-autocomplete-wrapper">
        <input
          className="sbm-input"
          value={value || ""}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete="off"
          onFocus={() => !disabled && setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 160)}
          onChange={(e) => {
            onInput(e.target.value);
            setOpen(true);
          }}
        />
        {open && !disabled && (
          <div className="sbm-autocomplete-dropdown">
            {matches.map((opt) => (
              <button
                type="button"
                key={opt.id || opt.label}
                className="sbm-autocomplete-item"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onSelect(opt);
                  setOpen(false);
                }}
              >
                <span className="sbm-autocomplete-text">{opt.label}</span>
                {opt.meta && <small className="sbm-autocomplete-meta">{opt.meta}</small>}
              </button>
            ))}
            {query && !exact && (
              <div className="sbm-autocomplete-new">
                <PlusCircle size={13} /> Sẽ nhập mới: <b>{value.trim()}</b>
              </div>
            )}
            {!matches.length && !query && (
              <div className="sbm-autocomplete-empty">Gõ để tìm kiếm gợi ý...</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReceivingRecordDetail() {
  const { receivingRecordId } = useParams();
  const navigate = useNavigate();
  const [detail, setDetail] = useState(null);
  const [types, setTypes] = useState([]);
  const [models, setModels] = useState([]);
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [repairTechnicians, setRepairTechnicians] = useState([]);
  const [selectedRepairTechnicianId, setSelectedRepairTechnicianId] = useState("");
  const [repairAssessmentNotes, setRepairAssessmentNotes] = useState({});
  const [usedPage, setUsedPage] = useState(1);
  const usedPageSize = 10;
  const [containerAddMode, setContainerAddMode] = useState("po");
  const [containerUnexpectedForm, setContainerUnexpectedForm] = useState({
    isSparePart: false,
    sparePartId: "",
    partName: "",
    instrumentTypeId: "",
    instrumentTypeName: "",
    modelId: "",
    modelName: "",
    instrumentName: "",
    quantity: 1,
    locationId: "",
  });
  const [expandedContainers, setExpandedContainers] = useState({});
  const [editingContainerName, setEditingContainerName] = useState(null);
  const [newContainerNameInput, setNewContainerNameInput] = useState("");
  const [containerPage, setContainerPage] = useState(1);
  const [expandedItems, setExpandedItems] = useState({});
  const [openFormItems, setOpenFormItems] = useState({});
  const [entryPages, setEntryPages] = useState({});
  const [sortDirections, setSortDirections] = useState({});
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editingForm, setEditingForm] = useState({ containerName: "", quantity: "", locationId: "", notes: "" });
  const [showDiscrepancy, setShowDiscrepancy] = useState(false);
  const [discrepancyNotes, setDiscrepancyNotes] = useState("");
  const [productQuery, setProductQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [showCreateContainer, setShowCreateContainer] = useState(false);
  const [showPoComparison, setShowPoComparison] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState(null);
  const [productDetailPage, setProductDetailPage] = useState(1);
  const [containerProductId, setContainerProductId] = useState("");
  const [containerProductSearch, setContainerProductSearch] = useState("");
  const [showContainerProductOptions, setShowContainerProductOptions] = useState(false);
  const [draftPage, setDraftPage] = useState(1);
  const [addQty, setAddQty] = useState(1);
  const DRAFT_PAGE_SIZE = 10;
  const [containerDraft, setContainerDraft] = useState({
    containerName: "",
    receivedAt: currentLocalDateTime(),
    notes: "",
    items: [],
  });
  const [editingEntryModal, setEditingEntryModal] = useState(null);
  const [instrumentLocationPicker, setInstrumentLocationPicker] = useState(null);
  const [sparePartLocationPicker, setSparePartLocationPicker] = useState(null);

  const savedContainers = useMemo(() => {
    return [...new Set((detail?.quantityEntries || []).map((e) => e.containerName).filter(Boolean))];
  }, [detail]);

  const toggleSort = (key) => setSortDirections((prev) => ({ ...prev, [key]: (prev[key] || "desc") === "desc" ? "asc" : "desc" }));

  const isOutsidePoEntry = (e) => Boolean(!e?.batchItemId || (e?.notes && e.notes.toLowerCase().includes("ngoài po")));

  const getEntryInstruments = (entry, product, containerName) => {
    if (!entry || !product) return [];
    const isEntryOutside = isOutsidePoEntry(entry);

    const matching = (detail?.instruments || []).filter((inst) => {
      if (Number(inst.modelId) !== Number(entry.modelId || product.modelId)) return false;
      if (inst.notes && !inst.notes.includes(`Container: ${containerName}`)) return false;
      const isInstOutside = Boolean(inst.notes && inst.notes.toLowerCase().includes("ngoài po"));
      return isEntryOutside ? isInstOutside : !isInstOutside;
    });

    const peerEntries = (detail?.quantityEntries || []).filter((e) => {
      if (e.containerName !== containerName) return false;
      if (isOutsidePoEntry(e) !== isEntryOutside) return false;
      if (entry.batchItemId) {
        return Number(e.batchItemId) === Number(entry.batchItemId);
      }
      return Number(e.modelId) === Number(entry.modelId) && e.instrumentName === entry.instrumentName;
    });

    let offset = 0;
    for (const pe of peerEntries) {
      if (pe.receivingQuantityEntryId === entry.receivingQuantityEntryId) break;
      offset += Number(pe.quantity || 0);
    }

    const result = matching.slice(offset, offset + Number(entry.quantity || 0));
    if (result.length > 0) return result;
    return matching.slice(0, Number(entry.quantity || 0));
  };

  const handleStartEditProduct = ({ product, entry, containerName }) => {
    const isPart = isSparePartItemFn(product) || isSparePartItemFn(entry);
    const batchItem = (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(product.batchItemId));
    const sparePartId = product.sparePartId || batchItem?.sparePartId;
    const sparePart = isPart
      ? (spareParts.find((sp) => Number(sp.sparePartId) === Number(sparePartId))
        || spareParts.find((sp) => normalize(sp.partName) === normalize(product.instrumentName))
        || spareParts.find((sp) => normalize(sp.partName) === normalize(entry.instrumentName))
        || spareParts.find((sp) => sp.partCode === (product.sparePartCode || batchItem?.sparePartCode)))
      : null;

    let totalOrdered = 0;
    if (product.batchItemId) {
      const comp = (detail?.quantityComparisons || []).find((c) => Number(c.batchItemId) === Number(product.batchItemId));
      const bi = (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(product.batchItemId));
      totalOrdered = Number(comp?.orderedQuantity ?? comp?.expectedQuantity ?? bi?.quantity ?? product.orderedQuantity ?? 0);
    }

    // Chỉ tính các đợt nhận THUỘC PO khác tiêu hao hạn mức PO (loại trừ đợt nhận ngoài PO)
    const otherEntriesQty = (detail?.quantityEntries || [])
      .filter((e) => {
        if (e.receivingQuantityEntryId === entry.receivingQuantityEntryId) return false;
        if (isOutsidePoEntry(e)) return false; // Không tính dòng ngoài PO vào hạn mức PO

        if (product.batchItemId) {
          return Number(e.batchItemId) === Number(product.batchItemId);
        }
        return Number(e.modelId) === Number(product.modelId) && e.instrumentName === product.instrumentName;
      })
      .reduce((sum, e) => sum + Number(e.quantity || 0), 0);

    const isAlreadyUnexpected = isOutsidePoEntry(entry);
    const maxQuotaForThisEntry = isAlreadyUnexpected ? 0 : Math.max(0, totalOrdered - otherEntriesQty);

    if (isPart) {
      setEditingEntryModal({
        entry,
        product,
        containerName,
        isSparePart: true,
        sparePart,
        totalOrdered,
        maxQuotaForThisEntry,
        isAlreadyUnexpected,
        quantity: entry.quantity || 1,
        locationId: entry.locationId || sparePart?.locationId || (warehouseLocations[0]?.locationId ?? ""),
        notes: entry.notes || "",
      });
    } else {
      const currentInstruments = getEntryInstruments(entry, product, containerName);
      const defaultLoc = entry.locationId || (warehouseLocations[0]?.locationId ?? "");
      const items = currentInstruments.map((inst) => ({
        receivingInstrumentId: inst.receivingInstrumentId,
        serialNumber: inst.serialNumber || "",
        year: inst.year || "",
        origin: inst.origin || "",
        locationId: inst.locationId || defaultLoc,
      }));

      while (items.length < (entry.quantity || 1)) {
        items.push({
          serialNumber: "",
          year: "",
          origin: "",
          locationId: defaultLoc,
        });
      }

      setEditingEntryModal({
        entry,
        product,
        containerName,
        isSparePart: false,
        totalOrdered,
        maxQuotaForThisEntry,
        isAlreadyUnexpected,
        notes: entry.notes || "",
        items,
      });
    }
  };

  const updateModalItem = (index, field, value) => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) return current;
      const nextItems = current.items.map((it, idx) =>
        idx === index ? { ...it, [field]: value } : it
      );
      return { ...current, items: nextItems };
    });
  };

  const removeModalItem = (index) => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) return current;
      if (current.items.length <= 1) {
        alert("Mỗi đợt nhận cần có ít nhất 1 sản phẩm. Để xóa toàn bộ đợt nhận này, vui lòng dùng nút Xóa ngoài danh sách.");
        return current;
      }
      const nextItems = current.items.filter((_, idx) => idx !== index);
      return { ...current, items: nextItems };
    });
  };

  const addModalItem = () => {
    setEditingEntryModal((current) => {
      if (!current || !current.items) return current;
      const defaultLoc = current.items[0]?.locationId || current.entry.locationId || (warehouseLocations[0]?.locationId ?? "");
      const nextItems = [
        ...current.items,
        {
          serialNumber: "",
          year: "",
          origin: "",
          locationId: defaultLoc,
        },
      ];
      return { ...current, items: nextItems };
    });
  };

  const handleSaveEditingModal = async () => {
    if (!editingEntryModal) return;
    const { entry, product, containerName, isSparePart, maxQuotaForThisEntry, isAlreadyUnexpected } = editingEntryModal;

    if (isSparePart) {
      const qty = Number(editingEntryModal.quantity);
      if (qty <= 0) return setError("Số lượng linh kiện phải lớn hơn 0.");
      if (!editingEntryModal.locationId) return setError("Vui lòng chọn vị trí lưu kho cho linh kiện.");

      setLoading(true); setError(""); setSuccessMessage("");
      try {
        const batchItem = (detail?.batchItems || []).find((b) => Number(b.batchItemId) === Number(product.batchItemId));
        const sparePartId = product.sparePartId || batchItem?.sparePartId || editingEntryModal.sparePart?.sparePartId;

        const locId = editingEntryModal.locationId && Number(editingEntryModal.locationId) > 0
          ? Number(editingEntryModal.locationId)
          : null;

        if (isAlreadyUnexpected || qty <= maxQuotaForThisEntry) {
          const updated = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
            containerName,
            quantity: qty,
            locationId: locId,
            notes: editingEntryModal.notes?.trim() || null,
            isSparePart: true,
          });
          setDetail(updated);
        } else {
          const inPoQty = maxQuotaForThisEntry;
          const excessQty = qty - maxQuotaForThisEntry;

          if (inPoQty === 0) {
            const updated = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
              containerName,
              quantity: qty,
              locationId: locId,
              notes: ["Sản phẩm ngoài PO", editingEntryModal.notes?.trim()].filter(Boolean).join("; "),
              isSparePart: true,
            });
            setDetail(updated);
          } else {
            await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
              containerName,
              quantity: inPoQty,
              locationId: locId,
              notes: editingEntryModal.notes?.trim() || null,
              isSparePart: true,
            });

            const updated = await receivingService.addQuantityEntry(receivingRecordId, {
              batchItemId: null,
              isSparePart: true,
              sparePartId: sparePartId && Number(sparePartId) > 0 ? Number(sparePartId) : null,
              partName: product.instrumentName || product.modelName || editingEntryModal.sparePart?.partName || null,
              containerName,
              quantity: excessQty,
              locationId: locId,
              notes: ["Sản phẩm ngoài PO", "Linh kiện", editingEntryModal.notes?.trim()].filter(Boolean).join("; "),
            });
            setDetail(updated);
          }
        }
        setEditingEntryModal(null);
        setSuccessMessage("Đã cập nhật linh kiện thành công.");
      } catch (cause) {
        setError(apiErrorMessage(cause, "Không thể cập nhật linh kiện."));
      } finally {
        setLoading(false);
      }
    } else {
      const items = editingEntryModal.items || [];
      if (items.length === 0) return setError("Vui lòng giữ ít nhất 1 cây đàn.");
      const missingLoc = items.some((it) => !it.locationId);
      if (missingLoc) return setError("Vui lòng chọn vị trí lưu kho cho tất cả các cây đàn.");

      const serialList = items
        .map((it) => it.serialNumber?.trim())
        .filter(Boolean);

      // 1. Kiểm tra trùng lặp số serial trong danh sách đàn đang sửa
      const lowerSerials = serialList.map((s) => s.toLowerCase());
      const duplicatesInModal = serialList.filter(
        (s, idx) => lowerSerials.indexOf(s.toLowerCase()) !== idx
      );
      if (duplicatesInModal.length > 0) {
        return setError(`Số serial "${[...new Set(duplicatesInModal)].join(', ')}" bị trùng lặp trong danh sách đàn.`);
      }

      setLoading(true); setError(""); setSuccessMessage("");
      try {
        // 2. Kiểm tra trùng lặp với DB & các đợt khác (loại trừ đợt nhận hiện tại)
        if (serialList.length > 0) {
          const valRes = await receivingService.validateSerials(receivingRecordId, {
            serialNumbers: serialList,
            currentEntryId: entry.receivingQuantityEntryId,
          });
          if (!valRes.isValid) {
            const msg = (valRes.errors && valRes.errors.length > 0)
              ? valRes.errors.join(". ")
              : `Số serial đã tồn tại trong database: ${(valRes.existingSerialsInDb || []).join(', ')}`;
            setLoading(false);
            return setError(msg);
          }
        }

        const payloadItems = items.map((it) => ({
          serialNumber: it.serialNumber?.trim() || null,
          year: it.year && !isNaN(Number(it.year)) ? Math.floor(Number(it.year)) : null,
          origin: it.origin?.trim() || null,
          locationId: it.locationId && Number(it.locationId) > 0 ? Number(it.locationId) : null,
        }));

        const primaryLocId = payloadItems[0]?.locationId
          || (entry.locationId && Number(entry.locationId) > 0 ? Number(entry.locationId) : null);

        if (isAlreadyUnexpected || items.length <= maxQuotaForThisEntry) {
          const updated = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
            containerName,
            quantity: items.length,
            locationId: primaryLocId,
            notes: editingEntryModal.notes?.trim() || null,
            isSparePart: false,
            items: payloadItems,
          });
          setDetail(updated);
        } else {
          const inPoQty = maxQuotaForThisEntry;
          const excessQty = items.length - maxQuotaForThisEntry;

          if (inPoQty === 0) {
            const updated = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
              containerName,
              quantity: items.length,
              locationId: primaryLocId,
              notes: ["Sản phẩm ngoài PO", editingEntryModal.notes?.trim()].filter(Boolean).join("; "),
              isSparePart: false,
              items: payloadItems,
            });
            setDetail(updated);
          } else {
            const inPoItems = payloadItems.slice(0, inPoQty);
            const excessItems = payloadItems.slice(inPoQty);
            const inPoLocId = inPoItems[0]?.locationId || primaryLocId;
            const excessLocId = excessItems[0]?.locationId || primaryLocId;

            await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
              containerName,
              quantity: inPoQty,
              locationId: inPoLocId,
              notes: editingEntryModal.notes?.trim() || null,
              isSparePart: false,
              items: inPoItems,
            });

            const typeId = Number(entry.instrumentTypeId || product.instrumentTypeId || 0) || null;
            const modelId = Number(entry.modelId || product.modelId || 0) || null;

            const updated = await receivingService.addQuantityEntry(receivingRecordId, {
              batchItemId: null,
              isSparePart: false,
              instrumentTypeId: typeId,
              instrumentTypeName: product.instrumentTypeName || "Piano",
              modelId: modelId,
              modelName: product.modelName || "Standard",
              instrumentName: product.instrumentName || product.modelName || "Piano",
              containerName,
              quantity: excessQty,
              locationId: excessLocId,
              items: excessItems,
              notes: "Sản phẩm ngoài PO",
            });
            setDetail(updated);
          }
        }
        setEditingEntryModal(null);
        setSuccessMessage("Đã cập nhật danh sách đàn thành công.");
      } catch (cause) {
        setError(apiErrorMessage(cause, "Không thể cập nhật danh sách đàn."));
      } finally {
        setLoading(false);
      }
    }
  };

  const handleStartEditEntry = (entry) => {
    setEditingEntryId(entry.receivingQuantityEntryId);
    setEditingForm({
      containerName: entry.containerName || "",
      quantity: entry.quantity || 1,
      locationId: entry.locationId || "",
      notes: entry.notes || "",
    });
  };

  const handleCancelEditEntry = () => {
    setEditingEntryId(null);
    setEditingForm({ containerName: "", quantity: "", locationId: "", notes: "" });
  };

  const handleSaveEditEntry = async (entry) => {
    if (!editingForm.containerName?.trim() || Number(editingForm.quantity) <= 0) {
      return setError("Vui lòng nhập tên container và số lượng thực nhận lớn hơn 0.");
    }
    setLoading(true); setError(""); setSuccessMessage("");
    try {
      const updated = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
        containerName: editingForm.containerName.trim(),
        quantity: Number(editingForm.quantity),
        locationId: Number(editingForm.locationId) || null,
        notes: editingForm.notes?.trim() || null,
      });
      setDetail(updated);
      setEditingEntryId(null);
      setSuccessMessage("Đã cập nhật thông tin đợt nhận hàng.");
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể cập nhật đợt nhận hàng."));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEntry = async (entry) => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa đợt nhận "${entry.containerName}" (${entry.quantity} cây)?`)) return;
    setLoading(true); setError(""); setSuccessMessage("");
    try {
      const updated = await receivingService.deleteQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId);
      setDetail(updated);
      setSuccessMessage("Đã xóa đợt nhận hàng khỏi danh sách.");
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa đợt nhận hàng."));
    } finally {
      setLoading(false);
    }
  };

  const handleRenameContainer = async (oldName, newName) => {
    const trimmed = newName?.trim();
    if (!trimmed) return setError("Vui lòng nhập tên container mới.");
    if (trimmed === oldName) {
      setEditingContainerName(null);
      return;
    }

    const entriesToUpdate = (detail?.quantityEntries || []).filter((e) => e.containerName === oldName);
    if (entriesToUpdate.length === 0) return;

    setLoading(true); setError(""); setSuccessMessage("");
    try {
      let updatedRecord = null;
      for (const entry of entriesToUpdate) {
        updatedRecord = await receivingService.updateQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId, {
          containerName: trimmed,
          quantity: entry.quantity,
          notes: entry.notes,
        });
      }
      if (updatedRecord) setDetail(updatedRecord);
      setEditingContainerName(null);
      setSuccessMessage(`Đã đổi tên container từ "${oldName}" thành "${trimmed}".`);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể đổi tên container."));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteContainer = async (containerName) => {
    const entriesToDelete = (detail?.quantityEntries || []).filter((e) => e.containerName === containerName);
    if (entriesToDelete.length === 0) return;

    const totalQty = entriesToDelete.reduce((sum, e) => sum + Number(e.quantity || 0), 0);
    if (!window.confirm(`Bạn có chắc chắn muốn xóa toàn bộ Container "${containerName}" (gồm ${entriesToDelete.length} đợt nhận, tổng ${totalQty} cây)?`)) return;

    setLoading(true); setError(""); setSuccessMessage("");
    try {
      let updatedRecord = null;
      for (const entry of entriesToDelete) {
        updatedRecord = await receivingService.deleteQuantityEntry(receivingRecordId, entry.receivingQuantityEntryId);
      }
      if (updatedRecord) setDetail(updatedRecord);
      setSuccessMessage(`Đã xóa thành công container "${containerName}".`);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa container."));
    } finally {
      setLoading(false);
    }
  };

  const load = async () => {
    setLoading(true); setError("");
    try {
      const [record, typeData, modelData, sparePartData, userData] = await Promise.all([
        receivingService.getById(receivingRecordId), instrumentTypeService.getAll(), instrumentModelService.getAll(), sparePartService.getAll().catch(() => []),
        receivingService.getRepairTechnicians().catch(() => []),
      ]);
      setDetail(record); setTypes(typeData); setModels(modelData); setSpareParts(sparePartData || []);
      setSelectedRepairTechnicianId(record.repairTechnicianId ? String(record.repairTechnicianId) : "");
      setRepairTechnicians(Array.isArray(userData) ? userData : []);
      // F-5 fix: Lấy locations kèm số lượng Instrument, sort tăng dần
      // (vị trí trống nhiều lên đầu). Dùng cho dropdown chọn vị trí nhập hàng.
      const locationOptions = await warehouseLocationService.getOptions(record.warehouseId);
      setWarehouseLocations(locationOptions || []);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tải chi tiết phiếu nhập kho.")); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, [receivingRecordId]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(""), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const toggleExpand = (key) => setExpandedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleForm = (key, defaultContainer = "") => setOpenFormItems((prev) => {
    const next = !prev[key];
    if (next) {
      setExpandedItems((exp) => ({ ...exp, [key]: true }));
      if (defaultContainer && defaultContainer !== "Sản phẩm PO chưa nhập kho") {
        setQuantityDrafts((drafts) => ({
          ...drafts,
          [key]: { containerName: defaultContainer, ...drafts[key] }
        }));
      }
    }
    return { ...prev, [key]: next };
  });

  const formatDate = (value) => value ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(value)) : "—";
  const isEditable = ["Draft", "Inspecting"].includes(detail?.status);
  const currentUser = getCurrentUser();
  const currentUserId = Number(currentUser?.userId || currentUser?.id || 0);
  const usedInstruments = (detail?.instruments || []).filter((item) => ["used", "old", "cũ"].includes(normalize(item.condition)));
  const allUsedInstrumentsAssessed = usedInstruments.every((item) => ["Repairable", "Unrepairable"].includes(item.repairAssessmentStatus));
  const hasUnrepairableInstrument = usedInstruments.some((item) => item.repairAssessmentStatus === "Unrepairable");
  const isAssignedRepairTechnician = currentUserId > 0 && currentUserId === Number(detail?.repairTechnicianId);
  const allMatched = Boolean(detail?.quantityComparisons?.length) && detail.quantityComparisons.every((item) => item.status === "Matched");
  const isAssessmentSent = Boolean(detail?.repairTechnicianId) || detail?.status === "AwaitingRepairAssessment";
  const isAssessmentEvaluated = usedInstruments.some((item) => ["Repairable", "Unrepairable"].includes(item.repairAssessmentStatus));
  const isAssessmentActionDisabled = isAssessmentSent || isAssessmentEvaluated || allUsedInstrumentsAssessed;
  const totalUsedPages = Math.ceil(usedInstruments.length / usedPageSize) || 1;
  const paginatedUsedInstruments = useMemo(() => {
    const start = (usedPage - 1) * usedPageSize;
    return usedInstruments.slice(start, start + usedPageSize);
  }, [usedInstruments, usedPage, usedPageSize]);

  // F-5: Helper phân biệt đàn/lk với fallback batchItems (cho data cũ)
  const isSparePartItemFn = useMemo(() => {
    const map = new Map();
    (detail?.batchItems || []).forEach((bi) => {
      if (bi.batchItemId) {
        map.set(bi.batchItemId, bi.isSparePart === true
          || Number(bi.sparePartId) > 0
          || Boolean(bi.partCode)
          || Boolean(bi.sparePartCode)
          || Boolean(bi.partCategory)
          || Boolean(bi.sparePartCategory));
      }
    });

    const sparePartNames = new Set(
      spareParts.map((sp) => normalize(sp.partName)).filter(Boolean)
    );
    const sparePartCodes = new Set(
      spareParts.map((sp) => normalize(sp.partCode)).filter(Boolean)
    );

    return (item) => {
      if (!item) return false;
      if (item.isSparePart === true) return true;
      if (Number(item.sparePartId) > 0) return true;
      if (Boolean(item.partCode) || Boolean(item.sparePartCode)) return true;
      if (Boolean(item.partCategory) || Boolean(item.sparePartCategory)) return true;
      if (item.batchItemId && map.get(item.batchItemId) === true) return true;

      const name = normalize(item.partName || item.instrumentName || "");
      if (name && (sparePartNames.has(name) || sparePartCodes.has(name))) return true;

      const notes = (item.notes || "").toLowerCase();
      if (notes.includes("linh kiện") || notes.includes("linh kien") || notes.includes("spare part")) return true;

      if (Array.isArray(item.containerEntries) && item.containerEntries.some((e) => {
        if (e.isSparePart === true) return true;
        const eNotes = (e.notes || "").toLowerCase();
        const eName = normalize(e.instrumentName || "");
        return eNotes.includes("linh kiện") || eNotes.includes("linh kien") || eNotes.includes("spare part") || (eName && (sparePartNames.has(eName) || sparePartCodes.has(eName)));
      })) {
        return true;
      }

      return false;
    };
  }, [detail, spareParts]);

  // F-5: Tính riêng trạng thái từng nhóm để smart button
  const allInstrumentsMatched = (detail?.quantityComparisons || [])
    .filter((it) => !isSparePartItemFn(it))
    .every((it) => it.status === "Matched");
  const allSparePartsMatched = (detail?.quantityComparisons || [])
    .filter((it) => isSparePartItemFn(it))
    .every((it) => it.status === "Matched");
  const hasInstruments = (detail?.quantityComparisons || []).some((it) => !isSparePartItemFn(it));
  const hasSpareParts = (detail?.quantityComparisons || []).some((it) => isSparePartItemFn(it));

  // F-5: Detect "SparePart-only" receiving
  // Ưu tiên cờ IsSparePart (rõ ràng).
  // Fallback cho data cũ: item có SparePartId (PO cũ chưa có cờ IsSparePart).
  const isSparePartOnly = useMemo(() => {
    const items = detail?.batchItems || [];
    if (items.length === 0) return false;
    return items.every((it) => it.isSparePart === true || it.sparePartId != null);
  }, [detail]);

  // Nút confirm được bật khi:
  //  - SparePart-only: đủ LK → bấm 1 lần confirm-spare-parts
  //  - Instrument-only: đủ đàn → bấm 1 lần confirm-quantity
  //  - Mixed: nhóm nào đủ thì gọi confirm tương ứng
  const quantitiesCanConfirm = isSparePartOnly
    ? allMatched
    : (hasSpareParts ? allSparePartsMatched : true) && (hasInstruments ? allInstrumentsMatched : true);
  const canConfirm = quantitiesCanConfirm
    && (usedInstruments.length === 0 || (allUsedInstrumentsAssessed && !hasUnrepairableInstrument));
  const knownNames = useMemo(() => [...new Set((detail?.quantityComparisons || []).map((item) => item.instrumentName).filter(Boolean))], [detail]);

  const comparisonKey = (item) => {
    if (!item) return "item-unknown";
    if (item.batchItemId) return `batchItem-${item.batchItemId}`;
    const isPart = isSparePartItemFn(item);
    return isPart
      ? `unexpected-part-${normalize(item.instrumentName || item.partName || "")}`
      : `unexpected-inst-${item.instrumentTypeId || 0}-${item.modelId || 0}-${normalize(item.instrumentName || "")}`;
  };

  const getEntryKey = (entry) => {
    if (!entry) return "entry-unknown";
    if (entry.batchItemId) return `batchItem-${entry.batchItemId}`;
    const isPart = isSparePartItemFn(entry);
    return isPart
      ? `unexpected-part-${normalize(entry.instrumentName || "")}`
      : `unexpected-inst-${entry.instrumentTypeId || 0}-${entry.modelId || 0}-${normalize(entry.instrumentName || "")}`;
  };

  const entriesFor = (item) => {
    const targetKey = comparisonKey(item);
    return (detail?.quantityEntries || []).filter((entry) => getEntryKey(entry) === targetKey);
  };

  // F-5: Build map batchItemId -> isSparePart từ detail.batchItems (source of truth)
  // vì quantityComparisons có thể thiếu 2 field này (data cũ chưa migrate)
  const sparePartMap = useMemo(() => {
    const map = new Map();
    (detail?.batchItems || []).forEach((bi) => {
      if (bi.batchItemId) {
        map.set(bi.batchItemId, {
          isSparePart: bi.isSparePart === true
            || Number(bi.sparePartId) > 0
            || Boolean(bi.partCode)
            || Boolean(bi.sparePartCode)
            || Boolean(bi.partCategory)
            || Boolean(bi.sparePartCategory),
          sparePartId: bi.sparePartId,
        });
      }
    });
    return map;
  }, [detail]);

  const draftContainsOnlySpareParts = containerDraft.items.length > 0
    && containerDraft.items.every(isSparePartItemFn);
  const draftInstrumentItems = containerDraft.items.filter((item) => !isSparePartItemFn(item));
  const draftSparePartItems = containerDraft.items.filter(isSparePartItemFn);

  // Nhóm danh sách sản phẩm theo Container
  const containerGroups = useMemo(() => {
    if (!detail) return [];

    const allEntries = detail.quantityEntries || [];
    const allComparisons = detail.quantityComparisons || [];

    const getCompKey = (c) => comparisonKey(c);

    // Lấy các container name độc nhất từ entries
    const existingContainers = [...new Set(allEntries.map((e) => e.containerName).filter(Boolean))];

    const groups = [];

    existingContainers.forEach((containerName) => {
      const containerEntries = allEntries.filter((e) => e.containerName === containerName);

      const prodKeys = [...new Set(containerEntries.map((e) => getEntryKey(e)))];

      const productsInContainer = prodKeys.map((pKey) => {
        const matchingComp = allComparisons.find((c) => getCompKey(c) === pKey);

        const prodEntries = containerEntries.filter((e) => getEntryKey(e) === pKey);

        const containerQty = prodEntries.reduce((sum, e) => sum + Number(e.quantity || 0), 0);

        if (matchingComp) {
          const isPart = matchingComp.isSparePart || isSparePartItemFn(matchingComp) || prodEntries.some(isSparePartItemFn);
          return {
            ...matchingComp,
            isSparePart: isPart,
            containerActualQuantity: containerQty,
            containerEntries: prodEntries,
          };
        } else {
          const sample = prodEntries[0];
          const isPart = isSparePartItemFn(sample) || prodEntries.some(isSparePartItemFn);
          return {
            batchItemId: sample?.batchItemId || null,
            instrumentTypeId: sample?.instrumentTypeId || null,
            instrumentTypeName: sample?.instrumentTypeName || "—",
            modelId: sample?.modelId || null,
            modelName: sample?.modelName || "—",
            instrumentName: sample?.instrumentName || sample?.modelName || "—",
            orderedQuantity: 0,
            actualQuantity: containerQty,
            containerActualQuantity: containerQty,
            difference: containerQty,
            status: "Excess",
            isSparePart: isPart,
            containerEntries: prodEntries,
          };
        }
      });

      const totalQty = containerEntries.reduce((sum, e) => sum + Number(e.quantity || 0), 0);

      groups.push({
        containerName,
        totalQuantity: totalQty,
        productCount: productsInContainer.length,
        products: productsInContainer,
        isPendingGroup: false,
      });
    });

    return groups;
  }, [detail]);

  const filteredContainerGroups = useMemo(() => {
    const q = normalize(productQuery);

    return containerGroups.map((group) => {
      const filteredProducts = group.products.filter((item) => {
        // Status filter
        if (statusFilter) {
          if (statusFilter === "Excess" && !["Excess", "Over"].includes(item.status)) return false;
          if (statusFilter !== "Excess" && item.status !== statusFilter) return false;
        }

        // Type filter
        if (typeFilter && item.instrumentTypeName !== typeFilter) return false;

        // Source filter
        if (sourceFilter === "in_po" && !item.batchItemId) return false;
        if (sourceFilter === "outside_po" && item.batchItemId) return false;

        // Text query
        if (q) {
          const containerNameMatch = normalize(group.containerName).includes(q);
          const nameMatch = normalize(item.instrumentName).includes(q);
          const modelMatch = normalize(item.modelName).includes(q);
          const typeMatch = normalize(item.instrumentTypeName).includes(q);

          const entryMatch = item.containerEntries.some(
            (e) => normalize(e.containerName).includes(q) || normalize(e.notes).includes(q)
          );

          if (!containerNameMatch && !nameMatch && !modelMatch && !typeMatch && !entryMatch) {
            return false;
          }
        }

        return true;
      });

      return {
        ...group,
        products: filteredProducts,
      };
    }).filter((group) => group.products.length > 0);
  }, [containerGroups, productQuery, statusFilter, typeFilter, sourceFilter]);

  const totalMatchingProducts = useMemo(() => {
    return filteredContainerGroups.reduce((sum, g) => sum + g.products.length, 0);
  }, [filteredContainerGroups]);

  const CONTAINER_PAGE_SIZE = 10;
  useEffect(() => {
    setContainerPage(1);
  }, [productQuery, statusFilter, typeFilter, sourceFilter]);

  const totalContainerPages = Math.ceil(filteredContainerGroups.length / CONTAINER_PAGE_SIZE) || 1;
  const paginatedContainerGroups = useMemo(() => {
    return filteredContainerGroups.slice(
      (containerPage - 1) * CONTAINER_PAGE_SIZE,
      containerPage * CONTAINER_PAGE_SIZE
    );
  }, [filteredContainerGroups, containerPage]);

  const hasActiveProductFilter = Boolean(productQuery || statusFilter || typeFilter || sourceFilter);

  const clearProductFilters = () => {
    setProductQuery("");
    setStatusFilter("");
    setTypeFilter("");
    setSourceFilter("");
  };

  const openCreateContainer = () => {
    setContainerDraft({
      containerName: "",
      receivedAt: currentLocalDateTime(),
      notes: "",
      items: [],
    });
    setContainerProductId("");
    setContainerProductSearch("");
    setShowContainerProductOptions(false);
    setContainerAddMode("po");
    setContainerUnexpectedForm({
      isSparePart: false,
      sparePartId: "",
      partName: "",
      instrumentTypeId: "",
      instrumentTypeName: "",
      modelId: "",
      modelName: "",
      instrumentName: "",
      quantity: 1,
      locationId: "",
    });
    setShowCreateContainer(true);
  };

  const addContainerProduct = async () => {
    if (!containerProductId || addQty < 1) return;
    const source = (detail?.quantityComparisons || []).find(
      (item) => Number(item.batchItemId) === Number(containerProductId)
    );
    if (!source) return;

    const isSparePart = isSparePartItemFn(source);
    const sourceSparePartId = source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null;
    const recommendedLocations = await warehouseLocationService.getOptions(detail.warehouseId, {
      modelId: isSparePart ? null : source.modelId,
      sparePartId: isSparePart ? sourceSparePartId : null,
    }).catch(() => []);
    const suggestedLocation = recommendedLocations.find((location) => location.isRecommended);
    const suggestedLocationId = suggestedLocation?.locationId || "";
    const suggestedLocationQuantity = Number(suggestedLocation?.matchingProductQuantity || 0);

    const draftedQty = containerDraft.items
      .filter((item) => !item.isUnexpected && Number(item.batchItemId) === Number(source.batchItemId))
      .reduce((sum, item) => sum + Number(item.quantity || 1), 0);
    const totalOrdered = Number(source.orderedQuantity ?? source.expectedQuantity ?? 0);
    const alreadyReceived = Number(source.actualQuantity || 0);
    const pendingQty = Math.max(0, totalOrdered - alreadyReceived - draftedQty);
    
    let containerAddQty = addQty;
    let unexpectedAddQty = 0;
    
    if (addQty > pendingQty) {
      containerAddQty = pendingQty;
      unexpectedAddQty = addQty - pendingQty;
    }

    setContainerDraft((current) => {
      let updatedItems = [...current.items];

      // Thêm sản phẩm thuộc PO
      if (containerAddQty > 0) {
        if (isSparePart) {
          const existing = updatedItems.find((item) => item.isSparePart === true
            && !item.isUnexpected
            && Number(item.batchItemId) === Number(source.batchItemId));
          if (existing) {
            updatedItems = updatedItems.map((item) => item.localId === existing.localId
              ? { ...item, quantity: Number(item.quantity || 0) + Number(containerAddQty) }
              : item);
          } else {
            updatedItems.push({
              localId: `${Date.now()}-${Math.random()}_po`,
              batchItemId: source.batchItemId,
              instrumentName: source.instrumentName || source.modelName,
              instrumentTypeName: source.instrumentTypeName,
              modelName: source.modelName,
              instrumentTypeId: source.instrumentTypeId,
              modelId: source.modelId,
              orderedQuantity: Number(source.orderedQuantity || 0),
              actualQuantity: Number(source.actualQuantity || 0),
              isSparePart: true,
              sparePartId: source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null,
              quantity: Number(containerAddQty),
              serialNumber: '',
              year: '',
              origin: '',
              locationId: suggestedLocationId,
              recommendedLocationId: suggestedLocationId,
              recommendedLocationQuantity: suggestedLocationQuantity,
              isUnexpected: false,
            });
          }
        } else {
          for (let i = 0; i < containerAddQty; i++) {
            updatedItems.push({
              localId: `${Date.now()}-${Math.random()}_po_${i}`,
              batchItemId: source.batchItemId,
              instrumentName: source.instrumentName || source.modelName,
              instrumentTypeName: source.instrumentTypeName,
              modelName: source.modelName,
              instrumentTypeId: source.instrumentTypeId,
              modelId: source.modelId,
              orderedQuantity: Number(source.orderedQuantity || 0),
              actualQuantity: Number(source.actualQuantity || 0),
              isSparePart: false,
              sparePartId: null,
              quantity: 1,
              serialNumber: '',
              year: '',
              origin: '',
              locationId: suggestedLocationId,
              recommendedLocationId: suggestedLocationId,
              recommendedLocationQuantity: suggestedLocationQuantity,
              isUnexpected: false,
            });
          }
        }
      }

      // Thêm sản phẩm vượt quá PO (ngoài PO) cùng vào container này
      if (unexpectedAddQty > 0) {
        if (isSparePart) {
          const existing = updatedItems.find((item) => item.isSparePart === true
            && item.isUnexpected === true
            && (item.sparePartId === (source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null)
                || item.instrumentName === (source.instrumentName || source.modelName)));
          if (existing) {
            updatedItems = updatedItems.map((item) => item.localId === existing.localId
              ? { ...item, quantity: Number(item.quantity || 0) + Number(unexpectedAddQty) }
              : item);
          } else {
            updatedItems.push({
              localId: `${Date.now()}-${Math.random()}_unexp`,
              batchItemId: null,
              originalBatchItemId: source.batchItemId,
              instrumentName: source.instrumentName || source.modelName,
              instrumentTypeName: source.instrumentTypeName,
              modelName: source.modelName,
              instrumentTypeId: source.instrumentTypeId || null,
              modelId: source.modelId || null,
              orderedQuantity: 0,
              actualQuantity: 0,
              isSparePart: true,
              sparePartId: source.sparePartId || sparePartMap.get(source.batchItemId)?.sparePartId || null,
              quantity: Number(unexpectedAddQty),
              serialNumber: '',
              year: '',
              origin: '',
              locationId: suggestedLocationId,
              recommendedLocationId: suggestedLocationId,
              recommendedLocationQuantity: suggestedLocationQuantity,
              isUnexpected: true,
              notes: 'Vượt quá số lượng PO',
            });
          }
        } else {
          for (let i = 0; i < unexpectedAddQty; i++) {
            updatedItems.push({
              localId: `${Date.now()}-${Math.random()}_unexp_${i}`,
              batchItemId: null,
              originalBatchItemId: source.batchItemId,
              instrumentName: source.instrumentName || source.modelName,
              instrumentTypeName: source.instrumentTypeName,
              modelName: source.modelName,
              instrumentTypeId: source.instrumentTypeId || null,
              modelId: source.modelId || null,
              orderedQuantity: 0,
              actualQuantity: 0,
              isSparePart: false,
              sparePartId: null,
              quantity: 1,
              serialNumber: '',
              year: '',
              origin: '',
              locationId: suggestedLocationId,
              recommendedLocationId: suggestedLocationId,
              recommendedLocationQuantity: suggestedLocationQuantity,
              isUnexpected: true,
              notes: 'Vượt quá số lượng PO',
            });
          }
        }
      }

      return { ...current, items: updatedItems };
    });
    
    setContainerProductId("");
    setContainerProductSearch("");
    setShowContainerProductOptions(false);
    setAddQty(1);
    
    setDraftPage(Math.ceil((containerDraft.items.length + addQty) / DRAFT_PAGE_SIZE) || 1);
  };

  const handleAddUnexpectedToContainer = async () => {
    const isPart = Boolean(containerUnexpectedForm.isSparePart);
    const qty = Math.max(1, Number(containerUnexpectedForm.quantity) || 1);
    const recommendationOptions = (containerUnexpectedForm.sparePartId || containerUnexpectedForm.modelId)
      ? await warehouseLocationService.getOptions(detail.warehouseId, {
          modelId: isPart ? null : containerUnexpectedForm.modelId,
          sparePartId: isPart ? containerUnexpectedForm.sparePartId : null,
        }).catch(() => [])
      : [];
    const suggestedLocation = recommendationOptions.find((location) => location.isRecommended);
    const suggestedLocationId = suggestedLocation?.locationId || "";
    const suggestedLocationQuantity = Number(suggestedLocation?.matchingProductQuantity || 0);

    if (isPart) {
      const partName = containerUnexpectedForm.partName?.trim();
      if (!partName) {
        setError("Vui lòng nhập hoặc chọn tên linh kiện ngoài PO.");
        return;
      }

      setContainerDraft((current) => {
        const existing = current.items.find((item) =>
          item.isSparePart === true &&
          item.isUnexpected === true &&
          ((containerUnexpectedForm.sparePartId && item.sparePartId === containerUnexpectedForm.sparePartId)
            || normalize(item.instrumentName) === normalize(partName))
        );

        let updatedItems = [...current.items];
        if (existing) {
          updatedItems = updatedItems.map((item) =>
            item.localId === existing.localId
              ? {
                  ...item,
                  quantity: Number(item.quantity || 0) + qty,
                }
              : item
          );
        } else {
          updatedItems.push({
            localId: `${Date.now()}-${Math.random()}_unexp_sp`,
            batchItemId: null,
            originalBatchItemId: null,
            instrumentName: partName,
            partName: partName,
            instrumentTypeName: "Linh kiện",
            modelName: partName,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: true,
            sparePartId: containerUnexpectedForm.sparePartId || null,
            quantity: qty,
            serialNumber: "",
            year: "",
            origin: "",
            locationId: suggestedLocationId,
            recommendedLocationId: suggestedLocationId,
            recommendedLocationQuantity: suggestedLocationQuantity,
            isUnexpected: true,
            notes: "Sản phẩm ngoài PO",
          });
        }
        return { ...current, items: updatedItems };
      });

      setContainerUnexpectedForm((prev) => ({
        ...prev,
        partName: "",
        sparePartId: "",
        quantity: 1,
      }));
      setError("");
    } else {
      const typeName = containerUnexpectedForm.instrumentTypeName?.trim();
      const modelName = containerUnexpectedForm.modelName?.trim();
      const instName = containerUnexpectedForm.instrumentName?.trim() || modelName;

      if (!typeName) {
        setError("Vui lòng chọn hoặc nhập loại đàn cho sản phẩm ngoài PO.");
        return;
      }
      if (!modelName) {
        setError("Vui lòng chọn hoặc nhập model cho sản phẩm ngoài PO.");
        return;
      }

      setContainerDraft((current) => {
        const newItems = [...current.items];
        for (let i = 0; i < qty; i++) {
          newItems.push({
            localId: `${Date.now()}-${Math.random()}_unexp_${i}`,
            batchItemId: null,
            originalBatchItemId: null,
            instrumentName: instName,
            instrumentTypeName: typeName,
            modelName: modelName,
            instrumentTypeId: containerUnexpectedForm.instrumentTypeId || null,
            modelId: containerUnexpectedForm.modelId || null,
            orderedQuantity: 0,
            actualQuantity: 0,
            isSparePart: false,
            sparePartId: null,
            quantity: 1,
            serialNumber: "",
            year: "",
            origin: "",
            locationId: suggestedLocationId,
            recommendedLocationId: suggestedLocationId,
            recommendedLocationQuantity: suggestedLocationQuantity,
            isUnexpected: true,
            notes: "Sản phẩm ngoài PO",
          });
        }
        return { ...current, items: newItems };
      });

      setContainerUnexpectedForm((prev) => ({
        ...prev,
        instrumentName: "",
        modelName: "",
        modelId: "",
        quantity: 1,
      }));
      setError("");
    }
  };

  const removeContainerItem = (localId) => {
    setContainerDraft((current) => {
      const newItems = current.items.filter((item) => item.localId !== localId);
      const newTotalPages = Math.ceil(newItems.length / DRAFT_PAGE_SIZE) || 1;
      if (draftPage > newTotalPages) setDraftPage(newTotalPages);
      return { ...current, items: newItems };
    });
  };

  const patchContainerItem = (localId, field, value) => {
    setContainerDraft((current) => ({
      ...current,
      items: current.items.map((item) =>
        item.localId === localId ? { ...item, [field]: value } : item
      ),
    }));
  };


  const sanitizeInt = (val) => {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    if (!str) return null;
    const num = parseInt(str, 10);
    return isNaN(num) || num <= 0 ? null : num;
  };

  const sanitizeYear = (val) => {
    if (val === null || val === undefined) return null;
    const str = String(val).trim();
    if (!str) return null;
    const num = parseInt(str, 10);
    return isNaN(num) || num < 1700 || num > 2100 ? null : num;
  };

  const sanitizeDate = (val) => {
    if (!val) return null;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d.toISOString();
  };

  const saveContainer = async (event) => {
    event.preventDefault();
    const containerName = containerDraft.containerName.trim();
    const selectedItems = containerDraft.items;

    if (!containerName) return setError("Vui lòng nhập mã hoặc tên container.");
    if (selectedItems.length === 0) return setError("Vui lòng nhập ít nhất một sản phẩm.");
    if (selectedItems.some((item) => !item.locationId)) return setError("Vui lòng chọn vị trí lưu kho cho tất cả sản phẩm và linh kiện trong container.");

    // Validate Serial Numbers for instruments
    const instItems = selectedItems.filter((item) => !isSparePartItemFn(item));
    const serialList = instItems
      .map((item) => item.serialNumber?.trim())
      .filter(Boolean);

    // 1. Kiểm tra trùng lặp trong chính container
    const lowerSerials = serialList.map((s) => s.toLowerCase());
    const duplicatesInDraft = serialList.filter(
      (s, idx) => lowerSerials.indexOf(s.toLowerCase()) !== idx
    );
    if (duplicatesInDraft.length > 0) {
      return setError(`Số serial "${[...new Set(duplicatesInDraft)].join(', ')}" bị trùng lặp trong container.`);
    }

    // 2. Kiểm tra trùng lặp với các sản phẩm đã có trong phiếu nhập kho này
    const existingInRecord = (detail?.instruments || [])
      .map((i) => i.serialNumber?.trim())
      .filter(Boolean);
    const conflictsWithExisting = serialList.filter((s) =>
      existingInRecord.some((exist) => exist.toLowerCase() === s.toLowerCase())
    );
    if (conflictsWithExisting.length > 0) {
      return setError(`Số serial "${[...new Set(conflictsWithExisting)].join(', ')}" đã tồn tại trong container khác của phiếu nhập này.`);
    }

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
      // 3. Kiểm tra với database (bảng Instruments và các ReceivingRecords khác)
      if (serialList.length > 0) {
        const valRes = await receivingService.validateSerials(receivingRecordId, {
          serialNumbers: serialList,
        });
        if (!valRes.isValid) {
          const msg = (valRes.errors && valRes.errors.length > 0)
            ? valRes.errors.join(". ")
            : `Số serial đã tồn tại trong hệ thống: ${(valRes.existingSerialsInDb || []).join(', ')}`;
          setLoading(false);
          return setError(msg);
        }
      }

      // 1. Lưu các sản phẩm thuộc PO (có batchItemId)
      const poItems = selectedItems.filter((item) => !item.isUnexpected && item.batchItemId);
      const poGrouped = poItems.reduce((acc, item) => {
        const key = item.batchItemId;
        if (!acc[key]) acc[key] = [];
        acc[key].push(item);
        return acc;
      }, {});

      for (const batchItemId of Object.keys(poGrouped)) {
        const groupItems = poGrouped[batchItemId];
        const isSparePart = Boolean(isSparePartItemFn(groupItems[0]));
        const rootLocationId = sanitizeInt(groupItems[0]?.locationId)
          || sanitizeInt(groupItems.find((i) => sanitizeInt(i.locationId))?.locationId);

        const payloadItems = isSparePart ? [] : groupItems.map((item) => ({
          serialNumber: item.serialNumber?.trim() || null,
          year: sanitizeYear(item.year),
          origin: item.origin?.trim() || null,
          locationId: sanitizeInt(item.locationId) || rootLocationId || null,
        }));

        const bId = sanitizeInt(batchItemId);
        if (!bId) continue;

        const payload = {
          batchItemId: bId,
          isSparePart: Boolean(isSparePart),
          sparePartId: isSparePart && groupItems[0]?.sparePartId ? sanitizeInt(groupItems[0].sparePartId) : null,
          instrumentTypeId: null,
          modelId: null,
          instrumentName: null,
          containerName,
          quantity: isSparePart
            ? groupItems.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || 1)), 0)
            : groupItems.length,
          items: payloadItems,
          receivedAt: sanitizeDate(containerDraft.receivedAt),
          notes: containerDraft.notes?.trim() || null,
          locationId: rootLocationId,
        };

        // eslint-disable-next-line no-console
        console.log("saveContainer PO payload:", payload);
        await receivingService.addQuantityEntry(receivingRecordId, payload);
      }

      // 2. Lưu các sản phẩm ngoài PO (vượt quá PO hoặc thêm ngoài PO)
      const unexpectedItems = selectedItems.filter((item) => item.isUnexpected || !item.batchItemId);
      const unexpGrouped = unexpectedItems.reduce((acc, item) => {
        const isPart = Boolean(isSparePartItemFn(item));
        const key = isPart
          ? `part_${item.sparePartId || item.instrumentName || item.partName || 'unnamed'}`
          : `inst_${item.instrumentTypeId || item.instrumentTypeName || ''}_${item.modelId || item.modelName || ''}_${item.instrumentName || item.modelName || ''}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(item);
        return acc;
      }, {});

      for (const key of Object.keys(unexpGrouped)) {
        const groupItems = unexpGrouped[key];
        const first = groupItems[0];
        const isPart = Boolean(isSparePartItemFn(first));
        const rootLocationId = sanitizeInt(first?.locationId)
          || sanitizeInt(groupItems.find((i) => sanitizeInt(i.locationId))?.locationId);

        const payloadItems = isPart ? [] : groupItems.map((item) => ({
          serialNumber: item.serialNumber?.trim() || null,
          year: sanitizeYear(item.year),
          origin: item.origin?.trim() || null,
          locationId: sanitizeInt(item.locationId) || rootLocationId || null,
        }));

        const typeId = !isPart ? sanitizeInt(first.instrumentTypeId) : null;
        let typeName = !isPart ? (first.instrumentTypeName?.trim() || null) : null;
        const modelId = !isPart ? sanitizeInt(first.modelId) : null;
        let modelName = !isPart ? (first.modelName?.trim() || null) : null;

        if (!isPart && !typeId && !typeName) {
          typeName = "Piano";
        }
        if (!isPart && !modelId && !modelName) {
          modelName = first.instrumentName?.trim() || "Standard";
        }

        const instName = !isPart
          ? (first.instrumentName?.trim() || modelName || typeName || "Nhạc cụ ngoài PO")
          : (first.instrumentName?.trim() || first.partName?.trim() || "Linh kiện ngoài PO");
        const partName = isPart ? (first.instrumentName?.trim() || first.partName?.trim() || "Linh kiện ngoài PO") : null;
        const sparePartId = isPart ? sanitizeInt(first.sparePartId) : null;

        const payload = {
          batchItemId: null,
          isSparePart: Boolean(isPart),
          sparePartId,
          partName,
          instrumentTypeId: typeId,
          instrumentTypeName: typeName,
          modelId,
          modelName,
          instrumentName: instName,
          containerName,
          quantity: isPart
            ? groupItems.reduce((sum, item) => sum + Math.max(1, Number(item.quantity || 1)), 0)
            : groupItems.length,
          items: payloadItems,
          receivedAt: sanitizeDate(containerDraft.receivedAt),
          notes: ["Sản phẩm ngoài PO", isPart ? "Linh kiện" : null, containerDraft.notes?.trim()].filter(Boolean).join("; ") || null,
          locationId: rootLocationId,
        };

        // eslint-disable-next-line no-console
        console.log("saveContainer unexpected payload:", payload);
        await receivingService.addQuantityEntry(receivingRecordId, payload);
      }

      const updated = await receivingService.getById(receivingRecordId);
      setDetail(updated);
      setShowCreateContainer(false);
      setContainerDraft({
        containerName: "",
        receivedAt: currentLocalDateTime(),
        notes: "",
        items: [],
      });
      setSuccessMessage(`Đã lưu container ${containerName} thành công.`);
    } catch (cause) {
      const apiMsg = cause.response?.data?.error?.message || apiErrorMessage(cause, "Không thể lưu container.");
      setError(`[Lưu container thất bại] ${apiMsg}`);
      // eslint-disable-next-line no-console
      console.error("saveContainer failed:", cause.response?.data || cause);
      if (cause.response?.data?.errors) {
        // eslint-disable-next-line no-console
        console.error("saveContainer validation errors:", cause.response.data.errors);
      }
    } finally {
      setLoading(false);
    }
  };

  const addQuantityEntry = async (item, groupContainerName = "") => {
    const key = `${comparisonKey(item)}__${groupContainerName}`;
    const draft = quantityDrafts[key] || {};
    const containerName = (draft.containerName || (groupContainerName !== "Sản phẩm PO chưa nhập kho" ? groupContainerName : "")).trim();
    if (!containerName || Number(draft.quantity) <= 0) return setError("Vui lòng nhập container và số lượng thực nhận lớn hơn 0.");
    setLoading(true); setError(""); setSuccessMessage("");
    try {
      const updated = await receivingService.addQuantityEntry(receivingRecordId, {
        batchItemId: item.batchItemId || null,
        instrumentTypeId: item.batchItemId ? null : item.instrumentTypeId,
        modelId: item.batchItemId ? null : item.modelId,
        instrumentName: item.batchItemId ? null : item.instrumentName,
        containerName: containerName, quantity: Number(draft.quantity), notes: draft.notes?.trim() || null,
      });
      setDetail(updated); setQuantityDrafts((current) => ({ ...current, [key]: {} }));
      setOpenFormItems((prev) => ({ ...prev, [key]: false }));
      setSuccessMessage(`Đã ghi nhận ${draft.quantity} cây từ ${containerName}.`);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể thêm đợt thực nhận.")); }
    finally { setLoading(false); }
  };


  const confirmQuantity = async () => {
    setLoading(true); setError(""); setSuccessMessage("");
    try {
      // F-5: Smart confirm - xử lý mixed PO
      const promises = [];
      const labels = [];

      // Gọi confirm cho từng nhóm đã đủ số lượng
      if (hasSpareParts && allSparePartsMatched) {
        promises.push(receivingService.confirmSpareParts(receivingRecordId));
        labels.push("linh kiện");
      }
      if (hasInstruments && allInstrumentsMatched) {
        promises.push(receivingService.confirmQuantity(receivingRecordId));
        labels.push("đàn");
      }

      if (promises.length === 0) {
        setError("Chưa có nhóm nào đủ số lượng để xác nhận.");
        return;
      }

      const results = await Promise.allSettled(promises);
      // Lấy response thành công cuối cùng để cập nhật detail
      const lastSuccess = results.filter((r) => r.status === "fulfilled").pop();
      if (lastSuccess) {
        setDetail(lastSuccess.value);
      }
      const failed = results.filter((r) => r.status === "rejected");
      if (failed.length === 0) {
        setSuccessMessage(`✅ Đã xác nhận hoàn tất: ${labels.join(" + ")}.`);
      } else if (failed.length < promises.length) {
        setSuccessMessage(`⚠️ Xác nhận một phần: ${labels.join(", ")}. Một số nhóm bị lỗi.`);
      } else {
        throw failed[0].reason;
      }
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể xác nhận phiếu nhập.")); }
    finally { setLoading(false); }
  };

  const reportDiscrepancy = async (event) => {
    event.preventDefault(); setLoading(true); setError("");
    try {
      await receivingService.reportQuantityDiscrepancy(receivingRecordId, discrepancyNotes);
      setShowDiscrepancy(false); setDiscrepancyNotes(""); setSuccessMessage("Đã gửi báo cáo sai lệch đến Business Owner."); await load();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể gửi báo cáo sai lệch.")); }
    finally { setLoading(false); }
  };

  const assignRepairTechnician = async () => {
    if (!selectedRepairTechnicianId) return setError("Vui lòng chọn Repair Technician.");
    setLoading(true); setError("");
    try {
      const updated = await receivingService.assignRepairTechnician(receivingRecordId, Number(selectedRepairTechnicianId));
      setDetail(updated);
      setSuccessMessage("Đã gửi yêu cầu đánh giá đàn cũ đến Repair Technician.");
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể phân công Repair Technician.")); }
    finally { setLoading(false); }
  };

  const assessUsedInstrument = async (instrumentId, isRepairable) => {
    setLoading(true); setError("");
    try {
      const updated = await receivingService.assessRepair(
        receivingRecordId,
        instrumentId,
        isRepairable,
        repairAssessmentNotes[instrumentId]?.trim() || null,
      );
      setDetail(updated);
      setSuccessMessage("Đã lưu kết quả đánh giá đàn cũ.");
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể lưu kết quả đánh giá.")); }
    finally { setLoading(false); }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        {/* Floating Toast Notifications */}
        {(successMessage || error) && (
          <div
            style={{
              position: "fixed",
              top: "24px",
              right: "24px",
              zIndex: 9999,
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              maxWidth: "420px",
              width: "calc(100% - 48px)",
              pointerEvents: "none",
            }}
          >
            {successMessage && (
              <div
                style={{
                  pointerEvents: "auto",
                  background: "#ffffff",
                  border: "1px solid #bbf7d0",
                  borderLeft: "5px solid #16a34a",
                  color: "#166534",
                  borderRadius: "12px",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  justify: "space-between",
                  gap: "12px",
                  fontSize: "14px",
                  fontWeight: "600",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)",
                  animation: "fadeInDown 0.3s ease-out",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <Check className="sbm-input-icon left" size={20} style={{ color: "#16a34a", flexShrink: 0, position: "static", transform: "none" }} />
                  <span style={{ lineHeight: "1.4" }}>{successMessage}</span>
                </div>
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    padding: "2px",
                    display: "flex",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                  onClick={() => setSuccessMessage("")}
                >
                  <X size={18} />
                </button>
              </div>
            )}

            {error && (
              <div
                style={{
                  pointerEvents: "auto",
                  background: "#ffffff",
                  border: "1px solid #fecaca",
                  borderLeft: "5px solid #dc2626",
                  color: "#991b1b",
                  borderRadius: "12px",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  justify: "space-between",
                  gap: "12px",
                  fontSize: "14px",
                  fontWeight: "600",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)",
                  animation: "fadeInDown 0.3s ease-out",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <X size={20} style={{ color: "#dc2626", flexShrink: 0 }} />
                  <span style={{ lineHeight: "1.4" }}>{error}</span>
                </div>
                <button
                  type="button"
                  style={{
                    background: "none",
                    border: "none",
                    color: "#64748b",
                    cursor: "pointer",
                    padding: "2px",
                    display: "flex",
                    alignItems: "center",
                    flexShrink: 0,
                  }}
                  onClick={() => setError("")}
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="sbm-container sbm-detail-page sbm-receiving-page">
          <div className="sbm-detail-page-header">
            <div>
              <button type="button" className="sbm-back-link" onClick={() => navigate("/supplier-batch-management?tab=receiving")}><ArrowLeft size={17} /> Quay lại danh sách phiếu nhập</button>
              <div className="sbm-detail-page-title"><ShieldCheck size={28} /><div><h1>Chi tiết phiếu nhập kho</h1><p>{detail ? `${detail.receivingCode} · PO ${detail.batchCode}` : "Receiving Record"}</p></div></div>
            </div>
            {isEditable && (
              <div className="sbm-receiving-header-actions">
                <button type="button" className="sbm-btn sbm-btn-primary" onClick={openCreateContainer}>
                  <Package size={17} /> Tạo container
                </button>
              </div>
            )}
          </div>
          {loading && !detail ? <div className="sbm-page-loading">Đang tải phiếu nhập...</div> : detail && <>
      <section className="sbm-detail-section"><div className="sbm-detail-grid"><div className="sbm-detail-field"><span>Trạng thái</span><strong><span className={`sbm-badge ${getReceivingStatusBadgeClass(detail.status)}`}>{formatReceivingStatus(detail.status)}</span></strong></div><div className="sbm-detail-field"><span>Ngày nhận</span><strong>{formatDate(detail.receivedDate)}</strong></div><div className="sbm-detail-field"><span>Nhà cung cấp</span><strong>{detail.supplierName || "—"}</strong></div><div className="sbm-detail-field"><span>Kho nhập</span><strong>{detail.warehouseName && detail.warehouseName !== "Main Piano Warehouse" ? detail.warehouseName : "PianoBeauty"}</strong></div></div></section>

      {usedInstruments.length > 0 && (
        <section className="sbm-detail-section">
          <div className="sbm-detail-section-heading">
            <div>
              <h2 className="sbm-section-title">Đánh giá khả năng sửa chữa đàn cũ</h2>
              <p className="sbm-section-help">Tất cả đàn cũ phải được Repair Technician đánh giá trước khi nhập kho hoặc báo cáo sai lệch.</p>
            </div>
            <button
              type="button"
              className="sbm-btn sbm-btn-outline"
              onClick={() => navigate(`/staff/used-piano-assessment?recordId=${receivingRecordId}`)}
            >
              Màn hình đánh giá KTV →
            </button>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: "12px", marginBottom: "16px", flexWrap: "wrap" }}>
            <label className="sbm-form-group" style={{ margin: 0, minWidth: "280px", maxWidth: "420px", flex: "1 1 auto" }}>
              <span>Repair Technician</span>
              <select
                className="sbm-input"
                value={selectedRepairTechnicianId}
                disabled={loading || isAssessmentActionDisabled || !["Draft", "Inspecting", "AwaitingRepairAssessment"].includes(detail?.status)}
                onChange={(event) => setSelectedRepairTechnicianId(event.target.value)}
              >
                <option value="">Chọn nhân viên sửa chữa</option>
                {repairTechnicians.map((user) => <option key={user.userId} value={user.userId}>{user.fullName || user.username}</option>)}
              </select>
            </label>
            <button
              type="button"
              className="sbm-btn sbm-btn-primary"
              disabled={!selectedRepairTechnicianId || loading || isAssessmentActionDisabled || !["Draft", "Inspecting"].includes(detail?.status)}
              onClick={assignRepairTechnician}
              style={{ minHeight: "42px", height: "42px", whiteSpace: "nowrap" }}
            >
              {allUsedInstrumentsAssessed && usedInstruments.length > 0
                ? "Đã hoàn tất đánh giá"
                : isAssessmentEvaluated
                ? "Đang đánh giá"
                : isAssessmentSent
                ? "Đã gửi yêu cầu đánh giá"
                : "Gửi yêu cầu đánh giá"}
            </button>
          </div>
          {detail.repairTechnicianUsername && <p className="sbm-section-help">Đã phân công: <b>{detail.repairTechnicianUsername}</b></p>}
          <div className="sbm-detail-table-wrapper">
            <table className="sbm-table">
              <thead>
                <tr>
                  <th style={{ width: "50px", textAlign: "center" }}>STT</th>
                  <th>Đàn</th>
                  <th>Serial</th>
                  <th>Kết quả đánh giá</th>
                  <th>Ghi chú</th>
                </tr>
              </thead>
              <tbody>
                {paginatedUsedInstruments.map((item, index) => (
                  <tr key={item.receivingInstrumentId}>
                    <td style={{ textAlign: "center", color: "#64748b", fontWeight: "600" }}>
                      {((usedPage - 1) * usedPageSize) + index + 1}
                    </td>
                    <td><b>{item.modelName || item.instrumentTypeName}</b></td>
                    <td>{item.serialNumber || "—"}</td>
                    <td>
                      <span className={`sbm-badge ${item.repairAssessmentStatus === "Repairable" ? "sbm-badge-green" : item.repairAssessmentStatus === "Unrepairable" ? "sbm-badge-red" : "sbm-badge-gray"}`}>
                        {item.repairAssessmentStatus === "Repairable" ? "Có thể sửa" : item.repairAssessmentStatus === "Unrepairable" ? "Không thể sửa" : "Chờ đánh giá"}
                      </span>
                    </td>
                    <td>{item.repairAssessmentNotes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: '#faf5ff', borderTop: '1px solid #edf2f7', flexWrap: 'wrap', gap: '8px' }}>
              <div style={{ fontSize: '13px', color: '#64748b' }}>
                Hiển thị {usedInstruments.length === 0 ? 0 : ((usedPage - 1) * usedPageSize) + 1} - {Math.min(usedPage * usedPageSize, usedInstruments.length)} trên tổng số {usedInstruments.length} đàn cũ
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-sm sbm-btn-outline"
                  disabled={usedPage <= 1}
                  onClick={() => setUsedPage((p) => Math.max(1, p - 1))}
                >
                  Trước
                </button>
                {Array.from({ length: totalUsedPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`sbm-btn sbm-btn-sm ${pageNum === usedPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                    onClick={() => setUsedPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  className="sbm-btn sbm-btn-sm sbm-btn-outline"
                  disabled={usedPage >= totalUsedPages}
                  onClick={() => setUsedPage((p) => Math.min(totalUsedPages, p + 1))}
                >
                  Sau
                </button>
              </div>
            </div>
          </div>
          {!allUsedInstrumentsAssessed && <p className="sbm-section-help" style={{ color: "#b45309" }}>Đang chờ đánh giá đầy đủ {usedInstruments.length} đàn cũ.</p>}
          {allUsedInstrumentsAssessed && hasUnrepairableInstrument && <p className="sbm-section-help" style={{ color: "#b91c1c" }}>Có đàn không thể sửa chữa. Staff phải gửi báo cáo sai lệch đến Business Owner.</p>}
        </section>
      )}





      {isSparePartOnly && isEditable && (
        <section className="sbm-detail-section">
          <div className="sbm-detail-section-heading" style={{ marginBottom: "12px" }}>
            <h2 className="sbm-section-title">📦 Nhập kho linh kiện</h2>
            <p className="sbm-section-help">
              Phiếu này chỉ chứa linh kiện. Nhập số lượng theo container — không cần Serial.
            </p>
          </div>
          <SparePartReceivingView
            receivingId={Number(receivingRecordId)}
            detail={detail}
            onCompleted={(fullReload) => {
              load();
              if (fullReload) setSuccessMessage("✅ Đã hoàn tất nhập kho cho tất cả linh kiện.");
            }}
            onError={(msg) => setError(msg)}
          />
        </section>
      )}

      <section className="sbm-detail-section sbm-receiving-products">
        <div className="sbm-detail-section-heading" style={{ marginBottom: "16px" }}>
          <div>
            <h2 className="sbm-section-title" style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <span>Danh sách container đã nhận</span>
              <span className="sbm-badge sbm-badge-purple">
                {containerGroups.length} container · {totalMatchingProducts} sản phẩm
              </span>
            </h2>
            <p className="sbm-section-help">Mở từng container để xem, chỉnh sửa hoặc xóa các sản phẩm thực nhận trong chuyến hàng đó.</p>
          </div>
        </div>

        {isEditable && (
          <div className="sbm-discrepancy-action-row">
            <button type="button" className="sbm-btn sbm-btn-danger" disabled={(allMatched && !hasUnrepairableInstrument) || !allUsedInstrumentsAssessed || loading} onClick={() => setShowDiscrepancy(true)}>
              Báo cáo sai lệch
            </button>
          </div>
        )}

        <div className="sbm-receiving-overview">
          <button
            type="button"
            className="sbm-receiving-overview-head"
            onClick={() => setShowPoComparison((current) => !current)}
            aria-expanded={showPoComparison}
          >
            <div>
              <strong>Đối chiếu tổng theo PO</strong>
              <span>{showPoComparison ? "Bấm để thu gọn danh sách." : "Bấm để xem danh sách sản phẩm và phân bổ theo container."}</span>
            </div>
            <div className="sbm-overview-head-right">
              <div className="sbm-overview-totals">
                <span>PO: <b>{(detail.quantityComparisons || []).reduce((sum, item) => sum + Number(item.orderedQuantity || 0), 0)}</b></span>
                <span>Thực nhận: <b>{(detail.quantityEntries || []).reduce((sum, entry) => sum + Number(entry.quantity || 0), 0)}</b></span>
              </div>
              <ChevronDown className={`sbm-overview-chevron ${showPoComparison ? "is-open" : ""}`} size={20} />
            </div>
          </button>
          {showPoComparison && <div className="sbm-overview-table">
            <div className="sbm-overview-row sbm-overview-row-head"><span>Sản phẩm</span><span>Phân bổ theo container</span><span>PO</span><span>Đã nhận</span><span>Kết quả</span></div>
            {(detail.quantityComparisons || []).map((item) => {
              const itemEntries = entriesFor(item);
              const byContainer = itemEntries.reduce((groups, entry) => {
                groups[entry.containerName] = (groups[entry.containerName] || 0) + Number(entry.quantity || 0);
                return groups;
              }, {});
              const isUnexpected = !item.batchItemId;
              const isPart = isSparePartItemFn(item);
              return (
                <div className={`sbm-overview-row status-${item.status?.toLowerCase()}`} key={comparisonKey(item)}>
                  <div className="sbm-overview-product">
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <strong>{item.instrumentName || item.modelName}</strong>
                      {isUnexpected && (
                        <span className="sbm-badge sbm-badge-red" style={{ fontSize: "10px", padding: "1px 6px" }}>
                          Ngoài PO
                        </span>
                      )}
                      {isPart && (
                        <span className="sbm-badge" style={{ background: "#fef3c7", color: "#92400e", fontSize: "10px", padding: "1px 6px", border: "1px solid #fde68a" }}>
                          Linh kiện
                        </span>
                      )}
                    </div>
                    <small>
                      {isPart ? (item.sparePartCategory || "Linh kiện") : `${item.instrumentTypeName || "—"} · ${item.modelName || "—"}`}
                    </small>
                  </div>
                  <div className="sbm-container-distribution">
                    {Object.keys(byContainer).length === 0
                      ? <span className="sbm-no-container-chip">Chưa có container</span>
                      : Object.entries(byContainer).map(([name, quantity]) => <span className="sbm-container-chip" key={name}>{name}: <b>{quantity}</b></span>)}
                  </div>
                  <strong>{item.orderedQuantity}</strong>
                  <strong>{item.actualQuantity}</strong>
                  <span className={`sbm-comparison sbm-comparison-${item.status?.toLowerCase()}`}>
                    {item.status === "Matched" ? "Đủ" : item.status === "Short" ? `Thiếu ${Math.abs(item.difference)}` : `Dư ${item.difference}`}
                  </span>
                </div>
              );
            })}
          </div>}
        </div>

        {/* Filter bar */}
        <div className="sbm-filter-bar">
          <div className="sbm-filter-grid">
            <div className="sbm-filter-item" style={{ gridColumn: "span 2" }}>
              <label>Tìm kiếm sản phẩm / lô nhận</label>
              <div className="sbm-input-wrapper">
                <Search className="sbm-input-icon left" size={18} />
                <input
                  type="text"
                  placeholder="Tìm container, tên đàn, model, loại đàn, ghi chú..."
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                />
                {productQuery && (
                  <button
                    type="button"
                    style={{
                      position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)",
                      background: "none", border: "none", cursor: "pointer", color: "#64748b"
                    }}
                    onClick={() => setProductQuery("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Trạng thái nhận</label>
              <div className="sbm-input-wrapper">
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">Tất cả trạng thái</option>
                  <option value="Matched">Đã đủ (Matched)</option>
                  <option value="Short">Thiếu hàng (Short)</option>
                  <option value="Excess">Dư hàng (Excess)</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Loại đàn</label>
              <div className="sbm-input-wrapper">
                <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                  <option value="">Tất cả loại đàn</option>
                  {types.map((t) => (
                    <option key={t.instrumentTypeId} value={t.typeName}>{t.typeName}</option>
                  ))}
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Nguồn sản phẩm</label>
              <div className="sbm-input-wrapper">
                <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
                  <option value="">Tất cả nguồn</option>
                  <option value="in_po">Trong PO</option>
                  <option value="outside_po">Ngoài PO</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>
          </div>

          <div className="sbm-filter-footer">
            <button
              type="button"
              className="sbm-btn sbm-btn-outline sbm-btn-sm sbm-reset-filter-btn"
              onClick={clearProductFilters}
            >
              <RotateCcw size={15} /> Xóa bộ lọc
            </button>
          </div>
        </div>

        {/* Container Groups */}
        <div className="sbm-container-groups-list">
          {showCreateContainer ? (
            <section className="sbm-detail-section sbm-create-container-section sbm-create-container-inline">
              <form onSubmit={saveContainer}>
                <div className="sbm-create-container-heading">
                  <div>
                    <span className="sbm-create-container-eyebrow">GHI NHẬN HÀNG ĐẾN</span>
                    <h2 className="sbm-section-title"><Package size={20} /> Tạo container mới</h2>
                    <p className="sbm-section-help">Nhập số lượng từng sản phẩm thực tế nằm trong container này.</p>
                  </div>
                  <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" onClick={() => setShowCreateContainer(false)}><X size={15} /> Đóng</button>
                </div>

                <div className="sbm-create-container-meta">
                  <label className="sbm-form-group">
                    <span className="sbm-field-label">Mã / tên container *</span>
                    <input className="sbm-input" required placeholder="VD: Container A, CONT-001..." value={containerDraft.containerName} onChange={(event) => setContainerDraft((current) => ({ ...current, containerName: event.target.value }))} />
                  </label>
                  <label className="sbm-form-group">
                    <span className="sbm-field-label">Thời điểm nhận *</span>
                    <input className="sbm-input" type="datetime-local" required value={containerDraft.receivedAt} onChange={(event) => setContainerDraft((current) => ({ ...current, receivedAt: event.target.value }))} />
                  </label>
                  <label className="sbm-form-group sbm-create-container-note">
                    <span className="sbm-field-label">Ghi chú chung</span>
                    <input className="sbm-input" placeholder="Tình trạng niêm phong, vị trí dỡ hàng..." value={containerDraft.notes} onChange={(event) => setContainerDraft((current) => ({ ...current, notes: event.target.value }))} />
                  </label>
                </div>

                {/* Chế độ thêm sản phẩm vào container */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px", borderBottom: "1px solid #e2e8f0", paddingBottom: "12px" }}>
                  <button
                    type="button"
                    className={`sbm-btn ${containerAddMode === "po" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                    style={{ fontSize: "13px", height: "36px", padding: "0 16px" }}
                    onClick={() => {
                      setContainerAddMode("po");
                      setError("");
                    }}
                  >
                    <Package size={15} /> Thêm sản phẩm trong PO
                  </button>
                  <button
                    type="button"
                    className={`sbm-btn ${containerAddMode === "unexpected" ? "sbm-btn-danger" : "sbm-btn-outline"}`}
                    style={{ fontSize: "13px", height: "36px", padding: "0 16px" }}
                    onClick={() => {
                      setContainerAddMode("unexpected");
                      setError("");
                    }}
                  >
                    <PlusCircle size={15} /> Thêm sản phẩm ngoài PO
                  </button>
                </div>

                {containerAddMode === "po" ? (
                  <div className="sbm-container-product-picker">
                    <label className="sbm-form-group">
                      <span className="sbm-field-label">Chọn sản phẩm trong PO</span>
                      <div className="sbm-searchable-product-select">
                        <Search size={17} />
                        <input className="sbm-input" placeholder="Tìm theo mã, tên đàn hoặc linh kiện..." value={containerProductSearch} onFocus={() => setShowContainerProductOptions(true)} onChange={(event) => { setContainerProductSearch(event.target.value); setContainerProductId(""); setShowContainerProductOptions(true); }} />
                        {containerProductSearch && <button type="button" className="sbm-searchable-product-clear" title="Xóa tiêu chí tìm kiếm" aria-label="Xóa tiêu chí tìm kiếm" onClick={() => { setContainerProductSearch(""); setContainerProductId(""); setShowContainerProductOptions(true); }}><X size={16} /></button>}
                        {showContainerProductOptions && <div className="sbm-searchable-product-options">
                          {(() => {
                            const availableOptions = (detail.quantityComparisons || [])
                              .map((item) => {
                                const draftedQty = containerDraft.items
                                  .filter((selected) => Number(selected.batchItemId) === Number(item.batchItemId))
                                  .reduce((sum, selected) => sum + Number(selected.quantity || 1), 0);
                                const totalOrdered = Number(item.orderedQuantity ?? item.expectedQuantity ?? 0);
                                const remaining = Math.max(0, totalOrdered - Number(item.actualQuantity || 0) - draftedQty);
                                const batchItem = (detail.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId));
                                const isSparePart = isSparePartItemFn(item);
                                const sparePartId = item.sparePartId || batchItem?.sparePartId;
                                const sparePart = spareParts.find((part) => Number(part.sparePartId) === Number(sparePartId));
                                const partCode = item.sparePartCode || batchItem?.sparePartCode || sparePart?.partCode || batchItem?.partCode;
                                const displayName = sparePart?.partName || item.instrumentName || item.modelName || 'Chưa có tên';
                                const selectedLabel = isSparePart ? `${partCode || 'Chưa có mã'} — ${displayName}` : `${displayName} — ${item.instrumentTypeName} / ${item.modelName}`;
                                return { item, remaining, isSparePart, partCode, displayName, selectedLabel };
                              })
                              .filter(({ item, remaining, partCode, displayName }) => {
                                if (!item.batchItemId || remaining <= 0) return false;
                                const searchText = normalize(`${partCode || ''} ${displayName} ${item.instrumentTypeName || ''} ${item.modelName || ''}`);
                                return searchText.includes(normalize(containerProductSearch));
                              });

                            if (availableOptions.length === 0) {
                              return (
                                <div style={{ padding: '10px 14px', color: 'var(--text-muted, #6c757d)', fontSize: '13px' }}>
                                  Không có sản phẩm nào khả dụng trong PO
                                </div>
                              );
                            }

                            return availableOptions.map(({ item, remaining, isSparePart, partCode, displayName, selectedLabel }) => (
                              <button
                                type="button"
                                key={item.batchItemId}
                                onClick={() => {
                                  setContainerProductId(String(item.batchItemId));
                                  setContainerProductSearch(selectedLabel);
                                  setShowContainerProductOptions(false);
                                }}
                              >
                                <strong>{isSparePart ? `${partCode || 'Chưa có mã'} · ${displayName}` : displayName}</strong>
                                <span>{isSparePart ? `Linh kiện · Còn thiếu ${remaining}` : `${item.instrumentTypeName} · Model ${item.modelName} · Còn thiếu ${remaining}`}</span>
                              </button>
                            ));
                          })()}
                        </div>}
                      </div>
                    </label>
                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}><input type="number" min="1" max="100" className="sbm-input" style={{ width: "60px", padding: "0 8px", textAlign: "center" }} value={addQty} onChange={(e) => setAddQty(Number(e.target.value) || 1)} title="Số lượng muốn thêm" /><button type="button" className="sbm-btn sbm-btn-outline" disabled={!containerProductId} onClick={addContainerProduct}><PlusCircle size={16} /> Thêm</button></div>
                  </div>
                ) : (
                  <div
                    className="sbm-unexpected-picker-card"
                    style={{
                      background: "#fffaf9",
                      border: "1px dashed #f87171",
                      borderRadius: "10px",
                      padding: "16px 18px",
                      marginBottom: "16px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="sbm-badge sbm-badge-red" style={{ fontWeight: "700", padding: "4px 10px", fontSize: "12px" }}>
                          Sản phẩm ngoài PO
                        </span>
                        <span style={{ fontSize: "13px", color: "#64748b" }}>
                          Thêm trực tiếp sản phẩm ngoài PO vào container này.
                        </span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                        <span style={{ fontSize: "13px", fontWeight: "600", color: "#334155" }}>Phân loại:</span>
                        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "600", color: !containerUnexpectedForm.isSparePart ? "#dc2626" : "#475569" }}>
                          <input
                            type="radio"
                            name="container_unexp_type"
                            checked={!containerUnexpectedForm.isSparePart}
                            onChange={() => setContainerUnexpectedForm((prev) => ({ ...prev, isSparePart: false }))}
                          />
                          Nhạc cụ
                        </label>
                        <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "600", color: containerUnexpectedForm.isSparePart ? "#dc2626" : "#475569" }}>
                          <input
                            type="radio"
                            name="container_unexp_type"
                            checked={containerUnexpectedForm.isSparePart}
                            onChange={() => setContainerUnexpectedForm((prev) => ({ ...prev, isSparePart: true }))}
                          />
                          Linh kiện
                        </label>
                      </div>
                    </div>

                    {!containerUnexpectedForm.isSparePart ? (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr)) 100px auto", gap: "12px", alignItems: "flex-end" }}>
                        <ReceivingAutocompleteField
                          label="Loại đàn *"
                          value={containerUnexpectedForm.instrumentTypeName || ""}
                          options={types.map((t) => ({ id: t.instrumentTypeId, label: t.typeName, value: t }))}
                          placeholder="Chọn / gõ loại đàn..."
                          onInput={(val) => {
                            const exact = types.find((t) => normalize(t.typeName) === normalize(val));
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              instrumentTypeName: val,
                              instrumentTypeId: exact?.instrumentTypeId || "",
                              modelName: "",
                              modelId: "",
                            }));
                          }}
                          onSelect={(opt) => {
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              instrumentTypeName: opt.label,
                              instrumentTypeId: opt.id,
                              modelName: "",
                              modelId: "",
                            }));
                          }}
                        />

                        <ReceivingAutocompleteField
                          label="Model *"
                          value={containerUnexpectedForm.modelName || ""}
                          options={models
                            .filter((m) => !containerUnexpectedForm.instrumentTypeId || Number(m.instrumentTypeId) === Number(containerUnexpectedForm.instrumentTypeId))
                            .map((m) => ({ id: m.modelId, label: m.modelName, meta: m.brand?.brandName, value: m }))}
                          placeholder="Chọn / gõ model..."
                          onInput={(val) => {
                            const availableModels = models.filter((m) => !containerUnexpectedForm.instrumentTypeId || Number(m.instrumentTypeId) === Number(containerUnexpectedForm.instrumentTypeId));
                            const exact = availableModels.find((m) => normalize(m.modelName) === normalize(val));
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              modelName: val,
                              modelId: exact?.modelId || "",
                              instrumentName: prev.instrumentName || val,
                            }));
                          }}
                          onSelect={(opt) => {
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              modelName: opt.label,
                              modelId: opt.id,
                              instrumentName: prev.instrumentName || opt.label,
                            }));
                          }}
                        />

                        <ReceivingAutocompleteField
                          label="Tên đàn"
                          value={containerUnexpectedForm.instrumentName || ""}
                          options={knownNames.map((n) => ({ id: n, label: n }))}
                          placeholder="Tên đàn (mặc định theo model)..."
                          onInput={(val) => setContainerUnexpectedForm((prev) => ({ ...prev, instrumentName: val }))}
                          onSelect={(opt) => setContainerUnexpectedForm((prev) => ({ ...prev, instrumentName: opt.label }))}
                        />

                        <div className="sbm-form-group" style={{ marginBottom: 0 }}>
                          <span className="sbm-field-label">Số lượng *</span>
                          <input
                            type="number"
                            min="1"
                            max="100"
                            className="sbm-input"
                            value={containerUnexpectedForm.quantity}
                            onChange={(e) => setContainerUnexpectedForm((prev) => ({ ...prev, quantity: Math.max(1, Number(e.target.value) || 1) }))}
                            style={{ textAlign: "center" }}
                          />
                        </div>

                        <div style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-danger"
                            style={{ height: "40px", whiteSpace: "nowrap" }}
                            onClick={handleAddUnexpectedToContainer}
                          >
                            <PlusCircle size={16} /> Thêm vào container
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "grid", gridTemplateColumns: "minmax(240px, 2fr) 120px auto", gap: "12px", alignItems: "flex-end" }}>
                        <ReceivingAutocompleteField
                          label="Tên linh kiện *"
                          value={containerUnexpectedForm.partName || ""}
                          options={spareParts.map((sp) => ({ id: sp.sparePartId, label: sp.partName, value: sp }))}
                          placeholder="Chọn hoặc gõ tên linh kiện..."
                          onInput={(val) => {
                            const exact = spareParts.find((sp) => normalize(sp.partName) === normalize(val));
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              partName: val,
                              sparePartId: exact?.sparePartId || "",
                            }));
                          }}
                          onSelect={(opt) => {
                            setContainerUnexpectedForm((prev) => ({
                              ...prev,
                              partName: opt.label,
                              sparePartId: opt.id,
                            }));
                          }}
                        />

                        <div className="sbm-form-group" style={{ marginBottom: 0 }}>
                          <span className="sbm-field-label">Số lượng *</span>
                          <input
                            type="number"
                            min="1"
                            max="1000"
                            className="sbm-input"
                            value={containerUnexpectedForm.quantity}
                            onChange={(e) => setContainerUnexpectedForm((prev) => ({ ...prev, quantity: Math.max(1, Number(e.target.value) || 1) }))}
                            style={{ textAlign: "center" }}
                          />
                        </div>

                        <div style={{ marginBottom: 0 }}>
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-danger"
                            style={{ height: "40px", whiteSpace: "nowrap" }}
                            onClick={handleAddUnexpectedToContainer}
                          >
                            <PlusCircle size={16} /> Thêm vào container
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {containerDraft.items.length === 0 && <div className="sbm-container-picker-empty">Chưa chọn sản phẩm nào cho container.</div>}

                {draftInstrumentItems.length > 0 && <div className="sbm-container-item-editor sbm-container-draft-editor" style={{ overflowX: "auto" }}>
                  <div className="sbm-detail-section-heading"><h3 className="sbm-section-title">Danh sách sản phẩm</h3><span className="sbm-badge sbm-badge-purple">{draftInstrumentItems.length} sản phẩm</span></div>
                  <div className="sbm-container-item-row sbm-container-item-head" style={{ gridTemplateColumns: 'minmax(180px, 1.5fr) minmax(130px, 1fr) minmax(80px, 0.7fr) minmax(100px, 1fr) minmax(150px, 1fr) 40px', minWidth: '850px' }}>
                    <span>Sản phẩm</span><span>Serial Number</span><span>Năm SX</span><span>Xuất xứ</span><span>Vị trí lưu kho</span><span></span>
                  </div>
                  {draftInstrumentItems.map((item) => {
                    const trimmedSerial = item.serialNumber?.trim()?.toLowerCase();
                    const isDupInDraft = Boolean(
                      trimmedSerial &&
                      draftInstrumentItems.filter((o) => o.serialNumber?.trim()?.toLowerCase() === trimmedSerial).length > 1
                    );
                    const isDupInDetail = Boolean(
                      trimmedSerial &&
                      (detail?.instruments || []).some((i) => i.serialNumber?.trim()?.toLowerCase() === trimmedSerial)
                    );
                    const hasSerialConflict = isDupInDraft || isDupInDetail;

                    return (
                      <div className={`sbm-container-item-row has-value ${item.isUnexpected ? 'is-unexpected' : ''}`} key={item.localId} style={{ gridTemplateColumns: 'minmax(180px, 1.5fr) minmax(130px, 1fr) minmax(80px, 0.7fr) minmax(100px, 1fr) minmax(150px, 1fr) 40px', minWidth: '850px' }}>
                        <div className="sbm-container-item-name">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            <strong>{item.instrumentName}</strong>
                            {item.isUnexpected && (
                              <span className="sbm-badge sbm-badge-red" style={{ fontSize: '11px', padding: '2px 8px', fontWeight: '600' }}>
                                Sản phẩm ngoài PO
                              </span>
                            )}
                          </div>
                          <small>{item.instrumentTypeName} · Model {item.modelName}</small>
                        </div>
                        <div style={{ position: "relative", width: "100%" }}>
                          <input
                            className="sbm-input"
                            type="text"
                            placeholder="Serial"
                            value={item.serialNumber}
                            style={hasSerialConflict ? { borderColor: "#ef4444", background: "#fef2f2" } : undefined}
                            title={
                              isDupInDraft
                                ? "Số serial bị trùng trong container này"
                                : isDupInDetail
                                ? "Số serial đã tồn tại trong container khác của phiếu"
                                : undefined
                            }
                            onChange={(event) => patchContainerItem(item.localId, 'serialNumber', event.target.value)}
                          />
                          {hasSerialConflict && (
                            <span style={{ color: "#ef4444", fontSize: "10px", fontWeight: "600", display: "block", marginTop: "2px" }}>
                              {isDupInDraft ? "Trùng trong container" : "Đã có trong phiếu"}
                            </span>
                          )}
                        </div>
                        <input className="sbm-input" type="number" placeholder="Năm" value={item.year} onChange={(event) => patchContainerItem(item.localId, 'year', event.target.value)} />
                        <input className="sbm-input" type="text" placeholder="Xuất xứ" value={item.origin} onChange={(event) => patchContainerItem(item.localId, 'origin', event.target.value)} />
                        <StorageLocationPicker type="Instrument" value={item.locationId} recommendedLocationId={item.recommendedLocationId} recommendedQuantity={item.recommendedLocationQuantity} locations={warehouseLocations.filter(isInstrumentZone).sort((a, b) => Number(b.locationId === item.recommendedLocationId) - Number(a.locationId === item.recommendedLocationId))} onOpen={() => setInstrumentLocationPicker({ localId: item.localId, currentLocationId: item.locationId, recommendedLocationId: item.recommendedLocationId, recommendedQuantity: item.recommendedLocationQuantity, instrumentName: item.instrumentName, modelName: item.modelName })} />
                        <button type="button" className="sbm-icon-button sbm-icon-button-danger" onClick={() => removeContainerItem(item.localId)} title="Bỏ sản phẩm khỏi container"><X size={16} /></button>
                      </div>
                    );
                  })}
                </div>}

                {draftSparePartItems.length > 0 && <div className="sbm-container-item-editor sbm-container-draft-editor" style={{ overflowX: "auto" }}>
                  <div className="sbm-detail-section-heading"><h3 className="sbm-section-title" style={{ color: "#0e7c66" }}>Danh sách linh kiện</h3><span className="sbm-badge" style={{ background: "#dcfce7", color: "#0e7c66", border: "1px solid #bbf7d0" }}>{draftSparePartItems.length} dòng · {draftSparePartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} linh kiện</span></div>
                  <div className="sbm-container-item-row sbm-container-item-head" style={{ gridTemplateColumns: 'minmax(130px, .7fr) minmax(140px, .9fr) minmax(200px, 1.2fr) minmax(90px, .4fr) minmax(180px, 1fr) 40px', minWidth: '850px' }}><span>Mã linh kiện</span><span>Loại / Danh mục</span><span>Tên linh kiện</span><span>Số lượng</span><span>Vị trí lưu kho</span><span></span></div>
                  {draftSparePartItems.map((item) => {
                    const batchItem = (detail.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId));
                    const sparePartId = item.sparePartId || batchItem?.sparePartId;
                    const sparePart = spareParts.find((part) => Number(part.sparePartId) === Number(sparePartId)) || spareParts.find((part) => normalize(part.partName) === normalize(item.instrumentName));
                    return <div className={`sbm-container-item-row has-value ${item.isUnexpected ? 'is-unexpected' : ''}`} key={item.localId} style={{ gridTemplateColumns: 'minmax(130px, .7fr) minmax(140px, .9fr) minmax(200px, 1.2fr) minmax(90px, .4fr) minmax(180px, 1fr) 40px', minWidth: '850px' }}>
                      <strong className="sbm-id-badge">{batchItem?.sparePartCode || sparePart?.partCode || "—"}</strong>
                      <span>{sparePart?.category || "Linh kiện"}</span>
                      <div className="sbm-container-item-name">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                          <strong>{sparePart?.partName || item.instrumentName}</strong>
                          {item.isUnexpected && (
                            <span className="sbm-badge sbm-badge-red" style={{ fontSize: '11px', padding: '2px 8px', fontWeight: '600' }}>
                              Sản phẩm ngoài PO
                            </span>
                          )}
                        </div>
                      </div>
                      <strong>{Number(item.quantity || 0)}</strong>
                      <StorageLocationPicker type="SparePart" value={item.locationId} recommendedLocationId={item.recommendedLocationId} recommendedQuantity={item.recommendedLocationQuantity} locations={warehouseLocations.filter(isSparePartStorageLocation).sort((a, b) => Number(b.locationId === item.recommendedLocationId) - Number(a.locationId === item.recommendedLocationId) || a.locationCode.localeCompare(b.locationCode, "vi"))} onOpen={() => setSparePartLocationPicker({ localId: item.localId, currentLocationId: item.locationId, recommendedLocationId: item.recommendedLocationId, recommendedQuantity: item.recommendedLocationQuantity, partName: sparePart?.partName || item.instrumentName, partCode: batchItem?.sparePartCode || sparePart?.partCode || "—" })} />
                      <button type="button" className="sbm-icon-button sbm-icon-button-danger" onClick={() => removeContainerItem(item.localId)} title="Bỏ linh kiện khỏi container"><X size={16} /></button>
                    </div>;
                  })}
                </div>}

                <div className="sbm-create-container-footer">
                  <div><span>Tổng sản phẩm trong container</span><strong>{draftInstrumentItems.length + draftSparePartItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} sản phẩm</strong></div>
                  <div className="sbm-create-container-actions">
                    <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setShowCreateContainer(false)}>Hủy</button>
                    <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}><Save size={16} /> {loading ? "Đang lưu..." : "Lưu container"}</button>
                  </div>
                </div>
              </form>
            </section>
          ) : null}
          {filteredContainerGroups.length === 0 ? (!showCreateContainer && (
            <div style={{ textAlign: "center", padding: "40px 20px", background: "#ffffff", borderRadius: "12px", border: "1px dashed #cbd5e1", color: "#64748b" }}>
              <p style={{ margin: "0 0 12px", fontSize: "14px", fontWeight: "500" }}>
                {hasActiveProductFilter ? "Không tìm thấy sản phẩm nào phù hợp với bộ lọc." : "Chưa có container nào được ghi nhận."}
              </p>
              {hasActiveProductFilter && (
                <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" onClick={clearProductFilters}>
                  <RotateCcw size={14} /> Xóa bộ lọc tìm kiếm
                </button>
              )}
              {!hasActiveProductFilter && isEditable && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary sbm-btn-sm"
                  onClick={openCreateContainer}
                >
                  <PlusCircle size={15} /> Thêm container
                </button>
              )}
            </div>
          )) : (
            paginatedContainerGroups.map((group) => {
              const isContainerOpen = Boolean(expandedContainers[group.containerName]);
              const isEditingThisContainer = editingContainerName === group.containerName;

              return (
                <div key={group.containerName} className="sbm-container-group-card" style={{ marginBottom: "24px", background: "#ffffff", borderRadius: "14px", border: group.isPendingGroup ? "1px dashed #eab308" : "1px solid #e2e8f0", boxShadow: "0 2px 8px rgba(0,0,0,0.03)", overflow: "hidden" }}>
                  {/* Container Header */}
                  <div
                    className="sbm-container-header"
                    onClick={() => !isEditingThisContainer && setExpandedContainers((prev) => ({ ...prev, [group.containerName]: !isContainerOpen }))}
                    style={{
                      display: "flex", alignItems: "center", justifyContent: "space-between",
                      padding: "14px 20px", background: group.isPendingGroup ? "#fefce8" : "#f8fafc",
                      borderBottom: isContainerOpen ? "1px solid #e2e8f0" : "none", cursor: isEditingThisContainer ? "default" : "pointer",
                      userSelect: "none"
                    }}
                  >
                    {isEditingThisContainer ? (
                      <div
                        className="sbm-container-header-edit"
                        onClick={(e) => e.stopPropagation()}
                        style={{ display: "flex", alignItems: "center", gap: "8px", flex: 1, paddingRight: "16px" }}
                      >
                        <Package size={20} color="#4f46e5" />
                        <input
                          className="sbm-input"
                          style={{ height: "36px", maxWidth: "260px", fontSize: "14px", fontWeight: "600" }}
                          value={newContainerNameInput}
                          onChange={(e) => setNewContainerNameInput(e.target.value)}
                          autoFocus
                          placeholder="Nhập tên container mới..."
                        />
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-primary sbm-btn-sm"
                          disabled={loading}
                          onClick={() => handleRenameContainer(group.containerName, newContainerNameInput)}
                          title="Lưu tên mới"
                        >
                          <Check size={14} /> Lưu
                        </button>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          onClick={() => setEditingContainerName(null)}
                          title="Hủy"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                        <div style={{
                          width: "36px", height: "36px", borderRadius: "10px",
                          background: group.isPendingGroup ? "#fef08a" : "#e0e7ff",
                          color: group.isPendingGroup ? "#ca8a04" : "#4f46e5",
                          display: "grid", placeItems: "center"
                        }}>
                          <Package size={20} />
                        </div>
                        <div>
                          <strong style={{ fontSize: "15px", color: "#0f172a", display: "block" }}>
                            {group.containerName}
                          </strong>
                          <span style={{ fontSize: "12px", color: "#64748b" }}>
                            {group.isPendingGroup
                              ? "Chưa ghi nhận đợt nhập thực tế"
                              : `${group.products.length} loại sản phẩm · Tổng ${group.totalQuantity} thực nhận`}
                          </span>
                        </div>
                      </div>
                    )}

                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }} onClick={(e) => e.stopPropagation()}>
                      {!group.isPendingGroup && (
                        <span className="sbm-badge sbm-badge-purple" style={{ fontSize: "12px", padding: "4px 12px", marginRight: "4px" }}>
                          {group.totalQuantity} thực nhận
                        </span>
                      )}

                      {isEditable && !group.isPendingGroup && !isEditingThisContainer && (
                        <>
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                            style={{ padding: "4px 10px", fontSize: "12px", color: "#475569" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingContainerName(group.containerName);
                              setNewContainerNameInput(group.containerName);
                            }}
                            title="Đổi tên Container"
                          >
                            <Edit2 size={13} /> Sửa tên
                          </button>
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                            style={{ padding: "4px 10px", fontSize: "12px", color: "#dc2626", borderColor: "#fecaca" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteContainer(group.containerName);
                            }}
                            title="Xóa Container"
                          >
                            <Trash2 size={13} /> Xóa container
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        className="sbm-btn-icon"
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center', color: '#64748b' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedContainers((prev) => ({ ...prev, [group.containerName]: !isContainerOpen }));
                        }}
                        title={isContainerOpen ? "Thu gọn container" : "Mở container"}
                        aria-label={isContainerOpen ? "Thu gọn container" : "Mở container"}
                      >
                        <ChevronDown size={20} className={`sbm-chevron-icon ${isContainerOpen ? "expanded" : ""}`} />
                      </button>
                    </div>
                  </div>

                  {/* Danh sách sản phẩm thực nhận trong container */}
                  {isContainerOpen && (() => {
                    const rows = group.products.flatMap((product) =>
                      (product.containerEntries || []).map((entry) => ({ product, entry }))
                    );
                    const instrumentRows = rows.filter(({ product, entry }) => !isSparePartItemFn(product) && !isSparePartItemFn(entry));
                    const sparePartRows = rows.filter(({ product, entry }) => isSparePartItemFn(product) || isSparePartItemFn(entry));

                    const renderSubTable = (title, rowList, isSparePartTable) => (
                      <div className="sbm-container-subtable-block" style={{ marginBottom: !isSparePartTable && sparePartRows.length > 0 ? "20px" : "0" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "8px", padding: "0 2px" }}>
                          <span style={{ fontSize: "13px", fontWeight: "700", color: isSparePartTable ? "#0e7c66" : "#4f46e5", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span style={{ display: "inline-block", width: "8px", height: "8px", borderRadius: "50%", background: isSparePartTable ? "#0e7c66" : "#4f46e5" }}></span>
                            {title} ({rowList.length})
                          </span>
                        </div>
                        <div className="sbm-container-product-table">
                          <div className="sbm-container-product-table-row sbm-container-product-table-head">
                            <span>STT</span>
                            <span>{isSparePartTable ? "Loại / Danh mục" : "Loại đàn"}</span>
                            <span>{isSparePartTable ? "Mã linh kiện" : "Model"}</span>
                            <span>{isSparePartTable ? "Tên linh kiện" : "Tên sản phẩm"}</span>
                            <span>Số lượng thực tế</span>
                            <span>Thời gian nhận</span>
                            <span>Ghi chú</span>
                            <span>Thao tác</span>
                          </div>
                          {rowList.map(({ product, entry }, rowIndex) => {
                            const isEditing = editingEntryId === entry.receivingQuantityEntryId;
                            const batchItem = (detail?.batchItems || []).find((item) => Number(item.batchItemId) === Number(product.batchItemId));
                            const sparePartId = product.sparePartId || batchItem?.sparePartId;
                            const sparePartCode = product.sparePartCode || batchItem?.sparePartCode;
                            const sparePart = isSparePartTable
                              ? (spareParts.find((item) => Number(item.sparePartId) === Number(sparePartId))
                                || spareParts.find((item) => item.partCode === sparePartCode)
                                || spareParts.find((item) => normalize(item.partName) === normalize(product.instrumentName))
                                || spareParts.find((item) => normalize(item.partName) === normalize(entry.instrumentName)))
                              : null;

                            const categoryText = isSparePartTable
                              ? (sparePart?.category || product.sparePartCategory || "Linh kiện")
                              : (product.instrumentTypeName || "—");

                            const codeText = isSparePartTable
                              ? (sparePart?.partCode || product.sparePartCode || batchItem?.sparePartCode || "—")
                              : (product.modelName || "—");

                            const nameText = isSparePartTable
                              ? (sparePart?.partName || entry.instrumentName || product.instrumentName || product.modelName || "—")
                              : (product.instrumentName || product.modelName || "—");

                            const isUnexpected = isOutsidePoEntry(entry) || !product.batchItemId;

                            return (
                              <div className={`sbm-container-product-table-row ${isEditing ? "is-editing" : ""} ${isUnexpected ? "is-unexpected" : ""}`} key={entry.receivingQuantityEntryId}>
                                <span className="sbm-table-index">{rowIndex + 1}</span>
                                <span>{categoryText}</span>
                                <strong className={isSparePartTable ? "sbm-id-badge" : ""}>{codeText}</strong>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  {nameText}
                                  {isUnexpected && (
                                    <span className="sbm-badge sbm-badge-red" style={{ fontSize: '10px', padding: '1px 6px' }}>
                                      Sản phẩm ngoài PO
                                    </span>
                                  )}
                                </span>
                                <strong className="sbm-entry-quantity">{entry.quantity} {isSparePartTable ? "cái" : "cây"}</strong>
                                <span>{formatDate(entry.receivedAt)}</span>
                                <span className="sbm-entry-notes">{entry.notes || "—"}</span>
                                <div className="sbm-container-product-actions">
                                  <button type="button" className="sbm-icon-button" onClick={() => { setProductDetailPage(1); setSelectedProductDetail({ product, entry, containerName: group.containerName }); }} title="Xem chi tiết"><Eye size={15} /></button>
                                  {isEditable && (
                                    <>
                                      <button type="button" className="sbm-icon-button" onClick={() => handleStartEditProduct({ product, entry, containerName: group.containerName })} title="Sửa sản phẩm"><Edit2 size={14} /></button>
                                      <button type="button" className="sbm-icon-button sbm-icon-button-danger" onClick={() => handleDeleteEntry(entry)} title="Xóa sản phẩm"><Trash2 size={14} /></button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );

                    return (
                      <div className="sbm-container-product-table-wrap">
                        {rows.length === 0 ? (
                          <div className="sbm-container-picker-empty">Container chưa có sản phẩm.</div>
                        ) : (
                          <>
                            {instrumentRows.length > 0 && renderSubTable("Danh sách đàn", instrumentRows, false)}
                            {sparePartRows.length > 0 && renderSubTable("Danh sách linh kiện", sparePartRows, true)}
                          </>
                        )}
                      </div>
                    );
                  })()}

                  {/* Legacy product cards retained temporarily for existing edit helpers. */}
                  {false && isContainerOpen && (
                    <div className="sbm-receiving-product-list" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                      {group.products.map((item, index) => {
                        const key = `${comparisonKey(item)}__${group.containerName}`;
                        const draft = quantityDrafts[key] || {};
                        const entries = item.containerEntries || entriesFor(item);
                        const isExpanded = Boolean(expandedItems[key]);
                        const isFormOpen = Boolean(openFormItems[key]);

                        const sortDir = sortDirections[key] || "desc";
                        const sortedEntries = [...entries].sort((a, b) => {
                          const dateA = new Date(a.receivedAt || 0).getTime();
                          const dateB = new Date(b.receivedAt || 0).getTime();
                          return sortDir === "asc" ? dateA - dateB : dateB - dateA;
                        });

                        const PAGE_SIZE = 10;
                        const currentPage = entryPages[key] || 1;
                        const totalEntries = sortedEntries.length;
                        const totalPages = Math.ceil(totalEntries / PAGE_SIZE) || 1;
                        const paginatedEntries = sortedEntries.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

                        return (
                          <article key={key} className={`sbm-receiving-product sbm-receiving-product-${item.status?.toLowerCase()}`}>
                            <div className="sbm-receiving-product-summary" onClick={() => toggleExpand(key)} style={{ cursor: 'pointer' }}>
                              <div className="sbm-receiving-product-left">
                                <span className="sbm-product-index">{index + 1}</span>
                                <div className="sbm-product-info">
                                  {isSparePartItemFn(item) ? (
                                    <>
                                      <strong className="sbm-product-name">{spareParts.find((part) => Number(part.sparePartId) === Number(item.sparePartId || (detail?.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId))?.sparePartId))?.partName || item.instrumentName || item.modelName || 'Linh kiện'}</strong>
                                      <span className="sbm-product-subtitle">
                                        Mã: {item.sparePartCode || spareParts.find((part) => Number(part.sparePartId) === Number(item.sparePartId || (detail?.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId))?.sparePartId))?.partCode || (detail?.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId))?.sparePartCode || (detail?.batchItems || []).find((entry) => Number(entry.batchItemId) === Number(item.batchItemId))?.partCode || '—'}
                                        {!item.batchItemId ? " · Ngoài PO" : ""}
                                      </span>
                                    </>
                                  ) : (
                                    <>
                                      <strong className="sbm-product-name">{item.instrumentName || item.modelName}</strong>
                                      <span className="sbm-product-subtitle">{item.instrumentTypeName} - Model {item.modelName}{!item.batchItemId ? " · Ngoài PO" : ""}</span>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="sbm-receiving-product-right" onClick={(e) => e.stopPropagation()}>
                                {!group.isPendingGroup && (
                                  <div className="sbm-quantity-stat"><span>Đã nhận cont này</span><b style={{ color: "#7c3aed" }}>{item.containerActualQuantity}</b></div>
                                )}
                                <div className="sbm-quantity-stat"><span>PO yêu cầu</span><b>{item.orderedQuantity}</b></div>
                                <div className="sbm-quantity-stat"><span>Tổng đã nhận</span><b>{item.actualQuantity}</b></div>
                                <span className={`sbm-comparison sbm-comparison-${item.status?.toLowerCase()}`}>
                                  {item.status === "Matched" ? "Đã đủ" : item.status === "Short" ? `Thiếu ${Math.abs(item.difference)}` : `Dư ${item.difference}`}
                                </span>

                                <button
                                  type="button"
                                  className="sbm-btn-icon"
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center', color: '#64748b' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleExpand(key);
                                  }}
                                  title={isExpanded ? "Thu gọn" : "Mở rộng"}
                                >
                                  <ChevronDown size={20} className={`sbm-chevron-icon ${isExpanded ? "expanded" : ""}`} />
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <>
                                <div className="sbm-container-entries">
                                  <div className={`sbm-container-entry sbm-container-entry-head ${isEditable ? "sbm-container-entry-has-actions" : ""}`}>
                                    <span>STT</span>
                                    <span>Container / lô nhận</span>
                                    <span>Số lượng thực tế</span>
                                    <span
                                      onClick={() => toggleSort(key)}
                                      style={{ cursor: "pointer", userSelect: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                      title="Bấm để thay đổi thứ tự sắp xếp (mới nhất / cũ nhất)"
                                    >
                                      Thời điểm nhận
                                      {sortDir === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                                    </span>
                                    <span>Ghi chú</span>
                                    {isEditable && <span>Thao tác</span>}
                                  </div>
                                  {entries.length === 0 && (!isEditable || !isFormOpen) ? (
                                    <p className="sbm-no-entry">Chưa ghi nhận đợt hàng nào cho container này.</p>
                                  ) : (
                                    paginatedEntries.map((entry, entryIndex) => {
                                      const isEditing = editingEntryId === entry.receivingQuantityEntryId;
                                      return isEditing ? (
                                        <div className={`sbm-container-entry sbm-container-entry-editing ${isEditable ? "sbm-container-entry-has-actions" : ""}`} key={entry.receivingQuantityEntryId} style={{ background: '#fffbe8', borderTop: '1px solid #fde047' }}>
                                          <span style={{ fontWeight: '600', color: '#d97706' }}>{((currentPage - 1) * PAGE_SIZE) + entryIndex + 1}</span>
                                          <input
                                            className="sbm-input"
                                            value={editingForm.containerName}
                                            onChange={(e) => setEditingForm((f) => ({ ...f, containerName: e.target.value }))}
                                          />
                                          <input
                                            type="number"
                                            min="1"
                                            className="sbm-input"
                                            value={editingForm.quantity}
                                            onChange={(e) => setEditingForm((f) => ({ ...f, quantity: e.target.value }))}
                                          />
                                          <span>{formatDate(entry.receivedAt)}</span>
                                          <input
                                            className="sbm-input"
                                            value={editingForm.notes}
                                            onChange={(e) => setEditingForm((f) => ({ ...f, notes: e.target.value }))}
                                          />
                                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                            <button
                                              type="button"
                                              className="sbm-btn sbm-btn-primary"
                                              style={{ padding: '4px 8px', fontSize: '12px' }}
                                              disabled={loading}
                                              onClick={() => handleSaveEditEntry(entry)}
                                              title="Lưu thay đổi"
                                            >
                                              <Check size={14} />
                                            </button>
                                            <button
                                              type="button"
                                              className="sbm-btn sbm-btn-outline"
                                              style={{ padding: '4px 8px', fontSize: '12px' }}
                                              onClick={handleCancelEditEntry}
                                              title="Hủy"
                                            >
                                              <X size={14} />
                                            </button>
                                          </div>
                                        </div>
                                      ) : (
                                        <div className={`sbm-container-entry ${isEditable ? "sbm-container-entry-has-actions" : ""}`} key={entry.receivingQuantityEntryId}>
                                          <span style={{ color: '#94a3b8', fontSize: '12px', fontWeight: '500' }}>{((currentPage - 1) * PAGE_SIZE) + entryIndex + 1}</span>
                                          <span className="sbm-entry-container-name">{entry.containerName}</span>
                                          <strong className="sbm-entry-quantity">+{entry.quantity} cây</strong>
                                          <span>{formatDate(entry.receivedAt)}</span>
                                          <span className="sbm-entry-notes">{entry.notes || "—"}</span>
                                          {isEditable && (
                                            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                              <button
                                                type="button"
                                                className="sbm-btn sbm-btn-outline"
                                                style={{ padding: '4px 8px', fontSize: '12px', color: '#475569' }}
                                                onClick={() => handleStartEditEntry(entry)}
                                                title="Sửa đợt nhận"
                                              >
                                                <Edit2 size={13} />
                                              </button>
                                              <button
                                                type="button"
                                                className="sbm-btn sbm-btn-outline"
                                                style={{ padding: '4px 8px', fontSize: '12px', color: '#dc2626', borderColor: '#fecaca' }}
                                                onClick={() => handleDeleteEntry(entry)}
                                                title="Xóa đợt nhận"
                                              >
                                                <Trash2 size={13} />
                                              </button>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })
                                  )}

                                  {isEditable && isFormOpen && (
                                    <div className="sbm-add-entry-form" style={{ marginTop: '10px', background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                                      <div style={{ fontWeight: '600', fontSize: '13px', color: '#334155', marginBottom: '8px' }}>Ghi nhận đợt nhận mới:</div>
                                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px', marginBottom: '8px' }}>
                                        <input
                                          className="sbm-input"
                                          placeholder="Tên container / số lô *"
                                          value={draft.containerName !== undefined ? draft.containerName : (group.isPendingGroup ? "" : group.containerName)}
                                          onChange={(event) => setQuantityDrafts((current) => ({
                                            ...current,
                                            [key]: { ...draft, containerName: event.target.value }
                                          }))}
                                        />
                                        <input
                                          className="sbm-input"
                                          type="number"
                                          min="1"
                                          placeholder="Số lượng *"
                                          value={draft.quantity || ""}
                                          onChange={(event) => setQuantityDrafts((current) => ({
                                            ...current,
                                            [key]: { ...draft, quantity: event.target.value }
                                          }))}
                                        />
                                      </div>
                                      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                        <input
                                          className="sbm-input"
                                          placeholder="Ghi chú thêm..."
                                          style={{ flex: 1 }}
                                          value={draft.notes || ""}
                                          onChange={(event) => setQuantityDrafts((current) => ({
                                            ...current,
                                            [key]: { ...draft, notes: event.target.value }
                                          }))}
                                        />
                                        <button
                                          type="button"
                                          className="sbm-btn sbm-btn-primary"
                                          style={{ padding: "6px 14px", fontSize: "12px", whiteSpace: "nowrap" }}
                                          disabled={loading}
                                          onClick={() => addQuantityEntry(item, group.containerName)}
                                        >
                                          Lưu
                                        </button>
                                        <button
                                          type="button"
                                          className="sbm-btn sbm-btn-outline"
                                          style={{ padding: "6px 12px", fontSize: "12px", whiteSpace: "nowrap" }}
                                          onClick={() => toggleForm(key)}
                                        >
                                          Hủy
                                        </button>
                                      </div>
                                    </div>
                                  )}

                                  {totalPages > 1 && (
                                    <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', borderTop: '1px solid #edf2f7', background: '#faf5ff', flexWrap: 'wrap', gap: '8px' }}>
                                      <span style={{ color: '#64748b', fontSize: '12px' }}>
                                        Hiển thị {((currentPage - 1) * PAGE_SIZE) + 1} - {Math.min(currentPage * PAGE_SIZE, totalEntries)} trên {totalEntries} đợt nhận
                                      </span>
                                      <div style={{ display: 'flex', gap: '5px', alignItems: 'center' }}>
                                        <button
                                          type="button"
                                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                          disabled={currentPage <= 1}
                                          style={{ padding: '4px 10px', fontSize: '12px' }}
                                          onClick={() => setEntryPages((prev) => ({ ...prev, [key]: currentPage - 1 }))}
                                        >
                                          Trang trước
                                        </button>
                                        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                                          <button
                                            key={pageNum}
                                            type="button"
                                            className={`sbm-btn sbm-btn-sm ${pageNum === currentPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                                            style={{ padding: '3px 9px', fontSize: '12px', minWidth: '28px' }}
                                            onClick={() => setEntryPages((prev) => ({ ...prev, [key]: pageNum }))}
                                          >
                                            {pageNum}
                                          </button>
                                        ))}
                                        <button
                                          type="button"
                                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                          disabled={currentPage >= totalPages}
                                          style={{ padding: '4px 10px', fontSize: '12px' }}
                                          onClick={() => setEntryPages((prev) => ({ ...prev, [key]: currentPage + 1 }))}
                                        >
                                          Trang sau
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Container Level Pagination Bar */}
        {totalContainerPages > 1 && (
          <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', marginTop: '16px', flexWrap: 'wrap', gap: '10px', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <span style={{ color: '#64748b', fontSize: '13px', fontWeight: '500' }}>
              Hiển thị {((containerPage - 1) * CONTAINER_PAGE_SIZE) + 1} - {Math.min(containerPage * CONTAINER_PAGE_SIZE, filteredContainerGroups.length)} trên tổng số {filteredContainerGroups.length} container
            </span>
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={containerPage <= 1}
                onClick={() => setContainerPage((p) => p - 1)}
              >
                Trang trước
              </button>
              {Array.from({ length: totalContainerPages }, (_, i) => i + 1).map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  className={`sbm-btn sbm-btn-sm ${pageNum === containerPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                  style={{ padding: '4px 10px', fontSize: '13px', minWidth: '32px' }}
                  onClick={() => setContainerPage(pageNum)}
                >
                  {pageNum}
                </button>
              ))}
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={containerPage >= totalContainerPages}
                onClick={() => setContainerPage((p) => p + 1)}
              >
                Trang sau
              </button>
            </div>
          </div>
        )}
      </section>

      <div className="sbm-page-actions">
        <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => navigate("/supplier-batch-management?tab=receiving")}>Quay lại</button>
        {isEditable && <button type="button" className="sbm-btn sbm-btn-primary" disabled={!canConfirm || loading} onClick={confirmQuantity}>
          <ShieldCheck size={17} />
          {isSparePartOnly
            ? "Hoàn tất nhập kho linh kiện"
            : (hasInstruments && hasSpareParts)
              ? "Hoàn tất nhập kho (đàn + linh kiện)"
              : "Xác nhận đủ số lượng thực tế"}
        </button>}
      </div>
    </>}
  </div></main>
  {editingEntryModal && (() => {
    const { entry, product, containerName, isSparePart, totalOrdered, maxQuotaForThisEntry, isAlreadyUnexpected, notes, items, quantity, locationId } = editingEntryModal;
    const currentCount = isSparePart ? Number(quantity || 0) : (items?.length || 0);
    const isExceeding = !isAlreadyUnexpected && currentCount > maxQuotaForThisEntry;
    const excessAmount = Math.max(0, currentCount - maxQuotaForThisEntry);
    const productName = product.instrumentName || product.modelName || editingEntryModal.sparePart?.partName || "Sản phẩm";

    return (
      <div className="sbm-modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditingEntryModal(null); }}>
        <div className="sbm-modal-container" style={{ maxWidth: isSparePart ? "640px" : "960px", width: "95%" }} role="dialog" aria-modal="true">
          <div className="sbm-modal-header-dark">
            <div>
              <h2 className="sbm-modal-title-light">
                {isSparePart ? "Chỉnh sửa linh kiện thực nhận" : "Chỉnh sửa danh sách đàn thực nhận"}
              </h2>
              <p className="sbm-modal-subtitle">
                Container: <b>{containerName}</b> · {productName} {totalOrdered > 0 ? `(PO: ${totalOrdered})` : "(Ngoài PO)"}
              </p>
            </div>
            <button type="button" className="sbm-modal-close-light" onClick={() => setEditingEntryModal(null)} aria-label="Đóng">
              <X size={22} />
            </button>
          </div>

          <div className="sbm-modal-body" style={{ maxHeight: "75vh", overflowY: "auto", padding: "20px" }}>
            {/* Quota / Status Notification */}
            {!isAlreadyUnexpected && totalOrdered > 0 && (
              <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                background: isExceeding ? "#fef2f2" : "#f0fdf4",
                border: `1px solid ${isExceeding ? "#fecaca" : "#bbf7d0"}`,
                borderRadius: "10px",
                padding: "10px 16px",
                marginBottom: "16px",
                fontSize: "13px",
                color: isExceeding ? "#991b1b" : "#166534",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontWeight: "700" }}>Hạn mức PO còn lại cho đợt này:</span>
                  <span className={`sbm-badge ${isExceeding ? "sbm-badge-red" : "sbm-badge-green"}`}>
                    {maxQuotaForThisEntry} {isSparePart ? "cái" : "cây"}
                  </span>
                </div>
                <div>
                  <span>Đang nhập: <b>{currentCount}</b> {isSparePart ? "cái" : "cây"}</span>
                  {isExceeding && (
                    <span style={{ marginLeft: "10px", fontWeight: "700", color: "#dc2626" }}>
                      (Vượt PO: +{excessAmount})
                    </span>
                  )}
                </div>
              </div>
            )}

            {isExceeding && (
              <div style={{
                background: "#fff1f2",
                border: "1px dashed #f43f5e",
                borderRadius: "10px",
                padding: "12px 16px",
                marginBottom: "16px",
                color: "#9f1239",
                fontSize: "13px",
                lineHeight: "1.5"
              }}>
                <strong>⚠️ Chú ý:</strong> Số lượng thực tế ({currentCount}) vượt quá hạn mức PO ({maxQuotaForThisEntry}). Khi lưu, <b>{excessAmount}</b> sản phẩm vượt mức sẽ được tự động tạo thành dòng <b>Sản phẩm ngoài PO</b> và tô đỏ trong container "<b>{containerName}</b>".
              </div>
            )}

            {isSparePart ? (
              /* Form chỉnh sửa linh kiện */
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                <div className="sbm-form-group">
                  <span className="sbm-field-label">Tên linh kiện</span>
                  <input className="sbm-input" disabled value={productName} />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div className="sbm-form-group">
                    <span className="sbm-field-label">Số lượng thực nhận *</span>
                    <input
                      type="number"
                      min="1"
                      className="sbm-input"
                      required
                      value={quantity}
                      onChange={(e) => setEditingEntryModal((m) => ({ ...m, quantity: e.target.value }))}
                    />
                  </div>
                  <div className="sbm-form-group">
                    <span className="sbm-field-label">Vị trí lưu kho *</span>
                    <select
                      className="sbm-input"
                      required
                      value={locationId || ""}
                      onChange={(e) => setEditingEntryModal((m) => ({ ...m, locationId: e.target.value }))}
                    >
                      <option value="">Chọn vị trí...</option>
                      {warehouseLocations.map((loc) => (
                        <option key={loc.locationId} value={loc.locationId}>
                          {loc.locationCode}{loc.locationName ? ` — ${loc.locationName}` : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="sbm-form-group">
                  <span className="sbm-field-label">Ghi chú đợt nhận</span>
                  <input
                    className="sbm-input"
                    placeholder="Nhập ghi chú thêm..."
                    value={notes}
                    onChange={(e) => setEditingEntryModal((m) => ({ ...m, notes: e.target.value }))}
                  />
                </div>
              </div>
            ) : (
              /* Form chỉnh sửa đàn - Bảng danh sách từng cây đàn */
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <span style={{ fontSize: "14px", fontWeight: "700", color: "#1e293b" }}>
                    Danh sách chi tiết ({items.length} cây đàn)
                  </span>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
                    onClick={addModalItem}
                  >
                    <PlusCircle size={15} /> Thêm cây đàn
                  </button>
                </div>

                <div className="sbm-detail-table-wrapper" style={{ border: "1px solid #e2e8f0", borderRadius: "10px", overflow: "hidden" }}>
                  <table className="sbm-table" style={{ margin: 0 }}>
                    <thead style={{ background: "#f8fafc" }}>
                      <tr>
                        <th style={{ width: "50px", textAlign: "center" }}>STT</th>
                        <th>Tên đàn</th>
                        <th style={{ width: "160px" }}>Serial Number</th>
                        <th style={{ width: "100px" }}>Năm SX</th>
                        <th style={{ width: "130px" }}>Xuất xứ</th>
                        <th style={{ minWidth: "170px" }}>Vị trí lưu kho *</th>
                        <th style={{ width: "50px", textAlign: "center" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((it, idx) => {
                        const isItemUnexpected = !isAlreadyUnexpected && idx >= maxQuotaForThisEntry;
                        return (
                          <tr
                            key={idx}
                            style={{
                              background: isItemUnexpected ? "#fff5f5" : idx % 2 === 0 ? "#ffffff" : "#fbfcfe",
                              borderLeft: isItemUnexpected ? "4px solid #ef4444" : "none"
                            }}
                          >
                            <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                                <strong>{idx + 1}</strong>
                                {isItemUnexpected && (
                                  <span className="sbm-badge sbm-badge-red" style={{ fontSize: "9px", padding: "1px 4px", whiteSpace: "nowrap" }}>
                                    Ngoài PO
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              <strong style={{ fontSize: "13px", color: isItemUnexpected ? "#b91c1c" : "#334155" }}>
                                {productName}
                              </strong>
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              {(() => {
                                const trimmed = it.serialNumber?.trim()?.toLowerCase();
                                const isDupInModal = Boolean(
                                  trimmed &&
                                  items.filter((o) => o.serialNumber?.trim()?.toLowerCase() === trimmed).length > 1
                                );

                                return (
                                  <div style={{ position: "relative", width: "100%" }}>
                                    <input
                                      className="sbm-input"
                                      placeholder="Serial..."
                                      style={{
                                        padding: "6px 10px",
                                        fontSize: "13px",
                                        ...(isDupInModal ? { borderColor: "#ef4444", background: "#fef2f2" } : {})
                                      }}
                                      title={isDupInModal ? "Số serial bị trùng lặp trong danh sách" : undefined}
                                      value={it.serialNumber || ""}
                                      onChange={(e) => updateModalItem(idx, "serialNumber", e.target.value)}
                                    />
                                    {isDupInModal && (
                                      <span style={{ color: "#ef4444", fontSize: "10px", fontWeight: "600", display: "block", marginTop: "2px" }}>
                                        Trùng số serial
                                      </span>
                                    )}
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              <input
                                className="sbm-input"
                                type="number"
                                placeholder="Năm..."
                                style={{ padding: "6px 8px", fontSize: "13px" }}
                                value={it.year || ""}
                                onChange={(e) => updateModalItem(idx, "year", e.target.value)}
                              />
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              <input
                                className="sbm-input"
                                placeholder="Xuất xứ..."
                                style={{ padding: "6px 10px", fontSize: "13px" }}
                                value={it.origin || ""}
                                onChange={(e) => updateModalItem(idx, "origin", e.target.value)}
                              />
                            </td>
                            <td style={{ verticalAlign: "middle" }}>
                              <select
                                className="sbm-input"
                                required
                                style={{ padding: "6px 10px", fontSize: "13px" }}
                                value={it.locationId || ""}
                                onChange={(e) => updateModalItem(idx, "locationId", e.target.value)}
                              >
                                <option value="">Chọn vị trí...</option>
                                {warehouseLocations.map((loc) => (
                                  <option key={loc.locationId} value={loc.locationId}>
                                    {loc.locationCode}{loc.locationName ? ` — ${loc.locationName}` : ""}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td style={{ textAlign: "center", verticalAlign: "middle" }}>
                              <button
                                type="button"
                                className="sbm-icon-button sbm-icon-button-danger"
                                onClick={() => removeModalItem(idx)}
                                title="Xóa cây đàn này"
                              >
                                <Trash2 size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="sbm-form-group" style={{ marginTop: "16px" }}>
                  <span className="sbm-field-label">Ghi chú đợt nhận</span>
                  <input
                    className="sbm-input"
                    placeholder="Ghi chú thêm..."
                    value={notes}
                    onChange={(e) => setEditingEntryModal((m) => ({ ...m, notes: e.target.value }))}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="sbm-modal-footer">
            <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setEditingEntryModal(null)}>
              Hủy
            </button>
            <button type="button" className="sbm-btn sbm-btn-primary" disabled={loading} onClick={handleSaveEditingModal}>
              <Save size={16} /> Lưu thay đổi
            </button>
          </div>
        </div>
      </div>
    );
  })()}
  {selectedProductDetail && (() => {
    const { product, entry, containerName } = selectedProductDetail;
    const isSparePart = isSparePartItemFn(product) || isSparePartItemFn(entry);
    const isEntryUnexpected = isOutsidePoEntry(entry);
    const batchItem = (detail?.batchItems || []).find((item) => Number(item.batchItemId) === Number(product.batchItemId));
    const sparePartId = product.sparePartId || batchItem?.sparePartId;
    const sparePart = spareParts.find((item) => Number(item.sparePartId) === Number(sparePartId))
      || spareParts.find((item) => normalize(item.partName) === normalize(product.instrumentName))
      || spareParts.find((item) => normalize(item.partName) === normalize(entry.instrumentName))
      || spareParts.find((item) => item.partCode === (product.sparePartCode || batchItem?.sparePartCode));
    const receivedInstruments = getEntryInstruments(entry, product, containerName);
    const productDetailPageSize = 10;
    const productDetailItemCount = receivedInstruments.length || Number(entry.quantity || 1);
    const productDetailTotalPages = Math.max(1, Math.ceil(productDetailItemCount / productDetailPageSize));
    const productDetailOffset = (productDetailPage - 1) * productDetailPageSize;

    return (
      <div className="sbm-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedProductDetail(null); }}>
        <div className="sbm-modal-container sbm-po-detail-modal" role="dialog" aria-modal="true" aria-labelledby="receiving-product-detail-title">
          <div className="sbm-modal-header-dark">
            <div>
              <h2 id="receiving-product-detail-title" className="sbm-modal-title-light">{isSparePart ? "Chi tiết linh kiện" : "Chi tiết sản phẩm"}</h2>
              <p className="sbm-modal-subtitle" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                <span>Container: <b>{containerName}</b></span>
                {isEntryUnexpected ? (
                  <span className="sbm-badge sbm-badge-red" style={{ fontSize: "11px", padding: "1px 8px" }}>
                    Sản phẩm ngoài PO
                  </span>
                ) : (
                  <span className="sbm-badge sbm-badge-purple" style={{ fontSize: "11px", padding: "1px 8px" }}>
                    Sản phẩm trong PO
                  </span>
                )}
              </p>
            </div>
            <button type="button" className="sbm-modal-close-light" onClick={() => setSelectedProductDetail(null)} aria-label="Đóng"><X size={22} /></button>
          </div>
          <div className="sbm-modal-body">
            <section className="sbm-detail-section">
              <div className="sbm-detail-grid">
                <div className="sbm-detail-field">
                  <span>Tên {isSparePart ? "linh kiện" : "sản phẩm"}</span>
                  <strong>{sparePart?.partName || entry.instrumentName || product.instrumentName || product.modelName || "—"}</strong>
                </div>
                <div className="sbm-detail-field">
                  <span>Nguồn sản phẩm</span>
                  <strong>
                    {isEntryUnexpected ? (
                      <span className="sbm-badge sbm-badge-red">Ngoài PO</span>
                    ) : (
                      <span className="sbm-badge sbm-badge-green">Trong PO</span>
                    )}
                  </strong>
                </div>
                <div className="sbm-detail-field">
                  <span>Số lượng thực nhận dòng này</span>
                  <strong style={{ fontSize: "16px", color: isEntryUnexpected ? "#dc2626" : "#1e293b" }}>
                    {entry.quantity || 0} {isSparePart ? "cái" : "cây"}
                  </strong>
                </div>
                <div className="sbm-detail-field">
                  <span>Vị trí lưu kho</span>
                  <strong>{entry.locationCode ? `${entry.locationCode}${entry.locationName ? ` - ${entry.locationName}` : ""}` : (warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)) ? `${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationCode}${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationName ? ` - ${warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId)).locationName}` : ""}` : "—")}</strong>
                </div>
                <div className="sbm-detail-field">
                  <span>Thời gian nhận</span>
                  <strong>{formatDate(entry.receivedAt)}</strong>
                </div>
                <div className="sbm-detail-field">
                  <span>Ghi chú</span>
                  <strong>{entry.notes || "—"}</strong>
                </div>
              </div>
            </section>
            {isSparePart ? (
              <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h3 className="sbm-section-title" style={{ color: "#0e7c66" }}>Chi tiết linh kiện dòng này</h3>
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th>Mã linh kiện</th>
                        <th>Loại / Danh mục</th>
                        <th>Tên linh kiện</th>
                        <th>Đơn vị</th>
                        <th>Số lượng dòng này</th>
                        <th>Phân loại</th>
                        <th>Vị trí</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><span className="sbm-id-badge">{product.sparePartCode || batchItem?.sparePartCode || sparePart?.partCode || "—"}</span></td>
                        <td>{sparePart?.category || product.sparePartCategory || "Linh kiện"}</td>
                        <td className="sbm-text-bold">{sparePart?.partName || entry.instrumentName || product.instrumentName || "—"}</td>
                        <td>{sparePart?.unit || "Cái"}</td>
                        <td><strong>{entry.quantity || 0}</strong></td>
                        <td>
                          {isEntryUnexpected ? (
                            <span className="sbm-badge sbm-badge-red">Ngoài PO</span>
                          ) : (
                            <span className="sbm-badge sbm-badge-green">Trong PO</span>
                          )}
                        </td>
                        <td>{entry.locationCode ? `${entry.locationCode}${entry.locationName ? ` - ${entry.locationName}` : ""}` : (warehouseLocations.find((item) => Number(item.locationId) === Number(entry.locationId))?.locationCode || "—")}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h3 className="sbm-section-title">Danh sách đàn ({receivedInstruments.length || entry.quantity || 0} cây)</h3>
                  {isEntryUnexpected ? (
                    <span className="sbm-badge sbm-badge-red">Sản phẩm ngoài PO ({entry.quantity} cây)</span>
                  ) : (
                    <span className="sbm-badge sbm-badge-purple">Sản phẩm trong PO ({entry.quantity} cây)</span>
                  )}
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th style={{ width: "50px", textAlign: "center" }}>STT</th>
                        <th>Model</th>
                        <th>Serial</th>
                        <th>Năm SX</th>
                        <th>Xuất xứ</th>
                        <th>Vị trí</th>
                        <th>Phân loại</th>
                      </tr>
                    </thead>
                    <tbody>
                      {receivedInstruments.length > 0 ? (
                        receivedInstruments.slice(productDetailOffset, productDetailOffset + productDetailPageSize).map((item, index) => (
                          <tr key={item.receivingInstrumentId || index} style={{ background: isEntryUnexpected ? "#fff5f5" : undefined }}>
                            <td style={{ textAlign: "center" }}>{productDetailOffset + index + 1}</td>
                            <td className="sbm-text-bold">{item.modelName || product.modelName || "—"}</td>
                            <td><strong>{item.serialNumber || "—"}</strong></td>
                            <td>{item.year || "—"}</td>
                            <td>{item.origin || "—"}</td>
                            <td>{item.locationCode || entry.locationCode || warehouseLocations.find((loc) => Number(loc.locationId) === Number(item.locationId || entry.locationId))?.locationCode || "—"}</td>
                            <td>
                              {isEntryUnexpected ? (
                                <span className="sbm-badge sbm-badge-red" style={{ fontSize: "11px" }}>Ngoài PO</span>
                              ) : (
                                <span className="sbm-badge sbm-badge-green" style={{ fontSize: "11px" }}>Trong PO</span>
                              )}
                            </td>
                          </tr>
                        ))
                      ) : (
                        Array.from({ length: entry.quantity || 1 }).slice(productDetailOffset, productDetailOffset + productDetailPageSize).map((_, index) => (
                          <tr key={productDetailOffset + index} style={{ background: isEntryUnexpected ? "#fff5f5" : undefined }}>
                            <td style={{ textAlign: "center" }}>{productDetailOffset + index + 1}</td>
                            <td className="sbm-text-bold">{product.modelName || "—"}</td>
                            <td>—</td>
                            <td>—</td>
                            <td>—</td>
                            <td>{entry.locationCode || warehouseLocations.find((loc) => Number(loc.locationId) === Number(entry.locationId))?.locationCode || "—"}</td>
                            <td>
                              {isEntryUnexpected ? (
                                <span className="sbm-badge sbm-badge-red" style={{ fontSize: "11px" }}>Ngoài PO</span>
                              ) : (
                                <span className="sbm-badge sbm-badge-green" style={{ fontSize: "11px" }}>Trong PO</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  {productDetailTotalPages > 1 && <div className="sbm-pagination-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderTop: "1px solid #e2e8f0", flexWrap: "wrap", gap: "8px" }}>
                    <span style={{ fontSize: "13px", color: "#64748b" }}>Hiển thị {productDetailOffset + 1}–{Math.min(productDetailOffset + productDetailPageSize, productDetailItemCount)} trên {productDetailItemCount} đàn</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <button type="button" className="sbm-btn sbm-btn-sm sbm-btn-outline" disabled={productDetailPage <= 1} onClick={() => setProductDetailPage((page) => Math.max(1, page - 1))}>Trước</button>
                      {Array.from({ length: productDetailTotalPages }, (_, index) => index + 1).map((page) => <button key={page} type="button" className={`sbm-btn sbm-btn-sm ${page === productDetailPage ? "sbm-btn-primary" : "sbm-btn-outline"}`} onClick={() => setProductDetailPage(page)}>{page}</button>)}
                      <button type="button" className="sbm-btn sbm-btn-sm sbm-btn-outline" disabled={productDetailPage >= productDetailTotalPages} onClick={() => setProductDetailPage((page) => Math.min(productDetailTotalPages, page + 1))}>Sau</button>
                    </div>
                  </div>}
                </div>
              </section>
            )}
          </div>
          <div className="sbm-modal-footer">
            <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setSelectedProductDetail(null)}>Đóng</button>
          </div>
        </div>
      </div>
    );
  })()}
  {showDiscrepancy && <div className="sbm-modal-overlay"><form className="sbm-modal-container sbm-small-dialog" onSubmit={reportDiscrepancy}><div className="sbm-modal-header-dark"><div><h2 className="sbm-modal-title-light">Báo cáo sai lệch</h2><p className="sbm-modal-subtitle">{detail?.receivingCode}</p></div><button type="button" className="sbm-modal-close-light" onClick={() => setShowDiscrepancy(false)}><X size={22} /></button></div><div className="sbm-modal-body"><label className="sbm-form-group"><span>Ghi chú sai lệch</span><textarea className="sbm-input sbm-discrepancy-textarea" rows="8" required value={discrepancyNotes} onChange={(event) => setDiscrepancyNotes(event.target.value)} /></label></div><div className="sbm-modal-footer"><button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setShowDiscrepancy(false)}>Hủy</button><button className="sbm-btn sbm-btn-danger" disabled={loading}>Gửi Business Owner</button></div></form></div>}
  {sparePartLocationPicker && <SparePartLocationModal picker={sparePartLocationPicker} locations={warehouseLocations} onCancel={() => setSparePartLocationPicker(null)} onConfirm={(locationId) => { patchContainerItem(sparePartLocationPicker.localId, "locationId", locationId); setSparePartLocationPicker(null); }} />}
  {instrumentLocationPicker && <InstrumentLocationModal picker={instrumentLocationPicker} locations={warehouseLocations} onCancel={() => setInstrumentLocationPicker(null)} onConfirm={(locationId) => { patchContainerItem(instrumentLocationPicker.localId, "locationId", locationId); setInstrumentLocationPicker(null); }} />}
  </div>
  );
}

