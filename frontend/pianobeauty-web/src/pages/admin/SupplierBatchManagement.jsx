import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../../components/sidebar/Sidebar";
import { supplierService, batchService, receivingService, discrepancyService } from "../../api/supplyService";
import purchaseProposalService from "../../api/purchaseProposalService";
import userService from "../../api/userService";
import instrumentService from "../../api/instrumentService";
import sparePartService from "../../api/sparePartService";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authService";
import { brandService, instrumentTypeService, instrumentModelService, warehouseService } from "../../api/masterDataService";
import { Header } from "../../components/header/Header";
import {
  Download,
  Table,
  PlusCircle,
  Building2,
  Warehouse,
  Music,
  Archive,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Search,
  Database,
  X,
  ShieldCheck,
  Save,
  Piano,
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  RotateCcw,
  Package,
  ShoppingCart,
} from "lucide-react";
const normalize = (value) => String(value || "").trim().toLocaleLowerCase("vi");

const purchaseOrderStatusLabels = {
  PendingSend: "Chờ gửi đơn",
  Delivering: "Đang giao",
  AwaitingDelivery: "Đang giao",
  AwaitingReceiving: "Chờ nhập kho",
  PartiallyReceived: "Đã nhận một phần",
  Inspecting: "Đang kiểm hàng",
  Completed: "Hoàn tất",
  Draft: "Chờ gửi đơn",
  Pending: "Chờ gửi đơn",
  WaitingSupplemental: "Chờ PO bổ sung",
  PendingSupplementalPO: "Chờ PO bổ sung",
  SupplementRequired: "Chờ PO bổ sung",
  Cancelled: "Hủy bỏ",
  Canceled: "Hủy bỏ",
};

export const conditionLabels = {
  New: "Mới",
  new: "Mới",
  Used: "Cũ",
  used: "Cũ",
  Good: "Tốt",
  good: "Tốt",
  Damaged: "Hư hỏng",
  damaged: "Hư hỏng",
  Lost: "Mất",
  lost: "Mất",
  Unrepairable: "Không thể sửa chữa",
  unrepairable: "Không thể sửa chữa",
  "không thể sửa chữa": "Không thể sửa chữa",
};

export const formatCondition = (cond) => {
  if (!cond) return "Mới";
  const s = String(cond).trim();
  return conditionLabels[s] || conditionLabels[s.toLowerCase()] || cond;
};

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
  AwaitingReceiving: "Chờ nhập kho",
  WaitingSupplemental: "Chờ PO bổ sung",
  PendingSupplementalPO: "Chờ PO bổ sung",
  SupplementRequired: "Đã duyệt (Tạo PO bổ sung)",
  RequestSupplement: "Đã duyệt (Tạo PO bổ sung)",
  AcceptedActual: "Chấp nhận thực tế",
  AcceptActual: "Không duyệt (Chấp nhận thực tế)",
};

export const formatReceivingStatus = (status) => {
  if (!status) return "—";
  return receivingStatusLabels[status] || receivingStatusLabels[String(status).trim()] || status;
};

export const getReceivingStatusBadgeClass = (status) => {
  switch (status) {
    case "Completed":
    case "SupplementRequired":
    case "RequestSupplement":
      return "sbm-badge-green";
    case "Inspecting":
    case "WaitingSupplemental":
    case "PendingSupplementalPO":
      return "sbm-badge-purple";
    case "PendingManager":
    case "AwaitingManager":
    case "Pending":
      return "sbm-badge-yellow";
    case "AcceptedActual":
    case "AcceptActual":
    case "Cancelled":
      return "sbm-badge-red";
    case "Discrepancy":
    case "DiscrepancyReported":
      return "sbm-badge-orange";
    default:
      return "sbm-badge-gray";
  }
};

