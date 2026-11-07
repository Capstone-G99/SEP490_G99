import { useState, useEffect, useMemo, useRef, useCallback, Fragment } from "react";
import { createPortal } from "react-dom";
import { useNavigate, useLocation } from "react-router-dom";
import Sidebar from "../../components/sidebar/Sidebar";
import { supplierService, batchService, receivingService, discrepancyService } from "../../api/supplyService";
import purchaseProposalService from "../../api/purchaseProposalService";
import userService from "../../api/userService";
import instrumentService from "../../api/instrumentService";
import sparePartService from "../../api/sparePartService";
import accessoryService from "../../api/accessoryService";
import { isEmptyInstrumentLocation } from "../../utils/storageLocations";
import { apiErrorMessage } from "../../api/apiError";
import modal from "../../services/modalService";
import { getCurrentUser } from "../../api/authService";
import { brandService, instrumentTypeService, instrumentModelService, warehouseService, warehouseLocationService } from "../../api/masterDataService";
import { Header } from "../../components/header/Header";
import SalesContractManagement from "../../components/admin/SalesContractManagement";
import { salesContractService } from "../../services/salesContractService";
import InvoiceManagement from "../../components/admin/InvoiceManagement";
import SparePartPurchaseReceiving from "../../components/admin/SparePartPurchaseReceiving";
import sparePartPurchaseService from "../../api/sparePartPurchaseService";
import { sparePartReceiptToReceivingRecord } from "../../services/sparePartReceiptAdapter";
import { groupSpareParts } from "../../services/sparePartGrouping";
import { invoiceService, isBenchItem } from "../../services/invoiceService";
import { resolveReceivingMasterData } from "../../services/receivingMasterData";
import { formatDateTime } from "../../utils/dateUtils";
import { getReceivingCondition, getReceivingLocation, formatReceivingLocation, snapshotReceivingLocation } from "../../services/receivingSnapshot";
import PlacementTaskManagement from "../../components/admin/PlacementTaskManagement";
import PlacementTaskRequestPanel from "../../components/admin/PlacementTaskRequestPanel";
import PlacementRequestButton from "../../components/admin/PlacementRequestButton";
import "./PersonnelManagement.css";
import "./SupplierBatchManagement.css";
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
  FileText,
  AlertTriangle,
  AlertCircle,
  Receipt,
  MinusCircle,
  RefreshCw,
  Loader2,
  Plus,
  Boxes,
  Wrench,
  ExternalLink,
  Send,
  MapPin,
} from "lucide-react";
const normalize = (value) => String(value || "").trim().toLocaleLowerCase("vi");

export const DEFAULT_WAREHOUSE_LOCATIONS = [
  { locationId: 1, locationCode: "INS-ZA-01", locationName: "Vị trí Grand 01", zone: "Khu Vực Grand Piano", locationType: "INSTRUMENT" },
  { locationId: 2, locationCode: "INS-ZA-02", locationName: "Vị trí Grand 02", zone: "Khu Vực Grand Piano", locationType: "INSTRUMENT" },
  { locationId: 3, locationCode: "INS-ZA-03", locationName: "Vị trí Grand 03", zone: "Khu Vực Grand Piano", locationType: "INSTRUMENT" },
  { locationId: 4, locationCode: "INS-ZB-01", locationName: "Vị trí Upright 01", zone: "Khu Vực Upright Piano", locationType: "INSTRUMENT" },
  { locationId: 5, locationCode: "INS-ZB-02", locationName: "Vị trí Upright 02", zone: "Khu Vực Upright Piano", locationType: "INSTRUMENT" },
  { locationId: 6, locationCode: "INS-ZB-03", locationName: "Vị trí Upright 03", zone: "Khu Vực Upright Piano", locationType: "INSTRUMENT" },
  { locationId: 7, locationCode: "LK-ZA-A1-R1", locationName: "Kệ R1 - Dãy 01", zone: "Khu Vực Linh Kiện A", locationType: "SPARE_PART" },
  { locationId: 8, locationCode: "LK-ZA-A1-R2", locationName: "Kệ R2 - Dãy 01", zone: "Khu Vực Linh Kiện A", locationType: "SPARE_PART" },
  { locationId: 9, locationCode: "LK-ZB-A2-R1", locationName: "Kệ R1 - Dãy 02", zone: "Khu Vực Linh Kiện B", locationType: "SPARE_PART" },
  { locationId: 10, locationCode: "PK-ZA-01", locationName: "Kệ Phụ Kiện 01 (Ghế đàn)", zone: "Khu Vực Phụ Kiện", locationType: "ACCESSORY" },
  { locationId: 11, locationCode: "PK-ZA-02", locationName: "Kệ Phụ Kiện 02 (Phụ kiện khác)", zone: "Khu Vực Phụ Kiện", locationType: "ACCESSORY" },
];

export const detectItemCategory = (item) => {
  if (!item) return "PIANO";
  const explicitCategory = String(item.category || item.itemCategory || '').trim().toUpperCase();
  if (item.isSparePart === true || item.sparePartId != null || explicitCategory === 'SPARE_PART') return "SPARE_PART";
  if (item.isAccessory === true || item.accessoryId != null || explicitCategory === 'ACCESSORY') return "ACCESSORY";
  if (explicitCategory === 'PIANO' || explicitCategory === 'INSTRUMENT') return "PIANO";

  const name = [item.usedInstrument, item.name, item.itemDescription, item.partName, item.partCategory, item.category]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();
  const maker = String(item.maker || item.brand || "").trim();
  const model = String(item.modelNo || item.model || "").trim();
  const serial = String(item.serialNo || item.serial || "").trim();
  const qty = Number(item.quantity || item.qty || 1);

  const isAccessoryKeyword =
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|METRONOME|MÁY ĐẬP NHỊP|CASTER|CHÉN KÊ|PEDAL|PHỤ KIỆN|ACCESSORY|STOOL|CHAIR|STAND|HEADPHONE|ADAPTER/i.test(name) ||
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|PHỤ KIỆN/i.test(model) ||
    /BENCH|GHẾ/i.test(maker);

  const isSparePartKeyword =
    /HAMMER|BÚA|STRING|DÂY ĐÀN|ACTION|TUNING PIN|CHỐT PIN|TRỤC PIN|DAMPER|FELT|NỈ|KEYTOP|PHÍM ĐÀN|FLANGE|SPRING|LÒ XO|LINH KIỆN|SPARE PART|PHỤ TÙNG/i.test(name) ||
    /HAMMER|STRING|ACTION|TUNING PIN|DAMPER|FELT|LINH KIỆN|PHỤ TÙNG/i.test(model);

  const hasNoMaker = !maker || maker === "—" || maker === "-" || maker.toUpperCase() === "UNKNOWN";
  const hasNoModel = !model || model === "—" || model === "-" || model.toUpperCase() === "STANDARD";
  const hasNoSerial = !serial || serial === "—" || serial === "-";
  const isGenericBulk = hasNoMaker && hasNoModel && hasNoSerial && qty > 1;

  if (isSparePartKeyword) return "SPARE_PART";
  if (isAccessoryKeyword || isGenericBulk) return "ACCESSORY";
  return "PIANO";
};

const formatWarehouseLocationOption = (loc) => {
  const position = [loc.aisle ? `Hàng ${loc.aisle}` : '', loc.rack ? `Ô ${loc.rack}` : '']
    .filter(Boolean)
    .join(' - ');
  const name = loc.locationName || position || 'Vị trí lưu kho';
  return `${name} (${loc.locationCode})`;
};

export const getLocationZoneInfo = (loc) => {
  const z = String(loc?.zone || "").toLowerCase();
  const d = String(loc?.description || "").toLowerCase();
  const c = String(loc?.locationCode || "").toUpperCase();
  const t = String(loc?.locationType || "").toUpperCase();

  if (z.includes("phụ kiện") || z.includes("accessory") || d.includes("phụ kiện") || c.startsWith("PK") || t === "ACCESSORY") {
    return { key: "ACCESSORY", label: "Khu vực Phụ Kiện", group: "ACCESSORY" };
  }
  if (z.includes("linh kiện") || z.includes("spare") || d.includes("linh kiện") || c.startsWith("LK") || t === "SPARE_PART") {
    return { key: "SPARE_PART", label: "Khu vực Linh Kiện", group: "SPARE_PART" };
  }
  if (z.includes("mới") || z.includes("new") || d.includes("đàn mới")) {
    return { key: "PIANO_NEW", label: "Khu vực Đàn Mới", group: "PIANO" };
  }
  if (z.includes("cũ") || z.includes("used") || d.includes("đàn cũ")) {
    return { key: "PIANO_USED", label: "Khu vực Đàn Cũ", group: "PIANO" };
  }
  if (z.includes("thanh lý") || z.includes("liquidation")) {
    return { key: "PIANO_LIQUIDATION", label: "Khu vực Đàn Thanh Lý", group: "PIANO" };
  }
  return { key: "PIANO_USED", label: loc?.zone || "Khu vực Đàn Cũ", group: "PIANO" };
};

export const deduplicateReceivingRecords = (records) => {
  if (!Array.isArray(records)) return [];
  const map = new Map();

  records.forEach((rec) => {
    if (!rec) return;
    const key = String(
      rec.receivingCode
        || (rec.invoiceNo ? `REC-${rec.invoiceNo}` : "")
        || (rec.sourceInvoiceId ? `REC-${rec.sourceInvoiceId}` : "")
        || rec.receivingRecordId
        || ""
    ).trim();

    if (!key) return;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, rec);
      return;
    }

    const existingIsCompleted = existing.status === "Completed" || existing.status === "PartiallyReceived";
    const recIsCompleted = rec.status === "Completed" || rec.status === "PartiallyReceived";

    if (recIsCompleted && !existingIsCompleted) {
      map.set(key, rec);
    } else if (!recIsCompleted && existingIsCompleted) {
      // Keep existing Completed
    } else {
      const recItems = Array.isArray(rec.items) ? rec.items.length : (Number(rec.totalUnits) || 0);
      const existingItems = Array.isArray(existing.items) ? existing.items.length : (Number(existing.totalUnits) || 0);
      if (recItems > existingItems) {
        map.set(key, rec);
      } else if (recItems < existingItems) {
        // Keep existing
      } else {
        const recTime = new Date(rec.updatedAt || rec.createdAt || 0).getTime() || Number(rec.receivingRecordId) || 0;
        const existingTime = new Date(existing.updatedAt || existing.createdAt || 0).getTime() || Number(existing.receivingRecordId) || 0;
        if (recTime >= existingTime) {
          map.set(key, rec);
        }
      }
    }
  });

  return Array.from(map.values());
};

export const formatReceivingQuantity = (record) => {
  if (!record) return "0";
  if (record.receivedQuantityLabel) return record.receivedQuantityLabel;

  let pianoCount = 0;
  let accessoryCount = 0;
  let sparePartCount = 0;

  if (Array.isArray(record.items) && record.items.length > 0) {
    record.items.forEach((it) => {
      const cat = it.category || detectItemCategory(it);
      const qty = Math.max(1, Number(it.quantity || 1));
      if (cat === "PIANO") {
        pianoCount += qty;
      } else if (cat === "ACCESSORY") {
        accessoryCount += qty;
      } else if (cat === "SPARE_PART") {
        const boxes = Array.isArray(it.boxes) && it.boxes.length > 0 ? it.boxes.length : Number(it.boxCount || 1);
        sparePartCount += boxes;
      }
    });
  } else {
    pianoCount = Number(record.pianoCount || 0);
    accessoryCount = Number(record.accessoryCount || 0);
    sparePartCount = Number(record.sparePartCount || 0);

    if (pianoCount === 0 && accessoryCount === 0 && sparePartCount === 0) {
      const total = Number(record.totalUnits || 0);
      return `${total} cây`;
    }
  }

  const parts = [];
  if (pianoCount > 0) {
    parts.push(`${pianoCount} đàn`);
  }
  if (accessoryCount > 0) {
    parts.push(`${accessoryCount} phụ kiện`);
  }
  if (sparePartCount > 0) {
    parts.push(`${sparePartCount} thùng linh kiện`);
  }

  if (parts.length === 0) {
    return `${record.totalUnits || 0} cây`;
  }

  return parts.join(" và ");
};

