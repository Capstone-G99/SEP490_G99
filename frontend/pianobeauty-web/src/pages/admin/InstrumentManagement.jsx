import { useState, useEffect, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authStorage";
import instrumentService from "../../api/instrumentService";
import repairService from "../../api/repairService";
import { brandService, instrumentModelService, warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { toInstrumentView } from "../../api/instrumentAdapter";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import SellingPriceEditor from "../../components/instruments/SellingPriceEditor";
import {
  RefreshCw,
  Search,
  Filter,
  ChevronDown,
  ChevronUp,
  Music,
  MapPin,
  Eye,
  Pencil,
  MoreHorizontal,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  AlertOctagon,
  Sparkles,
  Layers,
  Download,
  Tag,
  ArchiveX,
} from "lucide-react";
import "./PersonnelManagement.css";
import "./InstrumentManagement.css";
import "./SupplierBatchManagement.css";

const CONDITION_CONFIG = {
  NEW: {
    key: "NEW",
    label: "Đàn mới",
    badgeClass: "badge-new",
    icon: Sparkles,
    color: "#2563eb",
  },
  USED: {
    key: "USED",
    label: "Đàn cũ",
    badgeClass: "badge-used",
    icon: Wrench,
    color: "#d97706",
  },
  REPAIRED: {
    key: "REPAIRED",
    label: "Đã sửa chữa",
    badgeClass: "badge-repaired",
    icon: CheckCircle2,
    color: "#16a34a",
  },
  UNREPAIRABLE: {
    key: "UNREPAIRABLE",
    label: "Không thể sửa chữa",
    badgeClass: "badge-unrepairable",
    icon: AlertOctagon,
    color: "#dc2626",
  },
  OTHER: {
    key: "OTHER",
    label: "Khác",
    badgeClass: "badge-default",
    icon: Music,
    color: "#64748b",
  },
};

function getConditionGroup(item) {
  const cond = String(item.raw?.condition || item.condition || "").trim().toLowerCase();
  const status = String(item.raw?.status || item.status || "").trim().toLowerCase();

  if (
    cond === "unrepairable" ||
    cond === "không thể sửa chữa" ||
    status === "pendingdisposal" ||
    status === "chờ thanh lý"
  ) {
    return CONDITION_CONFIG.UNREPAIRABLE;
  }
  if (
    cond === "repaired" ||
    cond === "đã sửa chữa" ||
    status === "repaired" ||
    status === "đã sửa chữa"
  ) {
    return CONDITION_CONFIG.USED;
  }
  if (["used", "cũ", "đã qua sử dụng", "đàn cũ"].includes(cond)) {
    return CONDITION_CONFIG.USED;
  }
  if (["new", "mới", "đàn mới"].includes(cond)) {
    return CONDITION_CONFIG.NEW;
  }
  return {
    ...CONDITION_CONFIG.OTHER,
    label: item.condition || "Khác",
  };
}

const buildSellingPriceGroups = (items) => {
  const groups = new Map();
  items.forEach(item => {
    const condition = item.raw?.priceGroupCondition || item.raw?.condition;
    const key = `${item.brandId}:${item.modelId}:${condition}`;
    if (!groups.has(key)) groups.set(key, { key, brandId: item.brandId, brandName: item.brand, modelId: item.modelId, modelName: item.model, condition, price: item.sellingPrice });
  });
  return [...groups.values()];
};

const REPAIR_ORDER_STATUS_MAP = {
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

const DISCOUNT_TAG_REGEX = /\s*\[DISCOUNT_TAG:(?:(PERCENT):(\d{1,3})|(PRICE):(\d+)|(PURCHASE_PRICE)|(\d{1,3}))\]\s*/i;

const getDiscountTag = (item) => {
  const match = String(item?.raw?.notes || "").match(DISCOUNT_TAG_REGEX);
  if (!match) return null;
  if (match[3]) return { mode: "price", price: Number(match[4]), percent: null };
  if (match[5]) return { mode: "price", price: Number(item?.raw?.purchasePrice || 0), percent: null };
  return { mode: "percent", percent: Number(match[2] || match[6]), price: null };
};

const getDiscountPercent = (item) => {
  const tag = getDiscountTag(item);
  return tag?.mode === "percent" ? tag.percent : null;
};

const getDiscountedSellingPrice = (item) => {
  const tag = getDiscountTag(item);
  const sellingPrice = Number(item?.sellingPrice);
  if (!tag) return Number.isFinite(sellingPrice) ? sellingPrice : null;
  if (tag.mode === "price") return tag.price;
  if (!Number.isFinite(sellingPrice)) return null;
  return Math.max(0, Math.round(sellingPrice * (100 - tag.percent) / 100));
};

const getInstrumentAge = (item) => {
  const receivedValue = item?.raw?.receivedDate || item?.raw?.receivedAt || item?.raw?.createdAt;
  if (!receivedValue) return null;
  const receivedDate = new Date(receivedValue);
  if (Number.isNaN(receivedDate.getTime())) return null;
  const days = Math.max(0, Math.floor((Date.now() - receivedDate.getTime()) / 86400000));
  if (days >= 365) return { label: `${Math.floor(days / 365)} năm`, days, receivedDate };
  if (days >= 30) return { label: `${Math.floor(days / 30)} tháng`, days, receivedDate };
  return { label: `${days} ngày`, days, receivedDate };
};

export default function InstrumentManagement() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(role)) {
        navigate('/personnel-management', { replace: true });
      } else if (['WAREHOUSE_STAFF', 'STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const [data, setData] = useState([]);
  const [catalogs, setCatalogs] = useState({ brands: [], models: [], locations: [] });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const location = useLocation();
  const [search, setSearch] = useState(location.state?.search || "");
  const [filterBrandId, setFilterBrandId] = useState(location.state?.filterBrandId || "");
  const [filterTypeId, setFilterTypeId] = useState(location.state?.filterTypeId || "");
  const [filterModelId, setFilterModelId] = useState(location.state?.filterModelId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCondition, setFilterCondition] = useState("");
  const [filterLocation, setFilterLocation] = useState("");
  const [collapsedConditions, setCollapsedConditions] = useState({});
  const [inventoryActionModal, setInventoryActionModal] = useState(null);

  const toggleCondition = (key) => setCollapsedConditions((prev) => ({ ...prev, [key]: !prev[key] }));

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);
  const [repairContext, setRepairContext] = useState({ loading: false, error: "", activeOrder: null, completedOrder: null, cost: null });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  const [formData, setFormData] = useState({});

  const loadData = async (targetPage = page, query = search, overrides = {}) => {
    setLoading(true);
    setError("");
    const brandIdVal = overrides.brandId !== undefined ? overrides.brandId : filterBrandId;
    const typeIdVal = overrides.typeId !== undefined ? overrides.typeId : filterTypeId;
    const modelIdVal = overrides.modelId !== undefined ? overrides.modelId : filterModelId;
    const statusVal = overrides.status !== undefined ? overrides.status : filterStatus;
    const conditionVal = overrides.condition !== undefined ? overrides.condition : filterCondition;
    const locationVal = overrides.locationId !== undefined ? overrides.locationId : filterLocation;
    try {
      const [result, brands, models, locations] = await Promise.all([
        instrumentService.getAll({
          page: targetPage,
          pageSize: 100,
          search: query || undefined,
          brandId: brandIdVal || undefined,
          typeId: typeIdVal || undefined,
          modelId: modelIdVal || undefined,
          status: statusVal || undefined,
          condition: conditionVal || undefined,
          locationId: locationVal || undefined
        }),
        brandService.getAll(),
        instrumentModelService.getAll(),
        warehouseLocationService.getAll(),
      ]);
      const nextCatalogs = { brands, models, locations };
      setCatalogs(nextCatalogs);
      setData(result.items.map((item) => toInstrumentView(item, nextCatalogs)));
      setTotal(result.total);
      setPage(result.page);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (role && !isOwner) return; loadData(1, search); }, [role, isOwner]);

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData({ condition: "Tốt", status: "CÓ SẴN", id: "", modelId: "", serial: "", locationId: "", purchasePrice: 0, currentCostPrice: 0 });
    setIsFormModalOpen(true);
  };

  const handleEditClick = (item) => {
    setEditingItem(item);
    setFormData({ ...item });
    setIsFormModalOpen(true);
  };

  const handleViewDetails = async (item) => {
    setViewingItem(item);
    setIsDetailModalOpen(true);
    setRepairContext({ loading: false, error: "", activeOrder: null, completedOrder: null, cost: null });

    const cond = item.raw?.condition?.toLowerCase();
    const isUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired'].includes(cond);
    if (!isUsed) return;

    setRepairContext({ loading: true, error: "", activeOrder: null, completedOrder: null, cost: null });
    try {
      const orders = await repairService.getOrders({ instrumentId: item.instrumentId });
      const activeOrder = orders.find((order) => ["PENDING", "IN_PROGRESS"].includes(order.status));
      const completedOrder = orders.find((order) => order.status === "COMPLETED");
      const selectedOrder = activeOrder || completedOrder;
      let cost = null;
      let costError = "";
      try {
        cost = selectedOrder
          ? await repairService.getCostByOrder(selectedOrder.repairOrderId)
          : await repairService.getCostByInstrument(item.instrumentId);
      } catch (cause) {
        costError = apiErrorMessage(cause, "Không thể tải chi phí sửa chữa.");
      }
      setRepairContext({
        loading: false,
        error: costError,
        activeOrder: activeOrder || null,
        completedOrder: completedOrder || null,
        cost,
      });
    } catch (cause) {
      setRepairContext({ loading: false, error: apiErrorMessage(cause, "Không thể tải thông tin sửa chữa."), activeOrder: null, completedOrder: null, cost: null });
    }
  };

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setFormData({ ...formData, image: url });
    }
  };

  const handleSave = async () => {
    const model = catalogs.models.find((item) => item.modelId === Number(formData.modelId));
    if (!model || (!editingItem && !formData.serial?.trim())) {
      setError("Vui lòng chọn model và nhập số serial.");
      return;
    }
    const serialVal = formData.serial?.trim() || "";
    const payload = {
      instrumentTypeId: model.instrumentTypeId,
      modelId: model.modelId,
      serialNumber: serialVal || null,
      condition: editingItem ? (formData.raw?.condition || "New") : "New",
      purchasePrice: Number(formData.purchasePrice) || 0,
      currentCostPrice: Number(formData.currentCostPrice) || 0,
      year: formData.raw?.year || null,
      warehouseId: catalogs.locations.find((item) => item.locationId === Number(formData.locationId))?.warehouseId || formData.raw?.warehouseId || null,
      locationId: Number(formData.locationId) || null,
      notes: formData.raw?.notes || null,
    };
    try {
      if (editingItem) {
        await instrumentService.update(editingItem.instrumentId, {
          ...payload,
          status: { 
            "CÓ SẴN": "Available", 
            "ĐANG LƯU KHO": "Reserved", 
            "CHỜ XUẤT": "Reserved", 
            "ĐANG XUẤT": "Dispatching",
            "CHỜ SỬA CHỮA": "Out-for-repair", 
            "CHƯA SỬA CHỮA": "Out-for-repair",
            "ĐANG SỬA CHỮA": "Under-repair",
            "ĐÃ SỬA CHỮA": "Repaired"
          }[formData.status] || formData.raw?.status || "Available",
          color: formData.raw?.color || null,
          size: formData.raw?.size || null,
        });
      } else {
        await instrumentService.create({ ...payload, inventoryNumber: serialVal || `INST-${Date.now()}` });
      }
      setIsFormModalOpen(false);
      await loadData(page);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể lưu nhạc cụ."));
    }
  };

  const handleDelete = async () => {
    if (deletingItem) {
      try {
        await instrumentService.remove(deletingItem.instrumentId);
        setIsDeleteModalOpen(false);
        setDeletingItem(null);
        await loadData(page);
      } catch (cause) {
        setError(apiErrorMessage(cause, "Không thể xóa nhạc cụ."));
      }
    }
  };

  const handleSaveDiscountTag = async () => {
    const item = inventoryActionModal?.item;
    if (!item) return;
    const discountMode = inventoryActionModal.discountMode || "percent";
    const percent = Number(inventoryActionModal.percent);
    const discountPrice = Number(inventoryActionModal.discountPrice);
    if (discountMode === "percent" && (!Number.isInteger(percent) || percent < 0 || percent > 100)) {
      setError("Phần trăm giảm giá phải là số nguyên từ 0 đến 100.");
      return;
    }
    if (discountMode === "price" && (!Number.isFinite(discountPrice) || discountPrice < 0)) {
      setError("Giá giảm phải là số tiền hợp lệ và không được âm.");
      return;
    }
    const baseNotes = String(item.raw?.notes || "").replace(DISCOUNT_TAG_REGEX, " ").trim();
    let discountTag = "";
    if (discountMode === "price") discountTag = `[DISCOUNT_TAG:PRICE:${Math.round(discountPrice)}]`;
    else if (percent > 0) discountTag = `[DISCOUNT_TAG:PERCENT:${percent}]`;
    const notes = discountTag
      ? `${baseNotes}${baseNotes ? " " : ""}${discountTag}`
      : (baseNotes || null);
    try {
      await instrumentService.updateNotes(item.instrumentId, notes);
      await loadData(page);
      setInventoryActionModal(null);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể cập nhật tag giảm giá."));
    }
  };

  const handleMoveToLiquidation = async () => {
    const item = inventoryActionModal?.item;
    if (!item) return;
    try {
      await instrumentService.updateStatus(item.instrumentId, "PendingDisposal");
      await loadData(page);
      setInventoryActionModal(null);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể chuyển đàn sang thanh lý."));
    }
  };

  function renderCondition(condition) {
    if (condition === "Tốt") {
      return (
        <span className="im-badge im-badge-success">
          <span className="im-badge-dot im-bg-success"></span>Tốt
        </span>
      );
    } else if (condition === "Trung bình") {
      return (
        <span className="im-badge im-badge-warning">
          <span className="im-badge-dot im-bg-warning"></span>Trung bình
        </span>
      );
    }
    return (
      <span className="im-badge im-badge-danger">
          <span className="im-badge-dot im-bg-danger"></span>{condition || "—"}
      </span>
    );
  }

  function renderStatus(status) {
    if (status === "CÓ SẴN") {
      return <span className="im-status im-status-ready">CÓ SẴN</span>;
    } else if (status === "ĐÃ SỬA CHỮA") {
      return <span className="im-status im-status-repaired">ĐÃ SỬA CHỮA</span>;
    } else if (status === "ĐANG SỬA CHỮA") {
      return <span className="im-status im-status-in-repair">ĐANG SỬA CHỮA</span>;
    } else if (status === "CHỜ SỬA CHỮA" || status === "CHƯA SỬA CHỮA") {
      return <span className="im-status im-status-repair">CHỜ SỬA CHỮA</span>;
    } else if (status === "CHỜ XUẤT") {
      return <span className="im-status im-status-pending-outbound">CHỜ XUẤT</span>;
    } else if (status === "ĐANG XUẤT") {
      return <span className="im-status im-status-dispatching">ĐANG XUẤT</span>;
    } else if (status === "CHỜ THANH LÝ" || status === "PendingDisposal" || status === "Chờ thanh lý") {
      return <span className="im-status im-status-disposal">CHỜ THANH LÝ</span>;
    } else if (status === "BỊ MẤT" || status === "Lost" || status === "Bị mất") {
      return <span className="im-status im-status-lost">BỊ MẤT</span>;
    }
    return <span className="im-status im-status-storage">{status}</span>;
  }

  const groupedInstruments = useMemo(() => {
    const conditionOrder = ["NEW", "USED", "REPAIRED", "UNREPAIRABLE", "OTHER"];
    const groups = {};

    data.forEach((item) => {
      const condInfo = getConditionGroup(item);
      if (!groups[condInfo.key]) {
        groups[condInfo.key] = {
          ...condInfo,
          brands: {},
        };
      }
      const brandName = item.brand || "Chưa rõ thương hiệu";
      const brandKey = String(item.brandId || brandName);
      if (!groups[condInfo.key].brands[brandKey]) {
        groups[condInfo.key].brands[brandKey] = {
          brandName,
          brandKey,
          models: {},
        };
      }
      const modelName = item.model || "Chưa rõ model";
      const modelKey = String(item.modelId || modelName);
      if (!groups[condInfo.key].brands[brandKey].models[modelKey]) {
        groups[condInfo.key].brands[brandKey].models[modelKey] = {
          modelName,
          modelId: item.modelId,
          items: [],
        };
      }
      groups[condInfo.key].brands[brandKey].models[modelKey].items.push(item);
    });

    return Object.values(groups)
      .sort((a, b) => {
        const idxA = conditionOrder.indexOf(a.key);
        const idxB = conditionOrder.indexOf(b.key);
        return (idxA !== -1 ? idxA : 99) - (idxB !== -1 ? idxB : 99);
      })
      .map((condGroup) => ({
        ...condGroup,
        totalCount: Object.values(condGroup.brands).reduce(
          (acc, b) =>
            acc +
            Object.values(b.models).reduce(
              (mAcc, m) => mAcc + m.items.length,
              0
            ),
          0
        ),
        brandList: Object.values(condGroup.brands)
          .sort((a, b) => a.brandName.localeCompare(b.brandName))
          .map((b) => ({
            ...b,
            totalCount: Object.values(b.models).reduce(
              (mAcc, m) => mAcc + m.items.length,
              0
            ),
            modelList: Object.values(b.models).sort((a, b) =>
              a.modelName.localeCompare(b.modelName)
            ),
          })),
      }));
  }, [data]);

  function renderInstrumentType(item) {
    const condition = getConditionGroup(item);
    return (
      <span className={`im-type-badge im-condition-badge ${condition.badgeClass}`}>
        {condition.label}
      </span>
    );
  }

  const formatCurrency = (value) => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} đ`;
  const viewingIsUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired'].includes(viewingItem?.raw?.condition?.toLowerCase());
  const viewingPurchasePrice = Number(viewingItem?.raw?.purchasePrice) || 0;
  const activeRepairPartsCost = Number(repairContext.cost?.repairOrderPartsCost) || 0;
  const completedRepairPartsCost = Number(repairContext.cost?.repairOrderPartsCost)
    || Number(repairContext.cost?.totalRepairPartsCost)
    || Math.max(0, (Number(viewingItem?.raw?.currentCostPrice) || 0) - viewingPurchasePrice);
  const priceAfterRepair = repairContext.activeOrder
    ? (Number(repairContext.cost?.currentCostPrice) || viewingPurchasePrice) + activeRepairPartsCost
    : Number(repairContext.cost?.currentCostPrice) || Number(viewingItem?.raw?.currentCostPrice) || viewingPurchasePrice;

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="im-main-content">
          <div className="im-container">
            
            <div className="im-header">
              <h1 className="im-title">Quản lý Đàn</h1>
              <div className="im-header-actions">
                <button className="im-btn im-btn-outline" onClick={() => loadData(1, search)}>
                  <RefreshCw size={14} />
                  Làm mới
                </button>
              </div>
            </div>

            <div className="im-filter-section">
              <div className="im-search-row">
                <div className="im-search-box">
                  <Search className="im-search-icon" size={16} />
                  <input
                    type="text"
                    className="im-search-input"
                    placeholder="Tìm theo thương hiệu, model, số serial..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") loadData(1, search);
                    }}
                  />
                </div>
                <button className="im-btn im-btn-dark" onClick={() => loadData(1, search)}>
                  <Filter size={14} />
                  LỌC
                </button>
              </div>

              <div className="im-filter-grid">
                <div className="im-filter-item">
                  <label>MODEL</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterModelId}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterModelId(val);
                        loadData(1, search, { modelId: val });
                      }}
                    >
                      <option value="">Tất cả Model</option>
                      {catalogs.models.map((m) => {
                        const brand = catalogs.brands.find((b) => b.brandId === m.brandId);
                        return (
                          <option key={m.modelId} value={m.modelId}>
                            {m.modelName}{brand ? ` (${brand.brandName})` : ""}
                          </option>
                        );
                      })}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>TRẠNG THÁI</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterStatus}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterStatus(val);
                        loadData(1, search, { status: val });
                      }}
                    >
                      <option value="">Tất cả Trạng thái</option>
                      <option value="Available">Có sẵn</option>
                      <option value="Out-for-repair">Chờ sửa chữa</option>
                      <option value="Under-repair">Đang sửa chữa</option>
                      <option value="Repaired">Đã sửa chữa</option>
                      <option value="Reserved">Chờ xuất</option>
                      <option value="Dispatching">Đang xuất</option>
                      <option value="PendingDisposal">Chờ thanh lý</option>
                      <option value="Lost">Bị mất</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>PHÂN LOẠI ĐÀN</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterCondition}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterCondition(val);
                        loadData(1, search, { condition: val });
                      }}
                    >
                      <option value="">Tất cả phân loại</option>
                      <option value="New">Đàn mới</option>
                      <option value="Used">Đàn cũ</option>
                      <option value="Repaired">Đã sửa chữa</option>
                      <option value="Unrepairable">Không thể sửa chữa</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
                <div className="im-filter-item">
                  <label>VỊ TRÍ</label>
                  <div className="im-select-wrapper">
                    <select
                      className="im-select"
                      value={filterLocation}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFilterLocation(val);
                        loadData(1, search, { locationId: val });
                      }}
                    >
                      <option value="">Tất cả Vị trí</option>
                      {catalogs.locations.map((l) => (
                        <option key={l.locationId} value={l.locationId}>
                          {l.locationCode}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
            </div>

            <div className="im-groups-container">
              {error && <p className="login-error" role="alert">{error}</p>}
              {loading && <p>Đang tải danh mục nhạc cụ...</p>}

              {!loading && groupedInstruments.length === 0 && (
                <div className="im-empty-state">
                  <Music size={40} className="im-empty-icon" />
                  <p className="im-empty-text">Không tìm thấy nhạc cụ nào phù hợp với bộ lọc hiện tại.</p>
                </div>
              )}

              {groupedInstruments.map((condGroup) => {
                const IconComponent = condGroup.icon || Music;
                const isCollapsed = Boolean(collapsedConditions[condGroup.key]);

                return (
                  <div key={condGroup.key} className="im-condition-card">
                    <div
                      className="im-condition-header"
                      onClick={() => toggleCondition(condGroup.key)}
                    >
                      <div className="im-condition-header-left">
                        <IconComponent size={20} style={{ color: condGroup.color }} />
                        <span className="im-condition-title">
                          {condGroup.label.toUpperCase()}
                        </span>
                        <span className={`im-condition-badge ${condGroup.badgeClass}`}>
                          {condGroup.totalCount} cây
                        </span>
                      </div>
                      <button className="im-collapse-btn" type="button" aria-label="Toggle group">
                        {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      </button>
                    </div>

                    {!isCollapsed && (
                      <div className="im-condition-body">
                        {condGroup.brandList.map((brand) => (
                          <div key={brand.brandKey} className="im-brand-section">
                            <div className="im-brand-header">
                              <span className="im-brand-title">
                                <Layers size={16} className="im-text-primary" />
                                {brand.brandName}
                              </span>
                              <span className="im-brand-badge">
                                {brand.totalCount} cây đàn
                              </span>
                            </div>

                            <div className="im-brand-models">
                              {brand.modelList.map((model) => (
                                <div key={model.modelId} className="im-model-section">
                                  <div className="im-model-header">
                                    <span className="im-model-title">
                                      Model: <strong>{model.modelName}</strong>
                                    </span>
                                    <span className="im-model-badge">
                                      {model.items.length} cây
                                    </span>
                                  </div>

                                  <div className="im-selling-price-groups">
                                    {buildSellingPriceGroups(model.items).map(group => <SellingPriceEditor key={group.key} group={group} onSaved={() => loadData(page)} />)}
                                  </div>

                                  <div className="im-table-responsive">
                                    <table className="im-table">
                                      <thead>
                                        <tr>
                                          <th className="text-center" style={{ width: "40px" }}>#</th>
                                          <th className="text-center">SỐ SERIAL</th>
                                          <th>THƯƠNG HIỆU</th>
                                          <th>MODEL</th>
                                          <th className="text-center">TUỔI ĐÀN</th>
                                          <th className="text-center">VỊ TRÍ</th>
                                          <th className="text-center">GIÁ NHẬP</th>
                                          <th className="text-center">GIÁ BÁN</th>
                                          <th className="text-center">GIÁ SAU GIẢM</th>
                                          <th className="text-center">TRẠNG THÁI</th>
                                          <th className="text-center" style={{ width: "190px" }}>THAO TÁC</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {model.items.map((item, idx) => (
                                          <tr key={item.id}>
                                            <td className="text-center text-muted" style={{ fontSize: "11px" }}>
                                              {idx + 1}
                                            </td>
                                            <td className="text-center">
                                              <span className="im-id-badge">{item.serial || "—"}</span>
                                            </td>
                                            <td>
                                              <span className="im-brand-text">{item.brand}</span>
                                            </td>
                                            <td className="im-font-mono">{item.model}</td>
                                            <td className="text-center">
                                              {getInstrumentAge(item) === null ? (
                                                <span className="text-muted">—</span>
                                              ) : (
                                                <span className="im-age-badge" title={`Nhập kho: ${getInstrumentAge(item).receivedDate.toLocaleDateString("vi-VN")}`}>
                                                  {getInstrumentAge(item).label}
                                                </span>
                                              )}
                                            </td>
                                            <td className="text-center">
                                              <span className="im-location-badge">
                                                <MapPin size={12} />
                                                {item.location || "Chưa xếp"}
                                              </span>
                                            </td>
                                            <td className="text-center im-price-text">
                                              {formatCurrency(item.raw?.purchasePrice)}
                                            </td>
                                            <td className="text-center im-price-text">
                                              {item.sellingPrice == null ? "Chưa cấu hình" : formatCurrency(item.sellingPrice)}
                                            </td>
                                            <td className="text-center im-price-text im-final-price-text">
                                              {getDiscountedSellingPrice(item) == null
                                                ? "Chưa cấu hình"
                                                : formatCurrency(getDiscountedSellingPrice(item))}
                                              {getDiscountTag(item) && (
                                                <span className="im-discount-tag">
                                                  {getDiscountTag(item).mode === "price"
                                                    ? "Giá áp dụng"
                                                    : `Giảm ${getDiscountTag(item).percent}%`}
                                                </span>
                                              )}
                                            </td>
                                            <td className="text-center">{renderStatus(item.status)}</td>
                                            <td className="text-center im-dropdown-container">
                                              <div className="im-actions">
                                                <button
                                                  onClick={() => handleViewDetails(item)}
                                                  className="im-icon-btn"
                                                  title="Xem chi tiết"
                                                >
                                                  <Eye size={16} />
                                                </button>
                                                <button
                                                  onClick={() => handleEditClick(item)}
                                                  className="im-icon-btn"
                                                  title="Chỉnh sửa"
                                                >
                                                  <Pencil size={16} />
                                                </button>
                                                <button
                                                  onClick={() => setInventoryActionModal({
                                                    type: "discount",
                                                    item,
                                                    percent: getDiscountPercent(item) ?? 10,
                                                    discountMode: getDiscountTag(item)?.mode || "percent",
                                                    discountPrice: getDiscountTag(item)?.price ?? Number(item.raw?.purchasePrice || 0),
                                                  })}
                                                  className={`im-icon-btn im-discount-btn ${getDiscountTag(item) ? "active" : ""}`}
                                                  title={getDiscountTag(item) ? "Sửa hoặc gỡ tag giảm giá" : "Thêm tag giảm giá"}
                                                >
                                                  <Tag size={16} />
                                                </button>
                                                <button
                                                  onClick={() => setInventoryActionModal({ type: "liquidation", item })}
                                                  className="im-icon-btn im-liquidation-btn"
                                                  title="Chuyển sang thanh lý"
                                                  disabled={getConditionGroup(item).key === "UNREPAIRABLE"}
                                                >
                                                  <ArchiveX size={16} />
                                                </button>
                                                <button
                                                  onClick={() => setInventoryActionModal({ type: "more", item })}
                                                  className="im-icon-btn"
                                                  title="Thao tác khác"
                                                >
                                                  <MoreHorizontal size={16} />
                                                </button>
                                              </div>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="im-pagination-bar">
                <div className="im-pagination-info">
                  <span className="im-dot"></span>
                  <span>
                    Hiển thị <strong>{data.length}</strong> trên tổng số <strong>{total}</strong> nhạc cụ
                  </span>
                </div>
                <div className="im-pagination-controls">
                  <button className="im-page-btn" disabled={page <= 1} onClick={() => loadData(page - 1, search)}>‹</button>
                  <button className="im-page-btn active">{page}</button>
                  <button className="im-page-btn" disabled={page * 100 >= total} onClick={() => loadData(page + 1, search)}>›</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {inventoryActionModal?.type === "discount" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" role="dialog" aria-modal="true" aria-labelledby="discount-modal-title">
            <div className="im-modal-header">
              <h3 id="discount-modal-title" className="im-modal-title"><Tag size={20} /> Tag giảm giá</h3>
              <button type="button" className="im-close-btn" onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body">
              <p>Đàn <strong>{inventoryActionModal.item.serial || inventoryActionModal.item.id}</strong></p>
              <label>Hình thức giảm giá</label>
              <div className="im-discount-mode-grid">
                <button
                  type="button"
                  className={`im-discount-mode ${inventoryActionModal.discountMode === "percent" ? "active" : ""}`}
                  onClick={() => setInventoryActionModal((current) => ({ ...current, discountMode: "percent" }))}
                >
                  <strong>Theo phần trăm</strong><small>Giảm theo tỷ lệ % giá bán</small>
                </button>
                <button
                  type="button"
                  className={`im-discount-mode ${inventoryActionModal.discountMode === "price" ? "active" : ""}`}
                  onClick={() => setInventoryActionModal((current) => ({ ...current, discountMode: "price" }))}
                >
                  <strong>Theo giá nhập</strong><small>Bán bằng giá nhập {formatCurrency(inventoryActionModal.item.raw?.purchasePrice)}</small>
                </button>
              </div>
              {inventoryActionModal.discountMode === "percent" && (
                <>
                  <label htmlFor="instrument-discount-percent">Phần trăm giảm giá</label>
                  <div className="im-discount-input-wrap">
                    <input
                      id="instrument-discount-percent"
                      type="number"
                      min="0"
                      max="100"
                      step="1"
                      className="im-input"
                      value={inventoryActionModal.percent}
                      onChange={(event) => setInventoryActionModal((current) => ({ ...current, percent: event.target.value }))}
                      autoFocus
                    />
                    <span>%</span>
                  </div>
                  <small>Nhập từ 1–100 để gắn tag; nhập 0 để gỡ tag giảm giá.</small>
                </>
              )}
              {inventoryActionModal.discountMode === "price" && (
                <>
                  <label htmlFor="instrument-discount-price">Giá áp dụng (VNĐ)</label>
                  <div className="im-discount-price-input-wrap">
                    <input
                      id="instrument-discount-price"
                      type="number"
                      min="0"
                      step="1000"
                      className="im-input"
                      value={inventoryActionModal.discountPrice}
                      onChange={(event) => setInventoryActionModal((current) => ({ ...current, discountPrice: event.target.value }))}
                      autoFocus
                    />
                    <span>VNĐ</span>
                  </div>
                  <small>Giá nhập hiện tại: {formatCurrency(inventoryActionModal.item.raw?.purchasePrice)}. Bạn có thể nhập mức giá khác.</small>
                </>
              )}
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setInventoryActionModal(null)}>Hủy</button>
              <button type="button" className="im-btn im-btn-dark" onClick={handleSaveDiscountTag}>Lưu tag</button>
            </div>
          </div>
        </div>
      )}

      {inventoryActionModal?.type === "liquidation" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" role="alertdialog" aria-modal="true" aria-labelledby="liquidation-modal-title">
            <div className="im-modal-header">
              <h3 id="liquidation-modal-title" className="im-modal-title im-liquidation-title"><ArchiveX size={20} /> Chuyển đàn sang thanh lý</h3>
              <button type="button" className="im-close-btn" onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body">
              <p>Bạn có chắc muốn chuyển đàn <strong>{inventoryActionModal.item.serial || inventoryActionModal.item.id}</strong> sang danh sách chờ thanh lý?</p>
              <div className="im-action-warning"><AlertTriangle size={18} /> Tình trạng sẽ chuyển thành “Không thể sửa chữa” và trạng thái thành “Chờ thanh lý”.</div>
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setInventoryActionModal(null)}>Hủy</button>
              <button type="button" className="im-btn im-liquidation-confirm-btn" onClick={handleMoveToLiquidation}>Xác nhận thanh lý</button>
            </div>
          </div>
        </div>
      )}

      {inventoryActionModal?.type === "more" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" role="dialog" aria-modal="true" aria-labelledby="more-actions-modal-title">
            <div className="im-modal-header">
              <h3 id="more-actions-modal-title" className="im-modal-title"><MoreHorizontal size={20} /> Thao tác khác</h3>
              <button type="button" className="im-close-btn" onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body">
              <p>Chọn thao tác cho đàn <strong>{inventoryActionModal.item.serial || inventoryActionModal.item.id}</strong>.</p>
              <button
                type="button"
                className="im-action-option im-action-option-danger"
                onClick={() => {
                  setDeletingItem(inventoryActionModal.item);
                  setInventoryActionModal(null);
                  setIsDeleteModalOpen(true);
                }}
              >
                <Trash2 size={18} />
                <span><strong>Xóa đàn</strong><small>Xóa đàn khỏi danh sách quản lý</small></span>
              </button>
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setInventoryActionModal(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}

      {isFormModalOpen && (
        <div className="im-modal-overlay">
          <div className="im-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                <Music size={20} className="im-text-primary" />
                {editingItem ? "Sửa Thông Tin Đàn" : "Thêm Đàn Mới"}
              </h3>
              <button onClick={() => setIsFormModalOpen(false)} className="im-close-btn">
                <X size={20} />
              </button>
            </div>
            <div className="im-modal-body">
              

              <div className="im-form-grid">
                <div className="im-form-group">
                  <label>Serial</label>
                  <input
                    className="im-input"
                    value={formData.serial || ""}
                    disabled={Boolean(editingItem)}
                    onChange={(event) => setFormData({ ...formData, serial: event.target.value })}
                    placeholder="VD: YU123456"
                  />
                </div>
                <div className="im-form-group">
                  <label>Thương hiệu</label>
                  <select className="im-select" value={formData.brand || ""} onChange={(event) => setFormData({ ...formData, brand: event.target.value, modelId: "" })}>
                    <option value="">Chọn thương hiệu</option>
                    {catalogs.brands.map((brand) => <option key={brand.brandId} value={brand.brandName}>{brand.brandName}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Model</label>
                  <select className="im-select" value={formData.modelId || ""} onChange={(event) => {
                    const model = catalogs.models.find((item) => item.modelId === Number(event.target.value));
                    setFormData({ ...formData, modelId: event.target.value, model: model?.modelName || "" });
                  }}>
                    <option value="">Chọn model</option>
                    {catalogs.models.filter((model) => !formData.brand || catalogs.brands.find((brand) => brand.brandId === model.brandId)?.brandName === formData.brand).map((model) => <option key={model.modelId} value={model.modelId}>{model.modelName}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Vị trí</label>
                  <select className="im-select" value={formData.locationId || ""} onChange={(event) => setFormData({ ...formData, locationId: event.target.value })}>
                    <option value="">Chọn vị trí</option>
                    {catalogs.locations.map((location) => <option key={location.locationId} value={location.locationId}>{location.locationCode}</option>)}
                  </select>
                </div>
                <div className="im-form-group">
                  <label>Trạng thái</label>
                  <div className="im-select-wrapper">
                    <select value={formData.status || "CÓ SẴN"} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="im-select">
                      <option value="CÓ SẴN">CÓ SẴN</option>
                      <option value="CHỜ SỬA CHỮA">CHỜ SỬA CHỮA</option>
                      <option value="ĐANG SỬA CHỮA">ĐANG SỬA CHỮA</option>
                      <option value="ĐÃ SỬA CHỮA">ĐÃ SỬA CHỮA</option>
                      <option value="CHỜ XUẤT">CHỜ XUẤT</option>
                      <option value="ĐANG XUẤT">ĐANG XUẤT</option>
                      <option value="CHỜ THANH LÝ">CHỜ THANH LÝ</option>
                      <option value="ĐANG LƯU KHO">ĐANG LƯU KHO</option>
                    </select>
                    <ChevronDown className="im-select-icon" size={14} />
                  </div>
                </div>
              </div>
              {error && <p className="login-error" role="alert">{error}</p>}
            </div>
            <div className="im-modal-footer">
              <button onClick={() => setIsFormModalOpen(false)} className="im-btn im-btn-outline">Hủy</button>
              <button onClick={handleSave} className="im-btn im-btn-primary">{editingItem ? "Lưu Thay Đổi" : "Tạo Mới"}</button>
            </div>
          </div>
        </div>
      )}

      {isDetailModalOpen && viewingItem && (
        <div className="im-modal-overlay">
          <div className="im-modal im-detail-modal">
            <button onClick={() => setIsDetailModalOpen(false)} className="im-close-btn absolute">
              <X size={20} />
            </button>
            <div className="im-detail-header">
              {viewingItem.image ? (
                <img src={viewingItem.image} alt={`${viewingItem.brand} ${viewingItem.model}`} className="im-detail-img" />
              ) : (
                <div className="im-detail-img-placeholder">
                  <Music size={32} />
                </div>
              )}
              <h2 className="im-detail-name">{viewingItem.brand} {viewingItem.model}</h2>
              <p className="im-detail-brand">Model: {viewingItem.model}</p>
              <div className="im-detail-header-badges">
                <span className="im-detail-id">{viewingItem.serial || viewingItem.id}</span>
                {renderInstrumentType(viewingItem)}
              </div>
            </div>

            <div className="im-detail-list">
              <div className="im-detail-row">
                <span>Số Serial</span>
                <strong>{viewingItem.serial || "—"}</strong>
              </div>
              <div className="im-detail-row">
                <span>Trạng thái</span>
                {renderStatus(viewingItem.status)}
              </div>
              <div className="im-detail-row">
                <span>Vị trí</span>
                <strong><MapPin size={16} style={{marginRight: '4px'}}/> {viewingItem.location}</strong>
              </div>
              <div className="im-detail-row border-top">
                <span>Giá nhập</span>
                <strong className="im-price-value">{formatCurrency(viewingPurchasePrice)}</strong>
              </div>

              <div className="im-detail-row">
                <span>Giá bán</span>
                <strong className="im-price-value">{viewingItem.sellingPrice == null ? "Chưa cấu hình" : formatCurrency(viewingItem.sellingPrice)}</strong>
              </div>

              {viewingIsUsed && repairContext.loading && (
                <div className="im-repair-loading"><RefreshCw size={15} className="im-spin" /> Đang tải thông tin sửa chữa...</div>
              )}

              {viewingIsUsed && repairContext.error && (
                <div className="im-repair-error">{repairContext.error}</div>
              )}

              {viewingIsUsed && !repairContext.loading && repairContext.activeOrder && (
                <div className="im-active-repair-card">
                  <div className="im-active-repair-heading">
                    <div>
                      <span className="im-active-repair-label">Đơn sửa chữa đang thực hiện</span>
                      <strong>#{repairContext.activeOrder.repairOrderId}</strong>
                    </div>
                    <span className="im-repair-status-badge">
                      {REPAIR_ORDER_STATUS_MAP[repairContext.activeOrder.status] || repairContext.activeOrder.status}
                    </span>
                  </div>
                  <div className="im-repair-meta-grid">
                    <div><span>Kỹ thuật viên</span><strong>{repairContext.activeOrder.technicianUsername || "Chưa phân công"}</strong></div>
                    <div><span>Ngày bắt đầu</span><strong>{repairContext.activeOrder.startDate ? new Date(repairContext.activeOrder.startDate).toLocaleDateString("vi-VN") : "Chưa bắt đầu"}</strong></div>
                    <div><span>Chi phí linh kiện</span><strong>{formatCurrency(activeRepairPartsCost)}</strong></div>
                    <div><span>Giá dự kiến sau sửa</span><strong className="im-price-value">{formatCurrency(priceAfterRepair)}</strong></div>
                  </div>
                  <button
                    type="button"
                    className="im-view-repair-button"
                    onClick={() => navigate(`/repair/${repairContext.activeOrder.repairOrderId}`, {
                      state: {
                        repairOrderId: repairContext.activeOrder.repairOrderId,
                        instrumentId: viewingItem.instrumentId,
                      },
                    })}
                  >
                    <Wrench size={15} /> Xem chi tiết trên trang Sửa chữa
                  </button>
                </div>
              )}

              {viewingIsUsed && !repairContext.loading && !repairContext.activeOrder && repairContext.completedOrder && (
                <div className="im-active-repair-card im-completed-repair-card">
                  <div className="im-active-repair-heading">
                    <div>
                      <span className="im-active-repair-label">Lần sửa chữa gần nhất</span>
                      <strong>#{repairContext.completedOrder.repairOrderId}</strong>
                    </div>
                    <span className="im-repair-status-badge im-repair-status-completed">Đã sửa chữa</span>
                  </div>
                  <div className="im-repair-meta-grid">
                    <div><span>Kỹ thuật viên</span><strong>{repairContext.completedOrder.technicianUsername || "Chưa cập nhật"}</strong></div>
                    <div><span>Ngày hoàn thành</span><strong>{repairContext.completedOrder.completionDate ? new Date(repairContext.completedOrder.completionDate).toLocaleDateString("vi-VN") : "Chưa cập nhật"}</strong></div>
                    <div><span>Chi phí phụ tùng</span><strong>{formatCurrency(completedRepairPartsCost)}</strong></div>
                    <div><span>Giá sau sửa chữa</span><strong className="im-price-value">{formatCurrency(priceAfterRepair)}</strong></div>
                  </div>
                  <button
                    type="button"
                    className="im-view-repair-button"
                    onClick={() => navigate(`/repair/${repairContext.completedOrder.repairOrderId}`, {
                      state: {
                        repairOrderId: repairContext.completedOrder.repairOrderId,
                        instrumentId: viewingItem.instrumentId,
                      },
                    })}
                  >
                    <Wrench size={15} /> Xem hạng mục và phụ tùng đã sửa chữa
                  </button>
                </div>
              )}

              {viewingIsUsed && !repairContext.loading && !repairContext.activeOrder && !repairContext.completedOrder && (
                <div className="im-detail-row">
                  <span>Sửa chữa</span>
                  <strong>Chờ sửa chữa</strong>
                </div>
              )}

              <div className="im-detail-row border-top">
                <span>Cập nhật cuối</span>
                <span>{viewingItem.updatedAt}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDeleteModalOpen && deletingItem && (
        <div className="im-modal-overlay">
          <div className="im-modal im-modal-sm text-center">
            <div className="im-warning-icon">
              <AlertTriangle size={32} />
            </div>
            <h3 className="im-modal-title center">Xóa đàn {deletingItem.serial || deletingItem.id}?</h3>
            <p className="im-modal-desc">
              Bạn có chắc chắn muốn xóa đàn thương hiệu <b>{deletingItem.brand}</b> model <b>{deletingItem.model}</b> khỏi hệ thống? Hành động này không thể hoàn tác.
            </p>
            <div className="im-modal-actions-flex">
              <button onClick={() => setIsDeleteModalOpen(false)} className="im-btn im-btn-outline flex-1">Hủy bỏ</button>
              <button onClick={handleDelete} className="im-btn im-btn-danger flex-1">Xóa ngay</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
