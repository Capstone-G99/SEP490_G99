import { useState, useEffect, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authStorage";
import instrumentService from "../../api/instrumentService";
import inventoryService from "../../api/inventoryService";
import repairService from "../../api/repairService";
import { brandService, instrumentModelService, warehouseLocationService } from "../../api/masterDataService";
import { isEmptyInstrumentLocation } from "../../utils/storageLocations";
import { salesContractService } from "../../services/salesContractService";
import warehouseTransferService from "../../services/warehouseTransferService";
import userService from "../../api/userService";
import axiosClient from "../../api/axiosClient";
import { apiErrorMessage } from "../../api/apiError";
import { toInstrumentView } from "../../api/instrumentAdapter";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import {
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Music,
  MapPin,
  Eye,
  Pencil,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
  Wrench,
  AlertOctagon,
  Sparkles,
  Layers,
  Download,
  ArchiveX,
  History,
  ArrowRight,
  Clock,
  Undo2,
  Store,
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

const INSTRUMENT_PAGE_SIZE = 10;

const CONDITION_TABS = [
  { value: "", label: "Tất cả", description: "Toàn bộ danh sách", icon: Music, tone: "all" },
  { value: "Used", label: "Đàn cũ", description: "Đàn đã qua sử dụng", icon: History, tone: "used" },
  { value: "New", label: "Đàn mới", description: "Đàn mới nhập kho", icon: Sparkles, tone: "new" },
  { value: "Unrepairable", label: "Không thể sửa chữa", description: "Chờ xử lý hoặc thanh lý", icon: AlertOctagon, tone: "unrepairable" },
];

function getConditionGroup(item) {
  const cond = String(item.raw?.condition || item.condition || "").trim().toLowerCase();
  const status = String(item.raw?.status || item.status || "").trim().toLowerCase();

  if (
    cond === "unrepairable" ||
    cond === "không thể sửa chữa" ||
    status === "pendingdisposal" ||
    status === "chờ thanh lý" || status === "pendingdisposaltransfer" || status === "chờ điều chuyển thanh lý"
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

function isUnrepairableItem(item, condGroupKey) {
  if (condGroupKey === "UNREPAIRABLE") return true;
  if (!item) return false;
  const cond = String(item.raw?.condition || item.condition || "").trim().toLowerCase();
  const status = String(item.raw?.status || item.status || "").trim().toLowerCase();
  return (
    cond === "unrepairable" ||
    cond === "không thể sửa chữa" ||
    status === "pendingdisposal" ||
    status === "chờ thanh lý" ||
    status === "pendingdisposaltransfer" ||
    status === "chờ điều chuyển thanh lý"
  );
}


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
  const loadRequestId = useRef(0);
  const [error, setError] = useState("");
  const location = useLocation();
  const [search, setSearch] = useState(location.state?.search || "");
  const [filterBrandId, setFilterBrandId] = useState(location.state?.filterBrandId || "");
  const [filterTypeId, setFilterTypeId] = useState(location.state?.filterTypeId || "");
  const [filterModelId, setFilterModelId] = useState(location.state?.filterModelId || "");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterCondition, setFilterCondition] = useState("");
  const [filterLocation, setFilterLocation] = useState("");
  const [filterLocationZone, setFilterLocationZone] = useState("");
  const [filterLocationAisle, setFilterLocationAisle] = useState("");
  const filterLocationPickerRef = useRef(null);
  const liquidationLocationPickerRef = useRef(null);
  const [collapsedConditions, setCollapsedConditions] = useState({});
  const [inventoryActionModal, setInventoryActionModal] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg, isError = false) => {
    setToastMessage({ text: msg, isError });
    setTimeout(() => setToastMessage(null), 4000);
  };
  const [warehouseStaffList, setWarehouseStaffList] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [selectedLiquidationLocationId, setSelectedLiquidationLocationId] = useState("");
  const [liquidationNotes, setLiquidationNotes] = useState("");
  const [isMovingToShowroom, setIsMovingToShowroom] = useState(false);

  const modelTabOptions = useMemo(() => catalogs.models
    .filter((model) => model.isActive !== false)
    .map((model) => ({
      modelId: model.modelId,
      modelName: model.modelName,
      brandName: catalogs.brands.find((brand) => brand.brandId === model.brandId)?.brandName || "",
    }))
    .sort((a, b) => a.modelName.localeCompare(b.modelName, "vi") || a.brandName.localeCompare(b.brandName, "vi")),
  [catalogs.models, catalogs.brands]);

    const isWarehouseStaffUser = (u) => {
    if (!u) return false;
    if (u.isActive === false) return false;

    const roleCode = String(
      u.roleCode ||
      u.role?.roleCode ||
      (typeof u.role === "string" ? u.role : "") ||
      ""
    ).toUpperCase().trim();

    const roleName = String(
      u.roleName ||
      u.role?.roleName ||
      ""
    ).trim().toLowerCase();

    // Loại trừ rõ ràng các vai trò khác không phải nhân viên kho
    if (
      roleCode.includes("SALE") ||
      roleCode.includes("TECH") ||
      roleCode.includes("MANAGER") ||
      roleCode.includes("ADMIN") ||
      roleCode.includes("OWNER") ||
      roleCode.includes("ACCOUNT") ||
      roleName.includes("bán hàng") ||
      roleName.includes("sale") ||
      roleName.includes("quản lý") ||
      roleName.includes("manager") ||
      roleName.includes("kỹ thuật") ||
      roleName.includes("technician") ||
      roleName.includes("kế toán")
    ) {
      return false;
    }

    // Chỉ chọn nhân viên có vai trò Warehouse Staff
    if (roleCode === "WAREHOUSE_STAFF" || roleCode === "STAFF") return true;
    if (roleName === "warehouse staff" || roleName === "nhân viên kho") return true;
    if (roleName.includes("kho")) return true;

    return false;
  };

  useEffect(() => {
    userService.getEveryUser().then((res) => {
      const users = Array.isArray(res) ? res : (res?.items || []);
      const staffUsers = users.filter(isWarehouseStaffUser);
      setWarehouseStaffList(staffUsers);
    }).catch((error) => {
      setWarehouseStaffList([]);
      showToast(apiErrorMessage(error, "Không thể tải nhân viên kho."), true);
    });
  }, []);

  useEffect(() => {
    if (inventoryActionModal?.type === "liquidation") {
      const exists = warehouseStaffList.some((s) => String(s.userId || s.id) === String(selectedStaffId));
      if (!exists && warehouseStaffList.length > 0) {
        setSelectedStaffId(String(warehouseStaffList[0].userId || warehouseStaffList[0].id));
      }
    }
  }, [inventoryActionModal, warehouseStaffList, selectedStaffId]);

  useEffect(() => {
    const handleTransferUpdated = () => {
      loadData(page);
    };
    window.addEventListener("warehouse-transfer-updated", handleTransferUpdated);
    window.addEventListener("pb_transfer_tasks_updated", handleTransferUpdated);
    window.addEventListener("storage", handleTransferUpdated);
    window.addEventListener("focus", handleTransferUpdated);

    const handleVisibility = () => {
      if (!document.hidden) {
        handleTransferUpdated();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let channel = null;
    try {
      channel = new BroadcastChannel("pb_warehouse_transfer_channel");
      channel.onmessage = (event) => {
        if (event.data?.type === "TRANSFER_COMPLETED") {
          const t = event.data.task;
          showToast(`Nhân viên kho đã hoàn thành điều chuyển đàn [${t?.instrumentName || "Piano"} - Serial: ${t?.serialNumber || "—"}] sang vị trí thanh lý. Trạng thái đàn hiện là CHỜ THANH LÝ.`);
        }
        handleTransferUpdated();
      };
    } catch {}

    return () => {
      window.removeEventListener("warehouse-transfer-updated", handleTransferUpdated);
      window.removeEventListener("pb_transfer_tasks_updated", handleTransferUpdated);
      window.removeEventListener("storage", handleTransferUpdated);
      window.removeEventListener("focus", handleTransferUpdated);
      document.removeEventListener("visibilitychange", handleVisibility);
      if (channel) {
        try { channel.close(); } catch {}
      }
    };
  }, [page]);
  const [locationModalItem, setLocationModalItem] = useState(null);
  const [locationHistoryModalItem, setLocationHistoryModalItem] = useState(null);
  const [locationHistoryList, setLocationHistoryList] = useState({ apiTransactions: [], localHistory: [] });
  const [locationHistoryLoading, setLocationHistoryLoading] = useState(false);

  const handleOpenLocationHistory = async (item) => {
    setLocationHistoryModalItem(item);
    setLocationHistoryLoading(true);

    const instId = item.instrumentId || item.raw?.instrumentId;
    let transactions = [];

    if (instId) {
      try {
        const { data } = await axiosClient.get(`/api/v1/inventory/transactions`, {
          params: { instrumentId: instId, pageSize: 50 }
        });
        if (data && Array.isArray(data.items)) {
          transactions = data.items;
        } else if (Array.isArray(data)) {
          transactions = data;
        }
      } catch (err) {
        console.warn("Không thể tải inventory transactions từ API:", err);
      }
    }

    let localHistory = [];
    try {
      const raw = localStorage.getItem(`pb_loc_history_${instId || item.id}`);
      if (raw) {
        localHistory = JSON.parse(raw);
      }
    } catch {}

    setLocationHistoryList({ apiTransactions: transactions, localHistory });
    setLocationHistoryLoading(false);
  };

  const buildLocationHistoryTimeline = (item, historyState, catalogsList) => {
    if (!item) return [];

    const locId = item.locationId || item.raw?.locationId;
    const currentLoc = item.locationObj || catalogsList.locations.find((l) => Number(l.locationId) === Number(locId));

    const formatLocationObject = (loc) => {
      if (!loc) return "Chưa xếp vị trí";
      const locationSearchText = normalizeLocationText([loc.zone, loc.locationCode, loc.locationName, loc.description].join(" "));
      if (locationSearchText.includes("showroom") || locationSearchText.includes("trung bay")) return "Showroom";
      const zone = loc.zone || (loc.description?.includes("Đàn Cũ") ? "Khu vực Đàn Cũ" : (loc.description?.includes("Đàn Mới") ? "Khu vực Đàn Mới" : "Khu vực Kho"));
      const aisle = loc.aisle || "Dãy chung";
      const rack = loc.rack ? (String(loc.rack).startsWith("Ô") ? loc.rack : ('Ô ' + loc.rack)) : (loc.locationName || loc.locationCode || "");
      return zone + ' › ' + aisle + ' › ' + rack;
    };

    const currentLocLabel = formatLocationObject(currentLoc);

    const getLocLabelByIdOrCode = (id, code) => {
      if (!id && !code) return "Chưa xác định";
      const found = catalogsList.locations.find((l) => Number(l.locationId) === Number(id) || l.locationCode === code);
      if (found) return formatLocationObject(found);
      return code || (id ? ('Vị trí #' + id) : "Chưa xác định");
    };

    const events = [];

    if (historyState?.localHistory && Array.isArray(historyState.localHistory)) {
      historyState.localHistory.forEach((h, idx) => {
        events.push({
          id: 'local-' + idx,
          date: new Date(h.timestamp || Date.now()),
          type: "TRANSFER",
          typeLabel: "Điều chuyển vị trí",
          from: h.fromLocationLabel || getLocLabelByIdOrCode(h.fromLocationId),
          to: h.toLocationLabel || getLocLabelByIdOrCode(h.toLocationId),
          performedBy: h.performedBy || "Thủ kho",
          notes: h.reason || h.notes || "Cập nhật vị trí lưu kho",
          isCurrent: idx === 0,
        });
      });
    }

    if (historyState?.apiTransactions && Array.isArray(historyState.apiTransactions)) {
      historyState.apiTransactions.forEach((t) => {
        // Assessment only changes condition/status. It is not a warehouse
        // location movement and must not appear in the location timeline.
        if (String(t.transactionType || '').toUpperCase() === 'ASSESSMENT') return;
        const pairedTransfer = historyState.apiTransactions.find((entry) =>
          entry.transactionDate === t.transactionDate &&
          entry.transactionType === (t.transactionType === "TransferIn" ? "TransferOut" : "TransferIn")
        );
        if (t.transactionType === "TransferOut" && pairedTransfer) return;
        const isTransfer = ["TRANSFER", "TransferIn", "TransferOut"].includes(t.transactionType);
        const isShowroomTransfer = normalizeLocationText(t.notes).includes("showroom");
        const fromLabel = getLocLabelByIdOrCode(t.fromLocationId || (t.transactionType === "TransferIn" ? pairedTransfer?.fromLocationId : null), t.fromLocationCode || pairedTransfer?.fromLocationCode);
        const toLabel = t.transactionType === "PickingCompleted"
          ? "Soạn hàng"
          : isShowroomTransfer ? "Showroom" : getLocLabelByIdOrCode(t.toLocationId, t.toLocationCode);
        events.push({
          id: 'api-' + t.inventoryTransactionId,
          date: new Date(t.transactionDate),
          type: isTransfer ? "TRANSFER" : t.transactionType,
          typeLabel: t.transactionType === "RECEIVING"
            ? "Tiếp nhận kho"
            : t.transactionType === "PickingCompleted"
              ? "Đã soạn hàng"
              : t.transactionType === "Restocked"
                ? "Đã xếp lại vào kho"
                : t.transactionType === "Adjustment"
                  ? "Điều chỉnh tồn kho"
              : isShowroomTransfer ? "Chuyển qua trưng bày Showroom" : (isTransfer ? "Điều chuyển vị trí" : t.transactionType),
          from: fromLabel,
          to: toLabel,
          performedBy: isShowroomTransfer ? "Owner" : (t.performedByUsername || "Hệ thống"),
          notes: isShowroomTransfer ? null : (t.notes || "Giao dịch thay đổi vị trí kho"),
          isCurrent: false,
        });
      });
    }

    const receivedValue = item.raw?.receivedDate || item.raw?.receivedAt || item.raw?.createdAt;
    const receivedDate = receivedValue ? new Date(receivedValue) : new Date(Date.now() - 30 * 86400000);
    const contractNo = getInstrumentContractNo(item);

    const initialReceivingEvent = {
      id: "initial-receiving",
      date: receivedDate,
      type: "RECEIVING",
      typeLabel: events.length === 0 ? "Nhập kho ban đầu (Vị trí hiện tại)" : "Nhập kho ban đầu",
      from: 'Container nhập khẩu (HĐ: ' + contractNo + ')',
      to: events.length > 0
        ? [...events].sort((a, b) => a.date.getTime() - b.date.getTime())[0].from
        : (currentLoc ? currentLocLabel : "Khu vực tiếp nhận"),
      performedBy: "Owner",
      notes: item.raw?.notes || ('Tiếp nhận đàn từ container nhập khẩu theo hợp đồng ' + contractNo),
      isCurrent: events.length === 0,
    };

    if (events.length === 0) {
      return [initialReceivingEvent];
    }

    events.sort((a, b) => b.date.getTime() - a.date.getTime());
    events[0].isCurrent = true;
    events.push(initialReceivingEvent);

    return events;
  };

  
  const getInstrumentContractNo = (item) => {
    if (!item) return "—";
    if (item.contractNo && item.contractNo !== "—") return item.contractNo;
    if (item.raw?.contractNo) return item.raw.contractNo;
    if (item.raw?.contract_no) return item.raw.contract_no;

    const notes = String(item.raw?.notes || item.notes || "");
    const contractMatch = notes.match(/(?:contract|hợp đồng|hd)[\s:#_-]+([A-Za-z0-9_-]+)/i)
      || notes.match(/Invoice:\s*([A-Za-z0-9_-]+)/i)
      || notes.match(/REC-([A-Za-z0-9_-]+)/i);
    if (contractMatch && contractMatch[1]) return contractMatch[1];

    const serial = String(item.serial || item.serialNumber || "").trim().toLowerCase();
    if (serial) {
      try {
        const scList = salesContractService.getAll();
        if (Array.isArray(scList)) {
          const found = scList.find((c) =>
            Array.isArray(c?.items) && c.items.some((it) => String(it.serialNo || "").trim().toLowerCase() === serial)
          );
          if (found) return found.contractNo || found.contract_no || "—";
        }
      } catch {}
    }

    return "—";
  };

  const formatItemLocationLabel = (item) => {
    if (!item) return "Chưa xếp";
    const locId = item.locationId || item.raw?.locationId;
    const loc = item.locationObj || catalogs.locations.find((l) => Number(l.locationId) === Number(locId));
    if (!loc) return item.location || "Chưa xếp";
    const locationSearchText = String([loc.zone, loc.locationCode, loc.locationName, loc.description].filter(Boolean).join(" "))
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    if (locationSearchText.includes("showroom") || locationSearchText.includes("trung bay")) return "Showroom";
    const rackStr = loc.rack ? (String(loc.rack).startsWith("Ô") ? loc.rack : ('Ô ' + loc.rack)) : "";
    if (loc.aisle && rackStr) return loc.aisle + ' › ' + rackStr;
    if (rackStr) return rackStr;
    return loc.locationName || loc.locationCode || item.location || "Chưa xếp";
  };

  const toggleCondition = (key) => setCollapsedConditions((prev) => ({ ...prev, [key]: !prev[key] }));

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);
  const [repairContext, setRepairContext] = useState({ loading: false, error: "", activeOrder: null, completedOrder: null, cost: null });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  const [formData, setFormData] = useState({});
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [locationPickerPurpose, setLocationPickerPurpose] = useState("form");
  const [selectedLocationZone, setSelectedLocationZone] = useState("");
  const [selectedLocationAisle, setSelectedLocationAisle] = useState("");

  useEffect(() => {
    if (!isLocationPickerOpen || locationPickerPurpose !== "filter") return undefined;
    const handleOutsideClick = (event) => {
      if (filterLocationPickerRef.current && !filterLocationPickerRef.current.contains(event.target)) {
        setIsLocationPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isLocationPickerOpen, locationPickerPurpose]);

  useEffect(() => {
    if (!isLocationPickerOpen || locationPickerPurpose !== "liquidation") return undefined;
    const handleOutsideClick = (event) => {
      if (liquidationLocationPickerRef.current && !liquidationLocationPickerRef.current.contains(event.target)) {
        setIsLocationPickerOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isLocationPickerOpen, locationPickerPurpose]);

  const normalizeLocationText = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const getLocationZone = (location) => location.zone
    || (normalizeLocationText(location.description).includes("dan cu") ? "Khu vực Đàn Cũ"
      : normalizeLocationText(location.description).includes("dan moi") ? "Khu vực Đàn Mới"
        : normalizeLocationText(location.description).includes("thanh ly") ? "Khu vực Thanh Lý" : "Khu vực Kho");
  const getLocationAisle = (location) => location.aisle || "Dãy chung";
  const isLiquidationLocation = (location) => {
    const searchable = normalizeLocationText([getLocationZone(location), location.locationCode, location.locationName, location.description].join(" "));
    return searchable.includes("thanh ly") || searchable.includes("liquidation") || /^tl(?:-|$)/i.test(String(location.locationCode || ""));
  };
  const isShowroomLocation = (location) => {
    const searchable = normalizeLocationText([getLocationZone(location), location.locationCode, location.locationName, location.description].join(" "));
    return searchable.includes("showroom") || searchable.includes("trung bay");
  };
  const selectableLocations = useMemo(() => catalogs.locations.filter((location) => locationPickerPurpose === "filter"
    ? location.isActive !== false : isEmptyInstrumentLocation(location)), [catalogs.locations, locationPickerPurpose]);
  const locationZones = useMemo(() => [...new Set(selectableLocations.map(getLocationZone))], [selectableLocations]);
  const liquidationLocationZones = useMemo(() => [...new Set(
    selectableLocations.filter(isLiquidationLocation).map(getLocationZone),
  )], [selectableLocations]);
  const locationsInSelectedZone = selectableLocations.filter((location) => getLocationZone(location) === selectedLocationZone);
  const locationAisles = [...new Set(locationsInSelectedZone.map(getLocationAisle))];
  const locationsInSelectedAisle = locationsInSelectedZone.filter((location) => getLocationAisle(location) === selectedLocationAisle);
  const selectedZoneIsLiquidation = locationsInSelectedZone.some(isLiquidationLocation);
  const selectedFormLocation = catalogs.locations.find((location) => Number(location.locationId) === Number(formData.locationId));
  const selectedFilterLocation = catalogs.locations.find((location) => Number(location.locationId) === Number(filterLocation));
  const openLocationPicker = async (purpose = "form") => {
    try {
      const locations = await warehouseLocationService.getOptions();
      setCatalogs(current => ({ ...current, locations }));
    } catch (cause) {
      showToast(apiErrorMessage(cause), true);
      return;
    }
    const selectedId = purpose === "liquidation"
      ? selectedLiquidationLocationId
      : purpose === "filter"
      ? filterLocation
      : formData.locationId;
    const current = catalogs.locations.find((location) => Number(location.locationId) === Number(selectedId));
    setLocationPickerPurpose(purpose);
    setSelectedLocationZone(current ? getLocationZone(current) : purpose === "filter" ? filterLocationZone : "");
    setSelectedLocationAisle(current ? getLocationAisle(current) : purpose === "filter" ? filterLocationAisle : "");
    setIsLocationPickerOpen(true);
  };
  const chooseLocation = (location) => {
    if (locationPickerPurpose === "liquidation") setSelectedLiquidationLocationId(String(location.locationId));
    else if (locationPickerPurpose === "filter") {
      setFilterLocation(String(location.locationId));
      setFilterLocationZone(getLocationZone(location));
      setFilterLocationAisle(getLocationAisle(location));
      loadData(1, search, {
        locationId: location.locationId,
        locationZone: getLocationZone(location),
        locationAisle: getLocationAisle(location),
      });
    } else setFormData((current) => ({ ...current, locationId: String(location.locationId) }));
    if (locationPickerPurpose !== "filter") setIsLocationPickerOpen(false);
  };

  const loadData = async (targetPage = page, query = search, overrides = {}) => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    setError("");
    try {
      await warehouseTransferService.syncWithBackend().catch(() => {});
    } catch {}
    const brandIdVal = overrides.brandId !== undefined ? overrides.brandId : filterBrandId;
    const typeIdVal = overrides.typeId !== undefined ? overrides.typeId : filterTypeId;
    const modelIdVal = overrides.modelId !== undefined ? overrides.modelId : filterModelId;
    const statusVal = overrides.status !== undefined ? overrides.status : filterStatus;
    const conditionVal = overrides.condition !== undefined ? overrides.condition : filterCondition;
    const locationVal = overrides.locationId !== undefined ? overrides.locationId : filterLocation;
    const locationZoneVal = overrides.locationZone !== undefined ? overrides.locationZone : filterLocationZone;
    const locationAisleVal = overrides.locationAisle !== undefined ? overrides.locationAisle : filterLocationAisle;
    try {
      const [result, brands, models, locations] = await Promise.all([
        instrumentService.getAll({
          page: targetPage,
          pageSize: INSTRUMENT_PAGE_SIZE,
          search: query || undefined,
          brandId: brandIdVal || undefined,
          typeId: typeIdVal || undefined,
          modelId: modelIdVal || undefined,
          status: statusVal || undefined,
          condition: conditionVal || undefined,
          locationId: locationVal || undefined,
          locationZone: locationZoneVal || undefined,
          locationAisle: locationAisleVal || undefined,
        }),
        brandService.getAll(),
        instrumentModelService.getAll(),
        warehouseLocationService.getOptions(),
      ]);
      if (requestId !== loadRequestId.current) return;
      const nextCatalogs = { brands, models, locations };
      setCatalogs(nextCatalogs);
      setData(result.items.map((item) => toInstrumentView(item, nextCatalogs)));
      setTotal(result.total);
      setPage(result.page);
    } catch (cause) {
      if (requestId === loadRequestId.current) setError(apiErrorMessage(cause));
    } finally {
      if (requestId === loadRequestId.current) setLoading(false);
    }
  };

  useEffect(() => {
    if (role && !isOwner) return undefined;
    const timer = setTimeout(() => loadData(1, search), 350);
    return () => clearTimeout(timer);
  }, [role, isOwner, search]);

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
    const locationId = editingItem
      ? (editingItem.raw?.locationId ?? editingItem.locationId ?? null)
      : (Number(formData.locationId) || null);
    const payload = {
      instrumentTypeId: model.instrumentTypeId,
      modelId: model.modelId,
      serialNumber: serialVal || null,
      condition: editingItem ? (formData.raw?.condition || "New") : "New",
      purchasePrice: editingItem
        ? Number(editingItem.raw?.purchasePrice) || 0
        : Number(formData.purchasePrice) || 0,
      currentCostPrice: editingItem
        ? Number(editingItem.raw?.currentCostPrice) || 0
        : Number(formData.currentCostPrice) || 0,
      year: formData.raw?.year || null,
      warehouseId: catalogs.locations.find((item) => item.locationId === Number(locationId))?.warehouseId || formData.raw?.warehouseId || null,
      locationId,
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

  
  const handleAssignLiquidationTask = async () => {
    const item = inventoryActionModal?.item;
    if (!item) return;

    if (!selectedStaffId) {
      showToast("Vui lòng chọn nhân viên kho nhận nhiệm vụ điều chuyển.", true);
      return;
    }

    if (!selectedLiquidationLocationId) {
      showToast("Vui lòng chọn vị trí lưu kho thanh lý đích mới.", true);
      return;
    }

    const currentItemLocId = item.locationId || item.raw?.locationId;
    if (currentItemLocId && Number(selectedLiquidationLocationId) === Number(currentItemLocId)) {
      showToast("Vị trí lưu kho thanh lý đích mới phải khác vị trí hiện tại của đàn.", true);
      return;
    }

    const assignedStaff = warehouseStaffList.find(
      (u) => String(u.userId || u.id) === String(selectedStaffId)
    );
    if (!assignedStaff) {
      showToast("Không tìm thấy nhân viên được chọn. Vui lòng chọn lại.", true);
      return;
    }

    const targetLoc = catalogs.locations.find(
      (l) => Number(l.locationId) === Number(selectedLiquidationLocationId)
    );
    if (!targetLoc || !isEmptyInstrumentLocation(targetLoc)) {
      showToast("Vị trí đích không tồn tại hoặc đã ngừng sử dụng. Vui lòng chọn lại.", true);
      return;
    }

    try {
      const prevStatus = item.raw?.status || item.status || "Out-for-repair";
      const prevCondition = item.raw?.condition || item.condition || "Unrepairable";

      // Assignment preserves the current location until staff confirmation.
      // The assignment API sets the pending status and preserves the location.

      // 2. Tạo nhiệm vụ điều chuyển và gửi thông báo
      await warehouseTransferService.createTask({
        instrumentId: item.instrumentId,
        inventoryNumber: item.id,
        serialNumber: item.serial,
        instrumentName: `${item.brand} ${item.model}`,
        brand: item.brand,
        model: item.model,
        fromLocationId: currentItemLocId,
        fromLocationLabel: formatItemLocationLabel(item),
        toLocationId: targetLoc ? targetLoc.locationId : Number(selectedLiquidationLocationId),
        toLocationLabel: targetLoc ? formatItemLocationLabel({ locationObj: targetLoc, locationId: targetLoc.locationId }) : "Khu vực Thanh Lý",
        toLocationCode: targetLoc?.locationCode || "TL-3",
        assignedStaffId: assignedStaff.userId || assignedStaff.id,
        assignedStaffName: assignedStaff.fullName || assignedStaff.username || "Nhân viên kho",
        assignedStaffUsername: assignedStaff.username || "",
        assignedBy: isOwner ? "Owner" : (user?.username || "Owner"),
        notes: liquidationNotes || "Điều chuyển đàn sang khu vực thanh lý",
        previousStatus: prevStatus,
        previousCondition: prevCondition,
      });

      setInventoryActionModal(null);
      showToast("Đã giao nhiệm vụ điều chuyển thanh lý thành công!");
      await loadData(page);
    } catch (err) {
      console.error("Lỗi khi giao nhiệm vụ điều chuyển:", err);
      showToast("Không thể giao nhiệm vụ: " + apiErrorMessage(err, "Lỗi hệ thống"), true);
    }
  };

  const handleCancelTransfer = (item) => {
    if (!item) return;
    setInventoryActionModal({ type: "cancel_transfer", item });
  };

  const handleConfirmCancelTransfer = async (item) => {
    if (!item) return;

    try {
      await warehouseTransferService.cancelTaskForInstrument(item.instrumentId);

      setInventoryActionModal(null);
      showToast("Đã hủy nhiệm vụ điều chuyển và khôi phục trạng thái đàn.");
      await loadData(page);
    } catch (err) {
      console.error("Lỗi khi hủy điều chuyển:", err);
      showToast("Không thể hủy điều chuyển: " + (err.message || "Lỗi hệ thống"), true);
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
    if (status === "CHỜ ĐIỀU CHUYỂN THANH LÝ" || status === "PendingDisposalTransfer" || status === "Chờ điều chuyển thanh lý") {
      return (
        <span className="im-status" style={{ background: "#fef3c7", color: "#b45309", border: "1px solid #fde68a", fontWeight: 600 }}>
          CHỜ ĐIỀU CHUYỂN THANH LÝ
        </span>
      );
    }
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

  const isReservedForOutbound = (item) => {
    const status = String(item?.raw?.status || item?.status || '').trim().toLowerCase();
    return status === 'reserved' || status === 'chờ xuất';
  };

  const canMoveToShowroom = (item) => {
    const condition = normalizeLocationText(item?.raw?.condition || item?.condition);
    const status = normalizeLocationText(item?.raw?.status || item?.status);
    return condition === "new"
      || condition.includes("dan moi")
      || condition === "repaired"
      || condition.includes("da sua chua")
      || status === "repaired"
      || status.includes("da sua chua");
  };

  const isItemInShowroom = (item) => {
    const locationId = item?.locationId || item?.raw?.locationId;
    const location = item?.locationObj
      || item?.raw?.location
      || catalogs.locations.find((candidate) => Number(candidate.locationId) === Number(locationId));
    return Boolean(location && isShowroomLocation(location));
  };

  const openShowroomModal = async (item) => {
    setInventoryActionModal({ type: "showroom", item });
  };

  const handleMoveToShowroom = async () => {
    const item = inventoryActionModal?.item;
    if (!item) return;
    setIsMovingToShowroom(true);
    try {
      await inventoryService.transferInstrument({
        instrumentId: item.instrumentId,
        toLocationId: 0,
        notes: "Chuyển đàn qua trưng bày Showroom",
      });
      setInventoryActionModal(null);
      showToast("Đã chuyển đàn qua trưng bày Showroom thành công.");
      await loadData(page);
    } catch (cause) {
      showToast(apiErrorMessage(cause, "Không thể chuyển đàn qua Showroom."), true);
    } finally {
      setIsMovingToShowroom(false);
    }
  };

  const groupedInstruments = useMemo(() => {
    const conditionOrder = ["NEW", "USED", "REPAIRED", "UNREPAIRABLE", "OTHER"];
    const groups = {};

    data.forEach((item) => {
      const condInfo = getConditionGroup(item);
      if (!groups[condInfo.key]) {
        groups[condInfo.key] = {
          ...condInfo,
          models: {},
        };
      }
      const brandName = item.brand || "Chưa rõ thương hiệu";
      const modelName = item.model || "Chưa rõ model";
      const modelKey = String(item.modelId || `${item.brandId || brandName}:${modelName}`);
      if (!groups[condInfo.key].models[modelKey]) {
        groups[condInfo.key].models[modelKey] = {
          modelKey,
          modelName,
          modelId: item.modelId,
          brandName,
          items: [],
        };
      }
      groups[condInfo.key].models[modelKey].items.push(item);
    });

    return Object.values(groups)
      .sort((a, b) => {
        const idxA = conditionOrder.indexOf(a.key);
        const idxB = conditionOrder.indexOf(b.key);
        return (idxA !== -1 ? idxA : 99) - (idxB !== -1 ? idxB : 99);
      })
      .map((condGroup) => ({
        ...condGroup,
        totalCount: Object.values(condGroup.models).reduce(
          (count, model) => count + model.items.length,
          0
        ),
        modelList: Object.values(condGroup.models).sort((a, b) =>
          a.modelName.localeCompare(b.modelName, "vi")
            || a.brandName.localeCompare(b.brandName, "vi")
        ),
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
  const getRepairCostForPriceColumn = (item) => {
    const purchasePrice = Number(item?.raw?.purchasePrice) || 0;
    const currentCostPrice = Number(item?.raw?.currentCostPrice) || 0;
    const condition = normalizeLocationText(item?.raw?.condition || item?.condition);
    const status = normalizeLocationText(item?.raw?.status || item?.status);
    const wasRepaired = condition.includes("repaired")
      || condition.includes("da sua chua")
      || status.includes("repaired")
      || status.includes("da sua chua");
    if (!wasRepaired || currentCostPrice <= purchasePrice) return 0;
    return currentCostPrice - purchasePrice;
  };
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
        {toastMessage && (
          <div
            style={{
              position: "fixed",
              top: "80px",
              right: "30px",
              zIndex: 9999,
              background: toastMessage.isError ? "#dc2626" : "#059669",
              color: "#ffffff",
              padding: "12px 20px",
              borderRadius: "8px",
              boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              fontWeight: 600,
              fontSize: "14px",
            }}
          >
            {toastMessage.isError ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            {toastMessage.text || toastMessage}
          </div>
        )}
          <div className="im-container">
            
            <div className="im-header">
              <h1 className="im-title">Quản lý Đàn</h1>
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
                  />
                </div>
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
                        setFilterModelId("");
                        loadData(1, search, { condition: val, modelId: "" });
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
                  <div className="im-filter-location-wrap" ref={filterLocationPickerRef}>
                    <button type="button" className="im-location-picker-trigger im-filter-location-trigger" onClick={() => {
                      if (isLocationPickerOpen && locationPickerPurpose === "filter") setIsLocationPickerOpen(false);
                      else openLocationPicker("filter");
                    }}>
                      <MapPin size={15} />
                      <span>
                        {selectedFilterLocation
                          ? `${getLocationZone(selectedFilterLocation)} › ${getLocationAisle(selectedFilterLocation)} › ${selectedFilterLocation.rack ? `Ô ${selectedFilterLocation.rack}` : (selectedFilterLocation.locationName || selectedFilterLocation.locationCode)}`
                          : filterLocationAisle
                          ? `${filterLocationZone} › ${filterLocationAisle} › Tất cả ô`
                          : filterLocationZone
                          ? `${filterLocationZone} › Tất cả dãy`
                          : "Tất cả vị trí"}
                      </span>
                      <ChevronDown size={14} className={isLocationPickerOpen && locationPickerPurpose === "filter" ? "is-open" : ""} />
                    </button>

                    {isLocationPickerOpen && locationPickerPurpose === "filter" && (
                      <div className="im-filter-location-popover">
                        <div className="im-filter-location-popover-header">
                          <div>
                            <strong>Lọc theo vị trí</strong>
                            <small>Kết quả cập nhật ngay theo lựa chọn</small>
                          </div>
                          <button type="button" onClick={() => setIsLocationPickerOpen(false)} aria-label="Đóng"><X size={16} /></button>
                        </div>
                        <div className="im-location-picker-breadcrumb">
                          <span className={selectedLocationZone ? "is-complete" : "is-current"}>Khu vực</span><ChevronDown size={13} />
                          <span className={selectedLocationAisle ? "is-complete" : selectedLocationZone ? "is-current" : ""}>Dãy</span><ChevronDown size={13} />
                          <span className={selectedLocationAisle ? "is-current" : ""}>Ô</span>
                        </div>
                        <p className="im-location-picker-label">{!selectedLocationZone ? "Chọn khu vực" : !selectedLocationAisle ? "Chọn dãy" : "Chọn ô hoặc giữ tất cả ô"}</p>
                        <div className="im-location-picker-options im-filter-location-options">
                          {!selectedLocationZone && locationZones.map((zone) => <button key={zone} type="button" onClick={() => {
                            setSelectedLocationZone(zone);
                            setSelectedLocationAisle("");
                            setFilterLocation("");
                            setFilterLocationZone(zone);
                            setFilterLocationAisle("");
                            loadData(1, search, { locationId: "", locationZone: zone, locationAisle: "" });
                          }}><Layers size={17} /><span>{zone}</span><ArrowRight size={15} /></button>)}
                          {selectedLocationZone && !selectedLocationAisle && locationAisles.map((aisle) => <button key={aisle} type="button" onClick={() => {
                            setSelectedLocationAisle(aisle);
                            setFilterLocation("");
                            setFilterLocationZone(selectedLocationZone);
                            setFilterLocationAisle(aisle);
                            loadData(1, search, { locationId: "", locationZone: selectedLocationZone, locationAisle: aisle });
                          }}><ArchiveX size={17} /><span>{aisle}</span><ArrowRight size={15} /></button>)}
                          {selectedLocationAisle && locationsInSelectedAisle.map((location) => <button key={location.locationId} type="button" className={Number(filterLocation) === Number(location.locationId) ? "is-selected" : ""} onClick={() => chooseLocation(location)}><MapPin size={17} /><span>{location.rack ? `Ô ${location.rack}` : (location.locationName || location.locationCode)}</span><small>{location.locationCode}</small></button>)}
                        </div>
                        <div className="im-location-picker-footer">
                          {(selectedLocationZone || selectedLocationAisle) && <button type="button" className="im-location-picker-back" onClick={() => {
                            if (selectedLocationAisle) {
                              setSelectedLocationAisle("");
                              setFilterLocation("");
                              setFilterLocationAisle("");
                              loadData(1, search, { locationId: "", locationZone: selectedLocationZone, locationAisle: "" });
                            } else {
                              setSelectedLocationZone("");
                              setFilterLocation("");
                              setFilterLocationZone("");
                              setFilterLocationAisle("");
                              loadData(1, search, { locationId: "", locationZone: "", locationAisle: "" });
                            }
                          }}><Undo2 size={14} /> Quay lại</button>}
                          {(filterLocation || filterLocationZone || filterLocationAisle) && <button type="button" className="im-location-filter-clear" onClick={() => {
                            setFilterLocation("");
                            setFilterLocationZone("");
                            setFilterLocationAisle("");
                            setSelectedLocationZone("");
                            setSelectedLocationAisle("");
                            loadData(1, search, { locationId: "", locationZone: "", locationAisle: "" });
                          }}><X size={14} /> Xóa lọc</button>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="im-catalog-tabs">
              <div className="im-condition-tabs" role="tablist" aria-label="Lọc đàn theo tình trạng">
                {CONDITION_TABS.map((tab) => {
                  const TabIcon = tab.icon;
                  const isActive = filterCondition === tab.value;
                  return (
                    <button
                      key={tab.value || "all"}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`im-condition-tab im-condition-tab-${tab.tone} ${isActive ? "active" : ""}`}
                      onClick={() => {
                        setFilterCondition(tab.value);
                        setFilterModelId("");
                        loadData(1, search, { condition: tab.value, modelId: "" });
                      }}
                    >
                      <span className="im-condition-tab-icon"><TabIcon size={18} /></span>
                      <span className="im-condition-tab-copy">
                        <strong>{tab.label}</strong>
                        <small>{tab.description}</small>
                      </span>
                    </button>
                  );
                })}
              </div>

              {["Used", "New"].includes(filterCondition) && (
                <div className="im-model-filter-row">
                  <div className="im-model-filter-label">
                    <Layers size={15} />
                    <span>Chọn theo Model</span>
                  </div>
                  <div className="im-model-tabs" role="tablist" aria-label="Lọc theo model">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={!filterModelId}
                      className={`im-model-tab ${!filterModelId ? "active" : ""}`}
                      onClick={() => {
                        setFilterModelId("");
                        loadData(1, search, { modelId: "" });
                      }}
                    >
                      Tất cả Model
                    </button>
                    {modelTabOptions.map((model) => (
                      <button
                        key={model.modelId}
                        type="button"
                        role="tab"
                        aria-selected={String(filterModelId) === String(model.modelId)}
                        className={`im-model-tab ${String(filterModelId) === String(model.modelId) ? "active" : ""}`}
                        onClick={() => {
                          setFilterModelId(String(model.modelId));
                          loadData(1, search, { modelId: model.modelId });
                        }}
                      >
                        <strong>{model.modelName}</strong>
                        {model.brandName && <small>{model.brandName}</small>}
                      </button>
                    ))}
                  </div>
                </div>
              )}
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
                        <div className="im-brand-models">
                          {condGroup.modelList.map((model) => (
                                <div key={model.modelKey} className="im-model-section">
                                  <div className="im-model-header">
                                    <span className="im-model-title">
                                      <Layers size={16} className="im-text-primary" />
                                      Model: <strong>{model.modelName}</strong>
                                      <span className="im-model-brand">{model.brandName}</span>
                                    </span>
                                    <span className="im-model-badge">
                                      {model.items.length} cây
                                    </span>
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
                                              <button
                                                type="button"
                                                className="im-location-badge im-location-btn"
                                                onClick={() => setLocationModalItem(item)}
                                                title="Nhấn để xem chi tiết vị trí lưu kho"
                                              >
                                                <MapPin size={12} />
                                                <span>{formatItemLocationLabel(item)}</span>
                                              </button>
                                            </td>
                                            <td className="text-center im-price-text">
                                              <span className="im-purchase-price-base">{formatCurrency(item.raw?.purchasePrice)}</span>
                                              {getRepairCostForPriceColumn(item) > 0 && (
                                                <span className="im-purchase-price-repair">
                                                  + {formatCurrency(getRepairCostForPriceColumn(item))} sửa chữa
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
                                                  disabled={isReservedForOutbound(item)}
                                                  title={isReservedForOutbound(item) ? 'Không thể chỉnh sửa đàn đang chờ xuất' : 'Chỉnh sửa'}
                                                >
                                                  <Pencil size={16} />
                                                </button>
                                                {canMoveToShowroom(item) && !isItemInShowroom(item) && (
                                                  <button
                                                    type="button"
                                                    onClick={() => openShowroomModal(item)}
                                                    className="im-icon-btn im-showroom-btn"
                                                    disabled={isReservedForOutbound(item)}
                                                    title={isReservedForOutbound(item) ? "Không thể chuyển đàn đang chờ xuất" : "Chuyển qua trưng bày Showroom"}
                                                  >
                                                    <Store size={16} />
                                                  </button>
                                                )}
                                                {item.status === "CHỜ ĐIỀU CHUYỂN THANH LÝ" ||
                                                item.raw?.status === "PendingDisposalTransfer" ||
                                                Boolean(warehouseTransferService.getPendingTaskForInstrument?.(item.instrumentId)) ? (
                                                  <button
                                                    type="button"
                                                    onClick={() => setInventoryActionModal({ type: "cancel_transfer", item })}
                                                    className="im-icon-btn im-cancel-transfer-btn"
                                                    title="Hủy điều chuyển thanh lý (trở lại như cũ)"
                                                  >
                                                    <Undo2 size={16} />
                                                  </button>
                                                ) : (
                                                  <button
                                                    onClick={() => {
                                                      const staff = warehouseStaffList[0];
                                                      setSelectedStaffId(String(staff?.userId || staff?.id || "2"));
                                                      setSelectedLiquidationLocationId("");
                                                      setLiquidationNotes("Điều chuyển đàn sang khu vực thanh lý, sắp xếp vào vị trí quy định.");
                                                      setInventoryActionModal({ type: "liquidation", item });
                                                    }}
                                                    className="im-icon-btn im-liquidation-btn"
                                                    disabled={isReservedForOutbound(item)}
                                                    title={isReservedForOutbound(item) ? 'Không thể chuyển thanh lý đàn đang chờ xuất' : 'Chuyển sang thanh lý'}
                                                  >
                                                    <ArchiveX size={16} />
                                                  </button>
                                                )}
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
                  <button className="im-page-btn" disabled={page * INSTRUMENT_PAGE_SIZE >= total} onClick={() => loadData(page + 1, search)}>›</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {inventoryActionModal?.type === "showroom" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isMovingToShowroom) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" style={{ maxWidth: "520px" }} role="dialog" aria-modal="true" aria-labelledby="showroom-modal-title">
            <div className="im-modal-header">
              <h3 id="showroom-modal-title" className="im-modal-title im-showroom-title">
                <Store size={20} /> Chuyển qua trưng bày Showroom
              </h3>
              <button type="button" className="im-close-btn" disabled={isMovingToShowroom} onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body">
              <div className="im-showroom-instrument">
                <strong>{inventoryActionModal.item.brand} {inventoryActionModal.item.model}</strong>
                <span>Serial: {inventoryActionModal.item.serial || "—"}</span>
                <span>Vị trí hiện tại: {formatItemLocationLabel(inventoryActionModal.item)}</span>
              </div>
              <p className="im-showroom-confirm-text">
                Xác nhận chuyển cây đàn này sang khu trưng bày Showroom?
              </p>
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-secondary" disabled={isMovingToShowroom} onClick={() => setInventoryActionModal(null)}>Hủy</button>
              <button type="button" className="im-btn im-btn-primary" disabled={isMovingToShowroom} onClick={handleMoveToShowroom}>
                {isMovingToShowroom ? "Đang chuyển..." : "Xác nhận chuyển"}
              </button>
            </div>
          </div>
        </div>
      )}

      {inventoryActionModal?.type === "liquidation" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" style={{ maxWidth: "560px" }} role="dialog" aria-modal="true" aria-labelledby="liquidation-modal-title">
            <div className="im-modal-header">
              <h3 id="liquidation-modal-title" className="im-modal-title im-liquidation-title">
                <ArchiveX size={20} /> Giao Nhiệm Vụ Điều Chuyển Sang Thanh Lý
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ background: "#f8fafc", padding: "12px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b", marginBottom: "4px" }}>
                  {inventoryActionModal.item.brand} {inventoryActionModal.item.model}
                </div>
                <div style={{ fontSize: "12px", color: "#64748b", display: "flex", gap: "12px" }}>
                  <span>Serial: <strong style={{ color: "#0f172a", fontFamily: "monospace" }}>{inventoryActionModal.item.serial || "—"}</strong></span>
                  <span>Vị trí hiện tại: <strong style={{ color: "#7c3aed" }}>{formatItemLocationLabel(inventoryActionModal.item)}</strong></span>
                </div>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                  Nhân viên kho nhận nhiệm vụ <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <select
                  className="im-select"
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                >
                  {warehouseStaffList.length === 0 ? (
                    <option value="" disabled>-- Không có nhân viên kho (Warehouse Staff) khả dụng --</option>
                  ) : (
                    warehouseStaffList.map((st) => (
                      <option key={st.userId || st.id} value={st.userId || st.id}>
                        {st.fullName || st.username} ({st.username}) - {st.roleName || "Warehouse Staff"}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                  Vị trí lưu kho thanh lý đích mới <span style={{ color: "#dc2626" }}>*</span>
                </label>
                <select
                  className="im-select"
                  value={selectedLiquidationLocationId}
                  style={{ display: "none" }}
                  onChange={(e) => setSelectedLiquidationLocationId(e.target.value)}
                >
                  <option value="">-- Chọn vị trí lưu kho thanh lý đích mới --</option>
                  {catalogs.locations
                    .filter((l) =>
                      String(l.zone || "").toLowerCase().includes("thanh lý") ||
                      String(l.locationCode || "").startsWith("TL") ||
                      String(l.description || "").toLowerCase().includes("thanh lý")
                    )
                    .map((loc) => {
                      const isCurrent = Number(loc.locationId) === Number(inventoryActionModal?.item?.locationId || inventoryActionModal?.item?.raw?.locationId);
                      return (
                        <option key={loc.locationId} value={loc.locationId}>
                          {loc.zone || "Khu vực Thanh Lý"} › {loc.aisle || "Dãy 3"} › {loc.locationName || loc.locationCode} ({loc.locationCode}) {isCurrent ? "(Vị trí hiện tại)" : ""}
                        </option>
                      );
                    })}
                  {/* Fallback all locations if no liquidation locations found */}
                  {catalogs.locations.length > 0 &&
                    !catalogs.locations.some((l) => String(l.zone || "").toLowerCase().includes("thanh lý") || String(l.locationCode || "").startsWith("TL")) &&
                    catalogs.locations.map((loc) => {
                      const isCurrent = Number(loc.locationId) === Number(inventoryActionModal?.item?.locationId || inventoryActionModal?.item?.raw?.locationId);
                      return (
                        <option key={loc.locationId} value={loc.locationId}>
                          {loc.zone} › {loc.aisle} › {loc.locationName || loc.locationCode} {isCurrent ? "(Vị trí hiện tại)" : ""}
                        </option>
                      );
                    })}
                </select>
                <div className="im-filter-location-wrap im-liquidation-location-wrap" ref={liquidationLocationPickerRef}>
                  <button type="button" className="im-location-picker-trigger" onClick={() => {
                    if (isLocationPickerOpen && locationPickerPurpose === "liquidation") setIsLocationPickerOpen(false);
                    else openLocationPicker("liquidation");
                  }}>
                    <MapPin size={17} />
                    <span>{(() => {
                      const location = catalogs.locations.find((item) => Number(item.locationId) === Number(selectedLiquidationLocationId));
                      if (!location) return "Chọn vị trí lưu kho thanh lý đích mới";
                      return `${getLocationZone(location)} › ${getLocationAisle(location)}`;
                    })()}</span>
                    <ChevronDown size={15} className={isLocationPickerOpen && locationPickerPurpose === "liquidation" ? "is-open" : ""} />
                  </button>

                  {isLocationPickerOpen && locationPickerPurpose === "liquidation" && (
                    <div className="im-filter-location-popover im-liquidation-location-popover">
                      <div className="im-filter-location-popover-header">
                        <div>
                          <strong>Chọn vị trí thanh lý</strong>
                          <small>Chọn lần lượt khu vực và dãy</small>
                        </div>
                        <button type="button" onClick={() => setIsLocationPickerOpen(false)} aria-label="Đóng"><X size={16} /></button>
                      </div>
                      <div className="im-location-picker-breadcrumb">
                        <span className={selectedLocationZone ? "is-complete" : "is-current"}>Khu vực</span>
                        <ChevronDown size={14} />
                        <span className={selectedLocationAisle ? "is-complete" : selectedLocationZone ? "is-current" : ""}>Dãy</span>
                      </div>
                      <p className="im-location-picker-label">
                        {!selectedLocationZone ? "Chọn khu vực thanh lý" : !selectedLocationAisle ? "Chọn dãy" : "Xác nhận vị trí"}
                      </p>
                      <div className="im-location-picker-options im-filter-location-options">
                        {!liquidationLocationZones.length && <p role="status">Khu thanh lý không còn ô trống.</p>}
                        {!selectedLocationZone && liquidationLocationZones.map((zone) => (
                          <button key={zone} type="button" onClick={() => {
                            setSelectedLocationZone(zone);
                            setSelectedLocationAisle("");
                          }}><Layers size={18} /><span>{zone}</span><ArrowRight size={16} /></button>
                        ))}
                        {selectedLocationZone && !selectedLocationAisle && locationAisles.map((aisle) => (
                          <button key={aisle} type="button" onClick={() => setSelectedLocationAisle(aisle)}>
                            <ArchiveX size={18} /><span>{aisle}</span><ArrowRight size={16} />
                          </button>
                        ))}
                        {selectedLocationAisle && locationsInSelectedAisle.map((location) => (
                          <button key={location.locationId} type="button" onClick={() => chooseLocation(location)}>
                            <CheckCircle2 size={18} /><span>{selectedLocationZone} › {selectedLocationAisle} · {location.locationCode}</span><ArrowRight size={16} />
                          </button>
                        ))}
                      </div>
                      {(selectedLocationZone || selectedLocationAisle) && (
                        <div className="im-location-picker-footer">
                          <button type="button" className="im-location-picker-back" onClick={() => {
                            if (selectedLocationAisle) setSelectedLocationAisle("");
                            else setSelectedLocationZone("");
                          }}><Undo2 size={15} /> Quay lại</button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                {inventoryActionModal?.item &&
                  selectedLiquidationLocationId &&
                  Number(selectedLiquidationLocationId) === Number(inventoryActionModal.item.locationId || inventoryActionModal.item.raw?.locationId) && (
                    <span style={{ fontSize: "12px", color: "#dc2626", marginTop: "2px" }}>
                      * Vị trí lưu kho thanh lý đích mới phải khác vị trí lưu kho hiện tại ({formatItemLocationLabel(inventoryActionModal.item)}).
                    </span>
                  )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ fontSize: "13px", fontWeight: 600, color: "#334155" }}>
                  Ghi chú yêu cầu điều chuyển
                </label>
                <textarea
                  className="im-input"
                  style={{ height: "65px", resize: "vertical", fontSize: "13px" }}
                  value={liquidationNotes}
                  onChange={(e) => setLiquidationNotes(e.target.value)}
                  placeholder="Nhập ghi chú yêu cầu cho nhân viên kho..."
                />
              </div>
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setInventoryActionModal(null)}>Hủy</button>
              {(() => {
                const currentItemLocId = inventoryActionModal?.item?.locationId || inventoryActionModal?.item?.raw?.locationId;
                const isCurrentLoc = Boolean(
                  currentItemLocId &&
                  selectedLiquidationLocationId &&
                  Number(selectedLiquidationLocationId) === Number(currentItemLocId)
                );
                const isLocationValid = Boolean(selectedLiquidationLocationId) && !isCurrentLoc;

                return (
                  <button
                    type="button"
                    className="im-btn im-liquidation-confirm-btn"
                    onClick={handleAssignLiquidationTask}
                    disabled={!isLocationValid}
                    title={
                      !selectedLiquidationLocationId
                        ? "Vui lòng chọn vị trí lưu kho thanh lý đích mới"
                        : isCurrentLoc
                        ? "Vị trí lưu kho thanh lý đích mới phải khác vị trí hiện tại của đàn"
                        : "Giao nhiệm vụ điều chuyển"
                    }
                  >
                    Giao nhiệm vụ điều chuyển
                  </button>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {inventoryActionModal?.type === "cancel_transfer" && (
        <div className="im-modal-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setInventoryActionModal(null);
        }}>
          <div className="im-modal im-action-modal" style={{ maxWidth: "520px" }} role="dialog" aria-modal="true" aria-labelledby="cancel-transfer-modal-title">
            <div className="im-modal-header">
              <h3 id="cancel-transfer-modal-title" className="im-modal-title" style={{ color: "#d97706", display: "flex", alignItems: "center", gap: "8px" }}>
                <Undo2 size={20} /> Xác Nhận Hủy Nhiệm Vụ Điều Chuyển
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setInventoryActionModal(null)}><X size={20} /></button>
            </div>
            <div className="im-action-modal-body" style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ background: "#fffbeb", padding: "14px 16px", borderRadius: "8px", border: "1px solid #fde68a" }}>
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#92400e", marginBottom: "6px" }}>
                  {inventoryActionModal.item.brand} {inventoryActionModal.item.model}
                </div>
                <div style={{ fontSize: "12px", color: "#78350f", display: "flex", flexDirection: "column", gap: "4px" }}>
                  <div>Số Serial: <strong style={{ fontFamily: "monospace", color: "#0f172a" }}>{inventoryActionModal.item.serial || "—"}</strong></div>
                  <div>Vị trí kho hiện tại: <strong>{formatItemLocationLabel(inventoryActionModal.item)}</strong></div>
                  <div>Trạng thái hiện tại: <span className="im-status-badge pending" style={{ background: "#fed7aa", color: "#c2410c", padding: "2px 8px", borderRadius: "4px", fontWeight: 600 }}>CHỜ ĐIỀU CHUYỂN THANH LÝ</span></div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: "13px", color: "#334155", lineHeight: "1.6" }}>
                Bạn có chắc chắn muốn <strong>hủy nhiệm vụ điều chuyển thanh lý</strong> cho cây đàn này?
              </p>
              <div style={{ fontSize: "12px", color: "#64748b", background: "#f8fafc", padding: "10px 12px", borderRadius: "6px", border: "1px solid #e2e8f0", lineHeight: "1.5" }}>
                • Trạng thái của đàn sẽ được hoàn tác về như cũ (cho phép quản lý hoặc sửa chữa tiếp).<br />
                • Nhiệm vụ của nhân viên kho sẽ được chuyển thành <strong>Đã hủy</strong>.<br />
                • Hệ thống sẽ gửi thông báo hủy nhiệm vụ đến nhân viên kho phụ trách.
              </div>
            </div>
            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setInventoryActionModal(null)}>
                Không hủy
              </button>
              <button
                type="button"
                className="im-btn"
                style={{ background: "#d97706", borderColor: "#d97706", color: "#ffffff", fontWeight: 600 }}
                onClick={() => handleConfirmCancelTransfer(inventoryActionModal.item)}
              >
                Xác nhận hủy điều chuyển
              </button>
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
                {!editingItem && (
                  <div className="im-form-group">
                    <label>Vị trí</label>
                    <button type="button" className="im-location-picker-trigger" onClick={() => openLocationPicker("form")}>
                      <MapPin size={17} />
                      <span>{selectedFormLocation ? `${getLocationZone(selectedFormLocation)} › ${getLocationAisle(selectedFormLocation)}${isLiquidationLocation(selectedFormLocation) ? "" : ` › ${selectedFormLocation.rack ? `Ô ${selectedFormLocation.rack}` : (selectedFormLocation.locationName || selectedFormLocation.locationCode)}`}` : "Chọn vị trí trong kho"}</span>
                      <ChevronDown size={15} />
                    </button>
                  </div>
                )}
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

      {isLocationPickerOpen && locationPickerPurpose === "form" && (
        <div className="im-modal-overlay im-location-picker-overlay" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setIsLocationPickerOpen(false);
        }}>
          <div className="im-modal im-location-picker-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title"><MapPin size={20} /> {
                locationPickerPurpose === "liquidation"
                  ? "Chọn vị trí lưu kho đích mới"
                  : locationPickerPurpose === "filter"
                  ? "Lọc theo vị trí trong kho"
                  : "Chọn vị trí trong kho"
              }</h3>
              <button type="button" onClick={() => setIsLocationPickerOpen(false)} className="im-close-btn"><X size={20} /></button>
            </div>
            <div className="im-modal-body">
              <div className="im-location-picker-breadcrumb">
                <span className={selectedLocationZone ? "is-complete" : "is-current"}>Khu vực</span><ChevronDown size={14} />
                <span className={selectedLocationAisle ? "is-complete" : selectedLocationZone ? "is-current" : ""}>Dãy</span>
                {(!selectedZoneIsLiquidation || locationPickerPurpose === "filter") && <><ChevronDown size={14} /><span className={selectedLocationAisle ? "is-current" : ""}>Ô</span></>}
              </div>
              <p className="im-location-picker-label">{!selectedLocationZone ? "Chọn khu vực" : !selectedLocationAisle ? "Chọn dãy" : selectedZoneIsLiquidation && locationPickerPurpose !== "filter" ? "Xác nhận dãy thanh lý" : "Chọn ô"}</p>
              <div className="im-location-picker-options">
                {!selectableLocations.length && <p role="status">Không còn ô trống để cất đàn.</p>}
                {!selectedLocationZone && locationZones.map((zone) => <button key={zone} type="button" onClick={() => {
                  setSelectedLocationZone(zone);
                  setSelectedLocationAisle("");
                  if (locationPickerPurpose === "filter") {
                    setFilterLocation("");
                    setFilterLocationZone(zone);
                    setFilterLocationAisle("");
                    loadData(1, search, { locationId: "", locationZone: zone, locationAisle: "" });
                  }
                }}><Layers size={18} /><span>{zone}</span><ArrowRight size={16} /></button>)}
                {selectedLocationZone && !selectedLocationAisle && locationAisles.map((aisle) => <button key={aisle} type="button" onClick={() => {
                  setSelectedLocationAisle(aisle);
                  if (locationPickerPurpose === "filter") {
                    setFilterLocation("");
                    setFilterLocationZone(selectedLocationZone);
                    setFilterLocationAisle(aisle);
                    loadData(1, search, { locationId: "", locationZone: selectedLocationZone, locationAisle: aisle });
                  }
                }}><ArchiveX size={18} /><span>{aisle}</span><ArrowRight size={16} /></button>)}
                {selectedLocationAisle && selectedZoneIsLiquidation && locationPickerPurpose !== "filter" && locationsInSelectedAisle.map((location) => <button key={location.locationId} type="button" onClick={() => chooseLocation(location)}><CheckCircle2 size={18} /><span>{selectedLocationZone} › {selectedLocationAisle} · {location.locationCode}</span><ArrowRight size={16} /></button>)}
                {selectedLocationAisle && (!selectedZoneIsLiquidation || locationPickerPurpose === "filter") && locationsInSelectedAisle.map((location) => <button key={location.locationId} type="button" onClick={() => chooseLocation(location)}><MapPin size={18} /><span>{location.rack ? `Ô ${location.rack}` : (location.locationName || location.locationCode)}</span><small>{location.locationCode}</small></button>)}
              </div>
              <div className="im-location-picker-footer">
                {(selectedLocationZone || selectedLocationAisle) && <button type="button" className="im-location-picker-back" onClick={() => { if (selectedLocationAisle) setSelectedLocationAisle(""); else setSelectedLocationZone(""); }}><Undo2 size={15} /> Quay lại</button>}
                {locationPickerPurpose === "filter" && (filterLocation || filterLocationZone || filterLocationAisle) && (
                  <button type="button" className="im-location-filter-clear" onClick={() => {
                    setFilterLocation("");
                    setFilterLocationZone("");
                    setFilterLocationAisle("");
                    setIsLocationPickerOpen(false);
                    loadData(1, search, { locationId: "", locationZone: "", locationAisle: "" });
                  }}><X size={15} /> Xóa lọc vị trí</button>
                )}
              </div>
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
                <span>Số HĐ nhập đàn</span>
                <strong style={{ fontFamily: "monospace", color: "#166534" }}>{getInstrumentContractNo(viewingItem)}</strong>
              </div>
              <div className="im-detail-row">
                <span>Trạng thái</span>
                {renderStatus(viewingItem.status)}
              </div>
              <div className="im-detail-row">
                <span>Vị trí lưu kho</span>
                <button
                  type="button"
                  className="im-detail-location-btn"
                  onClick={() => setLocationModalItem(viewingItem)}
                  title="Nhấn để xem chi tiết vị trí lưu kho"
                >
                  <MapPin size={14} />
                  <strong>{formatItemLocationLabel(viewingItem)}</strong>
                  <span className="im-detail-location-action">Xem chi tiết &rsaquo;</span>
                </button>
              </div>
              <div className="im-detail-row border-top">
                <span>Giá nhập</span>
                <strong className="im-price-value">{formatCurrency(viewingPurchasePrice)}</strong>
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

      {locationModalItem && (
        <div
          className="im-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLocationModalItem(null);
          }}
        >
          <div className="im-modal im-location-detail-modal" role="dialog" aria-modal="true" aria-labelledby="location-modal-title">
            <div className="im-modal-header">
              <h3 id="location-modal-title" className="im-modal-title">
                <MapPin size={20} className="im-text-primary" />
                Chi Tiết Vị Trí Lưu Kho
              </h3>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setLocationModalItem(null)}
                aria-label="Đóng"
              >
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Card thông tin đàn */}
              <div className="im-loc-instrument-card">
                <div className="im-loc-instrument-icon">
                  <Music size={22} />
                </div>
                <div className="im-loc-instrument-info">
                  <h4 className="im-loc-instrument-name">
                    {locationModalItem.brand} {locationModalItem.model}
                  </h4>
                  <div className="im-loc-instrument-tags">
                    <span className="im-loc-tag im-loc-tag-serial">
                      Serial: <strong>{locationModalItem.serial || "—"}</strong>
                    </span>
                    <span className="im-loc-tag im-loc-tag-contract">
                      Số HĐ nhập: <strong>{getInstrumentContractNo(locationModalItem)}</strong>
                    </span>
                    <span className="im-loc-status">
                      {renderStatus(locationModalItem.status)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Thông tin vị trí lưu kho */}
              {(() => {
                const locId = locationModalItem.locationId || locationModalItem.raw?.locationId;
                const loc = locationModalItem.locationObj || catalogs.locations.find((l) => Number(l.locationId) === Number(locId));

                if (!loc) {
                  return (
                    <div className="im-loc-empty-state">
                      <div className="im-loc-empty-icon">
                        <AlertTriangle size={36} color="#f59e0b" />
                      </div>
                      <h4>Chưa Xếp Vị Trí Lưu Kho</h4>
                      <p>
                        Cây đàn này hiện đang ở trạng thái chưa được xếp vào bất kỳ ô vị trí nào trong kho.
                      </p>
                      <button
                        type="button"
                        className="im-btn im-btn-primary"
                        style={{ marginTop: "12px" }}
                        onClick={() => {
                          const itemToEdit = locationModalItem;
                          setLocationModalItem(null);
                          handleEditClick(itemToEdit);
                        }}
                      >
                        <Pencil size={15} style={{ marginRight: "6px" }} />
                        Xếp vị trí ngay
                      </button>
                    </div>
                  );
                }

                const zoneLabel = loc.zone || (loc.description?.includes("Đàn Cũ") ? "Khu vực Đàn Cũ" : (loc.description?.includes("Đàn Mới") ? "Khu vực Đàn Mới" : (loc.locationType === "INSTRUMENT" ? "Khu vực Đàn" : "Khu vực Kho")));
                const aisleLabel = loc.aisle || "Dãy chung";
                const rackLabel = loc.rack ? (String(loc.rack).startsWith("Ô") ? loc.rack : ('Ô ' + loc.rack)) : (loc.locationName || loc.locationCode || "—");

                return (
                  <div className="im-loc-detail-content">
                    {/* Breadcrumb banner */}
                    <div className="im-loc-breadcrumb-card">
                      <span className="im-loc-breadcrumb-label">Lộ trình vị trí lưu kho:</span>
                      <div className="im-loc-breadcrumb-path">
                        <span className="im-loc-step im-loc-step-zone">
                          <strong>{zoneLabel}</strong>
                        </span>
                        <span className="im-loc-separator">&rsaquo;</span>
                        <span className="im-loc-step im-loc-step-aisle">
                          <strong>{aisleLabel}</strong>
                        </span>
                        <span className="im-loc-separator">&rsaquo;</span>
                        <span className="im-loc-step im-loc-step-rack">
                          <strong>{rackLabel}</strong>
                        </span>
                      </div>
                    </div>

                    {/* Bảng thông số chi tiết */}
                    <div className="im-loc-grid">
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Khu vực (Zone)</span>
                        <span className="im-loc-grid-val">
                          <span className="im-zone-pill">{zoneLabel}</span>
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Dãy / Hàng (Aisle)</span>
                        <span className="im-loc-grid-val">
                          <strong>{aisleLabel}</strong>
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Số Ô / Kệ (Rack)</span>
                        <span className="im-loc-grid-val im-highlight-rack">
                          <strong>{rackLabel}</strong>
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Tên vị trí hiển thị</span>
                        <span className="im-loc-grid-val">{loc.locationName || (rackLabel + ' - ' + aisleLabel)}</span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Mã vị trí hệ thống</span>
                        <span className="im-loc-grid-val">
                          <code className="im-code-badge">{loc.locationCode || ('#' + loc.locationId)}</code>
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Loại vị trí</span>
                        <span className="im-loc-grid-val">
                          {loc.locationType === "INSTRUMENT" ? "Đàn Piano (Nhạc cụ)" : (loc.locationType || "INSTRUMENT")}
                        </span>
                      </div>
                      <div className="im-loc-grid-item full-width">
                        <span className="im-loc-grid-label">Trạng thái ô lưu kho</span>
                        <span className="im-loc-grid-val">
                          <span className="sbm-badge" style={{ background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "4px" }}>
                            <CheckCircle2 size={13} />
                            Đang lưu trữ đàn này ({locationModalItem.serial || locationModalItem.id})
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="im-modal-footer">
              {(() => {
                const locId = locationModalItem.locationId || locationModalItem.raw?.locationId;
                const loc = locationModalItem.locationObj || catalogs.locations.find((l) => Number(l.locationId) === Number(locId));

                return (
                  <>
                    <button
                      type="button"
                      className="im-btn im-btn-primary"
                      onClick={() => handleOpenLocationHistory(locationModalItem)}
                      title="Xem lịch sử vị trí lưu kho của cây đàn này"
                    >
                      <History size={15} style={{ marginRight: "6px" }} />
                      Lịch sử vị trí lưu kho
                    </button>
                    <button
                      type="button"
                      className="im-btn im-btn-outline"
                      onClick={() => setLocationModalItem(null)}
                    >
                      Đóng
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {locationHistoryModalItem && (
        <div
          className="im-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setLocationHistoryModalItem(null);
          }}
        >
          <div className="im-modal im-location-history-modal" role="dialog" aria-modal="true" aria-labelledby="loc-history-modal-title">
            <div className="im-modal-header">
              <h3 id="loc-history-modal-title" className="im-modal-title">
                <History size={20} className="im-text-primary" />
                Lịch Sử Vị Trí Lưu Kho
              </h3>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setLocationHistoryModalItem(null)}
                aria-label="Đóng"
              >
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Card tóm tắt đàn */}
              <div className="im-loc-instrument-card">
                <div className="im-loc-instrument-icon">
                  <Music size={22} />
                </div>
                <div className="im-loc-instrument-info">
                  <h4 className="im-loc-instrument-name">
                    {locationHistoryModalItem.brand} {locationHistoryModalItem.model}
                  </h4>
                  <div className="im-loc-instrument-tags">
                    <span className="im-loc-tag im-loc-tag-serial">
                      Serial: <strong>{locationHistoryModalItem.serial || "—"}</strong>
                    </span>
                    <span className="im-loc-tag im-loc-tag-contract">
                      Số HĐ nhập: <strong>{getInstrumentContractNo(locationHistoryModalItem)}</strong>
                    </span>
                    <span className="im-loc-status">
                      {renderStatus(locationHistoryModalItem.status)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Timeline lịch sử vị trí */}
              <div className="im-loc-history-timeline-wrap">
                <div className="im-loc-history-header-bar">
                  <span className="im-loc-history-title">
                    <Clock size={16} /> Dòng thời gian thay đổi vị trí ({buildLocationHistoryTimeline(locationHistoryModalItem, locationHistoryList, catalogs).length} mốc ghi nhận)
                  </span>
                </div>

                <div className="im-loc-history-timeline">
                  {buildLocationHistoryTimeline(locationHistoryModalItem, locationHistoryList, catalogs).map((event, idx, arr) => (
                    <div key={event.id || idx} className={'im-loc-history-node' + (event.isCurrent ? ' current' : '')}>
                      <div className="im-loc-history-marker">
                        {event.isCurrent ? (
                          <span className="im-marker-dot active" title="Vị trí hiện tại">
                            <MapPin size={14} />
                          </span>
                        ) : event.type === "RECEIVING" ? (
                          <span className="im-marker-dot receiving" title="Nhập kho ban đầu">
                            <CheckCircle2 size={13} />
                          </span>
                        ) : (
                          <span className="im-marker-dot transfer" title="Điều chuyển">
                            <History size={13} />
                          </span>
                        )}
                        {idx < arr.length - 1 && (
                          <div className="im-marker-line" />
                        )}
                      </div>

                      <div className="im-loc-history-card">
                        <div className="im-loc-history-card-header">
                          <span className={'im-loc-history-type-badge ' + (event.isCurrent ? 'badge-current' : (event.type === 'RECEIVING' ? 'badge-receiving' : 'badge-transfer'))}>
                            {event.typeLabel || (event.isCurrent ? "Vị trí hiện tại" : "Điều chuyển")}
                          </span>
                          <span className="im-loc-history-time">
                            <Clock size={12} /> {event.date.toLocaleDateString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                          </span>
                        </div>

                        <div className="im-loc-history-route">
                          <div className="im-route-box from">
                            <span className="im-route-label">Từ vị trí:</span>
                            <strong className="im-route-text">{event.from}</strong>
                          </div>
                          <div className="im-route-arrow">
                            <ArrowRight size={16} />
                          </div>
                          <div className={'im-route-box to' + (event.isCurrent ? ' active-destination' : '')}>
                            <span className="im-route-label">
                              {event.type === "PickingCompleted" ? "Trạng thái:" : (event.isCurrent ? "Đang lưu kho tại:" : "Đến vị trí:")}
                            </span>
                            <strong className="im-route-text">{event.to}</strong>
                          </div>
                        </div>

                        <div className="im-loc-history-meta">
                          <span className="im-meta-actor">
                            Người thực hiện: <strong>{event.performedBy}</strong>
                          </span>
                          {event.notes && (
                            <span className="im-meta-notes">
                              Ghi chú: <em>{event.notes}</em>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="im-modal-footer">
              <button
                type="button"
                className="im-btn im-btn-primary"
                onClick={() => {
                  const itemToEdit = locationHistoryModalItem;
                  setLocationHistoryModalItem(null);
                  setLocationModalItem(null);
                  handleEditClick(itemToEdit);
                }}
                title="Chỉnh sửa vị trí lưu kho mới"
              >
                <Pencil size={14} style={{ marginRight: "6px" }} />
                Chuyển vị trí mới
              </button>
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={() => setLocationHistoryModalItem(null)}
              >
                Đóng
              </button>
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