function SearchableFilterSelect({ label, value, options, placeholder, onChange }) {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef(null);

  const selectedOption = options.find((opt) => String(opt.id) === String(value));
  const displayLabel = selectedOption ? selectedOption.label : placeholder || "Tất cả NCC";

  const filteredOptions = options.filter((opt) =>
    !searchQuery || normalize(opt.label).includes(normalize(searchQuery))
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="sbm-filter-item" ref={dropdownRef} style={{ position: "relative", zIndex: open ? 100 : "auto" }}>
      <label>{label}</label>
      <div className="sbm-input-wrapper" style={{ position: "relative" }}>
        <button
          type="button"
          className="sbm-custom-select-trigger"
          onClick={() => {
            setOpen((prev) => !prev);
            setSearchQuery("");
          }}
          style={{
            width: "100%",
            height: "40px",
            backgroundColor: "rgba(255, 255, 255, 0.9)",
            border: "1px solid #cbd5e1",
            borderRadius: "10px",
            padding: "0 36px 0 14px",
            fontSize: "13px",
            color: selectedOption ? "#1e293b" : "#64748b",
            textAlign: "left",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            cursor: "pointer",
            background: "#ffffff",
          }}
        >
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {displayLabel}
          </span>
          <ChevronDown className="sbm-input-icon right" size={18} />
        </button>

        {open && (
          <div
            className="sbm-custom-select-dropdown"
            style={{
              position: "absolute",
              top: "calc(100% + 4px)",
              left: 0,
              right: 0,
              zIndex: 9999,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              padding: "6px",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <div style={{ position: "relative" }}>
              <Search size={14} style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
              <input
                type="text"
                autoFocus
                placeholder="Tìm kiếm..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: "100%",
                  height: "34px",
                  padding: "0 10px 0 30px",
                  fontSize: "12px",
                  border: "1px solid #cbd5e1",
                  borderRadius: "6px",
                  outline: "none",
                  boxSizing: "border-box",
                }}
              />
            </div>

            <div
              className="sbm-custom-select-list"
              style={{
                maxHeight: "216px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "2px",
              }}
            >
              <button
                type="button"
                className={`sbm-custom-select-item ${!value ? "active" : ""}`}
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                style={{
                  height: "36px",
                  padding: "0 10px",
                  borderRadius: "6px",
                  border: "none",
                  background: !value ? "#f3e8ff" : "transparent",
                  color: !value ? "#7c3aed" : "#334155",
                  fontWeight: !value ? "600" : "400",
                  textAlign: "left",
                  fontSize: "13px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  flexShrink: 0,
                }}
              >
                {placeholder || "Tất cả NCC"}
              </button>

              {filteredOptions.length === 0 ? (
                <div style={{ padding: "8px 10px", fontSize: "12px", color: "#94a3b8", textAlign: "center" }}>
                  Không tìm thấy kết quả
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = String(opt.id) === String(value);
                  return (
                    <button
                      type="button"
                      key={opt.id}
                      className={`sbm-custom-select-item ${isSelected ? "active" : ""}`}
                      onClick={() => {
                        onChange(opt.id);
                        setOpen(false);
                      }}
                      style={{
                        height: "36px",
                        padding: "0 10px",
                        borderRadius: "6px",
                        border: "none",
                        background: isSelected ? "#f3e8ff" : "transparent",
                        color: isSelected ? "#7c3aed" : "#334155",
                        fontWeight: isSelected ? "600" : "400",
                        textAlign: "left",
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ReceivingAutocompleteField({ label, value, options, placeholder, onInput, onSelect, required = false, disabled = false }) {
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
    <div className="sbm-autocomplete-field">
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

export default function SupplierBatchManagement() {
  const navigate = useNavigate();
  const location = useLocation();
  const currentRole = getCurrentUser()?.role?.trim().toUpperCase();
  const canApproveDiscrepancy = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER"].includes(currentRole);
  const [suppliers, setSuppliers] = useState([]);
  const [batches, setBatches] = useState([]);
  const [purchaseProposals, setPurchaseProposals] = useState([]);
  const [batchDetails, setBatchDetails] = useState({});
  const [receivingRecords, setReceivingRecords] = useState([]);
  const [receivingDetails, setReceivingDetails] = useState({});
  const [discrepancyReports, setDiscrepancyReports] = useState([]);
  const [collapsedBatchIds, setCollapsedBatchIds] = useState(new Set());
  const [collapsedReceivingIds, setCollapsedReceivingIds] = useState(new Set());

  const toggleBatchCollapse = (batchId, e) => {
    e?.stopPropagation?.();
    setCollapsedBatchIds((prev) => {
      const next = new Set(prev);
      if (next.has(batchId)) next.delete(batchId);
      else next.add(batchId);
      return next;
    });
  };

  const collapseAllBatches = () => {
    const idsWithChildren = batches
      .filter((b) => batches.some((child) => Number(child.parentBatchId) === Number(b.batchId)))
      .map((b) => b.batchId);
    setCollapsedBatchIds(new Set(idsWithChildren));
  };

  const expandAllBatches = () => {
    setCollapsedBatchIds(new Set());
  };

  const toggleReceivingCollapse = (recId, e) => {
    e?.stopPropagation?.();
    setCollapsedReceivingIds((prev) => {
      const next = new Set(prev);
      if (next.has(recId)) next.delete(recId);
      else next.add(recId);
      return next;
    });
  };

  const collapseAllReceivings = () => {
    const idsWithChildren = receivingRecords
      .filter((r) => {
        return receivingRecords.some((child) => {
          if (child.receivingRecordId === r.receivingRecordId) return false;
          const b = batches.find((entry) => Number(entry.batchId) === Number(child.batchId));
          const pId = child.parentBatchId || b?.parentBatchId;
          return pId && Number(pId) === Number(r.batchId);
        });
      })
      .map((r) => r.receivingRecordId);
    setCollapsedReceivingIds(new Set(idsWithChildren));
  };

  const expandAllReceivings = () => {
    setCollapsedReceivingIds(new Set());
  };
  const [activeTab, setActiveTab] = useState(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    return ["orders", "receiving", "discrepancies"].includes(requestedTab) ? requestedTab : "orders";
  });
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const tabParam = new URLSearchParams(location.search).get("tab");
    if (["orders", "receiving", "discrepancies"].includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (tabParam === "proposals") {
      setActiveTab("orders");
    }
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
      window.history.replaceState({}, document.title);
    }
  }, [location.search, location.state]);

  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage("");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => {
        setError("");
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);
  const [selectedReceivingId, setSelectedReceivingId] = useState(null);
  const [isReceivingDetailOpen, setIsReceivingDetailOpen] = useState(false);
  const [quantityEntryDrafts, setQuantityEntryDrafts] = useState({});
  const [unexpectedItemDraft, setUnexpectedItemDraft] = useState({ instrumentTypeId: "", modelId: "", instrumentName: "", containerName: "", quantity: "", notes: "" });
  const [selectedBatchId, setSelectedBatchId] = useState(null);
  const [expandedItems, setExpandedItems] = useState({});
  const [openFormItems, setOpenFormItems] = useState({});
  const [entryPages, setEntryPages] = useState({});
  const [sortDirections, setSortDirections] = useState({});
  const [editingEntryId, setEditingEntryId] = useState(null);
  const [editingForm, setEditingForm] = useState({ containerName: "", quantity: "", notes: "" });

  const toggleSort = (key) => setSortDirections((prev) => ({ ...prev, [key]: (prev[key] || "desc") === "desc" ? "asc" : "desc" }));

  const handleStartEditEntry = (entry) => {
    setEditingEntryId(entry.receivingQuantityEntryId);
    setEditingForm({
      containerName: entry.containerName || "",
      quantity: entry.quantity || 1,
      notes: entry.notes || "",
    });
  };

  const handleCancelEditEntry = () => {
    setEditingEntryId(null);
    setEditingForm({ containerName: "", quantity: "", notes: "" });
  };

  const handleSaveEditEntry = async (entry) => {
    if (!editingForm.containerName?.trim() || Number(editingForm.quantity) <= 0) {
      return setError("Vui lòng nhập tên container và số lượng thực nhận lớn hơn 0.");
    }
    setLoading(true); setError(""); setSuccessMessage("");
    try {
      const updated = await receivingService.updateQuantityEntry(selectedReceivingId, entry.receivingQuantityEntryId, {
        containerName: editingForm.containerName.trim(),
        quantity: Number(editingForm.quantity),
        notes: editingForm.notes?.trim() || null,
      });
      setReceivingDetails((current) => ({ ...current, [selectedReceivingId]: updated }));
      setEditingEntryId(null);
      setSuccessMessage("Đã cập nhật thông tin đợt nhận hàng.");
      await loadData();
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
      const updated = await receivingService.deleteQuantityEntry(selectedReceivingId, entry.receivingQuantityEntryId);
      setReceivingDetails((current) => ({ ...current, [selectedReceivingId]: updated }));
      setSuccessMessage("Đã xóa đợt nhận hàng khỏi danh sách.");
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa đợt nhận hàng."));
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (key) => setExpandedItems((prev) => ({ ...prev, [key]: !prev[key] }));
  const toggleForm = (key) => setOpenFormItems((prev) => {
    const next = !prev[key];
    if (next) setExpandedItems((exp) => ({ ...exp, [key]: true }));
    return { ...prev, [key]: next };
  });
  
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  
  const [supplierFilter, setSupplierFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const getItemCreatedDate = (item, type) => {
    if (!item) return null;
    if (type === "proposal") return item.createdDate || item.createdAt || item.proposalDate;
    if (type === "batch") return item.createdDate || item.createdAt || item.orderDate;
    if (type === "receiving") return item.createdDate || item.createdAt || item.receivedDate;
    if (type === "discrepancy") return item.createdDate || item.createdAt || item.reportedAt;
    return item.createdDate || item.createdAt;
  };

  const getItemUpdatedDate = (item, type) => {
    if (!item) return null;
    if (type === "proposal") return item.updatedDate || item.updatedAt || item.createdDate || item.createdAt || item.proposalDate;
    if (type === "batch") return item.updatedDate || item.updatedAt || item.createdDate || item.createdAt || item.orderDate;
    if (type === "receiving") return item.updatedDate || item.updatedAt || item.createdDate || item.createdAt || item.receivedDate;
    if (type === "discrepancy") return item.updatedDate || item.updatedAt || item.createdDate || item.createdAt || item.reportedAt;
    return item.updatedDate || item.updatedAt || item.createdDate || item.createdAt;
  };

  const checkDateRange = (dateStr) => {
    if (!fromDate && !toDate) return true;
    if (!dateStr) return false;
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return true;
    if (fromDate) {
      const start = new Date(fromDate);
      start.setHours(0, 0, 0, 0);
      if (d < start) return false;
    }
    if (toDate) {
      const end = new Date(toDate);
      end.setHours(23, 59, 59, 999);
      if (d > end) return false;
    }
    return true;
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, query, supplierFilter, statusFilter, fromDate, toDate]);

  const filteredProposals = useMemo(() => {
    const q = normalize(query);
    const list = Array.isArray(purchaseProposals) ? purchaseProposals : [];
    return list.filter((item) => {
      if (supplierFilter && item.supplierId && Number(item.supplierId) !== Number(supplierFilter)) return false;
      if (statusFilter) {
        const itemStatusUpper = String(item.status || "").toUpperCase();
        const filterUpper = String(statusFilter).toUpperCase();
        const hasPo = Boolean(item.purchaseOrderId || (item.purchaseOrderCode && item.purchaseOrderCode !== "Chưa tạo PO"));
        const effectiveStatus = (itemStatusUpper === "POCREATED" || itemStatusUpper === "ORDERED" || hasPo) ? "POCREATED" : itemStatusUpper;
        if (effectiveStatus !== filterUpper) return false;
      }
      if (fromDate || toDate) {
        const cDate = getItemCreatedDate(item, "proposal");
        if (!checkDateRange(cDate)) return false;
      }
      if (q) {
        const codeMatch = normalize(item.proposalCode).includes(q);
        const titleMatch = normalize(item.title).includes(q);
        const orderCodeMatch = normalize(item.purchaseOrderCode).includes(q);
        if (!codeMatch && !titleMatch && !orderCodeMatch) return false;
      }
      return true;
    });
  }, [purchaseProposals, query, supplierFilter, statusFilter, fromDate, toDate]);

  const isMatchBatch = (batch, q, sFilter, stFilter, fDate, tDate, recList, suppList) => {
    if (sFilter && Number(batch.supplierId) !== Number(sFilter)) return false;
    const receivingRecord = recList.find((record) => Number(record.batchId) === Number(batch.batchId));
    const isCancelled = ["Cancelled", "Canceled"].includes(batch.status);
    const isPendingSend = !isCancelled && ["PendingSend", "Draft", "Pending"].includes(batch.status || "PendingSend");
    const isDelivering = !isCancelled && ["Delivering", "AwaitingDelivery"].includes(batch.status);
    const isAwaitingReceiving = !isCancelled && (batch.status === "AwaitingReceiving" || (receivingRecord && isDelivering));

    let displayStatus = batch.status || "PendingSend";
    if (isCancelled) displayStatus = "Cancelled";
    else if (isAwaitingReceiving) displayStatus = "AwaitingReceiving";
    else if (isPendingSend) displayStatus = "PendingSend";
    else if (isDelivering) displayStatus = "Delivering";

    if (stFilter) {
      if (stFilter === "PendingSend" && !isPendingSend) return false;
      else if (stFilter === "Delivering" && !isDelivering) return false;
      else if (stFilter === "Cancelled" && !isCancelled) return false;
      else if (stFilter === "AwaitingReceiving" && !isAwaitingReceiving) return false;
      else if (!["PendingSend", "Delivering", "Cancelled", "AwaitingReceiving"].includes(stFilter) && stFilter !== displayStatus) return false;
    }
    if (fDate || tDate) {
      const cDate = getItemCreatedDate(batch, "batch");
      if (!checkDateRange(cDate)) return false;
    }
    if (q) {
      const codeMatch = normalize(batch.batchCode).includes(q);
      const receivingCodeMatch = receivingRecord ? normalize(receivingRecord.receivingCode).includes(q) : false;
      const supplier = suppList.find((s) => s.supplierId === batch.supplierId);
      const supplierMatch = supplier ? normalize(supplier.supplierName).includes(q) : false;
      if (!codeMatch && !receivingCodeMatch && !supplierMatch) return false;
    }
    return true;
  };

  const getAllDescendantBatchIds = (parentBatchId, allBatches) => {
    const result = [];
    const queue = [Number(parentBatchId)];
    while (queue.length > 0) {
      const curr = queue.shift();
      const children = allBatches.filter((b) => Number(b.parentBatchId) === curr);
      for (const child of children) {
        result.push(Number(child.batchId));
        queue.push(Number(child.batchId));
      }
    }
    return result;
  };

  const filteredBatches = useMemo(() => {
    const q = normalize(query);
    const list = Array.isArray(batches) ? batches : [];
    const recList = Array.isArray(receivingRecords) ? receivingRecords : [];
    const suppList = Array.isArray(suppliers) ? suppliers : [];

    // Chỉ lấy PO gốc làm dòng chính (PO bổ sung sẽ hiển thị dạng nhánh con dưới PO gốc)
    return list.filter((batch) => {
      const isChild = Boolean(batch.parentBatchId && list.some((parent) => Number(parent.batchId) === Number(batch.parentBatchId)));
      if (isChild) return false;

      const selfMatches = isMatchBatch(batch, q, supplierFilter, statusFilter, fromDate, toDate, recList, suppList);
      if (selfMatches) return true;

      // Nếu PO gốc không khớp trực tiếp, kiểm tra xem có bất kỳ PO bổ sung hậu duệ nào khớp không
      const descendantIds = getAllDescendantBatchIds(batch.batchId, list);
      const hasMatchingChild = descendantIds.some((descId) => {
        const child = list.find((b) => Number(b.batchId) === descId);
        return child && isMatchBatch(child, q, supplierFilter, statusFilter, fromDate, toDate, recList, suppList);
      });

      return hasMatchingChild;
    });
  }, [batches, receivingRecords, suppliers, query, supplierFilter, statusFilter, fromDate, toDate]);

  const isMatchReceiving = (record, q, sFilter, stFilter, fDate, tDate, batchList) => {
    const batch = batchList.find((b) => Number(b.batchId) === Number(record.batchId));
    if (sFilter) {
      const suppId = record.supplierId || batch?.supplierId;
      if (suppId && Number(suppId) !== Number(sFilter)) return false;
    }
    if (stFilter && record.status !== stFilter) return false;
    if (fDate || tDate) {
      const cDate = getItemCreatedDate(record, "receiving");
      if (!checkDateRange(cDate)) return false;
    }
    if (q) {
      const codeMatch = normalize(record.receivingCode).includes(q);
      const poCodeMatch = batch ? normalize(batch.batchCode).includes(q) : false;
      const suppNameMatch = normalize(record.supplierName).includes(q);
      if (!codeMatch && !poCodeMatch && !suppNameMatch) return false;
    }
    return true;
  };

  const filteredReceivingRecords = useMemo(() => {
    const q = normalize(query);
    const list = Array.isArray(receivingRecords) ? receivingRecords : [];
    const batchList = Array.isArray(batches) ? batches : [];

    // Chỉ lấy phiếu nhập gốc làm dòng chính (phiếu nhập bổ sung sẽ hiển thị dạng nhánh con)
    return list.filter((record) => {
      const childBatch = batchList.find((b) => Number(b.batchId) === Number(record.batchId));
      const parentBatchId = record.parentBatchId || childBatch?.parentBatchId;
      const isChild = Boolean(parentBatchId && list.some((root) => Number(root.batchId) === Number(parentBatchId)));
      if (isChild) return false;

      const selfMatches = isMatchReceiving(record, q, supplierFilter, statusFilter, fromDate, toDate, batchList);
      if (selfMatches) return true;

      // Kiểm tra xem có phiếu nhập bổ sung hậu duệ nào khớp không
      const descendantBatchIds = getAllDescendantBatchIds(record.batchId, batchList);
      const hasMatchingChild = list.some((child) => {
        if (child.receivingRecordId === record.receivingRecordId) return false;
        return descendantBatchIds.includes(Number(child.batchId)) &&
          isMatchReceiving(child, q, supplierFilter, statusFilter, fromDate, toDate, batchList);
      });

      return hasMatchingChild;
    });
  }, [receivingRecords, batches, query, supplierFilter, statusFilter, fromDate, toDate]);

  const filteredDiscrepancies = useMemo(() => {
    const q = normalize(query);
    const list = Array.isArray(discrepancyReports) ? discrepancyReports : [];
    const batchList = Array.isArray(batches) ? batches : [];
    return list.filter((report) => {
      if (supplierFilter) {
        const batch = batchList.find((b) => Number(b.batchId) === Number(report.batchId));
        if (batch && Number(batch.supplierId) !== Number(supplierFilter)) return false;
      }
      if (statusFilter && report.status !== statusFilter) return false;
      if (fromDate || toDate) {
        const cDate = getItemCreatedDate(report, "discrepancy");
        if (!checkDateRange(cDate)) return false;
      }
      if (q) {
        const codeMatch = normalize(report.receivingCode).includes(q);
        const batchMatch = normalize(report.batchCode).includes(q);
        if (!codeMatch && !batchMatch) return false;
      }
      return true;
    });
  }, [discrepancyReports, batches, query, supplierFilter, statusFilter, fromDate, toDate]);

  const PAGE_SIZE = 5;

  const currentList = useMemo(() => {
    if (activeTab === "orders") return filteredBatches;
    if (activeTab === "receiving") return filteredReceivingRecords;
    if (activeTab === "discrepancies") return filteredDiscrepancies;
    return [];
  }, [activeTab, filteredBatches, filteredReceivingRecords, filteredDiscrepancies]);

  const totalPages = Math.ceil(currentList.length / PAGE_SIZE) || 1;

  const paginatedList = useMemo(() => {
    return currentList.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  }, [currentList, currentPage]);

  const hasActiveFilter = Boolean(query || supplierFilter || statusFilter || fromDate || toDate);
  
  // Modals state
  const [isViewPoModalOpen, setIsViewPoModalOpen] = useState(false);

  const [isReceivingModalOpen, setIsReceivingModalOpen] = useState(false);
  const [receivingBatchId, setReceivingBatchId] = useState(null);
  const [receivingForm, setReceivingForm] = useState({ receivedDate: "", notes: "", warehouseId: "" });

  const [isDiscrepancyModalOpen, setIsDiscrepancyModalOpen] = useState(false);
  const [discrepancyBatchId, setDiscrepancyBatchId] = useState(null);
  const [discrepancyNotes, setDiscrepancyNotes] = useState("");
  const [discrepancyItemNotes, setDiscrepancyItemNotes] = useState({});

  const [proposalToApprove, setProposalToApprove] = useState(null);
  const [proposalToReject, setProposalToReject] = useState(null);
  const [proposalRejectionReason, setProposalRejectionReason] = useState("");
  const [proposalActionLoading, setProposalActionLoading] = useState(false);

  const handleApproveProposal = async () => {
    if (!proposalToApprove) return;
    const targetId = proposalToApprove.purchaseProposalId || proposalToApprove.proposalId || proposalToApprove.id;
    if (!targetId) return setError("Không tìm thấy mã đơn đề xuất.");
    setProposalActionLoading(true);
    try {
      await purchaseProposalService.approve(targetId);
      setProposalToApprove(null);
      setSuccessMessage(`Đã duyệt thành công đơn đề xuất ${proposalToApprove.proposalCode || ""}`);
      await loadData();
    } catch (cause) {
      alert(apiErrorMessage(cause, "Không thể duyệt đơn đề xuất."));
    } finally {
      setProposalActionLoading(false);
    }
  };

  const handleRejectProposal = async () => {
    if (!proposalToReject) return;
    const targetId = proposalToReject.purchaseProposalId || proposalToReject.proposalId || proposalToReject.id;
    if (!targetId) return setError("Không tìm thấy mã đơn đề xuất.");
    if (!proposalRejectionReason.trim()) {
      alert("Vui lòng nhập lý do từ chối.");
      return;
    }
    setProposalActionLoading(true);
    try {
      await purchaseProposalService.reject(targetId, proposalRejectionReason.trim());
      setProposalToReject(null);
      setProposalRejectionReason("");
      setSuccessMessage(`Đã từ chối đơn đề xuất ${proposalToReject.proposalCode || ""}`);
      await loadData();
    } catch (cause) {
      alert(apiErrorMessage(cause, "Không thể từ chối đơn đề xuất."));
    } finally {
      setProposalActionLoading(false);
    }
  };

  const [proposalToCreatePo, setProposalToCreatePo] = useState(null);
  const [createPoForm, setCreatePoForm] = useState({
    supplierId: "",
    orderDate: new Date().toISOString().slice(0, 10),
    expectedShipDate: "",
    paymentMethod: "Chuyển khoản",
    notes: "",
  });
  const [createPoLoading, setCreatePoLoading] = useState(false);

  const handleCreatePoFromProposal = async (e) => {
    e.preventDefault();
    if (!proposalToCreatePo) return;
    if (!createPoForm.supplierId) {
      alert("Vui lòng chọn Nhà cung cấp.");
      return;
    }
    const targetId = proposalToCreatePo.purchaseProposalId || proposalToCreatePo.proposalId || proposalToCreatePo.id;
    setCreatePoLoading(true);
    try {
      const createdPo = await purchaseProposalService.createPurchaseOrder(targetId, {
        supplierId: Number(createPoForm.supplierId),
        orderDate: createPoForm.orderDate ? new Date(createPoForm.orderDate).toISOString() : null,
        expectedShipDate: createPoForm.expectedShipDate ? new Date(createPoForm.expectedShipDate).toISOString() : null,
        paymentMethod: createPoForm.paymentMethod?.trim() || null,
        notes: createPoForm.notes?.trim() || null,
      });
      setProposalToCreatePo(null);
      setSuccessMessage(`Đã tạo thành công Đơn nhập hàng ${createdPo.batchCode || ""} từ đề xuất!`);
      await loadData();
      if (createdPo?.batchId) {
        navigate(`/supplier-batch-management/orders/${createdPo.batchId}`);
      }
    } catch (cause) {
      alert(apiErrorMessage(cause, "Không thể tạo đơn nhập hàng từ đề xuất."));
    } finally {
      setCreatePoLoading(false);
    }
  };

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [
        nextSuppliers,
        nextBatches,
        nextTypes,
        nextBrands,
        nextModels,
        nextWarehouses,
        nextReceivingResult,
        nextDiscrepancies,
        nextProposals,
        nextSpareParts,
        nextUsers,
      ] = await Promise.all([
        supplierService.getAll().catch(() => []),
        batchService.getAll().catch(() => []),
        instrumentTypeService.getAll().catch(() => []),
        brandService.getAll().catch(() => []),
        instrumentModelService.getAll().catch(() => []),
        warehouseService.getAll().catch(() => []),
        receivingService.getAll({ page: 1, pageSize: 100 }).catch(() => ({ items: [] })),
        discrepancyService.getAll().catch(() => []),
        purchaseProposalService.getAll().catch(() => []),
        sparePartService.getAll().catch(() => []),
        userService.getEveryUser().catch(() => ({ items: [] })),
      ]);

      const safeBatches = Array.isArray(nextBatches) ? nextBatches : (nextBatches?.items || []);
      const details = await Promise.all(safeBatches.map((batch) => batchService.getById(batch.batchId).catch(() => batch)));

      const receivingItems = Array.isArray(nextReceivingResult?.items) ? nextReceivingResult.items : (Array.isArray(nextReceivingResult) ? nextReceivingResult : []);
      const fullReceivingRecords = await Promise.all(receivingItems.map((record) => receivingService.getById(record.receivingRecordId).catch(() => record)));

      const safeSuppliers = Array.isArray(nextSuppliers) ? nextSuppliers : (nextSuppliers?.items || []);
      const safeTypes = Array.isArray(nextTypes) ? nextTypes : (nextTypes?.items || []);
      const safeBrands = Array.isArray(nextBrands) ? nextBrands : (nextBrands?.items || []);
      const safeModels = Array.isArray(nextModels) ? nextModels : (nextModels?.items || []);
      const safeWarehouses = Array.isArray(nextWarehouses) ? nextWarehouses : (nextWarehouses?.items || []);
      const safeDiscrepancies = Array.isArray(nextDiscrepancies) ? nextDiscrepancies : (nextDiscrepancies?.items || []);
      const safeProposals = Array.isArray(nextProposals) ? nextProposals : (nextProposals?.items || nextProposals?.data || []);
      const safeSpareParts = Array.isArray(nextSpareParts) ? nextSpareParts : (nextSpareParts?.items || []);
      const userList = nextUsers?.items || (Array.isArray(nextUsers) ? nextUsers : []);
      const safeTechnicians = userList.filter((u) => u.roleId === 5 || String(u.roleName || u.role?.roleName || "").toLowerCase().includes("repair") || String(u.roleCode || "").toUpperCase() === "REPAIR_TECHNICIAN");

      setSuppliers(safeSuppliers);
      setTypes(safeTypes);
      setBrands(safeBrands);
      setModels(safeModels);
      setWarehouses(safeWarehouses);
      setTechnicians(safeTechnicians);
      setReceivingRecords(receivingItems);
      setReceivingDetails(Object.fromEntries(fullReceivingRecords.filter(Boolean).map((record) => [record.receivingRecordId, record])));
      setDiscrepancyReports(safeDiscrepancies);
      setPurchaseProposals(safeProposals);
      setSpareParts(safeSpareParts);
      setBatches(safeBatches);
      setBatchDetails(Object.fromEntries(details.filter(Boolean).map((detail) => [detail.batchId, detail])));
      setSelectedBatchId((current) => current || safeBatches[0]?.batchId || null);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải dữ liệu lô hàng."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);


  const selectedBatch = batchDetails[selectedBatchId];
  const selectedSupplier = suppliers.find((item) => item.supplierId === selectedBatch?.supplierId);
  const receivingBatch = batchDetails[receivingBatchId]
    || batches.find((batch) => batch.batchId === receivingBatchId)
    || null;

  const isSparePartBatchItem = (item) => {
    if (!item) return false;
    if (item.isSparePart === true) return true;
    if (item.isSparePart === false && !item.sparePartId && !item.partCode && !item.sparePartCode) return false;
    if (Number(item.sparePartId) > 0) return true;
    if (Boolean(item.partCode) || Boolean(item.sparePartCode)) return true;
    if (Boolean(item.partCategory) || Boolean(item.sparePartCategory)) return true;
    const name = normalize(item.partName || item.instrumentName || "");
    if (name && spareParts.some((sp) => normalize(sp.partName) === name || normalize(sp.partCode) === name)) return true;
    if (name && (name.includes("linh kiện") || name.includes("linh kien") || name.includes("spare part"))) return true;
    return false;
  };

  const getBatchCounts = (batch) => {
    const detail = batchDetails[batch.batchId];
    const items = detail?.batchItems || batch?.batchItems || [];
    if (items.length > 0) {
      const inst = items.reduce((sum, it) => sum + (!isSparePartBatchItem(it) ? Number(it.quantity || 0) : 0), 0);
      const parts = items.reduce((sum, it) => sum + (isSparePartBatchItem(it) ? Number(it.quantity || 0) : 0), 0);
      return { instrumentCount: inst, sparePartCount: parts };
    }
    return {
      instrumentCount: Number(batch?.instrumentCount || detail?.instrumentCount || 0),
      sparePartCount: Number(batch?.sparePartCount || detail?.sparePartCount || 0),
    };
  };

  const rootBatches = useMemo(() => {
    return batches.filter(
      (b) => !(b.parentBatchId && batches.some((p) => Number(p.batchId) === Number(b.parentBatchId)))
    );
  }, [batches]);

  const { instrumentCount, partCount } = useMemo(() => {
    let totalInst = 0;
    let totalParts = 0;
    for (const batch of rootBatches) {
      const counts = getBatchCounts(batch);
      totalInst += counts.instrumentCount;
      totalParts += counts.sparePartCount;
    }
    return { instrumentCount: totalInst, partCount: totalParts };
  }, [rootBatches, batchDetails, spareParts]);

  const openReceivingModal = async (batchId) => {
    const batch = batchDetails[batchId]
      || batches.find((item) => item.batchId === batchId)
      || null;
    const now = new Date();
    const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);

    const defaultWh = warehouses.find(
      (w) => normalize(w.warehouseName) === normalize("PianoBeauty") || w.warehouseName === "Main Piano Warehouse"
    ) || warehouses[0];
    const initialWarehouseId = batch?.warehouseId || defaultWh?.warehouseId || "";

    setError("");
    setSelectedBatchId(batchId);
    setReceivingBatchId(batchId);
    setReceivingForm({
      receivedDate: localToday,
      notes: "",
      warehouseId: initialWarehouseId ? String(initialWarehouseId) : "",
      technicianId: "",
    });
    setIsReceivingModalOpen(true);

    if (!batchDetails[batchId]) {
      try {
        const detail = await batchService.getById(batchId);
        setBatchDetails((current) => ({ ...current, [batchId]: detail }));
        setReceivingForm((current) => ({
          ...current,
          warehouseId: current.warehouseId || detail.warehouseId || defaultWh?.warehouseId || "",
        }));
      } catch (cause) {
        setError(apiErrorMessage(cause, "Không thể tải chi tiết đơn PO."));
      }
    }
  };


  const createReceivingRecord = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    setLoading(true);
    try {
      const existingSummary = receivingRecords.find(
        (record) => Number(record.batchId) === Number(receivingBatchId),
      );
      if (existingSummary) {
        setIsReceivingModalOpen(false);
        navigate(`/supplier-batch-management/receiving/${existingSummary.receivingRecordId}`);
        return;
      }

      const defaultWh = warehouses.find(
        (w) => normalize(w.warehouseName) === normalize("PianoBeauty") || w.warehouseName === "Main Piano Warehouse"
      ) || warehouses[0];
      const targetWarehouseId = receivingForm.warehouseId || defaultWh?.warehouseId;

      const createdRecord = await receivingService.create({
          batchId: receivingBatchId,
          supplierId: receivingBatch?.supplierId || null,
          warehouseId: Number(targetWarehouseId),
          notes: receivingForm.notes,
          receivedDate: receivingForm.receivedDate,
          assignedTechnicianId: receivingForm.technicianId ? Number(receivingForm.technicianId) : null,
        });
      setSuccessMessage(`Đã tạo phiếu ${createdRecord.receivingCode} ở trạng thái đang kiểm hàng.`);
      setIsReceivingModalOpen(false);
      setReceivingBatchId(null);
      setReceivingForm({ receivedDate: "", notes: "", warehouseId: "", technicianId: "" });
      await loadData();
      setActiveTab("receiving");
      navigate(`/supplier-batch-management/receiving/${createdRecord.receivingRecordId}`);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
    setLoading(false);
  };

  const openReceivingDetail = async (receivingRecordId) => {
    setLoading(true); setError("");
    try {
      const detail = await receivingService.getById(receivingRecordId);
      setReceivingDetails((current) => ({ ...current, [receivingRecordId]: detail }));
      setSelectedReceivingId(receivingRecordId);
      setQuantityEntryDrafts({});
      setUnexpectedItemDraft({ instrumentTypeId: "", modelId: "", instrumentName: "", containerName: "", quantity: "", notes: "" });
      setIsReceivingDetailOpen(true);
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể tải chi tiết phiếu nhập.")); }
    finally { setLoading(false); }
  };

  const addQuantityEntry = async (comparison) => {
    const comparisonKey = comparison.batchItemId || `unexpected-${comparison.instrumentTypeId}-${comparison.modelId}-${comparison.instrumentName}`;
    const draft = quantityEntryDrafts[comparisonKey] || {};
    if (!draft.containerName?.trim() || Number(draft.quantity) <= 0) {
      return setError("Vui lòng nhập tên container/lô nhận và số lượng thực nhận lớn hơn 0.");
    }

    const isSparePart = comparison.isSparePart === true || comparison.sparePartId != null || Boolean(comparison.partCode);
    const pendingQty = Number(comparison.expectedQuantity || 0) - Number(comparison.actualQuantity || 0);
    const draftQty = Number(draft.quantity);
    
    let containerAddQty = draftQty;
    let unexpectedAddQty = 0;
    
    if (comparison.batchItemId && draftQty > pendingQty) {
      containerAddQty = Math.max(0, pendingQty);
      unexpectedAddQty = draftQty - containerAddQty;
    }

    setLoading(true); setError("");
    try {
      let detail;
      
      if (containerAddQty > 0 || !comparison.batchItemId) {
        detail = await receivingService.addQuantityEntry(selectedReceivingId, {
          batchItemId: comparison.batchItemId || null,
          instrumentTypeId: comparison.batchItemId ? null : comparison.instrumentTypeId,
          modelId: comparison.batchItemId ? null : comparison.modelId,
          instrumentName: comparison.batchItemId ? null : comparison.instrumentName,
          containerName: draft.containerName.trim(),
          quantity: containerAddQty,
          notes: draft.notes?.trim() || null,
        });
      }

      if (unexpectedAddQty > 0) {
        detail = await receivingService.addQuantityEntry(selectedReceivingId, {
          batchItemId: null,
          isSparePart: isSparePart,
          sparePartId: isSparePart && comparison.sparePartId ? Number(comparison.sparePartId) : null,
          partName: isSparePart ? (comparison.instrumentName || comparison.modelName || "") : null,
          instrumentTypeId: !isSparePart && comparison.instrumentTypeId ? Number(comparison.instrumentTypeId) : null,
          instrumentTypeName: !isSparePart ? (comparison.instrumentTypeName || null) : null,
          modelId: !isSparePart && comparison.modelId ? Number(comparison.modelId) : null,
          modelName: !isSparePart ? (comparison.modelName || null) : null,
          instrumentName: !isSparePart ? (comparison.instrumentName || comparison.modelName || null) : null,
          containerName: draft.containerName.trim(),
          quantity: unexpectedAddQty,
          notes: ["Sản phẩm supplier giao ngoài PO (Vượt số lượng PO)", draft.notes?.trim()].filter(Boolean).join("; "),
        });
      }

      setReceivingDetails((current) => ({ ...current, [selectedReceivingId]: detail }));
      setQuantityEntryDrafts((current) => ({ ...current, [comparisonKey]: { containerName: "", quantity: "", notes: "" } }));
      setSuccessMessage(`Đã ghi nhận ${draftQty} sản phẩm ${comparison.instrumentName || comparison.modelName} từ ${draft.containerName}.`);
      await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể thêm đợt thực nhận.")); }
    finally { setLoading(false); }
  };

  const addUnexpectedQuantityEntry = async () => {
    const draft = unexpectedItemDraft;
    const isPart = Boolean(draft.isSparePart);
    const typeName = draft.instrumentTypeName?.trim();
    const modelName = draft.modelName?.trim();
    const partName = draft.partName?.trim();
    const containerName = draft.containerName?.trim();
    const quantity = Number(draft.quantity || 0);

    if (isPart) {
      if (!partName || !containerName || quantity <= 0) {
        return setError("Vui lòng nhập đủ Tên linh kiện, Container và số lượng lớn hơn 0.");
      }
    } else {
      if (!typeName || !modelName || !containerName || quantity <= 0) {
        return setError("Vui lòng nhập đủ Loại đàn, Model, Container và số lượng lớn hơn 0.");
      }
    }

    setLoading(true); setError("");
    try {
      const detail = await receivingService.addQuantityEntry(selectedReceivingId, {
        batchItemId: null,
        isSparePart: isPart,
        sparePartId: isPart && draft.sparePartId ? Number(draft.sparePartId) : null,
        partName: isPart ? partName : null,
        instrumentTypeId: !isPart && draft.instrumentTypeId ? Number(draft.instrumentTypeId) : null,
        instrumentTypeName: !isPart ? typeName : null,
        modelId: !isPart && draft.modelId ? Number(draft.modelId) : null,
        modelName: !isPart ? modelName : null,
        instrumentName: !isPart ? (draft.instrumentName?.trim() || modelName) : null,
        containerName: containerName,
        quantity: quantity,
        notes: ["Sản phẩm supplier giao ngoài PO", draft.notes?.trim()].filter(Boolean).join("; "),
      });
      setReceivingDetails((current) => ({ ...current, [selectedReceivingId]: detail }));
      setUnexpectedItemDraft({ isSparePart: false, sparePartId: "", partName: "", instrumentTypeId: "", instrumentTypeName: "", modelId: "", modelName: "", instrumentName: "", containerName: "", quantity: "1", notes: "" });
      setSuccessMessage("Đã thêm sản phẩm ngoài PO. Sản phẩm này sẽ được đưa vào báo cáo sai lệch.");
      await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể thêm sản phẩm ngoài PO.")); }
    finally { setLoading(false); }
  };

  const completeReceivingRecord = async (receivingRecordId) => {
    setLoading(true); setError("");
    try {
      const detail = await receivingService.confirmQuantity(receivingRecordId);
      setSuccessMessage(`Đã hoàn tất ${detail.receivingCode} và cộng ${(detail.instruments || detail.batchItems || detail.quantityComparisons || []).length} đàn thực tế vào kho.`);
      setIsReceivingDetailOpen(false);
      await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể hoàn tất phiếu nhập kho.")); }
    finally { setLoading(false); }
  };

  const reportQuantityDiscrepancy = async (e) => {
    e.preventDefault();
    const po = batchDetails[discrepancyBatchId];
    const summary = receivingRecords.find((record) => Number(record.batchId) === Number(discrepancyBatchId));
    let recordId = summary?.receivingRecordId;
    setLoading(true); setError("");
    try {
      if (!recordId) {
        const createdRecord = await receivingService.create({
          batchId: discrepancyBatchId,
          supplierId: po?.supplierId || null,
          warehouseId: po?.warehouseId || warehouses[0]?.warehouseId || null,
          notes: "Tự động tạo để báo cáo sai lệch",
          receivedDate: new Date().toISOString().slice(0, 10)
        });
        recordId = createdRecord.receivingRecordId;
      }

      const itemNotesList = Object.entries(discrepancyItemNotes)
        .filter(([_, note]) => note.trim() !== "")
        .map(([id, note]) => {
          const batchItem = po?.batchItems?.find((bi, idx) => String(bi.batchItemId || idx) === id);
          const model = models.find(m => m.modelId === batchItem?.modelId);
          return `${model?.modelName || 'Sản phẩm'}: ${note.trim()}`;
        });

      const finalNotes = [
        discrepancyNotes.trim(),
        ...itemNotesList
      ].filter(Boolean).join("\n");

      await receivingService.reportQuantityDiscrepancy(recordId, finalNotes);
      setSuccessMessage("Đã gửi báo cáo sai lệch đến Manager.");
      setIsDiscrepancyModalOpen(false); setDiscrepancyNotes(""); setDiscrepancyItemNotes({}); await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể gửi báo cáo sai lệch.")); }
    finally { setLoading(false); }
  };

  const decideDiscrepancy = async (reportId, decision) => {
    setLoading(true); setError("");
    try {
      const result = await discrepancyService.decide(reportId, decision, decision === "AcceptActual" ? "Chấp nhận số lượng thực tế." : "Yêu cầu giao bổ sung số lượng thiếu.");
      setSuccessMessage(decision === "AcceptActual" ? "Đã chấp nhận sai lệch và cộng số lượng thực tế vào kho." : `Đã tạo PO bổ sung ${result.supplementalBatchCode}.`);
      await loadData();
    } catch (cause) { setError(apiErrorMessage(cause, "Không thể xử lý báo cáo sai lệch.")); }
    finally { setLoading(false); }
  };

  const handleSendOrder = async (batchId) => {
    if (!window.confirm("Bạn có chắc chắn muốn gửi đơn hàng này đến nhà cung cấp? Trạng thái sẽ chuyển sang 'Đang giao'.")) return;
    setLoading(true);
    setError("");
    try {
      await batchService.updateStatus(batchId, "Delivering");
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể gửi đơn hàng."));
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async (batchId) => {
    if (!window.confirm("Bạn có chắc chắn muốn hủy đơn hàng này? Trạng thái sẽ chuyển sang 'Hủy bỏ'.")) return;
    setLoading(true);
    setError("");
    try {
      await batchService.updateStatus(batchId, "Cancelled");
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể hủy đơn hàng."));
    } finally {
      setLoading(false);
    }
  };

  const batchItemsList = batchDetails[selectedBatchId]?.batchItems || [];
  const instrumentBatchItems = batchItemsList.filter((item) => !isSparePartBatchItem(item));
  const sparePartBatchItems = batchItemsList.filter(isSparePartBatchItem);
  const sparePartById = new Map(spareParts.map((part) => [String(part.sparePartId), part]));
  const sparePartByName = new Map(spareParts.map((part) => [normalize(part.partName), part]));
  const resolveSparePart = (item) => sparePartById.get(String(item.sparePartId))
    || sparePartByName.get(normalize(item.partName || item.instrumentName));
  const defaultWarehouse = warehouses.find(
    (w) => normalize(w.warehouseName) === normalize("PianoBeauty") || w.warehouseName === "Main Piano Warehouse"
  ) || warehouses[0];
  const defaultWarehouseId = defaultWarehouse?.warehouseId ? String(defaultWarehouse.warehouseId) : "";
  const selectedWarehouse = warehouses.find((item) => item.warehouseId === selectedBatch?.warehouseId);
  const selectedReceivingDetail = receivingDetails[selectedReceivingId];
  const receivingIsMatched = Boolean(selectedReceivingDetail?.quantityComparisons?.length)
    && selectedReceivingDetail.quantityComparisons.every((item) => item.status === "Matched");
  const unexpectedModels = models.filter((model) => Number(model.instrumentTypeId) === Number(unexpectedItemDraft.instrumentTypeId));
  const knownReceivingNames = [...new Set([
    ...purchaseProposals.flatMap((proposal) => proposal.items || []).map((item) => item.instrumentName),
    ...Object.values(batchDetails).flatMap((batch) => batch.batchItems || []).map((item) => item.instrumentName),
  ].filter(Boolean))];
  const formatDate = (value) => value
    ? new Intl.DateTimeFormat("vi-VN").format(new Date(value))
    : "-";
  const formatPrice = (value) => Number.isFinite(Number(value))
    ? new Intl.NumberFormat("vi-VN").format(Number(value))
    : "-";
  const visibleInstruments = batchItemsList.filter((item) => {
    const model = models.find(m => m.modelId === item.modelId);
    return (!typeFilter || item.instrumentTypeId === Number(typeFilter)) &&
    (!brandFilter || model?.brand?.brandId === Number(brandFilter)) &&
    (!statusFilter || item.condition === statusFilter) &&
    (!query || [item.serialNumber, model?.modelName].some((value) => value?.toLowerCase().includes(query.toLowerCase())));
  });

  const renderBatchTree = (b, level = 0, rootIndex = null) => {
    const receivingRecord = receivingRecords.find((record) => Number(record.batchId) === Number(b.batchId));
    const hasReceivingRecord = Boolean(receivingRecord);
    const isCancelled = ["Cancelled", "Canceled"].includes(b.status);
    const isPendingSend = !isCancelled && ["PendingSend", "Draft", "Pending"].includes(b.status || "PendingSend");
    const isDelivering = !isCancelled && ["Delivering", "AwaitingDelivery"].includes(b.status);
    const isAwaitingReceiving = !isCancelled && (b.status === "AwaitingReceiving" || (hasReceivingRecord && isDelivering));
    const isReceived = hasReceivingRecord || b.status === "Received" || b.receivedDate;

    let displayStatus = purchaseOrderStatusLabels[b.status] || b.status || "Chờ gửi đơn";
    if (isCancelled) displayStatus = "Hủy bỏ";
    else if (isAwaitingReceiving) displayStatus = "Chờ nhập kho";
    else if (isPendingSend) displayStatus = "Chờ gửi đơn";
    else if (isDelivering) displayStatus = "Đang giao";

    const badgeClass = isCancelled
      ? "sbm-badge-red"
      : b.status === "Completed"
      ? "sbm-badge-green"
      : isAwaitingReceiving
      ? "sbm-badge-yellow"
      : isDelivering
      ? "sbm-badge-purple"
      : isPendingSend
      ? "sbm-badge-blue"
      : ["PartiallyReceived", "Inspecting", "WaitingSupplemental", "PendingSupplementalPO"].includes(b.status)
      ? "sbm-badge-purple"
      : "sbm-badge-gray";
      
    const batchDetail = batchDetails[b.batchId];
    const batchItemsForQty = batchDetail?.batchItems || [];
    const instrumentQty = batchItemsForQty.reduce((sum, item) => sum + (!isSparePartBatchItem(item) ? Number(item.quantity || 0) : 0), 0) || batchDetail?.instrumentCount || b.instrumentCount || 0;
    const partQty = batchItemsForQty.reduce((sum, item) => sum + (isSparePartBatchItem(item) ? Number(item.quantity || 0) : 0), 0) || batchDetail?.sparePartCount || b.sparePartCount || 0;

    const childBatches = batches.filter((child) => Number(child.parentBatchId) === Number(b.batchId));
    const isRoot = level === 0;
    const isCollapsed = collapsedBatchIds.has(b.batchId);

    return (
      <Fragment key={`batch-${b.batchId}`}>
        <tr
          className={`${selectedBatchId === b.batchId ? 'active-row' : ''} ${!isRoot ? 'sbm-child-row' : ''}`}
          onClick={() => setSelectedBatchId(b.batchId)}
          style={{
            cursor: 'pointer',
            background: !isRoot ? (level % 2 === 1 ? '#faf5ff' : '#f5f3ff') : undefined
          }}
        >
          <td
            className="sbm-text-muted"
            style={!isRoot ? { textAlign: 'center', color: '#8b5cf6', fontWeight: 'bold' } : undefined}
          >
            {isRoot ? rootIndex : "↳"}
          </td>
          <td>
            {isRoot ? (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <div className={selectedBatchId === b.batchId ? 'sbm-status-dot active' : 'sbm-status-dot inactive'}></div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div className="sbm-text-bold">{b.batchCode}</div>
                    {childBatches.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => toggleBatchCollapse(b.batchId, e)}
                        style={{
                          background: isCollapsed ? "#fef3c7" : "#ede9fe",
                          border: `1px solid ${isCollapsed ? "#fcd34d" : "#ddd6fe"}`,
                          borderRadius: "4px",
                          cursor: "pointer",
                          width: "22px",
                          height: "22px",
                          padding: 0,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: isCollapsed ? "#b45309" : "#6d28d9",
                        }}
                        title={isCollapsed ? `Mở rộng (${childBatches.length} đơn PO con)` : "Thu gọn đơn PO con"}
                      >
                        {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                      </button>
                    )}
                  </div>
                  {receivingRecord && <div className="sbm-receiving-code">{receivingRecord.receivingCode}</div>}
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', paddingLeft: `${12 + (level - 1) * 20}px` }}>
                <span style={{ color: '#8b5cf6', fontWeight: 'bold' }}>↳</span>
                <span className="sbm-badge sbm-badge-purple" style={{ fontSize: '11px', padding: '2px 6px', whiteSpace: 'nowrap' }}>
                  {level > 1 ? `PO bổ sung #${level}` : "PO bổ sung"}
                </span>
                <div>
                  <div className="sbm-text-bold" style={{ color: '#6d28d9' }}>{b.batchCode}</div>
                  {receivingRecord && <div className="sbm-receiving-code">{receivingRecord.receivingCode}</div>}
                </div>
              </div>
            )}
          </td>
          <td><span className="sbm-badge sbm-badge-purple">{suppliers.find((s) => s.supplierId === b.supplierId)?.supplierName || '-'}</span></td>
          <td className="sbm-text-bold">
            <span style={{ color: '#0f172a' }}>{instrumentQty} đàn</span> <span style={{ color: '#94a3b8', margin: '0 4px' }}>&amp;</span> <span style={{ color: '#0f172a' }}>{partQty} linh kiện</span>
          </td>
          <td>
            <span className={`sbm-badge ${badgeClass}`}>
              {displayStatus}
            </span>
          </td>
          <td>{formatDate(getItemCreatedDate(b, "batch"))}</td>
          <td>{formatDate(getItemUpdatedDate(b, "batch"))}</td>
          <td className="sbm-actions-cell">
            <div className="sbm-table-actions">
              <button type="button" className="sbm-btn sbm-btn-outline sbm-table-btn" onClick={(e) => { e.stopPropagation(); navigate(`/supplier-batch-management/orders/${b.batchId}`); }}>Xem chi tiết</button>
              <button type="button" className="sbm-btn sbm-btn-outline sbm-table-btn" onClick={(e) => { e.stopPropagation(); batchService.exportExcel(b.batchId, `${b.batchCode}.xls`).catch((cause) => setError(apiErrorMessage(cause, "Không thể xuất Excel."))); }}><Download size={14} /> Excel</button>
              {isPendingSend && (
                <>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary sbm-table-btn"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      handleSendOrder(b.batchId);
                    }}
                  >
                    Gửi đơn
                  </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-table-btn"
                    style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5" }}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      handleCancelOrder(b.batchId);
                    }}
                  >
                    Hủy đơn
                  </button>
                </>
              )}
              {isDelivering && !hasReceivingRecord && (
                <button
                  type="button"
                  className="sbm-btn sbm-btn-primary sbm-table-btn"
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    openReceivingModal(b.batchId);
                  }}
                >
                  Tạo Phiếu Nhập Kho
                </button>
              )}
              {hasReceivingRecord && receivingRecord && (
                <button type="button" className="sbm-btn sbm-btn-primary sbm-table-btn" onClick={(e) => { e.stopPropagation(); navigate(`/supplier-batch-management/receiving/${receivingRecord.receivingRecordId}`); }}>
                  Xem phiếu nhập
                </button>
              )}
            </div>
          </td>
        </tr>

        {/* Đệ quy hiển thị các đơn PO bổ sung con */}
        {!isCollapsed && childBatches.map((childBatch) => renderBatchTree(childBatch, level + 1))}
      </Fragment>
    );
  };

  const renderReceivingTree = (record, level = 0, rootIndex = null) => {
    const isRoot = level === 0;
    const isCollapsed = collapsedReceivingIds.has(record.receivingRecordId);
    const childRecords = receivingRecords.filter((child) => {
      if (child.receivingRecordId === record.receivingRecordId) return false;
      const b = batches.find((entry) => Number(entry.batchId) === Number(child.batchId));
      const pId = child.parentBatchId || b?.parentBatchId;
      return pId && Number(pId) === Number(record.batchId);
    });

    return (
      <Fragment key={`rec-${record.receivingRecordId}`}>
        <tr
          className={!isRoot ? 'sbm-child-row' : ''}
          style={!isRoot ? { background: level % 2 === 1 ? '#faf5ff' : '#f5f3ff' } : undefined}
        >
          <td
            className="sbm-text-muted"
            style={!isRoot ? { textAlign: 'center', color: '#8b5cf6', fontWeight: 'bold' } : undefined}
          >
            {isRoot ? rootIndex : "↳"}
          </td>
          <td>
            {isRoot ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <b>{record.receivingCode}</b>
                {childRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => toggleReceivingCollapse(record.receivingRecordId, e)}
                    style={{
                      background: isCollapsed ? "#fef3c7" : "#ede9fe",
                      border: `1px solid ${isCollapsed ? "#fcd34d" : "#ddd6fe"}`,
                      borderRadius: "4px",
                      cursor: "pointer",
                      width: "22px",
                      height: "22px",
                      padding: 0,
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: isCollapsed ? "#b45309" : "#6d28d9",
                    }}
                    title={isCollapsed ? `Mở rộng (${childRecords.length} phiếu con)` : "Thu gọn phiếu con"}
                  >
                    {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                  </button>
                )}
              </div>
            ) : (
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', paddingLeft: `${12 + (level - 1) * 20}px` }}>
                <span style={{ color: '#8b5cf6', fontWeight: 'bold' }}>↳</span>
                <span className="sbm-badge sbm-badge-purple" style={{ fontSize: '11px', padding: '2px 6px', whiteSpace: 'nowrap' }}>
                  {level > 1 ? `Phiếu bổ sung #${level}` : "Phiếu bổ sung"}
                </span>
                <b style={{ color: '#6d28d9' }}>{record.receivingCode}</b>
              </div>
            )}
          </td>
          <td>{formatDate(record.receivedDate)}</td>
          <td><span className={`sbm-badge ${getReceivingStatusBadgeClass(record.status)}`}>{formatReceivingStatus(record.status)}</span></td>
          <td>{formatDate(getItemCreatedDate(record, "receiving"))}</td>
          <td>{formatDate(getItemUpdatedDate(record, "receiving"))}</td>
          <td>
            <button
              type="button"
              className="sbm-btn sbm-btn-outline sbm-table-btn"
              onClick={() => navigate(`/supplier-batch-management/receiving/${record.receivingRecordId}`)}
            >
              Xem chi tiết
            </button>
          </td>
        </tr>

        {/* Đệ quy hiển thị các phiếu nhập bổ sung con */}
        {!isCollapsed && childRecords.map((childRecord) => renderReceivingTree(childRecord, level + 1))}
      </Fragment>
    );
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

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
                  justifyContent: "space-between",
                  gap: "12px",
                  fontSize: "14px",
                  fontWeight: "600",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)",
                  animation: "fadeInDown 0.3s ease-out",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <CheckCircle2 size={20} style={{ color: "#16a34a", flexShrink: 0 }} />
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
                  justifyContent: "space-between",
                  gap: "12px",
                  fontSize: "14px",
                  fontWeight: "600",
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.12), 0 8px 10px -6px rgba(0, 0, 0, 0.08)",
                  animation: "fadeInDown 0.3s ease-out",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <XCircle size={20} style={{ color: "#dc2626", flexShrink: 0 }} />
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

        <div className="sbm-container" style={{ overflowY: 'auto' }}>
          {loading && <p>Đang tải dữ liệu...</p>}
          
          <div className="sbm-header">
            <div>
              <h1 className="sbm-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Building2 size={28} style={{ color: "#8f55d9" }} />
                Quản Lý Đơn Đặt Hàng &amp; Nhập Kho
              </h1>
            </div>
            <div className="sbm-header-actions">
              <button className="sbm-btn sbm-btn-outline" type="button">
                <Download size={18} color="#475569" />
                <span>Xuất Dữ Liệu Lô Hàng (CSV)</span>
              </button>
              <button
                className="sbm-btn sbm-btn-primary"
                type="button"
                onClick={() => navigate("/supplier-batch-management/create")}
              >
                <PlusCircle size={18} color="#ffffff" />
                <span>Tạo Đơn Đặt Hàng</span>
              </button>
            </div>
          </div>


          <div className="sbm-kpi-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Đối Tác</span>
                  <div className="sbm-kpi-value">{suppliers.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Building2 size={22} /></div>
              </div>
            </div>
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Đơn Hàng Ghi Nhận</span>
                  <div className="sbm-kpi-value">{batches.length}</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tổng Sản Phẩm Đặt</span>
                  <div className="sbm-kpi-value" style={{ fontSize: "16px" }}>
                    <span style={{ color: '#0f172a' }}>{instrumentCount} đàn</span>
                    <span style={{ color: '#94a3b8', margin: '0 4px', fontSize: '14px' }}>&amp;</span>
                    <span style={{ color: '#0f172a' }}>{partCount} linh kiện</span>
                  </div>
                </div>
                <div className="sbm-kpi-icon blue"><Music size={22} /></div>
              </div>
            </div>
          </div>

          <div className="sbm-workflow-tabs" role="tablist" aria-label="Luồng nhập kho">
            <button
              type="button"
              className={activeTab === "orders" ? "active" : ""}
              onClick={() => {
                setActiveTab("orders");
                setQuery("");
                setSupplierFilter("");
                setStatusFilter("");
                navigate("?tab=orders", { replace: true });
              }}
            >
              Đơn nhập hàng<span>{filteredBatches.length}</span>
            </button>
            <button
              type="button"
              className={activeTab === "receiving" ? "active" : ""}
              onClick={() => {
                setActiveTab("receiving");
                setQuery("");
                setSupplierFilter("");
                setStatusFilter("");
                navigate("?tab=receiving", { replace: true });
              }}
            >
              Phiếu nhập kho <span>{filteredReceivingRecords.length}</span>
            </button>
            <button
              type="button"
              className={activeTab === "discrepancies" ? "active" : ""}
              onClick={() => {
                setActiveTab("discrepancies");
                setQuery("");
                setSupplierFilter("");
                setStatusFilter("");
                navigate("?tab=discrepancies", { replace: true });
              }}
            >
              Báo cáo sai lệch <span>{filteredDiscrepancies.length}</span>
            </button>
          </div>

          <div className="sbm-filter-bar">
            <div className="sbm-filter-grid">
              <div className="sbm-filter-item" style={{ gridColumn: "span 2" }}>
                <label>Tìm Kiếm</label>
                <div className="sbm-input-wrapper">
                  <Search className="sbm-input-icon left" size={18} />
                  <input
                    type="text"
                    placeholder={
                      activeTab === "orders"
                        ? "Tìm kiếm mã PO, nhà cung cấp, mã phiếu nhập..."
                        : activeTab === "receiving"
                        ? "Tìm kiếm mã phiếu nhập kho, mã PO, nhà cung cấp..."
                        : "Tìm kiếm mã phiếu nhập, mã PO gốc..."
                    }
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  {query && (
                    <button
                      type="button"
                      style={{
                        position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)",
                        background: "none", border: "none", cursor: "pointer", color: "#64748b"
                      }}
                      onClick={() => setQuery("")}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              </div>

              <SearchableFilterSelect
                label="Nhà Cung Cấp"
                value={supplierFilter}
                options={suppliers.map((s) => ({ id: s.supplierId, label: s.supplierName }))}
                placeholder="Tất cả NCC"
                onChange={(val) => setSupplierFilter(val)}
              />

              <div className="sbm-filter-item">
                <label>Trạng Thái</label>
                <div className="sbm-input-wrapper">
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="">Tất cả trạng thái</option>

                    {activeTab === "orders" && (
                      <>
                        <option value="PendingSend">Chờ gửi đơn</option>
                        <option value="Delivering">Đang giao</option>
                        <option value="AwaitingReceiving">Chờ nhập kho</option>
                        <option value="PartiallyReceived">Đã nhận một phần</option>
                        <option value="Inspecting">Đang kiểm hàng</option>
                        <option value="WaitingSupplemental">Chờ PO bổ sung</option>
                        <option value="Completed">Hoàn tất</option>
                        <option value="Cancelled">Hủy bỏ</option>
                      </>
                    )}
                    {activeTab === "receiving" && (
                      <>
                        <option value="Draft">Đã tạo phiếu</option>
                        <option value="Inspecting">Đang kiểm hàng</option>
                        <option value="AwaitingManager">Chờ Manager</option>
                        <option value="WaitingSupplemental">Chờ PO bổ sung</option>
                        <option value="Completed">Đã nhập kho</option>
                      </>
                    )}
                    {activeTab === "discrepancies" && (
                      <>
                        <option value="PendingManager">Chờ Manager xử lý</option>
                        <option value="AcceptActual">Đã chấp nhận thực tế</option>
                        <option value="RequestSupplement">Đã tạo PO bổ sung</option>
                      </>
                    )}
                  </select>
                  <ChevronDown className="sbm-input-icon right" size={18} />
                </div>
              </div>

              <div className="sbm-filter-item">
                <label>Từ Ngày Tạo</label>
                <div className="sbm-input-wrapper">
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    style={{ paddingLeft: "12px" }}
                  />
                </div>
              </div>

              <div className="sbm-filter-item">
                <label>Đến Ngày Tạo</label>
                <div className="sbm-input-wrapper">
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    style={{ paddingLeft: "12px" }}
                  />
                </div>
              </div>
            </div>

            <div className="sbm-filter-footer">
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm sbm-reset-filter-btn"
                onClick={() => {
                  setQuery("");
                  setSupplierFilter("");
                  setStatusFilter("");
                  setFromDate("");
                  setToDate("");
                }}
              >
                <RotateCcw size={15} /> Xóa bộ lọc
              </button>
            </div>
          </div>

          <div className="sbm-split-view">
            {/* Orders Panel */}
            {activeTab === "orders" && (
            <div className="sbm-panel" style={{ flex: 1 }}>
              <div className="sbm-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                <div className="sbm-panel-title">
                  <Database color="#8f55d9" size={20} />
                  <span>Danh Sách Đơn Nhập Hàng</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{ fontSize: '12px', padding: '4px 10px' }}
                    onClick={collapseAllBatches}
                    title="Chỉ hiển thị đơn PO mẹ, ẩn tất cả đơn PO con"
                  >
                    Thu gọn
                  </button>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    style={{ fontSize: '12px', padding: '4px 10px' }}
                    onClick={expandAllBatches}
                    title="Mở rộng tất cả đơn PO con"
                  >
                    Mở rộng tất cả
                  </button>
                </div>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table sbm-po-table">
                  <colgroup>
                    <col className="sbm-col-stt" style={{ width: "50px" }} />
                    <col className="sbm-col-code" />
                    <col className="sbm-col-supplier" />
                    <col className="sbm-col-quantity" />
                    <col className="sbm-col-status" />
                    <col className="sbm-col-created" />
                    <col className="sbm-col-updated" />
                    <col className="sbm-col-actions" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Mã Đơn Nhập Hàng</th>
                      <th>Nhà Cung Cấp</th>
                      <th>TỔNG Số Lượng</th>
                      <th>Trạng Thái</th>
                      <th>Ngày Tạo</th>
                      <th>Ngày Cập Nhật</th>
                      <th style={{ textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedList.length === 0 ? (
                      <tr><td colSpan="8" className="sbm-empty-cell">{hasActiveFilter ? "Không tìm thấy đơn hàng nào phù hợp với bộ lọc." : "Chưa có đơn nhập hàng nào."}</td></tr>
                    ) : (
                      paginatedList.map((batch, index) =>
                        renderBatchTree(batch, 0, (currentPage - 1) * PAGE_SIZE + index + 1)
                      )
                    )}
                  </tbody>
                </table>
              </div>

              <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', background: '#ffffff', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '10px' }}>
                <span style={{ color: '#64748b', fontSize: '13px', fontWeight: '500' }}>
                  Hiển thị {currentList.length === 0 ? 0 : ((currentPage - 1) * PAGE_SIZE) + 1} - {Math.min(currentPage * PAGE_SIZE, currentList.length)} trên {currentList.length} dòng
                </span>
                {totalPages > 1 && (
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => p - 1)}
                    >
                      Trang trước
                    </button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${pageNum === currentPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                        style={{ padding: '4px 10px', fontSize: '13px', minWidth: '32px' }}
                        onClick={() => setCurrentPage(pageNum)}
                      >
                        {pageNum}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      disabled={currentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => p + 1)}
                    >
                      Trang sau
                    </button>
                  </div>
                )}
              </div>
            </div>
            )}

            {/* Receiving Records Panel */}
            {activeTab === "receiving" && (
              <div className="sbm-panel sbm-receiving-list-panel" style={{ flex: 1 }}>
                <div className="sbm-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div className="sbm-panel-title">
                    <Archive color="#7c3aed" size={20} />
                    <span>Danh sách phiếu nhập kho</span>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      style={{ fontSize: '12px', padding: '4px 10px' }}
                      onClick={collapseAllReceivings}
                      title="Chỉ hiển thị phiếu nhập kho mẹ, ẩn tất cả phiếu con"
                    >
                      Thu gọn
                    </button>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      style={{ fontSize: '12px', padding: '4px 10px' }}
                      onClick={expandAllReceivings}
                      title="Mở rộng tất cả phiếu nhập con"
                    >
                      Mở rộng tất cả
                    </button>
                  </div>
                </div>
                <div className="sbm-table-wrapper"><table className="sbm-table"><thead><tr><th>STT</th><th>Mã phiếu</th><th>Ngày nhận</th><th>Trạng thái</th><th>Ngày Tạo</th><th>Ngày Cập Nhật</th><th>Thao tác</th></tr></thead><tbody>
                  {paginatedList.length === 0 ? (
                    <tr><td colSpan="7" className="sbm-empty-cell">{hasActiveFilter ? "Không tìm thấy phiếu nhập kho nào phù hợp với bộ lọc." : "Chưa có phiếu nhập kho."}</td></tr>
                  ) : (
                    paginatedList.map((record, index) =>
                      renderReceivingTree(record, 0, (currentPage - 1) * PAGE_SIZE + index + 1)
                    )
                  )}
                </tbody></table></div>

                <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', background: '#ffffff', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '10px' }}>
                  <span style={{ color: '#64748b', fontSize: '13px', fontWeight: '500' }}>
                    Hiển thị {currentList.length === 0 ? 0 : ((currentPage - 1) * PAGE_SIZE) + 1} - {Math.min(currentPage * PAGE_SIZE, currentList.length)} trên {currentList.length} dòng
                  </span>
                  {totalPages > 1 && (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => p - 1)}
                      >
                        Trang trước
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          className={`sbm-btn sbm-btn-sm ${pageNum === currentPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                          style={{ padding: '4px 10px', fontSize: '13px', minWidth: '32px' }}
                          onClick={() => setCurrentPage(pageNum)}
                        >
                          {pageNum}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                      >
                        Trang sau
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Discrepancies Panel */}
            {activeTab === "discrepancies" && (
              <div className="sbm-panel sbm-discrepancy-panel" style={{ flex: 1 }}>
                <div className="sbm-panel-header"><div className="sbm-panel-title"><ShieldCheck color="#dc2626" size={20} /><span>Danh Sách Báo Cáo Sai Lệch</span></div></div>
                <div className="sbm-table-wrapper"><table className="sbm-table"><thead><tr><th>STT</th><th>Phiếu nhập</th><th>PO gốc</th><th>Trạng thái</th><th>Ngày Tạo</th><th>Ngày Cập Nhật</th><th>Thao tác</th></tr></thead><tbody>
                  {paginatedList.length === 0 ? (
                    <tr><td colSpan="7" className="sbm-empty-cell">{hasActiveFilter ? "Không tìm thấy báo cáo sai lệch nào phù hợp với bộ lọc." : "Chưa có báo cáo sai lệch."}</td></tr>
                  ) : (
                    paginatedList.map((report, index) => {
                      const isPendingDisc = report.status === "PendingManager" || report.status === "Pending" || report.status === "AwaitingManager";
                      const isSuppDisc = report.status === "SupplementRequired" || report.status === "RequestSupplement";
                      const isRejectDisc = report.status === "AcceptedActual" || report.status === "AcceptActual";

                      const rowBg = isPendingDisc ? "#fffbeb" : isSuppDisc ? "#f0fdf4" : isRejectDisc ? "#fef2f2" : undefined;
                      const badgeClass = isSuppDisc ? "sbm-badge-green" : isRejectDisc ? "sbm-badge-red" : "sbm-badge-yellow";

                      return (
                        <tr key={report.discrepancyReportId} style={{ background: rowBg }}>
                          <td className="sbm-text-muted">{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                          <td><b>{report.receivingCode}</b></td>
                          <td>{report.batchCode}</td>
                          <td>
                            <span className={`sbm-badge ${badgeClass}`}>
                              {formatReceivingStatus(report.status)}
                            </span>
                            {report.supplementalBatchCode && <small className="sbm-receiving-code"> → {report.supplementalBatchCode}</small>}
                          </td>
                          <td>{formatDate(getItemCreatedDate(report, "discrepancy"))}</td>
                          <td>{formatDate(getItemUpdatedDate(report, "discrepancy"))}</td>
                          <td>
                            <div className="sbm-table-actions">
                              <button type="button" className="sbm-btn sbm-btn-outline sbm-table-btn" onClick={() => navigate(`/supplier-batch-management/receiving/${report.receivingRecordId}`)}>
                                Xem chi tiết
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody></table></div>

                <div className="sbm-pagination-bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 20px', background: '#ffffff', borderTop: '1px solid #e2e8f0', flexWrap: 'wrap', gap: '10px' }}>
                  <span style={{ color: '#64748b', fontSize: '13px', fontWeight: '500' }}>
                    Hiển thị {currentList.length === 0 ? 0 : ((currentPage - 1) * PAGE_SIZE) + 1} - {Math.min(currentPage * PAGE_SIZE, currentList.length)} trên {currentList.length} dòng
                  </span>
                  {totalPages > 1 && (
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={currentPage <= 1}
                        onClick={() => setCurrentPage((p) => p - 1)}
                      >
                        Trang trước
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                        <button
                          key={pageNum}
                          type="button"
                          className={`sbm-btn sbm-btn-sm ${pageNum === currentPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                          style={{ padding: '4px 10px', fontSize: '13px', minWidth: '32px' }}
                          onClick={() => setCurrentPage(pageNum)}
                        >
                          {pageNum}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => p + 1)}
                      >
                        Trang sau
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      </main>

      {/* Purchase Order Detail Modal */}
      {isViewPoModalOpen && selectedBatch && (
        <div className="sbm-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsViewPoModalOpen(false);
        }}>
          <div className="sbm-modal-container sbm-po-detail-modal" role="dialog" aria-modal="true" aria-labelledby="po-detail-title">
            <div className="sbm-modal-header-dark">
              <div>
                <h2 id="po-detail-title" className="sbm-modal-title-light">Chi tiết đơn nhập hàng (PO)</h2>
                <p className="sbm-modal-subtitle">{selectedBatch.batchCode}</p>
              </div>
              <button type="button" className="sbm-modal-close-light" aria-label="Đóng" onClick={() => setIsViewPoModalOpen(false)}><X size={24} /></button>
            </div>

            <div className="sbm-modal-body sbm-po-detail-body">
              <section className="sbm-detail-section">
                <h3 className="sbm-section-title">Thông tin đơn hàng</h3>
                <div className="sbm-detail-grid">
                  <div className="sbm-detail-field"><span>Mã PO</span><strong>{selectedBatch.batchCode || "-"}</strong></div>
                  <div className="sbm-detail-field"><span>Nhà cung cấp</span><strong>{selectedSupplier?.supplierName || selectedBatch.supplier?.supplierName || "-"}</strong></div>
                  <div className="sbm-detail-field"><span>Trạng thái</span><strong><span className={`sbm-badge ${
                    ["Cancelled", "Canceled"].includes(selectedBatch.status)
                      ? "sbm-badge-red"
                      : selectedBatch.status === "Completed"
                      ? "sbm-badge-green"
                      : ["Delivering", "AwaitingDelivery"].includes(selectedBatch.status)
                      ? "sbm-badge-purple"
                      : ["PendingSend", "Draft", "Pending"].includes(selectedBatch.status)
                      ? "sbm-badge-blue"
                      : "sbm-badge-gray"
                  }`}>{purchaseOrderStatusLabels[selectedBatch.status] || selectedBatch.status || "Chờ gửi đơn"}</span></strong></div>
                  <div className="sbm-detail-field"><span>Kho đích</span><strong>{selectedWarehouse?.warehouseName && selectedWarehouse.warehouseName !== "Main Piano Warehouse" ? selectedWarehouse.warehouseName : "PianoBeauty"}</strong></div>
                  <div className="sbm-detail-field"><span>Ngày tạo</span><strong>{formatDate(selectedBatch.orderDate)}</strong></div>
                  <div className="sbm-detail-field"><span>Dự kiến giao</span><strong>{formatDate(selectedBatch.expectedShipDate)}</strong></div>
                  <div className="sbm-detail-field"><span>Phương thức thanh toán</span><strong>{selectedBatch.paymentMethod || "-"}</strong></div>
                  <div className="sbm-detail-field"><span>Tổng số lượng</span><strong>
                    {instrumentBatchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} đàn &amp; {sparePartBatchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} linh kiện
                  </strong></div>
                  <div className="sbm-detail-field"><span>Purchase Proposal nguồn</span><strong>{selectedBatch.purchaseProposalCode || "PO tạo thủ công"}</strong></div>
                  {selectedBatch.parentBatchCode && <div className="sbm-detail-field"><span>PO thiếu cần bổ sung</span><strong>{selectedBatch.parentBatchCode}</strong></div>}
                </div>
                {selectedBatch.notes && (
                  <div className="sbm-detail-notes"><span>Ghi chú</span><p>{selectedBatch.notes}</p></div>
                )}
              </section>

              {instrumentBatchItems.length > 0 && <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h3 className="sbm-section-title">Danh sách nhạc cụ</h3>
                  <span className="sbm-badge sbm-badge-purple">
                    {instrumentBatchItems.length} dòng · {instrumentBatchItems.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} cây
                  </span>
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table sbm-detail-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Loại đàn</th>
                        <th>Thương hiệu</th>
                        <th>Model</th>
                        <th>Tình trạng</th>
                        <th>SL</th>
                        <th>Giá nhập</th>
                      </tr>
                    </thead>
                    <tbody>
                      {instrumentBatchItems.map((item, index) => {
                        const model = models.find((entry) => Number(entry.modelId) === Number(item.modelId));
                        const brand = brands.find((entry) => Number(entry.brandId) === Number(model?.brandId));
                        const type = types.find((entry) => Number(entry.instrumentTypeId) === Number(item.instrumentTypeId || model?.instrumentTypeId));
                        const typeName = item.instrumentTypeName || type?.typeName || model?.instrumentType?.typeName || "-";
                        let brandName = item.brandName || model?.brand?.brandName || brand?.brandName;
                        if (!brandName || brandName === "-") {
                          if (item.instrumentName && item.modelName && item.instrumentName.endsWith(item.modelName)) {
                            brandName = item.instrumentName.slice(0, -item.modelName.length).trim();
                          }
                        }
                        if (!brandName) brandName = "-";
                        const modelName = item.modelName || model?.modelName || item.instrumentName || "-";
                        return (
                          <tr key={item.batchItemId || `${item.modelId}-${index}`}>
                            <td data-label="STT">{index + 1}</td>
                            <td data-label="Loại đàn">{typeName}</td>
                            <td data-label="Thương hiệu" className="sbm-text-bold">{brandName}</td>
                            <td data-label="Model">{modelName}</td>
                            <td data-label="Tình trạng"><span className="sbm-badge sbm-badge-gray">{formatCondition(item.condition)}</span></td>
                            <td data-label="Số lượng" className="sbm-text-bold">{item.quantity || 0} cây</td>
                            <td data-label="Giá nhập">{formatPrice(item.proposedPurchasePrice)} đ</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>}

              {sparePartBatchItems.length > 0 && <section className="sbm-detail-section">
                <div className="sbm-detail-section-heading">
                  <h3 className="sbm-section-title" style={{ color: "#0e7c66" }}>Danh sách linh kiện</h3>
                  <span className="sbm-badge" style={{ background: "#dcfce7", color: "#0e7c66", border: "1px solid #bbf7d0" }}>
                    {sparePartBatchItems.length} dòng · {sparePartBatchItems.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} linh kiện
                    {sparePartBatchItems.some((i) => i.packageQuantity)
                      ? ` (${sparePartBatchItems.reduce((s, i) => s + (Number(i.packageQuantity) || 0), 0)} thùng)`
                      : ""}
                  </span>
                </div>
                <div className="sbm-detail-table-wrapper">
                  <table className="sbm-table sbm-detail-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Mã linh kiện</th>
                        <th>Loại / Danh mục</th>
                        <th>Tên linh kiện</th>
                        <th>Đơn vị</th>
                        <th>Quy cách đóng gói</th>
                        <th>Số lượng</th>
                        <th>Giá nhập</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sparePartBatchItems.map((item, index) => {
                        const sparePart = resolveSparePart(item);
                        const category = item.partCategory || item.category || sparePart?.partCategory || sparePart?.category || "Linh kiện";
                        const partCode = item.partCode || sparePart?.partCode || "-";
                        const partName = item.partName || sparePart?.partName || item.instrumentName || "-";
                        const unit = item.partUnit || item.unit || sparePart?.unit || "Cái";
                        const hasPkg = item.packageQuantity && item.quantityPerPackage;
                        return (
                          <tr key={item.batchItemId || `spare-part-${index}`}>
                            <td data-label="STT">{index + 1}</td>
                            <td data-label="Mã linh kiện"><span className="sbm-id-badge">{partCode}</span></td>
                            <td data-label="Loại / Danh mục">{category}</td>
                            <td data-label="Tên linh kiện" className="sbm-text-bold">{partName}</td>
                            <td data-label="Đơn vị">{unit}</td>
                            <td data-label="Quy cách đóng gói">
                              {hasPkg ? (
                                <span style={{ fontWeight: 600, color: "#2563eb" }}>
                                  {item.packageQuantity} thùng × {item.quantityPerPackage} {unit}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td data-label="Số lượng" className="sbm-text-bold" style={{ color: "#0e7c66" }}>
                              {item.quantity || 0} {unit}
                            </td>
                            <td data-label="Giá nhập">{formatPrice(item.proposedPurchasePrice)} đ</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>}

              {batchItemsList.length === 0 && <section className="sbm-detail-section"><div className="sbm-empty-cell">Đơn hàng chưa có sản phẩm.</div></section>}
            </div>

            <div className="sbm-modal-footer sbm-detail-footer">
              {["PendingSend", "Draft", "Pending"].includes(selectedBatch?.status) && (
                <>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-primary"
                    onClick={async () => {
                      await handleSendOrder(selectedBatch.batchId);
                    }}
                  >
                    Gửi đơn
                  </button>
                  <button
                    type="button"
                    className="sbm-btn"
                    style={{ background: "#fee2e2", color: "#b91c1c", border: "1px solid #fca5a5" }}
                    onClick={async () => {
                      await handleCancelOrder(selectedBatch.batchId);
                    }}
                  >
                    Hủy đơn
                  </button>
                </>
              )}
              <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsViewPoModalOpen(false)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {/* Receiving Modal */}
      {isReceivingModalOpen && receivingBatch && (
        <div className="sbm-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsReceivingModalOpen(false);
        }}>
          <div className="sbm-modal-container receive-modal" role="dialog" aria-modal="true" aria-labelledby="receiving-modal-title">
            <div className="sbm-modal-header-dark">
              <div>
                <h2 id="receiving-modal-title" className="sbm-modal-title-light">
                  {receivingRecords.some((record) => Number(record.batchId) === Number(receivingBatchId)) ? "Hoàn thiện phiếu nhập kho" : "Tạo phiếu nhập kho"}
                </h2>
                <p className="sbm-modal-subtitle">Từ đơn PO: {receivingBatch.batchCode}</p>
              </div>
              <button type="button" className="sbm-modal-close-light" aria-label="Đóng" onClick={() => setIsReceivingModalOpen(false)}><X size={24} /></button>
            </div>

            <form className="sbm-modal-body sbm-receiving-body" onSubmit={createReceivingRecord}>
              <section className="sbm-detail-section">
                <h3 className="sbm-section-title">Thông tin đơn PO</h3>
                <div className="sbm-detail-grid sbm-receiving-summary">
                  <div className="sbm-detail-field"><span>Mã PO</span><strong>{receivingBatch.batchCode || "-"}</strong></div>
                  <div className="sbm-detail-field"><span>Nhà cung cấp</span><strong>{suppliers.find((item) => Number(item.supplierId) === Number(receivingBatch.supplierId))?.supplierName || receivingBatch.supplier?.supplierName || "-"}</strong></div>
                  <div className="sbm-detail-field">
                    <span>Kho dự kiến</span>
                    <strong>
                      {(() => {
                        const wh = warehouses.find((item) => Number(item.warehouseId) === Number(receivingBatch.warehouseId));
                        const name = wh?.warehouseName || receivingBatch.warehouse?.warehouseName;
                        return name && name !== "Main Piano Warehouse" ? name : "PianoBeauty";
                      })()}
                    </strong>
                  </div>
                  <div className="sbm-detail-field"><span>Tổng số lượng</span><strong>
                    {receivingBatch.instrumentCount || (receivingBatch.batchItems || []).filter(item => !isSparePartBatchItem(item)).reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0} nhạc cụ &amp; {receivingBatch.sparePartCount || (receivingBatch.batchItems || []).filter(isSparePartBatchItem).reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0} linh kiện
                  </strong></div>
                </div>
              </section>

              {(() => {
                const recItems = receivingBatch.batchItems || [];
                const recInstruments = recItems.filter((item) => !isSparePartBatchItem(item));
                const recSpareParts = recItems.filter(isSparePartBatchItem);

                return (
                  <>
                    {recInstruments.length > 0 && (
                      <section className="sbm-detail-section">
                        <div className="sbm-detail-section-heading">
                          <h3 className="sbm-section-title">Danh sách nhạc cụ</h3>
                          <span className="sbm-badge sbm-badge-purple">
                            {recInstruments.length} dòng · {recInstruments.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} cây
                          </span>
                        </div>
                        <div className="sbm-detail-table-wrapper sbm-receiving-items-wrapper">
                          <table className="sbm-table sbm-detail-table sbm-receiving-items-table">
                            <thead>
                              <tr>
                                <th>STT</th>
                                <th>Loại đàn</th>
                                <th>Thương hiệu</th>
                                <th>Model</th>
                                <th>Tình trạng</th>
                                <th>Số lượng</th>
                                <th>Giá nhập</th>
                              </tr>
                            </thead>
                            <tbody>
                              {recInstruments.map((item, index) => {
                                const model = models.find((entry) => Number(entry.modelId) === Number(item.modelId));
                                const brand = brands.find((entry) => Number(entry.brandId) === Number(model?.brandId));
                                const type = types.find((entry) => Number(entry.instrumentTypeId) === Number(item.instrumentTypeId || model?.instrumentTypeId));
                                const typeName = item.instrumentTypeName || type?.typeName || model?.instrumentType?.typeName || "-";
                                let brandName = item.brandName || model?.brand?.brandName || brand?.brandName;
                                if (!brandName || brandName === "-") {
                                  if (item.instrumentName && item.modelName && item.instrumentName.endsWith(item.modelName)) {
                                    brandName = item.instrumentName.slice(0, -item.modelName.length).trim();
                                  }
                                }
                                if (!brandName) brandName = "-";
                                const modelName = item.modelName || model?.modelName || item.instrumentName || "-";
                                return (
                                  <tr key={item.batchItemId || `${item.modelId}-${index}`}>
                                    <td data-label="STT">{index + 1}</td>
                                    <td data-label="Loại đàn">{typeName}</td>
                                    <td data-label="Thương hiệu" className="sbm-text-bold">{brandName}</td>
                                    <td data-label="Model">{modelName}</td>
                                    <td data-label="Tình trạng"><span className="sbm-badge sbm-badge-gray">{formatCondition(item.condition)}</span></td>
                                    <td data-label="Số lượng" className="sbm-text-bold">{item.quantity || 0} cây</td>
                                    <td data-label="Giá nhập">{formatPrice(item.proposedPurchasePrice)} đ</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}

                    {recSpareParts.length > 0 && (
                      <section className="sbm-detail-section">
                        <div className="sbm-detail-section-heading">
                          <h3 className="sbm-section-title" style={{ color: "#0e7c66" }}>Danh sách linh kiện</h3>
                          <span className="sbm-badge" style={{ background: "#dcfce7", color: "#0e7c66", border: "1px solid #bbf7d0" }}>
                            {recSpareParts.length} dòng · {recSpareParts.reduce((s, it) => s + (Number(it.quantity) || 0), 0)} linh kiện
                            {recSpareParts.some((i) => i.packageQuantity)
                              ? ` (${recSpareParts.reduce((s, i) => s + (Number(i.packageQuantity) || 0), 0)} thùng)`
                              : ""}
                          </span>
                        </div>
                        <div className="sbm-detail-table-wrapper sbm-receiving-items-wrapper">
                          <table className="sbm-table sbm-detail-table sbm-receiving-items-table">
                            <thead>
                              <tr>
                                <th>STT</th>
                                <th>Mã linh kiện</th>
                                <th>Loại / Danh mục</th>
                                <th>Tên linh kiện</th>
                                <th>Đơn vị</th>
                                <th>Quy cách đóng gói</th>
                                <th>Số lượng</th>
                                <th>Giá nhập</th>
                              </tr>
                            </thead>
                            <tbody>
                              {recSpareParts.map((item, index) => {
                                const sparePart = resolveSparePart(item);
                                const category = item.partCategory || item.category || sparePart?.partCategory || sparePart?.category || "Linh kiện";
                                const partCode = item.partCode || sparePart?.partCode || "-";
                                const partName = item.partName || sparePart?.partName || item.instrumentName || "-";
                                const unit = item.partUnit || item.unit || sparePart?.unit || "Cái";
                                const hasPkg = item.packageQuantity && item.quantityPerPackage;
                                return (
                                  <tr key={item.batchItemId || `rec-spare-${index}`}>
                                    <td data-label="STT">{index + 1}</td>
                                    <td data-label="Mã linh kiện"><span className="sbm-id-badge">{partCode}</span></td>
                                    <td data-label="Loại / Danh mục">{category}</td>
                                    <td data-label="Tên linh kiện" className="sbm-text-bold">{partName}</td>
                                    <td data-label="Đơn vị">{unit}</td>
                                    <td data-label="Quy cách đóng gói">
                                      {hasPkg ? (
                                        <span style={{ fontWeight: 600, color: "#2563eb" }}>
                                          {item.packageQuantity} thùng × {item.quantityPerPackage} {unit}
                                        </span>
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                    <td data-label="Số lượng" className="sbm-text-bold" style={{ color: "#0e7c66" }}>
                                      {item.quantity || 0} {unit}
                                    </td>
                                    <td data-label="Giá nhập">{formatPrice(item.proposedPurchasePrice)} đ</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </section>
                    )}

                    {recItems.length === 0 && (
                      <section className="sbm-detail-section">
                        <div className="sbm-empty-cell">Đơn PO chưa có sản phẩm.</div>
                      </section>
                    )}
                  </>
                );
              })()}

              {(() => {
                const recItems = receivingBatch.batchItems || [];
                const poHasUsedPiano = recItems.some(
                  (item) => !isSparePartBatchItem(item) && (
                    item.condition === "Used" || item.condition === "Cũ" || String(item.condition || "").toLowerCase() === "used"
                  )
                );

                return (
                  <section className="sbm-detail-section">
                    <h3 className="sbm-section-title">Thông tin nhận hàng</h3>
                    <div className="sbm-receiving-form-grid">
                      <div className="sbm-form-group">
                        <label>Ngày nhập</label>
                        <input type="date" className="sbm-input" required value={receivingForm.receivedDate} onChange={(e) => setReceivingForm({ ...receivingForm, receivedDate: e.target.value })} />
                      </div>
                      <div className="sbm-form-group">
                        <label>Kho nhập</label>
                        <input
                          type="text"
                          className="sbm-input"
                          value="PianoBeauty"
                          readOnly
                          disabled
                          style={{ backgroundColor: "#f8fafc", cursor: "not-allowed", color: "#334155", fontWeight: "600" }}
                        />
                      </div>
                      {poHasUsedPiano && (
                        <div className="sbm-form-group" style={{ gridColumn: "1 / -1" }}>
                          <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span>Kỹ thuật viên kiểm tra chất lượng (Repair Technician)</span>
                            <span className="sbm-badge sbm-badge-purple" style={{ fontSize: "11px", padding: "1px 6px" }}>Đơn có đàn cũ</span>
                          </label>
                          <select
                            className="sbm-input"
                            value={receivingForm.technicianId || ""}
                            onChange={(e) => setReceivingForm((prev) => ({ ...prev, technicianId: e.target.value }))}
                          >
                            <option value="">-- Chọn kỹ thuật viên phụ trách (tùy chọn) --</option>
                            {technicians.map((tech) => (
                              <option key={tech.userId} value={tech.userId}>
                                {tech.fullName || tech.name || tech.username} ({tech.username})
                              </option>
                            ))}
                          </select>
                          <small style={{ color: "#64748b", marginTop: "4px", display: "block" }}>
                            Đơn hàng có đàn cũ. Vui lòng chỉ định kỹ thuật viên phụ trách kiểm tra chất lượng &amp; khả năng sửa chữa.
                          </small>
                        </div>
                      )}
                      <div className="sbm-form-group sbm-receiving-notes">
                        <label>Ghi chú</label>
                        <textarea className="sbm-input" rows="3" maxLength="1000" placeholder="Ghi chú về lần nhập kho..." value={receivingForm.notes} onChange={(e) => setReceivingForm({ ...receivingForm, notes: e.target.value })}></textarea>
                      </div>
                    </div>
                  </section>
                );
              })()}

              <div className="sbm-modal-footer sbm-receiving-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsReceivingModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" disabled={loading}>
                  {loading ? "Đang tạo..." : "Xác nhận tạo phiếu nhập kho"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receiving detail / container inspection modal */}
      {isReceivingDetailOpen && selectedReceivingDetail && (
        <div className="sbm-modal-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsReceivingDetailOpen(false); }}>
          <div className="sbm-modal-container sbm-receiving-detail-modal" role="dialog" aria-modal="true" aria-labelledby="receiving-detail-title">
            <div className="sbm-modal-header-dark">
              <div><h2 id="receiving-detail-title" className="sbm-modal-title-light">Chi tiết phiếu nhập kho</h2><p className="sbm-modal-subtitle">{selectedReceivingDetail.receivingCode} · PO {selectedReceivingDetail.batchCode}</p></div>
              <button type="button" className="sbm-modal-close-light" aria-label="Đóng" onClick={() => setIsReceivingDetailOpen(false)}><X size={24} /></button>
            </div>
            <div className="sbm-modal-body sbm-receiving-detail-body">
              <div className="sbm-detail-grid">
                <div className="sbm-detail-field"><span>Trạng thái</span><strong><span className={`sbm-badge ${getReceivingStatusBadgeClass(selectedReceivingDetail.status)}`}>{formatReceivingStatus(selectedReceivingDetail.status)}</span></strong></div>
                <div className="sbm-detail-field"><span>Ngày nhận</span><strong>{formatDate(selectedReceivingDetail.receivedDate)}</strong></div>
                <div className="sbm-detail-field"><span>Nhà cung cấp</span><strong>{selectedReceivingDetail.supplierName || "—"}</strong></div>
                <div className="sbm-detail-field"><span>Kho nhập</span><strong>{selectedReceivingDetail.warehouseName && selectedReceivingDetail.warehouseName !== "Main Piano Warehouse" ? selectedReceivingDetail.warehouseName : "PianoBeauty"}</strong></div>
              </div>

              <section className="sbm-detail-section sbm-receiving-products">
                <div className="sbm-detail-section-heading"><div><h3 className="sbm-section-title">Danh sách sản phẩm và các đợt thực nhận</h3><p className="sbm-section-help">Mỗi container/lần hàng đến tạo một dòng con. Hệ thống tự cộng tổng theo sản phẩm.</p></div></div>
                {["Draft", "Inspecting"].includes(selectedReceivingDetail.status) && (
                  <div className="sbm-unexpected-draft-card">
                    <div className="sbm-unexpected-card-header">
                      <div className="sbm-unexpected-card-title">
                        <PlusCircle size={18} />
                        <span>Thêm sản phẩm ngoài PO</span>
                      </div>
                      <small style={{ color: "#7c2d12" }}>Thêm sản phẩm thực tế giao ngoài PO; sẽ tự động ghi nhận dư trong báo cáo sai lệch.</small>
                    </div>

                    <div className="sbm-unexpected-grid-container">
                      <div className="sbm-form-group" style={{ gridColumn: "1 / -1", marginBottom: "0" }}>
                        <span className="sbm-field-label">Phân loại *</span>
                        <div style={{ display: "flex", gap: "16px", marginTop: "4px" }}>
                          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                            <input type="radio" name="unexpected_type_main" checked={!unexpectedItemDraft.isSparePart} onChange={() => setUnexpectedItemDraft(curr => ({ ...curr, isSparePart: false }))} /> Nhạc cụ
                          </label>
                          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer" }}>
                            <input type="radio" name="unexpected_type_main" checked={unexpectedItemDraft.isSparePart} onChange={() => setUnexpectedItemDraft(curr => ({ ...curr, isSparePart: true }))} /> Linh kiện
                          </label>
                        </div>
                      </div>

                      {!unexpectedItemDraft.isSparePart ? (
                        <>
                          <ReceivingAutocompleteField
                            label="Loại đàn *"
                            value={unexpectedItemDraft.instrumentTypeName || ""}
                            options={types.map((t) => ({ id: t.instrumentTypeId, label: t.typeName, value: t }))}
                            placeholder="Gõ tìm loại đàn..."
                            required
                            onInput={(val) => {
                              const exact = types.find((t) => normalize(t.typeName) === normalize(val));
                              setUnexpectedItemDraft((curr) => ({
                                ...curr,
                                instrumentTypeName: val,
                                instrumentTypeId: exact?.instrumentTypeId || "",
                                modelName: "",
                                modelId: "",
                              }));
                            }}
                            onSelect={(opt) => {
                              setUnexpectedItemDraft((curr) => ({
                                ...curr,
                                instrumentTypeName: opt.label,
                                instrumentTypeId: opt.id,
                                modelName: "",
                                modelId: "",
                              }));
                            }}
                          />
    
                          <ReceivingAutocompleteField
                            label="Model *"
                            value={unexpectedItemDraft.modelName || ""}
                            options={models.filter((m) => !unexpectedItemDraft.instrumentTypeId || Number(m.instrumentTypeId) === Number(unexpectedItemDraft.instrumentTypeId)).map((m) => ({ id: m.modelId, label: m.modelName, meta: m.brand?.brandName, value: m }))}
                            placeholder="Gõ tìm model..."
                            required
                            onInput={(val) => {
                              const available = models.filter((m) => !unexpectedItemDraft.instrumentTypeId || Number(m.instrumentTypeId) === Number(unexpectedItemDraft.instrumentTypeId));
                              const exact = available.find((m) => normalize(m.modelName) === normalize(val));
                              setUnexpectedItemDraft((curr) => ({
                                ...curr,
                                modelName: val,
                                modelId: exact?.modelId || "",
                                instrumentName: curr.instrumentName || val,
                              }));
                            }}
                            onSelect={(opt) => {
                              setUnexpectedItemDraft((curr) => ({
                                ...curr,
                                modelName: opt.label,
                                modelId: opt.id,
                                instrumentName: curr.instrumentName || opt.label,
                              }));
                            }}
                          />
    
                          <ReceivingAutocompleteField
                            label="Tên đàn"
                            value={unexpectedItemDraft.instrumentName || ""}
                            options={knownReceivingNames.map((n) => ({ id: n, label: n }))}
                            placeholder="Gõ tìm tên đàn..."
                            onInput={(val) => setUnexpectedItemDraft((curr) => ({ ...curr, instrumentName: val }))}
                            onSelect={(opt) => setUnexpectedItemDraft((curr) => ({ ...curr, instrumentName: opt.label }))}
                          />
                        </>
                      ) : (
                        <ReceivingAutocompleteField
                          label="Tên linh kiện *"
                          value={unexpectedItemDraft.partName || ""}
                          options={spareParts.map(sp => ({ id: sp.sparePartId, label: sp.partName, value: sp }))}
                          placeholder="Gõ tìm linh kiện..."
                          required
                          onInput={(val) => {
                            const exact = spareParts.find((sp) => normalize(sp.partName) === normalize(val));
                            setUnexpectedItemDraft((curr) => ({ ...curr, partName: val, sparePartId: exact?.sparePartId || "" }));
                          }}
                          onSelect={(opt) => {
                            setUnexpectedItemDraft((curr) => ({ ...curr, partName: opt.label, sparePartId: opt.id }));
                          }}
                        />
                      )}



                      <ReceivingAutocompleteField
                        label="Container / Lô nhận *"
                        value={unexpectedItemDraft.containerName || ""}
                        options={[...new Set((selectedReceivingDetail.quantityEntries || []).map((e) => e.containerName).filter(Boolean))].map((c) => ({ id: c, label: c }))}
                        placeholder="Gõ container..."
                        required
                        onInput={(val) => setUnexpectedItemDraft((curr) => ({ ...curr, containerName: val }))}
                        onSelect={(opt) => setUnexpectedItemDraft((curr) => ({ ...curr, containerName: opt.label }))}
                      />

                      <div className="sbm-form-group">
                        <span className="sbm-field-label">Số lượng *</span>
                        <input
                          className="sbm-input"
                          type="number"
                          min="1"
                          placeholder="Số lượng"
                          value={unexpectedItemDraft.quantity || "1"}
                          onChange={(e) => setUnexpectedItemDraft((curr) => ({ ...curr, quantity: e.target.value }))}
                        />
                      </div>

                      <div className="sbm-form-group sbm-field-notes">
                        <span className="sbm-field-label">Ghi chú</span>
                        <input
                          className="sbm-input"
                          placeholder="Tình trạng, vị trí..."
                          value={unexpectedItemDraft.notes || ""}
                          onChange={(e) => setUnexpectedItemDraft((curr) => ({ ...curr, notes: e.target.value }))}
                        />
                      </div>

                      <div className="sbm-unexpected-card-actions">
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-danger"
                          disabled={loading}
                          onClick={addUnexpectedQuantityEntry}
                        >
                          <PlusCircle size={16} /> Thêm sản phẩm ngoài PO
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                <div className="sbm-receiving-product-list">
                  {selectedReceivingDetail.quantityComparisons?.map((item, index) => {
                    const comparisonKey = item.batchItemId || `unexpected-${item.instrumentTypeId}-${item.modelId}-${item.instrumentName}`;
                    const draft = quantityEntryDrafts[comparisonKey] || {};
                    const entries = (selectedReceivingDetail.quantityEntries || []).filter((entry) => item.batchItemId
                      ? Number(entry.batchItemId) === Number(item.batchItemId)
                      : !entry.batchItemId && Number(entry.modelId) === Number(item.modelId) && entry.instrumentName === item.instrumentName);
                    const isExpanded = Boolean(expandedItems[comparisonKey]);
                    const isFormOpen = Boolean(openFormItems[comparisonKey]);
                    const isEditableModal = ["Draft", "Inspecting"].includes(selectedReceivingDetail.status);

                    return <article key={comparisonKey || `${item.modelId}-${index}`} className={`sbm-receiving-product sbm-receiving-product-${item.status?.toLowerCase()}`}>
                      <div className="sbm-receiving-product-summary" onClick={() => toggleExpand(comparisonKey)} style={{ cursor: 'pointer' }}>
                        <div className="sbm-receiving-product-left">
                          <span className="sbm-product-index">{index + 1}</span>
                          <div className="sbm-product-info">
                            <strong className="sbm-product-name">{item.instrumentName || item.modelName}</strong>
                            <span className="sbm-product-subtitle">{item.instrumentTypeName} - Model {item.modelName}{!item.batchItemId ? " · Ngoài PO" : ""}</span>
                          </div>
                        </div>

                        <div className="sbm-receiving-product-right" onClick={(e) => e.stopPropagation()}>
                          <div className="sbm-quantity-stat"><span>PO yêu cầu</span><b>{item.orderedQuantity}</b></div>
                          <div className="sbm-quantity-stat"><span>Đã nhận</span><b>{item.actualQuantity}</b></div>
                          <span className={`sbm-comparison sbm-comparison-${item.status?.toLowerCase()}`}>{item.status === "Matched" ? "Đã đủ" : item.status === "Short" ? `Thiếu ${Math.abs(item.difference)}` : `Dư ${item.difference}`}</span>

                          {isEditableModal && (
                            <button
                              type="button"
                              className="sbm-btn sbm-btn-outline sbm-btn-sm"
                              style={{ fontSize: '13px', padding: '5px 12px', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', borderRadius: '8px' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleForm(comparisonKey);
                              }}
                            >
                              <PlusCircle size={15} />
                              <span>{isFormOpen ? "Ẩn form" : "Thêm đợt nhập mới"}</span>
                            </button>
                          )}

                          <button
                            type="button"
                            className="sbm-btn-icon"
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center', color: '#64748b' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleExpand(comparisonKey);
                            }}
                            title={isExpanded ? "Thu gọn" : "Mở rộng"}
                          >
                            <ChevronDown size={20} className={`sbm-chevron-icon ${isExpanded ? "expanded" : ""}`} />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <>
                          {(() => {
                            const sortDir = sortDirections[comparisonKey] || "desc";
                            const sortedEntries = [...entries].sort((a, b) => {
                              const dateA = new Date(a.receivedAt || 0).getTime();
                              const dateB = new Date(b.receivedAt || 0).getTime();
                              return sortDir === "asc" ? dateA - dateB : dateB - dateA;
                            });

                            const PAGE_SIZE = 10;
                            const currentPage = entryPages[comparisonKey] || 1;
                            const totalEntries = sortedEntries.length;
                            const totalPages = Math.ceil(totalEntries / PAGE_SIZE) || 1;
                            const paginatedEntries = sortedEntries.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

                            return (
                              <div className="sbm-container-entries">
                                <div className={`sbm-container-entry sbm-container-entry-head ${isEditableModal ? "sbm-container-entry-has-actions" : ""}`}>
                                  <span>STT</span>
                                  <span>Container / lô nhận</span>
                                  <span>Số lượng thực tế</span>
                                  <span
                                    onClick={() => toggleSort(comparisonKey)}
                                    style={{ cursor: "pointer", userSelect: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                                    title="Bấm để thay đổi thứ tự sắp xếp (mới nhất / cũ nhất)"
                                  >
                                    Thời điểm nhận
                                    {sortDir === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
                                  </span>
                                  <span>Ghi chú</span>
                                  {isEditableModal && <span>Thao tác</span>}
                                </div>
                                {entries.length === 0 && (!isEditableModal || !isFormOpen) ? (
                                  <p className="sbm-no-entry">Chưa ghi nhận đợt hàng nào.</p>
                                ) : (
                                  paginatedEntries.map((entry, entryIndex) => {
                                    const isEditing = editingEntryId === entry.receivingQuantityEntryId;
                                    return isEditing ? (
                                      <div className={`sbm-container-entry sbm-container-entry-editing ${isEditableModal ? "sbm-container-entry-has-actions" : ""}`} key={entry.receivingQuantityEntryId} style={{ background: '#fffbe8', borderTop: '1px solid #fde047' }}>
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
                                      <div className={`sbm-container-entry ${isEditableModal ? "sbm-container-entry-has-actions" : ""}`} key={entry.receivingQuantityEntryId}>
                                        <span style={{ fontWeight: '600', color: '#64748b' }}>{((currentPage - 1) * PAGE_SIZE) + entryIndex + 1}</span>
                                        <strong>{entry.containerName}</strong>
                                        <b>{entry.quantity} cây</b>
                                        <span>{formatDate(entry.receivedAt)}</span>
                                        <span>{entry.notes || "—"}</span>
                                        {isEditableModal && (
                                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                                            <button
                                              type="button"
                                              className="sbm-btn-icon"
                                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#2563eb', borderRadius: '4px' }}
                                              onClick={() => handleStartEditEntry(entry)}
                                              title="Sửa đợt nhận"
                                            >
                                              <Edit2 size={16} />
                                            </button>
                                            <button
                                              type="button"
                                              className="sbm-btn-icon"
                                              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: '#dc2626', borderRadius: '4px' }}
                                              onClick={() => handleDeleteEntry(entry)}
                                              title="Xóa đợt nhận"
                                            >
                                              <Trash2 size={16} />
                                            </button>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })
                                )}
                                {isEditableModal && isFormOpen && (
                                  <div className="sbm-container-entry" style={{ background: '#f8fafc', borderTop: '2px solid #8b5cf6', padding: '10px 13px' }}>
                                    <span style={{ fontWeight: '600', color: '#8b5cf6' }}>+</span>
                                    <div>
                                      <input
                                        className="sbm-input"
                                        placeholder="Container / lô nhận *"
                                        value={draft.containerName || ""}
                                        onChange={(event) => setQuantityEntryDrafts((current) => ({
                                          ...current,
                                          [comparisonKey]: { ...draft, containerName: event.target.value }
                                        }))}
                                      />
                                    </div>
                                    <div>
                                      <input
                                        className="sbm-input"
                                        type="number"
                                        min="1"
                                        placeholder="Số lượng *"
                                        value={draft.quantity || ""}
                                        onChange={(event) => setQuantityEntryDrafts((current) => ({
                                          ...current,
                                          [comparisonKey]: { ...draft, quantity: event.target.value }
                                        }))}
                                      />
                                    </div>
                                    <div style={{ color: "#64748b", fontSize: "12px", display: "flex", alignItems: "center" }}>
                                      Tự động ghi nhận
                                    </div>
                                    <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                                      <input
                                        className="sbm-input"
                                        placeholder="Ghi chú thêm..."
                                        style={{ flex: 1 }}
                                        value={draft.notes || ""}
                                        onChange={(event) => setQuantityEntryDrafts((current) => ({
                                          ...current,
                                          [comparisonKey]: { ...draft, notes: event.target.value }
                                        }))}
                                      />
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-primary"
                                        style={{ padding: "6px 14px", fontSize: "12px", whiteSpace: "nowrap" }}
                                        disabled={loading}
                                        onClick={async () => {
                                          await addQuantityEntry(item);
                                          setOpenFormItems((prev) => ({ ...prev, [comparisonKey]: false }));
                                        }}
                                      >
                                        Lưu
                                      </button>
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-outline"
                                        style={{ padding: "6px 12px", fontSize: "12px", whiteSpace: "nowrap" }}
                                        onClick={() => toggleForm(comparisonKey)}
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
                                        onClick={() => setEntryPages((prev) => ({ ...prev, [comparisonKey]: currentPage - 1 }))}
                                      >
                                        Trang trước
                                      </button>
                                      {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                                        <button
                                          key={pageNum}
                                          type="button"
                                          className={`sbm-btn sbm-btn-sm ${pageNum === currentPage ? 'sbm-btn-primary' : 'sbm-btn-outline'}`}
                                          style={{ padding: '3px 9px', fontSize: '12px', minWidth: '28px' }}
                                          onClick={() => setEntryPages((prev) => ({ ...prev, [comparisonKey]: pageNum }))}
                                        >
                                          {pageNum}
                                        </button>
                                      ))}
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                        disabled={currentPage >= totalPages}
                                        style={{ padding: '4px 10px', fontSize: '12px' }}
                                        onClick={() => setEntryPages((prev) => ({ ...prev, [comparisonKey]: currentPage + 1 }))}
                                      >
                                        Trang sau
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </>
                      )}
                    </article>;
                  })}
                </div>
              </section>
            </div>
            <div className="sbm-modal-footer sbm-receiving-detail-footer">
              <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsReceivingDetailOpen(false)}>Đóng</button>
              {["Draft", "Inspecting"].includes(selectedReceivingDetail.status) && <>
                <button type="button" className="sbm-btn sbm-btn-danger" disabled={receivingIsMatched || loading} title={receivingIsMatched ? "Số lượng đã khớp PO" : "Gửi sai lệch cho Manager"} onClick={() => { setDiscrepancyBatchId(selectedReceivingDetail.batchId); setIsReceivingDetailOpen(false); setIsDiscrepancyModalOpen(true); }}>Báo cáo sai lệch</button>
                <button type="button" className="sbm-btn sbm-btn-primary" disabled={!receivingIsMatched || loading} title={!receivingIsMatched ? "Tất cả sản phẩm phải đủ đúng số lượng PO" : ""} onClick={() => completeReceivingRecord(selectedReceivingDetail.receivingRecordId)}><ShieldCheck size={17} /> Xác nhận đủ số lượng thực tế</button>
              </>}
            </div>
          </div>
        </div>
      )}

            {/* Discrepancy Modal */}
      {isDiscrepancyModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container" style={{ maxWidth: "800px" }}>
            <div className="sbm-modal-header-dark" style={{ background: '#dc2626' }}>
              <h2 className="sbm-modal-title-light">Báo Cáo Sai Lệch</h2>
              <button type="button" className="sbm-modal-close-light" onClick={() => setIsDiscrepancyModalOpen(false)}><X size={24} /></button>
            </div>
            <form className="sbm-modal-body" onSubmit={reportQuantityDiscrepancy}>
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po) return null;
                const supplierName = suppliers.find(s => s.supplierId === po.supplierId)?.supplierName || '-';
                const warehouseName = warehouses.find(w => w.warehouseId === po.warehouseId)?.warehouseName || '-';
                return (
                  <div style={{ backgroundColor: "#fef2f2", padding: "16px", borderRadius: "8px", border: "1px solid #fecaca", marginBottom: "20px" }}>
                    <h4 style={{ margin: "0 0 12px 0", color: "#991b1b", fontSize: "14px", fontWeight: "600" }}>Thông tin Đơn đặt hàng</h4>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", fontSize: "13px" }}>
                      <div><span style={{ color: "#b91c1c" }}>Mã PO:</span> <strong style={{ color: "#7f1d1d" }}>{po.batchCode}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Nhà cung cấp:</span> <strong style={{ color: "#7f1d1d" }}>{supplierName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Kho đích:</span> <strong style={{ color: "#7f1d1d" }}>{warehouseName}</strong></div>
                      <div><span style={{ color: "#b91c1c" }}>Tổng SL:</span> <strong style={{ color: "#7f1d1d" }}>
                        {po.instrumentCount || (po.batchItems || []).filter(item => !isSparePartBatchItem(item)).reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0} đàn &amp; {po.sparePartCount || (po.batchItems || []).filter(isSparePartBatchItem).reduce((sum, item) => sum + Number(item.quantity || 0), 0) || 0} linh kiện
                      </strong></div>
                    </div>
                  </div>
                );
              })()}
              
              {(() => {
                const po = batchDetails[discrepancyBatchId];
                if (!po || !po.batchItems || po.batchItems.length === 0) return null;
                return (
                  <div style={{ marginBottom: "20px", maxHeight: "250px", overflowY: "auto", border: "1px solid #e2e8f0", borderRadius: "8px" }}>
                    <table className="sbm-table">
                      <thead style={{ position: "sticky", top: 0, backgroundColor: "#f8fafc" }}>
                        <tr>
                          <th>STT</th>
                          <th>Model</th>
                          <th>Số lượng (PO)</th>
                          <th>Số lượng (Thực tế)</th>
                          <th>Lý do sai lệch chi tiết</th>
                        </tr>
                      </thead>
                      <tbody>
                        {po.batchItems.map((item, index) => {
                          const model = models.find(m => m.modelId === item.modelId);
                          const summary = receivingRecords.find((record) => Number(record.batchId) === Number(po.batchId));
                          const detail = receivingDetails[summary?.receivingRecordId];
                          const comparison = detail?.quantityComparisons?.find((entry) => Number(entry.modelId) === Number(item.modelId));
                          const actual = comparison?.actualQuantity ?? 0;
                          const difference = actual - Number(item.quantity || 0);
                          return (
                            <tr key={index} className={difference < 0 ? "sbm-row-short" : difference > 0 ? "sbm-row-excess" : ""}>
                              <td className="sbm-text-muted">{index + 1}</td>
                              <td className="sbm-text-bold">{model?.modelName || '-'}</td>
                              <td>{item.quantity || 1}</td>
                              <td><strong>{actual}</strong></td>
                              <td>
                                {difference !== 0 ? (
                                  <input
                                    type="text"
                                    className="sbm-input"
                                    placeholder={difference < 0 ? `Lý do thiếu ${Math.abs(difference)}...` : `Lý do dư ${difference}...`}
                                    value={discrepancyItemNotes[item.batchItemId || index] || ""}
                                    onChange={(e) => setDiscrepancyItemNotes({ ...discrepancyItemNotes, [item.batchItemId || index]: e.target.value })}
                                  />
                                ) : (
                                  <span style={{ color: "#64748b" }}>Khớp</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div className="sbm-form-group">
                <label>Ghi chú chung / Mô tả</label>
                <textarea className="sbm-input" rows="3" required value={discrepancyNotes} onChange={(e) => setDiscrepancyNotes(e.target.value)}></textarea>
              </div>
              <div className="sbm-modal-footer">
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={() => setIsDiscrepancyModalOpen(false)}>Hủy</button>
                <button type="submit" className="sbm-btn sbm-btn-primary" style={{ background: '#dc2626', borderColor: '#dc2626' }}>Gửi Báo Cáo</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proposal Approve Modal */}
      {proposalToApprove && (
        <div
          className="sbm-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !proposalActionLoading)
              setProposalToApprove(null);
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "16px",
          }}
        >
          <div
            className="sbm-modal-container"
            style={{
              width: "100%",
              maxWidth: "480px",
              background: "#ffffff",
              borderRadius: "16px",
              overflow: "hidden",
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)",
            }}
          >
            <div
              style={{
                padding: "18px 24px",
                background: "linear-gradient(135deg, #16a34a 0%, #15803d 100%)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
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
                onClick={() => !proposalActionLoading && setProposalToApprove(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "rgba(255, 255, 255, 0.8)",
                  cursor: "pointer",
                }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: "24px" }}>
              <p style={{ margin: 0, fontSize: "14px", lineHeight: "1.5", color: "#334155" }}>
                Bạn có chắc chắn muốn duyệt đơn đề xuất <strong>{proposalToApprove.proposalCode || proposalToApprove.title}</strong> không? Đơn sau khi duyệt có thể tạo Đơn nhập hàng (PO).
              </p>
            </div>
            <div
              style={{
                padding: "16px 24px",
                background: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "flex-end",
                gap: "12px",
              }}
            >
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                disabled={proposalActionLoading}
                onClick={() => setProposalToApprove(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="sbm-btn sbm-btn-primary"
                style={{ background: "#16a34a", borderColor: "#16a34a" }}
                disabled={proposalActionLoading}
                onClick={handleApproveProposal}
              >
                <Check size={16} />{" "}
                {proposalActionLoading ? "Đang duyệt..." : "Xác nhận duyệt"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Proposal Reject Modal */}
      {proposalToReject && (
        <div
          className="sbm-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !proposalActionLoading)
              setProposalToReject(null);
          }}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "16px",
          }}
        >
          <div
            className="sbm-modal-container"
            style={{
              width: "100%",
              maxWidth: "480px",
              background: "#ffffff",
              borderRadius: "16px",
              overflow: "hidden",
              boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)",
            }}
          >
            <div
              style={{
                padding: "18px 24px",
                background: "linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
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
                onClick={() => !proposalActionLoading && setProposalToReject(null)}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "rgba(255, 255, 255, 0.8)",
                  cursor: "pointer",
                }}
              >
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: "24px" }}>
              <p style={{ margin: "0 0 14px 0", fontSize: "14px", color: "#334155" }}>
                Bạn có chắc chắn muốn từ chối đơn đề xuất <strong>{proposalToReject.proposalCode || proposalToReject.title}</strong>?
              </p>
              <div className="sbm-form-group">
                <label
                  style={{
                    fontSize: "12px",
                    fontWeight: "600",
                    color: "#475569",
                    marginBottom: "6px",
                    display: "block",
                  }}
                >
                  Lý do từ chối (tùy chọn)
                </label>
                <textarea
                  className="sbm-input"
                  rows="3"
                  placeholder="Nhập lý do từ chối..."
                  value={proposalRejectionReason}
                  onChange={(e) => setProposalRejectionReason(e.target.value)}
                  style={{ width: "100%", padding: "10px" }}
                />
              </div>
            </div>
            <div
              style={{
                padding: "16px 24px",
                background: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justify: "flex-end",
                gap: "12px",
              }}
            >
              <button
                type="button"
                className="sbm-btn sbm-btn-outline"
                disabled={proposalActionLoading}
                onClick={() => setProposalToReject(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="sbm-btn sbm-btn-danger"
                style={{ background: "#dc2626", borderColor: "#dc2626" }}
                disabled={proposalActionLoading}
                onClick={handleRejectProposal}
              >
                <X size={16} />{" "}
                {proposalActionLoading ? "Đang xử lý..." : "Xác nhận từ chối"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create PO from Proposal Modal */}
      {proposalToCreatePo && (
        <div
          className="sbm-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !createPoLoading) setProposalToCreatePo(null);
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
                onClick={() => !createPoLoading && setProposalToCreatePo(null)}
                style={{ background: "transparent", border: "none", color: "rgba(255, 255, 255, 0.8)", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreatePoFromProposal}>
              <div style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
                {(() => {
                  const instItems = proposalToCreatePo.items || [];
                  const spItems = proposalToCreatePo.sparePartItems || [];
                  const totalLines = instItems.length + spItems.length;
                  const instQty = instItems.reduce((sum, item) => sum + Number(item.recommendedQuantity || item.quantity || 0), 0);
                  const spQty = spItems.reduce((sum, item) => sum + Number(item.recommendedQuantity || item.quantity || 0), 0);

                  return (
                    <div
                      style={{
                        background: "#f8fafc", border: "1px solid #e2e8f0", borderRadius: "12px",
                        padding: "12px 16px", fontSize: "13px", color: "#334155"
                      }}
                    >
                      <div style={{ marginBottom: "4px" }}>
                        <strong>Đề xuất:</strong> {proposalToCreatePo.proposalCode} - {proposalToCreatePo.title}
                      </div>
                      <div>
                        <strong>Sản phẩm:</strong> {totalLines} dòng ({instQty} đàn &amp; {spQty} linh kiện)
                      </div>
                    </div>
                  );
                })()}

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
                  <input
                    type="text"
                    className="sbm-input"
                    placeholder="VD: Chuyển khoản, tiền mặt, COD..."
                    value={createPoForm.paymentMethod}
                    onChange={(e) => setCreatePoForm((prev) => ({ ...prev, paymentMethod: e.target.value }))}
                  />
                </div>

                <div className="sbm-form-group">
                  <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                    Ghi chú đơn PO
                  </label>
                  <textarea
                    className="sbm-input sbm-po-notes-input"
                    rows="4"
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
                  onClick={() => setProposalToCreatePo(null)}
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
  );
}

function PoAutocompleteInput({
  label,
  value,
  placeholder,
  required,
  disabled,
  options = [],
  onSelect,
  onChange,
  onClear,
  helperText,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const q = normalize(value);

  const filtered = useMemo(() => {
    if (!q) return options.slice(0, 10);
    return options
      .filter(
        (opt) =>
          normalize(opt.label).includes(q) ||
          (opt.meta && normalize(opt.meta).includes(q)) ||
          (opt.extra && normalize(opt.extra).includes(q))
      )
      .slice(0, 10);
  }, [options, q]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="sbm-form-group" ref={containerRef} style={{ position: "relative" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
        <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", margin: 0 }}>
          {label} {required && <span style={{ color: "#dc2626" }}>*</span>}
        </label>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            style={{
              background: "none",
              border: "none",
              fontSize: "11px",
              color: "#7c3aed",
              cursor: "pointer",
              padding: "0 4px",
              textDecoration: "underline",
              fontWeight: "600",
            }}
          >
            Nhập mới
          </button>
        )}
      </div>
      <div style={{ position: "relative" }}>
        <input
          type="text"
          className="sbm-input"
          style={{
            height: "36px",
            backgroundColor: disabled ? "#f8fafc" : "#ffffff",
            cursor: disabled ? "not-allowed" : "text",
            color: disabled ? "#64748b" : "#1e293b",
          }}
          value={value || ""}
          placeholder={placeholder}
          required={required}
          disabled={disabled}
          autoComplete="off"
          onFocus={() => {
            if (!disabled) setOpen(true);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            if (!disabled) setOpen(true);
          }}
        />
        {open && !disabled && (
          <div
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              zIndex: 99,
              marginTop: "4px",
              background: "#ffffff",
              border: "1px solid #cbd5e1",
              borderRadius: "10px",
              boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
              maxHeight: "220px",
              overflowY: "auto",
            }}
          >
            {filtered.length > 0 ? (
              filtered.map((opt) => (
                <div
                  key={opt.id}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(opt);
                    setOpen(false);
                  }}
                  style={{
                    padding: "8px 12px",
                    cursor: "pointer",
                    fontSize: "13px",
                    borderBottom: "1px solid #f1f5f9",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = "#f3e8ff")}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = "transparent")}
                >
                  <div>
                    <strong style={{ color: "#1e293b" }}>{opt.label}</strong>
                    {opt.extra && (
                      <span style={{ fontSize: "11px", color: "#64748b", marginLeft: "6px" }}>
                        {opt.extra}
                      </span>
                    )}
                  </div>
                  {opt.meta && (
                    <span
                      style={{
                        fontSize: "11px",
                        background: "#f1f5f9",
                        color: "#6d28d9",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        fontWeight: "600",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {opt.meta}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <div style={{ padding: "8px 12px", fontSize: "12px", color: "#94a3b8", fontStyle: "italic" }}>
                {q ? `Không có trong danh mục. Sẽ dùng: "${value}"` : "Nhập để tìm kiếm gợi ý..."}
              </div>
            )}
          </div>
        )}
      </div>
      {helperText && (
        <span style={{ fontSize: "11px", color: "#64748b", marginTop: "3px", display: "block" }}>
          {helperText}
        </span>
      )}
    </div>
  );
}

export function PurchaseOrderCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const incomingNoteSpareParts = location.state?.noteSpareParts;
  const now = new Date();
  const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

  const generatePoCode = () => {
    const d = new Date();
    const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `PO-${ymd}-${rand}`;
  };

  const [suppliers, setSuppliers] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [types, setTypes] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const ITEMS_PAGE_SIZE = 5;
  const [itemsPage, setItemsPage] = useState(1);

  const defaultInstrumentItem = () => ({
    itemType: "instrument",
    modelId: "",
    modelName: "",
    brandId: "",
    brandName: "",
    instrumentTypeId: "",
    instrumentTypeName: "",
    condition: "New",
    quantity: 1,
    year: "",
    origin: "",
    proposedPurchasePrice: "",
    serialNumber: "",
  });

  const defaultSparePartItem = () => ({
    itemType: "sparePart",
    sparePartId: null,
    partName: "",
    partCode: "",
    category: "",
    unit: "Cái",
    condition: "New",
    packageQuantity: 1,
    quantityPerPackage: 1,
    quantity: 1,
    proposedPurchasePrice: "",
  });

  const buildInitialBatchItems = () => {
    if (Array.isArray(incomingNoteSpareParts) && incomingNoteSpareParts.length > 0) {
      return incomingNoteSpareParts.map((sp) => {
        const qty = Number(sp.customQty || sp.quantity || sp.suggestedQty || 1);
        return {
          itemType: "sparePart",
          sparePartId: sp.sparePartId ? Number(sp.sparePartId) : null,
          partName: sp.partName || "",
          partCode: sp.partCode || "",
          category: sp.category || "",
          unit: sp.unit || "Cái",
          condition: "New",
          packageQuantity: 1,
          quantityPerPackage: qty,
          quantity: qty,
          proposedPurchasePrice: sp.purchasePrice || sp.unitPrice ? String(sp.purchasePrice || sp.unitPrice) : "",
        };
      });
    }
    return [defaultInstrumentItem()];
  };

  const [poForm, setPoForm] = useState({
    batchCode: generatePoCode(),
    supplierId: "",
    orderDate: localToday,
    expectedShipDate: "",
    paymentMethod: "Chuyển khoản",
    warehouseId: "",
    notes: Array.isArray(incomingNoteSpareParts) && incomingNoteSpareParts.length > 0
      ? `Đơn đặt hàng linh kiện từ Note cần mua (${incomingNoteSpareParts.length} linh kiện)`
      : "",
    batchItems: buildInitialBatchItems(),
  });

  useEffect(() => {
    const loadReferenceData = async () => {
      setLoading(true);
      setError("");
      try {
        const [nextSuppliers, nextBrands, nextModels, nextWarehouses, nextSpareParts, nextTypes] = await Promise.all([
          supplierService.getAll(),
          brandService.getAll(),
          instrumentModelService.getAll(),
          warehouseService.getAll(),
          sparePartService.getAll().catch(() => []),
          instrumentTypeService.getAll().catch(() => []),
        ]);
        setSuppliers(nextSuppliers || []);
        setBrands(nextBrands || []);
        setModels(nextModels || []);
        setWarehouses(nextWarehouses || []);
        setSpareParts(Array.isArray(nextSpareParts) ? nextSpareParts : (nextSpareParts?.items || []));
        setTypes(Array.isArray(nextTypes) ? nextTypes : (nextTypes?.items || []));
        setPoForm((current) => ({
          ...current,
          warehouseId: current.warehouseId || nextWarehouses[0]?.warehouseId || "",
          supplierId: current.supplierId || nextSuppliers[0]?.supplierId || "",
        }));
      } catch (cause) {
        setError(apiErrorMessage(cause));
      } finally {
        setLoading(false);
      }
    };

    loadReferenceData();
  }, []);

  const modelOptions = useMemo(() => {
    return models.map((m) => {
      const bName = m.brand?.brandName || brands.find((b) => b.brandId === m.brandId)?.brandName || "";
      const tName = m.instrumentType?.typeName || types.find((t) => t.instrumentTypeId === m.instrumentTypeId)?.typeName || "";
      return {
        id: m.modelId,
        label: m.modelName,
        meta: [bName, tName].filter(Boolean).join(" · "),
        raw: m,
      };
    });
  }, [models, brands, types]);

  const brandOptions = useMemo(() => {
    return brands.map((b) => ({
      id: b.brandId,
      label: b.brandName,
      raw: b,
    }));
  }, [brands]);

  const typeOptions = useMemo(() => {
    return types.map((t) => ({
      id: t.instrumentTypeId,
      label: t.typeName,
      raw: t,
    }));
  }, [types]);

  const sparePartOptions = useMemo(() => {
    return spareParts.map((sp) => ({
      id: sp.sparePartId,
      label: sp.partName,
      meta: sp.partCode || "Chưa có mã",
      extra: `${sp.category ? `[${sp.category}] ` : ""}Tồn: ${sp.stockQuantity ?? 0} ${sp.unit || "cái"}`,
      raw: sp,
    }));
  }, [spareParts]);

  const totalItemPages = Math.ceil(poForm.batchItems.length / ITEMS_PAGE_SIZE) || 1;
  const paginatedItems = poForm.batchItems.slice((itemsPage - 1) * ITEMS_PAGE_SIZE, itemsPage * ITEMS_PAGE_SIZE);

  const addPurchaseOrderItem = (type = "instrument") => {
    const newItem = type === "sparePart" ? defaultSparePartItem() : defaultInstrumentItem();
    setPoForm((current) => {
      const nextItems = [...current.batchItems, newItem];
      const targetPage = Math.ceil(nextItems.length / ITEMS_PAGE_SIZE);
      setItemsPage(targetPage);
      return {
        ...current,
        batchItems: nextItems,
      };
    });
  };

  const switchItemType = (index, newType) => {
    setPoForm((current) => ({
      ...current,
      batchItems: current.batchItems.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (newType === "sparePart") {
          return {
            ...defaultSparePartItem(),
            proposedPurchasePrice: item.proposedPurchasePrice || "",
          };
        } else {
          return {
            ...defaultInstrumentItem(),
            proposedPurchasePrice: item.proposedPurchasePrice || "",
            quantity: item.quantity || 1,
          };
        }
      }),
    }));
  };

  const updatePurchaseOrderItem = (index, field, value) => {
    setPoForm((current) => ({
      ...current,
      batchItems: current.batchItems.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        if (field === "modelSelect") {
          const m = value.raw;
          const bName = m?.brand?.brandName || brands.find((b) => b.brandId === m?.brandId)?.brandName || "";
          const tName = m?.instrumentType?.typeName || types.find((t) => t.instrumentTypeId === m?.instrumentTypeId)?.typeName || "";
          return {
            ...item,
            modelId: value.id,
            modelName: value.label,
            brandName: bName || item.brandName,
            brandId: m?.brandId || item.brandId || "",
            instrumentTypeId: m?.instrumentTypeId || item.instrumentTypeId || "",
            instrumentTypeName: tName || item.instrumentTypeName || "",
          };
        }

        if (field === "brandSelect") {
          const newBrandId = value.id;
          const currentModel = models.find((m) => m.modelId === Number(item.modelId));
          const keepModel = currentModel && currentModel.brandId === newBrandId;
          return {
            ...item,
            brandId: newBrandId,
            brandName: value.label,
            modelId: keepModel ? item.modelId : null,
          };
        }

        if (field === "typeSelect") {
          return {
            ...item,
            instrumentTypeId: value.id,
            instrumentTypeName: value.label,
          };
        }

        if (field === "typeClear") {
          return {
            ...item,
            instrumentTypeId: "",
            instrumentTypeName: "",
          };
        }

        if (field === "sparePartSelect") {
          const sp = value.raw;
          const pkgQty = Number(item.packageQuantity) || 1;
          const qtyPerPkg = Number(item.quantityPerPackage) || 1;
          return {
            ...item,
            sparePartId: sp.sparePartId,
            partName: sp.partName,
            partCode: sp.partCode || "",
            category: sp.category || "",
            unit: sp.unit || "Cái",
            proposedPurchasePrice: sp.unitPrice || item.proposedPurchasePrice || "",
            packageQuantity: pkgQty,
            quantityPerPackage: qtyPerPkg,
            quantity: pkgQty * qtyPerPkg,
          };
        }

        if (field === "sparePartClear") {
          return {
            ...item,
            sparePartId: null,
            partCode: "",
            category: "",
            unit: "Cái",
          };
        }

        const updated = { ...item, [field]: value };

        if (field === "instrumentTypeName") {
          const exact = types.find((t) => normalize(t.typeName) === normalize(value));
          updated.instrumentTypeId = exact ? exact.instrumentTypeId : "";
        }

        if (field === "modelName") {
          const exact = models.find((m) => normalize(m.modelName) === normalize(value));
          if (exact) {
            const b = brands.find((br) => br.brandId === exact.brandId);
            const t = types.find((tp) => tp.instrumentTypeId === exact.instrumentTypeId);
            if (!item.brandName?.trim() && b) {
              updated.brandName = b.brandName;
              updated.brandId = b.brandId;
            }
            if (!item.instrumentTypeName?.trim() && t) {
              updated.instrumentTypeName = t.typeName;
              updated.instrumentTypeId = t.instrumentTypeId;
            }
            updated.modelId = exact.modelId;
          } else {
            updated.modelId = null;
          }
        }

        if (field === "brandName") {
          const exact = brands.find((br) => normalize(br.brandName) === normalize(value));
          updated.brandId = exact ? exact.brandId : null;
          if (updated.modelId) {
            const currentModel = models.find((m) => m.modelId === Number(updated.modelId));
            if (currentModel && currentModel.brandId !== exact?.brandId) {
              updated.modelId = null;
            }
          }
        }

        if (field === "partName") {
          if (updated.sparePartId) {
            const currentSp = spareParts.find((s) => s.sparePartId === updated.sparePartId);
            if (currentSp && normalize(currentSp.partName) !== normalize(value)) {
              updated.sparePartId = null;
            }
          }
        }

        if (updated.itemType === "sparePart") {
          const pkg = Number(field === "packageQuantity" ? value : updated.packageQuantity) || 1;
          const perPkg = Number(field === "quantityPerPackage" ? value : updated.quantityPerPackage) || 1;
          updated.quantity = pkg * perPkg;
        }

        return updated;
      }),
    }));
  };

  const removePurchaseOrderItem = (index) => {
    setPoForm((current) => {
      const nextItems = current.batchItems.filter((_, itemIndex) => itemIndex !== index);
      const maxPage = Math.ceil(nextItems.length / ITEMS_PAGE_SIZE) || 1;
      setItemsPage((prev) => Math.min(prev, maxPage));
      return {
        ...current,
        batchItems: nextItems,
      };
    });
  };

  const createPurchaseOrder = async (event) => {
    event.preventDefault();

    if (!poForm.batchCode?.trim()) {
      setError("Vui lòng nhập mã đơn đặt hàng (PO).");
      return;
    }
    if (!poForm.supplierId) {
      setError("Vui lòng chọn nhà cung cấp.");
      return;
    }
    if (poForm.batchItems.length === 0) {
      setError("Vui lòng thêm ít nhất một sản phẩm vào đơn đặt hàng.");
      return;
    }

    for (let i = 0; i < poForm.batchItems.length; i++) {
      const item = poForm.batchItems[i];
      if (item.itemType === "sparePart") {
        if (!item.partName?.trim()) {
          setError(`Vui lòng nhập tên Linh kiện cho sản phẩm dòng #${i + 1}.`);
          return;
        }
      } else {
        if (!item.modelName?.trim()) {
          setError(`Vui lòng nhập Model cho nhạc cụ dòng #${i + 1}.`);
          return;
        }
        if (!item.brandName?.trim()) {
          setError(`Vui lòng nhập Thương hiệu cho nhạc cụ dòng #${i + 1}.`);
          return;
        }
        if (!item.instrumentTypeName?.trim() && !item.instrumentTypeId) {
          setError(`Vui lòng chọn hoặc nhập Loại nhạc cụ cho nhạc cụ dòng #${i + 1}.`);
          return;
        }
      }
      if (!item.proposedPurchasePrice || Number(item.proposedPurchasePrice) <= 0) {
        setError(`Giá nhập là trường bắt buộc và phải lớn hơn 0 (dòng #${i + 1}).`);
        return;
      }
      if (!item.quantity || Number(item.quantity) < 1) {
        setError(`Số lượng sản phẩm dòng #${i + 1} phải lớn hơn 0.`);
        return;
      }
    }

    setLoading(true);
    setError("");
    try {
      const totalQuantity = poForm.batchItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
      const mappedItems = poForm.batchItems.map((item) => {
        if (item.itemType === "sparePart") {
          const selectedPart = spareParts.find((sp) => Number(sp.sparePartId) === Number(item.sparePartId));
          const partName = item.partName?.trim() || selectedPart?.partName || "Linh kiện";
          const pkgQty = item.packageQuantity ? Number(item.packageQuantity) : 1;
          const qtyPerPkg = item.quantityPerPackage ? Number(item.quantityPerPackage) : 1;
          const totalQty = pkgQty * qtyPerPkg;
          return {
            isSparePart: true,
            sparePartId: item.sparePartId ? Number(item.sparePartId) : null,
            partCode: item.partCode?.trim() || selectedPart?.partCode || null,
            category: item.category?.trim() || selectedPart?.category || null,
            unit: item.unit?.trim() || selectedPart?.unit || "Cái",
            instrumentName: partName,
            condition: "New",
            modelId: models[0]?.modelId || 0,
            instrumentTypeId: models[0]?.instrumentTypeId || 0,
            packageQuantity: pkgQty,
            quantityPerPackage: qtyPerPkg,
            quantity: totalQty,
            proposedPurchasePrice: Number(item.proposedPurchasePrice),
          };
        }

        const selectedBrand = brands.find((brand) => brand.brandId === Number(item.brandId)) ||
          brands.find((brand) => normalize(brand.brandName) === normalize(item.brandName));
        const brandName = item.brandName?.trim() || selectedBrand?.brandName || "";
        const brandId = selectedBrand?.brandId || (item.brandId ? Number(item.brandId) : null);

        const selectedType = types.find((t) => t.instrumentTypeId === Number(item.instrumentTypeId)) ||
          types.find((t) => normalize(t.typeName) === normalize(item.instrumentTypeName));
        const instrumentTypeName = item.instrumentTypeName?.trim() || selectedType?.typeName || "";
        const instrumentTypeId = selectedType?.instrumentTypeId || (item.instrumentTypeId ? Number(item.instrumentTypeId) : null);

        const selectedModel = models.find((model) => {
          if (item.modelId && model.modelId === Number(item.modelId)) {
            return !brandId || model.brandId === brandId;
          }
          if (item.modelName && normalize(model.modelName) === normalize(item.modelName)) {
            return Boolean(brandId && model.brandId === brandId);
          }
          return false;
        });

        const modelName = item.modelName?.trim() || selectedModel?.modelName || "";
        const fullName = [brandName, modelName].filter(Boolean).join(" ") || modelName;

        return {
          isSparePart: false,
          brandId: brandId,
          brandName: brandName,
          modelId: selectedModel ? selectedModel.modelId : 0,
          modelName: modelName,
          instrumentTypeId: instrumentTypeId || selectedModel?.instrumentTypeId || 0,
          instrumentTypeName: instrumentTypeName,
          instrumentName: fullName,
          condition: item.condition || "New",
          quantity: Number(item.quantity || 1),
          year: item.year ? Number(item.year) : null,
          origin: item.origin?.trim() || null,
          proposedPurchasePrice: Number(item.proposedPurchasePrice),
        };
      });

      const res = await batchService.create({
        batchCode: poForm.batchCode.trim(),
        supplierId: Number(poForm.supplierId),
        orderDate: poForm.orderDate ? new Date(poForm.orderDate).toISOString() : null,
        expectedShipDate: poForm.expectedShipDate ? new Date(poForm.expectedShipDate).toISOString() : null,
        paymentMethod: poForm.paymentMethod?.trim() || null,
        warehouseId: Number(poForm.warehouseId) || null,
        notes: poForm.notes?.trim() || null,
        status: "PendingSend",
        totalQuantity,
        batchItems: mappedItems,
      });

      // Xóa các linh kiện đã mua thành công trong PO khỏi Note cần mua
      try {
        const createdSparePartIds = mappedItems
          .filter((it) => it.isSparePart && it.sparePartId)
          .map((it) => Number(it.sparePartId));
        const createdSparePartCodes = mappedItems
          .filter((it) => it.isSparePart && it.partCode)
          .map((it) => it.partCode.trim().toLowerCase());

        const storedRaw = localStorage.getItem("spare_parts_purchase_note");
        if (storedRaw) {
          const storedList = JSON.parse(storedRaw);
          if (Array.isArray(storedList)) {
            const remaining = storedList.filter((noteItem) => {
              const matchedById = noteItem.sparePartId && createdSparePartIds.includes(Number(noteItem.sparePartId));
              const matchedByCode = noteItem.partCode && createdSparePartCodes.includes(noteItem.partCode.trim().toLowerCase());
              return !matchedById && !matchedByCode;
            });
            localStorage.setItem("spare_parts_purchase_note", JSON.stringify(remaining));
          }
        }
      } catch (storageErr) {
        console.error("Lỗi cập nhật Note cần mua sau khi tạo PO:", storageErr);
      }

      alert(`Tạo đơn đặt hàng ${poForm.batchCode} thành công!`);
      const newId = res?.batchId || res?.data?.batchId;
      if (newId) {
        navigate(`/supplier-batch-management/orders/${newId}`, { replace: true });
      } else {
        navigate("/supplier-batch-management?tab=orders", { replace: true });
      }
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo đơn đặt hàng."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <form
          className="sbm-container sbm-detail-page sbm-create-page"
          onSubmit={createPurchaseOrder}
        >
          {/* Header Section */}
          <div className="sbm-detail-page-header">
            <div>
              <button
                type="button"
                className="sbm-back-link"
                onClick={() => navigate("/supplier-batch-management")}
              >
                <ArrowLeft size={17} /> Quay lại danh sách
              </button>
              <div className="sbm-detail-page-title">
                <Database size={28} />
                <div>
                  <h1>Tạo đơn đặt hàng</h1>
                </div>
              </div>
            </div>
          </div>

          {error && (
            <p className="login-error" role="alert">
              {error}
            </p>
          )}

          {Array.isArray(incomingNoteSpareParts) && incomingNoteSpareParts.length > 0 && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "12px 16px",
                background: "#f0fdf4",
                border: "1px solid #bbf7d0",
                borderRadius: "8px",
                color: "#166534",
                fontSize: "13px",
                fontWeight: 500,
                marginBottom: "16px",
              }}
            >
              <ShoppingCart size={18} color="#16a34a" />
              <span>
                Đã tự động điền <strong>{incomingNoteSpareParts.length}</strong> linh kiện từ <strong>Note cần mua</strong>. Sau khi hoàn tất tạo PO, các linh kiện nằm trong đơn này sẽ được tự động xóa khỏi Note cần mua.
              </span>
            </div>
          )}



          {/* Section 1: Thông tin đơn hàng */}
          <section className="sbm-detail-section">
            <h2 className="sbm-section-title" style={{ marginBottom: "16px" }}>
              Thông tin đơn hàng
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                gap: "16px",
              }}
            >
              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Mã đơn đặt hàng *
                </label>
                <input
                  className="sbm-input"
                  required
                  value={poForm.batchCode}
                  onChange={(event) =>
                    setPoForm({ ...poForm, batchCode: event.target.value })
                  }
                />
              </div>

              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Nhà cung cấp *
                </label>
                <select
                  className="sbm-input"
                  required
                  value={poForm.supplierId}
                  onChange={(event) =>
                    setPoForm({ ...poForm, supplierId: event.target.value })
                  }
                >
                  <option value="">Chọn nhà cung cấp</option>
                  {suppliers.map((supplier) => (
                    <option key={supplier.supplierId} value={supplier.supplierId}>
                      {supplier.supplierName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Kho đích *
                </label>
                <input
                  type="text"
                  className="sbm-input"
                  value="PianoBeauty"
                  readOnly
                />
              </div>

              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Ngày tạo *
                </label>
                <input
                  type="date"
                  className="sbm-input"
                  required
                  value={poForm.orderDate}
                  onChange={(event) =>
                    setPoForm({ ...poForm, orderDate: event.target.value })
                  }
                />
              </div>

              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Dự kiến giao
                </label>
                <input
                  type="date"
                  className="sbm-input"
                  value={poForm.expectedShipDate}
                  onChange={(event) =>
                    setPoForm({
                      ...poForm,
                      expectedShipDate: event.target.value,
                    })
                  }
                />
              </div>

              <div className="sbm-form-group">
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                  Phương thức thanh toán
                </label>
                <input
                  className="sbm-input"
                  placeholder="VD: Chuyển khoản, Tiền mặt..."
                  value={poForm.paymentMethod}
                  onChange={(event) =>
                    setPoForm({ ...poForm, paymentMethod: event.target.value })
                  }
                />
              </div>
            </div>
          </section>

          {/* Section 2: Chi tiết hàng hóa */}
          <section className="sbm-detail-section">
            <div
              className="sbm-detail-section-heading"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "16px",
              }}
            >
              <div>
                <h2 className="sbm-section-title">Chi tiết hàng hóa</h2>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  onClick={() => addPurchaseOrderItem("instrument")}
                >
                  <Piano size={16} /> Thêm Nhạc Cụ
                </button>
                <button
                  type="button"
                  className="sbm-btn sbm-btn-outline"
                  style={{ color: "#059669", borderColor: "#a7f3d0", background: "#f0fdf4" }}
                  onClick={() => addPurchaseOrderItem("sparePart")}
                >
                  <Package size={16} /> Thêm Linh Kiện
                </button>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "16px",
              }}
            >
              {poForm.batchItems.length === 0 ? (
                <div className="sbm-po-items-empty">
                  <Archive size={28} />
                  <span>Chưa có sản phẩm trong đơn hàng.</span>
                  <div style={{ display: "flex", gap: "8px", marginTop: "10px" }}>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline"
                      onClick={() => addPurchaseOrderItem("instrument")}
                    >
                      <Piano size={16} /> Thêm Nhạc Cụ
                    </button>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline"
                      style={{ color: "#059669", borderColor: "#a7f3d0", background: "#f0fdf4" }}
                      onClick={() => addPurchaseOrderItem("sparePart")}
                    >
                      <Package size={16} /> Thêm Linh Kiện
                    </button>
                  </div>
                </div>
              ) : (
                paginatedItems.map((item, localIndex) => {
                  const index = (itemsPage - 1) * ITEMS_PAGE_SIZE + localIndex;
                  return (
                    <div
                      key={index}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: "14px",
                        padding: "18px 20px",
                        boxShadow: "0 2px 10px rgba(0, 0, 0, 0.03)",
                        display: "flex",
                        flexDirection: "column",
                        gap: "16px",
                      }}
                    >
                      {/* Item Card Header */}
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          borderBottom: "1px solid #f1f5f9",
                          paddingBottom: "10px",
                          flexWrap: "wrap",
                          gap: "10px",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                          {item.itemType === "sparePart" ? (
                            <span
                              style={{
                                background: "#dcfce7",
                                color: "#059669",
                                fontWeight: "700",
                                padding: "4px 10px",
                                borderRadius: "8px",
                                fontSize: "12px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                            >
                              <Package size={14} /> Linh kiện #{index + 1}
                            </span>
                          ) : (
                            <span
                              style={{
                                background: "#f3e8ff",
                                color: "#7c3aed",
                                fontWeight: "700",
                                padding: "4px 10px",
                                borderRadius: "8px",
                                fontSize: "12px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "5px",
                              }}
                            >
                              <Piano size={14} /> Nhạc cụ #{index + 1}
                            </span>
                          )}

                          {/* Type Switcher */}
                          <div style={{ display: "inline-flex", background: "#f1f5f9", borderRadius: "8px", padding: "2px", gap: "2px" }}>
                            <button
                              type="button"
                              onClick={() => switchItemType(index, "instrument")}
                              style={{
                                border: "none",
                                padding: "3px 8px",
                                borderRadius: "6px",
                                fontSize: "11px",
                                fontWeight: "600",
                                cursor: "pointer",
                                background: item.itemType !== "sparePart" ? "#ffffff" : "transparent",
                                color: item.itemType !== "sparePart" ? "#7c3aed" : "#64748b",
                                boxShadow: item.itemType !== "sparePart" ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <Piano size={12} /> Đàn
                            </button>
                            <button
                              type="button"
                              onClick={() => switchItemType(index, "sparePart")}
                              style={{
                                border: "none",
                                padding: "3px 8px",
                                borderRadius: "6px",
                                fontSize: "11px",
                                fontWeight: "600",
                                cursor: "pointer",
                                background: item.itemType === "sparePart" ? "#ffffff" : "transparent",
                                color: item.itemType === "sparePart" ? "#059669" : "#64748b",
                                boxShadow: item.itemType === "sparePart" ? "0 1px 2px rgba(0,0,0,0.08)" : "none",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
                              <Package size={12} /> Linh kiện
                            </button>
                          </div>

                          {item.itemType !== "sparePart" && (item.modelName || item.brandName || item.instrumentTypeName) && (
                            <span style={{ color: "#334155", fontWeight: "600", fontSize: "13px" }}>
                              {item.instrumentTypeName ? `[${item.instrumentTypeName}] ` : ""}
                              {item.brandName ? `${item.brandName} ` : ""}
                              {item.modelName || ""}
                            </span>
                          )}
                          {item.itemType === "sparePart" && item.partName && (
                            <span style={{ color: "#334155", fontWeight: "600", fontSize: "13px" }}>
                              {item.partName} {item.partCode ? `(${item.partCode})` : ""}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-sm"
                          disabled={poForm.batchItems.length === 1}
                          onClick={() => removePurchaseOrderItem(index)}
                          style={{
                            color: poForm.batchItems.length === 1 ? "#cbd5e1" : "#dc2626",
                            borderColor: poForm.batchItems.length === 1 ? "#e2e8f0" : "#fca5a5",
                            background: poForm.batchItems.length === 1 ? "#f8fafc" : "#fef2f2",
                            padding: "4px 10px",
                            fontSize: "12px",
                          }}
                        >
                          <X size={15} /> Xóa dòng
                        </button>
                      </div>

                      {/* Item Card Form Fields Grid */}
                      {item.itemType !== "sparePart" ? (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "16px",
                          }}
                        >
                          <PoAutocompleteInput
                            label="Model"
                            value={item.modelName || ""}
                            onChange={(val) => updatePurchaseOrderItem(index, "modelName", val)}
                            onSelect={(opt) => updatePurchaseOrderItem(index, "modelSelect", opt)}
                            options={modelOptions}
                            placeholder="Nhập tên Model (VD: U3H, C3X...)"
                            required
                            helperText="Nhập tự do hoặc chọn từ gợi ý"
                          />

                          <PoAutocompleteInput
                            label="Thương hiệu"
                            value={item.brandName || ""}
                            onChange={(val) => updatePurchaseOrderItem(index, "brandName", val)}
                            onSelect={(opt) => updatePurchaseOrderItem(index, "brandSelect", opt)}
                            options={brandOptions}
                            placeholder="Nhập tên thương hiệu (VD: Yamaha, Kawai...)"
                            required
                            helperText="Nhập tự do hoặc chọn từ gợi ý"
                          />

                          <PoAutocompleteInput
                            label="Loại nhạc cụ"
                            value={item.instrumentTypeName || ""}
                            onChange={(val) => updatePurchaseOrderItem(index, "instrumentTypeName", val)}
                            onSelect={(opt) => updatePurchaseOrderItem(index, "typeSelect", opt)}
                            onClear={item.instrumentTypeId ? () => updatePurchaseOrderItem(index, "typeClear", null) : undefined}
                            options={typeOptions}
                            placeholder="Chọn hoặc nhập loại (VD: Grand Piano, Upright Piano...)"
                            required
                            helperText="Nhập tự do hoặc chọn từ gợi ý"
                          />

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Tình trạng
                            </label>
                            <select
                              className="sbm-input"
                              style={{ height: "36px" }}
                              value={item.condition || "New"}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "condition", event.target.value)
                              }
                            >
                              <option value="New">Mới</option>
                              <option value="Used">Cũ</option>
                            </select>
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Số lượng *
                            </label>
                            <input
                              type="number"
                              min="1"
                              className="sbm-input"
                              style={{ height: "36px" }}
                              required
                              value={item.quantity}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "quantity", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Giá nhập (VNĐ) <span style={{ color: "#dc2626" }}>*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              className="sbm-input"
                              style={{ height: "36px" }}
                              placeholder="VD: 50000000"
                              required
                              value={item.proposedPurchasePrice}
                              onChange={(event) =>
                                updatePurchaseOrderItem(
                                  index,
                                  "proposedPurchasePrice",
                                  event.target.value
                                )
                              }
                            />
                          </div>
                        </div>
                      ) : (
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                            gap: "16px",
                          }}
                        >
                          <div style={{ gridColumn: "span 2" }}>
                            <PoAutocompleteInput
                              label="Tên linh kiện"
                              value={item.partName || ""}
                              onChange={(val) => updatePurchaseOrderItem(index, "partName", val)}
                              onSelect={(opt) => updatePurchaseOrderItem(index, "sparePartSelect", opt)}
                              onClear={item.sparePartId ? () => updatePurchaseOrderItem(index, "sparePartClear", null) : undefined}
                              options={sparePartOptions}
                              placeholder="Nhập tên linh kiện (hoặc tìm linh kiện có sẵn)..."
                              required
                              helperText={
                                item.sparePartId
                                  ? "Đã liên kết với linh kiện trong kho (Bấm 'Nhập mới' để tách riêng nếu muốn tạo mới)"
                                  : "Chưa chọn từ kho (sẽ nhập thông tin linh kiện mới vào kho)"
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Mã linh kiện {item.sparePartId ? "(Cố định theo kho)" : ""}
                            </label>
                            <input
                              type="text"
                              className="sbm-input"
                              style={{
                                height: "36px",
                                background: item.sparePartId ? "#f8fafc" : "#ffffff",
                                cursor: item.sparePartId ? "not-allowed" : "text",
                                color: item.sparePartId ? "#64748b" : "#1e293b",
                              }}
                              placeholder="VD: SP-HAMMER-01"
                              value={item.partCode || ""}
                              disabled={Boolean(item.sparePartId)}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "partCode", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Danh mục / Phân loại {item.sparePartId ? "(Cố định theo kho)" : ""}
                            </label>
                            <input
                              type="text"
                              className="sbm-input"
                              style={{
                                height: "36px",
                                background: item.sparePartId ? "#f8fafc" : "#ffffff",
                                cursor: item.sparePartId ? "not-allowed" : "text",
                                color: item.sparePartId ? "#64748b" : "#1e293b",
                              }}
                              placeholder="VD: Dây đàn, Phím, Búa..."
                              value={item.category || ""}
                              disabled={Boolean(item.sparePartId)}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "category", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Đơn vị tính {item.sparePartId ? "(Cố định theo kho)" : ""}
                            </label>
                            <input
                              type="text"
                              className="sbm-input"
                              style={{
                                height: "36px",
                                background: item.sparePartId ? "#f8fafc" : "#ffffff",
                                cursor: item.sparePartId ? "not-allowed" : "text",
                                color: item.sparePartId ? "#64748b" : "#1e293b",
                              }}
                              placeholder="Cái, Bộ, Sợi..."
                              value={item.unit || "Cái"}
                              disabled={Boolean(item.sparePartId)}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "unit", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Số thùng (hộp) *
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              className="sbm-input"
                              style={{ height: "36px" }}
                              value={item.packageQuantity || 1}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "packageQuantity", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Số lượng / thùng *
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              className="sbm-input"
                              style={{ height: "36px" }}
                              value={item.quantityPerPackage || 1}
                              onChange={(event) =>
                                updatePurchaseOrderItem(index, "quantityPerPackage", event.target.value)
                              }
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Tổng số lượng
                            </label>
                            <input
                              type="number"
                              className="sbm-input"
                              style={{
                                height: "36px",
                                background: "#f1f5f9",
                                cursor: "not-allowed",
                                fontWeight: "700",
                                color: "#059669",
                              }}
                              readOnly
                              value={item.quantity || (Number(item.packageQuantity || 1) * Number(item.quantityPerPackage || 1))}
                            />
                          </div>

                          <div className="sbm-form-group">
                            <label style={{ fontSize: "12px", fontWeight: "600", color: "#475569", marginBottom: "6px", display: "block" }}>
                              Giá nhập (VNĐ) <span style={{ color: "#dc2626" }}>*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              className="sbm-input"
                              style={{ height: "36px" }}
                              placeholder="VD: 150000"
                              value={item.proposedPurchasePrice}
                              onChange={(event) =>
                                updatePurchaseOrderItem(
                                  index,
                                  "proposedPurchasePrice",
                                  event.target.value
                                )
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {totalItemPages > 1 && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "16px",
                  padding: "10px 16px",
                  background: "#ffffff",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <span style={{ fontSize: "13px", color: "#64748b" }}>
                  Hiển thị dòng {(itemsPage - 1) * ITEMS_PAGE_SIZE + 1} -{" "}
                  {Math.min(itemsPage * ITEMS_PAGE_SIZE, poForm.batchItems.length)} trên tổng số {poForm.batchItems.length} sản phẩm (Trang {itemsPage}/{totalItemPages})
                </span>
                <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    disabled={itemsPage <= 1}
                    onClick={() => setItemsPage((p) => Math.max(1, p - 1))}
                  >
                    Trang trước
                  </button>
                  {Array.from({ length: totalItemPages }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setItemsPage(p)}
                      style={{
                        minWidth: "30px",
                        height: "30px",
                        padding: "0 6px",
                        borderRadius: "6px",
                        border: p === itemsPage ? "1px solid #7c3aed" : "1px solid #cbd5e1",
                        background: p === itemsPage ? "#7c3aed" : "#ffffff",
                        color: p === itemsPage ? "#ffffff" : "#475569",
                        fontWeight: "600",
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline sbm-btn-sm"
                    disabled={itemsPage >= totalItemPages}
                    onClick={() => setItemsPage((p) => Math.min(totalItemPages, p + 1))}
                  >
                    Trang sau
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Page Footer Actions */}
          <div
            className="sbm-page-actions"
            style={{
              display: "flex",
              justify: "flex-end",
              gap: "12px",
              marginTop: "24px",
            }}
          >
            <button
              type="button"
              className="sbm-btn sbm-btn-outline"
              onClick={() => navigate("/supplier-batch-management")}
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              className="sbm-btn sbm-btn-primary"
              disabled={loading || poForm.batchItems.length === 0}
            >
              <Save size={17} /> {loading ? "Đang lưu..." : "Lưu đơn đặt hàng"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