export const HierarchicalLocationPicker = ({
  value,
  onChange,
  itemCategory = "PIANO",
  itemCondition = "Used",
  availableLocations = [],
  disabledLocationIds = new Set(),
  disabled = false,
  isCompact = false,
}) => {
  const cat = String(itemCategory || "PIANO").toUpperCase();
  const isAccessory = cat === "ACCESSORY";

  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 340 });

  const candidateLocations = useMemo(() => {
    if (!Array.isArray(availableLocations)) return [];
    return availableLocations.filter((l) => {
      if (!isAccessory && (!isEmptyInstrumentLocation(l) || disabledLocationIds.has(Number(l.locationId)))) return false;
      const info = getLocationZoneInfo(l);
      if (isAccessory) {
        return info.key === "ACCESSORY";
      }
      return info.key === "PIANO_NEW" || info.key === "PIANO_USED";
    });
  }, [availableLocations, isAccessory, disabledLocationIds]);

  const zoneOptions = useMemo(() => {
    if (isAccessory) {
      return [{ id: "ACCESSORY", label: "Khu vực Phụ Kiện" }];
    }
    // Keep both zones selectable, including an empty default zone. Switching
    // between new and used piano storage must always be an explicit choice.
    return [
      { id: "PIANO_NEW", label: "Khu vực Đàn Mới" },
      { id: "PIANO_USED", label: "Khu vực Đàn Cũ" },
    ];
  }, [isAccessory]);

  const currentLocation = useMemo(() => {
    if (!value) return null;
    return availableLocations.find((l) => Number(l.locationId) === Number(value)) || null;
  }, [availableLocations, value]);

  const defaultZoneKey = useMemo(() => {
    if (isAccessory) return "ACCESSORY";
    const cond = String(itemCondition || "").toLowerCase();
    if (cond.includes("new") || cond.includes("mới")) {
      return "PIANO_NEW";
    }
    return "PIANO_USED";
  }, [isAccessory, itemCondition]);

  const [userZoneKey, setUserZoneKey] = useState("");
  const [userAisle, setUserAisle] = useState("");

  const activeZoneKey = useMemo(() => {
    if (userZoneKey && zoneOptions.some((z) => z.id === userZoneKey)) {
      return userZoneKey;
    }
    if (currentLocation) {
      return getLocationZoneInfo(currentLocation).key;
    }
    return defaultZoneKey;
  }, [userZoneKey, currentLocation, zoneOptions, defaultZoneKey]);

  const locationsInActiveZone = useMemo(() => {
    return candidateLocations.filter((l) => getLocationZoneInfo(l).key === activeZoneKey);
  }, [candidateLocations, activeZoneKey]);

  const aisleOptions = useMemo(() => {
    const aisles = [...new Set(locationsInActiveZone.map((l) => l.aisle || "Dãy chung"))];
    return aisles.sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
  }, [locationsInActiveZone]);

  const getAisleSlotStats = useCallback(
    (aisleName, locsList = locationsInActiveZone) => {
      const cells = locsList.filter((l) => (l.aisle || "Dãy chung") === aisleName);
      const total = cells.length;
      if (isAccessory) {
        return { total, available: total, isFull: false };
      }
      const available = cells.filter((loc) => {
        const isCurrent = Number(value) === Number(loc.locationId);
        const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
        const isOccupiedInSession = disabledLocationIds.has(Number(loc.locationId));
        return isCurrent || (!isOccupiedInDb && !isOccupiedInSession);
      }).length;
      return { total, available, isFull: total > 0 && available === 0 };
    },
    [locationsInActiveZone, isAccessory, value, disabledLocationIds]
  );

  const findFirstAisleWithAvailableSlots = useCallback(
    (aisleList, locsList = locationsInActiveZone) => {
      if (!aisleList || aisleList.length === 0) return "";
      for (const a of aisleList) {
        const stats = getAisleSlotStats(a, locsList);
        if (!stats.isFull) {
          return a;
        }
      }
      return aisleList[0] || "";
    },
    [getAisleSlotStats, locationsInActiveZone]
  );

  const activeAisle = useMemo(() => {
    if (userAisle && aisleOptions.includes(userAisle)) {
      return userAisle;
    }
    if (currentLocation && (currentLocation.aisle || "Dãy chung")) {
      const a = currentLocation.aisle || "Dãy chung";
      if (aisleOptions.includes(a)) return a;
    }
    return findFirstAisleWithAvailableSlots(aisleOptions, locationsInActiveZone);
  }, [userAisle, currentLocation, aisleOptions, locationsInActiveZone, findFirstAisleWithAvailableSlots]);

  const currentAisleStats = getAisleSlotStats(activeAisle);
  const nextAvailableAisle = useMemo(() => {
    if (!currentAisleStats.isFull) return null;
    return aisleOptions.find((a) => a !== activeAisle && !getAisleSlotStats(a).isFull) || null;
  }, [currentAisleStats, aisleOptions, activeAisle, getAisleSlotStats]);

  const cellLocations = useMemo(() => {
    if (!activeAisle) return [];
    return locationsInActiveZone.filter((l) => (l.aisle || "Dãy chung") === activeAisle);
  }, [locationsInActiveZone, activeAisle]);

  const updateCoords = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popoverWidth = 340;
    const popoverHeight = 360;
    const spaceBelow = window.innerHeight - rect.bottom;

    let top = rect.bottom + 6;
    if (spaceBelow < popoverHeight && rect.top > popoverHeight) {
      top = rect.top - popoverHeight - 6;
    }

    let left = rect.left;
    if (left + popoverWidth > window.innerWidth - 16) {
      left = Math.max(16, window.innerWidth - popoverWidth - 16);
    }

    setCoords({ top, left, width: popoverWidth });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    updateCoords();

    const handleScrollOrResize = () => updateCoords();
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, updateCoords]);

  const handleToggleOpen = () => {
    if (isOpen) {
      setIsOpen(false);
      return;
    }

    // Initialize only when opening. An effect tied to aisle/location changes
    // would overwrite the zone that the user manually selects while open.
    const targetZone = currentLocation ? getLocationZoneInfo(currentLocation).key : defaultZoneKey;
    setUserZoneKey(targetZone);
    const locs = candidateLocations.filter((l) => getLocationZoneInfo(l).key === targetZone);
    const aisles = [...new Set(locs.map((l) => l.aisle || "Dãy chung"))].sort((a, b) =>
      a.localeCompare(b, "vi", { numeric: true })
    );
    setUserAisle(currentLocation?.aisle || (currentLocation ? "Dãy chung" : findFirstAisleWithAvailableSlots(aisles, locs)));
    setIsOpen(true);
  };

  const handleZoneChange = (newZoneKey) => {
    setUserZoneKey(newZoneKey);
    const locs = candidateLocations.filter((l) => getLocationZoneInfo(l).key === newZoneKey);
    const aisles = [...new Set(locs.map((l) => l.aisle || "Dãy chung"))].sort((a, b) =>
      a.localeCompare(b, "vi", { numeric: true })
    );
    // Tự động chuyển lần lượt sang Dãy còn ô trống
    const bestAisle = findFirstAisleWithAvailableSlots(aisles, locs);
    setUserAisle(bestAisle);
  };

  const handleAisleChange = (newAisle) => {
    setUserAisle(newAisle);
  };

  const handleCellSelect = (newLocId) => {
    if (!newLocId) {
      onChange(null);
    } else {
      onChange(Number(newLocId));
    }
    setIsOpen(false);
  };

  const isAssigned = Boolean(value && currentLocation);

  const displayPath = useMemo(() => {
    if (!currentLocation) return "";
    const info = getLocationZoneInfo(currentLocation);
    let shortZone = "Đàn Cũ";
    if (info.key === "PIANO_NEW") shortZone = "Đàn Mới";
    else if (info.key === "ACCESSORY") shortZone = "Phụ Kiện";
    else if (info.key === "SPARE_PART") shortZone = "Linh Kiện";

    const aisle = currentLocation.aisle || "Dãy chung";
    const cell = currentLocation.rack
      ? (String(currentLocation.rack).toLowerCase().includes("ô") ? currentLocation.rack : `Ô ${currentLocation.rack}`)
      : (currentLocation.locationName || currentLocation.locationCode || "Ô 01");

    return `${shortZone} › ${aisle} › ${cell}`;
  }, [currentLocation]);

  return (
    <div
      className="sbm-hierarchical-location-picker"
      style={{
        display: "inline-flex",
        alignItems: "center",
        width: "100%",
        gap: "4px",
        position: "relative",
      }}
    >
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={handleToggleOpen}
        className="sbm-input"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "6px",
          width: "100%",
          height: isCompact ? "32px" : "42px",
          minHeight: isCompact ? "32px" : "42px",
          padding: isCompact ? "4px 8px" : "0 14px",
          fontSize: "12px",
          fontWeight: isAssigned ? 600 : 400,
          borderRadius: isCompact ? "6px" : "10px",
          border: isAssigned ? "1px solid #86efac" : "1px solid #cbd5e1",
          background: isAssigned ? "#f0fdf4" : "#ffffff",
          color: isAssigned ? "#166534" : "#64748b",
          cursor: disabled ? "not-allowed" : "pointer",
          textAlign: "left",
          boxShadow: "0 1px 2px rgba(0, 0, 0, 0.02)",
          boxSizing: "border-box",
        }}
        title={isAssigned ? "Nhấn để đổi vị trí khác" : "Nhấn để chọn vị trí kho"}
      >
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {isAssigned ? (
            <>
              <span style={{ color: "#16a34a", fontSize: "12px", fontWeight: 700 }}>✓</span>
              <span style={{ fontWeight: 600, color: "#166534" }}>{displayPath}</span>
            </>
          ) : (
            <span style={{ color: "#94a3b8" }}>-- Chọn vị trí lưu kho --</span>
          )}
        </span>
        <ChevronDown
          size={14}
          style={{
            flexShrink: 0,
            color: "#64748b",
            opacity: 0.8,
            transform: isOpen ? "rotate(180deg)" : "none",
            transition: "transform 0.15s",
          }}
        />
      </button>



      {isOpen && typeof document !== "undefined" && createPortal(
        <>
          <div
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 99998,
              background: "transparent",
            }}
            onClick={() => setIsOpen(false)}
          />
          <div
            ref={popoverRef}
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: `${coords.width}px`,
              maxHeight: "430px",
              zIndex: 99999,
              background: "#ffffff",
              borderRadius: "12px",
              boxShadow: "0 12px 36px rgba(0, 0, 0, 0.22), 0 3px 10px rgba(0, 0, 0, 0.08)",
              border: "1px solid #cbd5e1",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              fontFamily: "inherit",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "10px 12px",
                background: "#f8fafc",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <span style={{ fontSize: "13px" }}>📍</span>
                <span style={{ fontWeight: 700, fontSize: "12.5px", color: "#0f172a" }}>
                  Chọn Vị Trí Lưu Kho
                </span>
                <span
                  style={{
                    fontSize: "10px",
                    padding: "1px 6px",
                    borderRadius: "4px",
                    background: isAccessory ? "#faf5ff" : "#eff6ff",
                    color: isAccessory ? "#7e22ce" : "#1d4ed8",
                    border: `1px solid ${isAccessory ? "#e9d5ff" : "#bfdbfe"}`,
                    fontWeight: 600,
                  }}
                >
                  {isAccessory ? "Phụ kiện" : "Đàn Piano"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "14px",
                  cursor: "pointer",
                  color: "#64748b",
                  padding: "2px 6px",
                  borderRadius: "4px",
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>

            {/* Body */}
            <div style={{ padding: "10px 12px", overflowY: "auto", flex: 1, maxHeight: "340px" }}>
              {/* Step 1: Khu vực */}
              <div style={{ marginBottom: "8px" }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#334155", marginBottom: "3px" }}>
                  1. Khu Vực (Zone)
                </label>
                <select
                  className="sbm-input"
                  style={{ width: "100%", padding: "5px 8px", fontSize: "12px", borderRadius: "6px", fontWeight: 600 }}
                  value={activeZoneKey}
                  onChange={(e) => handleZoneChange(e.target.value)}
                  disabled={zoneOptions.length <= 1}
                >
                  {zoneOptions.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.label}
                    </option>
                  ))}
                </select>
                {!isAccessory && (locationsInActiveZone.length === 0 || aisleOptions.every((aisle) => getAisleSlotStats(aisle).isFull)) && (
                  <p style={{ margin: "5px 0 0", fontSize: "11px", color: "#c2410c" }}>
                    Khu vực này không còn ô trống. Bạn có thể chọn khu vực khác thủ công.
                  </p>
                )}
              </div>

              {/* Step 2: Dãy */}
              <div style={{ marginBottom: "8px" }}>
                <label style={{ display: "block", fontSize: "11px", fontWeight: 700, color: "#334155", marginBottom: "3px" }}>
                  2. Dãy (Aisle)
                </label>
                <select
                  className="sbm-input"
                  style={{ width: "100%", padding: "5px 8px", fontSize: "12px", borderRadius: "6px", fontWeight: 500 }}
                  value={activeAisle}
                  onChange={(e) => handleAisleChange(e.target.value)}
                  disabled={aisleOptions.length === 0}
                >
                  {aisleOptions.length === 0 ? (
                    <option value="">-- Không có dãy --</option>
                  ) : (
                    aisleOptions.map((a) => {
                      const stats = getAisleSlotStats(a);
                      let suffix = "";
                      if (!isAccessory) {
                        suffix = stats.isFull ? " — (Hết ô trống)" : ` — (Còn ${stats.available}/${stats.total} ô)`;
                      }
                      return (
                        <option key={a} value={a}>
                          {a}{suffix}
                        </option>
                      );
                    })
                  )}
                </select>

                {currentAisleStats.isFull && !isAccessory && (
                  <div
                    style={{
                      marginTop: "5px",
                      padding: "5px 8px",
                      background: "#fff7ed",
                      border: "1px solid #fed7aa",
                      borderRadius: "6px",
                      fontSize: "11px",
                      color: "#c2410c",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "6px",
                    }}
                  >
                    <span>⚠️ {activeAisle} đã hết ô trống.</span>
                    {nextAvailableAisle && (
                      <button
                        type="button"
                        style={{
                          background: "#ea580c",
                          color: "#ffffff",
                          border: "none",
                          borderRadius: "4px",
                          padding: "2px 7px",
                          fontSize: "10.5px",
                          fontWeight: 700,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                        onClick={() => handleAisleChange(nextAvailableAisle)}
                      >
                        Chuyển sang {nextAvailableAisle} →
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Step 3: Ô */}
              <div style={{ marginBottom: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
                  <label style={{ fontSize: "11px", fontWeight: 700, color: "#334155" }}>
                    3. Ô Lưu Kho (Rack / Slot)
                  </label>
                  <span
                    style={{
                      fontSize: "10.5px",
                      color: currentAisleStats.isFull && !isAccessory ? "#dc2626" : "#64748b",
                      fontWeight: currentAisleStats.isFull && !isAccessory ? 700 : 500,
                    }}
                  >
                    {cellLocations.length} ô {currentAisleStats.isFull && !isAccessory ? "(Đã kín)" : (!isAccessory ? `(Còn ${currentAisleStats.available} trống)` : "")}
                  </span>
                </div>

                <select
                  className="sbm-input"
                  style={{
                    width: "100%",
                    padding: "5px 8px",
                    fontSize: "12px",
                    borderRadius: "6px",
                    fontWeight: 600,
                    marginBottom: "6px",
                    borderColor: isAssigned ? "#86efac" : "#cbd5e1",
                  }}
                  value={value ? String(value) : ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) handleCellSelect(v);
                  }}
                >
                  <option value="">-- Chọn Ô lưu kho --</option>
                  {cellLocations.map((loc) => {
                    const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
                    const isOccupiedInSession = disabledLocationIds.has(Number(loc.locationId));
                    const isCurrent = Number(value) === Number(loc.locationId);
                    const isDisabled = !isCurrent && !isAccessory && (isOccupiedInDb || isOccupiedInSession);
                    const cellLabel = loc.rack
                      ? (String(loc.rack).toLowerCase().includes("ô") ? loc.rack : `Ô ${loc.rack}`)
                      : (loc.locationName || loc.locationCode || "Ô 01");
                    let suffix = "";
                    if (isCurrent) suffix = " ✓ (Đang chọn)";
                    else if (!isAccessory && isOccupiedInSession) suffix = " (Đã chọn trong đợt)";
                    else if (!isAccessory && isOccupiedInDb) suffix = ` (${loc.instrumentCount} đàn đang có)`;
                    else suffix = " (Trống)";
                    return (
                      <option key={loc.locationId} value={loc.locationId} disabled={isDisabled}>
                        {cellLabel}{suffix}
                      </option>
                    );
                  })}
                </select>

                {/* Quick 1-click slot tiles */}
                {cellLocations.length === 0 ? (
                  <div style={{ padding: "8px", textAlign: "center", color: "#94a3b8", fontSize: "11px" }}>
                    Không có ô nào trong dãy này
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(3, 1fr)",
                      gap: "4px",
                      maxHeight: "130px",
                      overflowY: "auto",
                      padding: "2px",
                    }}
                  >
                    {cellLocations.map((loc) => {
                      const isOccupiedInDb = Number(loc.instrumentCount || 0) > 0;
                      const isOccupiedInSession = disabledLocationIds.has(Number(loc.locationId));
                      const isCurrent = Number(value) === Number(loc.locationId);
                      const isDisabled = !isCurrent && !isAccessory && (isOccupiedInDb || isOccupiedInSession);
                      const cellLabel = loc.rack
                        ? (String(loc.rack).toLowerCase().includes("ô") ? loc.rack : `Ô ${loc.rack}`)
                        : (loc.locationName || loc.locationCode || "Ô 01");
                      let statusText = "Trống";
                      let statusColor = "#16a34a";
                      if (isCurrent) {
                        statusText = "Đang chọn";
                        statusColor = "#166534";
                      } else if (!isAccessory && isOccupiedInSession) {
                        statusText = "Đã chọn";
                        statusColor = "#dc2626";
                      } else if (!isAccessory && isOccupiedInDb) {
                        statusText = `${loc.instrumentCount} đàn`;
                        statusColor = "#ea580c";
                      }
                      return (
                        <button
                          key={loc.locationId}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            if (!isDisabled) handleCellSelect(loc.locationId);
                          }}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            padding: "5px 2px",
                            borderRadius: "6px",
                            border: isCurrent
                              ? "1.5px solid #22c55e"
                              : isDisabled
                              ? "1px dashed #cbd5e1"
                              : "1px solid #cbd5e1",
                            background: isCurrent
                              ? "#dcfce7"
                              : isDisabled
                              ? "#f8fafc"
                              : "#ffffff",
                            color: isCurrent
                              ? "#15803d"
                              : isDisabled
                              ? "#94a3b8"
                              : "#0f172a",
                            cursor: isDisabled ? "not-allowed" : "pointer",
                            transition: "all 0.15s ease",
                            opacity: isDisabled ? 0.6 : 1,
                          }}
                          title={isDisabled ? `${cellLabel} (${statusText})` : `Chọn ${cellLabel}`}
                        >
                          <span style={{ fontSize: "11px", fontWeight: isCurrent ? 700 : 600 }}>
                            {isCurrent && "✓ "}{cellLabel}
                          </span>
                          <span style={{ fontSize: "9px", color: statusColor, fontWeight: 500 }}>
                            {statusText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                background: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
              }}
            >
              {isAssigned ? (
                <button
                  type="button"
                  onClick={() => {
                    onChange(null);
                    setIsOpen(false);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#dc2626",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                    padding: "4px 6px",
                  }}
                >
                  ✕ Hủy vị trí này
                </button>
              ) : (
                <span style={{ fontSize: "10.5px", color: "#64748b" }}>Chọn 1 ô để lưu</span>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                style={{
                  padding: "4px 10px",
                  fontSize: "11.5px",
                  fontWeight: 600,
                  borderRadius: "5px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  cursor: "pointer",
                  color: "#334155",
                }}
              >
                Đóng
              </button>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};


const sanitizeVndInput = (value) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.replace(/^0+(?=\d)/, '');
};
const formatVndInput = (value) => {
  const digits = sanitizeVndInput(value);
  return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.') : '';
};

const purchaseOrderStatusLabels = {
  PendingSend: "Chờ gửi đơn",
  Delivering: "Đang giao",
  AwaitingDelivery: "Đang giao",
  AwaitingReceiving: "Chờ nhập kho",
  PartiallyReceived: "Đã nhận một phần",
  Inspecting: "Đang kiểm kê hàng",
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
  New: "Đàn mới",
  new: "Đàn mới",
  Used: "Đàn cũ",
  used: "Đàn cũ",
  Good: "Tốt",
  good: "Tốt",
  Damaged: "Hư hỏng",
  damaged: "Hư hỏng",
  Lost: "Mất",
  lost: "Mất",
  Unrepairable: "Đàn không thể sửa chữa",
  unrepairable: "Đàn không thể sửa chữa",
  Irreparable: "Đàn không thể sửa chữa",
  irreparable: "Đàn không thể sửa chữa",
  "không thể sửa chữa": "Đàn không thể sửa chữa",
};

export const formatCondition = (cond, category = "") => {
  if (!cond) return category === "ACCESSORY" ? "Mới" : "Đàn cũ";
  const s = String(cond).trim();
  const lower = s.toLowerCase();
  if (category === "ACCESSORY") {
    if (lower === "new") return "Mới";
    if (lower === "used") return "Đã qua sử dụng";
  }
  return conditionLabels[s] || conditionLabels[lower] || cond;
};

export const receivingStatusLabels = {
  Draft: "Bản nháp",
  Inspecting: "Đang kiểm kê hàng",
  Inspected: "Đã kiểm hàng",
  AwaitingManager: "Chờ quản lý duyệt",
  PendingManager: "Chờ quản lý duyệt",
  InTransitToWarehouse: "Đang chuyển vào kho",
  AwaitingWarehouseConfirmation: "Chờ xác nhận nhập kho",
  PendingPlacement: "Chờ xếp kho",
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
    case "InTransitToWarehouse":
      return "sbm-badge-blue";
    case "PendingPlacement":
      return "sbm-badge-purple";
    case "AwaitingWarehouseConfirmation":
      return "sbm-badge-orange";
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
  const isInvoiceReceivingPage = new URLSearchParams(location.search).get("tab") === "invoice-receiving";
  const reconciliationContractNo = new URLSearchParams(location.search).get("contract");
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
    if (requestedTab === "invoices") return "invoices";
    if (requestedTab === "receiving") return "receiving";
    if (requestedTab === "placement-tasks") return "placement-tasks";
    return "contracts";
  });
  const [salesContractCount, setSalesContractCount] = useState(() => {
    return salesContractService.getAll().length;
  });
  const [invoiceCount, setInvoiceCount] = useState(() => {
    return invoiceService.getAll().length;
  });
  const [selectedContractForInvoice, setSelectedContractForInvoice] = useState(null);
  const [selectedInvoiceToView, setSelectedInvoiceToView] = useState(null);
  const [selectedReceivingId, setSelectedReceivingId] = useState(null);
  const [isReceivingDetailOpen, setIsReceivingDetailOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [workflowResetVersion, setWorkflowResetVersion] = useState(0);

  const handleCloseReceivingDetail = () => {
    setIsReceivingDetailOpen(false);
    setSelectedReceivingId(null);
    navigate("/supplier-batch-management?tab=receiving");
  };

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const tabParam = searchParams.get("tab");
    const receivingIdParam = searchParams.get("receivingId");

    if (tabParam === "invoices") {
      setActiveTab("invoices");
      setIsReceivingDetailOpen(false);
      setSelectedReceivingId(null);
      setIsInvoiceReceivingModalOpen(false);
      setInvoiceForReceiving(null);
    } else if (tabParam === "invoice-receiving") {
      setActiveTab("invoices");
      setIsReceivingDetailOpen(false);
      setSelectedReceivingId(null);
      setIsInvoiceReceivingModalOpen(true);
    } else if (tabParam === "receiving") {
      setActiveTab("receiving");
      setIsInvoiceReceivingModalOpen(false);
      setInvoiceForReceiving(null);
      if (receivingIdParam) {
        setSelectedReceivingId(receivingIdParam);
        setIsReceivingDetailOpen(true);
        setReceivingDetails((current) => {
          if (!current[receivingIdParam]) {
            const matchedInv = (invoiceService.getAll() || []).find((inv) =>
              String(inv.receivingRecordId) === String(receivingIdParam) ||
              String(inv.receivingCode) === String(receivingIdParam) ||
              String(inv.invoiceNo) === String(receivingIdParam)
            );
            if (matchedInv) {
              let parsed = null;
              if (matchedInv.receivingRecordJson) {
                try {
                  parsed = typeof matchedInv.receivingRecordJson === "string"
                    ? JSON.parse(matchedInv.receivingRecordJson)
                    : matchedInv.receivingRecordJson;
                } catch {}
              }
              if (parsed) {
                return { ...current, [receivingIdParam]: parsed };
              }
            }

            if (!Number(receivingIdParam) || Number(receivingIdParam) < 1000000000000) {
              receivingService.getById(receivingIdParam).then((detail) => {
                if (detail) {
                  setReceivingDetails((prev) => ({ ...prev, [receivingIdParam]: detail }));
                }
              }).catch(() => {});
            }
          }
          return current;
        });
      } else {
        setIsReceivingDetailOpen(false);
        setSelectedReceivingId(null);
      }
    } else if (tabParam === "placement-tasks") {
      setActiveTab("placement-tasks");
      setIsReceivingDetailOpen(false);
      setSelectedReceivingId(null);
      setIsInvoiceReceivingModalOpen(false);
      setInvoiceForReceiving(null);
    } else {
      setActiveTab("contracts");
      setIsReceivingDetailOpen(false);
      setSelectedReceivingId(null);
      setIsInvoiceReceivingModalOpen(false);
      setInvoiceForReceiving(null);
      if (!tabParam) {
        navigate("/supplier-batch-management?tab=contracts", { replace: true });
      }
    }
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
      window.history.replaceState({}, document.title);
    }
  }, [location.search, location.state, navigate]);

  useEffect(() => {
    const handleTabSwitch = (e) => {
      const targetPath = e?.detail?.path || "";
      const search = targetPath.split("?")[1] || "";
      const searchParams = new URLSearchParams(search);
      const tab = searchParams.get("tab");
      const receivingId = searchParams.get("receivingId");

      // Let the location effect clear the receiving state after navigation commits.
      // Clearing it against the old URL would restore the invoice receiving page.
      if (tab === "contracts") {
        navigate("/supplier-batch-management?tab=contracts");
      } else if (tab === "invoices") {
        setSelectedInvoiceToView(null);
        navigate("/supplier-batch-management?tab=invoices");
      } else if (tab === "receiving") {
        if (receivingId) {
          navigate(`/supplier-batch-management?tab=receiving&receivingId=${encodeURIComponent(receivingId)}`);
        } else {
          navigate("/supplier-batch-management?tab=receiving");
        }
      }
    };
    window.addEventListener("sbm-tab-switch", handleTabSwitch);
    return () => window.removeEventListener("sbm-tab-switch", handleTabSwitch);
  }, [navigate]);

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
    const confirmed = await modal.confirm({ title: "Xóa đợt nhận", message: `Bạn có chắc chắn muốn xóa đợt nhận "${entry.containerName}" (${entry.quantity} cây)?`, variant: "danger", confirmText: "Xóa đợt nhận" });
    if (!confirmed) return;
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
  const [purchaseAccessories, setPurchaseAccessories] = useState([]);
  const [isPurchaseReceivingOpen, setIsPurchaseReceivingOpen] = useState(false);
  const [selectedPurchaseReceipt, setSelectedPurchaseReceipt] = useState(null);
  const [warehouses, setWarehouses] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [locations, setLocations] = useState([]);

  // UC-58A — phiếu xếp kho: chỉ Business Owner/Admin tạo và giao cho nhân viên kho.
  // Việc tạo phiếu được thực hiện inline trong <PlacementTaskRequestPanel />.
  const [warehouseStaffUsers, setWarehouseStaffUsers] = useState([]);

  // States for Invoice Receiving with Location Assignment
  const [invoiceForReceiving, setInvoiceForReceiving] = useState(null);
  const [isInvoiceReceivingModalOpen, setIsInvoiceReceivingModalOpen] = useState(false);
  const [invoiceItemsWithLocation, setInvoiceItemsWithLocation] = useState([]);
  const [itemSearchQuery, setItemSearchQuery] = useState("");
  const [modalPage, setModalPage] = useState(1);
  const [modalFilterTab, setModalFilterTab] = useState("all"); // "all" | "unassigned" | "assigned"
  const MODAL_PAGE_SIZE = 10;
  const [invoiceReceivingForm, setInvoiceReceivingForm] = useState({ receivedDate: "", notes: "", warehouseId: "PianoBeauty", containerName: "" });
  const [isSubmittingReceiving, setIsSubmittingReceiving] = useState(false);
  const [activeCategoryTab, setActiveCategoryTab] = useState("PIANO"); // "PIANO" | "ACCESSORY" | "SPARE_PART"
  const [invoiceExchangeRate, setInvoiceExchangeRate] = useState(165.0);
  const [isLoadingExchangeRate, setIsLoadingExchangeRate] = useState(false);
  const invoiceExchangeRateRequestRef = useRef(0);
  const [detailFilterCategoryTab, setDetailFilterCategoryTab] = useState("all"); // "all" | "PIANO" | "ACCESSORY" | "SPARE_PART"
  const [detailItemsPage, setDetailItemsPage] = useState(1);
  const DETAIL_ITEMS_PAGE_SIZE = 10;
  useEffect(() => {
    setDetailItemsPage(1);
  }, [selectedReceivingId]);
  const invoiceDraftReadyRef = useRef(false);
  const getInvoiceDraftKey = useCallback((invoice) => {
    const identity = invoice?.invoiceNo || invoice?.invoiceId || invoice?.id;
    return identity ? `pb_invoice_receiving_draft_v1:${identity}` : null;
  }, []);


  // States for Extra Products (Sản phẩm ngoài container)
  const [extraItems, setExtraItems] = useState([]);
  const [isAddingExtraItem, setIsAddingExtraItem] = useState(false);
  const [extraItemForm, setExtraItemForm] = useState({
    category: "PIANO",
    usedInstrument: "UPRIGHT PIANO",
    partCode: "",
    partCategory: "Búa đàn",
    boxCount: 1,
    quantityPerBox: 1,
    unit: "Cái",
    maker: "YAMAHA",
    modelNo: "",
    serialNo: "",
    quantity: 1,
    price: 0,
    condition: "Used",
    locationId: "",
    boxes: [],
  });

  const [boxEditingItem, setBoxEditingItem] = useState(null);
  const [editingBoxes, setEditingBoxes] = useState([]);
  const [boxModalPage, setBoxModalPage] = useState(1);
  const [boxQuickLocationId, setBoxQuickLocationId] = useState("");
  const BOXES_PER_PAGE = 3;

  const availableLocationsList = useMemo(() => {
    return Array.isArray(locations) ? locations.filter((l) => l.isActive !== false) : [];
  }, [locations]);

  // Vị trí kho được chia thành 2 nhóm:
  // 1. Đàn Piano và Phụ kiện dùng chung danh sách vị trí kho nhạc cụ / phụ kiện
  // 2. Linh kiện dùng riêng danh sách vị trí kệ linh kiện (SPARE_PART / LK-...)
  const isSparePartLocation = useCallback((l) => {
    if (!l) return false;
    const type = String(l.locationType || "").toUpperCase();
    const code = String(l.locationCode || "").toUpperCase();
    const name = String(l.locationName || "").toUpperCase();
    const zone = String(l.zone || "").toUpperCase();
    return (
      type === "SPARE_PART" ||
      code.startsWith("LK-") ||
      code.startsWith("SP-") ||
      name.includes("LINH KIỆN") ||
      name.includes("SPARE") ||
      zone.includes("LINH KIỆN")
    );
  }, []);

  const pianoAndAccessoryLocations = useMemo(() => {
    return availableLocationsList.filter((l) => !isSparePartLocation(l));
  }, [availableLocationsList, isSparePartLocation]);

  const sparePartLocationsList = useMemo(() => {
    return availableLocationsList.filter((l) => isSparePartLocation(l));
  }, [availableLocationsList, isSparePartLocation]);

  const getLocationsForCategory = useCallback(
    (category) => {
      if (category === "SPARE_PART") {
        return sparePartLocationsList;
      }
      return pianoAndAccessoryLocations;
    },
    [sparePartLocationsList, pianoAndAccessoryLocations]
  );

  const getLocationsForItem = useCallback(
    (item) => {
      const cat = item?.category || detectItemCategory(item);
      if (cat === "SPARE_PART") {
        return sparePartLocationsList;
      }
      if (cat === "PIANO") {
        return pianoAndAccessoryLocations.filter((location) => {
          const locationId = Number(location.locationId);
          const selectedByAnotherPiano = invoiceItemsWithLocation.some((other) =>
            other !== item && (other.category || detectItemCategory(other)) === "PIANO" &&
            Number(other.locationId) === locationId
          );
          return isEmptyInstrumentLocation(location) && !selectedByAnotherPiano;
        });
      }
      return pianoAndAccessoryLocations;
    },
    [sparePartLocationsList, pianoAndAccessoryLocations, invoiceItemsWithLocation]
  );

  const otherPianoSelectedLocIds = useMemo(() => {
    const set = new Set();
    invoiceItemsWithLocation.forEach((it) => {
      const c = it.category || detectItemCategory(it);
      if (c === "PIANO" && it.locationId) {
        set.add(Number(it.locationId));
      }
    });
    return set;
  }, [invoiceItemsWithLocation]);

  const categoryCounts = useMemo(() => {
    let piano = 0;
    let accessory = 0;
    let sparePart = 0;
    let pianoAssigned = 0;
    let accessoryAssigned = 0;
    let sparePartAssigned = 0;

    invoiceItemsWithLocation.forEach((it) => {
      const cat = it.category || detectItemCategory(it);
      if (cat === "ACCESSORY") {
        accessory += 1;
        if (it.locationId && pianoAndAccessoryLocations.some((l) => Number(l.locationId) === Number(it.locationId))) {
          accessoryAssigned += 1;
        }
      } else if (cat === "SPARE_PART") {
        sparePart += 1;
        if (it.locationId && sparePartLocationsList.some((l) => Number(l.locationId) === Number(it.locationId))) {
          sparePartAssigned += 1;
        }
      } else {
        piano += 1;
        if (it.locationId && pianoAndAccessoryLocations.some((l) => Number(l.locationId) === Number(it.locationId))) {
          pianoAssigned += 1;
        }
      }
    });

    return {
      piano,
      accessory,
      sparePart,
      pianoAssigned,
      accessoryAssigned,
      sparePartAssigned,
    };
  }, [invoiceItemsWithLocation, pianoAndAccessoryLocations, sparePartLocationsList]);

  const allocatedCount = useMemo(() => {
    return (
      categoryCounts.pianoAssigned +
      categoryCounts.accessoryAssigned +
      categoryCounts.sparePartAssigned
    );
  }, [categoryCounts]);

  const unassignedCount = useMemo(() => {
    return invoiceItemsWithLocation.length - allocatedCount;
  }, [invoiceItemsWithLocation.length, allocatedCount]);

  // Financial Metrics & Breakdown for Receiving
  const baseTotalAmount = useMemo(() => {
    return invoiceItemsWithLocation.reduce(
      (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
      0
    );
  }, [invoiceItemsWithLocation]);

  const missingItemsList = useMemo(() => {
    return invoiceItemsWithLocation.filter((it) => {
      if (!it.locationId) return true;
      const cat = it.category || detectItemCategory(it);
      const validLocs = cat === "SPARE_PART" ? sparePartLocationsList : pianoAndAccessoryLocations;
      return !validLocs.some((l) => Number(l.locationId) === Number(it.locationId));
    });
  }, [invoiceItemsWithLocation, sparePartLocationsList, pianoAndAccessoryLocations]);

  const shortageTotalAmount = useMemo(() => {
    return missingItemsList.reduce(
      (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
      0
    );
  }, [missingItemsList]);

  const extraTotalAmount = useMemo(() => {
    return extraItems.reduce(
      (sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1),
      0
    );
  }, [extraItems]);

  const finalDeductTotal = useMemo(() => {
    return Math.max(0, baseTotalAmount - shortageTotalAmount + extraTotalAmount);
  }, [baseTotalAmount, shortageTotalAmount, extraTotalAmount]);

  const finalCompensationTotal = useMemo(() => {
    return baseTotalAmount + extraTotalAmount;
  }, [baseTotalAmount, extraTotalAmount]);

  const totalActualUnits = useMemo(() => {
    return (invoiceItemsWithLocation.length - missingItemsList.length) + extraItems.length;
  }, [invoiceItemsWithLocation, missingItemsList, extraItems]);

  const extraItemsBreakdown = useMemo(() => {
    let pianoCount = 0;
    let accessoryCount = 0;
    let sparePartBoxCount = 0;
    let sparePartUnitCount = 0;

    extraItems.forEach((it) => {
      const cat = it.category || detectItemCategory(it);
      if (cat === "PIANO") {
        pianoCount += Number(it.quantity || 1);
      } else if (cat === "ACCESSORY") {
        accessoryCount += Number(it.quantity || 1);
      } else if (cat === "SPARE_PART") {
        const boxes = Array.isArray(it.boxes) && it.boxes.length > 0 ? it.boxes.length : Number(it.boxCount || 1);
        sparePartBoxCount += boxes;
        sparePartUnitCount += Number(it.quantity || 1);
      }
    });

    const parts = [];
    if (pianoCount > 0) parts.push(`${pianoCount} cây`);
    if (accessoryCount > 0) parts.push(`${accessoryCount} phụ kiện`);
    if (sparePartBoxCount > 0) parts.push(`${sparePartBoxCount} thùng linh kiện`);

    return {
      pianoCount,
      accessoryCount,
      sparePartBoxCount,
      sparePartUnitCount,
      totalCount: extraItems.length,
      summaryText: parts.length > 0 ? parts.join(", ") : "0 sản phẩm",
    };
  }, [extraItems]);

  const actualReceivedBreakdown = useMemo(() => {
    const receivedInvoice = invoiceItemsWithLocation.filter((it) => it.locationId);
    let pianoCount = 0;
    let accessoryCount = 0;
    let sparePartBoxCount = 0;

    [...receivedInvoice, ...extraItems].forEach((it) => {
      const cat = it.category || detectItemCategory(it);
      if (cat === "PIANO") {
        pianoCount += Number(it.quantity || 1);
      } else if (cat === "ACCESSORY") {
        accessoryCount += Number(it.quantity || 1);
      } else if (cat === "SPARE_PART") {
        const boxes = Array.isArray(it.boxes) && it.boxes.length > 0 ? it.boxes.length : Number(it.boxCount || 1);
        sparePartBoxCount += boxes;
      }
    });

    const parts = [];
    if (pianoCount > 0) parts.push(`${pianoCount} cây`);
    if (accessoryCount > 0) parts.push(`${accessoryCount} phụ kiện`);
    if (sparePartBoxCount > 0) parts.push(`${sparePartBoxCount} thùng linh kiện`);

    return {
      pianoCount,
      accessoryCount,
      sparePartBoxCount,
      summaryText: parts.length > 0 ? parts.join(", ") : "0 mục",
    };
  }, [invoiceItemsWithLocation, extraItems]);

  const handleAddExtraItem = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    const cat = extraItemForm.category || detectItemCategory({
      usedInstrument: extraItemForm.usedInstrument,
      maker: extraItemForm.maker,
      modelNo: extraItemForm.modelNo,
      quantity: extraItemForm.quantity,
    });

    const isAccessory = cat === "ACCESSORY";
    const isSparePart = cat === "SPARE_PART";
    const isPiano = cat === "PIANO";

    if (!extraItemForm.usedInstrument?.trim()) {
      await modal.alert("Vui lòng nhập Tên sản phẩm / Tên linh kiện!", "Thông báo", { variant: "warning" });
      return;
    }

    if (isPiano && !extraItemForm.modelNo?.trim()) {
      await modal.alert("Vui lòng nhập Model cho đàn!", "Thông báo", { variant: "warning" });
      return;
    }

    if (!isSparePart && !extraItemForm.locationId) {
      await modal.alert("Vui lòng chọn vị trí lưu kho!", "Thông báo", { variant: "warning" });
      return;
    }

    let qty = 1;
    let boxCount = 1;
    let quantityPerBox = 1;
    let initialBoxes = [];

    if (isSparePart) {
      boxCount = Math.max(1, Number(extraItemForm.boxCount || 1));
      quantityPerBox = Math.max(1, Number(extraItemForm.quantityPerBox || 1));
      qty = boxCount * quantityPerBox;

      const prefix = (extraItemForm.partCode?.trim() || "TH").replace(/\s+/g, "-").toUpperCase();
      const defaultLocId = sparePartLocationsList[0]?.locationId || "";
      for (let b = 1; b <= boxCount; b++) {
        const defaultBoxCode = boxCount === 1 ? prefix : `${prefix}-${String(b).padStart(2, "0")}`;
        initialBoxes.push({
          boxIndex: b,
          boxCode: defaultBoxCode,
          quantity: quantityPerBox,
          locationId: defaultLocId,
        });
      }
    } else {
      qty = Math.max(1, Number(extraItemForm.quantity || 1));
    }

    if (isPiano && qty > 1 && extraItemForm.serialNo && extraItemForm.serialNo.trim()) {
      await modal.alert("Nếu sản phẩm là Đàn Piano có số lượng > 1 thì không được nhập Số Serial. Chỉ được nhập Serial khi số lượng = 1.", "Thông báo", { variant: "warning" });
      return;
    }

    const finalSerial = (isAccessory || isSparePart)
      ? "—"
      : isPiano && qty > 1
      ? "—"
      : (extraItemForm.serialNo?.trim() || (isPiano ? "Chưa có" : "—"));

    const newItem = {
      id: `extra-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      no: `EX-${extraItems.length + 1}`,
      category: cat,
      usedInstrument: extraItemForm.usedInstrument.trim() || (isAccessory ? "PIANO BENCH" : isSparePart ? "Linh kiện đàn" : "UPRIGHT PIANO"),
      partCode: isSparePart ? (extraItemForm.partCode?.trim() || `SP-${Date.now().toString().slice(-4)}`) : "",
      partCategory: isSparePart ? (extraItemForm.partCategory || "Linh kiện khác") : "",
      boxCount: isSparePart ? boxCount : null,
      quantityPerBox: isSparePart ? quantityPerBox : null,
      unit: isSparePart ? (extraItemForm.unit?.trim() || "Cái") : "Cái",
      boxes: initialBoxes,
      maker: (isAccessory || isSparePart) ? (extraItemForm.maker?.trim() || "—") : (extraItemForm.maker?.trim() || "YAMAHA"),
      modelNo: isAccessory ? "STANDARD" : isSparePart ? (extraItemForm.partCode?.trim() || "SPARE-PART") : extraItemForm.modelNo.trim().toUpperCase(),
      serialNo: finalSerial,
      quantity: qty,
      price: Math.max(0, Number(extraItemForm.price || 0)),
      condition: (isAccessory || isSparePart) ? "New" : (extraItemForm.condition || "Used"),
      locationId: isSparePart ? (initialBoxes[0]?.locationId || null) : Number(extraItemForm.locationId),
      isExtra: true,
    };

    setExtraItems((prev) => [...prev, newItem]);

    // Nếu là Linh kiện, mở ngay modal phân trang 3 để người dùng nhập mã thùng và vị trí cho từng thùng
    if (isSparePart) {
      setBoxEditingItem(newItem);
      setEditingBoxes([...initialBoxes]);
      setBoxModalPage(1);
      setBoxQuickLocationId(sparePartLocationsList[0]?.locationId || "");
    }

    setExtraItemForm({
      category: activeCategoryTab,
      usedInstrument:
        activeCategoryTab === "ACCESSORY"
          ? "GHẾ ĐÀN PIANO"
          : activeCategoryTab === "SPARE_PART"
          ? "Linh kiện đàn"
          : "UPRIGHT PIANO",
      partCode: "",
      partCategory: "Búa đàn",
      boxCount: 1,
      quantityPerBox: 1,
      unit: "Cái",
      maker: activeCategoryTab === "ACCESSORY" ? "—" : "YAMAHA",
      modelNo: activeCategoryTab === "ACCESSORY" ? "STANDARD" : "",
      serialNo: activeCategoryTab === "ACCESSORY" ? "—" : "",
      quantity: 1,
      price: 0,
      condition: activeCategoryTab === "ACCESSORY" ? "New" : "Used",
      locationId: "",
      boxes: [],
    });
    setIsAddingExtraItem(false);
  };

  const handleRemoveExtraItem = (itemId) => {
    setExtraItems((prev) => prev.filter((it) => it.id !== itemId));
  };

  // Sort items: Filtered by activeCategoryTab (PIANO | ACCESSORY | SPARE_PART), then modalFilterTab, search query, then unassigned first!
  const sortedModalItems = useMemo(() => {
    // 1. Filter by Active Category Tab (Piano / Phụ kiện / Linh kiện)
    let list = invoiceItemsWithLocation.filter((it) => {
      const cat = it.category || detectItemCategory(it);
      return cat === activeCategoryTab;
    });

    // 2. Filter by assignment status tab (all / unassigned / assigned)
    if (modalFilterTab === "unassigned") {
      list = list.filter((it) => !it.locationId);
    } else if (modalFilterTab === "assigned") {
      list = list.filter((it) => it.locationId);
    }

    // 3. Filter by search query
    if (itemSearchQuery.trim()) {
      const q = itemSearchQuery.toLowerCase().trim();
      list = list.filter((it) => {
        return (
          (it.modelNo && it.modelNo.toLowerCase().includes(q)) ||
          (it.serialNo && it.serialNo.toLowerCase().includes(q)) ||
          (it.maker && it.maker.toLowerCase().includes(q)) ||
          (it.usedInstrument && it.usedInstrument.toLowerCase().includes(q))
        );
      });
    }

    // 4. Split into unassigned and assigned
    const unassigned = [];
    const assigned = [];
    list.forEach((it) => {
      if (it.locationId) {
        assigned.push(it);
      } else {
        unassigned.push(it);
      }
    });

    return [...unassigned, ...assigned];
  }, [invoiceItemsWithLocation, activeCategoryTab, modalFilterTab, itemSearchQuery]);

  const totalModalPages = Math.ceil(sortedModalItems.length / MODAL_PAGE_SIZE) || 1;

  // Paginated 10 items per page
  const paginatedModalItems = useMemo(() => {
    const currentPageClamped = Math.min(Math.max(1, modalPage), totalModalPages);
    const start = (currentPageClamped - 1) * MODAL_PAGE_SIZE;
    return sortedModalItems.slice(start, start + MODAL_PAGE_SIZE);
  }, [sortedModalItems, modalPage, totalModalPages]);

  // Clamp page when items change
  useEffect(() => {
    if (modalPage > totalModalPages && totalModalPages > 0) {
      setModalPage(totalModalPages);
    }
  }, [modalPage, totalModalPages]);
  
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

  const resolveReceivingSupplierId = (record, batchList = batches) => {
    const directSupplierId = record?.supplierId ?? record?.purchaseReceipt?.supplierId;
    if (directSupplierId != null && directSupplierId !== "") return Number(directSupplierId);

    const linkedBatch = batchList.find((batch) => Number(batch.batchId) === Number(record?.batchId));
    if (linkedBatch?.supplierId != null) return Number(linkedBatch.supplierId);

    const supplierName = record?.supplierName || record?.sellerName || record?.purchaseReceipt?.sourceName;
    if (!supplierName) return null;
    const matchedSupplier = suppliers.find(
      (supplier) => normalize(supplier.supplierName) === normalize(supplierName)
    );
    return matchedSupplier?.supplierId != null ? Number(matchedSupplier.supplierId) : null;
  };

  const getBatchFilterStatus = (batch) => {
    const hasReceivingRecord = receivingRecords.some(
      (record) => Number(record.batchId) === Number(batch.batchId)
    );
    if (["Cancelled", "Canceled"].includes(batch.status)) return "Cancelled";
    if (batch.status === "AwaitingReceiving" || (hasReceivingRecord && ["Delivering", "AwaitingDelivery"].includes(batch.status))) {
      return "AwaitingReceiving";
    }
    if (["PendingSend", "Draft", "Pending"].includes(batch.status || "PendingSend")) return "PendingSend";
    if (["Delivering", "AwaitingDelivery"].includes(batch.status)) return "Delivering";
    return batch.status || "PendingSend";
  };

  const availableStatusOptions = useMemo(() => {
    const statuses = activeTab === "orders"
      ? batches.map(getBatchFilterStatus)
      : activeTab === "receiving"
      ? deduplicateReceivingRecords(Array.isArray(receivingRecords) ? receivingRecords : []).map((record) => record.status)
      : [];

    return [...new Set(statuses.filter(Boolean))]
      .map((status) => ({
        value: status,
        label: activeTab === "orders"
          ? (purchaseOrderStatusLabels[status] || status)
          : formatReceivingStatus(status),
      }))
      .sort((a, b) => a.label.localeCompare(b.label, "vi"));
  }, [activeTab, batches, receivingRecords]);

  useEffect(() => {
    if (statusFilter && !availableStatusOptions.some((option) => option.value === statusFilter)) {
      setStatusFilter("");
    }
  }, [statusFilter, availableStatusOptions]);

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
      const suppId = resolveReceivingSupplierId(record, batchList);
      if (suppId == null || Number(suppId) !== Number(sFilter)) return false;
    }
    if (stFilter && record.status !== stFilter) return false;
    if (fDate || tDate) {
      const cDate = getItemCreatedDate(record, "receiving");
      if (!checkDateRange(cDate)) return false;
    }
    if (q) {
      const codeMatch = normalize(record.receivingCode).includes(q);
      const poCodeMatch = batch ? normalize(batch.batchCode).includes(q) : false;
      const invMatch = normalize(record.invoiceNo || record.contractNo || record.batchCode).includes(q);
      const suppNameMatch = normalize(record.supplierName).includes(q);
      if (!codeMatch && !poCodeMatch && !invMatch && !suppNameMatch) return false;
    }
    return true;
  };

  const filteredReceivingRecords = useMemo(() => {
    const q = normalize(query);
    const list = deduplicateReceivingRecords(Array.isArray(receivingRecords) ? receivingRecords : []);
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

  const PAGE_SIZE = 15;

  const currentList = useMemo(() => {
    if (activeTab === "orders") return filteredBatches;
    if (activeTab === "receiving") return filteredReceivingRecords;
    return [];
  }, [activeTab, filteredBatches, filteredReceivingRecords]);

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
      await modal.alert(apiErrorMessage(cause, "Không thể duyệt đơn đề xuất."), "Lỗi", { variant: "danger" });
    } finally {
      setProposalActionLoading(false);
    }
  };

  const handleRejectProposal = async () => {
    if (!proposalToReject) return;
    const targetId = proposalToReject.purchaseProposalId || proposalToReject.proposalId || proposalToReject.id;
    if (!targetId) return setError("Không tìm thấy mã đơn đề xuất.");
    if (!proposalRejectionReason.trim()) {
      await modal.alert("Vui lòng nhập lý do từ chối.", "Thông báo", { variant: "warning" });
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
      await modal.alert(apiErrorMessage(cause, "Không thể từ chối đơn đề xuất."), "Lỗi", { variant: "danger" });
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
      await modal.alert("Vui lòng chọn Nhà cung cấp.", "Thông báo", { variant: "warning" });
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
      await modal.alert(apiErrorMessage(cause, "Không thể tạo đơn nhập hàng từ đề xuất."), "Lỗi", { variant: "danger" });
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
        nextInstrumentsRes,
        nextAccessoriesRes,
        nextLocationsRes,
        nextSparePartReceipts,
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
        instrumentService.getAll({ pageSize: 500 }).catch(() => ({ items: [] })),
        accessoryService.getAll().catch(() => []),
        warehouseLocationService.getOptions().catch(() => []),
        sparePartPurchaseService.getAll().catch(() => []),
      ]);

      const warehouseInstruments = Array.isArray(nextInstrumentsRes)
        ? nextInstrumentsRes
        : (nextInstrumentsRes?.items || []);
      const warehouseAccessories = Array.isArray(nextAccessoriesRes)
        ? nextAccessoriesRes
        : (nextAccessoriesRes?.items || nextAccessoriesRes?.data || []);
      const safeLocs = Array.isArray(nextLocationsRes)
        ? nextLocationsRes
        : (nextLocationsRes?.items || []);
      setLocations(safeLocs);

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

      // UC-58A: chỉ nhân viên kho (WAREHOUSE_STAFF / legacy STAFF) mới có thể được giao phiếu xếp kho.
      const safeWarehouseStaff = userList.filter((u) => {
        if (u.isActive === false) return false;
        const roleCode = String(u.roleCode || u.role?.roleCode || "").toUpperCase().trim();
        if (roleCode === "WAREHOUSE_STAFF" || roleCode === "STAFF") return true;
        const roleName = String(u.roleName || u.role?.roleName || "").toLowerCase().trim();
        return roleName === "warehouse staff" || roleName === "nhân viên kho";
      });

      setSuppliers(safeSuppliers);
      setTypes(safeTypes);
      setBrands(safeBrands);
      setModels(safeModels);
      setWarehouses(safeWarehouses);
      setTechnicians(safeTechnicians);
      setWarehouseStaffUsers(safeWarehouseStaff);

      // Clear any obsolete custom receivings & drafts from localStorage
      try {
        localStorage.removeItem("pb_custom_receivings");
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("pb_receiving_draft_") || k === "pb_custom_receivings") {
            localStorage.removeItem(k);
          }
        });
      } catch {}

      // Reconstruct completed receiving records directly from invoiceService (without localStorage)
      const invoiceReceivingRecords = (invoiceService.getAll() || [])
        .filter((inv) => (inv.status === "Completed" || inv.receivingCode || inv.receivingRecordId))
        .filter((inv) => !fullReceivingRecords.some((record) => record && (
          String(record.receivingRecordId) === String(inv.receivingRecordId)
          || (record.invoiceNo && String(record.invoiceNo) === String(inv.invoiceNo))
        )))
        .map((inv) => {
          let parsedReceiving = null;
          if (inv.receivingRecordJson) {
            try {
              parsedReceiving = typeof inv.receivingRecordJson === "string"
                ? JSON.parse(inv.receivingRecordJson)
                : inv.receivingRecordJson;
            } catch {}
          }

          // Ngày nhận là ngày tạo phiếu nhập kho chứ không phải ngày trên Invoice
          const recCreationDate = (inv.receivedDate && inv.receivedDate !== inv.invoiceDate ? inv.receivedDate : null)
            || (parsedReceiving?.receivedDate && parsedReceiving.receivedDate !== inv.invoiceDate ? parsedReceiving.receivedDate : null)
            || (inv.receivingCreatedAt ? inv.receivingCreatedAt.slice(0, 10) : null)
            || (parsedReceiving?.createdAt ? parsedReceiving.createdAt.slice(0, 10) : null)
            || (inv.createdAt ? inv.createdAt.slice(0, 10) : null)
            || new Date().toISOString().slice(0, 10);

          const invReceivingCode = (inv.receivingCode || parsedReceiving?.receivingCode || `REC-${inv.invoiceNo}`).trim().toLowerCase();
          const invInvoiceNo = (inv.invoiceNo || "").trim().toLowerCase();

          // 1. Tìm các đàn Piano đã lưu vào Instruments thuộc phiếu nhập này
          const matchedInstruments = warehouseInstruments.filter((inst) => {
            const note = (inst.notes || "").toLowerCase();
            return (invReceivingCode && note.includes(invReceivingCode)) || (invInvoiceNo && note.includes(invInvoiceNo));
          });

          // 2. Tìm các Phụ kiện (ghế) đã lưu vào Accessories thuộc phiếu nhập này
          const matchedAccessories = warehouseAccessories.filter((acc) => {
            const note = (acc.notes || "").toLowerCase();
            return (invReceivingCode && note.includes(invReceivingCode)) || (invInvoiceNo && note.includes(invInvoiceNo));
          });

          let receivedItems = [];

          if (matchedInstruments.length > 0 || matchedAccessories.length > 0) {
            const pianoItems = matchedInstruments.map((inst, idx) => {
              const rawIt = (inv.items || []).find((it) =>
                it.serialNo && inst.serialNumber &&
                String(it.serialNo).trim().toUpperCase() === String(inst.serialNumber).trim().toUpperCase()
              );
              const maker = rawIt?.maker || inst.model?.brand?.brandName || "";
              const modelNo = rawIt?.modelNo || inst.model?.modelName || "";
              const usedInstrument = rawIt?.usedInstrument || inst.instrumentType?.typeName || "UPRIGHT PIANO";
              const price = rawIt?.price != null ? Number(rawIt.price) : Math.round(Number(inst.purchasePrice || 0) / Number(inv.exchangeRate || 163.6902));
              return {
                ...(rawIt || {}),
                id: inst.instrumentId || `inst-${idx}`,
                inventoryNumber: inst.inventoryNumber,
                serialNo: inst.serialNumber || rawIt?.serialNo || "",
                usedInstrument,
                maker,
                modelNo,
                condition: getReceivingCondition(inst, parsedReceiving?.items || [], inv.items || []),
                price,
                quantity: 1,
                category: "PIANO",
                ...getReceivingLocation(inst, parsedReceiving?.items || [], inv.items || []),
                notes: inst.notes || "",
              };
            });

            const accessoryItems = matchedAccessories.map((acc, idx) => {
              const rawIt = (inv.items || []).find((it) =>
                ((typeof isBenchItem === "function" && isBenchItem(it)) || /bench|ghế/i.test(it?.usedInstrument || it?.type || it?.modelNo || ""))
              );
              return {
                ...(rawIt || {}),
                id: acc.accessoryId || `acc-${idx}`,
                inventoryNumber: acc.accessoryCode,
                serialNo: "",
                usedInstrument: acc.accessoryName || rawIt?.usedInstrument || "PIANO BENCH",
                maker: (/bench|ghế/i.test(acc.accessoryName || "") && acc.brand === "YAMAHA") ? "" : (acc.brand || rawIt?.maker || ""),
                modelNo: rawIt?.modelNo || "",
                condition: rawIt?.condition || "New",
                price: rawIt?.price != null ? Number(rawIt.price) : 0,
                quantity: Number(acc.stockQuantity || rawIt?.quantity || 1),
                category: "ACCESSORY",
                ...getReceivingLocation(acc, parsedReceiving?.items || [], inv.items || []),
                notes: acc.notes || "",
              };
            });

            receivedItems = [...pianoItems, ...accessoryItems];
          } else if (parsedReceiving?.items && Array.isArray(parsedReceiving.items) && parsedReceiving.items.length > 0) {
            receivedItems = parsedReceiving.items.filter((it) => it.locationId != null);
            if (receivedItems.length === 0) {
              receivedItems = (inv.items || []).filter((it) => it.locationId != null);
            }
          } else {
            receivedItems = (inv.items || []).filter((it) => it.locationId != null);
          }

          const pCount = receivedItems.filter((it) => (it.category || detectItemCategory(it)) === "PIANO").reduce((s, it) => s + Number(it.quantity || 1), 0);
          const aCount = receivedItems.filter((it) => (it.category || detectItemCategory(it)) === "ACCESSORY").reduce((s, it) => s + Number(it.quantity || 1), 0);
          const spCount = receivedItems.filter((it) => (it.category || detectItemCategory(it)) === "SPARE_PART").reduce((s, it) => s + (Array.isArray(it.boxes) && it.boxes.length > 0 ? it.boxes.length : Number(it.boxCount || 1)), 0);

          return {
            ...(parsedReceiving || {}),
            receivingRecordId: parsedReceiving?.receivingRecordId || inv.receivingRecordId || Date.now(),
            receivingCode: inv.receivingCode || parsedReceiving?.receivingCode || `REC-${inv.invoiceNo}`,
            batchId: inv.invoiceId,
            batchCode: inv.contractNo || inv.invoiceNo,
            invoiceNo: inv.invoiceNo,
            contractNo: inv.contractNo,
            supplierName: inv.sellerName || "EPCO INC.",
            receivedDate: recCreationDate,
            status: "Completed",
            warehouseName: "PianoBeauty",
            totalUnits: receivedItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0),
            pianoCount: pCount,
            accessoryCount: aCount,
            sparePartCount: spCount,
            baseAmount: Number(inv.totalAmount || 0),
            finalTotalAmount: Number(inv.finalTotalAmount || inv.totalAmount || 0),
            finalTotalVnd: Number(inv.finalTotalVnd || Math.round(Number(inv.finalTotalAmount || inv.totalAmount || 0) * Number(inv.exchangeRate || 163.6902))),
            exchangeRate: Number(inv.exchangeRate || 165.0),
            shortageResolution: inv.shortageResolution || parsedReceiving?.shortageResolution || "deduct",
            shortageDeductedAmount: inv.shortageDeductedAmount != null ? Number(inv.shortageDeductedAmount) : (Number(inv.totalAmount || 0) - Number(inv.finalTotalAmount || 0)),
            items: receivedItems,
            notes: inv.notes || parsedReceiving?.notes || `Phiếu nhập kho từ Commercial Invoice ${inv.invoiceNo}`,
            createdAt: inv.receivingCreatedAt || inv.createdAt || new Date().toISOString(),
          };
        });

      // Quét các bản draft kiểm kê đang dở dang trong localStorage để hiển thị trong tab Phiếu nhập kho
      const draftReceivingRecords = [];
      try {
        const allInvoices = invoiceService.getAll() || [];
        Object.keys(localStorage).forEach((k) => {
          if (k.startsWith("pb_invoice_receiving_draft_v1:")) {
            const invIdentity = k.replace("pb_invoice_receiving_draft_v1:", "").trim();
            let draftData = null;
            try {
              draftData = JSON.parse(localStorage.getItem(k) || "null");
            } catch {}
            if (!draftData) return;
            const matchedInv = allInvoices.find(
              (inv) => String(inv.invoiceNo || inv.invoiceId || inv.id).trim() === invIdentity
            );
            if (matchedInv && matchedInv.status !== "Completed") {
              const allocatedCount = (draftData.items || []).filter((it) => it.locationId != null).length;
              const totalUnits = (matchedInv.items || []).reduce((sum, it) => sum + Number(it.quantity || 1), 0);
              const recCode = `REC-${matchedInv.invoiceNo || matchedInv.invoiceId || "INVOICE"}`;
              draftReceivingRecords.push({
                receivingRecordId: `DRAFT-${matchedInv.invoiceNo || matchedInv.invoiceId || invIdentity}`,
                receivingCode: recCode,
                batchId: matchedInv.invoiceId || matchedInv.id || null,
                batchCode: matchedInv.contractNo || matchedInv.invoiceNo || "—",
                sourceInvoiceId: matchedInv.invoiceId || matchedInv.id || null,
                invoiceNo: matchedInv.invoiceNo || "",
                contractNo: matchedInv.contractNo || "",
                supplierName: matchedInv.sellerName || "EPCO INC.",
                receivedDate: draftData.form?.receivedDate || new Date().toISOString().slice(0, 10),
                status: "Inspecting",
                warehouseName: "PianoBeauty",
                totalUnits,
                allocatedCount,
                notes: draftData.form?.notes || `Đang kiểm hàng từ Commercial Invoice ${matchedInv.invoiceNo || ""}`,
                items: draftData.items || [],
                createdAt: draftData.updatedAt || new Date().toISOString(),
                isDraft: true,
              });
            }
          }
        });
      } catch {}

      const sanitizedFullReceivingRecords = fullReceivingRecords.map((record) => {
        if (!record || !Array.isArray(record.items)) return record;
        return {
          ...record,
          items: record.items.map((it) => {
            if (/bench|ghế/i.test(it.usedInstrument || "") && it.maker === "YAMAHA") {
              return { ...it, maker: "" };
            }
            return it;
          }),
        };
      });
      const combinedReceivingRecords = deduplicateReceivingRecords([
        ...draftReceivingRecords,
        ...invoiceReceivingRecords,
        ...receivingItems,
        ...(Array.isArray(nextSparePartReceipts) ? nextSparePartReceipts.map(sparePartReceiptToReceivingRecord) : []),
      ]);
      setReceivingRecords(combinedReceivingRecords);
      setReceivingDetails(
        Object.fromEntries(
          [...sanitizedFullReceivingRecords, ...invoiceReceivingRecords, ...draftReceivingRecords]
            .filter(Boolean)
            .map((record) => [record.receivingRecordId, record])
        )
      );
      setDiscrepancyReports(safeDiscrepancies);
      setPurchaseProposals(safeProposals);
      setSpareParts(safeSpareParts);
      setPurchaseAccessories(warehouseAccessories);
      setBatches(safeBatches);
      setBatchDetails(Object.fromEntries(details.filter(Boolean).map((detail) => [detail.batchId, detail])));

      // Load active warehouse locations
      try {
        const nextLocations = await warehouseLocationService.getOptions().catch(() => []);
        const safeLocs = Array.isArray(nextLocations) ? nextLocations : (nextLocations?.items || []);
        setLocations(safeLocs);
      } catch (locErr) {
        console.warn("Could not load warehouse locations:", locErr);
      }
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

  const fetchInvoiceExchangeRate = async (dateStr) => {
    const requestId = ++invoiceExchangeRateRequestRef.current;
    setIsLoadingExchangeRate(true);
    // 1. Lấy tỷ giá trực tiếp từ Open Exchange Rates API
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/JPY");
      if (res.ok) {
        const data = await res.json();
        if (data?.rates?.VND) {
          const rate = Number(data.rates.VND);
          if (requestId === invoiceExchangeRateRequestRef.current) {
            setInvoiceExchangeRate(rate);
            setIsLoadingExchangeRate(false);
          }
          return rate;
        }
      }
    } catch (e) {
      console.warn("External exchange rate fetch error, trying backend:", e);
    }

    // 2. Dự phòng: Lấy từ backend API nếu có cấu hình
    try {
      let d = dateStr ? new Date(dateStr).toISOString().slice(0, 10) : "";
      if (!d || isNaN(new Date(d).getTime())) {
        d = new Date().toISOString().slice(0, 10);
      }
      const apiBase = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
      const res = await fetch(`${apiBase}/api/v1/invoices/exchange-rate?baseCur=JPY&targetCur=VND&date=${d}`);
      const contentType = res.headers.get("content-type") || "";
      if (res.ok && contentType.includes("application/json")) {
        const data = await res.json();
        if (data?.rate && Number(data.rate) > 0) {
          const r = Number(data.rate);
          if (requestId === invoiceExchangeRateRequestRef.current) {
            setInvoiceExchangeRate(r);
          }
          return r;
        }
      }
    } catch (err) {
      console.warn("Backend exchange rate fetch error, falling back:", err);
    } finally {
      if (requestId === invoiceExchangeRateRequestRef.current) {
        setIsLoadingExchangeRate(false);
      }
    }
    return 165.0;
  };

  const handleDeleteReceivingRecord = async (recordToDelete) => {
    if (!recordToDelete) return;
    const ok = await modal.confirm(
      `Bạn có chắc chắn muốn xóa phiếu kiểm kê "${recordToDelete.receivingCode}" này?`,
      "Xác nhận xóa phiếu",
      { variant: "danger", confirmText: "Xóa phiếu", cancelText: "Hủy" }
    );
    if (!ok) return;

    // Xóa bản nháp khỏi localStorage nếu có
    try {
      const keysToRemove = [
        recordToDelete.invoiceNo,
        recordToDelete.sourceInvoiceId,
        recordToDelete.batchId,
        String(recordToDelete.receivingRecordId || "").replace("DRAFT-", ""),
      ].filter(Boolean);
      keysToRemove.forEach((id) => {
        localStorage.removeItem(`pb_invoice_receiving_draft_v1:${id}`);
      });
    } catch {}

    setReceivingRecords((prev) =>
      prev.filter((r) => r.receivingRecordId !== recordToDelete.receivingRecordId)
    );
    setReceivingDetails((prev) => {
      const next = { ...prev };
      delete next[recordToDelete.receivingRecordId];
      return next;
    });

    setSuccessMessage(`Đã xóa phiếu kiểm kê ${recordToDelete.receivingCode}.`);
  };

  const handleCreateReceivingFromInvoice = async (inv) => {
    invoiceDraftReadyRef.current = false;
    setInvoiceForReceiving(inv);

    const invoiceIdentity = String(inv?.invoiceNo || inv?.invoiceId || inv?.id || "").trim();
    const sourceInvoiceId = inv?.invoiceId || inv?.id;
    // Chỉ dùng phiếu nhập THẬT trên server (mã bắt đầu bằng "RCV-"). Bản ghi
    // localStorage cũ là prototype đã bị bỏ — dùng nó sẽ khiến Owner không
    // bao giờ tới được màn hình phiếu nhập có nút "Xác nhận đủ số lượng thực tế".
    //
    // QUAN TRỌNG: phải tra cứu TRỰC TIẾP từ server chứ không dựa vào state
    // `receivingRecords`. State này được nạp bởi loadData() và có thể chưa
    // xong khi người dùng mở thẳng URL ?tab=invoice-receiving&invoice=...,
    // khiến Owner bị kẹt ở màn hình prototype (không có nút xác nhận).
    let serverRecords = [];
    try {
      const result = await receivingService.getAll({ page: 1, pageSize: 100 });
      serverRecords = Array.isArray(result?.items) ? result.items : (Array.isArray(result) ? result : []);
    } catch {
      serverRecords = receivingRecords;
    }

    const existingReceiving = [...serverRecords, ...receivingRecords].find((record) =>
      /^RCV-/.test(String(record.receivingCode || ""))
      && (String(record.invoiceNo || "") === invoiceIdentity
        || (sourceInvoiceId != null && String(record.sourceInvoiceId || "") === String(sourceInvoiceId)))
    );

    if (existingReceiving) {
      // Đã có phiếu nhập thật cho hóa đơn này → đi thẳng tới màn hình phiếu nhập.
      setIsInvoiceReceivingModalOpen(false);
      navigate(`/supplier-batch-management/receiving/${existingReceiving.receivingRecordId}`);
      return;
    }

    const now = new Date();
    const localToday = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);

    const invDate = inv?.invoiceDate || inv?.date || inv?.issueDate || localToday;
    // Load the rate independently so a late response cannot reopen this page
    // after the user has switched to another workflow tab.
    void fetchInvoiceExchangeRate(invDate);

    let savedDraft = null;
    const draftKey = getInvoiceDraftKey(inv);
    try {
      savedDraft = draftKey ? JSON.parse(localStorage.getItem(draftKey) || "null") : null;
    } catch {
      savedDraft = null;
    }

    const savedItems = new Map();
    const savedItemsBySerial = new Map();
    (savedDraft?.items || []).forEach((item) => {
      if (item.id) savedItems.set(String(item.id), item);
      if (item.no) savedItems.set(String(item.no), item);
      if (item.serialNo) {
        savedItemsBySerial.set(String(item.serialNo).trim().toUpperCase(), item);
      }
    });

    const items = (inv?.items || []).map((it, idx) => {
      const cat = detectItemCategory(it);
      const itemId = it.id || `inv_item_${idx + 1}`;
      const itemNo = it.no || idx + 1;
      const serialKey = it.serialNo ? String(it.serialNo).trim().toUpperCase() : "";
      const savedItem =
        savedItems.get(String(itemId)) ||
        savedItems.get(String(itemNo)) ||
        (serialKey ? savedItemsBySerial.get(serialKey) : null);

      return {
        id: itemId,
        no: itemNo,
        usedInstrument: it.usedInstrument || (cat === "ACCESSORY" ? "PIANO BENCH" : "UPRIGHT PIANO"),
        maker: (/bench|ghế/i.test(it.usedInstrument || "") && it.maker === "YAMAHA") ? "" : (it.maker || ""),
        modelNo: it.modelNo || "",
        serialNo: it.serialNo || "",
        year: it.year ?? null,
        origin: it.origin || "",
        quantity: Number(it.quantity || 1),
        condition: it.condition || "Used",
        price: Number(it.price || 0),
        category: cat,
        locationId: savedItem?.locationId || it.locationId || null,
        ...(Array.isArray(savedItem?.boxes) ? { boxes: savedItem.boxes } : (Array.isArray(it.boxes) ? { boxes: it.boxes } : {})),
      };
    });

    setInvoiceItemsWithLocation(items);
    setExtraItems(Array.isArray(savedDraft?.extraItems) ? savedDraft.extraItems : []);
    setIsAddingExtraItem(false);
    setExtraItemForm({
      category: "PIANO",
      usedInstrument: "UPRIGHT PIANO",
      maker: "YAMAHA",
      modelNo: "",
      serialNo: "",
      partCode: "",
      partCategory: "Búa đàn",
      boxCount: 1,
      quantityPerBox: 1,
      unit: "Cái",
      boxes: [],
      quantity: 1,
      price: 0,
      condition: "Used",
      locationId: "",
    });
    setItemSearchQuery(savedDraft?.itemSearchQuery || "");
    setModalPage(Number(savedDraft?.modalPage) || 1);
    setModalFilterTab(savedDraft?.modalFilterTab || "all");

    // Default to the category that has items
    const hasPianos = items.some((it) => it.category === "PIANO");
    const hasAccessories = items.some((it) => it.category === "ACCESSORY");
    if (hasPianos) {
      setActiveCategoryTab(savedDraft?.activeCategoryTab || "PIANO");
    } else if (hasAccessories) {
      setActiveCategoryTab(savedDraft?.activeCategoryTab || "ACCESSORY");
    } else {
      setActiveCategoryTab(savedDraft?.activeCategoryTab || "SPARE_PART");
    }

    setInvoiceReceivingForm(savedDraft?.form || {
      receivedDate: localToday,
      notes: `Nhập kho từ Commercial Invoice ${inv?.invoiceNo || ""} - Hợp đồng ${inv?.contractNo || ""}`,
      warehouseId: "PianoBeauty",
      containerName: `CTN-${inv?.invoiceNo || "NHAP"}`,
    });
    invoiceDraftReadyRef.current = true;

    setActiveTab("invoices");
    navigate(`?tab=invoice-receiving&invoice=${encodeURIComponent(inv?.invoiceNo || inv?.invoiceId || inv?.id || "")}`);
    setIsInvoiceReceivingModalOpen(true);
  };

  // Tự động lưu tiến độ phân bổ vị trí & thông tin phiếu vào LocalStorage
  useEffect(() => {
    if (!invoiceDraftReadyRef.current || !invoiceForReceiving) return;
    const draftKey = getInvoiceDraftKey(invoiceForReceiving);
    if (!draftKey) return;
    try {
      localStorage.setItem(
        draftKey,
        JSON.stringify({
          items: invoiceItemsWithLocation.map((item) => ({
            id: item.id,
            no: item.no,
            serialNo: item.serialNo,
            modelNo: item.modelNo,
            locationId: item.locationId || null,
            boxes: Array.isArray(item.boxes) ? item.boxes : undefined,
          })),
          extraItems,
          form: invoiceReceivingForm,
          activeCategoryTab,
          modalFilterTab,
          modalPage,
          itemSearchQuery,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch (err) {
      console.warn("Could not save invoice receiving draft to localStorage:", err);
    }
  }, [
    invoiceForReceiving,
    invoiceItemsWithLocation,
    extraItems,
    invoiceReceivingForm,
    activeCategoryTab,
    modalFilterTab,
    modalPage,
    itemSearchQuery,
    getInvoiceDraftKey,
  ]);

  useEffect(() => {
    if (!isInvoiceReceivingPage) return;
    const invoiceKey = new URLSearchParams(location.search).get("invoice");
    if (!invoiceKey) return;
    const currentIdentity = invoiceForReceiving?.invoiceNo || invoiceForReceiving?.invoiceId || invoiceForReceiving?.id;
    if (invoiceForReceiving && String(currentIdentity) === String(invoiceKey)) {
      return;
    }
    const invoice = (invoiceService.getAll() || []).find((item) =>
      String(item.invoiceNo || item.invoiceId || item.id) === String(invoiceKey)
    );
    if (invoice) {
      handleCreateReceivingFromInvoice(invoice);
    } else {
      setError("Không tìm thấy hóa đơn cần tạo phiếu nhập kho.");
      setInvoiceForReceiving(null);
      setIsInvoiceReceivingModalOpen(false);
      navigate("/supplier-batch-management?tab=invoices", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInvoiceReceivingPage, invoiceForReceiving, location.search]);

  const handleExitInvoiceReceiving = (targetTab = "invoices") => {
    // Keep the draft mounted until the URL changes; the location effect handles cleanup.
    navigate(`/supplier-batch-management?tab=${targetTab}`);
  };

  const openLinkedInvoiceDetail = (invoiceNo, sourceInvoiceId = null) => {
    const invoice = invoiceService.getAll().find((item) =>
      (invoiceNo && String(item.invoiceNo || "") === String(invoiceNo))
      || (sourceInvoiceId != null
        && String(item.invoiceId || item.id || "") === String(sourceInvoiceId))
    );

    if (!invoice) {
      setError(`Không tìm thấy hóa đơn ${invoiceNo || "liên kết"}.`);
      return;
    }

    setSelectedInvoiceToView(invoice);
    navigate("/supplier-batch-management?tab=invoices", { replace: true });
  };

  const handleItemLocationChange = (itemId, newLocId) => {
    setInvoiceItemsWithLocation((prev) => {
      const current = prev.find((it) => it.id === itemId || it.no === itemId);
      if (!current || !newLocId) {
        return prev.map((it) => (it.id === itemId || it.no === itemId ? { ...it, locationId: null } : it));
      }
      const cat = current.category || detectItemCategory(current);
      if (cat === "PIANO") {
        const location = availableLocationsList.find((loc) => Number(loc.locationId) === Number(newLocId));
        const alreadySelected = prev.some((it) => it !== current &&
          (it.category || detectItemCategory(it)) === "PIANO" && Number(it.locationId) === Number(newLocId));
        if (!location || !isEmptyInstrumentLocation(location) || alreadySelected) {
          modal.alert("Đàn mới và đàn cũ còn sử dụng được phải được xếp riêng, mỗi ô chỉ một cây đàn.", "Thông báo", { variant: "warning" });
          return prev;
        }
      }
      return prev.map((it) => (it === current ? { ...it, locationId: Number(newLocId) } : it));
    });
  };

  const saveReceivedAccessoriesToWarehouse = async (items, receivingCode, invoiceNo, rate = 165.0) => {
    const createdAccessories = [];
    const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (!it.locationId) continue;

      const randSeq = Math.floor(1000 + Math.random() * 9000);
      const accCode = it.inventoryNumber || `ACC-${dateCode}-${randSeq}-${i + 1}`;
      const originalPriceJpy = Number(it.price || 0);
      const priceVnd = Math.round(originalPriceJpy * rate);

      const payload = {
        accessoryCode: accCode,
        accessoryName: (it.usedInstrument || it.modelNo || "Piano Bench").trim(),
        category: "Ghế & Phụ kiện",
        brand: (/bench|ghế/i.test(it.usedInstrument || "") && it.maker === "YAMAHA") ? null : ((it.maker || "").trim() || null),
        unit: "Cái",
        stockQuantity: Number(it.quantity || 1),
        purchasePrice: priceVnd,
        unitPrice: Math.round(priceVnd * 1.2),
        locationId: Number(it.locationId),
        notes: `Nhập kho từ phiếu ${receivingCode} (Invoice: ${invoiceNo || ""} | Giá gốc: ¥${originalPriceJpy.toLocaleString()} JPY | Tỷ giá: ${rate})`,
      };

      try {
        const res = await accessoryService.create(payload);
        const savedAcc = res?.data || res;
        if (!savedAcc?.accessoryId) {
          throw new Error("API không trả về mã phụ kiện đã tạo");
        }
        createdAccessories.push(savedAcc);
        it.inventoryNumber = accCode;
        it.accessoryId = savedAcc?.accessoryId;
      } catch (err) {
        console.error("Lỗi khi lưu phụ kiện:", err);
        throw new Error(
          `Không thể lưu phụ kiện "${it.usedInstrument || it.modelNo || accCode}": ${apiErrorMessage(err, "Lỗi lưu kho")}`
        );
      }
    }

    return createdAccessories;
  };

  const saveReceivedSparePartsToWarehouse = async (items, receivingCode, invoiceNo, rate = 165.0) => {
    const createdParts = [];
    const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const randSeq = Math.floor(1000 + Math.random() * 9000);
      const basePartCode = it.partCode || it.inventoryNumber || `SP-${dateCode}-${randSeq}-${i + 1}`;
      const originalPriceJpy = Number(it.price || 0);
      const priceVnd = Math.round(originalPriceJpy * rate);

      if (Array.isArray(it.boxes) && it.boxes.length > 0) {
        // Lưu từng thùng vào kho theo đúng vị trí lưu kho của từng thùng
        for (let bIdx = 0; bIdx < it.boxes.length; bIdx++) {
          const b = it.boxes[bIdx];
          const boxLocId = Number(b.locationId || it.locationId || sparePartLocationsList[0]?.locationId);
          if (!boxLocId) continue;
          const boxCode = (b.boxCode || `${basePartCode}-${String(bIdx + 1).padStart(2, "0")}`).trim();
          const boxQty = Number(b.quantity || it.quantityPerBox || 1);

          if (b.sparePartId) {
            createdParts.push({ sparePartId: b.sparePartId, partCode: b.boxCode || boxCode });
            continue;
          }

          const payload = {
            partCode: boxCode,
            partName: `${(it.usedInstrument || it.modelNo || "Linh kiện đàn").trim()} (${boxCode})`,
            category: it.partCategory || "Linh kiện sửa chữa",
            unit: it.unit || "Cái",
            stockQuantity: boxQty,
            minStockThreshold: 5,
            unitPrice: priceVnd,
            locationId: boxLocId,
            description: `Nhập kho từ phiếu ${receivingCode} (Invoice: ${invoiceNo || ""}) | Mã linh kiện gốc: ${basePartCode} | Thùng #${b.boxIndex || bIdx + 1} (${boxQty} ${it.unit || "Cái"}) | Tỷ giá: ${rate}`,
          };

          try {
            const res = await sparePartService.create(payload);
            const savedPart = res?.data || res;
            if (savedPart && (savedPart.sparePartId || savedPart.partCode)) {
              createdParts.push(savedPart);
              b.sparePartId = savedPart.sparePartId;
              b.boxCode = savedPart.partCode || boxCode;
              it.sparePartId = it.sparePartId || savedPart.sparePartId;
            }
          } catch (err) {
            console.error("Lỗi khi lưu linh kiện từng thùng:", err);
            if (err?.response?.status === 409) {
              try {
                const existingList = await sparePartService.getAll({ search: boxCode });
                const matched = Array.isArray(existingList) && existingList.find((p) => p.partCode === boxCode);
                if (matched) {
                  createdParts.push(matched);
                  b.sparePartId = matched.sparePartId;
                  it.sparePartId = it.sparePartId || matched.sparePartId;
                  continue;
                }
              } catch (e2) {
                console.error("Không thể tìm linh kiện đã tồn tại:", e2);
              }
            }
            throw new Error(`Không thể lưu thùng linh kiện "${boxCode}": ${err?.response?.data?.error?.message || err?.message || "Lỗi lưu kho"}`);
          }
        }
        it.inventoryNumber = basePartCode;
      } else {
        if (it.sparePartId) {
          createdParts.push({ sparePartId: it.sparePartId, partCode: basePartCode });
          continue;
        }
        const targetLocId = Number(it.locationId || sparePartLocationsList[0]?.locationId);
        if (!targetLocId) continue;
        const payload = {
          partCode: basePartCode,
          partName: (it.usedInstrument || it.modelNo || "Linh kiện đàn").trim(),
          category: it.partCategory || "Linh kiện sửa chữa",
          unit: it.unit || "Cái",
          stockQuantity: Number(it.quantity || 1),
          minStockThreshold: 5,
          unitPrice: priceVnd,
          locationId: targetLocId,
          description: `Nhập kho từ phiếu ${receivingCode} (Invoice: ${invoiceNo || ""} | Giá gốc: ¥${originalPriceJpy.toLocaleString()} JPY | Tỷ giá: ${rate})`,
        };

        try {
          const res = await sparePartService.create(payload);
          const savedPart = res?.data || res;
          if (savedPart && (savedPart.sparePartId || savedPart.partCode)) {
            createdParts.push(savedPart);
            it.inventoryNumber = basePartCode;
            it.sparePartId = savedPart.sparePartId;
          }
        } catch (err) {
          console.error("Lỗi khi lưu linh kiện:", err);
          if (err?.response?.status === 409) {
            try {
              const existingList = await sparePartService.getAll({ search: basePartCode });
              const matched = Array.isArray(existingList) && existingList.find((p) => p.partCode === basePartCode);
              if (matched) {
                createdParts.push(matched);
                it.inventoryNumber = basePartCode;
                it.sparePartId = matched.sparePartId;
                continue;
              }
            } catch (e2) {
              console.error("Không thể tìm linh kiện đã tồn tại:", e2);
            }
          }
          throw new Error(`Không thể lưu linh kiện "${basePartCode}": ${err?.response?.data?.error?.message || err?.message || "Lỗi lưu kho"}`);
        }
      }
    }

    return createdParts;
  };

  /**
   * UC-57 — ánh xạ (maker, model) trên Commercial Invoice sang
   * (instrumentTypeId, modelId) trong master data.
   *
   * Ưu tiên model đã tồn tại và active khớp cả maker lẫn tên loại đàn; nếu
   * không có thì fallback sang model cùng tên ở bất kỳ maker nào (một số
   * invoice dùng viết tắt khác với brand trong hệ thống, ví dụ "KAWAI" vs
   * "Kawai"). Trả về Map khoá `${maker}|${model}`.
   */
  const resolveInvoiceModels = async (groups) => {
    const activeModels = models.filter((m) => m.isActive !== false);
    const activeTypes = types.filter((t) => t.isActive !== false);
    const resolved = new Map();

    for (const [, group] of groups) {
      const key = `${group.maker}|${group.modelNo}`;
      if (resolved.has(key)) continue;

      const maker = group.maker.trim().toLowerCase();
      const modelName = group.modelNo.trim().toLowerCase();
      const typeName = group.usedInstrument.trim().toLowerCase();

      const byType = activeTypes.find((t) => {
        const name = String(t.typeName || "").trim().toLowerCase();
        return name === typeName || (name && typeName && (name.includes(typeName) || typeName.includes(name)));
      });

      const candidates = activeModels.filter((m) =>
        String(m.modelName || "").trim().toLowerCase() === modelName);

      let matched = candidates.find((m) =>
        brands.find((b) => Number(b.brandId) === Number(m.brandId))
          ?.brandName?.trim().toLowerCase() === maker);
      if (!matched && byType) {
        matched = candidates.find((m) => Number(m.instrumentTypeId) === Number(byType.instrumentTypeId));
      }
      if (!matched) {
        matched = candidates.find((m) =>
          String(m.instrumentTypeId) === String(byType?.instrumentTypeId));
      }
      if (!matched) {
        matched = candidates[0];
      }

      if (matched) {
        resolved.set(key, {
          modelId: Number(matched.modelId),
          instrumentTypeId: Number(matched.instrumentTypeId),
          modelName: matched.modelName,
        });
      }
    }

    return resolved;
  };

  const saveReceivedInstrumentsToWarehouse = async (items, receivingCode, invoiceNo, rate = 165.0) => {
    const assignedItems = items.filter((item) => item.locationId);
    if (assignedItems.length === 0) return [];
    const masterData = await resolveReceivingMasterData(assignedItems, {
      brandService, instrumentTypeService, instrumentModelService,
    });
    setBrands(masterData.brands);
    setTypes(masterData.types);
    setModels(masterData.models);
    const createdInstruments = [];

    for (let i = 0; i < masterData.items.length; i++) {
      const { item: it, modelId, instrumentTypeId: typeId } = masterData.items[i];

      // 4. Sinh mã kiểm kê & serial duy nhất
      const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      const randSeq = Math.floor(1000 + Math.random() * 9000);
      const invNumber = it.inventoryNumber || `INS-${dateCode}-${randSeq}-${i + 1}`;
      const rawSerial = it.serialNo ? String(it.serialNo).trim() : `SN-${Date.now().toString().slice(-6)}-${i + 1}`;

      // Quy đổi giá từ JPY (Yên) sang VND theo tỷ giá ngày invoice
      const originalPriceJpy = Number(it.price || 0);
      const priceVnd = Math.round(originalPriceJpy * rate);

      const payload = {
        inventoryNumber: invNumber,
        instrumentTypeId: Number(typeId),
        modelId: Number(modelId),
        serialNumber: rawSerial,
        year: Number(it.year) || null,
        condition: ["New", "Unrepairable"].includes(it.condition) ? it.condition : "Used",
        purchasePrice: priceVnd,
        currentCostPrice: priceVnd,
        locationId: Number(it.locationId),
        notes: `Nhập kho từ phiếu ${receivingCode} (Invoice: ${invoiceNo || ""} | Giá gốc: ¥${originalPriceJpy.toLocaleString()} JPY | Tỷ giá: ${rate})`,
      };

      try {
        const res = await instrumentService.create(payload);
        const savedInst = res?.data || res;
        if (!savedInst?.instrumentId) {
          throw new Error("API không trả về mã đàn đã tạo");
        }
        createdInstruments.push(savedInst);
        it.inventoryNumber = invNumber;
        it.instrumentId = savedInst?.instrumentId;
      } catch (instErr) {
        const location = pianoAndAccessoryLocations.find(
          (entry) => Number(entry.locationId) === Number(it.locationId)
        );
        const itemName = [it.maker, it.modelNo].filter(Boolean).join(" ") || rawSerial;
        const locationName = location?.locationCode || location?.locationName || `#${it.locationId}`;

        // Chỉ sinh serial/mã kiểm kê khác khi API báo trùng dữ liệu (409).
        // Không retry lỗi 500 vì lần ghi đầu có thể đã commit trước khi một
        // truy vấn hậu xử lý thất bại, dẫn tới tạo trùng đàn.
        if (instErr?.response?.status !== 409) {
          throw new Error(
            `Không thể lưu đàn "${itemName}" vào vị trí ${locationName}: ${apiErrorMessage(instErr, "Lỗi lưu kho")}`
          );
        }
        console.warn("Lỗi lưu nhạc cụ ban đầu, thử với số serial biến thể:", instErr);
        try {
          payload.serialNumber = `${rawSerial}-${Math.floor(100 + Math.random() * 900)}`;
          payload.inventoryNumber = `INS-${dateCode}-${randSeq}-${i + 1}-R`;
          const retryRes = await instrumentService.create(payload);
          const savedRetry = retryRes?.data || retryRes;
          if (!savedRetry?.instrumentId) {
            throw new Error("API không trả về mã đàn đã tạo");
          }
          createdInstruments.push(savedRetry);
          it.inventoryNumber = payload.inventoryNumber;
          it.instrumentId = savedRetry?.instrumentId;
        } catch (retryErr) {
          console.error("Lỗi retry tạo nhạc cụ:", retryErr);
          throw new Error(
            `Không thể lưu đàn "${itemName}" vào vị trí ${locationName}: ${apiErrorMessage(retryErr, apiErrorMessage(instErr, "Lỗi lưu kho"))}`
          );
        }
      }
    }

    return createdInstruments;
  };

  /**
   * Xoá phiếu nhập vừa tạo dở khi quá trình ghi nhận dòng nhập thất bại.
   *
   * Bắt buộc: nếu không rollback, phiếu nhập sẽ bị bỏ rơi ở trạng thái Draft
   * với dữ liệu dang dở. Lần Owner tạo lại từ cùng Commercial Invoice sẽ gặp
   * 409 (serial trùng với các dòng đã ghi dở) và không bao giờ tới được bước
   * "Xác nhận đủ số lượng thực tế".
   */
  const rollbackReceivingRecord = async (receivingRecordId) => {
    if (!receivingRecordId) return;
    try {
      await receivingService.remove(receivingRecordId);
    } catch (rollbackError) {
      console.error("Không thể rollback phiếu nhập đã tạo dở:", rollbackError);
    }
  };

  const handleConfirmCreateInvoiceReceiving = async (resolutionType = "full") => {
    if (!invoiceForReceiving || isLoadingExchangeRate) return;

    const pianosToStore = [...invoiceItemsWithLocation, ...extraItems].filter((item) =>
      (item.category || detectItemCategory(item)) === "PIANO" && item.locationId
    );
    const exclusiveLocationIds = new Set();
    const invalidPianoAllocation = pianosToStore.some((item) => {
      const locationId = Number(item.locationId);
      const location = pianoAndAccessoryLocations.find((loc) => Number(loc.locationId) === locationId);
      const invalid = Number(item.quantity || 1) > 1 || !location || !isEmptyInstrumentLocation(location) ||
        exclusiveLocationIds.has(locationId);
      exclusiveLocationIds.add(locationId);
      return invalid;
    });
    if (invalidPianoAllocation) {
      await modal.alert("Đàn mới và đàn cũ còn sử dụng được phải lưu riêng, mỗi cây một ô trống. Dòng có nhiều đàn cần được tách để chọn từng ô.", "Thông báo", { variant: "warning" });
      return;
    }

    setIsSubmittingReceiving(true);
    try {
      const receivingCode = `REC-${invoiceForReceiving.invoiceNo}`;
      const recDate = invoiceReceivingForm.receivedDate || new Date().toISOString().split("T")[0];

      // Missing items: Chưa chọn vị trí = không có trong container (NCC giao thiếu)
      const missingItems = invoiceItemsWithLocation.filter((it) => !it.locationId);
      // Received original items from invoice (đã chọn vị trí)
      const receivedOriginalItems = invoiceItemsWithLocation.filter((it) => it.locationId);
      // All received items in warehouse = receivedOriginalItems + extraItems
      const allReceivedItems = [
        ...receivedOriginalItems,
        ...extraItems.map((ex, i) => ({
          ...ex,
          isExtra: true,
          no: `EX-${i + 1}`,
          source: "Ngoài container",
        })),
      ].map((item) => snapshotReceivingLocation(item, availableLocationsList));

      const baseAmount = baseTotalAmount;
      const shortageAmount = shortageTotalAmount;
      const extraAmount = extraTotalAmount;

      let finalTotal = baseAmount + extraAmount;
      let shortageDeducted = 0;
      let notes = invoiceReceivingForm.notes || "";

      if (resolutionType === "deduct") {
        shortageDeducted = shortageAmount;
        finalTotal = (baseAmount - shortageAmount) + extraAmount;
        const deductNote = `[Khấu trừ hàng thiếu] Nhà cung cấp giao thiếu ${missingItems.length} sản phẩm. Đã khấu trừ ¥${shortageAmount.toLocaleString()} vào tổng giá trị thực tế.`;
        notes = notes ? `${notes} | ${deductNote}` : deductNote;
      } else if (resolutionType === "compensation") {
        // Giữ nguyên tổng giá trị không trừ tiền sản phẩm còn thiếu
        finalTotal = baseAmount + extraAmount;
        const compNote = `[Chờ giao bù] Nhà cung cấp giao thiếu ${missingItems.length} sản phẩm (Trị giá: ¥${shortageAmount.toLocaleString()}). Chuyển sang lần nhập sau để giao bù.`;
        notes = notes ? `${notes} | ${compNote}` : compNote;
      }

      if (extraItems.length > 0) {
        const extraNote = `[Hàng ngoài container] Đã nhập thêm ${extraItems.length} sản phẩm ngoài container (Cộng thêm: ¥${extraAmount.toLocaleString()}).`;
        notes = notes ? `${notes} | ${extraNote}` : extraNote;
      }

      // Phân tách 3 nhóm hàng: Piano, Phụ kiện, Linh kiện
      const rawPianoItemsToSave = allReceivedItems.filter(
        (it) => (it.category || detectItemCategory(it)) === "PIANO"
      );
      // Mở rộng đàn Piano nếu có số lượng > 1 để lưu từng cây riêng biệt vào bảng Instruments
      const pianoItemsToSave = [];
      rawPianoItemsToSave.forEach((it) => {
        const q = Math.max(1, Number(it.quantity || 1));
        if (q > 1) {
          for (let step = 1; step <= q; step++) {
            pianoItemsToSave.push({
              ...it,
              quantity: 1,
              serialNo: it.serialNo && it.serialNo !== "—" && it.serialNo !== "Chưa có" ? `${it.serialNo}-${step}` : "",
            });
          }
        } else {
          pianoItemsToSave.push(it);
        }
      });
      const accessoryItemsToSave = allReceivedItems.filter(
        (it) => (it.category || detectItemCategory(it)) === "ACCESSORY"
      );
      const sparePartItemsToSave = allReceivedItems.filter(
        (it) => (it.category || detectItemCategory(it)) === "SPARE_PART"
      );

      // UC-57/UC-58A: tạo phiếu nhập THẬT trên server. Đàn
      // CHƯA vào kho — nhân viên kho chưa materialize cho đến khi
      // nhân viên kho hoàn thành phiếu xếp kho.

      // 1. Gom đàn theo (loại, model) để gom thành dòng nhập.
      //    Mỗi dòng dùng 1 container + N đàn (mỗi đàn
      //    1 ô lưu kho, đúng đản trong container).
      const containerName = (invoiceReceivingForm.containerName || `CTN-${invoiceForReceiving.invoiceNo || "NHAP"}`).trim();
      const quantityGroups = new Map();
      pianoItemsToSave.forEach((it) => {
        const modelKey = `${it.maker || ""}|${it.modelNo || ""}|${it.usedInstrument || ""}`;
        if (!quantityGroups.has(modelKey)) {
          quantityGroups.set(modelKey, {
            maker: (it.maker || "").trim(),
            modelNo: (it.modelNo || "").trim(),
            usedInstrument: (it.usedInstrument || "").trim(),
            price: Number(it.price || 0),
            year: it.year ?? null,
            origin: it.origin || "",
            items: [],
          });
        }
        quantityGroups.get(modelKey).items.push(it);
      });

      const usedSerials = new Set();
      const buildSerial = (it, index) => {
        const raw = String(it.serialNo || "").trim();
        const isBlank = !raw || raw === "\u2014" || raw === "-" || raw === "?" || raw.toLowerCase() === "chưa có";
        let serial = isBlank
          ? `SN-${String(invoiceForReceiving.invoiceNo || "NHAP").replace(/[^A-Za-z0-9]/g, "")}-${String(it.no || index + 1).padStart(3, "0")}`
          : raw;
        let suffix = 1;
        while (usedSerials.has(serial.toUpperCase())) {
          suffix += 1;
          serial = `${serial}-${suffix}`;
        }
        usedSerials.add(serial.toUpperCase());
        return serial;
      };

      // 2. Chuẩn bị payload cho từng nhóm cụ thể theo (loại, model).
      const resolvedModels = await resolveInvoiceModels(quantityGroups);
      const preparedGroups = [];
      for (const [, group] of quantityGroups) {
        const resolved = resolvedModels.get(`${group.maker}|${group.modelNo}`);
        if (!resolved) {
          throw new Error(
            `Không tìm thấy model "${group.maker} ${group.modelNo}" (${group.usedInstrument}) trong danh mục master data.`
          );
        }
        const priceVnd = Math.round(Number(group.price || 0) * invoiceExchangeRate);
        preparedGroups.push({
          instrumentTypeId: resolved.instrumentTypeId,
          modelId: resolved.modelId,
          instrumentName: group.usedInstrument || resolved.modelName || `${group.maker} ${group.modelNo}`.trim(),
          modelName: resolved.modelName,
          containerName,
          quantity: group.items.length,
          purchaseUnitPrice: priceVnd,
          items: group.items.map((it, index) => ({
            serialNumber: buildSerial(it, index),
            locationId: it.locationId ? Number(it.locationId) : null,
            year: it.year ? Number(it.year) : null,
            origin: it.origin || null,
            condition: it.condition || "Used",
            isRepairable: null,
          })),
        });
      }

      // 3. Tạo header phiếu nhập trên server (gắn Commercial Invoice).
      const createdReceiving = await receivingService.create({
        invoiceNo: invoiceForReceiving.invoiceNo || null,
        contractNo: invoiceForReceiving.contractNo || null,
        notes: notes || null,
        receivedDate: recDate,
      });

      const serverReceivingId = createdReceiving?.receivingRecordId;
      if (!serverReceivingId) {
        throw new Error("Không tạo được phiếu nhập trên hệ thống.");
      }
      const serverReceivingCode = createdReceiving.receivingCode || receivingCode;

      // 4. Thêm từng dòng nhập (nhạc cụ) kèm ô lưu kho đích.
      //    Dòng nào lỗi (ví dụ serial trùng với đàn đã có trong kho) thì phải
      //    ROLLBACK toàn bộ phiếu nhập, nếu không phiếu sẽ bị bỏ rơi ở trạng
      //    thái Draft với dữ liệu dang dở và lần tạo lại sẽ tiếp tục lỗi 409.
      for (const group of preparedGroups) {
        try {
          await receivingService.addQuantityEntry(serverReceivingId, {
            batchItemId: null,
            instrumentTypeId: group.instrumentTypeId,
            modelId: group.modelId,
            instrumentName: group.instrumentName,
            containerName: group.containerName,
            quantity: group.quantity,
            locationId: group.items[0]?.locationId ?? null,
            condition: "Used",
            purchaseUnitPrice: group.purchaseUnitPrice,
            notes: `Nhập từ Commercial Invoice ${invoiceForReceiving.invoiceNo || ""}`,
            items: group.items.map((item) => ({
              serialNumber: item.serialNumber,
              locationId: item.locationId,
              year: item.year,
              origin: item.origin,
              condition: item.condition,
              isRepairable: item.isRepairable,
            })),
          });
        } catch (entryError) {
          // Rollback: xoá phiếu nhập vừa tạo (kèm các dòng nhập đã ghi trước đó).
          await rollbackReceivingRecord(serverReceivingId);
          throw entryError;
        }
      }

      // 5. Lưu Phụ kiện vào bảng Accessories với giá quy đổi VNĐ
      const createdAccessories = await saveReceivedAccessoriesToWarehouse(
        accessoryItemsToSave,
        serverReceivingCode,
        invoiceForReceiving.invoiceNo,
        invoiceExchangeRate
      );

      // 6. Lưu Linh kiện vào bảng SpareParts với giá quy đổi VNĐ
      const createdSpareParts = await saveReceivedSparePartsToWarehouse(
        sparePartItemsToSave,
        serverReceivingCode,
        invoiceForReceiving.invoiceNo,
        invoiceExchangeRate
      );

      const finalTotalVnd = Math.round(finalTotal * invoiceExchangeRate);

      // 7. Cập nhật Invoice: chuyển sang "Chờ nhập kho", gắn phiếu nhập.
      const invoicePatch = {
        status: "AwaitingReceiving",
        receivingRecordId: serverReceivingId,
        receivingCode: serverReceivingCode,
        finalTotalAmount: finalTotal,
        finalTotalVnd,
        exchangeRate: invoiceExchangeRate,
        shortageResolution: resolutionType,
        compensationStatus: resolutionType === "compensation" ? "PendingCompensation" : "None",
        pendingCompensationItems: resolutionType === "compensation" ? missingItems : [],
        compensationNote: resolutionType === "compensation" ? `Chờ giao bù ${missingItems.length} sản phẩm ở đợt nhập sau` : (resolutionType === "deduct" ? `Đã khấu trừ ¥${shortageAmount.toLocaleString()}` : ""),
        extraItemsCount: extraItems.length,
      };

      await invoiceService.update(invoiceForReceiving.invoiceId || invoiceForReceiving.invoiceNo, invoicePatch);
      await invoiceService.updateStatus(invoiceForReceiving.invoiceId || invoiceForReceiving.invoiceNo, "AwaitingReceiving");

      await loadData();
      const completedDraftKey = getInvoiceDraftKey(invoiceForReceiving);
      if (completedDraftKey) {
        try {
          localStorage.removeItem(completedDraftKey);
        } catch {}
      }
      invoiceDraftReadyRef.current = false;
      setIsInvoiceReceivingModalOpen(false);

      let msg = `Đã tạo phiếu nhập "${serverReceivingCode}" với ${pianoItemsToSave.length} cây đàn, ${createdAccessories.length} phụ kiện và ${createdSpareParts.length} linh kiện. (Tỷ giá: 1 JPY ≈ ${invoiceExchangeRate.toLocaleString()} VNĐ).`;
      if (resolutionType === "compensation") {
        msg += ` Ghi nhận thiếu ${missingItems.length} sản phẩm chờ NCC giao bù lần nhập sau (Tổng giá trị giữ nguyên: ¥${finalTotal.toLocaleString()}).`;
      } else if (resolutionType === "deduct") {
        msg += ` Đã khấu trừ ¥${shortageAmount.toLocaleString()} do thiếu ${missingItems.length} sản phẩm (Tổng thực tế: ¥${finalTotal.toLocaleString()}).`;
      }
      if (extraItems.length > 0) {
        msg += ` Đã thêm ${extraItems.length} sản phẩm ngoài container (+¥${extraAmount.toLocaleString()}).`;
      }
      msg += ` Hàng chưa vào kho — bấm "Xác nhận đủ số lượng thực tế" để chuyển phiếu sang "Chờ xếp kho".`;
      setSuccessMessage(msg);

      // 8. Đi thẳng tới màn hình phiếu nhập (để Owner bấm
      //    "Xác nhận đủ số lượng thực tế" và "Gửi yêu cầu sắp xếp").
      navigate(`/supplier-batch-management/receiving/${serverReceivingId}`);
    } catch (err) {
      console.error("Error creating receiving record:", err);
      // apiErrorMessage bóc lỗi từ body backend ({ error: { message } }) để hiện
      // đúng nguyên nhân (ví dụ "Số serial '...' đã tồn tại trong kho hàng")
      // thay vì chuỗi khô "Request failed with status code 409".
      setError("Có lỗi khi tạo phiếu nhập kho: " + apiErrorMessage(err, err?.message || ""));
    } finally {
      setIsSubmittingReceiving(false);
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
    const existing = receivingRecords.find((r) => String(r.receivingRecordId) === String(receivingRecordId))
      || (invoiceService.getAll() || []).find((i) => String(i.receivingRecordId) === String(receivingRecordId));
    if (existing?.items) {
      setReceivingDetails((current) => ({ ...current, [receivingRecordId]: existing }));
      setSelectedReceivingId(receivingRecordId);
      setQuantityEntryDrafts({});
      setUnexpectedItemDraft({ instrumentTypeId: "", modelId: "", instrumentName: "", containerName: "", quantity: "", notes: "" });
      setIsReceivingDetailOpen(true);
      navigate(`?tab=receiving&receivingId=${encodeURIComponent(receivingRecordId)}`);
      return;
    }

    setLoading(true); setError("");
    try {
      const detail = await receivingService.getById(receivingRecordId);
      if (detail) {
        setReceivingDetails((current) => ({ ...current, [receivingRecordId]: detail }));
        setSelectedReceivingId(receivingRecordId);
        setQuantityEntryDrafts({});
        setUnexpectedItemDraft({ instrumentTypeId: "", modelId: "", instrumentName: "", containerName: "", quantity: "", notes: "" });
        setIsReceivingDetailOpen(true);
        navigate(`?tab=receiving&receivingId=${encodeURIComponent(receivingRecordId)}`);
      }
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
      setSuccessMessage(`Đã xác nhận đủ số lượng thực tế cho ${detail.receivingCode}. Phiếu chuyển sang "Chờ xếp kho" — đàn chỉ vào kho sau khi nhân viên kho hoàn thành phiếu xếp kho.`);
      setIsReceivingDetailOpen(false);
      setSelectedReceivingId(null);
      navigate("?tab=receiving", { replace: true });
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
    const confirmed = await modal.confirm({ title: "Gửi đơn hàng", message: "Bạn có chắc chắn muốn gửi đơn hàng này đến nhà cung cấp? Trạng thái sẽ chuyển sang 'Đang giao'.", variant: "primary", confirmText: "Gửi đơn hàng" });
    if (!confirmed) return;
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
    const confirmed = await modal.confirm({ title: "Hủy đơn hàng", message: "Bạn có chắc chắn muốn hủy đơn hàng này? Trạng thái sẽ chuyển sang 'Hủy bỏ'.", variant: "danger", confirmText: "Hủy đơn hàng" });
    if (!confirmed) return;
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
  // Danh sách sản phẩm thực tế nhập kho
  const actualReceivingItems = (selectedReceivingDetail?.items || []).filter((item) => {
    if (selectedReceivingDetail?.status === "Completed") {
      return item.locationId != null || Boolean(item.inventoryNumber || item.instrumentId || item.accessoryId);
    }
    return true;
  });

  // UC-58A — Phiếu xếp kho.
  // Danh sách dòng nhạc cụ dùng cho panel inline "Tạo phiếu xếp kho"; việc chọn
  // nhân viên kho và giao việc do <PlacementTaskRequestPanel /> đảm nhiệm.
  // Chỉ hiện panel cho phiếu nhập lưu trên server (phiếu local của luồng hóa đơn
  // không có dòng nhạc cụ/vị trí đích nên không tạo được phiếu xếp kho).
  const placementInstruments = useMemo(
    () => (selectedReceivingDetail?.instruments || []).filter((inst) => !inst?.isSparePart),
    [selectedReceivingDetail],
  );
  const filteredReceivingDetailItems = actualReceivingItems.filter((item) => {
    if (detailFilterCategoryTab === "all") return true;
    return (item.category || detectItemCategory(item)) === detailFilterCategoryTab;
  });
  const detailItemsTotalPages = Math.max(1, Math.ceil(filteredReceivingDetailItems.length / DETAIL_ITEMS_PAGE_SIZE));
  const detailItemsSafePage = Math.min(detailItemsPage, detailItemsTotalPages);
  const paginatedReceivingDetailItems = filteredReceivingDetailItems.slice(
    (detailItemsSafePage - 1) * DETAIL_ITEMS_PAGE_SIZE,
    detailItemsSafePage * DETAIL_ITEMS_PAGE_SIZE,
  );
  const receivingIsMatched = Boolean(selectedReceivingDetail?.quantityComparisons?.length)
    && selectedReceivingDetail.quantityComparisons.every((item) => item.status === "Matched");
  const unexpectedModels = models.filter((model) => Number(model.instrumentTypeId) === Number(unexpectedItemDraft.instrumentTypeId));
  const knownReceivingNames = [...new Set([
    ...purchaseProposals.flatMap((proposal) => proposal.items || []).map((item) => item.instrumentName),
    ...Object.values(batchDetails).flatMap((batch) => batch.batchItems || []).map((item) => item.instrumentName),
  ].filter(Boolean))];
  const formatDate = (value) => formatDateTime(value, "-");

  // Ngày nhận là ngày tạo phiếu nhập kho chứ không phải ngày trên Invoice
  const getRecordReceivedDate = (record) => {
    if (!record) return "-";
    if (record.receivedDate && record.receivedDate !== record.invoiceDate) {
      return formatDate(record.receivedDate);
    }
    return formatDate(record.receivingCreatedAt || record.createdAt || record.createdDate || record.receivedDate || new Date());
  };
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
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <b style={{ color: '#7c3aed' }}>{record.receivingCode}</b>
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
                {record.invoiceNo && (
                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                    Invoice: <strong style={{ color: "#334155" }}>{record.invoiceNo}</strong>
                  </div>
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
          <td>
            <div style={{ fontWeight: 600, color: "#0f172a" }}>{record.supplierName || "EPCO INC."}</div>
            {record.contractNo && (
              <div style={{ fontSize: "11px", color: "#64748b" }}>
                HĐ: <span style={{ color: "#2563eb" }}>{record.contractNo}</span>
              </div>
            )}
          </td>
          <td>{getRecordReceivedDate(record)}</td>
          <td><span className={`sbm-badge ${getReceivingStatusBadgeClass(record.status)}`}>{formatReceivingStatus(record.status)}</span></td>
          <td style={{ textAlign: "center", fontWeight: 700, color: "#0f172a" }}>
            <span style={{ whiteSpace: "nowrap" }}>
              {formatReceivingQuantity(record)}
            </span>
          </td>
          <td style={{ textAlign: "center" }}>
            <button
              type="button"
              className={`sbm-btn sbm-table-btn ${record.status === "Inspecting" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
              onClick={() => {
                if (record.isSparePartPurchase) {
                  setSelectedPurchaseReceipt(record.purchaseReceipt);
                  setIsPurchaseReceivingOpen(true);
                  return;
                }
                if (record.status === "Inspecting" && record.invoiceNo) {
                  const invoice = invoiceService.getAll().find((item) =>
                    String(item.invoiceNo || "") === String(record.invoiceNo)
                    || (record.sourceInvoiceId != null
                      && String(item.invoiceId || item.id || "") === String(record.sourceInvoiceId))
                  );

                  if (invoice) {
                    handleCreateReceivingFromInvoice(invoice);
                  } else {
                    setError(`Không tìm thấy hóa đơn ${record.invoiceNo} để tiếp tục kiểm kê hàng.`);
                  }
                  return;
                }

                if (record.items) {
                  setSelectedReceivingId(record.receivingRecordId);
                  setReceivingDetails((cur) => ({ ...cur, [record.receivingRecordId]: record }));
                  setIsReceivingDetailOpen(true);
                  navigate(`?tab=receiving&receivingId=${encodeURIComponent(record.receivingRecordId)}`);
                } else {
                  openReceivingDetail(record.receivingRecordId);
                }
              }}
            >
              {record.status === "Inspecting" ? "Tiếp tục kiểm kê" : "Xem chi tiết"}
            </button>
            {record.status === "Inspecting" && (
              <button
                type="button"
                className="sbm-btn sbm-table-btn"
                style={{
                  color: "#dc2626",
                  borderColor: "#fecaca",
                  background: "#fef2f2",
                  marginLeft: "4px",
                  padding: "4px 8px",
                  fontSize: "12px",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteReceivingRecord(record);
                }}
                title="Xóa phiếu kiểm kê này"
              >
                <Trash2 size={13} />
              </button>
            )}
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
      <main className="personnel-main sbm-main-wrapper">
        <Header />

        {/* Floating Toast Notifications */}
        {(successMessage || error) && createPortal(
          <div className="sc-toast-container" role="region" aria-live="polite">
            {successMessage && (
              <div className="sbm-alert sc-modern-alert sc-alert-success" role="alert">
                <div className="sc-alert-icon-box">
                  <CheckCircle2 size={22} />
                </div>
                <div className="sc-alert-content">
                  <div className="sc-alert-header">
                    <span className="sc-alert-title">Thao tác thành công</span>
                    <span className="sc-alert-badge">Hoàn tất</span>
                  </div>
                  <div className="sc-alert-body">{successMessage}</div>
                </div>
                <button
                  type="button"
                  className="sc-alert-close-btn"
                  title="Đóng thông báo"
                  onClick={() => setSuccessMessage("")}
                >
                  <X size={16} />
                </button>
                <div className="sc-alert-progress" key={successMessage} />
              </div>
            )}

            {error && (
              <div className="sbm-alert sc-modern-alert sc-alert-error" role="alert">
                <div className="sc-alert-icon-box">
                  <XCircle size={22} />
                </div>
                <div className="sc-alert-content">
                  <div className="sc-alert-header">
                    <span className="sc-alert-title">Đã xảy ra lỗi</span>
                    <span className="sc-alert-badge">Lỗi</span>
                  </div>
                  <div className="sc-alert-body">{error}</div>
                </div>
                <button
                  type="button"
                  className="sc-alert-close-btn"
                  title="Đóng thông báo"
                  onClick={() => setError("")}
                >
                  <X size={16} />
                </button>
                <div className="sc-alert-progress" key={error} />
              </div>
            )}
          </div>,
          document.body
        )}


        <div className="sbm-container sbm-list-page" style={{ display: (isInvoiceReceivingPage || isReceivingDetailOpen) ? "none" : undefined }}>
          {loading && <p>Đang tải dữ liệu...</p>}
          
          <div className="sbm-header">
            <div>
              <h1 className="sbm-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <Building2 size={28} style={{ color: "#8f55d9" }} />
                Quản Lý Đơn Đặt Hàng &amp; Nhập Kho
              </h1>
            </div>
            <div className="sbm-header-actions" />
          </div>

          {activeTab !== "contracts" && activeTab !== "invoices" && activeTab !== "orders" && activeTab !== "placement-tasks" && (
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
                        : "Tìm kiếm mã phiếu nhập kho, mã PO, nhà cung cấp..."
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
                    {availableStatusOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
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


          </div>
          )}

          <div className="sbm-split-view" style={{ overflow: "visible" }}>
            {/* Step 2: Commercial Invoice Panel (Replaces Đơn nhập hàng) */}
            {(activeTab === "invoices" || activeTab === "orders") && (
              <div className="sbm-panel" style={{ flex: 1, border: "none", background: "transparent", boxShadow: "none", padding: 0, overflow: "visible" }}>
                <InvoiceManagement
                  key={`invoice-management-${workflowResetVersion}`}
                  receivingRecords={receivingRecords}
                  initialContractForImport={selectedContractForInvoice}
                  initialInvoiceToView={selectedInvoiceToView}
                  onImportComplete={() => {
                    setInvoiceCount(invoiceService.getAll().length);
                  }}
                  onOpenReconciliation={(contract) =>
                    navigate(`?tab=contract-reconciliation&contract=${encodeURIComponent(contract.contractNo || contract.contractId)}`)
                  }
                  onSelectReceiving={(inv) => {
                    setSelectedInvoiceToView(null);
                    handleCreateReceivingFromInvoice(inv);
                  }}
                  onOpenReceivingRecord={(record, invoice) => {
                    setSelectedInvoiceToView(null);
                    if (record.status === "Inspecting") {
                      handleCreateReceivingFromInvoice(invoice);
                      return;
                    }
                    setActiveTab("receiving");
                    setSelectedReceivingId(record.receivingRecordId);
                    setReceivingDetails((current) => ({
                      ...current,
                      [record.receivingRecordId]: record,
                    }));
                    setIsReceivingDetailOpen(true);
                    navigate(`?tab=receiving&receivingId=${encodeURIComponent(record.receivingRecordId)}`);
                  }}
                />
              </div>
            )}

            {/* Sales Contract Panel */}
            {activeTab === "contracts" && (
              <div className="sbm-panel" style={{ flex: 1, border: "none", background: "transparent", boxShadow: "none", padding: 0, overflow: "visible" }}>
                <SalesContractManagement
                  key={`sales-contract-management-${workflowResetVersion}`}
                  suppliers={suppliers}
                  warehouses={warehouses}
                  brands={brands}
                  types={types}
                  models={models}
                  receivingRecords={receivingRecords}
                  reconciliationContractNo={reconciliationContractNo}
                  onOpenReconciliation={(contract) => navigate(`?tab=contract-reconciliation&contract=${encodeURIComponent(contract.contractNo || contract.contractId)}`)}
                  onCloseReconciliation={() => navigate("?tab=contracts")}
                  onSupplierAdded={(newSup) => {
                    if (newSup) {
                      setSuppliers((prev) => {
                        const exists = prev.some(
                          (s) => s.supplierId === newSup.supplierId ||
                                 s.supplierName?.trim().toLowerCase() === newSup.supplierName?.trim().toLowerCase()
                        );
                        if (exists) return prev;
                        return [...prev, newSup];
                      });
                      loadData();
                    }
                  }}
                  onConvertToBatchSuccess={() => {
                    loadData();
                    setActiveTab("invoices");
                    setInvoiceCount(invoiceService.getAll().length);
                    navigate("?tab=invoices", { replace: true });
                  }}
                  onInvoiceImported={() => {
                    setInvoiceCount(invoiceService.getAll().length);
                  }}
                  onNavigateToInvoices={(contract, linkedInvoice) => {
                    setSelectedContractForInvoice(contract);
                    const invoice = linkedInvoice || invoiceService.getByContractNo(contract.contractNo)[0] || null;
                    setSelectedInvoiceToView(invoice);
                    setActiveTab("invoices");
                    setInvoiceCount(invoiceService.getAll().length);
                    navigate("?tab=invoices", { replace: true });
                  }}
                  onCreateReceiving={(invoice, existingRecord) => {
                    setSelectedInvoiceToView(null);
                    if (existingRecord && existingRecord.status !== "Inspecting") {
                      setActiveTab("receiving");
                      setSelectedReceivingId(existingRecord.receivingRecordId);
                      setReceivingDetails((current) => ({
                        ...current,
                        [existingRecord.receivingRecordId]: existingRecord,
                      }));
                      setIsReceivingDetailOpen(true);
                      navigate(`?tab=receiving&receivingId=${encodeURIComponent(existingRecord.receivingRecordId)}`);
                      return;
                    }
                    handleCreateReceivingFromInvoice(invoice);
                  }}
                />
              </div>
            )}

            {/* UC-58A: Danh sách phiếu xếp kho (server-backed warehouse placement tasks) */}
            {activeTab === "placement-tasks" && (
              <div className="sbm-panel" style={{ flex: 1, border: "none", background: "transparent", boxShadow: "none", padding: 0, overflow: "visible" }}>
                <PlacementTaskManagement />
              </div>
            )}

            {/* Step 3: Receiving Records Panel (Quản lý nhập hàng) */}
            {activeTab === "receiving" && (
              <div className="sbm-panel sbm-receiving-list-panel" style={{ flex: 1 }}>
                <div className="sbm-panel-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div className="sbm-panel-title">
                    <Archive color="#7c3aed" size={20} />
                    <span>Phiếu nhập kho</span>
                  </div>
                  {["BUSINESS_OWNER", "OWNER"].includes(currentRole) && (
                    <button type="button" className="sbm-btn sbm-btn-primary" onClick={() => { setSelectedPurchaseReceipt(null); setIsPurchaseReceivingOpen(true); }}>
                      <Package size={16} /> Tạo phiếu nhập linh kiện & phụ kiện
                    </button>
                  )}
                </div>
                <div className="sbm-table-wrapper">
                  <table className="sbm-table">
                    <thead>
                      <tr>
                        <th>STT</th>
                        <th>Mã Phiếu Nhập</th>
                        <th>Nhà Cung Cấp</th>
                        <th>Ngày Nhận</th>
                        <th>Trạng Thái</th>
                        <th style={{ textAlign: "center" }}>Số Lượng</th>
                                                <th style={{ textAlign: "center" }}>Thao Tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedList.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="sbm-empty-cell">
                            {hasActiveFilter ? "Không tìm thấy phiếu nhập kho nào phù hợp với bộ lọc." : "Chưa có phiếu nhập kho nào."}
                          </td>
                        </tr>
                      ) : (
                        paginatedList.map((record, index) =>
                          renderReceivingTree(record, 0, (currentPage - 1) * PAGE_SIZE + index + 1)
                        )
                      )}
                    </tbody>
                  </table>
                </div>

                {totalPages > 1 && (
                  <div className="sbm-pagination-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px' }}>
                    <span>Hiển thị trang {currentPage} / {totalPages} ({currentList.length} phiếu nhập)</span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={currentPage <= 1} onClick={() => setCurrentPage((p) => p - 1)}>Trang trước</button>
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
                      <button type="button" className="sbm-btn sbm-btn-outline sbm-btn-sm" disabled={currentPage >= totalPages} onClick={() => setCurrentPage((p) => p + 1)}>Trang sau</button>
                    </div>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
      </main>

      {/* Purchase Order Detail Modal */}
      {isPurchaseReceivingOpen && (
        <SparePartPurchaseReceiving key={selectedPurchaseReceipt?.id || "create"} parts={groupSpareParts(spareParts)} accessories={purchaseAccessories} locations={availableLocationsList}
          initialReceipt={selectedPurchaseReceipt}
          onClose={() => { setIsPurchaseReceivingOpen(false); setSelectedPurchaseReceipt(null); }}
          onCompleted={async (receipt) => {
            setSuccessMessage(`Đã hoàn tất phiếu nhập linh kiện/phụ kiện ${receipt.receiptCode}.`);
            await loadData();
          }} />
      )}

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


      {/* ================= MODAL TẠO PHIẾU NHẬP KHO & CHỌN VỊ TRÍ TẤT CẢ SẢN PHẨM ================= */}
      {isInvoiceReceivingPage && isInvoiceReceivingModalOpen && invoiceForReceiving && (
        <div
          className="sbm-invoice-receiving-page"
          style={{ padding: "24px", width: "100%", boxSizing: "border-box" }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", flexWrap: "wrap", gap: "10px" }}>
            <nav className="workflow-breadcrumb" aria-label="Breadcrumb" style={{ margin: 0 }}>
              <button
                type="button"
                onClick={() => handleExitInvoiceReceiving("contracts")}
                title="Chuyển về màn hình Sales Contract"
              >
                1. Sales Contract
              </button>
              <ChevronRight size={14} />
              <button
                type="button"
                onClick={() => handleExitInvoiceReceiving("invoices")}
                title="Chuyển về màn hình Commercial Invoice"
              >
                2. Commercial Invoice ({invoiceForReceiving.invoiceNo})
              </button>
              <ChevronRight size={14} />
              <button
                type="button"
                onClick={() => handleExitInvoiceReceiving("receiving")}
                title="Chuyển về Phiếu nhập kho"
              >
                3. Phiếu nhập kho
              </button>
              <ChevronRight size={14} />
              <span style={{ fontWeight: 700, color: "#1e293b" }}>Kiểm kê &amp; Vị trí</span>
            </nav>

            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                onClick={() => handleExitInvoiceReceiving("contracts")}
                style={{ background: "#fff", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
              >
                <FileText size={14} /> Sales Contract
              </button>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                onClick={() => handleExitInvoiceReceiving("invoices")}
                style={{ background: "#fff", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
              >
                <Receipt size={14} /> Commercial Invoice
              </button>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                onClick={() => handleExitInvoiceReceiving("receiving")}
                style={{ background: "#fff", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "5px", cursor: "pointer" }}
              >
                <Warehouse size={14} /> Phiếu nhập kho
              </button>
            </div>
          </div>
          <div
            className="receive-modal sbm-invoice-receiving-card"
            style={{
              width: "100%",
              maxWidth: "none",
              maxHeight: "none",
              height: "auto",
              display: "flex",
              flexDirection: "column",
              borderRadius: "16px",
              boxShadow: "0 25px 60px -15px rgba(0,0,0,0.3), 0 0 0 1px #cbd5e1",
              overflow: "visible",
            }}
          >
            {/* Modal Header */}
            <div
              className="sbm-modal-header-dark sbm-invoice-receiving-header"
              style={{
                background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
                padding: "16px 24px",
                borderTopLeftRadius: "16px",
                borderTopRightRadius: "16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexShrink: 0,
              }}
            >
              <div>
                <h2 id="receiving-modal-title" className="sbm-modal-title-light" style={{ margin: 0, fontSize: "18px", display: "flex", alignItems: "center", gap: "8px" }}>
                  <Warehouse size={20} color="#38bdf8" />
                  Tạo Phiếu Nhập Kho &amp; Chọn Vị Trí Lưu Kho
                </h2>
                <p className="sbm-modal-subtitle" style={{ margin: "4px 0 0 0", fontSize: "12px", color: "#94a3b8" }}>
                  Commercial Invoice: <strong style={{ color: "#38bdf8" }}>{invoiceForReceiving.invoiceNo}</strong> • Hợp đồng: <strong style={{ color: "#e2e8f0" }}>{invoiceForReceiving.contractNo || "Chưa gán"}</strong> • Quy mô: <strong style={{ color: "#4ade80" }}>{invoiceItemsWithLocation.length} sản phẩm</strong>
                </p>
              </div>
              <div className="workflow-screen-links" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <button
                  type="button"
                  className="workflow-screen-link"
                  style={{ color: "#7dd3fc" }}
                  onClick={() => openLinkedInvoiceDetail(invoiceForReceiving.invoiceNo, invoiceForReceiving.invoiceId || invoiceForReceiving.id)}
                >
                  <ExternalLink size={14} /> Xem hóa đơn {invoiceForReceiving.invoiceNo}
                </button>
                <button
                  type="button"
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    border: "1px solid rgba(255,255,255,0.2)",
                    borderRadius: "6px",
                    color: "#f8fafc",
                    cursor: "pointer",
                    padding: "5px 8px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "12px",
                    fontWeight: 500,
                    transition: "all 0.2s ease"
                  }}
                  title="Thoát màn hình kiểm kê (Dữ liệu đã tự động lưu nháp)"
                  onClick={() => handleExitInvoiceReceiving("invoices")}
                >
                  <X size={15} /> Đóng
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div
              className="sbm-modal-body sbm-receiving-body sbm-invoice-receiving-body"
              style={{
                flex: "1 1 auto",
                overflow: "visible",
                overflowX: "hidden",
                padding: "20px 24px",
                display: "flex",
                flexDirection: "column",
                gap: "18px",
              }}
            >
              {/* 1. General Info Card */}
              <section className="sbm-detail-section" style={{ background: "#f8fafc", padding: "14px 18px", borderRadius: "10px", border: "1px solid #e2e8f0" }}>
                <h3 className="sbm-section-title" style={{ fontSize: "14px", marginBottom: "10px", color: "#334155" }}>
                  Thông tin phiếu tiếp nhận hàng hóa
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", fontSize: "13px" }}>
                  <div>
                    <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Mã Phiếu Nhập Kho Dự Kiến</label>
                    <strong style={{ color: "#7c3aed" }}>REC-{invoiceForReceiving.invoiceNo}</strong>
                  </div>
                  <div>
                    <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Nhà Cung Cấp</label>
                    <strong style={{ color: "#0f172a" }}>{invoiceForReceiving.sellerName || "EPCO INC."}</strong>
                  </div>
                  <div>
                    <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Ngày Nhập Kho *</label>
                    <input
                      type="date"
                      className="sbm-input"
                      style={{ padding: "4px 8px", fontSize: "12px", marginTop: "2px" }}
                      value={invoiceReceivingForm.receivedDate}
                      onChange={(e) => setInvoiceReceivingForm({ ...invoiceReceivingForm, receivedDate: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Kho Đích</label>
                    <input
                      type="text"
                      className="sbm-input"
                      style={{ padding: "4px 8px", fontSize: "12px", marginTop: "2px", background: "#f1f5f9", fontWeight: 600 }}
                      value="PianoBeauty"
                      readOnly
                      disabled
                    />
                  </div>
                  <div>
                    <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Container / Lô nhận *</label>
                    <input
                      type="text"
                      className="sbm-input"
                      placeholder="VD: CTN-EP-260918-01"
                      style={{ padding: "4px 8px", fontSize: "12px", marginTop: "2px" }}
                      value={invoiceReceivingForm.containerName || ""}
                      onChange={(e) => setInvoiceReceivingForm({ ...invoiceReceivingForm, containerName: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div style={{ marginTop: "10px" }}>
                  <label style={{ color: "#64748b", fontSize: "11px", fontWeight: 600, display: "block" }}>Ghi Chú Đợt Nhập Hàng</label>
                  <input
                    type="text"
                    className="sbm-input"
                    placeholder="Ghi chú (ví dụ: Container 40ftHQ về kho an toàn, niêm phong chì đầy đủ...)"
                    style={{ padding: "6px 10px", fontSize: "12px", marginTop: "2px", width: "100%" }}
                    value={invoiceReceivingForm.notes}
                    onChange={(e) => setInvoiceReceivingForm({ ...invoiceReceivingForm, notes: e.target.value })}
                  />
                </div>

                {/* Exchange Rate Info Card */}
                <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", padding: "10px 14px", borderRadius: "8px", marginTop: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <Receipt size={18} color="#16a34a" />
                    <div>
                      <div style={{ fontSize: "11px", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                        Tỷ Giá Quy Đổi Ngày Hóa Đơn ({invoiceForReceiving.invoiceDate || invoiceReceivingForm.receivedDate || "Hôm nay"})
                      </div>
                      <div style={{ fontSize: "12.5px", color: "#14532d", marginTop: "2px" }}>
                        Tỷ giá cố định tự động tra cứu theo ngày hóa đơn: <strong>1 JPY (¥) ≈ {Number(invoiceExchangeRate).toLocaleString()} VNĐ</strong>
                        {isLoadingExchangeRate && <span style={{ marginLeft: "8px", fontSize: "11px", color: "#64748b" }}>(Đang tra cứu...)</span>}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={{ fontSize: "12px", fontWeight: 600, color: "#166534" }}>Tỷ giá cố định:</span>
                    <span
                      style={{
                        padding: "5px 12px",
                        fontSize: "12.5px",
                        fontWeight: 700,
                        color: "#15803d",
                        background: "#dcfce7",
                        borderRadius: "6px",
                        border: "1px solid #86efac",
                        userSelect: "all",
                      }}
                      title="Tỷ giá cố định theo ngày Invoice, không cho phép chỉnh sửa"
                    >
                      {Number(invoiceExchangeRate).toLocaleString()} VNĐ/JPY
                    </span>
                  </div>
                </div>
              </section>

              {/* Financial & Container Completeness Summary */}
              <section
                style={{
                  background: "#ffffff",
                  padding: "14px 18px",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
                }}
              >
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                  {/* Block 1: Base Invoice */}
                  <div style={{ background: "#f8fafc", padding: "10px 14px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#64748b" }}>TỔNG INVOICE GỐC</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>
                      ¥{baseTotalAmount.toLocaleString()}
                    </div>
                    <div style={{ fontSize: "11px", color: "#166534", fontWeight: 600, marginTop: "2px" }}>
                      ≈ {Math.round(baseTotalAmount * invoiceExchangeRate).toLocaleString()} VNĐ
                    </div>
                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                      {invoiceItemsWithLocation.length} sản phẩm theo Invoice
                    </div>
                  </div>

                  {/* Block 2: Shortage in Container */}
                  <div
                    style={{
                      background: unassignedCount > 0 ? "#fffbeb" : "#f0fdf4",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: `1px solid ${unassignedCount > 0 ? "#fde68a" : "#bbf7d0"}`,
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 600, color: unassignedCount > 0 ? "#b45309" : "#166534" }}>
                      HÀNG THIẾU TRONG CONTAINER
                    </div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: unassignedCount > 0 ? "#b45309" : "#166534", marginTop: "2px" }}>
                      {unassignedCount > 0 ? `Thiếu ${unassignedCount} cây` : "Đầy đủ 100%"}
                    </div>
                    <div style={{ fontSize: "11px", color: unassignedCount > 0 ? "#92400e" : "#166534", marginTop: "2px" }}>
                      {unassignedCount > 0 ? `Trị giá: ¥${shortageTotalAmount.toLocaleString()} (chưa gán vị trí)` : "Tất cả sản phẩm đã có vị trí"}
                    </div>
                  </div>

                  {/* Block 3: Extra Items */}
                  <div
                    style={{
                      background: extraItems.length > 0 ? "#eff6ff" : "#f8fafc",
                      padding: "10px 14px",
                      borderRadius: "8px",
                      border: `1px solid ${extraItems.length > 0 ? "#bfdbfe" : "#e2e8f0"}`,
                    }}
                  >
                    <div style={{ fontSize: "11px", fontWeight: 600, color: extraItems.length > 0 ? "#1e40af" : "#64748b" }}>
                      HÀNG NGOÀI CONTAINER
                    </div>
                    <div style={{ fontSize: "14px", fontWeight: 700, color: extraItems.length > 0 ? "#1e40af" : "#0f172a", marginTop: "4px", lineHeight: "1.3" }}>
                      {extraItems.length > 0 ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", alignItems: "center" }}>
                          {extraItemsBreakdown.pianoCount > 0 && (
                            <span style={{ background: "#dbeafe", color: "#1e40af", padding: "2px 7px", borderRadius: "4px", fontSize: "12px", fontWeight: 700 }}>
                              +{extraItemsBreakdown.pianoCount} cây
                            </span>
                          )}
                          {extraItemsBreakdown.sparePartBoxCount > 0 && (
                            <span style={{ background: "#ccfbf1", color: "#0f766e", padding: "2px 7px", borderRadius: "4px", fontSize: "12px", fontWeight: 700 }}>
                              +{extraItemsBreakdown.sparePartBoxCount} thùng LK
                            </span>
                          )}
                          {extraItemsBreakdown.accessoryCount > 0 && (
                            <span style={{ background: "#ede9fe", color: "#6d28d9", padding: "2px 7px", borderRadius: "4px", fontSize: "12px", fontWeight: 700 }}>
                              +{extraItemsBreakdown.accessoryCount} phụ kiện
                            </span>
                          )}
                        </div>
                      ) : (
                        <span>0 sản phẩm</span>
                      )}
                    </div>
                    <div style={{ fontSize: "11px", color: extraItems.length > 0 ? "#1d4ed8" : "#64748b", marginTop: "4px" }}>
                      {extraItems.length > 0 ? `Cộng thêm: +¥${extraTotalAmount.toLocaleString()}` : "Chưa có hàng phát sinh"}
                    </div>
                  </div>

                  {/* Block 4: Final Total Preview */}
                  <div style={{ background: "#f5f3ff", padding: "10px 14px", borderRadius: "8px", border: "1px solid #ddd6fe" }}>
                    <div style={{ fontSize: "11px", fontWeight: 600, color: "#6d28d9" }}>TỔNG GIÁ TRỊ DỰ KIẾN</div>
                    <div style={{ fontSize: "18px", fontWeight: 700, color: "#6d28d9", marginTop: "2px" }}>
                      {unassignedCount === 0 ? (
                        `¥${finalCompensationTotal.toLocaleString()}`
                      ) : (
                        <div style={{ fontSize: "13px", lineHeight: "1.4" }}>
                          <div>Trừ tiền: <strong style={{ color: "#d97706" }}>¥{finalDeductTotal.toLocaleString()}</strong></div>
                          <div>Giao bù: <strong style={{ color: "#7c3aed" }}>¥{finalCompensationTotal.toLocaleString()}</strong></div>
                        </div>
                      )}
                    </div>
                    <div style={{ fontSize: "11px", color: "#7c3aed", marginTop: "2px", fontWeight: 600 }}>
                      {unassignedCount === 0 ? `Nhập kho: ${actualReceivedBreakdown.summaryText}` : `Thực nhận: ${actualReceivedBreakdown.summaryText}`}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section: Thêm sản phẩm ngoài container */}
              <section
                style={{
                  background: "#f8fafc",
                  padding: "12px 18px",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <Boxes size={18} color="#2563eb" />
                    <strong style={{ fontSize: "13px", color: "#0f172a" }}>Sản phẩm phát sinh ngoài container:</strong>
                    {extraItems.length > 0 ? (
                      <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", alignItems: "center" }}>
                        {extraItemsBreakdown.pianoCount > 0 && (
                          <span className="sbm-badge" style={{ background: "#eff6ff", color: "#1e40af", border: "1px solid #bfdbfe", fontSize: "11px", fontWeight: 700 }}>
                            🎹 {extraItemsBreakdown.pianoCount} cây đàn
                          </span>
                        )}
                        {extraItemsBreakdown.sparePartBoxCount > 0 && (
                          <span className="sbm-badge" style={{ background: "#ecfeff", color: "#0e7490", border: "1px solid #a5f3fc", fontSize: "11px", fontWeight: 700 }}>
                            ⚙️ {extraItemsBreakdown.sparePartBoxCount} thùng linh kiện ({extraItemsBreakdown.sparePartUnitCount} {extraItems.find((it) => it.category === "SPARE_PART")?.unit || "Cái"})
                          </span>
                        )}
                        {extraItemsBreakdown.accessoryCount > 0 && (
                          <span className="sbm-badge" style={{ background: "#f5f3ff", color: "#6d28d9", border: "1px solid #ddd6fe", fontSize: "11px", fontWeight: 700 }}>
                            🪑 {extraItemsBreakdown.accessoryCount} phụ kiện
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="sbm-badge" style={{ background: "#f1f5f9", color: "#64748b", border: "1px solid #cbd5e1", fontSize: "11px" }}>
                        0 sản phẩm
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="sbm-btn sbm-btn-sm"
                    style={{
                      background: isAddingExtraItem ? "#64748b" : "#2563eb",
                      color: "#fff",
                      borderColor: isAddingExtraItem ? "#64748b" : "#2563eb",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                    }}
                    onClick={() => {
                      if (!isAddingExtraItem) {
                        const cat = activeCategoryTab;
                        setExtraItemForm({
                          category: cat,
                          usedInstrument:
                            cat === "ACCESSORY"
                              ? "GHẾ ĐÀN PIANO"
                              : cat === "SPARE_PART"
                              ? "Linh kiện đàn"
                              : "UPRIGHT PIANO",
                          partCode: "",
                          partCategory: "Búa đàn",
                          boxCount: 1,
                          quantityPerBox: 1,
                          unit: "Cái",
                          boxes: [],
                          maker: (cat === "ACCESSORY" || cat === "SPARE_PART") ? "—" : "YAMAHA",
                          modelNo: cat === "ACCESSORY" ? "STANDARD" : cat === "SPARE_PART" ? "SPARE-PART" : "",
                          serialNo: (cat === "ACCESSORY" || cat === "SPARE_PART") ? "—" : "",
                          quantity: 1,
                          price: 0,
                          condition: cat === "PIANO" ? "Used" : "New",
                          locationId: "",
                        });
                      }
                      setIsAddingExtraItem(!isAddingExtraItem);
                    }}
                  >
                    {isAddingExtraItem ? <X size={14} /> : <Plus size={14} />}
                    {isAddingExtraItem ? "Đóng form" : "Thêm sản phẩm ngoài container"}
                  </button>
                </div>

                {/* Form thêm sản phẩm ngoài container */}
                {isAddingExtraItem && (
                  <form
                    onSubmit={handleAddExtraItem}
                    style={{
                      marginTop: "12px",
                      background: "#ffffff",
                      padding: "14px",
                      borderRadius: "8px",
                      border: "1px dashed #3b82f6",
                    }}
                  >
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "10px", fontSize: "12px" }}>
                      <div>
                        <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Phân nhóm hàng *</label>
                        <select
                          className="sbm-input"
                          style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 600 }}
                          value={extraItemForm.category || "PIANO"}
                          onChange={(e) => {
                            const c = e.target.value;
                            const isPiano = c === "PIANO";
                            const isAccessory = c === "ACCESSORY";
                            const isSparePart = c === "SPARE_PART";
                            let inst = extraItemForm.usedInstrument;
                            if (isAccessory && (!inst || inst.includes("PIANO") || inst.includes("Linh kiện") || inst.includes("Búa"))) inst = "GHẾ ĐÀN PIANO";
                            else if (isSparePart && (!inst || inst.includes("PIANO") || inst.includes("GHẾ"))) inst = "Búa đàn Yamaha";
                            else if (isPiano && (!inst || inst.includes("BENCH") || inst.includes("Linh kiện") || inst.includes("GHẾ") || inst.includes("Búa"))) inst = "UPRIGHT PIANO";

                            const targetLocs = isSparePart ? sparePartLocationsList : pianoAndAccessoryLocations;
                            const isLocValid = targetLocs.some((l) => Number(l.locationId) === Number(extraItemForm.locationId));

                            setExtraItemForm({
                              ...extraItemForm,
                              category: c,
                              usedInstrument: inst,
                              maker: (isAccessory || isSparePart) ? "—" : (extraItemForm.maker === "—" ? "YAMAHA" : extraItemForm.maker),
                              modelNo: isAccessory ? "STANDARD" : isSparePart ? (extraItemForm.partCode || "SPARE-PART") : (extraItemForm.modelNo === "STANDARD" ? "" : extraItemForm.modelNo),
                              serialNo: (isAccessory || isSparePart) ? "—" : (extraItemForm.serialNo === "—" ? "" : extraItemForm.serialNo),
                              condition: (isAccessory || isSparePart) ? "New" : extraItemForm.condition,
                              locationId: isLocValid ? extraItemForm.locationId : "",
                            });
                          }}
                        >
                          <option value="PIANO">🎹 Đàn Piano</option>
                          <option value="ACCESSORY">🪑 Phụ Kiện (Ghế, khăn, sấy...)</option>
                        </select>
                      </div>

                      <div>
                        <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>
                          {(extraItemForm.category || "PIANO") === "SPARE_PART"
                            ? "Tên linh kiện *"
                            : (extraItemForm.category || "PIANO") === "ACCESSORY"
                            ? "Tên phụ kiện *"
                            : "Tên / Loại hàng *"}
                        </label>
                        <input
                          type="text"
                          className="sbm-input"
                          placeholder={
                            (extraItemForm.category || "PIANO") === "ACCESSORY"
                              ? "Ví dụ: GHẾ PIANO, KHĂN PHỦ, BỘ SẤY ĐÀN..."
                              : (extraItemForm.category || "PIANO") === "SPARE_PART"
                              ? "Ví dụ: Búa đàn Yamaha, Dây đàn Bass Roslau, Chốt pin..."
                              : "Ví dụ: UPRIGHT PIANO, GRAND PIANO..."
                          }
                          style={{ padding: "4px 8px", fontSize: "12px", width: "100%" }}
                          value={extraItemForm.usedInstrument}
                          onChange={(e) => setExtraItemForm({ ...extraItemForm, usedInstrument: e.target.value })}
                          required
                        />
                      </div>

                      {/* NẾU LÀ LINH KIỆN (SPARE_PART): Mã linh kiện, Phân loại, Số lượng thùng, Số lượng / thùng, Đơn vị */}
                      {(extraItemForm.category || "PIANO") === "SPARE_PART" && (
                        <>
                          <div>
                            <label style={{ color: "#0891b2", fontWeight: 600, display: "block", marginBottom: "3px" }}>Mã linh kiện</label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="Ví dụ: SP-HAM-01, SP-PIN-02..."
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 600 }}
                              value={extraItemForm.partCode || ""}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, partCode: e.target.value })}
                            />
                          </div>

                          <div>
                            <label style={{ color: "#0891b2", fontWeight: 600, display: "block", marginBottom: "3px" }}>Phân loại</label>
                            <select
                              className="sbm-input"
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 600 }}
                              value={extraItemForm.partCategory || "Búa đàn"}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, partCategory: e.target.value })}
                            >
                              <option value="Búa đàn">Búa đàn (Hammers)</option>
                              <option value="Dây đàn">Dây đàn (Strings)</option>
                              <option value="Phím đàn">Phím đàn (Keys)</option>
                              <option value="Cơ cấu máy / Action">Cơ cấu máy / Action</option>
                              <option value="Chốt pin">Chốt pin (Tuning Pins)</option>
                              <option value="Nỉ & Dạ đàn">Nỉ & Dạ đàn (Felts & Dampers)</option>
                              <option value="Lò xo & Trục">Lò xo & Trục (Springs & Flanges)</option>
                              <option value="Linh kiện khác">Linh kiện khác</option>
                            </select>
                          </div>

                          <div>
                            <label style={{ color: "#0891b2", fontWeight: 700, display: "block", marginBottom: "3px" }}>Số lượng thùng *</label>
                            <input
                              type="number"
                              min="1"
                              className="sbm-input"
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 700, borderColor: "#0891b2" }}
                              value={extraItemForm.boxCount || 1}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, boxCount: Math.max(1, parseInt(e.target.value) || 1) })}
                              required
                            />
                          </div>

                          <div>
                            <label style={{ color: "#0891b2", fontWeight: 700, display: "block", marginBottom: "3px" }}>Số lượng / thùng *</label>
                            <input
                              type="number"
                              min="1"
                              className="sbm-input"
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 700, borderColor: "#0891b2" }}
                              value={extraItemForm.quantityPerBox || 1}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, quantityPerBox: Math.max(1, parseInt(e.target.value) || 1) })}
                              required
                            />
                          </div>

                          <div>
                            <label style={{ color: "#0891b2", fontWeight: 600, display: "block", marginBottom: "3px" }}>Đơn vị *</label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="Cái, Bộ, Hộp, Cặp..."
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%" }}
                              value={extraItemForm.unit || "Cái"}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, unit: e.target.value })}
                              required
                            />
                          </div>
                        </>
                      )}

                      {/* NẾU LÀ ĐÀN PIANO HOẶC PHỤ KIỆN: Số lượng */}
                      {(extraItemForm.category || "PIANO") !== "SPARE_PART" && (
                        <div>
                          <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Số lượng *</label>
                          <input
                            type="number"
                            min="1"
                            className="sbm-input"
                            style={{ padding: "4px 8px", fontSize: "12px", width: "100%" }}
                            value={extraItemForm.quantity || 1}
                            onChange={(e) => {
                              const newQty = Math.max(1, parseInt(e.target.value) || 1);
                              const isPiano = (extraItemForm.category || "PIANO") === "PIANO";
                              setExtraItemForm({
                                ...extraItemForm,
                                quantity: newQty,
                                serialNo: isPiano && newQty > 1 ? "" : extraItemForm.serialNo,
                              });
                            }}
                            required
                          />
                        </div>
                      )}

                      {/* NẾU LÀ ĐÀN PIANO: Phân loại / Tình trạng, Thương hiệu, Model No, Số Serial */}
                      {(extraItemForm.category || "PIANO") === "PIANO" && (
                        <>
                          <div>
                            <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Phân loại / Tình trạng *</label>
                            <select
                              className="sbm-input"
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%", fontWeight: 600 }}
                              value={extraItemForm.condition || "Used"}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, condition: e.target.value })}
                            >
                              <option value="New">Đàn mới</option>
                              <option value="Used">Đàn cũ</option>
                              <option value="Unrepairable">Đàn không thể sửa chữa</option>
                            </select>
                          </div>

                          <div>
                            <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Thương hiệu *</label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="YAMAHA, KAWAI..."
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%" }}
                              value={extraItemForm.maker}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, maker: e.target.value })}
                            />
                          </div>

                          <div>
                            <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Model No *</label>
                            <input
                              type="text"
                              className="sbm-input"
                              placeholder="U3H, UX, BL-61..."
                              style={{ padding: "4px 8px", fontSize: "12px", width: "100%" }}
                              value={extraItemForm.modelNo}
                              onChange={(e) => setExtraItemForm({ ...extraItemForm, modelNo: e.target.value })}
                              required
                            />
                          </div>

                          {(() => {
                            const isMultiPiano = Number(extraItemForm.quantity || 1) > 1;
                            return (
                              <div>
                                <label style={{ color: isMultiPiano ? "#94a3b8" : "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>
                                  Số Serial
                                </label>
                                <input
                                  type="text"
                                  className="sbm-input"
                                  placeholder={isMultiPiano ? "Không nhập Serial khi số lượng > 1" : "Số serial đàn..."}
                                  style={{
                                    padding: "4px 8px",
                                    fontSize: "12px",
                                    width: "100%",
                                    ...(isMultiPiano ? { background: "#f1f5f9", cursor: "not-allowed", color: "#94a3b8", borderColor: "#cbd5e1" } : {}),
                                  }}
                                  value={isMultiPiano ? "" : extraItemForm.serialNo}
                                  disabled={isMultiPiano}
                                  onChange={(e) => {
                                    if (!isMultiPiano) {
                                      setExtraItemForm({ ...extraItemForm, serialNo: e.target.value });
                                    }
                                  }}
                                />
                              </div>
                            );
                          })()}
                        </>
                      )}

                      <div>
                        <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Đơn giá (¥ JPY)</label>
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="0"
                          className="sbm-input"
                          style={{ padding: "4px 8px", fontSize: "12px", width: "100%", color: "#166534", fontWeight: 600 }}
                          value={extraItemForm.price || ""}
                          onChange={(e) => setExtraItemForm({ ...extraItemForm, price: Number(e.target.value || 0) })}
                        />
                      </div>

                      {(extraItemForm.category || "PIANO") !== "SPARE_PART" && (
                        <div>
                          <label style={{ color: "#475569", fontWeight: 600, display: "block", marginBottom: "3px" }}>Vị Trí Lưu Kho *</label>
                          <HierarchicalLocationPicker
                            value={extraItemForm.locationId}
                            onChange={(newLocId) => setExtraItemForm((prev) => ({ ...prev, locationId: newLocId || "" }))}
                            itemCategory={extraItemForm.category || activeCategoryTab}
                            itemCondition={extraItemForm.condition || "Used"}
                            availableLocations={availableLocationsList}
                            disabledLocationIds={otherPianoSelectedLocIds}
                          />
                        </div>
                      )}
                    </div>

                    {(extraItemForm.category || "PIANO") === "SPARE_PART" && (
                      <div
                        style={{
                          marginTop: "12px",
                          padding: "10px 14px",
                          background: "#ecfeff",
                          border: "1px solid #a5f3fc",
                          borderRadius: "8px",
                          fontSize: "12px",
                          color: "#0e7490",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: "8px",
                        }}
                      >
                        <div>
                          📦 Tổng số lượng linh kiện: <strong>{(Number(extraItemForm.boxCount || 1) * Number(extraItemForm.quantityPerBox || 1)).toLocaleString()} {extraItemForm.unit || "Cái"}</strong> ({extraItemForm.boxCount || 1} thùng × {extraItemForm.quantityPerBox || 1} {extraItemForm.unit || "Cái"}/thùng)
                        </div>
                        <span style={{ fontSize: "11.5px", color: "#0369a1", fontWeight: 600, background: "#e0f2fe", padding: "3px 8px", borderRadius: "4px" }}>
                          ➔ Sau khi bấm Tiếp tục, hệ thống sẽ mở Modal phân trang 3 để nhập mã thùng và vị trí cho từng thùng.
                        </span>
                      </div>
                    )}

                    <div style={{ marginTop: "12px", display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        onClick={() => setIsAddingExtraItem(false)}
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="sbm-btn sbm-btn-sm"
                        style={{
                          background: (extraItemForm.category || "PIANO") === "SPARE_PART" ? "#0891b2" : "#16a34a",
                          color: "#fff",
                          borderColor: (extraItemForm.category || "PIANO") === "SPARE_PART" ? "#0891b2" : "#16a34a",
                          fontWeight: 600,
                        }}
                      >
                        {(extraItemForm.category || "PIANO") === "SPARE_PART" ? "Tiếp tục nhập mã thùng & vị trí ➔" : "✓ Lưu vào danh sách"}
                      </button>
                    </div>
                  </form>
                )}

                {/* Danh sách các sản phẩm ngoài container đã thêm */}
                {extraItems.length > 0 && (
                  <div style={{ marginTop: "10px", overflowX: "auto" }}>
                    <table className="sbm-table" style={{ fontSize: "12px", background: "#ffffff", borderRadius: "6px" }}>
                      <thead>
                        <tr style={{ background: "#f1f5f9" }}>
                          <th style={{ width: "40px", textAlign: "center" }}>STT</th>
                          <th>Tên / Loại hàng</th>
                          <th>Tình trạng</th>
                          <th>Hãng</th>
                          <th>Model</th>
                          <th>Serial No</th>
                          <th style={{ textAlign: "center" }}>Số lượng</th>
                          <th style={{ textAlign: "right" }}>Đơn giá (¥)</th>
                          <th>Vị trí kho</th>
                          <th style={{ textAlign: "center", width: "60px" }}>Xóa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {extraItems.map((ex, i) => {
                          const loc = availableLocationsList.find((l) => Number(l.locationId) === Number(ex.locationId));
                          return (
                            <tr key={ex.id}>
                              <td style={{ textAlign: "center", color: "#64748b" }}>{i + 1}</td>
                              <td>{ex.usedInstrument}</td>
                              <td>
                                {ex.category === "SPARE_PART" ? (
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      fontSize: "11px",
                                      background: "#ecfeff",
                                      color: "#0e7490",
                                      border: "1px solid #a5f3fc",
                                      fontWeight: 600,
                                    }}
                                  >
                                    {ex.partCategory || "Linh kiện"}
                                  </span>
                                ) : ex.category === "ACCESSORY" ? (
                                  <span style={{ color: "#94a3b8" }}>—</span>
                                ) : (
                                  <span
                                    className="sbm-badge"
                                    style={{
                                      fontSize: "11px",
                                      background: ex.condition === "New" ? "#ecfdf5" : ex.condition === "Unrepairable" || ex.condition === "Irreparable" ? "#fef2f2" : "#fffbeb",
                                      color: ex.condition === "New" ? "#065f46" : ex.condition === "Unrepairable" || ex.condition === "Irreparable" ? "#991b1b" : "#92400e",
                                      border: `1px solid ${ex.condition === "New" ? "#a7f3d0" : ex.condition === "Unrepairable" || ex.condition === "Irreparable" ? "#fecaca" : "#fde68a"}`,
                                    }}
                                  >
                                    {formatCondition(ex.condition)}
                                  </span>
                                )}
                              </td>
                              <td>{ex.category === "ACCESSORY" || ex.category === "SPARE_PART" ? <span style={{ color: "#94a3b8" }}>—</span> : (ex.maker || "—")}</td>
                              <td>
                                {ex.category === "SPARE_PART" ? (
                                  <strong style={{ color: "#0891b2" }}>{ex.partCode || "—"}</strong>
                                ) : ex.category === "ACCESSORY" && (!ex.modelNo || ex.modelNo === "STANDARD" || ex.modelNo === "—") ? (
                                  <span style={{ color: "#94a3b8" }}>—</span>
                                ) : (
                                  <strong style={{ color: "#2563eb" }}>{ex.modelNo}</strong>
                                )}
                              </td>
                              <td>
                                {ex.category === "ACCESSORY" || ex.category === "SPARE_PART" ? (
                                  <span style={{ color: "#94a3b8" }}>—</span>
                                ) : (
                                  <span style={{ fontFamily: "monospace" }}>{ex.serialNo}</span>
                                )}
                              </td>
                              <td style={{ textAlign: "center" }}>
                                {ex.category === "SPARE_PART" ? (
                                  <div>
                                    <div style={{ fontWeight: 700, color: "#0f172a" }}>
                                      {ex.quantity} {ex.unit || "Cái"}
                                    </div>
                                    {ex.boxCount > 0 && (
                                      <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 500 }}>
                                        ({ex.boxCount} thùng × {ex.quantityPerBox})
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span style={{ fontWeight: 600 }}>{ex.quantity || 1}</span>
                                )}
                              </td>
                              <td style={{ textAlign: "right", color: "#166534", fontWeight: 600 }}>
                                ¥{Number(ex.price || 0).toLocaleString()}
                              </td>
                              <td>
                                {ex.category === "SPARE_PART" ? (
                                  (() => {
                                    const boxCount = Array.isArray(ex.boxes) ? ex.boxes.length : (ex.boxCount || 0);
                                    const locIds = Array.isArray(ex.boxes) ? [...new Set(ex.boxes.map((b) => b.locationId).filter(Boolean))] : [];
                                    const isAllAssigned = Array.isArray(ex.boxes) && ex.boxes.length > 0 && ex.boxes.every((b) => b.locationId);

                                    let locLabel = "Chưa gán vị trí";
                                    if (locIds.length === 1) {
                                      const singleL = availableLocationsList.find((l) => Number(l.locationId) === Number(locIds[0]));
                                      locLabel = singleL?.locationName || singleL?.locationCode || `Kệ #${locIds[0]}`;
                                    } else if (locIds.length > 1) {
                                      locLabel = `Đa vị trí (${locIds.length} kệ)`;
                                    }

                                    return (
                                      <button
                                        type="button"
                                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                                        style={{
                                          fontSize: "11.5px",
                                          padding: "4px 10px",
                                          borderColor: isAllAssigned ? "#0d9488" : "#f59e0b",
                                          color: isAllAssigned ? "#0f766e" : "#b45309",
                                          background: isAllAssigned ? "#f0fdfa" : "#fffbeb",
                                          fontWeight: 600,
                                          display: "inline-flex",
                                          alignItems: "center",
                                          gap: "6px",
                                          borderRadius: "6px",
                                          cursor: "pointer",
                                          whiteSpace: "nowrap",
                                        }}
                                        onClick={() => {
                                          setBoxEditingItem(ex);
                                          setEditingBoxes(ex.boxes ? ex.boxes.map((b) => ({ ...b })) : []);
                                          setBoxModalPage(1);
                                          setBoxQuickLocationId(ex.boxes?.[0]?.locationId || "");
                                        }}
                                        title="Nhấp để mở Modal xem danh sách thùng linh kiện với vị trí lưu kho tương ứng"
                                      >
                                        <Boxes size={13} color={isAllAssigned ? "#0d9488" : "#d97706"} />
                                        <span>
                                          📦 Xem vị trí ({boxCount} thùng: {locLabel})
                                        </span>
                                      </button>
                                    );
                                  })()
                                ) : (
                                  <span style={{ fontWeight: 600, color: "#1e40af" }}>
                                    {loc?.locationName || loc?.zone || (ex.locationId ? `Vị trí #${ex.locationId}` : <span style={{ color: "#d97706" }}>⚠️ Chưa chọn</span>)}
                                  </span>
                                )}
                              </td>
                              <td style={{ textAlign: "center" }}>
                                <button
                                  type="button"
                                  style={{ background: "none", border: "none", color: "#dc2626", cursor: "pointer", padding: "2px" }}
                                  onClick={() => handleRemoveExtraItem(ex.id)}
                                  title="Xóa sản phẩm ngoài container"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Search & Allocation Status Toolbar */}
              <section
                style={{
                  background: "#eff6ff",
                  padding: "10px 18px",
                  borderRadius: "10px",
                  border: "1px solid #bfdbfe",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                }}
              >
                <div style={{ position: "relative" }}>
                  <Search size={14} color="#94a3b8" style={{ position: "absolute", left: "8px", top: "50%", transform: "translateY(-50%)" }} />
                  <input
                    type="text"
                    className="sbm-input"
                    placeholder="Tìm Model, Serial, Hãng..."
                    style={{ padding: "4px 8px 4px 28px", fontSize: "12px", width: "240px", background: "#fff" }}
                    value={itemSearchQuery}
                    onChange={(e) => setItemSearchQuery(e.target.value)}
                  />
                </div>

                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#166534",
                    background: "#dcfce7",
                    padding: "4px 10px",
                    borderRadius: "6px",
                    border: "1px solid #bbf7d0",
                    whiteSpace: "nowrap",
                  }}
                >
                  {allocatedCount} / {invoiceItemsWithLocation.length} đã có vị trí
                </span>
              </section>

              {/* Category Switcher Tabs: Piano | Phụ Kiện | Linh Kiện */}
              <div style={{ display: "flex", gap: "8px", borderBottom: "2px solid #e2e8f0", paddingBottom: "10px", marginTop: "4px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`sbm-btn ${activeCategoryTab === "PIANO" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                  style={{
                    padding: "8px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    borderRadius: "8px",
                    background: activeCategoryTab === "PIANO" ? "#2563eb" : "#ffffff",
                    color: activeCategoryTab === "PIANO" ? "#ffffff" : "#334155",
                    borderColor: activeCategoryTab === "PIANO" ? "#2563eb" : "#cbd5e1",
                    boxShadow: activeCategoryTab === "PIANO" ? "0 2px 6px rgba(37,99,235,0.25)" : "none",
                  }}
                  onClick={() => {
                    setActiveCategoryTab("PIANO");
                    setModalPage(1);
                    if (isAddingExtraItem) {
                      setExtraItemForm((prev) => ({
                        ...prev,
                        category: "PIANO",
                        usedInstrument:
                          prev.usedInstrument &&
                          !prev.usedInstrument.includes("BENCH") &&
                          !prev.usedInstrument.includes("GHẾ") &&
                          !prev.usedInstrument.includes("Linh kiện")
                            ? prev.usedInstrument
                            : "UPRIGHT PIANO",
                        maker: prev.maker === "—" ? "YAMAHA" : prev.maker,
                        modelNo: prev.modelNo === "STANDARD" ? "" : prev.modelNo,
                        serialNo: prev.serialNo === "—" ? "" : prev.serialNo,
                        condition: "Used",
                        locationId: "",
                      }));
                    }
                  }}
                >
                  <Piano size={16} />
                  <span>1. Đàn Piano</span>
                  <span
                    style={{
                      padding: "2px 7px",
                      borderRadius: "10px",
                      fontSize: "11px",
                      fontWeight: 700,
                      background: activeCategoryTab === "PIANO" ? "rgba(255,255,255,0.25)" : "#eff6ff",
                      color: activeCategoryTab === "PIANO" ? "#ffffff" : "#1d4ed8",
                    }}
                  >
                    {categoryCounts.pianoAssigned} / {categoryCounts.piano}
                  </span>
                </button>

                <button
                  type="button"
                  className={`sbm-btn ${activeCategoryTab === "ACCESSORY" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                  style={{
                    padding: "8px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    borderRadius: "8px",
                    background: activeCategoryTab === "ACCESSORY" ? "#7c3aed" : "#ffffff",
                    color: activeCategoryTab === "ACCESSORY" ? "#ffffff" : "#334155",
                    borderColor: activeCategoryTab === "ACCESSORY" ? "#7c3aed" : "#cbd5e1",
                    boxShadow: activeCategoryTab === "ACCESSORY" ? "0 2px 6px rgba(124,58,237,0.25)" : "none",
                  }}
                  onClick={() => {
                    setActiveCategoryTab("ACCESSORY");
                    setModalPage(1);
                    if (isAddingExtraItem) {
                      setExtraItemForm((prev) => ({
                        ...prev,
                        category: "ACCESSORY",
                        usedInstrument: "GHẾ ĐÀN PIANO",
                        maker: "—",
                        modelNo: "STANDARD",
                        serialNo: "—",
                        condition: "New",
                        locationId: "",
                      }));
                    }
                  }}
                >
                  <Boxes size={16} />
                  <span>2. Phụ Kiện</span>
                  <span
                    style={{
                      padding: "2px 7px",
                      borderRadius: "10px",
                      fontSize: "11px",
                      fontWeight: 700,
                      background: activeCategoryTab === "ACCESSORY" ? "rgba(255,255,255,0.25)" : "#f5f3ff",
                      color: activeCategoryTab === "ACCESSORY" ? "#ffffff" : "#6d28d9",
                    }}
                  >
                    {categoryCounts.accessoryAssigned} / {categoryCounts.accessory}
                  </span>
                </button>

              </div>

              {/* 3. Product List Table with Location Selector & Pagination */}
              <section style={{ flex: 1, minHeight: "260px", display: "flex", flexDirection: "column" }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <h3 className="sbm-section-title" style={{ margin: 0, fontSize: "14px", color: "#0f172a" }}>
                      Danh sách sản phẩm ({invoiceItemsWithLocation.length})
                    </h3>

                    {/* Filter tabs */}
                    <div style={{ display: "flex", gap: "4px", marginLeft: "8px" }}>
                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${modalFilterTab === "all" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{
                          padding: "2px 8px",
                          fontSize: "11px",
                          borderRadius: "12px",
                          background: modalFilterTab === "all" ? "#2563eb" : "#f1f5f9",
                          color: modalFilterTab === "all" ? "#fff" : "#475569",
                          borderColor: modalFilterTab === "all" ? "#2563eb" : "#cbd5e1",
                        }}
                        onClick={() => {
                          setModalFilterTab("all");
                          setModalPage(1);
                        }}
                      >
                        Tất cả ({invoiceItemsWithLocation.length})
                      </button>

                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${modalFilterTab === "unassigned" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{
                          padding: "2px 8px",
                          fontSize: "11px",
                          borderRadius: "12px",
                          background: modalFilterTab === "unassigned" ? "#d97706" : "#fffbeb",
                          color: modalFilterTab === "unassigned" ? "#fff" : "#b45309",
                          borderColor: modalFilterTab === "unassigned" ? "#d97706" : "#fde68a",
                          fontWeight: 600,
                        }}
                        onClick={() => {
                          setModalFilterTab("unassigned");
                          setModalPage(1);
                        }}
                      >
                        ⚠️ Chưa chọn ({unassignedCount})
                      </button>

                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${modalFilterTab === "assigned" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{
                          padding: "2px 8px",
                          fontSize: "11px",
                          borderRadius: "12px",
                          background: modalFilterTab === "assigned" ? "#16a34a" : "#f0fdf4",
                          color: modalFilterTab === "assigned" ? "#fff" : "#166534",
                          borderColor: modalFilterTab === "assigned" ? "#16a34a" : "#bbf7d0",
                        }}
                        onClick={() => {
                          setModalFilterTab("assigned");
                          setModalPage(1);
                        }}
                      >
                        ✓ Đã chọn ({allocatedCount})
                      </button>
                    </div>
                  </div>

                  <small style={{ color: "#64748b" }}>
                    * Sản phẩm khi được chọn vị trí sẽ tự động xếp xuống cuối danh sách để đẩy dần các sản phẩm chưa chọn lên.
                  </small>
                </div>

                <div
                  className="sbm-detail-table-wrapper"
                  style={{
                    flex: 1,
                    overflowX: "auto",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px 8px 0 0",
                  }}
                >
                  <table className="sbm-table sbm-detail-table" style={{ fontSize: "12px", width: "100%" }}>
                    <thead style={{ position: "sticky", top: 0, background: "#f8fafc", zIndex: 2 }}>
                      <tr>
                        <th style={{ width: "45px", textAlign: "center" }}>STT</th>
                        <th>Tên / Loại hàng</th>
                        <th>Thương hiệu</th>
                        <th>Model</th>
                        <th>Số Serial</th>
                        <th style={{ textAlign: "center", width: "55px" }}>SL</th>
                        <th style={{ textAlign: "center", width: "70px" }}>Tình trạng</th>
                        <th style={{ textAlign: "right", minWidth: "130px" }}>Đơn giá (¥ &amp; VNĐ)</th>
                        <th style={{ textAlign: "center", width: "100px" }}>Trạng thái</th>
                        <th style={{ minWidth: "230px" }}>Vị Trí Lưu Kho *</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedModalItems.length === 0 ? (
                        <tr>
                          <td colSpan={10} style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                            {modalFilterTab === "unassigned"
                              ? "Tuyệt vời! Tất cả sản phẩm đã được phân bổ vị trí."
                              : "Không tìm thấy sản phẩm nào khớp với điều kiện lọc."}
                          </td>
                        </tr>
                      ) : (
                        paginatedModalItems.map((item, idx) => {
                          const cat = item.category || detectItemCategory(item);
                          const isAssigned = Boolean(
                            item.locationId &&
                            availableLocationsList.some((l) => Number(l.locationId) === Number(item.locationId))
                          );
                          const priceVnd = Math.round(Number(item.price || 0) * invoiceExchangeRate);
                          return (
                            <tr
                              key={item.id || idx}
                              style={{
                                background: isAssigned ? "#f0fdf4" : (cat === "ACCESSORY" ? "#faf5ff" : (cat === "SPARE_PART" ? "#f0fdfa" : undefined)),
                                transition: "background 0.2s ease",
                              }}
                            >
                              <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600 }}>{item.no || idx + 1}</td>
                              <td style={{ fontWeight: 600, color: "#334155" }}>{item.usedInstrument}</td>
                              <td style={{ fontWeight: 600, color: "#0f172a" }}>{/bench|ghế/i.test(item.usedInstrument || "") && item.maker === "YAMAHA" ? "—" : (item.maker || "—")}</td>
                              <td>
                                <strong style={{ color: "#2563eb" }}>{item.modelNo || "—"}</strong>
                              </td>
                              <td>
                                <span style={{ fontFamily: "monospace", fontWeight: 700, color: "#475569" }}>
                                  {item.serialNo || "—"}
                                </span>
                              </td>
                              <td style={{ textAlign: "center", fontWeight: 700 }}>{item.quantity}</td>
                              <td style={{ textAlign: "center" }}>
                                <span
                                  className="sbm-badge"
                                  style={{
                                    fontSize: "11px",
                                    background: (item.condition === "New" || (!item.condition && cat === "ACCESSORY")) ? "#ecfdf5" : (item.condition === "Unrepairable" ? "#fef2f2" : "#f1f5f9"),
                                    color: (item.condition === "New" || (!item.condition && cat === "ACCESSORY")) ? "#065f46" : (item.condition === "Unrepairable" ? "#991b1b" : "#475569"),
                                    border: `1px solid ${(item.condition === "New" || (!item.condition && cat === "ACCESSORY")) ? "#a7f3d0" : (item.condition === "Unrepairable" ? "#fecaca" : "#cbd5e1")}`,
                                    fontWeight: 600,
                                  }}
                                >
                                  {formatCondition(item.condition, cat)}
                                </span>
                              </td>
                              <td style={{ textAlign: "right" }}>
                                <div style={{ color: "#166534", fontWeight: 700 }}>
                                  ¥{Number(item.price || 0).toLocaleString()}
                                </div>
                                <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                                  ≈ {priceVnd.toLocaleString()} ₫
                                </div>
                              </td>
                              <td style={{ textAlign: "center" }}>
                                {isAssigned ? (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      padding: "2px 8px",
                                      borderRadius: "12px",
                                      fontSize: "11px",
                                      fontWeight: 600,
                                      background: "#dcfce7",
                                      color: "#166534",
                                      border: "1px solid #bbf7d0",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <Check size={11} /> Đã chọn
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "3px",
                                      padding: "2px 8px",
                                      borderRadius: "12px",
                                      fontSize: "11px",
                                      fontWeight: 600,
                                      background: "#fffbeb",
                                      color: "#b45309",
                                      border: "1px solid #fde68a",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    <AlertCircle size={11} /> Chưa chọn
                                  </span>
                                )}
                              </td>
                              <td style={{ minWidth: "230px" }}>
                                <HierarchicalLocationPicker
                                  value={item.locationId}
                                  onChange={(newLocId) => handleItemLocationChange(item.id || item.no, newLocId)}
                                  itemCategory={cat}
                                  itemCondition={item.condition}
                                  availableLocations={availableLocationsList}
                                  disabledLocationIds={new Set([...otherPianoSelectedLocIds].filter((id) => id !== Number(item.locationId)))}
                                  isCompact
                                />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls - 10 per page */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "10px 16px",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderTop: "none",
                    borderRadius: "0 0 8px 8px",
                    fontSize: "12.5px",
                  }}
                >
                  <div style={{ color: "#64748b" }}>
                    Hiển thị <strong>{sortedModalItems.length === 0 ? 0 : (modalPage - 1) * MODAL_PAGE_SIZE + 1} - {Math.min(modalPage * MODAL_PAGE_SIZE, sortedModalItems.length)}</strong> trên tổng số <strong>{sortedModalItems.length}</strong> sản phẩm
                    {unassignedCount > 0 && (
                      <span style={{ color: "#d97706", marginLeft: "8px", fontWeight: 600 }}>
                        (Còn {unassignedCount} sản phẩm cần chọn vị trí)
                      </span>
                    )}
                  </div>

                  {totalModalPages > 1 && (
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        style={{ padding: "3px 9px", fontSize: "12px" }}
                        disabled={modalPage <= 1}
                        onClick={() => setModalPage((p) => Math.max(1, p - 1))}
                      >
                        « Trước
                      </button>

                      <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                        {Array.from({ length: totalModalPages }, (_, i) => i + 1)
                          .filter((p) => p === 1 || p === totalModalPages || Math.abs(p - modalPage) <= 2)
                          .map((p, idx, arr) => {
                            const prev = arr[idx - 1];
                            const showEllipsis = prev && p - prev > 1;
                            return (
                              <Fragment key={p}>
                                {showEllipsis && <span style={{ padding: "0 4px", color: "#94a3b8" }}>...</span>}
                                <button
                                  type="button"
                                  className={`sbm-btn sbm-btn-sm ${modalPage === p ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                                  style={{
                                    padding: "3px 8px",
                                    fontSize: "12px",
                                    minWidth: "28px",
                                    fontWeight: modalPage === p ? 700 : 500,
                                    background: modalPage === p ? "#2563eb" : "#ffffff",
                                    color: modalPage === p ? "#ffffff" : "#475569",
                                    borderColor: modalPage === p ? "#2563eb" : "#cbd5e1",
                                  }}
                                  onClick={() => setModalPage(p)}
                                >
                                  {p}
                                </button>
                              </Fragment>
                            );
                          })}
                      </div>

                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-sm"
                        style={{ padding: "3px 9px", fontSize: "12px" }}
                        disabled={modalPage >= totalModalPages}
                        onClick={() => setModalPage((p) => Math.min(totalModalPages, p + 1))}
                      >
                        Sau »
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Modal Footer */}
            <div
              className="sbm-modal-footer sbm-receiving-footer"
              style={{
                padding: "12px 24px",
                borderTop: "1px solid #e2e8f0",
                background: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
                borderBottomLeftRadius: "16px",
                borderBottomRightRadius: "16px",
                flexShrink: 0,
              }}
            >
              {/* Notice Banner */}
              {unassignedCount > 0 ? (
                <div
                  style={{
                    background: "#fffbeb",
                    border: "1px solid #fde68a",
                    borderRadius: "8px",
                    padding: "8px 12px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <AlertCircle size={18} color="#d97706" style={{ flexShrink: 0 }} />
                  <div>
                    <strong style={{ color: "#b45309", fontSize: "13px" }}>
                      Phát hiện {unassignedCount} sản phẩm trong container chưa chọn vị trí lưu kho.
                    </strong>
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    background: "#f0fdf4",
                    border: "1px solid #bbf7d0",
                    borderRadius: "8px",
                    padding: "8px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    color: "#166534",
                    fontSize: "12.5px",
                  }}
                >
                  <Check size={16} />
                  <span>
                    Tất cả sản phẩm trong container đều đầy đủ ({invoiceItemsWithLocation.length} cây) {extraItems.length > 0 ? `và đã thêm ${extraItems.length} hàng ngoài container` : ""}. Đủ điều kiện tạo phiếu nhập kho.
                  </span>
                </div>
              )}

              {/* Action Buttons Row */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div style={{ fontSize: "12.5px", color: "#475569" }}>
                  {unassignedCount === 0 ? (
                    <span>
                      Tổng cộng: <strong style={{ color: "#0f172a" }}>{totalActualUnits} sản phẩm</strong> · Tổng giá trị: <strong style={{ color: "#166534", fontSize: "14px" }}>¥{finalCompensationTotal.toLocaleString()}</strong>
                    </span>
                  ) : (
                    <span>
                      Thực nhận: <strong style={{ color: "#0f172a" }}>{totalActualUnits} cây</strong> | Hàng thiếu: <strong style={{ color: "#dc2626" }}>{unassignedCount} cây</strong> (¥{shortageTotalAmount.toLocaleString()})
                    </span>
                  )}
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sbm-btn sbm-btn-outline"
                    onClick={() => handleExitInvoiceReceiving("invoices")}
                    disabled={isSubmittingReceiving}
                  >
                    Hủy (Lưu tạm & Thoát)
                  </button>

                  {/* Khi đầy đủ hàng: Hiện nút Xác nhận */}
                  {unassignedCount === 0 && (
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-primary"
                      style={{
                        background: "#16a34a",
                        borderColor: "#16a34a",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                      onClick={() => handleConfirmCreateInvoiceReceiving("full")}
                      disabled={isSubmittingReceiving || isLoadingExchangeRate}
                    >
                      <Check size={16} />
                      {isSubmittingReceiving ? "Đang nhập kho..." : "Xác nhận nhập kho"}
                    </button>
                  )}

                  {/* Khi thiếu hàng: 2 lựa chọn xử lý */}
                  {unassignedCount > 0 && (
                    <>
                      {/* Lựa chọn 1: Khấu trừ tiền */}
                      <button
                        type="button"
                        className="sbm-btn"
                        style={{
                          background: "#d97706",
                          borderColor: "#d97706",
                          color: "#ffffff",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                        onClick={() => handleConfirmCreateInvoiceReceiving("deduct")}
                        disabled={isSubmittingReceiving || isLoadingExchangeRate}
                        title={`Trừ ¥${shortageTotalAmount.toLocaleString()} do thiếu ${unassignedCount} cây. Tổng tiền thực nhận: ¥${finalDeductTotal.toLocaleString()}`}
                      >
                        <MinusCircle size={16} />
                        {isSubmittingReceiving ? "Đang xử lý..." : `Khấu trừ tiền hàng thiếu (-¥${shortageTotalAmount.toLocaleString()})`}
                      </button>

                      {/* Lựa chọn 2: Chuyển giao bù lần sau */}
                      <button
                        type="button"
                        className="sbm-btn"
                        style={{
                          background: "#7c3aed",
                          borderColor: "#7c3aed",
                          color: "#ffffff",
                          fontWeight: 700,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                        onClick={() => handleConfirmCreateInvoiceReceiving("compensation")}
                        disabled={isSubmittingReceiving || isLoadingExchangeRate}
                        title={`Giữ nguyên tổng giá trị ¥${finalCompensationTotal.toLocaleString()}, ghi chú để NCC giao bù ${unassignedCount} cây vào lần nhập sau`}
                      >
                        <RefreshCw size={16} />
                        {isSubmittingReceiving ? "Đang xử lý..." : `Chuyển giao bù lần nhập sau (${unassignedCount} cây)`}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Receiving detail / container inspection page */}
      {isReceivingDetailOpen && selectedReceivingDetail && (
        <div className="sbm-receiving-detail-page">
          <nav className="workflow-breadcrumb" aria-label="Breadcrumb">
            <button type="button" onClick={() => { setIsReceivingDetailOpen(false); setSelectedReceivingId(null); navigate("?tab=contracts"); }}>Quản lý đơn &amp; nhập hàng</button>
            <ChevronRight size={14} />
            <button type="button" onClick={handleCloseReceivingDetail}>Phiếu nhập kho</button>
            <ChevronRight size={14} />
            <span>{selectedReceivingDetail.receivingCode}</span>
          </nav>
          <div className="sbm-receiving-detail-page-shell" aria-labelledby="receiving-detail-title">
            <div className="sbm-receiving-detail-page-header">
              <div className="sbm-receiving-detail-heading">
                <div className="sbm-receiving-detail-icon"><Archive size={22} /></div>
                <div>
                  <span className="sbm-receiving-detail-eyebrow">PHIẾU NHẬP KHO</span>
                  <div className="sbm-receiving-detail-title-row">
                    <h2 id="receiving-detail-title">{selectedReceivingDetail.receivingCode}</h2>
                    <span className={`sbm-badge ${getReceivingStatusBadgeClass(selectedReceivingDetail.status)}`}>
                      {formatReceivingStatus(selectedReceivingDetail.status)}
                    </span>
                  </div>
                  <p>Hợp đồng/PO: <strong>{selectedReceivingDetail.batchCode || "—"}</strong></p>
                </div>
              </div>
              <div className="sbm-receiving-detail-header-actions">
                {/* UC-58A — nút "Gửi yêu cầu sắp xếp" ngay trên màn hình phiếu nhập kho. */}
                <PlacementRequestButton
                  receivingRecordId={selectedReceivingId}
                  status={selectedReceivingDetail.status}
                  staffUsers={warehouseStaffUsers}
                  missingLocationCount={placementInstruments.filter((inst) => !inst?.locationId).length}
                  onCreated={loadData}
                />
                {selectedReceivingDetail.invoiceNo && (
                  <button
                    type="button"
                    className="workflow-screen-link"
                    onClick={() => openLinkedInvoiceDetail(selectedReceivingDetail.invoiceNo, selectedReceivingDetail.sourceInvoiceId)}
                  >
                    <ExternalLink size={14} /> Hóa đơn {selectedReceivingDetail.invoiceNo}
                  </button>
                )}
                <button type="button" className="sbm-btn sbm-btn-outline" onClick={handleCloseReceivingDetail}>
                  <ArrowLeft size={16} /> Quay lại danh sách
                </button>
              </div>
            </div>
            <div className="sbm-modal-body sbm-receiving-detail-body">
              <section className="sbm-receiving-overview">
                <div className="sbm-receiving-section-heading">
                  <div>
                    <span>THÔNG TIN TỔNG QUAN</span>
                    <h3>Thông tin phiếu nhập kho</h3>
                  </div>
                  <small>Cập nhật lần cuối: {formatDate(selectedReceivingDetail.updatedAt || selectedReceivingDetail.createdAt || selectedReceivingDetail.receivedDate)}</small>
                </div>
                <div className="sbm-detail-grid sbm-receiving-overview-grid">
                <div className="sbm-detail-field"><span>Ngày nhận</span><strong>{getRecordReceivedDate(selectedReceivingDetail)}</strong></div>
                <div className="sbm-detail-field"><span>Nhà cung cấp</span><strong>{selectedReceivingDetail.supplierName || "—"}</strong></div>
                <div className="sbm-detail-field"><span>Kho nhập</span><strong>{selectedReceivingDetail.warehouseName && selectedReceivingDetail.warehouseName !== "Main Piano Warehouse" ? selectedReceivingDetail.warehouseName : "PianoBeauty"}</strong></div>
                {selectedReceivingDetail.invoiceNo && (
                  <div className="sbm-detail-field"><span>Hóa đơn (Invoice)</span><strong style={{ color: "#7c3aed" }}>{selectedReceivingDetail.invoiceNo}</strong></div>
                )}
                {selectedReceivingDetail.finalTotalAmount && (
                  <div className="sbm-detail-field"><span>Tổng giá trị thực tế</span><strong style={{ color: "#166534" }}>¥{Number(selectedReceivingDetail.finalTotalAmount).toLocaleString()}</strong></div>
                )}
                {selectedReceivingDetail.exchangeRate && (
                  <div className="sbm-detail-field">
                    <span>Tỷ giá áp dụng</span>
                    <strong style={{ color: "#15803d" }}>1 JPY ≈ {Number(selectedReceivingDetail.exchangeRate).toLocaleString()} VNĐ</strong>
                  </div>
                )}
                {selectedReceivingDetail.finalTotalVnd && (
                  <div className="sbm-detail-field">
                    <span>Tổng giá trị quy đổi</span>
                    <strong style={{ color: "#7c3aed" }}>{Number(selectedReceivingDetail.finalTotalVnd).toLocaleString()} ₫</strong>
                  </div>
                )}
              </div>
              </section>

              {/* UC-58A — Panel inline "Tạo phiếu xếp kho" + xác nhận nhập kho của Owner. */}
              <PlacementTaskRequestPanel
                receivingRecordId={selectedReceivingId}
                receivingCode={selectedReceivingDetail.receivingCode}
                status={selectedReceivingDetail.status}
                instruments={placementInstruments}
                staffUsers={warehouseStaffUsers}
                onReloadRecord={loadData}
              />

              {selectedReceivingDetail.items ? (
                /* CUSTOM INVOICE RECEIVING RECORD DETAIL */
                <div className="sbm-receiving-detail-content">
                  {/* Extra Items Alert */}
                  {selectedReceivingDetail.extraItems && selectedReceivingDetail.extraItems.length > 0 && (
                    <div
                      style={{
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: "10px",
                        padding: "16px",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#1e40af", fontWeight: 700, fontSize: "14px", flexWrap: "wrap" }}>
                        <Boxes size={20} />
                        <span>SẢN PHẨM PHÁT SINH NGOÀI CONTAINER</span>
                        {(() => {
                          let p = 0, a = 0, sp = 0;
                          (selectedReceivingDetail.extraItems || []).forEach((it) => {
                            const c = it.category || detectItemCategory(it);
                            if (c === "PIANO") p += Number(it.quantity || 1);
                            else if (c === "ACCESSORY") a += Number(it.quantity || 1);
                            else if (c === "SPARE_PART") sp += Array.isArray(it.boxes) && it.boxes.length > 0 ? it.boxes.length : Number(it.boxCount || 1);
                          });
                          const parts = [];
                          if (p > 0) parts.push(`${p} cây`);
                          if (a > 0) parts.push(`${a} phụ kiện`);
                          if (sp > 0) parts.push(`${sp} thùng linh kiện`);
                          return parts.length > 0 ? (
                            <span style={{ fontSize: "12px", background: "#dbeafe", color: "#1e40af", padding: "2px 8px", borderRadius: "4px" }}>
                              (+{parts.join(", +")})
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <p style={{ margin: "6px 0 12px 0", fontSize: "12.5px", color: "#1e3a8a" }}>
                        Các sản phẩm sau đây được ghi nhận thực tế giao thêm ngoài container và đã được phân bổ vị trí lưu kho:
                      </p>

                      <div className="sbm-detail-table-wrapper" style={{ maxHeight: "200px", overflowY: "auto", border: "1px solid #bfdbfe", borderRadius: "6px" }}>
                        <table className="sbm-table" style={{ fontSize: "12px", background: "#ffffff" }}>
                          <thead>
                            <tr style={{ background: "#dbeafe" }}>
                              <th style={{ width: "40px", textAlign: "center" }}>STT</th>
                              <th>Loại đàn</th>
                              <th>Thương hiệu</th>
                              <th>Model</th>
                              <th>Serial No</th>
                              <th style={{ textAlign: "right" }}>Đơn giá (¥)</th>
                              <th>Vị trí kho</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedReceivingDetail.extraItems.map((eItem, eIdx) => {
                              return (
                                <tr key={eItem.id || eIdx}>
                                  <td style={{ textAlign: "center", color: "#1e40af", fontWeight: 600 }}>{eIdx + 1}</td>
                                  <td>{eItem.usedInstrument}</td>
                                  <td>{eItem.maker}</td>
                                  <td><strong style={{ color: "#2563eb" }}>{eItem.modelNo}</strong></td>
                                  <td><span style={{ fontFamily: "monospace" }}>{eItem.serialNo || "—"}</span></td>
                                  <td style={{ textAlign: "right", color: "#166534", fontWeight: 600 }}>¥{Number(eItem.price || 0).toLocaleString()}</td>
                                  <td>
                                    <span style={{ fontWeight: 600, color: "#1e40af" }}>
                                      {formatReceivingLocation(eItem, availableLocationsList)}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Table of all actual received products */}
                  <section className="sbm-detail-section sbm-received-items-section">
                    {/* Category tabs for Detail View */}
                    <div style={{ display: "flex", gap: "6px", marginBottom: "12px", borderBottom: "1px solid #e2e8f0", paddingBottom: "8px" }}>
                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${detailFilterCategoryTab === "all" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{ padding: "3px 10px", fontSize: "12px", borderRadius: "6px" }}
                        onClick={() => { setDetailFilterCategoryTab("all"); setDetailItemsPage(1); }}
                      >
                        Tất cả ({actualReceivingItems.reduce((s, it) => s + Number(it.quantity || 1), 0)})
                      </button>
                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${detailFilterCategoryTab === "PIANO" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{ padding: "3px 10px", fontSize: "12px", borderRadius: "6px" }}
                        onClick={() => { setDetailFilterCategoryTab("PIANO"); setDetailItemsPage(1); }}
                      >
                        🎹 Đàn Piano ({actualReceivingItems.filter((it) => (it.category || detectItemCategory(it)) === "PIANO").reduce((s, it) => s + Number(it.quantity || 1), 0)})
                      </button>
                      <button
                        type="button"
                        className={`sbm-btn sbm-btn-sm ${detailFilterCategoryTab === "ACCESSORY" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                        style={{ padding: "3px 10px", fontSize: "12px", borderRadius: "6px" }}
                        onClick={() => { setDetailFilterCategoryTab("ACCESSORY"); setDetailItemsPage(1); }}
                      >
                        🪑 Phụ kiện ({actualReceivingItems.filter((it) => (it.category || detectItemCategory(it)) === "ACCESSORY").reduce((s, it) => s + Number(it.quantity || 1), 0)})
                      </button>
                      {actualReceivingItems.some((it) => (it.category || detectItemCategory(it)) === "SPARE_PART") && (
                        <button
                          type="button"
                          className={`sbm-btn sbm-btn-sm ${detailFilterCategoryTab === "SPARE_PART" ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                          style={{ padding: "3px 10px", fontSize: "12px", borderRadius: "6px" }}
                          onClick={() => { setDetailFilterCategoryTab("SPARE_PART"); setDetailItemsPage(1); }}
                        >
                          ⚙️ Linh kiện ({actualReceivingItems.filter((it) => (it.category || detectItemCategory(it)) === "SPARE_PART").length})
                        </button>
                      )}
                    </div>

                    <div className="sbm-detail-section-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px" }}>
                      <div>
                        <h3 className="sbm-section-title">
                          Danh sách sản phẩm thực tế nhập kho ({actualReceivingItems.reduce((s, it) => s + Number(it.quantity || 1), 0)} sản phẩm)
                        </h3>
                        <p className="sbm-section-help" style={{ margin: 0 }}>Tất cả các sản phẩm đã được gắn vị trí kho cụ thể.</p>
                      </div>
                      <span className="sbm-badge sbm-badge-green">
                        Đã gán vị trí kho 100%
                      </span>
                    </div>

                    <div className="sbm-detail-table-wrapper sbm-received-items-table-wrapper">
                      <table className="sbm-table sbm-detail-table sbm-received-items-table">
                        <colgroup>
                          <col className="sbm-received-col-index" />
                          <col className="sbm-received-col-name" />
                          <col className="sbm-received-col-maker" />
                          <col className="sbm-received-col-model" />
                          <col className="sbm-received-col-serial" />
                          <col className="sbm-received-col-quantity" />
                          <col className="sbm-received-col-condition" />
                          <col className="sbm-received-col-location" />
                          <col className="sbm-received-col-price" />
                        </colgroup>
                        <thead style={{ position: "sticky", top: 0, background: "#f8fafc", zIndex: 1 }}>
                          <tr>
                            <th style={{ width: "40px", textAlign: "center" }}>STT</th>
                            <th>Tên / Loại hàng</th>
                            <th>Thương hiệu</th>
                            <th>Model</th>
                            <th>Số Serial</th>
                            <th style={{ textAlign: "center", width: "50px" }}>SL</th>
                            <th style={{ textAlign: "center" }}>Tình trạng</th>
                            <th>Vị Trí Lưu Kho</th>
                            <th style={{ textAlign: "right", minWidth: "130px" }}>Đơn giá (¥ &amp; VNĐ)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedReceivingDetailItems
                            .map((rItem, rIdx) => {
                              const cat = rItem.category || detectItemCategory(rItem);
                              const rate = Number(selectedReceivingDetail.exchangeRate || invoiceExchangeRate || 165.0);
                              const priceVnd = Math.round(Number(rItem.price || 0) * rate);
                              return (
                                <tr key={rItem.id || rIdx}>
                                  <td data-label="STT" style={{ textAlign: "center", color: "#64748b" }}>{((detailItemsSafePage - 1) * DETAIL_ITEMS_PAGE_SIZE) + rIdx + 1}</td>
                                  <td data-label="Tên / Loại hàng">{rItem.usedInstrument}</td>
                                  <td data-label="Thương hiệu">{/bench|ghế/i.test(rItem.usedInstrument || "") && rItem.maker === "YAMAHA" ? "—" : (rItem.maker || "—")}</td>
                                  <td data-label="Model">
                                    <strong style={{ color: "#2563eb" }}>{rItem.modelNo}</strong>
                                    {rItem.isExtra && (
                                      <span className="sbm-badge" style={{ background: "#eff6ff", color: "#1d4ed8", fontSize: "10px", marginLeft: "4px" }}>
                                        Ngoài cont
                                      </span>
                                    )}
                                  </td>
                                  <td data-label="Số Serial">
                                    <span style={{ fontFamily: "monospace", fontWeight: 700 }}>{rItem.serialNo || "—"}</span>
                                  </td>
                                  <td data-label="Số lượng" style={{ textAlign: "center", fontWeight: 700 }}>{rItem.quantity || 1}</td>
                                  <td data-label="Tình trạng" style={{ textAlign: "center" }}>
                                    <span
                                      className="sbm-badge"
                                      style={{
                                        fontSize: "11px",
                                        background: (rItem.condition === "New" || (!rItem.condition && cat === "ACCESSORY")) ? "#ecfdf5" : (rItem.condition === "Unrepairable" ? "#fef2f2" : "#f1f5f9"),
                                        color: (rItem.condition === "New" || (!rItem.condition && cat === "ACCESSORY")) ? "#065f46" : (rItem.condition === "Unrepairable" ? "#991b1b" : "#475569"),
                                        border: `1px solid ${(rItem.condition === "New" || (!rItem.condition && cat === "ACCESSORY")) ? "#a7f3d0" : (rItem.condition === "Unrepairable" ? "#fecaca" : "#cbd5e1")}`,
                                        fontWeight: 600,
                                      }}
                                    >
                                      {formatCondition(rItem.condition, cat)}
                                    </span>
                                  </td>
                                  <td data-label="Vị trí lưu kho">
                                    <span style={{ color: "#166534", fontWeight: 600 }}>
                                      {formatReceivingLocation(rItem, availableLocationsList)}
                                    </span>
                                  </td>
                                  <td data-label="Đơn giá (¥ & VNĐ)" style={{ textAlign: "right" }}>
                                    <div style={{ color: "#166534", fontWeight: 700 }}>
                                      ¥{Number(rItem.price || 0).toLocaleString()}
                                    </div>
                                    <div style={{ fontSize: "11px", color: "#64748b", fontWeight: 600 }}>
                                      ≈ {priceVnd.toLocaleString()} ₫
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                    {filteredReceivingDetailItems.length > 0 && (
                      <div className="sbm-detail-items-pagination">
                        <span>
                          Hiển thị {(detailItemsSafePage - 1) * DETAIL_ITEMS_PAGE_SIZE + 1}–{Math.min(detailItemsSafePage * DETAIL_ITEMS_PAGE_SIZE, filteredReceivingDetailItems.length)} trên {filteredReceivingDetailItems.length} sản phẩm
                        </span>
                        <div className="sbm-detail-items-pagination-actions">
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                            disabled={detailItemsSafePage <= 1}
                            onClick={() => setDetailItemsPage((page) => Math.max(1, page - 1))}
                          >
                            Trang trước
                          </button>
                          {Array.from({ length: detailItemsTotalPages }, (_, index) => index + 1).map((page) => (
                            <button
                              key={page}
                              type="button"
                              className={`sbm-btn sbm-btn-sm ${page === detailItemsSafePage ? "sbm-btn-primary" : "sbm-btn-outline"}`}
                              aria-label={`Trang ${page}`}
                              aria-current={page === detailItemsSafePage ? "page" : undefined}
                              onClick={() => setDetailItemsPage(page)}
                            >
                              {page}
                            </button>
                          ))}
                          <button
                            type="button"
                            className="sbm-btn sbm-btn-outline sbm-btn-sm"
                            disabled={detailItemsSafePage >= detailItemsTotalPages}
                            onClick={() => setDetailItemsPage((page) => Math.min(detailItemsTotalPages, page + 1))}
                          >
                            Trang sau
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                </div>
              ) : (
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
              )}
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

      {/* Modal phân trang 3: Thiết lập mã thùng và vị trí cho từng thùng linh kiện */}
      {boxEditingItem && (
        <div
          className="sbm-modal-overlay"
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(3px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 99999,
            padding: "20px",
          }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setBoxEditingItem(null);
          }}
        >
          {(() => {
            const BOX_PER_PAGE = 3;
            const totalBoxPages = Math.ceil(editingBoxes.length / BOX_PER_PAGE) || 1;
            const currentBoxPage = Math.min(Math.max(1, boxModalPage), totalBoxPages);
            const startBoxIdx = (currentBoxPage - 1) * BOX_PER_PAGE;
            const paginatedBoxes = editingBoxes.slice(startBoxIdx, startBoxIdx + BOX_PER_PAGE);
            const assignedCount = editingBoxes.filter((b) => b.locationId).length;

            return (
              <div
                className="sbm-modal-card"
                style={{
                  maxWidth: "680px",
                  width: "100%",
                  background: "#ffffff",
                  borderRadius: "14px",
                  boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  maxHeight: "90vh",
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: "16px 22px",
                    background: "linear-gradient(135deg, #f0fdfa 0%, #ecfeff 100%)",
                    borderBottom: "1px solid #ccfbf1",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <div
                      style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "8px",
                        background: "#ccfbf1",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#0f766e",
                      }}
                    >
                      <Boxes size={20} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: "15px", fontWeight: 700, color: "#115e59" }}>
                        Thiết lập mã thùng và vị trí lưu kho
                      </h4>
                      <p style={{ margin: "2px 0 0 0", fontSize: "11.5px", color: "#0d9488" }}>
                        Nhập mã thùng và chọn vị trí lưu kho cho từng thùng linh kiện (Phân trang 3 thùng/trang)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBoxEditingItem(null)}
                    style={{ background: "none", border: "none", color: "#64748b", cursor: "pointer", padding: "4px" }}
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Body */}
                <div style={{ padding: "18px 22px", overflowY: "auto", flex: 1, display: "flex", flexDirection: "column", gap: "14px" }}>
                  {/* Summary card */}
                  <div
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      padding: "12px 16px",
                      borderRadius: "10px",
                      fontSize: "12.5px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "13.5px" }}>
                        {boxEditingItem.usedInstrument} {boxEditingItem.partCode ? `(Mã: ${boxEditingItem.partCode})` : ""}
                      </div>
                      <div style={{ color: "#64748b", fontSize: "12px", marginTop: "2px" }}>
                        Phân loại: <strong style={{ color: "#0e7490" }}>{boxEditingItem.partCategory || "Linh kiện"}</strong> · Đơn vị: <strong>{boxEditingItem.unit || "Cái"}</strong>
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#0d9488",
                          background: "#f0fdfa",
                          border: "1px solid #ccfbf1",
                          padding: "4px 10px",
                          borderRadius: "20px",
                        }}
                      >
                        Quy mô: {editingBoxes.length} thùng × {boxEditingItem.quantityPerBox} = <strong>{boxEditingItem.quantity} {boxEditingItem.unit || "Cái"}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Bulk Quick Assign Bar */}
                  <div
                    style={{
                      background: "#f0fdfa",
                      border: "1px dashed #0d9488",
                      borderRadius: "8px",
                      padding: "10px 14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "12px", fontWeight: 700, color: "#0f766e" }}>
                        ⚡ Gán nhanh vị trí cho toàn bộ {editingBoxes.length} thùng:
                      </span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flex: "1 1 auto", minWidth: "260px", justifyContent: "flex-end" }}>
                      <select
                        className="sbm-input"
                        style={{ padding: "4px 8px", fontSize: "12px", width: "auto", minWidth: "190px", borderColor: "#0d9488", background: "#fff" }}
                        value={boxQuickLocationId}
                        onChange={(e) => setBoxQuickLocationId(e.target.value)}
                      >
                        <option value="">-- Chọn vị trí kệ linh kiện --</option>
                        {sparePartLocationsList.map((loc) => (
                          <option key={loc.locationId} value={loc.locationId}>
                            {loc.locationName || loc.zone} ({loc.locationCode})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-sm"
                        style={{ padding: "4px 12px", fontSize: "12px", background: "#0d9488", color: "#fff", borderColor: "#0d9488", fontWeight: 600, whiteSpace: "nowrap" }}
                        onClick={async () => {
                          if (!boxQuickLocationId) {
                            await modal.alert("Vui lòng chọn vị trí trước khi áp dụng!", "Thông báo", { variant: "warning" });
                            return;
                          }
                          setEditingBoxes((prev) =>
                            prev.map((box) => ({ ...box, locationId: Number(boxQuickLocationId) }))
                          );
                        }}
                      >
                        Áp dụng tất cả
                      </button>
                    </div>
                  </div>

                  {/* Pagination Bar (Top) */}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "6px 2px",
                      borderBottom: "1px solid #f1f5f9",
                    }}
                  >
                    <span style={{ fontSize: "12px", color: "#64748b", fontWeight: 600 }}>
                      Hiển thị thùng {startBoxIdx + 1} - {Math.min(startBoxIdx + BOX_PER_PAGE, editingBoxes.length)} trên tổng số {editingBoxes.length} thùng (Trang {currentBoxPage}/{totalBoxPages})
                    </span>

                    {totalBoxPages > 1 && (
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-xs"
                          style={{ fontSize: "11px", padding: "2px 8px" }}
                          disabled={currentBoxPage <= 1}
                          onClick={() => setBoxModalPage((p) => Math.max(1, p - 1))}
                        >
                          ◄ Trước
                        </button>

                        {Array.from({ length: totalBoxPages }, (_, i) => i + 1).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => setBoxModalPage(p)}
                            style={{
                              minWidth: "26px",
                              height: "26px",
                              padding: "0 6px",
                              borderRadius: "6px",
                              border: p === currentBoxPage ? "1px solid #0d9488" : "1px solid #cbd5e1",
                              background: p === currentBoxPage ? "#0d9488" : "#ffffff",
                              color: p === currentBoxPage ? "#ffffff" : "#475569",
                              fontWeight: "700",
                              fontSize: "11.5px",
                              cursor: "pointer",
                            }}
                          >
                            {p}
                          </button>
                        ))}

                        <button
                          type="button"
                          className="sbm-btn sbm-btn-outline sbm-btn-xs"
                          style={{ fontSize: "11px", padding: "2px 8px" }}
                          disabled={currentBoxPage >= totalBoxPages}
                          onClick={() => setBoxModalPage((p) => Math.min(totalBoxPages, p + 1))}
                        >
                          Sau ►
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Paginated Boxes List (3 boxes per page) */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    {paginatedBoxes.map((b) => {
                      const realIndex = editingBoxes.findIndex((x) => x.boxIndex === b.boxIndex);
                      return (
                        <div
                          key={b.boxIndex}
                          style={{
                            padding: "12px 14px",
                            background: "#ffffff",
                            border: b.locationId ? "1px solid #cbd5e1" : "1px solid #f59e0b",
                            borderRadius: "8px",
                            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                          }}
                        >
                          {/* Box Header */}
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: "10px",
                            }}
                          >
                            <span
                              style={{
                                fontSize: "12.5px",
                                fontWeight: 700,
                                color: "#0f766e",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              📦 Thùng #{b.boxIndex} / {editingBoxes.length}
                            </span>
                            <span
                              style={{
                                fontSize: "11.5px",
                                color: "#64748b",
                                background: "#f8fafc",
                                padding: "2px 8px",
                                borderRadius: "4px",
                                fontWeight: 500,
                              }}
                            >
                              Số lượng: <strong style={{ color: "#0f172a" }}>{b.quantity || boxEditingItem.quantityPerBox} {boxEditingItem.unit || "Cái"}</strong>
                            </span>
                          </div>

                          {/* 2-Column Grid: Mã thùng & Vị trí kho */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1.3fr",
                              gap: "12px",
                              fontSize: "12px",
                            }}
                          >
                            <div>
                              <label style={{ color: "#334155", fontWeight: 600, display: "block", marginBottom: "3px" }}>
                                Mã định danh thùng *
                              </label>
                              <input
                                type="text"
                                className="sbm-input"
                                style={{ width: "100%", padding: "5px 10px", fontSize: "12px", fontWeight: 600 }}
                                value={b.boxCode || ""}
                                placeholder={`Ví dụ: TH-${String(b.boxIndex).padStart(2, "0")}...`}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingBoxes((prev) =>
                                    prev.map((item, idx) => (idx === realIndex ? { ...item, boxCode: val } : item))
                                  );
                                }}
                                required
                              />
                            </div>

                            <div>
                              <label style={{ color: "#0f766e", fontWeight: 700, display: "block", marginBottom: "3px" }}>
                                Vị trí lưu kho cho thùng này *
                              </label>
                              <select
                                className="sbm-input"
                                style={{
                                  width: "100%",
                                  padding: "5px 10px",
                                  fontSize: "12px",
                                  fontWeight: 600,
                                  borderColor: b.locationId ? "#0d9488" : "#f59e0b",
                                  background: b.locationId ? "#ffffff" : "#fffbeb",
                                }}
                                value={b.locationId || ""}
                                onChange={(e) => {
                                  const val = e.target.value ? Number(e.target.value) : "";
                                  setEditingBoxes((prev) =>
                                    prev.map((item, idx) => (idx === realIndex ? { ...item, locationId: val } : item))
                                  );
                                }}
                                required
                              >
                                <option value="">-- Chọn vị trí kệ linh kiện --</option>
                                {sparePartLocationsList.map((loc) => (
                                  <option key={loc.locationId} value={loc.locationId}>
                                    {loc.locationName || loc.zone} ({loc.locationCode})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Pagination Bar (Bottom) */}
                  {totalBoxPages > 1 && (
                    <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "6px", marginTop: "4px" }}>
                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-xs"
                        style={{ fontSize: "11px", padding: "2px 8px" }}
                        disabled={currentBoxPage <= 1}
                        onClick={() => setBoxModalPage((p) => Math.max(1, p - 1))}
                      >
                        ◄ Trang trước
                      </button>

                      {Array.from({ length: totalBoxPages }, (_, i) => i + 1).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setBoxModalPage(p)}
                          style={{
                            minWidth: "26px",
                            height: "26px",
                            padding: "0 6px",
                            borderRadius: "6px",
                            border: p === currentBoxPage ? "1px solid #0d9488" : "1px solid #cbd5e1",
                            background: p === currentBoxPage ? "#0d9488" : "#ffffff",
                            color: p === currentBoxPage ? "#ffffff" : "#475569",
                            fontWeight: "700",
                            fontSize: "11.5px",
                            cursor: "pointer",
                          }}
                        >
                          {p}
                        </button>
                      ))}

                      <button
                        type="button"
                        className="sbm-btn sbm-btn-outline sbm-btn-xs"
                        style={{ fontSize: "11px", padding: "2px 8px" }}
                        disabled={currentBoxPage >= totalBoxPages}
                        onClick={() => setBoxModalPage((p) => Math.min(totalBoxPages, p + 1))}
                      >
                        Trang sau ►
                      </button>
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div
                  style={{
                    padding: "14px 22px",
                    background: "#f8fafc",
                    borderTop: "1px solid #e2e8f0",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <div style={{ fontSize: "12px", color: assignedCount === editingBoxes.length ? "#16a34a" : "#d97706", fontWeight: 600 }}>
                    {assignedCount === editingBoxes.length
                      ? `✓ Đã chọn vị trí cho toàn bộ ${editingBoxes.length} thùng.`
                      : `⚠️ Đã chọn vị trí cho ${assignedCount} / ${editingBoxes.length} thùng.`}
                  </div>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-outline sbm-btn-sm"
                      onClick={() => setBoxEditingItem(null)}
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      className="sbm-btn sbm-btn-sm"
                      style={{ background: "#0d9488", color: "#fff", borderColor: "#0d9488", fontWeight: 700, padding: "6px 16px" }}
                      onClick={async () => {
                        // Kiểm tra mã thùng
                        const emptyCodeBox = editingBoxes.find((b) => !b.boxCode || !b.boxCode.trim());
                        if (emptyCodeBox) {
                          await modal.alert(`Vui lòng nhập mã định danh cho Thùng #${emptyCodeBox.boxIndex}!`, "Thông báo", { variant: "warning" });
                          setBoxModalPage(Math.ceil(emptyCodeBox.boxIndex / BOX_PER_PAGE));
                          return;
                        }

                        // Kiểm tra vị trí kho cho từng thùng
                        const unassignedBox = editingBoxes.find((b) => !b.locationId);
                        if (unassignedBox) {
                          await modal.alert(`Vui lòng chọn vị trí lưu kho cho Thùng #${unassignedBox.boxIndex}!`, "Thông báo", { variant: "warning" });
                          setBoxModalPage(Math.ceil(unassignedBox.boxIndex / BOX_PER_PAGE));
                          return;
                        }

                        // Lưu vào danh sách
                        setExtraItems((prev) =>
                          prev.map((it) =>
                            it.id === boxEditingItem.id
                              ? {
                                  ...it,
                                  boxes: editingBoxes,
                                  locationId: editingBoxes[0]?.locationId || it.locationId,
                                }
                              : it
                          )
                        );
                        setBoxEditingItem(null);
                      }}
                    >
                      ✓ Hoàn tất &amp; Lưu mã thùng, vị trí kho
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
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

      await modal.alert(`Tạo đơn đặt hàng ${poForm.batchCode} thành công!`, "Thành công", { variant: "success" });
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
      <main className="personnel-main sbm-main-wrapper">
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
                              type="text"
                              inputMode="numeric"
                              className="sbm-input"
                              style={{ height: "36px" }}
                              placeholder="VD: 50.000.000"
                              required
                              value={formatVndInput(item.proposedPurchasePrice)}
                              onChange={(event) =>
                                updatePurchaseOrderItem(
                                  index,
                                  "proposedPurchasePrice",
                                  sanitizeVndInput(event.target.value)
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
                              type="text"
                              inputMode="numeric"
                              required
                              className="sbm-input"
                              style={{ height: "36px" }}
                              placeholder="VD: 150.000"
                              value={formatVndInput(item.proposedPurchasePrice)}
                              onChange={(event) =>
                                updatePurchaseOrderItem(
                                  index,
                                  "proposedPurchasePrice",
                                  sanitizeVndInput(event.target.value)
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
