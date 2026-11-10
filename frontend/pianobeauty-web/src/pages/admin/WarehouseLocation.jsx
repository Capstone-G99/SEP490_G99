import { containerStockHistory } from '../../services/containerStockHistory';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authStorage";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import instrumentService from "../../api/instrumentService";
import inventoryService from "../../api/inventoryService";
import sparePartService from "../../api/sparePartService";
import repairService from "../../api/repairService";
import { warehouseLocationService } from "../../api/masterDataService";
import modal from "../../services/modalService";
import accessoryService from "../../api/accessoryService";
import { parsePickingSlip, getPartStockContainers, extractBoxCode } from "../../utils/repairPickingHelper";
import { apiErrorMessage } from "../../api/apiError";
import { instrumentHoldLabel } from "../../utils/storageLocations";
import { 
  Music, Boxes, Package, Plus, Trash2, Edit3,
  Layers, Search, CheckCircle2,
  AlertCircle, X, ChevronDown, ChevronRight, RefreshCw,
  FolderTree, Grid, Calendar, FileText,
  History, Archive,
  Move, Sparkles, GripVertical
} from "lucide-react";
import "./WarehouseLocation.css";
import WarehouseFloorPlan from "../../components/admin/WarehouseFloorPlan";
import { floorCategory, isOpenFloorStorage, openFloorZoneName } from "../../utils/warehouseFloorPlan";
import { planInstrumentCellInsertion } from "../../utils/instrumentCellInsertion";
import { getInstrumentCellSequence, parseLocationGridPos, getInstrumentGridRows as getDãyGridRows } from "../../utils/instrumentGrid";
export { parseLocationGridPos, getDãyGridRows };

export const getInstrumentZoneName = (loc) => {
  const category = getCategoryKey(loc);
  if (isOpenFloorStorage(category)) return openFloorZoneName(loc, category);
  const z = String(loc?.zone || '').trim();
  if (z) {
    if (z.toUpperCase() === 'ACOUSTIC') return 'Khu vực Đàn cơ';
    if (z.toLowerCase() === 'mới' || z.toUpperCase() === 'NEW') return 'Khu vực Đàn Mới';
    if (z.toLowerCase() === 'cũ' || z.toUpperCase() === 'USED') return 'Khu vực Đàn Cũ';
    if (z.toUpperCase() === 'ELECTRIC') return 'Khu vực Đàn điện';
    if (z.toLowerCase() === 'đã sửa chữa' || z.toUpperCase() === 'REPAIRED') return 'Khu vực Đàn Đã Sửa Chữa';
    if (z.toLowerCase() === 'phụ kiện' || z.toUpperCase() === 'ACCESSORY') return 'Khu vực Phụ Kiện';
    return z;
  }
  const catConfig = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.ACOUSTIC;
  return `Khu vực ${catConfig.label}`;
};

export const getInstrumentAisleName = (loc) => loc?.aisle || "Dãy chung";
export const getInstrumentRowName = (loc) => getInstrumentAisleName(loc);
const getSuggestedRackName = ({ rack, aisle, zone }) => {
  const rackName = String(rack || '').trim();
  if (!rackName) return '';
  const aisleName = String(aisle || '').trim();
  const zoneName = String(zone || '').trim();
  return [
    /^Kệ(?:\s|$)/i.test(rackName) ? rackName : `Kệ ${rackName}`,
    aisleName && (/^Dãy(?:\s|$)/i.test(aisleName) ? aisleName : `Dãy ${aisleName}`),
    zoneName && (/^Khu(?:\s|$)/i.test(zoneName) ? zoneName : `Khu vực ${zoneName}`),
  ].filter(Boolean).join(' - ');
};

const updateSuggestedRackName = (previous, updated) => {
  const previousName = String(previous.locationName || '').trim();
  if (!previousName || previousName === getSuggestedRackName(previous)
    || previousName === getSuggestedRackName({ rack: previous.rack })) {
    updated.locationName = getSuggestedRackName(updated);
  }
};

const INSTRUMENT_ROW_PLACEHOLDER = '__INSTRUMENT_ROW_PLACEHOLDER__';
const isInstrumentRowPlaceholder = (loc) => loc?.description === INSTRUMENT_ROW_PLACEHOLDER;
const getAisleKey = (type, zone, aisle) => JSON.stringify([type, zone, aisle]);
const normalizeSearchText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/Đ/g, 'D')
  .toLocaleLowerCase('vi');
const getInstrumentDisplayName = (instrument) => {
  const displayName = [instrument?.brandName, instrument?.modelName]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' ');
  return displayName || 'Đàn chưa xác định';
};


export const CATEGORY_CONFIG = {
  ACOUSTIC: { key: 'ACOUSTIC', label: 'Đàn cơ', fullLabel: 'Đàn cơ', color: '#7c3aed', bgColor: '#f5f3ff', borderColor: '#ddd6fe', icon: '🎹', hasCells: true },
  ELECTRIC: { key: 'ELECTRIC', label: 'Đàn điện', fullLabel: 'Đàn điện', color: '#0284c7', bgColor: '#f0f9ff', borderColor: '#bae6fd', icon: '🎹', hasCells: true },
  LIQUIDATION: { key: 'LIQUIDATION', label: 'Đàn thanh lý', fullLabel: 'Đàn thanh lý', color: '#d97706', bgColor: '#fffbeb', borderColor: '#fde68a', icon: '🏷️', hasCells: false },
  ACCESSORY: { key: 'ACCESSORY', label: 'Phụ kiện', fullLabel: 'Phụ kiện', color: '#059669', bgColor: '#ecfdf5', borderColor: '#a7f3d0', icon: '📦', hasCells: false },
  REPAIRED: { key: 'REPAIRED', label: 'Đã sửa chữa', fullLabel: 'Đàn đã sửa chữa', color: '#0891b2', bgColor: '#ecfeff', borderColor: '#a5f3fc', icon: '🛠️', hasCells: true, legacy: true },
  LEGACY: { key: 'LEGACY', label: 'Chưa phân loại', fullLabel: 'Vị trí cũ chưa phân loại cơ/điện', color: '#64748b', bgColor: '#f8fafc', borderColor: '#cbd5e1', icon: '🎹', hasCells: true, legacy: true },
};

export const getCategoryKey = (loc) => {
  const category = floorCategory(loc);
  return category === 'SPARE_PART' ? 'LEGACY' : category;
};

export const getZoneCategoryKey = (zoneLocs, fallback = 'ACOUSTIC') => {
  if (!zoneLocs || zoneLocs.length === 0) return fallback;
  for (const loc of zoneLocs) {
    const k = getCategoryKey(loc);
    if (k && k !== 'ACOUSTIC') return k;
  }
  return getCategoryKey(zoneLocs[0]) || fallback;
};

export const generateNoCellCode = (aisleName, categoryKey) => {
  const rawAisle = String(aisleName || '').trim();
  const cleanPrefix = rawAisle.replace(/^(dãy|hang|hàng|khu)\s+/i, '').trim() || rawAisle || 'K';
  const cleanCode = cleanPrefix.replace(/\s+/g, '-').toUpperCase();
  if (categoryKey === 'LIQUIDATION') {
    return cleanCode.startsWith('TL') ? cleanCode : `TL-${cleanCode}`;
  }
  if (categoryKey === 'ACCESSORY') {
    return cleanCode.startsWith('PK') ? cleanCode : `PK-${cleanCode}`;
  }
  return cleanCode;
};

export const displayDescription = (desc) => {
  return String(desc || '')
    .replace(/\s*\[cat:[A-Z_]+\]/gi, '')
    .replace(/\s*\[grid:\d+,[01]\]/g, '')
    .trim();
};



export const setLocationGridPos = (description, row, col) => {
  // Updating coordinates must retain category metadata used by storage pickers.
  const clean = String(description || '').replace(/\s*\[grid:\d+,[01]\]/g, '').trim();
  return clean ? `${clean} [grid:${row},${col}]` : `[grid:${row},${col}]`;
};



export default function WarehouseLocation() {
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

  const [activeTab, setActiveTab] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return ['INSTRUMENT', 'SPARE_PART', 'FLOOR_PLAN'].includes(tab) ? tab : 'FLOOR_PLAN';
  });
  const [locations, setLocations] = useState([]);
  const [archivedInstrumentLocations, setArchivedInstrumentLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [repairOrders, setRepairOrders] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("");
  const [selectedLocationId, setSelectedLocationId] = useState(() => Number(new URLSearchParams(window.location.search).get('locationId')) || null);
  const [isModalOpen, setIsModalOpen] = useState(() => !!new URLSearchParams(window.location.search).get('locationId'));
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createIntent, setCreateIntent] = useState('CELL');
  const isAddingRack = createIntent === 'SP_RACK';
  const [bulkQuantity, setBulkQuantity] = useState(5);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [isMapPanning, setIsMapPanning] = useState(false);
  const [expandedZones, setExpandedZones] = useState(() => new Set());
  const [highlightedAisleKey, setHighlightedAisleKey] = useState(null);
  const highlightedAisleRef = useRef(null);
  const toggleZone = key => setExpandedZones(previous => {
    const next = new Set(previous);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  });
  const [bulkDeleteRow, setBulkDeleteRow] = useState(null);
  const [selectedCellIds, setSelectedCellIds] = useState(() => new Set());
  const [isBulkRowSelecting, setIsBulkRowSelecting] = useState(false);
  const [selectedRowNames, setSelectedRowNames] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [isArrangementMenuOpen, setIsArrangementMenuOpen] = useState(false);
  const [arrangementMode, setArrangementMode] = useState(null);
  const [dragSourceLocationId, setDragSourceLocationId] = useState(null);
  const [dragTargetLocationId, setDragTargetLocationId] = useState(null);
  const [isTransferringInstrument, setIsTransferringInstrument] = useState(false);
  const [smartArrangementPreview, setSmartArrangementPreview] = useState(null);
  const [isSmartArrangementLoading, setIsSmartArrangementLoading] = useState(false);
  const [isApplyingSmartArrangement, setIsApplyingSmartArrangement] = useState(false);
  const mapPanStateRef = useRef(null);
  const suppressMapClickRef = useRef(false);
  const arrangementMenuRef = useRef(null);
  const arrangementDragRef = useRef({ instrument: null, sourceLocationId: null });

  useEffect(() => {
    const handleGlobalClick = () => setContextMenu(null);
    const handleGlobalKeyDown = (e) => {
      if (e.key === 'Escape') setContextMenu(null);
    };
    window.addEventListener('click', handleGlobalClick);
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!error) return undefined;
    const timer = window.setTimeout(() => setError(""), 4500);
    return () => window.clearTimeout(timer);
  }, [error]);

  useEffect(() => {
    if (!successMessage) return undefined;
    const timer = window.setTimeout(() => setSuccessMessage(""), 4500);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const showToast = (message, type = 'error', title = null) => {
    setToast({
      message,
      type,
      title: title || (type === 'success' ? 'Thành công' : 'Không thể thực hiện'),
      id: Date.now(),
    });
  };

  const handleMapPointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (arrangementMode === 'MANUAL') return;
    if (event.target.closest('button, input, select, textarea, a')) return;

    const horizontalScroller = event.currentTarget;
    const verticalScroller = horizontalScroller.closest('.personnel-main');
    mapPanStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startLeft: horizontalScroller.scrollLeft,
      startTop: verticalScroller?.scrollTop || 0,
      horizontalScroller,
      verticalScroller,
      moved: false,
    };
  };

  const handleMapPointerMove = (event) => {
    const pan = mapPanStateRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - pan.startX;
    const deltaY = event.clientY - pan.startY;
    if (!pan.moved && Math.hypot(deltaX, deltaY) < 5) return;

    if (!pan.moved) {
      pan.moved = true;
      pan.horizontalScroller.setPointerCapture(event.pointerId);
      setIsMapPanning(true);
    }
    pan.horizontalScroller.scrollLeft = pan.startLeft - deltaX;
    if (pan.verticalScroller) pan.verticalScroller.scrollTop = pan.startTop - deltaY;
    event.preventDefault();
  };

  const finishMapPan = (event) => {
    const pan = mapPanStateRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;

    suppressMapClickRef.current = pan.moved;
    if (pan.horizontalScroller.hasPointerCapture(event.pointerId)) {
      pan.horizontalScroller.releasePointerCapture(event.pointerId);
    }
    mapPanStateRef.current = null;
    setIsMapPanning(false);
    window.setTimeout(() => {
      suppressMapClickRef.current = false;
    }, 0);
  };

  const handleMapClickCapture = (event) => {
    if (!suppressMapClickRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    suppressMapClickRef.current = false;
  };

  // Rack Container Lifecycle & History Modal State
  const [historyModalRack, setHistoryModalRack] = useState(null);
  const [historyFilterTab, setHistoryFilterTab] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'DEPLETED'
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [manualDepletedMap, setManualDepletedMap] = useState(() => {
    try {
      const stored = localStorage.getItem('warehouse_depleted_containers');
      return stored ? JSON.parse(stored) : {};
    } catch (e) {
      return {};
    }
  });

  // Search & Filter. For instruments this value is a row name; for spare parts it is a zone.
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedZoneFilter, setSelectedZoneFilter] = useState("");
  const [isGroupFilterOpen, setIsGroupFilterOpen] = useState(false);
  const [groupFilterSearch, setGroupFilterSearch] = useState("");
  const groupFilterRef = useRef(null);

  useEffect(() => {
    const handleOutsidePointerDown = (event) => {
      if (!groupFilterRef.current?.contains(event.target)) {
        setIsGroupFilterOpen(false);
        setGroupFilterSearch("");
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, []);

  useEffect(() => {
    const handleOutsidePointerDown = (event) => {
      if (!arrangementMenuRef.current?.contains(event.target)) {
        setIsArrangementMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, []);

  useEffect(() => {
    setIsGroupFilterOpen(false);
    setGroupFilterSearch("");
    setIsBulkRowSelecting(false);
    setSelectedRowNames(new Set());
    setIsArrangementMenuOpen(false);
    setArrangementMode(null);
    arrangementDragRef.current = { instrument: null, sourceLocationId: null };
    setDragSourceLocationId(null);
    setDragTargetLocationId(null);
  }, [activeTab]);

  useEffect(() => {
    if (!highlightedAisleKey || activeTab === 'FLOOR_PLAN') return undefined;
    const frame = window.requestAnimationFrame(() => {
      const aisle = highlightedAisleRef.current;
      if (!aisle) return;
      aisle.focus({ preventScroll: true });
      aisle.scrollIntoView({ block: 'start', inline: 'nearest',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [highlightedAisleKey, activeTab]);

  const handleSelectFloorRow = row => {
    const location = locations.find(loc => row.locationIds.some(id => Number(id) === Number(loc.locationId)));
    if (!location) {
      showToast('Dãy này không còn vị trí kho. Vui lòng tải lại sơ đồ.');
      return;
    }
    const tab = location.locationType === 'SPARE_PART' ? 'SPARE_PART' : 'INSTRUMENT';
    const zone = tab === 'INSTRUMENT' ? getInstrumentZoneName(location) : (location.zone || 'Khu vực chung');
    const aisle = location.aisle || 'Dãy chung';
    setSearchTerm('');
    setSelectedZoneFilter('');
    setSelectedCategoryFilter('');
    setSelectedLocationId(null);
    setIsModalOpen(false);
    setExpandedZones(previous => new Set([...previous, `${tab}:${zone}`]));
    setHighlightedAisleKey(getAisleKey(tab, zone, isOpenFloorStorage(getCategoryKey(location)) ? zone : aisle));
    setActiveTab(tab);
  };

  // Create Form State: For spare parts, location is configured up to Rack (Zone -> Aisle -> Rack)
  const initialForm = {
    locationType: 'INSTRUMENT',
    category: 'ACOUSTIC',
    zone: '',
    aisle: '',
    rack: '',
    cellCount: '',
    quantityBox: '',
    locationCode: '',
    locationName: '',
    description: '',
    restoreLocationId: null,
  };
  const [form, setForm] = useState(initialForm);

  // Edit Form State
  const initialEditForm = {
    locationId: null,
    locationCode: '',
    locationName: '',
    description: '',
    locationType: 'INSTRUMENT',
    category: 'ACOUSTIC',
    zone: '',
    aisle: '',
    rack: '',
    quantityBox: '',
  };
  const [editForm, setEditForm] = useState(initialEditForm);
  const [editError, setEditError] = useState('');
  const [editRackError, setEditRackError] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const isEditingRack = editForm.locationType === 'SPARE_PART';
  const canEditRack = isEditingRack || CATEGORY_CONFIG[editForm.category]?.hasCells;

  // Load all warehouse data
  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [locResult, archivedLocResult, instResult, spResult, repResult, accResult] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }),
        warehouseLocationService.getAll({ isActive: false }).catch(() => []),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
        repairService.getOrders().catch(() => []),
        accessoryService.getAll().catch(() => []),
      ]);
      setLocations(Array.isArray(locResult) ? locResult : []);
      setArchivedInstrumentLocations((Array.isArray(archivedLocResult) ? archivedLocResult : [])
        .filter(l => (l.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT'));
      setInstruments((Array.isArray(instResult) ? instResult : [])
        .filter(item => String(item.status || '').toLowerCase() !== 'scrapped'));
      setSpareParts(Array.isArray(spResult) ? spResult : []);
      setRepairOrders(Array.isArray(repResult) ? repResult : []);
      setAccessories(Array.isArray(accResult) ? accResult : []);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải dữ liệu vị trí kho."));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAllTestInventory = async () => {
    const confirmed = await modal.confirm({
      title: "Xóa toàn bộ dữ liệu test",
      message: 'Xóa toàn bộ dữ liệu hàng hóa để test? Thao tác này sẽ xóa tất cả đàn, phụ kiện và linh kiện đang có trong hệ thống, nhưng giữ nguyên sơ đồ hàng/ô kho.',
      variant: 'danger',
      confirmText: 'Xác nhận xóa hết'
    });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
      const result = await warehouseLocationService.clearInventoryTestData();
      const clearedCount = Number(result?.clearedInstruments || 0)
        + Number(result?.clearedAccessories || 0)
        + Number(result?.clearedSpareParts || 0);

      localStorage.removeItem('warehouse_depleted_containers');
      setManualDepletedMap({});
      setSelectedLocationId(null);
      setIsModalOpen(false);
      await loadData();
      setSuccessMessage(`Đã dọn sạch ${clearedCount} mặt hàng test và giải phóng toàn bộ vị trí kho.`);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa toàn bộ dữ liệu hàng hóa test."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (role && !isOwner) return;
    loadData();
  }, [role, isOwner]);

  useEffect(() => {
    if (!isOwner) return;
    const refresh = () => { loadData(); };
    const onStorage = (event) => {
      if (event.key === 'pb_warehouse_transfer_tasks' || event.key === 'pb_inventory_stock_revision') refresh();
    };
    window.addEventListener('instruments-updated', refresh);
    window.addEventListener('inventory-stock-updated', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('instruments-updated', refresh);
      window.removeEventListener('inventory-stock-updated', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [isOwner]);

  // Helper to extract base container name without disambiguation suffixes like " (TG1)" or " (Thùng 1)"
  const cleanBaseContainerName = (name) => {
    if (!name) return '';
    return name.replace(/\s*\([^)]*\)\s*$/, '').trim().toUpperCase();
  };

  // Collect all withdrawals from repair orders and cached picking slips
  const allWithdrawals = useMemo(() => {
    const list = [];
    const seen = new Set();

    const addWithdrawal = (orderId, slipCode, technician, date, status, item) => {
      if (!item || !item.containerName || item.containerName === 'Kệ lưu trữ chung') return;
      const key = `${orderId}_${item.partName}_${item.containerName}_${item.boxId || ''}_${item.pickedQty}_${date}`;
      if (seen.has(key)) return;
      seen.add(key);

      list.push({
        repairOrderId: orderId,
        slipCode: slipCode || orderId,
        technician: technician || 'KTV Sửa chữa',
        partName: item.partName,
        containerName: (item.containerName || '').trim(),
        baseName: cleanBaseContainerName(item.containerName),
        boxId: item.boxId ? String(item.boxId) : null,
        receivingQuantityEntryId: item.receivingQuantityEntryId ? Number(item.receivingQuantityEntryId) : null,
        locationId: item.locationId != null ? Number(item.locationId) : null,
        locationCode: item.locationCode || null,
        pickedQty: Number(item.pickedQty) || 0,
        isDepleted: !!item.isDepleted,
        date: date || new Date().toISOString(),
        status: status || 'APPROVED'
      });
    };

    (repairOrders || []).forEach(order => {
      const slip = parsePickingSlip(order);
      if (slip && Array.isArray(slip.items)) {
        const date = order.completionDate || order.startDate || order.createdAt || slip.createdAt || new Date().toISOString();
        const tech = order.technicianUsername || slip.technicianName || 'KTV Sửa chữa';
        slip.items.forEach(item => {
          addWithdrawal(order.repairOrderId, slip.slipCode, tech, date, order.status, item);
        });
      }
    });

    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('repair_picking_slip_')) {
          const raw = localStorage.getItem(k);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && Array.isArray(parsed.items)) {
              const rId = parsed.repairOrderId || k.replace('repair_picking_slip_', '');
              const date = parsed.createdAt || parsed.date || new Date().toISOString();
              const tech = parsed.technicianName || 'KTV Sửa chữa';
              parsed.items.forEach(item => {
                addWithdrawal(rId, parsed.slipCode, tech, date, 'APPROVED', item);
              });
            }
          }
        }
      }
    } catch (e) {
      // ignore
    }

    list.sort((a, b) => new Date(a.date) - new Date(b.date));
    return list;
  }, [repairOrders]);

  // Toggle manual depleted status (with localStorage persistence)
  const toggleContainerDepleted = (containerName, locationId, receivingQuantityEntryId) => {
    const key = (receivingQuantityEntryId 
      ? `${locationId}_${receivingQuantityEntryId}` 
      : `${locationId}_${containerName}`
    ).toUpperCase();
    const fallbackKey = `${locationId}_${containerName}`.toUpperCase();

    const updated = { ...manualDepletedMap };
    if (updated[key]?.isDepleted || updated[fallbackKey]?.isDepleted) {
      delete updated[key];
      delete updated[fallbackKey];
    } else {
      updated[key] = {
        isDepleted: true,
        depletedAt: new Date().toISOString()
      };
    }
    setManualDepletedMap(updated);
    try {
      localStorage.setItem('warehouse_depleted_containers', JSON.stringify(updated));
    } catch (e) {}
  };

  // Helper calculating full container lifecycle per rack, distributing withdrawals sequentially across matching boxes
  const getRackContainerDetails = useCallback((locId, rawContainers) => {
    const liveLocation = locations.find(l => Number(l.locationId) === Number(locId));
    if (Array.isArray(liveLocation?.partStock)) {
      return getPartStockContainers(liveLocation).map(containerStockHistory);
    }
    if (!Array.isArray(rawContainers) || rawContainers.length === 0) return [];

    const numLocId = Number(locId);

    // Initialize container wrappers
    const boxList = rawContainers.map((c, idx) => {
      const rawInitial = Number(c.quantity) || 0;
      const cName = (c.containerName || '').trim();
      const baseName = cleanBaseContainerName(cName);
      const boxId = c.receivingQuantityEntryId 
        ? String(c.receivingQuantityEntryId) 
        : `${locId}_${c.containerName}_${idx}`;

      const manualKey = `${locId}_${c.receivingQuantityEntryId || c.containerName}`.toUpperCase();
      const manualFallbackKey = `${locId}_${c.containerName}`.toUpperCase();
      const isManuallyDepleted = !!(manualDepletedMap[manualKey]?.isDepleted || manualDepletedMap[manualFallbackKey]?.isDepleted);
      const manualDepletedAt = manualDepletedMap[manualKey]?.depletedAt || manualDepletedMap[manualFallbackKey]?.depletedAt;

      const matchingPart = spareParts.find(sp => 
        Number(sp.locationId) === Number(locId) && 
        (c.itemName && (sp.partName?.toLowerCase().includes(c.itemName.toLowerCase()) || c.itemName.toLowerCase().includes(sp.partName?.toLowerCase())))
      );
      const isSparePartZeroStock = matchingPart && matchingPart.stockQuantity === 0;

      return {
        raw: c,
        boxId,
        receivingQuantityEntryId: c.receivingQuantityEntryId ? Number(c.receivingQuantityEntryId) : null,
        containerName: c.containerName,
        baseName,
        boxCode: c.boxCode || extractBoxCode(c.notes) || c.containerName,
        notes: c.notes,
        receivingRecordId: c.receivingRecordId,
        receivingCode: c.receivingCode || (c.receivingRecordId ? `#${c.receivingRecordId}` : '—'),
        itemName: c.itemName || (matchingPart?.partName || 'Linh kiện'),
        receivedAt: c.receivedAt,
        initialQty: rawInitial,
        remainingQty: rawInitial,
        consumptions: [],
        isManuallyDepleted,
        manualDepletedAt,
        isSparePartZeroStock
      };
    });

    // Find withdrawals relevant to this location
    const rackWithdrawals = allWithdrawals.filter(w => {
      if (w.locationId != null && Number(w.locationId) === numLocId) return true;
      if (w.receivingQuantityEntryId && boxList.some(b => b.receivingQuantityEntryId === w.receivingQuantityEntryId)) return true;
      if (w.boxId && boxList.some(b => b.boxId === w.boxId)) return true;
      if (w.locationId == null && (
        boxList.some(b => b.containerName.trim().toUpperCase() === w.containerName.toUpperCase()) ||
        boxList.some(b => b.baseName === w.baseName)
      )) return true;
      return false;
    });

    const pendingWithdrawals = rackWithdrawals.map(w => ({
      ...w,
      remainingNeed: w.pickedQty
    }));

    // Step 1: Specific box match (by receivingQuantityEntryId, boxId, or exact containerName)
    pendingWithdrawals.forEach(w => {
      if (w.remainingNeed <= 0) return;

      let targetBox = null;
      if (w.receivingQuantityEntryId) {
        targetBox = boxList.find(b => b.receivingQuantityEntryId === w.receivingQuantityEntryId);
      }
      if (!targetBox && w.boxId) {
        targetBox = boxList.find(b => b.boxId === w.boxId);
      }
      if (!targetBox && w.containerName) {
        const exactMatches = boxList.filter(b => b.containerName.trim().toUpperCase() === w.containerName.trim().toUpperCase());
        if (exactMatches.length === 1) {
          targetBox = exactMatches[0];
        }
      }

      if (targetBox) {
        const take = Math.min(w.remainingNeed, Math.max(0, targetBox.remainingQty));
        const recordedQty = take > 0 ? take : w.remainingNeed;
        targetBox.consumptions.push({
          repairOrderId: w.repairOrderId,
          slipCode: w.slipCode,
          technician: w.technician,
          partName: w.partName,
          initialPickedQty: Number(w.pickedQty) || recordedQty,
          pickedQty: w.usedQuantity != null ? Number(w.usedQuantity) : recordedQty,
          usedQuantity: w.usedQuantity,
          returnedQuantity: Number(w.returnedQuantity) || 0,
          date: w.date,
          returnedAt: w.returnedAt,
          isDepleted: w.isDepleted,
          status: w.status
        });
        targetBox.remainingQty = Math.max(0, targetBox.remainingQty - recordedQty);
        w.remainingNeed -= recordedQty;
      }
    });

    // Step 2: Sequential (FIFO) allocation across candidate boxes on this rack for unassigned/generic withdrawals
    pendingWithdrawals.forEach(w => {
      if (w.remainingNeed <= 0) return;

      const candidateBoxes = boxList.filter(b => {
        if (b.baseName && w.baseName && b.baseName === w.baseName) return true;
        if (b.itemName && w.partName && (
          b.itemName.toLowerCase().includes(w.partName.toLowerCase()) ||
          w.partName.toLowerCase().includes(b.itemName.toLowerCase())
        )) return true;
        return false;
      });

      for (const b of candidateBoxes) {
        if (w.remainingNeed <= 0) break;
        if (b.remainingQty <= 0) continue;

        const take = Math.min(b.remainingQty, w.remainingNeed);
        b.consumptions.push({
          repairOrderId: w.repairOrderId,
          slipCode: w.slipCode,
          technician: w.technician,
          partName: w.partName,
          initialPickedQty: Number(w.pickedQty) || take,
          pickedQty: w.usedQuantity != null ? Number(w.usedQuantity) : take,
          usedQuantity: w.usedQuantity,
          returnedQuantity: Number(w.returnedQuantity) || 0,
          date: w.date,
          returnedAt: w.returnedAt,
          isDepleted: take === b.remainingQty || w.isDepleted,
          status: w.status
        });
        b.remainingQty -= take;
        w.remainingNeed -= take;
      }

      if (w.remainingNeed > 0 && candidateBoxes.length > 0) {
        const firstBox = candidateBoxes[0];
        firstBox.consumptions.push({
          repairOrderId: w.repairOrderId,
          slipCode: w.slipCode,
          technician: w.technician,
          partName: w.partName,
          initialPickedQty: Number(w.pickedQty) || w.remainingNeed,
          pickedQty: w.usedQuantity != null ? Number(w.usedQuantity) : w.remainingNeed,
          usedQuantity: w.usedQuantity,
          returnedQuantity: Number(w.returnedQuantity) || 0,
          date: w.date,
          returnedAt: w.returnedAt,
          isDepleted: true,
          status: w.status
        });
        firstBox.remainingQty = Math.max(0, firstBox.remainingQty - w.remainingNeed);
        w.remainingNeed = 0;
      }
    });

    // Finalize each container detail object
    return boxList.map(b => {
      let finalRemaining = b.remainingQty;
      if (b.isSparePartZeroStock || b.isManuallyDepleted) {
        finalRemaining = 0;
      }
      finalRemaining = Math.max(0, finalRemaining);

      const totalPicked = b.consumptions.reduce((sum, u) => sum + (Number(u.initialPickedQty ?? u.pickedQty) || 0), 0);
      const totalReturned = b.consumptions.reduce((sum, u) => sum + (Number(u.returnedQuantity) || 0), 0);
      const hasDepletedFlag = b.consumptions.some(u => u.isDepleted);
      const isDepleted = finalRemaining <= 0 || b.isManuallyDepleted || (hasDepletedFlag && finalRemaining <= 0);

      const depletedAt = b.manualDepletedAt || null;
      const legacyHistory = containerStockHistory({ receivedQuantity: b.initialQty, quantity: finalRemaining,
        withdrawals: b.consumptions.map(u => ({ ...u, quantity: u.initialPickedQty ?? u.pickedQty,
          technicianName: u.technician, issuedAt: u.date })) });

      return {
        ...legacyHistory,
        boxId: b.boxId,
        receivingQuantityEntryId: b.receivingQuantityEntryId,
        containerName: b.containerName,
        boxCode: b.boxCode,
        receivingRecordId: b.receivingRecordId,
        receivingCode: b.receivingCode,
        itemName: b.itemName,
        receivedAt: b.receivedAt,
        initialQty: b.initialQty,
        consumedQty: b.consumptions.reduce((sum, u) => sum + (Number(u.usedQuantity) || 0), 0),
        depletionReason: b.isManuallyDepleted ? "Đánh dấu hết thủ công; chưa xác định nguyên nhân." : "Dữ liệu cũ chưa đủ chứng từ để xác định nguyên nhân hết hàng.",
        totalPicked,
        totalReturned,
        remainingQty: finalRemaining,
        isDepleted,
        depletedAt,
        consumptions: b.consumptions,
        isManuallyDepleted: b.isManuallyDepleted
      };
    });
  }, [allWithdrawals, manualDepletedMap, spareParts, locations]);

  // Backward-compatible wrapper for single container lookup
  const getContainerDetail = (locId, c) => {
    return getRackContainerDetails(locId, [c])[0] || {};
  };

  // Split locations by type (only active locations)
  const instrumentLocations = useMemo(() => {
    return locations
      .filter(l => l.isActive !== false)
      .filter(l => (l.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT');
  }, [locations]);

  const sparePartLocations = useMemo(() => {
    return locations
      .filter(l => l.isActive !== false)
      .filter(l => (l.locationType || '').toUpperCase() === 'SPARE_PART');
  }, [locations]);

  const instrumentLayoutLocations = useMemo(() => {
    const activeIds = new Set(instrumentLocations.map(loc => loc.locationId));
    return [
      ...instrumentLocations,
      ...archivedInstrumentLocations.filter(loc =>
        !activeIds.has(loc.locationId) && (loc.aisle || loc.zone)
      ),
    ];
  }, [instrumentLocations, archivedInstrumentLocations]);

  // Current list based on active tab
  const currentLocations = activeTab === 'INSTRUMENT' ? instrumentLayoutLocations : sparePartLocations;

  // Filtered by search and row/zone
  const filteredLocations = useMemo(() => {
    return currentLocations.filter(loc => {
      const matchSearch = 
        !searchTerm.trim() ||
        (loc.locationCode && loc.locationCode.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.locationName && loc.locationName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.rack && loc.rack.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.aisle && loc.aisle.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.zone && loc.zone.toLowerCase().includes(searchTerm.toLowerCase()));

      const groupValue = activeTab === 'INSTRUMENT' ? getInstrumentZoneName(loc) : loc.zone;
      const matchGroup = !selectedZoneFilter || groupValue === selectedZoneFilter;
      const matchCategory = !selectedCategoryFilter || (
        activeTab === 'INSTRUMENT' && getCategoryKey(loc) === selectedCategoryFilter
      );
      return matchSearch && matchGroup && matchCategory;
    });
  }, [currentLocations, searchTerm, selectedZoneFilter, selectedCategoryFilter, activeTab]);

  // Distinct zones for instruments and spare parts.
  const availableGroups = useMemo(() => {
    const set = new Set();
    currentLocations.forEach(l => {
      const value = activeTab === 'INSTRUMENT' ? getInstrumentZoneName(l) : l.zone;
      if (value) set.add(value);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [currentLocations, activeTab]);

  const availableInstrumentZones = useMemo(() => {
    const set = new Set();
    instrumentLayoutLocations.forEach(l => {
      const z = getInstrumentZoneName(l);
      if (z) set.add(z);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [instrumentLayoutLocations]);

  const availableInstrumentAisles = useMemo(() => {
    const set = new Set();
    instrumentLayoutLocations.forEach(l => {
      const a = (l.aisle || '').trim();
      if (a) set.add(a);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [instrumentLayoutLocations]);

  const searchableGroups = useMemo(() => {
    const query = normalizeSearchText(groupFilterSearch.trim());
    if (!query) return availableGroups;
    return availableGroups.filter(group => normalizeSearchText(group).includes(query));
  }, [availableGroups, groupFilterSearch]);

  // Helpers to get items associated with a location
  const getInstrumentsAtLocation = (locId) => {
    return instruments.filter(i => Number(i.locationId) === Number(locId));
  };
  const isInstrumentCellUnavailable = (location) =>
    Boolean(location.instrumentHold) || getInstrumentsAtLocation(location.locationId).length > 0;

  const resetArrangementDrag = () => {
    arrangementDragRef.current = { instrument: null, sourceLocationId: null };
    setDragSourceLocationId(null);
    setDragTargetLocationId(null);
  };

  const startManualArrangement = () => {
    setArrangementMode('MANUAL');
    setIsArrangementMenuOpen(false);
    setBulkDeleteRow(null);
    setSelectedCellIds(new Set());
    setContextMenu(null);
    closeLocationInspector();
  };

  const finishManualArrangement = () => {
    setArrangementMode(null);
    setIsArrangementMenuOpen(false);
    resetArrangementDrag();
  };

  const previewSmartArrangement = async () => {
    setArrangementMode(null);
    setIsArrangementMenuOpen(false);
    resetArrangementDrag();
    setIsSmartArrangementLoading(true);
    try {
      const preview = await inventoryService.previewSmartArrangement();
      setSmartArrangementPreview(preview);
    } catch (cause) {
      showToast(apiErrorMessage(cause, 'Không thể tạo bản xem trước sắp xếp thông minh.'));
    } finally {
      setIsSmartArrangementLoading(false);
    }
  };

  const applySmartArrangement = async () => {
    if (!smartArrangementPreview?.planId || !smartArrangementPreview?.hasChanges) return;

    const confirmed = await modal.confirm({
      title: 'Áp dụng đề xuất sắp xếp kho',
      message: `Áp dụng ${smartArrangementPreview.locationUpdateCount} thay đổi khu vực/dãy và ${smartArrangementPreview.moveCount} lượt chuyển đàn?`,
      variant: 'primary',
      confirmText: 'Áp dụng đề xuất'
    });
    if (!confirmed) return;

    setIsApplyingSmartArrangement(true);
    try {
      const result = await inventoryService.applySmartArrangement(smartArrangementPreview.planId);
      setSmartArrangementPreview(null);
      await loadData();
      showToast(
        `Đã cập nhật ${result.updatedLocationCount} ô và chuyển ${result.movedInstrumentCount} đàn.`,
        'success',
        'Đã áp dụng đề xuất'
      );
    } catch (cause) {
      showToast(apiErrorMessage(cause, 'Không thể áp dụng đề xuất sắp xếp kho.'));
      await loadData();
    } finally {
      setIsApplyingSmartArrangement(false);
    }
  };

  const selectArrangementSource = (location, instrument) => {
    arrangementDragRef.current = {
      instrument,
      sourceLocationId: location.locationId
    };
    setDragSourceLocationId(location.locationId);
    setDragTargetLocationId(null);
  };

  const handleArrangementDragStart = (event, location, instrument) => {
    if (arrangementMode !== 'MANUAL' || !instrument || location.instrumentHold || isTransferringInstrument) {
      event.preventDefault();
      return;
    }

    event.stopPropagation();
    selectArrangementSource(location, instrument);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(instrument.instrumentId));
  };

  const canDropInstrumentAtLocation = (location, isOccupied) => (
    arrangementMode === 'MANUAL' &&
    arrangementDragRef.current.instrument &&
    !isTransferringInstrument &&
    location?.isActive !== false &&
    !location?.instrumentHold &&
    String(location?.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT' &&
    Number(location?.locationId) !== Number(arrangementDragRef.current.sourceLocationId) &&
    !isOccupied
  );

  const handleArrangementDragOver = (event, location, isOccupied) => {
    if (!canDropInstrumentAtLocation(location, isOccupied)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    if (Number(dragTargetLocationId) !== Number(location.locationId)) {
      setDragTargetLocationId(location.locationId);
    }
  };

  const handleArrangementDragLeave = (event, location) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (Number(dragTargetLocationId) === Number(location.locationId)) {
      setDragTargetLocationId(null);
    }
  };

  const confirmArrangementMove = async (targetLocation, isOccupied) => {
    const instrument = arrangementDragRef.current.instrument;
    const sourceLocation = locations.find(
      location => Number(location.locationId) === Number(arrangementDragRef.current.sourceLocationId)
    );
    const isValidTarget = canDropInstrumentAtLocation(targetLocation, isOccupied);
    setDragTargetLocationId(null);

    if (!instrument || !sourceLocation || !isValidTarget) {
      showToast('Chỉ có thể chuyển đàn sang một ô nhạc cụ đang trống.');
      return;
    }

    const instrumentName = getInstrumentDisplayName(instrument);
    const confirmed = await modal.confirm({
      title: 'Xác nhận chuyển vị trí đàn',
      message: `Chuyển ${instrumentName} từ ô ${sourceLocation.locationCode} sang ô ${targetLocation.locationCode}?`,
      variant: 'primary',
      confirmText: 'Xác nhận chuyển'
    });
    if (!confirmed) return;

    setIsTransferringInstrument(true);
    try {
      await inventoryService.transferInstrument({
        instrumentId: instrument.instrumentId,
        toLocationId: targetLocation.locationId,
        notes: `Manual warehouse arrangement: ${sourceLocation.locationCode} -> ${targetLocation.locationCode}`
      });
      await loadData();
      showToast(
        `Đã chuyển ${instrumentName} sang ô ${targetLocation.locationCode}.`,
        'success'
      );
    } catch (cause) {
      showToast(apiErrorMessage(cause, 'Không thể chuyển đàn sang vị trí mới.'));
      await loadData();
    } finally {
      setIsTransferringInstrument(false);
      resetArrangementDrag();
    }
  };

  const handleArrangementDrop = (event, targetLocation, isOccupied) => {
    event.preventDefault();
    event.stopPropagation();
    void confirmArrangementMove(targetLocation, isOccupied);
  };

  const handleArrangementCellTap = (location, instrument) => {
    if (isTransferringInstrument) return;
    if (location.instrumentHold) {
      showToast(instrumentHoldLabel(location.instrumentHold));
      return;
    }
    if (instrument) {
      if (Number(location.locationId) === Number(arrangementDragRef.current.sourceLocationId)) resetArrangementDrag();
      else selectArrangementSource(location, instrument);
    } else if (arrangementDragRef.current.instrument) {
      void confirmArrangementMove(location, false);
    }
  };

  const getAccessoriesAtLocation = (locId) => {
    return accessories.filter(a => Number(a.locationId) === Number(locId));
  };

  const getSparePartsAtLocation = (locId) => {
    const location = locations.find(l => Number(l.locationId) === Number(locId));
    const directParts = spareParts.filter(sp => {
      const partLocId = sp.locationId != null ? sp.locationId : sp.LocationId;
      return Number(partLocId) === Number(locId) ||
        (location && (sp.locationCode || sp.LocationCode) && (sp.locationCode || sp.LocationCode) === location.locationCode);
    });

    if (Array.isArray(location?.partStock) && location.partStock.length > 0) {
      const quantities = new Map();
      location.partStock.forEach(s => quantities.set(s.sparePartId, (quantities.get(s.sparePartId) || 0) + s.remainingQuantity));
      const fromPartStock = [...quantities].filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({
        ...spareParts.find(p => (p.sparePartId || p.SparePartId) === id), sparePartId: id, stockQuantity: quantity,
      }));
      const mergedMap = new Map();
      directParts.forEach(p => mergedMap.set(p.sparePartId || p.SparePartId, p));
      fromPartStock.forEach(p => mergedMap.set(p.sparePartId || p.SparePartId, p));
      return Array.from(mergedMap.values());
    }

    return directParts;
  };

  // Selected Location & its stored items
  const selectedLocation = useMemo(() => {
    if (!selectedLocationId) return null;
    return locations.find(l => Number(l.locationId) === Number(selectedLocationId)) || null;
  }, [selectedLocationId, locations]);

  const selectedLocationInstruments = useMemo(() => {
    if (!selectedLocation) return [];
    return getInstrumentsAtLocation(selectedLocation.locationId);
  }, [selectedLocation, instruments]);

  const selectedLocationAccessories = useMemo(() => {
    if (!selectedLocation) return [];
    return getAccessoriesAtLocation(selectedLocation.locationId);
  }, [selectedLocation, accessories]);

  const selectedLocationSpareParts = useMemo(() => {
    if (!selectedLocation) return [];
    return getSparePartsAtLocation(selectedLocation.locationId);
  }, [selectedLocation, spareParts]);

  // Containers (thùng hàng) placed on the selected location: all, active (chưa hết) and depleted (đã hết)
  const selectedLocationAllContainers = useMemo(() => {
    if (!selectedLocation) return [];
    const containers = getPartStockContainers(selectedLocation);
    return getRackContainerDetails(selectedLocation.locationId, containers);
  }, [selectedLocation, getRackContainerDetails]);

  const selectedLocationActiveContainers = useMemo(() => {
    return selectedLocationAllContainers.filter(c => !c.isDepleted);
  }, [selectedLocationAllContainers]);

  const selectedLocationDepletedContainers = useMemo(() => {
    return selectedLocationAllContainers.filter(c => c.isDepleted);
  }, [selectedLocationAllContainers]);

  // Backward compatibility alias for selectedLocationContainers
  const selectedLocationContainers = selectedLocationActiveContainers;

  // Handle slot/rack click
  const handleSelectLocation = (locId) => {
    setSelectedLocationId(locId);
    setIsModalOpen(true);
  };

  const closeLocationInspector = () => {
    setIsModalOpen(false);
    setSelectedLocationId(null);
  };

  useEffect(() => {
    if (!isModalOpen || !selectedLocationId) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsModalOpen(false);
        setSelectedLocationId(null);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isModalOpen, selectedLocationId]);

  // KPI Calculations
  const instrumentKpis = useMemo(() => {
    const total = instrumentLocations.length;
    const occupied = instrumentLocations.filter(l => isInstrumentCellUnavailable(l)).length;
    const empty = total - occupied;
    const totalStored = instrumentLocations.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0);
    const zonesCount = new Set(instrumentLocations.map(getInstrumentZoneName)).size;
    const aislesCount = new Set(instrumentLocations.map(l => `${getInstrumentZoneName(l)}_${l.aisle || ''}`)).size;
    return { total, occupied, empty, totalStored, zonesCount, aislesCount };
  }, [instrumentLocations, instruments]);

  const sparePartKpis = useMemo(() => {
    const totalRacks = sparePartLocations.length;
    const occupiedRacks = sparePartLocations.filter(l => {
      const parts = getSparePartsAtLocation(l.locationId);
      const allContainers = Array.isArray(l.containers) ? l.containers : [];
      const details = getRackContainerDetails(l.locationId, allContainers);
      const activeContainers = details.filter(c => !c.isDepleted);
      return parts.length > 0 || activeContainers.length > 0;
    }).length;
    const emptyRacks = totalRacks - occupiedRacks;
    const totalActiveContainers = sparePartLocations.reduce((sum, l) => {
      const allContainers = Array.isArray(l.containers) ? l.containers : [];
      const details = getRackContainerDetails(l.locationId, allContainers);
      return sum + details.filter(c => !c.isDepleted).length;
    }, 0);
    const liveStock = sparePartLocations.flatMap(l => l.partStock || []).filter(s => s.remainingQuantity > 0);
    const storedPartsCount = new Set(liveStock.map(s => s.sparePartId)).size;
    const totalUnits = liveStock.reduce((sum, s) => sum + s.remainingQuantity, 0);
    const zonesCount = new Set(sparePartLocations.map(l => l.zone || "Chưa phân khu")).size;
    const aislesCount = new Set(sparePartLocations.map(l => `${l.zone}_${l.aisle}`)).size;
    return { totalRacks, occupiedRacks, emptyRacks, totalContainers: totalActiveContainers, storedPartsCount, totalUnits, zonesCount, aislesCount };
  }, [sparePartLocations, spareParts, getRackContainerDetails]);

  // Instrument layout: Zone (Khu vực) -> Aisle (Dãy) -> Cells (Ô)
  const instrumentHierarchy = useMemo(() => {
    const zoneMap = new Map();
    filteredLocations.forEach(loc => {
      const zoneName = getInstrumentZoneName(loc);
      if (!zoneMap.has(zoneName)) zoneMap.set(zoneName, []);
      zoneMap.get(zoneName).push(loc);
    });

    const zones = [];
    zoneMap.forEach((zoneLocs, zoneName) => {
      const category = getZoneCategoryKey(zoneLocs);
      const catConfig = CATEGORY_CONFIG[category] || CATEGORY_CONFIG.ACOUSTIC;
      const isNoCell = !catConfig.hasCells;

      const aisleMap = new Map();
      zoneLocs.forEach(loc => {
        const aisleName = isNoCell ? zoneName : loc.aisle || "Dãy chung";
        if (!aisleMap.has(aisleName)) aisleMap.set(aisleName, []);
        aisleMap.get(aisleName).push(loc);
      });

      const aisles = [];
      aisleMap.forEach((aisleLocs, aisleName) => {
        const sortedAisleLocs = [...aisleLocs].sort((a, b) => {
          if (isInstrumentRowPlaceholder(a)) return 1;
          if (isInstrumentRowPlaceholder(b)) return -1;

          const aSequence = getInstrumentCellSequence(a);
          const bSequence = getInstrumentCellSequence(b);
          if (aSequence !== null && bSequence !== null && aSequence !== bSequence) {
            return aSequence - bSequence;
          }
          if (aSequence !== null && bSequence === null) return -1;
          if (aSequence === null && bSequence !== null) return 1;

          const labelDifference = (a.rack || a.locationCode || '').localeCompare(
            b.rack || b.locationCode || '',
            'vi',
            { numeric: true }
          );
          if (labelDifference !== 0) return labelDifference;

          return Number(a.locationId || 0) - Number(b.locationId || 0);
        });

        aisles.push({
          aisleName,
          locations: sortedAisleLocs,
        });
      });

      aisles.sort((a, b) => a.aisleName.localeCompare(b.aisleName, 'vi', { numeric: true }));

      zones.push({
        zoneName,
        category,
        catConfig,
        isNoCell,
        locations: zoneLocs,
        aisles,
      });
    });

    zones.sort((a, b) => a.zoneName.localeCompare(b.zoneName, 'vi', { numeric: true }));
    return zones;
  }, [filteredLocations]);

  // Grouping for Spare Part view: Zone -> Aisle -> Racks (Locations)
  const sparePartHierarchy = useMemo(() => {
    const tree = {};
    filteredLocations.forEach(loc => {
      const zoneKey = loc.zone || "Khu vực chung";
      const aisleKey = loc.aisle || "Dãy chung";

      if (!tree[zoneKey]) tree[zoneKey] = {};
      if (!tree[zoneKey][aisleKey]) tree[zoneKey][aisleKey] = [];

      tree[zoneKey][aisleKey].push(loc);
    });
    return tree;
  }, [filteredLocations]);

  // Container history list & metrics for historyModalRack
  const modalContainerList = useMemo(() => {
    if (!historyModalRack) return [];
    return getRackContainerDetails(historyModalRack.locationId, historyModalRack.containers);
  }, [historyModalRack, getRackContainerDetails]);

  const modalActiveList = useMemo(() => {
    return modalContainerList.filter(c => !c.isDepleted);
  }, [modalContainerList]);

  const modalDepletedList = useMemo(() => {
    return modalContainerList.filter(c => c.isDepleted);
  }, [modalContainerList]);

  const modalTotalInitial = useMemo(() => {
    return modalContainerList.reduce((sum, c) => sum + (c.initialQty || 0), 0);
  }, [modalContainerList]);

  const modalTotalRemaining = useMemo(() => {
    return modalContainerList.reduce((sum, c) => sum + (c.remainingQty || 0), 0);
  }, [modalContainerList]);

  const modalTotalConsumed = useMemo(() => {
    return modalContainerList.reduce((sum, c) => sum + (c.consumedQty || 0), 0);
  }, [modalContainerList]);

  const modalTotalReturned = useMemo(() => {
    return modalContainerList.reduce((sum, c) => sum + (c.totalReturned || 0), 0);
  }, [modalContainerList]);

  const modalFilteredList = useMemo(() => {
    let list = modalContainerList;
    if (historyFilterTab === 'ACTIVE') {
      list = modalActiveList;
    } else if (historyFilterTab === 'DEPLETED') {
      list = modalDepletedList;
    }
    if (historySearchTerm.trim()) {
      const q = historySearchTerm.trim().toLowerCase();
      list = list.filter(c => 
        (c.boxCode && c.boxCode.toLowerCase().includes(q)) ||
        (c.containerName && c.containerName.toLowerCase().includes(q)) ||
        (c.itemName && c.itemName.toLowerCase().includes(q)) ||
        (c.receivingCode && c.receivingCode.toLowerCase().includes(q))
      );
    }
    return list;
  }, [modalContainerList, modalActiveList, modalDepletedList, historyFilterTab, historySearchTerm]);

  // Open modal with a specific type and optionally preselect an instrument zone or aisle.
  const openCreateModal = (type = activeTab, options = {}) => {
    const { rowName = '', intent = 'CELL', zoneName = '', aisleName = '', rackName = '', category = null } = options;
    const rackCells = type === 'SPARE_PART' && rackName
      ? sparePartLocations.filter(loc => (loc.zone || '') === zoneName && (loc.aisle || '') === aisleName && (loc.rack || '') === rackName)
      : [];
    const nextCellNumber = rackCells.length + 1;
    const cleanAisle = (aisleName || rowName || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const cleanRack = rackName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const spareCellCode = intent === 'SP_CELL' ? `LK-A${cleanAisle}-R${cleanRack}-O${String(nextCellNumber).padStart(2, '0')}` : '';

    let targetZone = zoneName;
    let resolvedCategory = category;

    if (!resolvedCategory && type === 'INSTRUMENT' && targetZone) {
      const existingInZone = instrumentLayoutLocations.find(l =>
        getInstrumentZoneName(l).localeCompare(targetZone, 'vi', { sensitivity: 'base' }) === 0
      );
      if (existingInZone) resolvedCategory = getCategoryKey(existingInZone);
    }
    if (!resolvedCategory && type === 'INSTRUMENT' && rowName) {
      const existingLoc = instrumentLayoutLocations.find(l => (l.aisle || '').localeCompare(rowName, 'vi', { sensitivity: 'base' }) === 0);
      if (existingLoc) {
        resolvedCategory = getCategoryKey(existingLoc);
        if (!targetZone) targetZone = getInstrumentZoneName(existingLoc);
      }
    }
    if (!resolvedCategory) resolvedCategory = 'ACOUSTIC';
    if (type === 'INSTRUMENT' && !targetZone) {
      targetZone = `Khu vực ${CATEGORY_CONFIG[resolvedCategory]?.label || 'Đàn cơ'}`;
    }

    const targetAisle = aisleName || rowName || '';

    setError("");
    setForm({
      ...initialForm,
      locationType: type,
      category: resolvedCategory,
      zone: type === 'INSTRUMENT' ? targetZone : zoneName,
      aisle: targetAisle,
      rack: type === 'SPARE_PART' ? rackName : '',
      cellCount: type === 'INSTRUMENT' ? (CATEGORY_CONFIG[resolvedCategory]?.hasCells ? 10 : '') : '',
      locationCode: intent === 'SP_RACK' ? `LK-${crypto.randomUUID().toUpperCase()}` : spareCellCode,
      locationName: spareCellCode
        ? `Ô ${String(nextCellNumber).padStart(2, '0')} - Kệ ${rackName}`
        : (type === 'SPARE_PART' ? getSuggestedRackName({ rack: rackName, aisle: targetAisle, zone: zoneName }) : ''),
      description: '',
      restoreLocationId: null,
    });
    setCreateIntent(intent);
    if (intent === 'BULK') setBulkQuantity(5);
    setIsCreateOpen(true);
  };

  const buildInstrumentCellPayloads = (zoneName, aisleName, quantity, categoryKey = 'ACOUSTIC') => {
    const rawZone = String(zoneName || '').trim() || `Khu vực ${CATEGORY_CONFIG[categoryKey]?.label || 'Đàn cơ'}`;
    const rawAisle = String(aisleName || '').trim();
    const cleanPrefix = rawAisle.replace(/^(dãy|hang|hàng|khu)\s+/i, '').trim() || rawAisle || 'O';
    const catConfig = CATEGORY_CONFIG[categoryKey] || CATEGORY_CONFIG.ACOUSTIC;
    const catLabel = catConfig.label;

    const existingInAisle = instrumentLayoutLocations
      .filter(loc => !isInstrumentRowPlaceholder(loc))
      .filter(loc =>
        getInstrumentZoneName(loc).localeCompare(rawZone, 'vi', { sensitivity: 'base' }) === 0 &&
        (loc.aisle || '').localeCompare(rawAisle, 'vi', { sensitivity: 'base' }) === 0
      );

    const usedNumbers = existingInAisle
      .map(loc => {
        const val = String(loc.rack || loc.locationCode || '');
        const m = val.match(/(\d+)(?!.*\d)/);
        return m ? Number(m[1]) : 0;
      })
      .filter(Number.isFinite);

    const startSeq = usedNumbers.length > 0 ? (Math.max(0, ...usedNumbers) + 1) : 1;

    const payloads = [];
    const safeQty = Math.max(1, Math.min(Number(quantity) || 1, 200));
    for (let i = 0; i < safeQty; i++) {
      const seq = startSeq + i;
      const locationCode = `${cleanPrefix}${seq}`;
      const rowIdx = Math.floor(i / 2);
      const colIdx = i % 2;
      payloads.push({
        locationCode,
        locationName: `Ô ${seq} - ${rawAisle}`,
        description: setLocationGridPos(`Đàn ${catLabel} [cat:${categoryKey}]`, rowIdx, colIdx),
        locationType: 'INSTRUMENT',
        zone: rawZone,
        aisle: rawAisle,
        rack: String(seq),
        quantityBox: null,
        isActive: true,
      });
    }
    return payloads;
  };

  const buildQuickCellPayloads = (rowName, quantity) => {
    const normalizedRow = rowName.trim();
    const cleanRow = normalizedRow.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const rowLocations = instrumentLayoutLocations
      .filter(loc => !isInstrumentRowPlaceholder(loc))
      .filter(loc => getInstrumentRowName(loc).localeCompare(normalizedRow, 'vi', { sensitivity: 'base' }) === 0);
    const usedCodes = new Set(
      [...locations, ...archivedInstrumentLocations]
        .map(loc => (loc.locationCode || '').trim().toUpperCase())
        .filter(Boolean)
    );
    const archivedByCode = new Map(
      archivedInstrumentLocations
        .filter(loc => !isInstrumentRowPlaceholder(loc))
        .map(loc => [(loc.locationCode || '').trim().toUpperCase(), loc])
        .filter(([code]) => Boolean(code))
    );
    const deletedCells = rowLocations
      .filter(loc => loc.isActive === false)
      .sort((a, b) => (a.rack || a.locationCode || '').localeCompare(
        b.rack || b.locationCode || '',
        'vi',
        { numeric: true }
      ));
    const usedRackNumbers = rowLocations
      .map(loc => {
        const value = String(loc.rack || loc.locationCode || '');
        const match = value.match(/(\d+)(?!.*\d)/);
        return match ? Number(match[1]) : 0;
      })
      .filter(Number.isFinite);

    let sequence = Math.max(0, ...usedRackNumbers) + 1;
    const payloads = deletedCells.slice(0, quantity).map(loc => ({
      restoreLocationId: loc.locationId,
      locationCode: loc.locationCode,
      locationName: loc.locationName || `Ô ${loc.rack || loc.locationCode} - ${normalizedRow}`,
      description: loc.description || null,
      locationType: 'INSTRUMENT',
      zone: null,
      aisle: normalizedRow,
      rack: loc.rack || loc.locationCode,
      quantityBox: null,
    }));
    while (payloads.length < quantity) {
      const rack = String(sequence).padStart(2, '0');
      const locationCode = ['NC', cleanRow, rack].filter(Boolean).join('-');
      const normalizedCode = locationCode.toUpperCase();
      const archivedMatch = archivedByCode.get(normalizedCode);
      if (archivedMatch) {
        payloads.push({
          restoreLocationId: archivedMatch.locationId,
          locationCode: archivedMatch.locationCode,
          locationName: archivedMatch.locationName || `Ô ${rack} - ${normalizedRow}`,
          description: archivedMatch.description || null,
          locationType: 'INSTRUMENT',
          zone: null,
          aisle: normalizedRow,
          rack,
          quantityBox: null,
        });
        archivedByCode.delete(normalizedCode);
      } else if (!usedCodes.has(normalizedCode)) {
        payloads.push({
          locationCode,
          locationName: `Ô ${rack} - ${normalizedRow}`,
          description: null,
          locationType: 'INSTRUMENT',
          zone: null,
          aisle: normalizedRow,
          rack,
          quantityBox: null,
        });
        usedCodes.add(normalizedCode);
      }
      sequence += 1;
    }
    return payloads;
  };

  // Auto-generate suggested location code and name when fields change
  const handleFormChange = (field, value) => {
    const updated = { ...form, [field]: value };
    if (field === 'category') {
      const catConfig = CATEGORY_CONFIG[value] || CATEGORY_CONFIG.ACOUSTIC;
      if (!updated.zone || updated.zone.startsWith('Khu vực')) {
        updated.zone = `Khu vực ${catConfig.label}`;
      }
      if (!catConfig.hasCells) {
        updated.cellCount = '';
        updated.rack = '';
      } else if (!updated.cellCount) {
        updated.cellCount = '10';
      }
    }

    if (field === 'zone' && updated.locationType === 'INSTRUMENT') {
      const normalizedZone = value.trim();
      const existingLoc = instrumentLayoutLocations.find(l =>
        getInstrumentZoneName(l).localeCompare(normalizedZone, 'vi', { sensitivity: 'base' }) === 0
      );
      if (existingLoc) {
        const cat = getCategoryKey(existingLoc);
        updated.category = cat;
        if (!CATEGORY_CONFIG[cat]?.hasCells) {
          updated.cellCount = '';
        } else if (!updated.cellCount) {
          updated.cellCount = '10';
        }
      }
    }

    if (field === 'aisle' && updated.locationType === 'INSTRUMENT' && createIntent === 'CELL') {
      const normalizedRow = value.trim();
      if (normalizedRow) {
        const suggestedCell = buildQuickCellPayloads(normalizedRow, 1)[0];
        updated.rack = suggestedCell.rack;
        updated.locationCode = suggestedCell.locationCode;
        updated.locationName = suggestedCell.locationName;
        updated.description = suggestedCell.description || '';
        updated.restoreLocationId = suggestedCell.restoreLocationId || null;
      } else {
        updated.rack = '';
        updated.locationCode = '';
        updated.locationName = '';
        updated.restoreLocationId = null;
      }
    }

    if (createIntent === 'CELL' && ['rack', 'locationCode'].includes(field)) {
      updated.restoreLocationId = null;
    }

    if (!isAddingRack && ['aisle', 'rack'].includes(field) && updated.locationType === 'SPARE_PART') {
      const cleanAisle = (updated.aisle || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const cleanRack = (updated.rack || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      if (cleanAisle || cleanRack) {
        const parts = ['LK'];
        if (cleanAisle) parts.push(`A${cleanAisle}`);
        if (cleanRack) parts.push(`R${cleanRack}`);
        updated.locationCode = parts.join('-');
      }
    }
    if (['zone', 'aisle', 'rack'].includes(field) && updated.locationType === 'SPARE_PART') {
      updateSuggestedRackName(form, updated);
    }
    setForm(updated);
  };

  // Cell Context Menu & Grid Insert Handlers
  const handleCellContextMenu = (e, loc, zoneName, aisleName, rowIndex, colIndex) => {
    e.preventDefault();
    e.stopPropagation();
    const menuWidth = 260;
    const menuHeight = 220;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 10);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 10);
    setContextMenu({
      mouseX: Math.max(10, x),
      mouseY: Math.max(10, y),
      targetLoc: loc,
      zoneName,
      aisleName,
      rowIndex,
      colIndex,
    });
  };

  const handleInsertCellAction = async (direction) => {
    if (!contextMenu || !contextMenu.targetLoc) return;
    const { targetLoc, zoneName, aisleName } = contextMenu;
    setContextMenu(null);

    const rawZone = String(zoneName || '').trim() || getInstrumentZoneName(targetLoc);
    const rawAisle = String(aisleName || '').trim() || targetLoc.aisle || 'Dãy';
    const cleanPrefix = rawAisle.replace(/^(dãy|hang|hàng|khu)\s+/i, '').trim() || rawAisle || 'O';
    const rowCategory = getCategoryKey(targetLoc);
    const catLabel = CATEGORY_CONFIG[rowCategory]?.label || 'Đàn cơ';

    // Get all current active cells for this Dãy in this Khu vực
    const fullRowLocs = instrumentLayoutLocations.filter(loc => 
      !isInstrumentRowPlaceholder(loc) &&
      loc.isActive !== false &&
      getInstrumentZoneName(loc).localeCompare(rawZone, 'vi', { sensitivity: 'base' }) === 0 &&
      (loc.aisle || '').localeCompare(rawAisle, 'vi', { sensitivity: 'base' }) === 0
    );

    const gridRows = getDãyGridRows(fullRowLocs);

    const insertion = planInstrumentCellInsertion(gridRows, targetLoc.locationId, direction);
    if (!insertion) {
      setError('Ô đang chọn không còn trên sơ đồ. Vui lòng tải lại trước khi chèn ô.');
      return;
    }
    const insertRowIdx = insertion.rowIndex;
    const insertCol = insertion.col;

    // Find next available sequence number in this Dãy
    const usedNumbers = fullRowLocs
      .map(loc => {
        const val = String(loc.rack || loc.locationCode || '');
        const m = val.match(/(\d+)(?!.*\d)/);
        return m ? Number(m[1]) : 0;
      })
      .filter(Number.isFinite);

    const nextSeq = usedNumbers.length > 0 ? (Math.max(0, ...usedNumbers) + 1) : 1;
    const locationCode = `${cleanPrefix}${nextSeq}`;

    const newPayload = {
      locationCode,
      locationName: `Ô ${nextSeq} - ${rawAisle}`,
      description: setLocationGridPos(`Đàn ${catLabel} [cat:${rowCategory}]`, insertRowIdx, insertCol),
      locationType: 'INSTRUMENT',
      zone: rawZone,
      aisle: rawAisle,
      rack: String(nextSeq),
      quantityBox: null,
      isActive: true,
    };

    // Reusing a neighboring empty slot keeps all existing cells in place.
    // Only inserting an actual new row shifts the rows below it.
    const locationsToUpdate = [];
    insertion.rows.forEach(r => {
      const finalRowIdx = r.rowIndex;
      if (r.left) {
        const expectedDesc = setLocationGridPos(r.left.description, finalRowIdx, 0);
        if (r.left.description !== expectedDesc) {
          locationsToUpdate.push({ loc: r.left, newDescription: expectedDesc });
        }
      }
      if (r.right) {
        const expectedDesc = setLocationGridPos(r.right.description, finalRowIdx, 1);
        if (r.right.description !== expectedDesc) {
          locationsToUpdate.push({ loc: r.right, newDescription: expectedDesc });
        }
      }
    });

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
      await warehouseLocationService.create(newPayload);

      for (const item of locationsToUpdate) {
        await warehouseLocationService.update(item.loc.locationId, {
          locationName: item.loc.locationName || null,
          description: item.newDescription,
          locationType: 'INSTRUMENT',
          zone: item.loc.zone || rawZone,
          aisle: item.loc.aisle || rawAisle,
          rack: item.loc.rack || null,
          quantityBox: null,
          isActive: true,
        });
      }

      setSuccessMessage(`Đã chèn ô "${locationCode}" vào Dãy "${rawAisle}" (${direction === 'ABOVE' ? 'bên trên' : 'bên dưới'}).`);
      await loadData();
    } catch (cause) {
      await loadData();
      setError(apiErrorMessage(cause, "Không thể chèn ô vị trí mới."));
    } finally {
      setLoading(false);
    }
  };

  const handleInsertAtEmptySlot = async (zoneName, aisleName, targetRowIdx, targetColIdx, referenceLoc) => {
    const rawZone = String(zoneName || '').trim() || getInstrumentZoneName(referenceLoc);
    const rawAisle = String(aisleName || '').trim() || referenceLoc?.aisle || 'Dãy';
    const cleanPrefix = rawAisle.replace(/^(dãy|hang|hàng|khu)\s+/i, '').trim() || rawAisle || 'O';
    const rowCategory = getCategoryKey(referenceLoc);
    const catLabel = CATEGORY_CONFIG[rowCategory]?.label || 'Đàn cơ';

    const fullRowLocs = instrumentLayoutLocations.filter(loc => 
      !isInstrumentRowPlaceholder(loc) &&
      getInstrumentZoneName(loc).localeCompare(rawZone, 'vi', { sensitivity: 'base' }) === 0 &&
      (loc.aisle || '').localeCompare(rawAisle, 'vi', { sensitivity: 'base' }) === 0
    );

    const usedNumbers = fullRowLocs
      .map(loc => {
        const val = String(loc.rack || loc.locationCode || '');
        const m = val.match(/(\d+)(?!.*\d)/);
        return m ? Number(m[1]) : 0;
      })
      .filter(Number.isFinite);

    const nextSeq = usedNumbers.length > 0 ? (Math.max(0, ...usedNumbers) + 1) : 1;
    const locationCode = `${cleanPrefix}${nextSeq}`;

    const newPayload = {
      locationCode,
      locationName: `Ô ${nextSeq} - ${rawAisle}`,
      description: setLocationGridPos(`Đàn ${catLabel} [cat:${rowCategory}]`, targetRowIdx, targetColIdx),
      locationType: 'INSTRUMENT',
      zone: rawZone,
      aisle: rawAisle,
      rack: String(nextSeq),
      quantityBox: null,
      isActive: true,
    };

    setLoading(true);
    setError("");
    setSuccessMessage("");
    try {
      await warehouseLocationService.create(newPayload);
      setSuccessMessage(`Đã thêm ô "${locationCode}" vào vị trí trống của Dãy "${rawAisle}".`);
      await loadData();
    } catch (cause) {
      await loadData();
      setError(apiErrorMessage(cause, "Không thể tạo ô tại vị trí trống."));
    } finally {
      setLoading(false);
    }
  };

  // Submit Create Location
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    if (form.locationType === 'INSTRUMENT') {
      const zoneName = form.zone.trim();
      const aisleName = form.aisle.trim();
      const categoryKey = form.category || 'ACOUSTIC';
      const categoryConfig = CATEGORY_CONFIG[categoryKey] || CATEGORY_CONFIG.ACOUSTIC;

      if (!zoneName) {
        setError("Vui lòng nhập tên Khu vực (Zone).");
        return;
      }
      if (!aisleName && categoryConfig.hasCells) {
        setError("Vui lòng nhập tên Dãy.");
        return;
      }

      if (!categoryConfig.hasCells) {
        const locationCode = generateNoCellCode(crypto.randomUUID(), categoryKey);
        if (locations.some(loc => loc.isActive !== false && loc.locationType === 'INSTRUMENT'
          && getInstrumentZoneName(loc).localeCompare(openFloorZoneName({ zone: zoneName }, categoryKey), 'vi', { sensitivity: 'base' }) === 0)) {
          setError(`Khu vực "${zoneName}" đã có trong kho.`);
          return;
        }
        const payload = {
          locationCode,
          locationName: zoneName,
          description: `${form.description?.trim() || `Khu vực lưu trữ tập trung ${categoryConfig.label} (Không chia ô)`} [cat:${categoryKey}]`,
          locationType: 'INSTRUMENT',
          zone: zoneName,
          aisle: null,
          rack: null,
          quantityBox: null,
          isActive: true,
        };

        setLoading(true);
        try {
          await warehouseLocationService.create(payload);
          setSuccessMessage(`Đã tạo khu vực "${zoneName}".`);
          setIsCreateOpen(false);
          setForm(initialForm);
          await loadData();
        } catch (cause) {
          await loadData();
          setError(apiErrorMessage(cause, `Không thể tạo khu vực ${categoryConfig.label}.`));
        } finally {
          setLoading(false);
        }
        return;
      }

      // Có chia ô (Mới / Cũ)
      const count = Number(form.cellCount);
      if (!Number.isInteger(count) || count < 1) {
        setError("Vui lòng nhập số lượng ô hợp lệ (tối thiểu 1 ô).");
        return;
      }

      const payloads = buildInstrumentCellPayloads(zoneName, aisleName, count, categoryKey);
      let createdCount = 0;
      setLoading(true);
      try {
        for (const payload of payloads) {
          await warehouseLocationService.create(payload);
          createdCount += 1;
        }
        setSuccessMessage(`Đã tạo thành công ${createdCount} ô cho Dãy "${aisleName}" thuộc Khu vực "${zoneName}" (${categoryConfig.label}).`);
        setIsCreateOpen(false);
        setForm(initialForm);
        await loadData();
      } catch (cause) {
        await loadData();
        const detail = apiErrorMessage(cause, "Không thể hoàn tất tạo ô vị trí.");
        setError(createdCount > 0 ? `Đã tạo ${createdCount}/${payloads.length} ô. ${detail}` : detail);
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      if (!form.locationCode.trim()) {
        setError("Vui lòng nhập mã vị trí.");
        return;
      }
      if (form.locationType === 'INSTRUMENT' && (!form.aisle.trim() || !form.rack.trim())) {
        setError("Vui lòng nhập đầy đủ tên hàng và tên/số ô.");
        return;
      }
      if (isAddingRack) {
        const rackError = getSparePartRackError(form.rack, form);
        if (rackError) {
          setError(rackError);
          return;
        }
      } else if (form.locationType === 'SPARE_PART' && (!form.zone.trim() || !form.aisle.trim() || !form.rack.trim())) {
        setError("Vui lòng nhập đầy đủ Zone, Dãy và Kệ cho vị trí linh kiện.");
        return;
      }

      const payload = {
        locationCode: form.locationCode.trim(),
        locationName: form.locationName.trim() || null,
        description: form.description.trim() || null,
        locationType: form.locationType,
        zone: form.locationType === 'SPARE_PART' ? (form.zone.trim() || null) : null,
        aisle: form.aisle.trim() || null,
        rack: form.rack.trim() || null,
        quantityBox: form.locationType === 'SPARE_PART' && form.quantityBox ? parseInt(form.quantityBox, 10) : null,
      };

      if (form.restoreLocationId) {
        const { locationCode: _locationCode, ...restorePayload } = payload;
        await warehouseLocationService.update(form.restoreLocationId, {
          ...restorePayload,
          isActive: true,
        });
        setSuccessMessage(`Đã kích hoạt lại ô "${payload.locationCode}" tại vị trí cũ.`);
      } else {
        await warehouseLocationService.create(payload);
        setSuccessMessage(`Đã tạo thành công vị trí "${payload.locationCode}".`);
      }
      setIsCreateOpen(false);
      setForm(initialForm);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo vị trí mới."));
    }
  };

  // Open Edit Modal with selected location
  const openEditModal = (loc) => {
    if (!loc) return;
    setEditError('');
    setEditRackError('');
    const cat = getCategoryKey(loc);
    setEditForm({
      locationId: loc.locationId,
      locationCode: loc.locationCode || '',
      locationName: loc.locationName || '',
      description: displayDescription(loc.description),
      locationType: (loc.locationType || 'INSTRUMENT').toUpperCase(),
      category: cat,
      zone: (loc.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT'
        ? getInstrumentZoneName(loc)
        : (loc.zone || ''),
      aisle: loc.aisle || '',
      rack: loc.rack || '',
      quantityBox: loc.quantityBox != null ? String(loc.quantityBox) : '',
    });
    closeLocationInspector();
    setIsEditOpen(true);
  };

  const handleEditChange = (field, value) => {
    setEditError('');
    if (field === 'rack') setEditRackError('');
    setEditForm(prev => ({ ...prev, [field]: value }));
  };

  const getSparePartRackError = (value, { zone: rackZone, aisle: rackAisle, locationId } = editForm) => {
    const rack = value.trim();
    if (!rack) return 'Vui lòng nhập ký hiệu kệ.';
    if (rack.length > 50) return 'Ký hiệu kệ không được vượt quá 50 ký tự.';

    const normalize = (label) => (label ?? '').trim().normalize().toUpperCase();
    const zone = normalize(rackZone);
    const aisle = normalize(rackAisle) || 'DÃY CHUNG';
    const rackLabel = normalize(rack);
    const isDuplicate = sparePartLocations.some(loc =>
      loc.locationId !== locationId &&
      normalize(loc.zone) === zone &&
      (normalize(loc.aisle) || 'DÃY CHUNG') === aisle &&
      normalize(loc.rack) === rackLabel
    );
    return isDuplicate ? `Ký hiệu kệ “${rack}” đã tồn tại trong dãy này.` : '';
  };

  // Submit Edit Location
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (isSavingEdit) return;
    setEditError('');
    setSuccessMessage("");
    const rack = canEditRack ? editForm.rack.trim() : null;
    const locationName = editForm.locationName.trim() || null;
    if (isEditingRack) {
      const rackError = getSparePartRackError(editForm.rack);
      setEditRackError(rackError);
      if (rackError) return;
    } else if (rack === '') {
      setEditError('Vui lòng nhập số ô / ký hiệu ô.');
      return;
    }
    if (isEditingRack && rack && locationName && rack.normalize().toUpperCase() === locationName.normalize().toUpperCase()) {
      setEditError('Tên vị trí hiển thị phải khác ký hiệu kệ.');
      return;
    }

    setIsSavingEdit(true);
    try {
      await warehouseLocationService.updateLabels(editForm.locationId, {
        rack,
        locationName,
      });
      setSuccessMessage(`Đã cập nhật thành công vị trí "${editForm.locationCode}".`);
      setIsEditOpen(false);
      await loadData();
    } catch (cause) {
      const response = cause?.response;
      if (!response) {
        setEditError('Không kết nối được với máy chủ. Vui lòng kiểm tra kết nối và thử lưu lại.');
      } else if (response.status === 404) {
        setEditError(response.data?.error?.code === 'LOCATION_NOT_FOUND' || response.data?.message === 'Không tìm thấy vị trí.'
          ? 'Vị trí kho không còn tồn tại. Hãy đóng hộp thoại và tải lại danh sách vị trí.'
          : 'Máy chủ không tìm thấy chức năng lưu vị trí kho. Hãy liên hệ quản trị viên để kiểm tra phiên bản máy chủ.');
      } else if (response.status === 403) {
        setEditError('Bạn không có quyền chỉnh sửa vị trí kho.');
      } else if (response.status >= 500) {
        setEditError('Máy chủ gặp lỗi khi lưu vị trí kho. Vui lòng thử lại sau.');
      } else {
        setEditError(apiErrorMessage({ response }, 'Không thể lưu vị trí kho. Vui lòng thử lại.'));
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Handle Delete Location
  const handleDeleteLocation = async (loc) => {
    if (!loc) return;
    const isInst = (loc.locationType || 'INSTRUMENT') === 'INSTRUMENT';
    const isAccessory = loc.locationType === 'ACCESSORY' || getCategoryKey(loc) === 'ACCESSORY';
    const isSparePart = loc.locationType === 'SPARE_PART';

    const hasItems = isInst 
      ? isInstrumentCellUnavailable(loc)
      : isAccessory
        ? getAccessoriesAtLocation(loc.locationId).length > 0
        : (getSparePartsAtLocation(loc.locationId).length > 0 || 
           getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).some(c => !c.isDepleted));

    if (hasItems) {
      setError("");
      showToast(isInst
        ? `Không thể xóa ô "${loc.locationCode}" vì đang có đàn. Hãy chuyển đàn sang ô khác trước.`
        : isAccessory
          ? `Không thể xóa vị trí "${loc.locationCode}" vì đang có phụ kiện lưu trữ.`
          : `Không thể xóa vị trí "${loc.locationCode}" vì đang có thùng hoặc linh kiện lưu trữ trên kệ.`);
      return;
    }

    const confirmPrompt = isInst
      ? `Xóa ô "${loc.locationCode}"? Vị trí của ô vẫn được giữ trên sơ đồ để không làm các ô phía sau dồn lên.`
      : `Bạn có chắc chắn muốn xóa vị trí "${loc.locationCode}"?`;

    const confirmed = await modal.confirm({ title: "Xóa vị trí ô kho", message: confirmPrompt, variant: "danger", confirmText: "Xóa vị trí" });
    if (!confirmed) return;

    setError("");
    try {
      await warehouseLocationService.remove(loc.locationId);
      setLocations(prev => prev.filter(l => l.locationId !== loc.locationId));
      if (isInst) {
        setArchivedInstrumentLocations(prev => [
          ...prev.filter(item => item.locationId !== loc.locationId),
          { ...loc, isActive: false },
        ]);
      }
      if (selectedLocationId === loc.locationId) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa vị trí "${loc.locationCode}".`);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa vị trí này."));
    }
  };

  const handleDeleteSparePartGroup = async (label, groupLocations) => {
    const uniqueLocations = [...new Map(groupLocations.map(loc => [loc.locationId, loc])).values()];
    const occupied = uniqueLocations.filter(loc => {
      const parts = getSparePartsAtLocation(loc.locationId);
      const activeContainers = getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).filter(container => !container.isDepleted);
      return parts.length > 0 || activeContainers.length > 0;
    });
    if (occupied.length > 0) {
      showToast(`Không thể xóa ${label} vì còn ${occupied.length} ô đang chứa linh kiện hoặc thùng hàng.`);
      return;
    }
    const confirmed = await modal.confirm({ title: "Xóa nhóm vị trí", message: `Xóa ${label} và ${uniqueLocations.length} ô vị trí bên trong? Dữ liệu sẽ được xóa mềm.`, variant: "danger", confirmText: "Xóa" });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    try {
      await Promise.all(uniqueLocations.map(loc => warehouseLocationService.update(loc.locationId, {
        locationName: loc.locationName || null,
        description: loc.description || null,
        locationType: 'SPARE_PART',
        zone: loc.zone || null,
        aisle: loc.aisle || null,
        rack: loc.rack || null,
        quantityBox: loc.quantityBox ?? null,
        isActive: false,
      })));
      const deletedIds = new Set(uniqueLocations.map(loc => loc.locationId));
      setLocations(previous => previous.filter(loc => !deletedIds.has(loc.locationId)));
      if (deletedIds.has(selectedLocationId)) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa ${label}.`);
      await loadData();
    } catch (cause) {
      await loadData();
      setError(apiErrorMessage(cause, `Không thể xóa ${label}.`));
    } finally {
      setLoading(false);
    }
  };

  const getAllLocationsInInstrumentAisle = (zoneName, aisleName) => instrumentLayoutLocations.filter(
    loc => getInstrumentZoneName(loc).localeCompare(zoneName, 'vi', { sensitivity: 'base' }) === 0 &&
           (loc.aisle || '').localeCompare(aisleName, 'vi', { sensitivity: 'base' }) === 0
  );

  const handleDeleteInstrumentAisle = async (zoneName, aisleName, aisleLocs) => {
    const fullLocs = getAllLocationsInInstrumentAisle(zoneName, aisleName);
    const occupiedCount = fullLocs.filter(
      loc => !isInstrumentRowPlaceholder(loc) && (
        isInstrumentCellUnavailable(loc) ||
        getAccessoriesAtLocation(loc.locationId).length > 0
      )
    ).length;

    if (occupiedCount > 0) {
      showToast(`Không thể xóa Dãy "${aisleName}" vì còn ${occupiedCount} ô/khu vực đang chứa hàng.`);
      return;
    }

    const cells = fullLocs.filter(loc => !isInstrumentRowPlaceholder(loc));
    const warning = cells.length > 0
      ? `Xóa Dãy "${aisleName}" thuộc Khu vực "${zoneName}" cùng toàn bộ ${cells.length} ô?`
      : `Xóa Dãy rỗng "${aisleName}" thuộc Khu vực "${zoneName}"?`;

    const confirmed = await modal.confirm({ title: "Xóa dãy kho", message: warning, variant: "danger", confirmText: "Xóa dãy" });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    try {
      await Promise.all(fullLocs.map(loc => warehouseLocationService.update(loc.locationId, {
        locationName: loc.locationName || null,
        description: loc.description || null,
        locationType: 'INSTRUMENT',
        zone: null,
        aisle: null,
        rack: null,
        quantityBox: null,
        isActive: false,
      })));

      const deletedIds = new Set(fullLocs.map(loc => loc.locationId));
      setLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      setArchivedInstrumentLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      if (deletedIds.has(selectedLocationId)) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa Dãy "${aisleName}" thuộc Khu vực "${zoneName}".`);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, `Không thể xóa Dãy "${aisleName}".`));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteInstrumentZone = async (zoneName, zoneLocs) => {
    const allZoneLocs = instrumentLayoutLocations.filter(
      loc => getInstrumentZoneName(loc).localeCompare(zoneName, 'vi', { sensitivity: 'base' }) === 0
    );

    const occupiedCount = allZoneLocs.filter(
      loc => !isInstrumentRowPlaceholder(loc) && (
        isInstrumentCellUnavailable(loc) ||
        getAccessoriesAtLocation(loc.locationId).length > 0
      )
    ).length;

    if (occupiedCount > 0) {
      showToast(`Không thể xóa Khu vực "${zoneName}" vì còn ${occupiedCount} vị trí đang chứa nhạc cụ/phụ kiện. Vui lòng chuyển hàng trước khi xóa.`);
      return;
    }

    const activeCells = allZoneLocs.filter(loc => !isInstrumentRowPlaceholder(loc));
    const warning = `Xóa toàn bộ Khu vực "${zoneName}" (gồm ${activeCells.length} vị trí)?`;
    const confirmed = await modal.confirm({ title: "Xóa khu vực", message: warning, variant: "danger", confirmText: "Xóa khu vực" });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    try {
      await Promise.all(allZoneLocs.map(loc => warehouseLocationService.update(loc.locationId, {
        locationName: loc.locationName || null,
        description: loc.description || null,
        locationType: 'INSTRUMENT',
        zone: null,
        aisle: null,
        rack: null,
        quantityBox: null,
        isActive: false,
      })));

      const deletedIds = new Set(allZoneLocs.map(loc => loc.locationId));
      setLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      setArchivedInstrumentLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      if (deletedIds.has(selectedLocationId)) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa toàn bộ Khu vực "${zoneName}".`);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, `Không thể xóa Khu vực "${zoneName}".`));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteInstrumentRow = (rowName, rowLocs) => {
    const firstLoc = rowLocs?.[0];
    const zoneName = firstLoc ? getInstrumentZoneName(firstLoc) : '';
    return handleDeleteInstrumentAisle(zoneName, rowName, rowLocs);
  };

  const startBulkCellSelection = (aisleKey) => {
    setBulkDeleteRow(aisleKey);
    setSelectedCellIds(new Set());
    setError("");
  };

  const cancelBulkCellSelection = () => {
    setBulkDeleteRow(null);
    setSelectedCellIds(new Set());
  };

  const toggleCellForBulkDelete = (loc) => {
    if (isInstrumentCellUnavailable(loc)) {
      showToast(`Không thể chọn ô "${loc.locationCode}" vì đang có đàn.`);
      return;
    }

    setSelectedCellIds(previous => {
      const next = new Set(previous);
      if (next.has(loc.locationId)) next.delete(loc.locationId);
      else next.add(loc.locationId);
      return next;
    });
  };

  const handleBulkDeleteCells = async (zoneName, aisleName, cellLocs) => {
    const selectedLocations = cellLocs.filter(
      loc => loc.isActive !== false && selectedCellIds.has(loc.locationId)
    );
    if (selectedLocations.length === 0) {
      showToast("Hãy chọn ít nhất một ô trống cần xóa.");
      return;
    }

    const occupiedLocation = selectedLocations.find(
      loc => isInstrumentCellUnavailable(loc)
    );
    if (occupiedLocation) {
      showToast(`Không thể xóa ô "${occupiedLocation.locationCode}" vì đang có đàn.`);
      return;
    }

    const confirmed = await modal.confirm({ title: "Xóa các ô đã chọn", message: `Xóa ${selectedLocations.length} ô đã chọn trong Dãy "${aisleName}"?`, variant: "danger", confirmText: "Xóa ô đã chọn" });
    if (!confirmed) return;

    setLoading(true);
    setError("");
    let deletedCount = 0;
    try {
      for (const loc of selectedLocations) {
        await warehouseLocationService.remove(loc.locationId);
        deletedCount += 1;
      }
      cancelBulkCellSelection();
      await loadData();
      setSuccessMessage(`Đã xóa ${deletedCount} ô trong Dãy "${aisleName}".`);
    } catch (cause) {
      await loadData();
      cancelBulkCellSelection();
      const detail = apiErrorMessage(cause, "Không thể hoàn tất thao tác xóa hàng loạt.");
      showToast(deletedCount > 0
        ? `Đã xóa ${deletedCount}/${selectedLocations.length} ô. ${detail}`
        : detail);
    } finally {
      setLoading(false);
    }
  };

  const feedbackToast = toast || (error
    ? { id: `error-${error}`, type: 'error', title: 'Không thể thực hiện', message: error }
    : successMessage
      ? { id: `success-${successMessage}`, type: 'success', title: 'Thành công', message: successMessage }
      : null);

  const closeFeedbackToast = () => {
    if (toast) setToast(null);
    else if (error) setError("");
    else setSuccessMessage("");
  };

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout warehouse-location-page">
      {feedbackToast && (
        <div
          key={feedbackToast.id}
          className={`wl-toast wl-toast-${feedbackToast.type}`}
          role={feedbackToast.type === 'error' ? 'alert' : 'status'}
          aria-live={feedbackToast.type === 'error' ? 'assertive' : 'polite'}
        >
          {feedbackToast.type === 'success'
            ? <CheckCircle2 size={20} className="wl-toast-icon" />
            : <AlertCircle size={20} className="wl-toast-icon" />}
          <div className="wl-toast-content">
            <strong>{feedbackToast.title}</strong>
            <span>{feedbackToast.message}</span>
          </div>
          <button
            type="button"
            className="wl-toast-close"
            onClick={closeFeedbackToast}
            aria-label="Đóng thông báo"
          >
            <X size={16} />
          </button>
        </div>
      )}
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="personnel-content">
          {/* Top Page Header */}
          <div className="wl-header">
            <div className="wl-title-wrapper">
              <div className="wl-title-mark" />
              <div className="wl-title-content">
                <h1>Sơ Đồ Kho & Quản Lý Vị Trí Lưu Kho</h1>
              </div>
            </div>
            <div className="wl-actions">
              {activeTab === 'INSTRUMENT' && (
                <>
                  <div className="wl-arrangement-menu" ref={arrangementMenuRef}>
                    <button
                      type="button"
                      className={`wl-btn wl-arrangement-trigger ${arrangementMode === 'MANUAL' ? 'active' : ''}`}
                      onClick={() => setIsArrangementMenuOpen(open => !open)}
                      aria-haspopup="menu"
                      aria-expanded={isArrangementMenuOpen}
                      disabled={isTransferringInstrument || isSmartArrangementLoading || isApplyingSmartArrangement}
                    >
                      <Move size={18} />
                      {arrangementMode === 'MANUAL' ? 'Đang sắp xếp thủ công' : 'Sắp xếp kho'}
                      <ChevronDown size={15} />
                    </button>

                    {isArrangementMenuOpen && (
                      <div className="wl-arrangement-menu-panel" role="menu">
                        <button
                          type="button"
                          className="wl-arrangement-option"
                          onClick={startManualArrangement}
                          role="menuitem"
                        >
                          <span className="wl-arrangement-option-icon manual"><GripVertical size={18} /></span>
                          <span>
                            <strong>Sắp xếp thủ công</strong>
                            <small>Kéo đàn sang một ô trống khác</small>
                          </span>
                        </button>
                        <button
                          type="button"
                          className="wl-arrangement-option"
                          onClick={previewSmartArrangement}
                          disabled={isSmartArrangementLoading}
                          role="menuitem"
                        >
                          <span className="wl-arrangement-option-icon smart"><Sparkles size={18} /></span>
                          <span>
                            <strong>Sắp xếp thông minh</strong>
                            <small>{isSmartArrangementLoading ? 'Đang phân tích sơ đồ kho...' : 'Xem trước khu vực, dãy Brand và vị trí đề xuất'}</small>
                          </span>
                          <span className="wl-smart-preview-badge">Xem trước</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {arrangementMode === 'MANUAL' && (
                    <button
                      type="button"
                      className="wl-btn wl-btn-primary"
                      onClick={finishManualArrangement}
                      disabled={isTransferringInstrument}
                    >
                      <CheckCircle2 size={18} />
                      Hoàn tất
                    </button>
                  )}

                </>
              )}
            </div>
          </div>

          {/* Location Type Tab Switcher */}
          <div className="wl-tabs-container" aria-label="Chọn loại sơ đồ kho">
            <button
              type="button"
              aria-pressed={activeTab === 'FLOOR_PLAN'}
              className={`wl-tab-item ${activeTab === 'FLOOR_PLAN' ? 'active' : ''}`}
              onClick={() => { setActiveTab('FLOOR_PLAN'); setSelectedLocationId(null); setIsModalOpen(false); setSelectedZoneFilter(""); }}
            >
              <FolderTree size={18} />
              <span className="wl-tab-label-desktop">Sơ đồ bố trí kho</span>
              <span className="wl-tab-label-mobile">Sơ đồ kho</span>
            </button>
            <button 
              type="button"
              aria-pressed={activeTab === 'INSTRUMENT'}
              className={`wl-tab-item ${activeTab === 'INSTRUMENT' ? 'active' : ''}`}
              onClick={() => { setActiveTab('INSTRUMENT'); setSelectedLocationId(null); setIsModalOpen(false); setSelectedZoneFilter(""); }}
            >
              <Music size={18} />
              <span className="wl-tab-label-desktop">Vị Trí Lưu Trữ Nhạc Cụ - Phụ Kiện</span>
              <span className="wl-tab-label-mobile">Nhạc cụ &amp; phụ kiện</span>
            </button>
            <button 
              type="button"
              aria-pressed={activeTab === 'SPARE_PART'}
              className={`wl-tab-item ${activeTab === 'SPARE_PART' ? 'active' : ''}`}
              onClick={() => { setActiveTab('SPARE_PART'); setSelectedLocationId(null); setIsModalOpen(false); setSelectedZoneFilter(""); }}
            >
              <Boxes size={18} />
              <span className="wl-tab-label-desktop">Vị Trí Lưu Trữ Linh Kiện</span>
              <span className="wl-tab-label-mobile">Linh kiện</span>
            </button>
          </div>

          {activeTab === 'FLOOR_PLAN' && <WarehouseFloorPlan locations={locations}
            occupancy={Object.fromEntries(locations.map(loc => [loc.locationId,
              loc.locationType === 'SPARE_PART'
                ? (getSparePartsAtLocation(loc.locationId).some(item => Number(item.stockQuantity || item.StockQuantity) > 0)
                  || getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).some(container => !container.isDepleted) ? 1 : 0)
                : getCategoryKey(loc) === 'ACCESSORY'
                  ? accessories.filter(item => Number(item.locationId) === Number(loc.locationId))
                    .reduce((sum, item) => sum + Math.max(0, Number(item.stockQuantity) || 0), 0)
                  : instruments.filter(item => Number(item.locationId) === Number(loc.locationId)).length]))}
            onSelectRow={handleSelectFloorRow}
            onLocationsChanged={loadData} />}

          {/* Main Layout Container */}
          {activeTab !== 'FLOOR_PLAN' && <div className="wl-map-container">
            {/* Filter & Subheader Bar */}
            <div className="wl-map-header">
              <div className="wl-map-title-wrapper">
                <div>
                  <div className="wl-map-title-inner">
                    <div className="wl-map-title-dot" />
                    {activeTab === 'INSTRUMENT' 
                      ? 'Vị trí lưu trữ Nhạc cụ - Phụ Kiện'
                      : 'Vị trí lưu trữ linh kiện'}
                  </div>
                </div>
              </div>

              <div className="wl-filter-actions">
                <div className="wl-search-box">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder={activeTab === 'INSTRUMENT' ? "Tìm mã vị trí, hàng, ô..." : "Tìm mã kệ, dãy, zone..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button className="wl-clear-search" onClick={() => setSearchTerm("")}>
                      <X size={14} />
                    </button>
                  )}
                </div>

                {activeTab === 'SPARE_PART' && availableGroups.length > 0 && (
                  <div
                    ref={groupFilterRef}
                    className={`wl-filter-combobox ${isGroupFilterOpen ? 'open' : ''}`}
                  >
                    <button
                      type="button"
                      className="wl-select-filter wl-filter-combobox-trigger"
                      onClick={() => setIsGroupFilterOpen(open => !open)}
                      aria-haspopup="listbox"
                      aria-expanded={isGroupFilterOpen}
                    >
                      <span>
                        {selectedZoneFilter || (activeTab === 'INSTRUMENT' ? '-- Tất cả hàng --' : '-- Tất cả khu vực (Zone) --')}
                      </span>
                      <ChevronDown size={15} />
                    </button>

                    {isGroupFilterOpen && (
                      <div className="wl-filter-combobox-menu">
                        <div className="wl-filter-combobox-search">
                          <Search size={15} />
                          <input
                            autoFocus
                            type="text"
                            value={groupFilterSearch}
                            onChange={(e) => setGroupFilterSearch(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setIsGroupFilterOpen(false);
                                setGroupFilterSearch("");
                              }
                            }}
                            placeholder={activeTab === 'INSTRUMENT' ? 'Tìm hàng...' : 'Tìm khu vực...'}
                            aria-label={activeTab === 'INSTRUMENT' ? 'Tìm hàng' : 'Tìm khu vực'}
                          />
                          {groupFilterSearch && (
                            <button
                              type="button"
                              onClick={() => setGroupFilterSearch("")}
                              aria-label="Xóa nội dung tìm kiếm"
                            >
                              <X size={14} />
                            </button>
                          )}
                        </div>

                        <div className="wl-filter-combobox-options" role="listbox">
                          <button
                            type="button"
                            className={`wl-filter-combobox-option ${selectedZoneFilter === '' ? 'selected' : ''}`}
                            onClick={() => {
                              setSelectedZoneFilter("");
                              setIsGroupFilterOpen(false);
                              setGroupFilterSearch("");
                            }}
                            role="option"
                            aria-selected={selectedZoneFilter === ''}
                          >
                            <span>{activeTab === 'INSTRUMENT' ? 'Tất cả hàng' : 'Tất cả khu vực (Zone)'}</span>
                            {selectedZoneFilter === '' && <span className="wl-filter-option-check">✓</span>}
                          </button>

                          {searchableGroups.map(group => (
                            <button
                              key={group}
                              type="button"
                              className={`wl-filter-combobox-option ${selectedZoneFilter === group ? 'selected' : ''}`}
                              onClick={() => {
                                setSelectedZoneFilter(group);
                                setIsGroupFilterOpen(false);
                                setGroupFilterSearch("");
                              }}
                              role="option"
                              aria-selected={selectedZoneFilter === group}
                            >
                              <span>{group}</span>
                              {selectedZoneFilter === group && <span className="wl-filter-option-check">✓</span>}
                            </button>
                          ))}

                          {searchableGroups.length === 0 && (
                            <div className="wl-filter-combobox-empty">Không tìm thấy kết quả</div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'INSTRUMENT' && (
                  <div className="wl-category-pill-group">
                    <button
                      type="button"
                      className={`wl-cat-pill ${!selectedCategoryFilter ? 'active' : ''}`}
                      onClick={() => setSelectedCategoryFilter('')}
                    >
                      Tất cả
                    </button>
                    {Object.values(CATEGORY_CONFIG).filter(cat => !cat.legacy).map(cat => (
                      <button
                        key={cat.key}
                        type="button"
                        className={`wl-cat-pill ${selectedCategoryFilter === cat.key ? 'active' : ''}`}
                        onClick={() => setSelectedCategoryFilter(prev => prev === cat.key ? '' : cat.key)}
                        style={{
                          '--cat-accent': cat.color,
                          '--cat-bg': cat.bgColor,
                          '--cat-border': cat.borderColor,
                        }}
                      >
                        <span>{cat.icon}</span> {cat.label}
                      </button>
                    ))}
                  </div>
                )}

                {activeTab === 'INSTRUMENT' && (
                  <button type="button" className="wl-btn wl-btn-accent" onClick={() => openCreateModal('INSTRUMENT', {
                    intent: 'OPEN_ZONE',
                    category: isOpenFloorStorage(selectedCategoryFilter) ? selectedCategoryFilter : 'ACCESSORY',
                  })}>
                    <Plus size={16} /> Thêm khu vực
                  </button>
                )}

                {(searchTerm || selectedZoneFilter || selectedCategoryFilter) && (
                  <button
                    type="button"
                    className="wl-clear-filters-btn"
                    onClick={() => {
                      setSearchTerm("");
                      setSelectedZoneFilter("");
                      setSelectedCategoryFilter("");
                      setGroupFilterSearch("");
                      setIsGroupFilterOpen(false);
                    }}
                    title="Xóa toàn bộ bộ lọc đang áp dụng"
                  >
                    <X size={15} />
                    <span>Xóa bộ lọc</span>
                  </button>
                )}

                <div className="wl-legend">
                  <div className="wl-legend-item">
                    <div className="wl-legend-color" style={{ background: '#6fc276' }} /> 
                    {activeTab === 'INSTRUMENT' ? 'Còn trống' : 'Kệ trống'}
                  </div>
                  <div className="wl-legend-item">
                    <div className="wl-legend-color" style={{ background: '#7c3aed' }} /> 
                    {activeTab === 'INSTRUMENT' ? 'Đang có đàn' : 'Đang chứa hàng / thùng'}
                  </div>
                  {activeTab === 'INSTRUMENT' && (
                    <div className="wl-legend-item">
                      <div className="wl-legend-color" style={{ background: '#f59e0b' }} /> Đang giữ chỗ
                    </div>
                  )}
                </div>
              </div>
            </div>

            {arrangementMode === 'MANUAL' && (
              <div className="wl-arrangement-guide" role="status">
                <span className="wl-arrangement-guide-icon"><GripVertical size={18} /></span>
                <div>
                  <strong>Chế độ sắp xếp thủ công</strong>
                  <span>Chọn ô có đàn rồi chọn ô màu xanh đang trống. Trên máy tính cũng có thể kéo và thả.</span>
                </div>
                {isTransferringInstrument && (
                  <span className="wl-arrangement-progress"><RefreshCw size={15} /> Đang chuyển vị trí...</span>
                )}
              </div>
            )}

            {/* Layout Main Grid: the map always keeps its full width. */}
            <div className="wl-main-grid">
              
              {/* Left / Center Canvas Area */}
              <div className="wl-canvas">
                {filteredLocations.length === 0 ? (
                  <div className="wl-empty-state">
                    <FolderTree size={48} className="wl-empty-icon" />
                    <h4>Không tìm thấy vị trí lưu trữ nào</h4>
                    <p>Chưa có dữ liệu vị trí phù hợp với tiêu chí lọc hoặc loại vị trí đang chọn.</p>
                    <button className="wl-btn wl-btn-accent" onClick={() => openCreateModal(activeTab)}>
                      <Plus size={16} /> Thiết lập vị trí mới ngay
                    </button>
                  </div>
                ) : activeTab === 'INSTRUMENT' ? (
                  /* ===== INSTRUMENT VIEW: ZONE -> AISLE -> CELLS ===== */
                  <div
                    className={`wl-instrument-hierarchy ${isMapPanning ? 'is-panning' : ''} ${arrangementMode === 'MANUAL' ? 'arrangement-mode' : ''}`}
                    onPointerDown={handleMapPointerDown}
                    onPointerMove={handleMapPointerMove}
                    onPointerUp={finishMapPan}
                    onPointerCancel={finishMapPan}
                    onClickCapture={handleMapClickCapture}
                    title={arrangementMode === 'MANUAL'
                      ? 'Kéo đàn từ ô đang sử dụng sang một ô trống'
                      : 'Các dãy hiển thị theo từng khu vực; cuộn để xem thêm vị trí'}
                  >
                    {instrumentHierarchy.map(zoneGroup => {
                      const { zoneName, category, catConfig, isNoCell, aisles, locations: zoneLocs } = zoneGroup;
                      const zoneKey = `INSTRUMENT:${zoneName}`;
                      const isExpanded = expandedZones.has(zoneKey);
                      const contentId = `wl-zone-${encodeURIComponent(zoneKey)}`;
                      const activeZoneLocs = zoneLocs.filter(l => !isInstrumentRowPlaceholder(l) && l.isActive !== false);

                      const totalZoneStored = isNoCell
                        ? (category === 'ACCESSORY'
                            ? activeZoneLocs.reduce((sum, l) => sum + getAccessoriesAtLocation(l.locationId).length, 0)
                            : activeZoneLocs.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0))
                        : activeZoneLocs.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0);

                      const totalZoneOccupied = isNoCell
                        ? (category === 'ACCESSORY'
                            ? activeZoneLocs.filter(l => getAccessoriesAtLocation(l.locationId).length > 0).length
                            : activeZoneLocs.filter(l => isInstrumentCellUnavailable(l)).length)
                        : activeZoneLocs.filter(l => isInstrumentCellUnavailable(l)).length;

                      const zoneHasItems = zoneLocs.some(
                        loc => !isInstrumentRowPlaceholder(loc) && (
                          isInstrumentCellUnavailable(loc) ||
                          getAccessoriesAtLocation(loc.locationId).length > 0
                        )
                      );

                      return (
                        <div key={zoneName} className="wl-inst-zone-block">
                          {/* Zone Header */}
                          <div className="wl-inst-zone-header">
                            <div className="wl-inst-zone-title-area">
                              <div className="wl-inst-zone-title-badge">
                                <span className="wl-inst-zone-icon">{catConfig.icon}</span>
                                <div className="wl-inst-zone-info">
                                  <span className="wl-inst-zone-pretitle">KHU VỰC LƯU TRỮ</span>
                                  <h3 className="wl-inst-zone-name">{zoneName}</h3>
                                </div>
                              </div>
                              <span
                                className="wl-zone-category-badge"
                                style={{
                                  '--badge-color': catConfig.color,
                                  '--badge-bg': catConfig.bgColor,
                                  '--badge-border': catConfig.borderColor,
                                }}
                              >
                                {catConfig.icon} {catConfig.label}
                              </span>
                            </div>

                            <div className="wl-inst-zone-meta">
                              {!isNoCell && <span className="wl-inst-zone-stat">
                                Số dãy: <strong>{aisles.length}</strong>
                              </span>}
                              <span className="wl-inst-zone-stat">
                                {isNoCell ? (
                                  category === 'ACCESSORY' ? (
                                    <>Tồn kho: <strong>{totalZoneStored} mặt hàng</strong></>
                                  ) : (
                                    <>Tồn kho: <strong>{totalZoneStored} đàn thanh lý</strong></>
                                  )
                                ) : (
                                  <>Có đàn hoặc giữ chỗ <strong>{totalZoneOccupied} / {activeZoneLocs.length} ô</strong></>
                                )}
                              </span>

                              <div className="wl-inst-zone-actions">
                                <button type="button" className="wl-zone-toggle"
                                  aria-expanded={isExpanded} aria-controls={contentId}
                                  aria-label={`${isExpanded ? 'Thu gọn' : 'Mở rộng'} ${zoneName}`}
                                  onClick={() => toggleZone(zoneKey)}>
                                  {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                                  {isExpanded ? 'Thu gọn' : 'Mở rộng'}
                                </button>
                                <button
                                  type="button"
                                  className="wl-zone-delete-btn"
                                  onClick={() => handleDeleteInstrumentZone(zoneName, zoneLocs)}
                                  disabled={loading || zoneHasItems}
                                  title={zoneHasItems ? `Khu vực "${zoneName}" đang có hàng hóa nên không thể xóa` : `Xóa toàn bộ Khu vực "${zoneName}"`}
                                >
                                  <Trash2 size={14} /> Xóa Khu vực
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Aisles inside this Zone */}
                          <div id={contentId} className="wl-instrument-zones-list wl-zone-content" hidden={!isExpanded}>
                            {aisles.length === 0 ? (
                              <div className="wl-empty-aisles-hint">
                                <p>Khu vực này chưa có Dãy nào.</p>
                                <button
                                  type="button"
                                  className="wl-btn wl-btn-sm wl-btn-accent"
                                  onClick={() => openCreateModal('INSTRUMENT', { zoneName, category })}
                                >
                                  <Plus size={14} /> Thêm Dãy vào khu vực này
                                </button>
                              </div>
                            ) : (
                              aisles.map(({ aisleName, locations: aisleLocs }) => {
                                const fullAisleLocs = getAllLocationsInInstrumentAisle(zoneName, aisleName);
                                const cellLocs = aisleLocs.filter(loc => !isInstrumentRowPlaceholder(loc));
                                const activeAisleLocs = cellLocs.filter(l => l.isActive !== false);
                                const firstLoc = cellLocs[0] || aisleLocs[0];

                                const aisleOccupied = activeAisleLocs.filter(l => isInstrumentCellUnavailable(l)).length;

                                const aisleHasOccupiedCells = fullAisleLocs.some(
                                  loc => !isInstrumentRowPlaceholder(loc) && (
                                    isInstrumentCellUnavailable(loc) ||
                                    getAccessoriesAtLocation(loc.locationId).length > 0
                                  )
                                );

                                const aisleKey = `${zoneName}__${aisleName}`;
                                const isHighlighted = highlightedAisleKey === getAisleKey('INSTRUMENT', zoneName, aisleName);
                                const isBulkSelecting = bulkDeleteRow === aisleKey;
                                const selectedInAisleCount = activeAisleLocs.filter(
                                  loc => selectedCellIds.has(loc.locationId)
                                ).length;

                                return (
                                  <div
                                    key={aisleKey}
                                    className={`wl-zone-card wl-instrument-row-card ${isHighlighted ? 'wl-aisle-highlighted' : ''}`}
                                    ref={isHighlighted ? highlightedAisleRef : null}
                                    tabIndex={-1}
                                    aria-label={aisleName}
                                  >
                                    {!isNoCell && <div className="wl-zone-header">
                                      <div className="wl-zone-title-area">
                                        <h4 className="wl-zone-name">{aisleName}</h4>
                                        <span className="wl-aisle-inherited-pill" title="Phân loại kế thừa từ Khu vực">
                                          {catConfig.label}
                                        </span>
                                      </div>

                                      <div className="wl-zone-meta">
                                            <span className="wl-zone-stat">
                                              Có đàn hoặc giữ chỗ <strong>{aisleOccupied} / {activeAisleLocs.length}</strong>
                                            </span>
                                            <span className="wl-zone-badge-count">
                                              {activeAisleLocs.length} ô
                                            </span>

                                            {isBulkSelecting ? (
                                              <>
                                                <button
                                                  type="button"
                                                  className="wl-row-action wl-row-delete-selected"
                                                  onClick={() => handleBulkDeleteCells(zoneName, aisleName, cellLocs)}
                                                  disabled={selectedInAisleCount === 0 || loading}
                                                >
                                                  <Trash2 size={14} /> Xóa đã chọn ({selectedInAisleCount})
                                                </button>
                                                <button
                                                  type="button"
                                                  className="wl-row-action wl-row-cancel-selection"
                                                  onClick={cancelBulkCellSelection}
                                                  disabled={loading}
                                                >
                                                  <X size={14} /> Hủy
                                                </button>
                                              </>
                                            ) : (
                                              <>
                                                <button
                                                  type="button"
                                                  className="wl-row-action wl-row-select-delete"
                                                  onClick={() => startBulkCellSelection(aisleKey)}
                                                  disabled={activeAisleLocs.length === 0 || loading}
                                                  title="Chọn nhiều ô để xóa cùng lúc"
                                                >
                                                  <Trash2 size={14} /> Chọn xóa
                                                </button>
                                                <button
                                                  type="button"
                                                  className="wl-row-action wl-row-delete"
                                                  onClick={() => handleDeleteInstrumentAisle(zoneName, aisleName, aisleLocs)}
                                                  disabled={loading || aisleHasOccupiedCells}
                                                  title={aisleHasOccupiedCells ? `Dãy "${aisleName}" đang có đàn nên không thể xóa` : `Xóa Dãy ${aisleName}`}
                                                >
                                                  <Trash2 size={14} /> Xóa Dãy
                                                </button>
                                              </>
                                            )}
                                      </div>
                                    </div>}

                                    {isNoCell ? (
                                      <div className="wl-nocell-container">
                                        {activeAisleLocs.length === 0 ? (
                                          <button
                                            type="button"
                                            className="wl-add-first-cell-placeholder"
                                            onClick={() => openCreateModal('INSTRUMENT', { zoneName, aisleName, category })}
                                          >
                                            <Plus size={24} />
                                            <span>Thiết lập vị trí lưu trữ</span>
                                          </button>
                                        ) : (
                                          activeAisleLocs.map(loc => {
                                            const storedItems = category === 'ACCESSORY'
                                              ? getAccessoriesAtLocation(loc.locationId)
                                              : getInstrumentsAtLocation(loc.locationId);
                                            const hold = loc.instrumentHold;
                                            const isOccupied = storedItems.length > 0;
                                            const isSelected = selectedLocationId === loc.locationId;

                                            return (
                                              <div
                                                key={loc.locationId}
                                                className={`wl-nocell-card ${hold ? 'held' : isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''}`}
                                                onClick={() => handleSelectLocation(loc.locationId)}
                                                title={`${loc.locationCode}: Nhấp để xem chi tiết lưu kho`}
                                              >
                                                <div className="wl-nocell-card-header">
                                                  <div className="wl-nocell-code-wrap">
                                                    <span className="wl-nocell-name">{zoneName}</span>
                                                  </div>
                                                  <span className={`wl-status-pill ${hold ? 'held' : isOccupied ? 'occupied' : 'empty'}`}>
                                                    {hold ? 'Đang giữ chỗ' : isOccupied
                                                      ? (category === 'ACCESSORY' ? `${storedItems.length} loại PK` : `${storedItems.length} đàn`)
                                                      : 'Khu vực trống'}
                                                  </span>
                                                </div>

                                                <div className="wl-nocell-card-body">
                                                  {hold ? (
                                                    <span className="wl-status-pill held">{instrumentHoldLabel(hold)}</span>
                                                  ) : storedItems.length === 0 ? (
                                                    <div className="wl-nocell-empty-hint">
                                                      <span className="wl-nocell-empty-icon">{catConfig.icon}</span>
                                                      <p>Khu vực mở chưa có {category === 'ACCESSORY' ? 'phụ kiện' : 'đàn thanh lý'}.</p>
                                                      <small>Sẵn sàng tiếp nhận lưu kho</small>
                                                    </div>
                                                  ) : (
                                                    <div className="wl-nocell-items-list">
                                                      {category === 'ACCESSORY' ? (
                                                        storedItems.slice(0, 5).map((item, idx) => (
                                                          <div key={item.accessoryId || idx} className="wl-nocell-item-tag">
                                                            <span className="wl-nit-code">{item.accessoryCode}</span>
                                                            <span className="wl-nit-name">{item.accessoryName}</span>
                                                            <span className="wl-nit-qty">{item.stockQuantity} {item.unit || 'cái'}</span>
                                                          </div>
                                                        ))
                                                      ) : (
                                                        storedItems.slice(0, 5).map((inst, idx) => (
                                                          <div key={inst.instrumentId || idx} className="wl-nocell-item-tag">
                                                            <span className="wl-nit-code">{inst.inventoryNumber}</span>
                                                            <span className="wl-nit-name">{getInstrumentDisplayName(inst)}</span>
                                                            {inst.serialNumber && <span className="wl-nit-serial">SN: {inst.serialNumber}</span>}
                                                          </div>
                                                        ))
                                                      )}
                                                      {storedItems.length > 5 && (
                                                        <div className="wl-nocell-more-items">
                                                          +{storedItems.length - 5} mặt hàng khác (Nhấp xem tất cả)
                                                        </div>
                                                      )}
                                                    </div>
                                                  )}
                                                </div>

                                                <div className="wl-nocell-card-footer">
                                                  <span className="wl-nocell-view-action">Xem chi tiết &rarr;</span>
                                                </div>
                                              </div>
                                            );
                                          })
                                        )}
                                      </div>
                                    ) : (
                                      <>
                                        <div className="wl-day-columns-header" style={{
                                          display: "grid",
                                          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                                          gap: "8px",
                                          padding: "4px 6px 8px",
                                          textAlign: "center",
                                          fontWeight: 700,
                                          fontSize: "11px",
                                          color: "#64748b",
                                          borderBottom: "1px dashed #e2e8f0",
                                          marginBottom: "8px",
                                          letterSpacing: "0.5px",
                                          textTransform: "uppercase",
                                        }}>
                                          <div style={{ background: "#f8fafc", padding: "3px 6px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                                            Hàng 1 (Trái)
                                          </div>
                                          <div style={{ background: "#f8fafc", padding: "3px 6px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                                            Hàng 2 (Phải)
                                          </div>
                                        </div>

                                        <div className="wl-piano-grid">
                                          {cellLocs.length === 0 ? (
                                            <button
                                              type="button"
                                              className="wl-add-first-cell-placeholder"
                                              onClick={() => handleInsertAtEmptySlot(zoneName, aisleName, 0, 0, firstLoc)}
                                              title={`Thêm ô đầu tiên vào Dãy ${aisleName}`}
                                            >
                                              <Plus size={24} />
                                              <span>Thêm ô đầu tiên</span>
                                            </button>
                                          ) : (
                                            getDãyGridRows(cellLocs).map(r => (
                                              <React.Fragment key={`${aisleKey}-grid-row-${r.rowIndex}`}>
                                                {/* Col 0: Hàng 1 (Trái) */}
                                                {r.left ? (
                                                  (() => {
                                                    const loc = r.left;
                                                    const items = getInstrumentsAtLocation(loc.locationId);
                                                    const hold = loc.instrumentHold;
                                                    const isOccupied = items.length > 0 || Boolean(hold);
                                                    const isSelected = selectedLocationId === loc.locationId;
                                                    const isMarkedForDelete = selectedCellIds.has(loc.locationId);
                                                    const isDragSource = Number(dragSourceLocationId) === Number(loc.locationId);
                                                    const isDragTarget = Number(dragTargetLocationId) === Number(loc.locationId);
                                                    const isValidDropTarget = arrangementMode === 'MANUAL' && !isOccupied && loc.isActive !== false;
                                                    return (
                                                      <div
                                                        key={loc.locationId}
                                                        className={`wl-piano-slot ${hold ? 'held' : isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''} ${isBulkSelecting ? 'bulk-select-mode' : ''} ${isMarkedForDelete ? 'marked-for-delete' : ''} ${isBulkSelecting && isOccupied ? 'not-deletable' : ''} ${isDragSource ? 'arrangement-source' : ''} ${isDragTarget ? 'arrangement-target' : ''} ${isValidDropTarget ? 'arrangement-available' : ''}`}
                                                        draggable={arrangementMode === 'MANUAL' && isOccupied && !hold && !isTransferringInstrument}
                                                        onDragStart={(event) => handleArrangementDragStart(event, loc, items[0])}
                                                        onDragOver={(event) => handleArrangementDragOver(event, loc, isOccupied)}
                                                        onDragLeave={(event) => handleArrangementDragLeave(event, loc)}
                                                        onDrop={(event) => handleArrangementDrop(event, loc, isOccupied)}
                                                        onDragEnd={resetArrangementDrag}
                                                        onClick={() => {
                                                          if (arrangementMode === 'MANUAL') return handleArrangementCellTap(loc, items[0]);
                                                          if (isBulkSelecting) toggleCellForBulkDelete(loc);
                                                          else handleSelectLocation(loc.locationId);
                                                        }}
                                                        onContextMenu={(event) => {
                                                          if (arrangementMode === 'MANUAL') {
                                                            event.preventDefault();
                                                            return;
                                                          }
                                                          handleCellContextMenu(event, loc, zoneName, aisleName, r.rowIndex, 0);
                                                        }}
                                                        title={hold ? instrumentHoldLabel(hold) : arrangementMode === 'MANUAL'
                                                          ? (isOccupied
                                                              ? `Kéo ${getInstrumentDisplayName(items[0])} sang một ô trống`
                                                              : `Thả đàn vào ô ${loc.locationCode}`)
                                                          : isBulkSelecting
                                                            ? (isOccupied ? `${loc.locationCode}: Đang có đàn` : `${loc.locationCode}: Chọn để xóa`)
                                                            : `${loc.locationCode} (Hàng Trái) - Chuột phải để chèn ô bên trên / bên dưới`}
                                                      >
                                                        {isBulkSelecting && (
                                                          <span className={`wl-cell-select-box ${isMarkedForDelete ? 'checked' : ''} ${isOccupied ? 'disabled' : ''}`}>
                                                            {isMarkedForDelete ? '✓' : ''}
                                                          </span>
                                                        )}
                                                        <div className="wl-piano-slot-cell">Ô {loc.rack || loc.locationCode}</div>
                                                        <div className="wl-piano-slot-icon">
                                                          <Music size={20} />
                                                        </div>
                                                        <div className="wl-piano-slot-status">
                                                          {hold ? (
                                                            <span className="wl-status-pill held">{instrumentHoldLabel(hold)}</span>
                                                          ) : isOccupied ? (
                                                            <span className="wl-status-pill occupied">
                                                              {getInstrumentDisplayName(items[0])}
                                                            </span>
                                                          ) : (
                                                            <span className="wl-status-pill empty">Còn trống</span>
                                                          )}
                                                        </div>
                                                      </div>
                                                    );
                                                  })()
                                                ) : (
                                                  <div
                                                    key={`${aisleKey}-empty-${r.rowIndex}-0`}
                                                    className="wl-piano-slot wl-piano-slot-empty-slot"
                                                    onClick={() => handleInsertAtEmptySlot(zoneName, aisleName, r.rowIndex, 0, firstLoc)}
                                                    onContextMenu={(e) => {
                                                      e.preventDefault();
                                                      e.stopPropagation();
                                                      handleInsertAtEmptySlot(zoneName, aisleName, r.rowIndex, 0, firstLoc);
                                                    }}
                                                    title="Ô trống bên trái: Nhấp để tạo ô tại vị trí này"
                                                  >
                                                    <Plus size={18} />
                                                    <span className="wl-piano-empty-slot-label">Ô Trống</span>
                                                    <span className="wl-piano-empty-slot-hint">+ Thêm ô tại đây</span>
                                                  </div>
                                                )}

                                                {/* Col 1: Hàng 2 (Phải) */}
                                                {r.right ? (
                                                  (() => {
                                                    const loc = r.right;
                                                    const items = getInstrumentsAtLocation(loc.locationId);
                                                    const hold = loc.instrumentHold;
                                                    const isOccupied = items.length > 0 || Boolean(hold);
                                                    const isSelected = selectedLocationId === loc.locationId;
                                                    const isMarkedForDelete = selectedCellIds.has(loc.locationId);
                                                    const isDragSource = Number(dragSourceLocationId) === Number(loc.locationId);
                                                    const isDragTarget = Number(dragTargetLocationId) === Number(loc.locationId);
                                                    const isValidDropTarget = arrangementMode === 'MANUAL' && !isOccupied && loc.isActive !== false;
                                                    return (
                                                      <div
                                                        key={loc.locationId}
                                                        className={`wl-piano-slot ${hold ? 'held' : isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''} ${isBulkSelecting ? 'bulk-select-mode' : ''} ${isMarkedForDelete ? 'marked-for-delete' : ''} ${isBulkSelecting && isOccupied ? 'not-deletable' : ''} ${isDragSource ? 'arrangement-source' : ''} ${isDragTarget ? 'arrangement-target' : ''} ${isValidDropTarget ? 'arrangement-available' : ''}`}
                                                        draggable={arrangementMode === 'MANUAL' && isOccupied && !hold && !isTransferringInstrument}
                                                        onDragStart={(event) => handleArrangementDragStart(event, loc, items[0])}
                                                        onDragOver={(event) => handleArrangementDragOver(event, loc, isOccupied)}
                                                        onDragLeave={(event) => handleArrangementDragLeave(event, loc)}
                                                        onDrop={(event) => handleArrangementDrop(event, loc, isOccupied)}
                                                        onDragEnd={resetArrangementDrag}
                                                        onClick={() => {
                                                          if (arrangementMode === 'MANUAL') return handleArrangementCellTap(loc, items[0]);
                                                          if (isBulkSelecting) toggleCellForBulkDelete(loc);
                                                          else handleSelectLocation(loc.locationId);
                                                        }}
                                                        onContextMenu={(event) => {
                                                          if (arrangementMode === 'MANUAL') {
                                                            event.preventDefault();
                                                            return;
                                                          }
                                                          handleCellContextMenu(event, loc, zoneName, aisleName, r.rowIndex, 1);
                                                        }}
                                                        title={hold ? instrumentHoldLabel(hold) : arrangementMode === 'MANUAL'
                                                          ? (isOccupied
                                                              ? `Kéo ${getInstrumentDisplayName(items[0])} sang một ô trống`
                                                              : `Thả đàn vào ô ${loc.locationCode}`)
                                                          : isBulkSelecting
                                                            ? (isOccupied ? `${loc.locationCode}: Đang có đàn` : `${loc.locationCode}: Chọn để xóa`)
                                                            : `${loc.locationCode} (Hàng Phải) - Chuột phải để chèn ô bên trên / bên dưới`}
                                                      >
                                                        {isBulkSelecting && (
                                                          <span className={`wl-cell-select-box ${isMarkedForDelete ? 'checked' : ''} ${isOccupied ? 'disabled' : ''}`}>
                                                            {isMarkedForDelete ? '✓' : ''}
                                                          </span>
                                                        )}
                                                        <div className="wl-piano-slot-cell">Ô {loc.rack || loc.locationCode}</div>
                                                        <div className="wl-piano-slot-icon">
                                                          <Music size={20} />
                                                        </div>
                                                        <div className="wl-piano-slot-status">
                                                          {hold ? (
                                                            <span className="wl-status-pill held">{instrumentHoldLabel(hold)}</span>
                                                          ) : isOccupied ? (
                                                            <span className="wl-status-pill occupied">
                                                              {getInstrumentDisplayName(items[0])}
                                                            </span>
                                                          ) : (
                                                            <span className="wl-status-pill empty">Còn trống</span>
                                                          )}
                                                        </div>
                                                      </div>
                                                    );
                                                  })()
                                                ) : (
                                                  <div
                                                    key={`${aisleKey}-empty-${r.rowIndex}-1`}
                                                    className="wl-piano-slot wl-piano-slot-empty-slot"
                                                    onClick={() => handleInsertAtEmptySlot(zoneName, aisleName, r.rowIndex, 1, firstLoc)}
                                                    onContextMenu={(e) => {
                                                      e.preventDefault();
                                                      e.stopPropagation();
                                                      handleInsertAtEmptySlot(zoneName, aisleName, r.rowIndex, 1, firstLoc);
                                                    }}
                                                    title="Ô trống bên phải: Nhấp để tạo ô tại vị trí này"
                                                  >
                                                    <Plus size={18} />
                                                    <span className="wl-piano-empty-slot-label">Ô Trống</span>
                                                    <span className="wl-piano-empty-slot-hint">+ Thêm ô tại đây</span>
                                                  </div>
                                                )}
                                              </React.Fragment>
                                            ))
                                          )}
                                        </div>
                                      </>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* ===== SPARE PART VIEW: ZONE -> AISLE -> RACKS (LOCATIONS) ===== */
                  <div className="wl-sparepart-hierarchy">
                    {Object.entries(sparePartHierarchy).map(([zoneName, aisles]) => (
                      <div key={zoneName} className="wl-sp-zone-block">
                        <div className="wl-sp-zone-header">
                          <div className="wl-zone-title-area">
                            <span className="wl-zone-tag">ZONE</span>
                            <h3 className="wl-zone-heading">{zoneName}</h3>
                          </div>
                          <div className="wl-sp-hierarchy-actions">
                            <button type="button" className="wl-zone-toggle"
                              aria-expanded={expandedZones.has(`SPARE_PART:${zoneName}`)}
                              aria-controls={`wl-zone-${encodeURIComponent(`SPARE_PART:${zoneName}`)}`}
                              aria-label={`${expandedZones.has(`SPARE_PART:${zoneName}`) ? 'Thu gọn' : 'Mở rộng'} ${zoneName}`}
                              onClick={() => toggleZone(`SPARE_PART:${zoneName}`)}>
                              {expandedZones.has(`SPARE_PART:${zoneName}`) ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              {expandedZones.has(`SPARE_PART:${zoneName}`) ? 'Thu gọn' : 'Mở rộng'}
                            </button>
                            <span className="wl-sp-zone-subtitle">Khu vực lưu trữ phụ tùng & linh kiện</span>
                            <button type="button" className="wl-sp-add-btn danger" onClick={() => handleDeleteSparePartGroup(`Zone "${zoneName}"`, Object.values(aisles).flat())}>
                              <Trash2 size={14} /> Xóa Zone
                            </button>
                          </div>
                        </div>

                        {/* Aisles inside Zone */}
                        <div id={`wl-zone-${encodeURIComponent(`SPARE_PART:${zoneName}`)}`}
                          className="wl-sp-aisles-container wl-zone-content" hidden={!expandedZones.has(`SPARE_PART:${zoneName}`)}>
                          {Object.entries(aisles).map(([aisleName, rackLocs]) => (
                            <div key={aisleName}
                              className={`wl-sp-aisle-block ${highlightedAisleKey === getAisleKey('SPARE_PART', zoneName, aisleName) ? 'wl-aisle-highlighted' : ''}`}
                              ref={highlightedAisleKey === getAisleKey('SPARE_PART', zoneName, aisleName) ? highlightedAisleRef : null}
                              tabIndex={-1}
                              aria-label={aisleName}>
                              <div className="wl-sp-aisle-header">
                                <div className="wl-aisle-badge">
                                  <span>DÃY (AISLE)</span>
                                  <strong>{aisleName}</strong>
                                </div>
                                <div className="wl-sp-hierarchy-actions">
                                  <span className="wl-aisle-racks-count">{rackLocs.length} Kệ</span>
                                  <button type="button" className="wl-sp-add-btn compact" onClick={() => openCreateModal('SPARE_PART', { intent: 'SP_RACK', zoneName: rackLocs[0].zone ?? '', aisleName: rackLocs[0].aisle ?? '' })}>
                                    <Plus size={13} /> Thêm kệ
                                  </button>
                                  {(() => {
                                    const isAisleOccupied = rackLocs.some(loc => {
                                      const p = getSparePartsAtLocation(loc.locationId);
                                      const ac = getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).filter(c => !c.isDepleted);
                                      return p.length > 0 || ac.length > 0;
                                    });
                                    return (
                                      <button 
                                        type="button" 
                                        className={`wl-sp-add-btn compact danger ${isAisleOccupied ? 'disabled' : ''}`}
                                        disabled={isAisleOccupied}
                                        title={isAisleOccupied ? "Không thể xóa dãy vì đang chứa thùng linh kiện" : "Xóa toàn bộ dãy này"}
                                        onClick={() => {
                                          if (isAisleOccupied) return;
                                          handleDeleteSparePartGroup(`Dãy "${aisleName}"`, rackLocs);
                                        }}
                                      >
                                        <Trash2 size={13} /> Xóa Dãy
                                      </button>
                                    );
                                  })()}
                                </div>
                              </div>

                              {/* Racks inside Aisle - Each is a WarehouseLocation */}
                              <div className="wl-sp-racks-grid">
                                {rackLocs.map(rackLoc => {
                                  const parts = getSparePartsAtLocation(rackLoc.locationId);
                                  const rawContainers = getPartStockContainers(rackLoc);
                                  const containerDetails = getRackContainerDetails(rackLoc.locationId, rawContainers);
                                  const activeContainers = containerDetails.filter(c => !c.isDepleted);
                                  const depletedContainers = containerDetails.filter(c => c.isDepleted);
                                  const isOccupied = parts.length > 0 || activeContainers.length > 0;
                                  const isSelected = Number(selectedLocationId) === Number(rackLoc.locationId);
                                  const totalQty = parts.reduce((s, p) => s + (p.stockQuantity || 0), 0);

                                  return (
                                    <div 
                                      key={rackLoc.locationId} 
                                      className={`wl-rack-frame ${isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''}`}
                                      onClick={() => handleSelectLocation(rackLoc.locationId)}
                                    >
                                      {/* Rack Header */}
                                      <div className="wl-rack-header">
                                        <div className="wl-rack-title">
                                          <Layers size={16} />
                                          <span>Kệ: <strong>{rackLoc.rack ? (rackLoc.rack.startsWith('Kệ') ? rackLoc.rack.replace(/^Kệ\s*/i, '') : rackLoc.rack) : (rackLoc.locationName || rackLoc.locationCode)}</strong></span>
                                        </div>
                                        <div className="wl-rack-header-actions">
                                          {(() => {
                                            const sameRackLocations = rackLocs.filter(loc => (loc.rack || loc.locationCode) === (rackLoc.rack || rackLoc.locationCode));
                                            const hasBoxesOrParts = isOccupied || sameRackLocations.some(loc => {
                                              const p = getSparePartsAtLocation(loc.locationId);
                                              const ac = getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).filter(c => !c.isDepleted);
                                              return p.length > 0 || ac.length > 0;
                                            });
                                            return (
                                              <button
                                                type="button"
                                                className={`wl-rack-add-cell-btn danger ${hasBoxesOrParts ? 'disabled' : ''}`}
                                                title={hasBoxesOrParts ? "Không thể xóa kệ vì đang chứa thùng linh kiện" : "Xóa toàn bộ kệ này"}
                                                disabled={hasBoxesOrParts}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  if (hasBoxesOrParts) return;
                                                  handleDeleteSparePartGroup(`Kệ "${rackLoc.rack || rackLoc.locationCode}"`, sameRackLocations);
                                                }}
                                              >
                                                <Trash2 size={12} /> Xóa Kệ
                                              </button>
                                            );
                                          })()}
                                          <button
                                            type="button"
                                            className="wl-rack-history-btn"
                                            title="Xem lịch sử vào và hết của các thùng hàng trên kệ này"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setHistoryModalRack(rackLoc);
                                              setHistoryFilterTab('ALL');
                                              setHistorySearchTerm('');
                                            }}
                                          >
                                            <History size={13} />
                                            <span>Lịch sử thùng</span>
                                            {rawContainers.length > 0 && <span className="wl-rh-counter">{rawContainers.length}</span>}
                                          </button>
                                          <span className={`wl-rack-status-tag ${isOccupied ? 'occupied' : 'empty'}`}>
                                            {isOccupied ? 'Đang có hàng' : 'Kệ trống'}
                                          </span>
                                        </div>
                                      </div>

                                      {/* Rack Body: Shows metadata and containers placed from receiving records */}
                                      <div className="wl-rack-content">
                                        <div className="wl-rack-submeta">
                                          <span className="wl-rack-code-badge" title={rackLoc.locationCode ? `Mã vị trí: ${rackLoc.locationCode}` : ''}>
                                            {rackLoc.locationName || (rackLoc.rack ? (rackLoc.rack.startsWith('Kệ') ? rackLoc.rack : `Kệ ${rackLoc.rack}`) : rackLoc.locationCode)}
                                          </span>
                                        </div>

                                        {/* Physical Shelves Visualization with Boxes from Receiving */}
                                        <div className="wl-rack-shelves-visual">
                                          {activeContainers.length > 0 ? (
                                            <div className="wl-rack-containers-list">
                                              {activeContainers.map((c, idx) => (
                                                <div 
                                                  key={idx} 
                                                  className="wl-rack-box-chip clickable" 
                                                  title={`Thùng ${c.boxCode || c.containerName} (Còn ${c.remainingQty} {c.unit || 'đơn vị'}) - Nhấp để xem lịch sử`}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    setHistoryModalRack(rackLoc);
                                                    setHistoryFilterTab('ALL');
                                                    setHistorySearchTerm(c.boxCode || c.containerName);
                                                  }}
                                                  style={{ cursor: 'pointer' }}
                                                >
                                                  <Package size={13} />
                                                  <span className="wl-box-chip-name">{c.boxCode || c.containerName}</span>
                                                  <span className="wl-box-chip-qty">{c.remainingQty}</span>
                                                </div>
                                              ))}
                                            </div>
                                          ) : (
                                            <div className="wl-rack-empty-shelf">
                                              <span>
                                                {depletedContainers.length > 0
                                                  ? `Tất cả ${depletedContainers.length} thùng đã xuất hết (Kệ trống)`
                                                  : 'Kệ đang trống (sẵn sàng xếp thùng)'}
                                              </span>
                                            </div>
                                          )}
                                          <div className="wl-rack-shelf-rail" />
                                        </div>

                                        {/* Rack Footer Stats */}
                                        <div className="wl-rack-footer">
                                          {isOccupied ? (
                                            <div className="wl-rack-footer-stats">
                                              <span className="wl-rf-badge containers">
                                                📦 {activeContainers.length}{rackLoc.quantityBox ? ` / ${rackLoc.quantityBox}` : ''} thùng
                                              </span>
                                              {depletedContainers.length > 0 && (
                                                <span className="wl-rf-badge depleted-hint" title={`${depletedContainers.length} thùng đã xuất hết`}>
                                                  ({depletedContainers.length} thùng đã hết)
                                                </span>
                                              )}
                                              <span className="wl-rf-badge parts">
                                                🔩 {parts.length} loại ({totalQty} cái)
                                              </span>
                                            </div>
                                          ) : (
                                            <div className="wl-rack-footer-empty-wrap">
                                              <span className="wl-rf-empty-label">
                                                Kệ trống {rackLoc.quantityBox ? `(Sức chứa ${rackLoc.quantityBox} thùng)` : '(Chưa xếp thùng)'}
                                              </span>
                                              {depletedContainers.length > 0 && (
                                                <span className="wl-rf-badge depleted-hint" title={`${depletedContainers.length} thùng đã xuất hết`}>
                                                  ({depletedContainers.length} thùng đã hết)
                                                </span>
                                              )}
                                            </div>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Location details open as a centered modal after a cell is selected. */}
              {selectedLocation && isModalOpen && (
                <div className="wl-sidebar">
                <div className={`wl-inspector-wrapper ${isModalOpen ? 'open' : ''}`}>
                  <div className="wl-inspector-modal-overlay" onClick={closeLocationInspector} />
                  <div className="wl-inspector-card" role="dialog" aria-modal="true" aria-label="Chi tiết vị trí kho">
                    <button type="button" className="wl-inspector-close-btn" onClick={closeLocationInspector} title="Đóng chi tiết vị trí">
                      <X size={16} />
                    </button>

                    {selectedLocation ? (
                      <>
                        <div className="wl-inspector-header">
                          <div className="wl-inspector-title">
                            {selectedLocation.locationType === 'SPARE_PART' ? (
                              <><Layers size={18} /> Chi Tiết Kệ Lưu Trữ Linh Kiện</>
                            ) : getCategoryKey(selectedLocation) === 'ACCESSORY' ? (
                              <><Package size={18} /> Chi Tiết Vị Trí Phụ Kiện</>
                            ) : getCategoryKey(selectedLocation) === 'LIQUIDATION' ? (
                              <><Music size={18} /> Chi Tiết Vị Trí Đàn Thanh Lý</>
                            ) : getCategoryKey(selectedLocation) === 'ELECTRIC' ? (
                              <><Music size={18} /> Chi Tiết Vị Trí Đàn điện</>
                            ) : (
                              <><Music size={18} /> Chi Tiết Vị Trí Đàn cơ</>
                            )}
                          </div>
                          <span className={`wl-inspector-status ${
                            selectedLocation.instrumentHold ? 'held' : selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'occupied' : 'empty')
                              : getCategoryKey(selectedLocation) === 'ACCESSORY'
                                ? (selectedLocationAccessories.length > 0 ? 'occupied' : 'empty')
                                : (selectedLocationInstruments.length > 0 ? 'occupied' : 'empty')
                          }`}>
                            {selectedLocation.instrumentHold ? 'Đang giữ chỗ' : selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'Đang chứa hàng' : 'Kệ trống')
                              : getCategoryKey(selectedLocation) === 'ACCESSORY'
                                ? (selectedLocationAccessories.length > 0 ? 'Có phụ kiện' : 'Còn trống')
                                : (selectedLocationInstruments.length > 0 ? 'Có đàn' : 'Còn trống')}
                          </span>
                        </div>

                        {/* Hierarchical breadcrumb */}
                        {selectedLocation.locationType === 'SPARE_PART' && (
                          <div className="wl-inspector-breadcrumb">
                            <span className="wl-bc-item">{selectedLocation.zone || 'Zone'}</span>
                            <ChevronRight size={12} />
                            <span className="wl-bc-item">Dãy {selectedLocation.aisle || '—'}</span>
                            <ChevronRight size={12} />
                            <span className="wl-bc-highlight">Kệ {selectedLocation.rack || selectedLocation.locationCode}</span>
                          </div>
                        )}
                        {selectedLocation.locationType !== 'SPARE_PART' && (
                          <div className="wl-inspector-breadcrumb">
                            <span className="wl-bc-item">{getInstrumentZoneName(selectedLocation)}</span>
                            {!isOpenFloorStorage(getCategoryKey(selectedLocation)) && <>
                              <ChevronRight size={12} />
                              <span className="wl-bc-item">Dãy {selectedLocation.aisle || "Chung"}</span>
                              <ChevronRight size={12} />
                              <span className="wl-bc-highlight">
                              {CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.hasCells
                                ? `Ô ${selectedLocation.rack || selectedLocation.locationCode}`
                                : 'Khu mở (Không chia ô)'}
                              </span>
                            </>}
                          </div>
                        )}

                        <div className="wl-detail-list">
                          {selectedLocation.instrumentHold && (
                            <div className="wl-detail-row">
                              <span className="wl-status-pill held">{instrumentHoldLabel(selectedLocation.instrumentHold)}</span>
                            </div>
                          )}
                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mã vị trí (LocationCode):</span>
                            <span className="wl-detail-value">{selectedLocation.locationCode}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Tên vị trí:</span>
                            <span className="wl-detail-value">{isOpenFloorStorage(getCategoryKey(selectedLocation))
                              ? getInstrumentZoneName(selectedLocation) : selectedLocation.locationName || "—"}</span>
                          </div>

                          {selectedLocation.locationType === 'SPARE_PART' ? (
                            <>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Khu vực (Zone):</span>
                                <span className="wl-detail-value">{selectedLocation.zone || "—"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Dãy (Aisle):</span>
                                <span className="wl-detail-value">{selectedLocation.aisle || "—"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Kệ (Rack):</span>
                                <span className="wl-detail-value">{selectedLocation.rack || "—"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Sức chứa thùng (QuantityBox):</span>
                                <span className="wl-detail-value">
                                  {selectedLocation.quantityBox ? `${selectedLocation.quantityBox} thùng` : "Không giới hạn"}
                                </span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Khu vực (Zone):</span>
                                <span className="wl-detail-value">{getInstrumentZoneName(selectedLocation)}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Phân loại Khu vực:</span>
                                <span className="wl-detail-value">
                                  <span
                                    className={`wl-category-badge wl-category-${getCategoryKey(selectedLocation).toLowerCase()}`}
                                    style={{
                                      '--badge-color': CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.color,
                                      '--badge-bg': CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.bgColor,
                                      '--badge-border': CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.borderColor,
                                    }}
                                  >
                                    {CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.icon} {CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.fullLabel}
                                  </span>
                                </span>
                              </div>
                              {!isOpenFloorStorage(getCategoryKey(selectedLocation)) && <>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Dãy (Aisle):</span>
                                <span className="wl-detail-value">{selectedLocation.aisle || "Chung"}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Ô (Rack/Cell):</span>
                                <span className="wl-detail-value">
                                  {CATEGORY_CONFIG[getCategoryKey(selectedLocation)]?.hasCells
                                    ? (selectedLocation.rack || selectedLocation.locationCode)
                                    : 'Lưu trữ tập trung (Không chia ô)'}
                                </span>
                              </div>
                              </>}
                            </>
                          )}

                          <div className="wl-detail-row" style={{ alignItems: 'flex-start' }}>
                            <span className="wl-detail-label">Mô tả:</span>
                            <span className="wl-detail-value" style={{ fontWeight: 500, textAlign: 'right', maxWidth: '65%', wordBreak: 'break-word' }}>
                              {displayDescription(selectedLocation.description) || "—"}
                            </span>
                          </div>
                        </div>

                        {/* Stored items content */}
                        {selectedLocation.locationType === 'SPARE_PART' ? (
                          <>
                            {/* Containers / Thùng hàng từ phiếu nhập kho xếp lên kệ */}
                            <div className="wl-inspector-items-section">
                              <div className="wl-section-header-row">
                                <h4 className="wl-items-section-title">
                                  📦 Thùng hàng đang chứa ({selectedLocationActiveContainers.length})
                                </h4>
                                <button
                                  type="button"
                                  className="wl-btn-history-inspector"
                                  title="Xem lịch sử vào và hết của các thùng hàng trên kệ này"
                                  onClick={() => {
                                    setHistoryModalRack(selectedLocation);
                                    setHistoryFilterTab('ALL');
                                    setHistorySearchTerm('');
                                  }}
                                >
                                  <History size={13} /> Lịch sử vào - hết ({selectedLocationAllContainers.length})
                                </button>
                              </div>
                              {selectedLocationActiveContainers.length === 0 ? (
                                <div className="wl-empty-containers-box">
                                  <p className="wl-empty-items-text">
                                    {selectedLocationDepletedContainers.length > 0
                                      ? `Tất cả ${selectedLocationDepletedContainers.length} thùng từng xếp vào kệ này đã xuất hết linh kiện.`
                                      : 'Chưa có thùng hàng nào được xếp vào kệ này.'}
                                  </p>
                                  {selectedLocationDepletedContainers.length > 0 && (
                                    <button
                                      type="button"
                                      className="wl-btn-view-depleted"
                                      onClick={() => {
                                        setHistoryModalRack(selectedLocation);
                                        setHistoryFilterTab('DEPLETED');
                                        setHistorySearchTerm('');
                                      }}
                                    >
                                      <History size={13} /> Xem {selectedLocationDepletedContainers.length} thùng đã hết
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="wl-containers-table-wrapper">
                                  <table className="wl-items-mini-table">
                                    <thead>
                                      <tr>
                                        <th>Mã thùng</th>
                                        <th>Phiếu nhập</th>
                                        <th>Còn tồn</th>
                                        <th>Mặt hàng</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {selectedLocationActiveContainers.map((c, i) => (
                                        <tr 
                                          key={i}
                                          onClick={() => {
                                            setHistoryModalRack(selectedLocation);
                                            setHistoryFilterTab('ALL');
                                            setHistorySearchTerm(c.boxCode || c.containerName);
                                          }}
                                          style={{ cursor: 'pointer' }}
                                          title="Nhấp để xem chi tiết lịch sử thùng"
                                        >
                                          <td className="wl-code-col">{c.boxCode || c.containerName}</td>
                                          <td>
                                            <span className="wl-rec-code-tag">{c.receivingCode}</span>
                                          </td>
                                          <td className="wl-qty-col">
                                            <strong style={{ color: '#047857' }}>{c.remainingQty}</strong>
                                            <small style={{ color: '#64748b', marginLeft: '4px' }}>/ {c.initialQty}</small>
                                          </td>
                                          <td className="wl-item-col" title={c.itemName}>{c.itemName || '—'}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>

                            {/* Linh kiện đang lưu trữ */}
                            <div className="wl-inspector-items-section">
                              <h4 className="wl-items-section-title">
                                🔩 Linh kiện lưu trữ tại kệ ({selectedLocationSpareParts.length})
                              </h4>
                              {selectedLocationSpareParts.length === 0 ? (
                                <p className="wl-empty-items-text">
                                  Chưa có linh kiện nào lưu trữ tại kệ này.
                                </p>
                              ) : (
                                <div className="wl-items-table-wrapper">
                                  <table className="wl-items-mini-table">
                                    <thead>
                                      <tr>
                                        <th>Mã LK</th>
                                        <th>Tên linh kiện</th>
                                        <th>Tồn</th>
                                        <th>ĐVT</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {selectedLocationSpareParts.map(sp => (
                                        <tr key={sp.sparePartId}>
                                          <td className="wl-code-col">{sp.partCode}</td>
                                          <td>{sp.partName}</td>
                                          <td className="wl-qty-col">{sp.stockQuantity}</td>
                                          <td>{sp.unit}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </>
                        ) : getCategoryKey(selectedLocation) === 'ACCESSORY' ? (
                          /* Accessory stored items */
                          <div className="wl-inspector-items-section">
                            <h4 className="wl-items-section-title">
                              📦 Phụ kiện tại vị trí ({selectedLocationAccessories.length})
                            </h4>
                            {selectedLocationAccessories.length === 0 ? (
                              <p className="wl-empty-items-text">
                                Vị trí này đang còn trống. Sẵn sàng tiếp nhận phụ kiện lưu kho.
                              </p>
                            ) : (
                              <div className="wl-items-table-wrapper">
                                <table className="wl-items-mini-table">
                                  <thead>
                                    <tr>
                                      <th>Mã PK</th>
                                      <th>Tên phụ kiện</th>
                                      <th>Phân loại</th>
                                      <th>Tồn kho</th>
                                      <th>ĐVT</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {selectedLocationAccessories.map(acc => (
                                      <tr key={acc.accessoryId}>
                                        <td className="wl-code-col">{acc.accessoryCode}</td>
                                        <td>{acc.accessoryName}</td>
                                        <td>{acc.category || '—'}</td>
                                        <td className="wl-qty-col"><strong style={{ color: '#0284c7' }}>{acc.stockQuantity}</strong></td>
                                        <td>{acc.unit || 'cái'}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        ) : (
                          /* Instrument stored items */
                          <div className="wl-inspector-items-section">
                            <h4 className="wl-items-section-title">
                              🎹 Nhạc cụ tại vị trí ({selectedLocationInstruments.length})
                            </h4>
                            {selectedLocationInstruments.length === 0 ? (
                              <p className="wl-empty-items-text">
                                {selectedLocation.instrumentHold
                                  ? 'Ô đang được giữ để xếp lại đàn.'
                                  : 'Vị trí ô này đang còn trống. Sẵn sàng tiếp nhận đàn lưu kho.'}
                              </p>
                            ) : (
                              <div className="wl-inspector-inst-list">
                                {selectedLocationInstruments.map(inst => (
                                  <div key={inst.instrumentId} className="wl-inst-mini-card">
                                    <div className="wl-inst-mini-code">{inst.inventoryNumber}</div>
                                    <div className="wl-inst-mini-name">{getInstrumentDisplayName(inst)}</div>
                                    {inst.serialNumber && (
                                      <div className="wl-inst-mini-serial">Serial: {inst.serialNumber}</div>
                                    )}
                                    {inst.condition && (
                                      <div className="wl-inst-mini-condition" style={{ fontSize: '11px', color: '#64748b' }}>
                                        Tình trạng: {inst.condition}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Actions */}
                        <div className="wl-inspector-actions">
                          <button 
                            type="button"
                            className="wl-btn wl-btn-primary wl-btn-full"
                            onClick={() => openEditModal(selectedLocation)}
                          >
                            <Edit3 size={16} /> Chỉnh Sửa Thông Tin Vị Trí
                          </button>
                          {(() => {
                            const isInst = (selectedLocation.locationType || 'INSTRUMENT') === 'INSTRUMENT';
                            const isAccessory = selectedLocation.locationType === 'ACCESSORY' || getCategoryKey(selectedLocation) === 'ACCESSORY';
                            const isSparePart = selectedLocation.locationType === 'SPARE_PART';

                            const parts = isSparePart ? (
                              selectedLocationSpareParts.length > 0 
                                ? selectedLocationSpareParts 
                                : getSparePartsAtLocation(selectedLocation.locationId)
                            ) : [];

                            const activeContainers = isSparePart ? (
                              selectedLocationActiveContainers.length > 0 
                                ? selectedLocationActiveContainers 
                                : getRackContainerDetails(selectedLocation.locationId, getPartStockContainers(selectedLocation)).filter(c => !c.isDepleted)
                            ) : [];

                            const sameRackLocations = isSparePart ? locations.filter(loc => 
                              loc.zone === selectedLocation.zone && 
                              loc.aisle === selectedLocation.aisle && 
                              (loc.rack || loc.locationCode) === (selectedLocation.rack || selectedLocation.locationCode)
                            ) : [];

                            const hasSparePartsOrBoxes = parts.length > 0 || activeContainers.length > 0 || sameRackLocations.some(loc => {
                              const p = getSparePartsAtLocation(loc.locationId);
                              const ac = getRackContainerDetails(loc.locationId, getPartStockContainers(loc)).filter(c => !c.isDepleted);
                              return p.length > 0 || ac.length > 0;
                            });

                            const hasItems = isInst
                              ? isInstrumentCellUnavailable(selectedLocation)
                              : isAccessory
                                ? getAccessoriesAtLocation(selectedLocation.locationId).length > 0
                                : hasSparePartsOrBoxes;

                            const reason = isInst
                              ? "Không thể xóa ô vì đang có đàn lưu trữ"
                              : isAccessory
                                ? "Không thể xóa vị trí vì đang có phụ kiện lưu trữ"
                                : "Không thể xóa vị trí vì đang có thùng hoặc linh kiện lưu trữ trên kệ";

                            return (
                              <button 
                                type="button"
                                className={`wl-btn wl-btn-danger wl-btn-full ${hasItems ? 'disabled' : ''}`}
                                disabled={hasItems}
                                title={hasItems ? reason : "Xóa vị trí này"}
                                onClick={() => {
                                  if (hasItems) return;
                                  handleDeleteLocation(selectedLocation);
                                }}
                              >
                                <Trash2 size={16} /> Xóa Vị Trí Này
                              </button>
                            );
                          })()}
                        </div>
                      </>
                    ) : (
                      <div className="wl-inspector-placeholder">
                        <Layers size={40} className="wl-placeholder-icon" />
                        <h4>Chọn một vị trí trên sơ đồ</h4>
                        <p>Nhấp vào ô nhạc cụ hoặc kệ linh kiện để xem thông tin chi tiết và danh sách hàng hóa/thùng hàng đang lưu trữ.</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Quick Summary Card */}
                <div className="wl-stats-card">
                  <div className="wl-stats-header">
                    <span>Tổng quan hệ thống</span>
                    <span className="wl-stats-meta">{locations.length} vị trí</span>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Ô Nhạc cụ ({instrumentKpis.rowsCount} dãy)</span>
                      <span className="wl-stat-val">
                        {instrumentLocations.filter(l => isInstrumentCellUnavailable(l)).length} / {instrumentLocations.length}
                      </span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div 
                        className="wl-stat-bar-fill-1" 
                        style={{ 
                          width: instrumentLocations.length 
                            ? `${(instrumentLocations.filter(l => isInstrumentCellUnavailable(l)).length / instrumentLocations.length) * 100}%`
                            : '0%' 
                        }} 
                      />
                    </div>
                  </div>

                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Kệ Linh kiện (Zone-Aisle-Rack)</span>
                      <span className="wl-stat-val">
                        {sparePartLocations.filter(l => {
                          const parts = getSparePartsAtLocation(l.locationId);
                          const containers = Array.isArray(l.containers) ? l.containers : [];
                          return parts.length > 0 || containers.length > 0;
                        }).length} / {sparePartLocations.length}
                      </span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div 
                        className="wl-stat-bar-fill-2" 
                        style={{ 
                          width: sparePartLocations.length 
                            ? `${(sparePartLocations.filter(l => {
                                const parts = getSparePartsAtLocation(l.locationId);
                                const containers = Array.isArray(l.containers) ? l.containers : [];
                                return parts.length > 0 || containers.length > 0;
                              }).length / sparePartLocations.length) * 100}%` 
                            : '0%' 
                        }} 
                      />
                    </div>
                  </div>
                </div>
                </div>
              )}

            </div>
          </div>}
        </div>
      </main>

      {/* Modal: Thiết Lập Vị Trí Mới */}
      {isCreateOpen && (
        <div className="im-modal-overlay wl-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleCreateSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                {form.locationType === 'INSTRUMENT'
                  ? (isOpenFloorStorage(form.category) ? `Thiết Lập Khu ${CATEGORY_CONFIG[form.category].label}`
                    : form.aisle ? `Thêm Ô Vào Dãy "${form.aisle}"` : 'Thiết Lập Dãy Nhạc Cụ Mới')
                  : createIntent === 'SP_AISLE' ? 'Thêm Dãy Linh Kiện'
                    : createIntent === 'SP_RACK' ? 'Thêm kệ linh kiện'
                    : createIntent === 'SP_CELL' ? 'Thêm Ô Linh Kiện'
                    : 'Thiết Lập Kệ Linh Kiện Mới'}
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setIsCreateOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Switcher */}
              {!isAddingRack && !['BULK', 'ROW', 'OPEN_ZONE'].includes(createIntent) && (
                <div className="wl-form-type-picker">
                <label className="wl-form-type-label">Loại vị trí cần thiết lập:</label>
                <div className="wl-type-options">
                  <label className={`wl-type-option ${form.locationType === 'INSTRUMENT' ? 'selected' : ''}`}>
                    <input 
                      type="radio" 
                      name="locationType" 
                      value="INSTRUMENT" 
                      checked={form.locationType === 'INSTRUMENT'} 
                      onChange={() => handleFormChange('locationType', 'INSTRUMENT')}
                    />
                    <div className="wl-type-option-content">
                      <Music size={18} />
                      <div>
                        <strong>Vị trí Nhạc cụ - Phụ kiện</strong>
                      </div>
                    </div>
                  </label>

                  <label className={`wl-type-option ${form.locationType === 'SPARE_PART' ? 'selected' : ''}`}>
                    <input 
                      type="radio" 
                      name="locationType" 
                      value="SPARE_PART" 
                      checked={form.locationType === 'SPARE_PART'} 
                      onChange={() => handleFormChange('locationType', 'SPARE_PART')}
                    />
                    <div className="wl-type-option-content">
                      <Layers size={18} />
                      <div>
                        <strong>Kệ Linh kiện</strong>
                      </div>
                    </div>
                  </label>
                </div>
                </div>
              )}

              {/* Conditional Fields: Nhạc cụ vs Linh kiện */}
              {form.locationType === 'INSTRUMENT' ? (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={form.zone}
                      onChange={(e) => handleFormChange('zone', e.target.value)}
                      placeholder="VD: Khu vực Đàn cơ, Khu A..."
                      list="existing-instrument-zones"
                    />
                    <datalist id="existing-instrument-zones">
                      {availableInstrumentZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                  </div>

                  <div className="im-form-group">
                    <label className="wl-form-label">
                      Phân loại của Khu vực <span className="wl-required">*</span>
                    </label>
                    <div className="wl-category-options-grid">
                      {Object.values(CATEGORY_CONFIG).filter(cat => !cat.legacy
                        && (createIntent !== 'OPEN_ZONE' || isOpenFloorStorage(cat.key))).map(cat => (
                        <button
                          key={cat.key}
                          type="button"
                          className={`wl-cat-select-card ${(form.category || 'ACOUSTIC') === cat.key ? 'selected' : ''}`}
                          onClick={() => handleFormChange('category', cat.key)}
                          style={{
                            '--cat-accent': cat.color,
                            '--cat-bg': cat.bgColor,
                            '--cat-border': cat.borderColor,
                          }}
                        >
                          <span className="wl-cat-card-icon">{cat.icon}</span>
                          <div className="wl-cat-card-text">
                            <strong className="wl-cat-card-title">{cat.label}</strong>
                            <span className="wl-cat-card-sub">
                              {cat.hasCells ? 'Chia ô (2 hàng)' : 'Khu mở (Không chia ô)'}
                            </span>
                          </div>
                          {(form.category || 'ACOUSTIC') === cat.key && (
                            <span className="wl-cat-card-check">✓</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isOpenFloorStorage(form.category) ? (
                    <p className="wl-notice-box wl-notice-nocell">Lưu trữ tập trung theo khu vực.</p>
                  ) : (
                    <>
                      <div className="im-form-row">
                        <div className="im-form-group">
                          <label>Tên Dãy <span className="wl-required">*</span></label>
                          <input
                            required
                            autoFocus
                            className="im-input"
                            value={form.aisle}
                            onChange={(e) => handleFormChange('aisle', e.target.value)}
                            placeholder="VD: A, B, Dãy 1..."
                            list="existing-instrument-aisles"
                          />
                          <datalist id="existing-instrument-aisles">
                            {availableInstrumentAisles.map(aisle => <option key={aisle} value={aisle} />)}
                          </datalist>
                        </div>
                        <div className="im-form-group">
                          <label>Số lượng Ô trong Dãy <span className="wl-required">*</span></label>
                          <input
                            required
                            type="number"
                            min="1"
                            max="200"
                            className="im-input"
                            value={form.cellCount}
                            onChange={(e) => handleFormChange('cellCount', e.target.value)}
                            placeholder="VD: 10, 20..."
                          />
                        </div>
                      </div>

                      {form.aisle && Number(form.cellCount) > 0 && (
                        <div className="wl-quick-preview">
                          <span>Mã ô sẽ tạo ({Number(form.cellCount)} ô):</span>
                          <div className="wl-quick-preview-codes">
                            {buildInstrumentCellPayloads(form.zone, form.aisle, Number(form.cellCount), form.category)
                              .slice(0, 10)
                              .map(payload => (
                                <code key={payload.locationCode}>{payload.locationCode}</code>
                              ))}
                            {Number(form.cellCount) > 10 && <small>+{Number(form.cellCount) - 10} ô khác</small>}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </>

              ) : (
                /* === SPARE PART: ZONE + AISLE + RACK (NO BOXCODE) === */
                <>
                  {!isAddingRack && <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={form.zone}
                      onChange={(e) => handleFormChange('zone', e.target.value)}
                      placeholder="VD: Khu vực LK A, Khu LK Phụ kiện..."
                      list="existing-sp-zones"
                    />
                    <datalist id="existing-sp-zones">
                      {availableGroups.map(z => <option key={z} value={z} />)}
                    </datalist>
                  </div>}

                  <div className="im-form-row">
                    {!isAddingRack && <div className="im-form-group">
                      <label>Dãy (Aisle) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.aisle}
                        onChange={(e) => handleFormChange('aisle', e.target.value)}
                        placeholder="VD: Dãy 1, Dãy A, D01..."
                      />
                    </div>}
                    <div className="im-form-group">
                      <label>Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        required
                        maxLength={50}
                        className="im-input"
                        value={form.rack}
                        onChange={(e) => handleFormChange('rack', e.target.value)}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                    </div>
                  </div>

                  <div className="im-form-row">
                    {!isAddingRack && <div className="im-form-group">
                      <label>Mã vị trí / Mã kệ <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: LK-A1-K1"
                      />
                    </div>}
                    <div className="im-form-group">
                      <label>Tên kệ lưu trữ</label>
                      <input
                        className="im-input"
                        maxLength={150}
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Kệ 1 - Dãy 1 - Khu vực LK A"
                      />
                      <span className="wl-form-hint">Đề xuất theo Kệ - Dãy - Khu vực. Có thể chỉnh sửa tên.</span>
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label>Sức chứa thùng tối đa (QuantityBox)</label>
                    <input
                      type="number"
                      min="0"
                      className="im-input"
                      value={form.quantityBox}
                      onChange={(e) => handleFormChange('quantityBox', e.target.value)}
                      placeholder="VD: 15, 20, 30... (để trống nếu không giới hạn)"
                    />
                    <span className="wl-form-hint">Số lượng thùng/kiện hàng tối đa mà kệ có thể chứa.</span>
                  </div>

                  {!isAddingRack && <div className="wl-notice-box">
                    💡 <strong>Lưu ý:</strong> Vị trí lưu trữ linh kiện chỉ quản lý đến cấp <strong>Kệ</strong>. Các thùng chứa linh kiện sẽ đi theo phiếu nhập kho và được xếp vào kệ này khi làm thủ tục nhập kho.
                  </div>}
                </>
              )}

              {!isAddingRack && !['BULK', 'ROW'].includes(createIntent) && (
                <div className="im-form-group">
                  <label>Mô tả bổ sung</label>
                  <textarea
                    className="im-input wl-textarea"
                    rows={2}
                    value={form.description}
                    onChange={(e) => handleFormChange('description', e.target.value)}
                    placeholder="Ghi chú về kích thước hoặc loại hàng hóa lưu trữ..."
                  />
                </div>
              )}
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setIsCreateOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary" disabled={loading}>
                {loading
                  ? 'Đang lưu vị trí...'
                  : form.locationType === 'INSTRUMENT'
                    ? isOpenFloorStorage(form.category) ? 'Tạo Khu Vực'
                      : (form.cellCount ? `Tạo Dãy (${form.cellCount} Ô)` : 'Tạo Dãy')
                    : 'Lưu Vị Trí'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Chỉnh Sửa Thông Tin Vị Trí */}
      {isEditOpen && (
        <div className="im-modal-overlay wl-modal-overlay">
          <form className="im-modal wl-create-modal wl-edit-modal" onSubmit={handleEditSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                Chỉnh Sửa Vị Trí: {editForm.rack.trim() || editForm.locationName.trim() || editForm.locationCode}
              </h3>
              <button type="button" className="im-close-btn" disabled={isSavingEdit} onClick={() => setIsEditOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Badge / Info */}
              <div className="wl-form-type-picker" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {editForm.locationType === 'SPARE_PART' ? (
                  <>
                    <Boxes size={20} style={{ color: '#2563eb' }} />
                    <div>
                      <strong style={{ fontSize: '13px', display: 'block' }}>Kệ Lưu Trữ Linh Kiện</strong>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Phân cấp theo Khu vực (Zone) → Dãy (Aisle) → Kệ (Rack)</span>
                    </div>
                  </>
                ) : (
                  <>
                    <Music size={20} style={{ color: '#7c3aed' }} />
                    <div>
                      <strong style={{ fontSize: '13px', display: 'block' }}>Vị Trí Lưu Trữ Nhạc Cụ</strong>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>{isOpenFloorStorage(editForm.category)
                        ? 'Lưu trữ tập trung theo khu vực' : 'Phân loại theo Hàng → Ô'}</span>
                    </div>
                  </>
                )}
              </div>

              {/* LocationCode (Disabled/Read-only) */}
              <div className="im-form-group">
                <label>Mã vị trí (Định danh kho)</label>
                <input
                  className="im-input"
                  value={editForm.locationCode}
                  disabled
                  style={{ background: '#f1f5f9', cursor: 'not-allowed', color: '#64748b' }}
                />
                <span className="wl-form-hint">Mã vị trí là mã định danh duy nhất của kho.</span>
              </div>

              {/* Conditional Fields based on locationType */}
              {editForm.locationType === 'INSTRUMENT' ? (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone)</label>
                    <input
                      readOnly
                      className="im-input"
                      value={editForm.zone}
                    />
                  </div>

                  <div className="im-form-group">
                    <label>Phân loại của Khu vực</label>
                    <input className="im-input" value={CATEGORY_CONFIG[editForm.category]?.label || ''} readOnly />
                  </div>

                  <div className="im-form-row">
                    {!isOpenFloorStorage(editForm.category) && <div className="im-form-group">
                      <label>Tên Dãy</label>
                      <input
                        readOnly
                        className="im-input"
                        value={editForm.aisle}
                      />
                    </div>}
                    {canEditRack ? (
                      <div className="im-form-group">
                        <label htmlFor="wl-edit-rack">Số ô / Ký hiệu ô <span className="wl-required">*</span></label>
                        <input
                          id="wl-edit-rack"
                          required
                          disabled={isSavingEdit}
                          maxLength={50}
                          className="im-input"
                          value={editForm.rack}
                          onChange={(e) => handleEditChange('rack', e.target.value)}
                          placeholder="VD: 1, 2, 01, A1..."
                        />
                      </div>
                    ) : (
                      <div className="im-form-group">
                        <label>Chia ô</label>
                        <input
                          className="im-input"
                          value="Không chia ô (Lưu trữ tập trung)"
                          disabled
                          style={{ background: '#f8fafc', color: '#64748b' }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="im-form-group">
                    <label htmlFor="wl-edit-name">Tên vị trí hiển thị</label>
                    <input
                      id="wl-edit-name"
                      disabled={isSavingEdit}
                      maxLength={150}
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Dãy A (Mới)"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone)</label>
                    <input
                      readOnly
                      className="im-input"
                      value={editForm.zone}
                    />
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Dãy (Aisle)</label>
                      <input
                        readOnly
                        className="im-input"
                        value={editForm.aisle}
                      />
                    </div>
                    <div className="im-form-group">
                      <label htmlFor="wl-edit-rack">Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        id="wl-edit-rack"
                        required
                        disabled={isSavingEdit}
                        maxLength={50}
                        className="im-input"
                        aria-invalid={!!editRackError}
                        aria-describedby={editRackError ? 'wl-edit-rack-error' : undefined}
                        value={editForm.rack}
                        onChange={(e) => handleEditChange('rack', e.target.value)}
                        onBlur={(e) => setEditRackError(getSparePartRackError(e.target.value))}
                        onInvalid={(e) => {
                          e.preventDefault();
                          setEditRackError(getSparePartRackError(e.currentTarget.value));
                          e.currentTarget.focus();
                        }}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                      {editRackError && <p id="wl-edit-rack-error" className="wl-edit-error" role="alert">{editRackError}</p>}
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label htmlFor="wl-edit-name">Tên vị trí hiển thị</label>
                    <input
                      id="wl-edit-name"
                      disabled={isSavingEdit}
                      maxLength={150}
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Kệ 1 - Dãy 1 - Khu vực LK A"
                    />
                  </div>

                  <div className="im-form-group">
                    <label>Sức chứa thùng tối đa (QuantityBox)</label>
                    <input
                      type="number"
                      readOnly
                      className="im-input"
                      value={editForm.quantityBox}
                    />
                    <span className="wl-form-hint">Số lượng thùng/kiện hàng tối đa mà kệ có thể chứa.</span>
                  </div>

                  <div className="wl-notice-box">
                    💡 <strong>Lưu ý:</strong> Vị trí lưu trữ linh kiện quản lý theo cấp <strong>Kệ</strong>. Các thùng linh kiện xếp lên kệ sẽ được cập nhật thông qua phiếu nhập kho.
                  </div>
                </>
              )}

              <div className="im-form-group">
                <label>Mô tả bổ sung</label>
                <textarea
                  className="im-input wl-textarea"
                  rows={2}
                  value={editForm.description}
                  readOnly
                />
              </div>
              {editError && <p className="wl-edit-error" role="alert">{editError}</p>}
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" disabled={isSavingEdit} onClick={() => setIsEditOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary" disabled={isSavingEdit}>
                {isSavingEdit ? 'Đang lưu…' : 'Lưu Thay Đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {smartArrangementPreview && (
        <div className="im-modal-overlay wl-modal-overlay">
          <div className="im-modal wl-smart-arrangement-modal">
            <div className="im-modal-header wl-smart-arrangement-header">
              <div className="wl-smart-arrangement-title">
                <span className="wl-smart-arrangement-title-icon"><Sparkles size={21} /></span>
                <div>
                  <h3 className="im-modal-title">Xem trước đề xuất sắp xếp thông minh</h3>
                  <span>Chưa có thay đổi nào được áp dụng vào kho.</span>
                </div>
              </div>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setSmartArrangementPreview(null)}
                disabled={isApplyingSmartArrangement}
              >
                <X size={18} />
              </button>
            </div>

            <div className="im-modal-body wl-smart-arrangement-body">
              <div className="wl-smart-summary-grid">
                <div className="wl-smart-summary-card">
                  <span>Đàn được phân tích</span>
                  <strong>{smartArrangementPreview.eligibleInstrumentCount}</strong>
                </div>
                <div className="wl-smart-summary-card">
                  <span>Khu vực Mới / Cũ</span>
                  <strong>{smartArrangementPreview.zones?.length || 0}</strong>
                </div>
                <div className="wl-smart-summary-card">
                  <span>Ô đổi khu vực / dãy</span>
                  <strong>{smartArrangementPreview.locationUpdateCount}</strong>
                </div>
                <div className="wl-smart-summary-card accent">
                  <span>Lượt chuyển đề xuất</span>
                  <strong>{smartArrangementPreview.moveCount}</strong>
                </div>
              </div>

              {(smartArrangementPreview.zones || []).length > 0 && (
                <section className="wl-smart-section">
                  <div className="wl-smart-section-heading">
                    <h4>Khu vực và dãy Brand</h4>
                    <span>Mỗi Brand được tách thành một dãy trong khu đàn Mới hoặc Cũ.</span>
                  </div>
                  <div className="wl-smart-zone-list">
                    {smartArrangementPreview.zones.map(zone => (
                      <div key={zone.zone} className="wl-smart-zone-row">
                        <strong>{zone.zone}</strong>
                        <span>{zone.aisleCount} dãy Brand</span>
                        <span>{zone.instrumentCount} đàn</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {(smartArrangementPreview.locationUpdates || []).length > 0 && (
                <section className="wl-smart-section">
                  <div className="wl-smart-section-heading">
                    <h4>Đề xuất tạo khu vực và dãy</h4>
                    <span>{smartArrangementPreview.locationUpdateCount} ô sẽ được cập nhật thông tin hiển thị.</span>
                  </div>
                  <div className="wl-smart-change-list">
                    {smartArrangementPreview.locationUpdates.map(update => (
                      <div key={update.locationId} className="wl-smart-change-row">
                        <code>{update.locationCode}</code>
                        <div>
                          <strong>{update.toZone}</strong>
                          <span>{update.toAisle}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section className="wl-smart-section">
                <div className="wl-smart-section-heading">
                  <h4>Đề xuất lấp ô trống liên tiếp</h4>
                  <span>Đàn ở vị trí cao nhất được đưa xuống ô trống sớm nhất; không hoán đổi hai đàn.</span>
                </div>
                {(smartArrangementPreview.moves || []).length > 0 ? (
                  <div className="wl-smart-move-list">
                    {smartArrangementPreview.moves.map(move => (
                      <div key={`${move.instrumentId}-${move.toLocationId}`} className="wl-smart-move-row">
                        <div className="wl-smart-move-instrument">
                          <strong>{move.instrumentName}</strong>
                          <span>{move.inventoryNumber} · {move.aisle}</span>
                        </div>
                        <div className="wl-smart-move-route">
                          <code>{move.fromLocationCode}</code>
                          <Move size={16} />
                          <code>{move.toLocationCode}</code>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="wl-smart-empty-state">Các đàn trong từng dãy đã được xếp liên tiếp, không có ô trống cần lấp.</div>
                )}
              </section>

              {(smartArrangementPreview.warnings || []).length > 0 && (
                <section className="wl-smart-warning-list">
                  <strong><AlertCircle size={16} /> Lưu ý trước khi áp dụng</strong>
                  <ul>
                    {smartArrangementPreview.warnings.map((warning, index) => (
                      <li key={`${index}-${warning}`}>{warning}</li>
                    ))}
                  </ul>
                </section>
              )}

              {!smartArrangementPreview.hasChanges && (
                <div className="wl-smart-no-changes">
                  <CheckCircle2 size={19} /> Kho hiện đã phù hợp với các quy tắc đề xuất.
                </div>
              )}
            </div>

            <div className="im-modal-footer wl-smart-arrangement-footer">
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={previewSmartArrangement}
                disabled={isApplyingSmartArrangement || isSmartArrangementLoading}
              >
                <RefreshCw size={16} className={isSmartArrangementLoading ? 'wl-spin' : ''} />
                Xem trước lại
              </button>
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={() => setSmartArrangementPreview(null)}
                disabled={isApplyingSmartArrangement}
              >
                Đóng
              </button>
              <button
                type="button"
                className="im-btn im-btn-primary"
                onClick={applySmartArrangement}
                disabled={!smartArrangementPreview.hasChanges || isApplyingSmartArrangement}
              >
                {isApplyingSmartArrangement ? <RefreshCw size={16} className="wl-spin" /> : <Sparkles size={16} />}
                {isApplyingSmartArrangement ? 'Đang áp dụng...' : 'Áp dụng đề xuất'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Lịch Sử Vào & Hết Của Thùng Hàng Trong Kệ */}
      {historyModalRack && (
        <div className="im-modal-overlay wl-modal-overlay">
          <div className="im-modal wl-history-modal">
            <div className="im-modal-header wl-history-modal-header">
              <div className="wl-history-title-wrap">
                <div className="wl-history-icon-box">
                  <History size={20} />
                </div>
                <div>
                  <h3 className="im-modal-title">
                    Lịch Sử Vào & Hết Của Thùng Hàng
                  </h3>
                  <span className="wl-history-subtitle">
                    Kệ: <strong>{historyModalRack.rack || '—'}</strong> • Dãy: <strong>{historyModalRack.aisle || '—'}</strong> • Zone: <strong>{historyModalRack.zone || '—'}</strong>
                  </span>
                </div>
              </div>
              <button className="im-close-btn" onClick={() => setHistoryModalRack(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="im-modal-body wl-history-modal-body">
              {/* KPI Cards in Modal */}
              <div className="wl-history-kpi-grid">
                <div className="wl-history-kpi-card total">
                  <span className="wl-hk-label">TỔNG THÙNG ĐÃ VÀO</span>
                  <div className="wl-hk-value">{modalContainerList.length}</div>
                  <span className="wl-hk-sub">Tất cả thùng từng nhập vào kệ</span>
                </div>
                <div className="wl-history-kpi-card active">
                  <span className="wl-hk-label">ĐANG CÒN LINH KIỆN</span>
                  <div className="wl-hk-value" style={{ color: '#059669' }}>{modalActiveList.length}</div>
                  <span className="wl-hk-sub" style={{ color: '#059669' }}>Hiển thị trên kệ</span>
                </div>
                <div className="wl-history-kpi-card depleted">
                  <span className="wl-hk-label">ĐÃ HẾT LINH KIỆN</span>
                  <div className="wl-hk-value" style={{ color: '#dc2626' }}>{modalDepletedList.length}</div>
                  <span className="wl-hk-sub">Đã ẩn khỏi giao diện</span>
                </div>
                <div className="wl-history-kpi-card parts">
                  <span className="wl-hk-label">TỔNG SL TỒN / NHẬP</span>
                  <div className="wl-hk-value" style={{ color: '#2563eb' }}>
                    {modalTotalRemaining} / {modalTotalInitial}
                  </div>
                  <span className="wl-hk-sub">
                    KTV xác nhận dùng {modalTotalConsumed}{modalTotalReturned > 0 ? ` • Hoàn lại +${modalTotalReturned}` : ''}
                  </span>
                </div>
              </div>

              {/* Filter and Search Bar */}
              <div className="wl-history-toolbar">
                <div className="wl-history-tabs">
                  <button 
                    type="button" 
                    className={`wl-ht-btn ${historyFilterTab === 'ALL' ? 'active' : ''}`}
                    onClick={() => setHistoryFilterTab('ALL')}
                  >
                    Tất Cả ({modalContainerList.length})
                  </button>
                  <button 
                    type="button" 
                    className={`wl-ht-btn success ${historyFilterTab === 'ACTIVE' ? 'active' : ''}`}
                    onClick={() => setHistoryFilterTab('ACTIVE')}
                  >
                    🟢 Đang Còn Hàng ({modalActiveList.length})
                  </button>
                  <button 
                    type="button" 
                    className={`wl-ht-btn muted ${historyFilterTab === 'DEPLETED' ? 'active' : ''}`}
                    onClick={() => setHistoryFilterTab('DEPLETED')}
                  >
                    ⚪ Đã Hết Linh Kiện ({modalDepletedList.length})
                  </button>
                </div>

                <div className="wl-history-search">
                  <Search size={14} />
                  <input 
                    type="text" 
                    placeholder="Tìm theo mã thùng, linh kiện..." 
                    value={historySearchTerm} 
                    onChange={(e) => setHistorySearchTerm(e.target.value)} 
                  />
                </div>
              </div>

              {/* Container Items List */}
              {modalFilteredList.length === 0 ? (
                <div className="wl-history-empty">
                  <Package size={36} />
                  <p>Không tìm thấy thùng hàng nào phù hợp với bộ lọc.</p>
                </div>
              ) : (
                <div className="wl-history-cards-list">
                  {modalFilteredList.map((c, idx) => (
                    <div key={idx} className={`wl-history-item-card ${c.isDepleted ? 'depleted' : 'active'}`}>
                      {/* Header of container card */}
                      <div className="wl-hic-header">
                        <div className="wl-hic-title-wrap">
                          <span className="wl-hic-box-tag">
                            <Package size={14} /> {c.boxCode || c.containerName}
                          </span>
                          <strong className="wl-hic-item-name">{c.itemName}</strong>
                        </div>
                        <div className="wl-hic-badge-wrap">
                          {c.isDepleted ? (
                            <span className="wl-hic-status-badge depleted">
                              ⚪ ĐÃ HẾT LINH KIỆN
                            </span>
                          ) : (
                            <span className="wl-hic-status-badge active">
                              🟢 ĐANG CHỨA ({c.remainingQty} {c.unit || 'đơn vị'})
                            </span>
                          )}
                          {!c.stockLedger && <button
                            type="button"
                            className="wl-hic-action-btn"
                            title={c.isDepleted ? "Khôi phục thùng hàng về trạng thái còn hàng" : "Đánh dấu thùng này đã hết linh kiện"}
                            onClick={() => toggleContainerDepleted(c.containerName, historyModalRack.locationId, c.receivingQuantityEntryId)}
                          >
                            {c.isDepleted ? 'Khôi phục' : 'Đánh dấu đã hết'}
                          </button>}
                        </div>
                      </div>

                      {/* Meta details */}
                      <div className="wl-hic-meta-grid">
                        <div>
                          <span>Phiếu nhập:</span>
                          <strong>{c.receivingCode || '—'}</strong>
                        </div>
                        <div>
                          <span>SL ban đầu:</span>
                          <strong>{c.initialQty} {c.unit || 'đơn vị'}</strong>
                        </div>
                        <div>
                          <span>Đã xuất (KTV lấy):</span>
                          <strong style={{ color: '#d97706' }}>{c.totalPicked || 0} {c.unit || 'đơn vị'}</strong>
                        </div>
                        <div>
                          <span>Hoàn lại thùng:</span>
                          <strong style={{ color: '#059669' }}>+{c.totalReturned || 0} {c.unit || 'đơn vị'}</strong>
                        </div>
                        <div>
                          <span>KTV xác nhận đã dùng:</span>
                          <strong style={{ color: '#dc2626' }}>{c.consumedQty} {c.unit || 'đơn vị'}</strong>
                        </div>
                        <div>
                          <span>Tồn hiện tại:</span>
                          <strong style={{ color: c.remainingQty > 0 ? '#059669' : '#64748b' }}>
                            {c.remainingQty} {c.unit || 'đơn vị'}
                          </strong>
                        </div>
                      </div>

                      <div className="wl-hic-meta-grid">
                        <div><span>KTV giữ, chưa chốt dùng:</span><strong>{c.pendingQty || 0} {c.unit || 'đơn vị'}</strong></div>
                        <div><span>Giảm do kiểm kê:</span><strong>{c.auditDecrease || 0} {c.unit || 'đơn vị'}</strong></div>
                        <div><span>Tăng do kiểm kê:</span><strong>+{c.auditIncrease || 0} {c.unit || 'đơn vị'}</strong></div>
                      </div>
                      {!!c.unexplainedDelta && <p role="status" className="wl-ht-desc">
                        Chênh lệch chưa có đủ chứng từ: {c.unexplainedDelta > 0 ? '+' : ''}{c.unexplainedDelta} {c.unit || 'đơn vị'}. Cần đối chiếu thêm lịch sử; không tính vào số KTV đã dùng.
                      </p>}
                      <div className="wl-hic-timeline">
                        <div className="wl-hic-timeline-item in">
                          <div className="wl-ht-dot in" />
                          <div className="wl-ht-content">
                            <div className="wl-ht-time"><strong>NHẬP KHO:</strong> {c.receivedAt ? new Date(c.receivedAt).toLocaleString('vi-VN') : 'Chưa ghi nhận thời điểm'}</div>
                            <div className="wl-ht-desc">Nhập {c.initialQty} {c.unit || 'đơn vị'} {c.itemName}. Phiếu nhập <code>{c.receivingCode || '—'}</code>.</div>
                          </div>
                        </div>
                        {(c.events || []).map((event, eventIndex) => (
                          <div key={eventIndex} className={`wl-hic-timeline-item ${event.kind}`}>
                            <div className={`wl-ht-dot ${event.kind}`} />
                            <div className="wl-ht-content">
                              <div className="wl-ht-time"><strong>{event.title}:</strong> {event.date ? new Date(event.date).toLocaleString('vi-VN') : 'Chưa ghi nhận thời điểm'}</div>
                              <div className="wl-ht-desc">{event.description}</div>
                              {event.taskId && <button type="button" className="wl-hic-action-btn" onClick={() => navigate(`/inventory-audit/assignment?taskId=${encodeURIComponent(event.taskId)}`)}>Xem báo cáo kiểm kê</button>}
                            </div>
                          </div>
                        ))}
                        {c.isDepleted && (
                          <div className="wl-hic-timeline-item depleted">
                            <div className="wl-ht-dot depleted" />
                            <div className="wl-ht-content">
                              <div className="wl-ht-time"><strong>HẾT LINH KIỆN:</strong> {c.depletedAt ? new Date(c.depletedAt).toLocaleString('vi-VN') : 'Chưa xác định thời điểm'}</div>
                              <div className="wl-ht-desc">{c.depletionReason} Tồn hiện tại bằng 0; thùng được ẩn khỏi danh sách còn hàng trên kệ.</div>
                            </div>
                          </div>
                        )}
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setHistoryModalRack(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Context Menu khi nhấp chuột phải vào 1 ô */}
      {contextMenu && (
        <div
          className="wl-cell-context-menu"
          style={{
            top: `${contextMenu.mouseY}px`,
            left: `${contextMenu.mouseX}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="wl-cm-header">
            <span>Ô {getInstrumentCellSequence(contextMenu.targetLoc) ?? ((contextMenu.rowIndex ?? 0) * 2 + (contextMenu.colIndex ?? 0) + 1)}</span>
          </div>

          <div className="wl-cm-divider" />

          <button
            type="button"
            className="wl-cm-item primary"
            onClick={() => handleInsertCellAction('ABOVE')}
          >
            <span className="wl-cm-icon">⬆️</span>
            <div className="wl-cm-text">
              <strong>Chèn 1 ô bên trên</strong>
              <small>Tạo 1 hàng mới phía trên (hàng bên cạnh để trống)</small>
            </div>
          </button>

          <button
            type="button"
            className="wl-cm-item primary"
            onClick={() => handleInsertCellAction('BELOW')}
          >
            <span className="wl-cm-icon">⬇️</span>
            <div className="wl-cm-text">
              <strong>Chèn 1 ô bên dưới</strong>
              <small>Tạo 1 hàng mới phía dưới (hàng bên cạnh để trống)</small>
            </div>
          </button>

          <div className="wl-cm-divider" />

          <button
            type="button"
            className="wl-cm-item"
            onClick={() => {
              const locId = contextMenu.targetLoc.locationId;
              setContextMenu(null);
              handleSelectLocation(locId);
            }}
          >
            <span className="wl-cm-icon">🔍</span>
            <div className="wl-cm-text">
              <span>Xem chi tiết ô</span>
            </div>
          </button>

          <button
            type="button"
            className="wl-cm-item danger"
            onClick={() => {
              const target = contextMenu.targetLoc;
              setContextMenu(null);
              handleDeleteLocation(target);
            }}
          >
            <span className="wl-cm-icon">🗑️</span>
            <div className="wl-cm-text">
              <span>Xóa ô này</span>
            </div>
          </button>
        </div>
      )}
    </div>
  );
}
