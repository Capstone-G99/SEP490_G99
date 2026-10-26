import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header.jsx";
import instrumentService from "../../api/instrumentService";
import sparePartService from "../../api/sparePartService";
import repairService from "../../api/repairService";
import { warehouseLocationService } from "../../api/masterDataService";
import { parsePickingSlip, getPartStockContainers, extractBoxCode } from "../../utils/repairPickingHelper";
import { apiErrorMessage } from "../../api/apiError";
import { 
  Music, Boxes, Package, Plus, Trash2, Edit3,
  Layers, Search, CheckCircle2,
  AlertCircle, X, ChevronDown, ChevronRight, RefreshCw,
  FolderTree, Grid, Calendar, FileText,
  History, Archive, Maximize2, Minimize2
} from "lucide-react";
import "./WarehouseLocation.css";

const getInstrumentRowName = (loc) => loc.aisle || loc.zone || "Hàng chưa đặt tên";
const INSTRUMENT_ROW_PLACEHOLDER = '__INSTRUMENT_ROW_PLACEHOLDER__';
const isInstrumentRowPlaceholder = (loc) => loc?.description === INSTRUMENT_ROW_PLACEHOLDER;
const normalizeSearchText = (value) => String(value || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/đ/g, 'd')
  .replace(/Đ/g, 'D')
  .toLocaleLowerCase('vi');
const getInstrumentCellSequence = (loc) => {
  const value = String(loc?.rack || loc?.locationCode || '');
  const matches = value.match(/\d+/g);
  return matches?.length ? Number(matches[matches.length - 1]) : null;
};

export default function WarehouseLocation() {
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'SPARE_PART' ? 'SPARE_PART' : 'INSTRUMENT');
  const [locations, setLocations] = useState([]);
  const [archivedInstrumentLocations, setArchivedInstrumentLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [repairOrders, setRepairOrders] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState(() => Number(new URLSearchParams(window.location.search).get('locationId')) || null);
  const [isModalOpen, setIsModalOpen] = useState(() => !!new URLSearchParams(window.location.search).get('locationId'));
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createIntent, setCreateIntent] = useState('CELL');
  const [bulkQuantity, setBulkQuantity] = useState(5);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);
  const [isMapPanning, setIsMapPanning] = useState(false);
  const [bulkDeleteRow, setBulkDeleteRow] = useState(null);
  const [selectedCellIds, setSelectedCellIds] = useState(() => new Set());
  const [isBulkRowSelecting, setIsBulkRowSelecting] = useState(false);
  const [selectedRowNames, setSelectedRowNames] = useState(() => new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [toast, setToast] = useState(null);
  const mapPanStateRef = useRef(null);
  const suppressMapClickRef = useRef(false);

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
    if (event.target.closest('button, input, select, textarea, a')) return;

    const horizontalScroller = event.currentTarget;
    const verticalScroller = isMapFullscreen
      ? horizontalScroller.closest('.wl-canvas')
      : horizontalScroller.closest('.personnel-main');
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
    setIsGroupFilterOpen(false);
    setGroupFilterSearch("");
    setIsBulkRowSelecting(false);
    setSelectedRowNames(new Set());
  }, [activeTab]);

  // Create Form State: For spare parts, location is configured up to Rack (Zone -> Aisle -> Rack)
  const initialForm = {
    locationType: 'INSTRUMENT',
    zone: '',
    aisle: '',
    rack: '',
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
    zone: '',
    aisle: '',
    rack: '',
    quantityBox: '',
  };
  const [editForm, setEditForm] = useState(initialEditForm);

  // Load all warehouse data
  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [locResult, archivedLocResult, instResult, spResult, repResult] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }),
        warehouseLocationService.getAll({ isActive: false }).catch(() => []),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
        repairService.getOrders().catch(() => []),
      ]);
      setLocations(Array.isArray(locResult) ? locResult : []);
      setArchivedInstrumentLocations((Array.isArray(archivedLocResult) ? archivedLocResult : [])
        .filter(l => (l.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT'));
      setInstruments((Array.isArray(instResult) ? instResult : [])
        .filter(item => String(item.status || '').toLowerCase() !== 'scrapped'));
      setSpareParts(Array.isArray(spResult) ? spResult : []);
      setRepairOrders(Array.isArray(repResult) ? repResult : []);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải dữ liệu vị trí kho."));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAllTestInventory = async () => {
    const confirmed = window.confirm(
      'Xóa toàn bộ dữ liệu hàng hóa để test? Thao tác này sẽ xóa tất cả đàn, phụ kiện và linh kiện đang có trong hệ thống, nhưng giữ nguyên sơ đồ hàng/ô kho.'
    );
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
    loadData();
  }, []);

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
      return getPartStockContainers(liveLocation).map(c => {
        const rawWithdrawals = c.withdrawals || [];
        const totalPicked = rawWithdrawals.reduce((sum, w) => sum + (Number(w.quantity) || 0), 0);
        const totalReturned = rawWithdrawals.reduce((sum, w) => sum + (Number(w.returnedQuantity) || 0), 0);
        const totalNetUsed = rawWithdrawals.reduce((sum, w) => sum + (w.usedQuantity != null ? Number(w.usedQuantity) : Number(w.quantity)), 0);

        return {
          ...c,
          initialQty: c.receivedQuantity,
          remainingQty: c.quantity,
          consumedQty: totalNetUsed || Math.max(0, c.receivedQuantity - c.quantity),
          totalPicked,
          totalReturned,
          isDepleted: c.quantity <= 0,
          isManuallyDepleted: false,
          depletedAt: c.quantity <= 0 ? (rawWithdrawals.at(-1)?.returnedAt || rawWithdrawals.at(-1)?.issuedAt) : null,
          consumptions: rawWithdrawals.map(w => ({
            ...w,
            repairOrderId: w.repairOrderId,
            slipCode: `XK-LK-${w.repairOrderId}`,
            technician: w.technicianName,
            initialPickedQty: Number(w.quantity) || 0,
            usedQuantity: w.usedQuantity,
            returnedQuantity: Number(w.returnedQuantity) || 0,
            pickedQty: w.usedQuantity != null ? Number(w.usedQuantity) : Number(w.quantity),
            date: w.issuedAt,
            returnedAt: w.returnedAt,
            isDepleted: c.quantity <= 0,
          })),
        };
      });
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

      const totalConsumed = b.consumptions.reduce((sum, u) => sum + (Number(u.pickedQty) || 0), 0);
      const totalPicked = b.consumptions.reduce((sum, u) => sum + (Number(u.initialPickedQty ?? u.pickedQty) || 0), 0);
      const totalReturned = b.consumptions.reduce((sum, u) => sum + (Number(u.returnedQuantity) || 0), 0);
      const hasDepletedFlag = b.consumptions.some(u => u.isDepleted);
      const isDepleted = finalRemaining <= 0 || b.isManuallyDepleted || (hasDepletedFlag && finalRemaining <= 0);

      let depletedAt = b.manualDepletedAt;
      if (!depletedAt && isDepleted) {
        if (b.consumptions.length > 0) {
          depletedAt = b.consumptions[b.consumptions.length - 1].date;
        } else {
          depletedAt = b.receivedAt;
        }
      }

      return {
        boxId: b.boxId,
        receivingQuantityEntryId: b.receivingQuantityEntryId,
        containerName: b.containerName,
        boxCode: b.boxCode,
        receivingRecordId: b.receivingRecordId,
        receivingCode: b.receivingCode,
        itemName: b.itemName,
        receivedAt: b.receivedAt,
        initialQty: b.initialQty,
        consumedQty: isDepleted ? Math.max(b.initialQty, totalConsumed) : totalConsumed,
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

      const groupValue = activeTab === 'INSTRUMENT' ? getInstrumentRowName(loc) : loc.zone;
      const matchGroup = !selectedZoneFilter || groupValue === selectedZoneFilter;
      return matchSearch && matchGroup;
    });
  }, [currentLocations, searchTerm, selectedZoneFilter, activeTab]);

  // Distinct rows for instruments, distinct zones for spare parts.
  const availableGroups = useMemo(() => {
    const set = new Set();
    currentLocations.forEach(l => {
      const value = activeTab === 'INSTRUMENT' ? getInstrumentRowName(l) : l.zone;
      if (value) set.add(value);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  }, [currentLocations, activeTab]);

  const searchableGroups = useMemo(() => {
    const query = normalizeSearchText(groupFilterSearch.trim());
    if (!query) return availableGroups;
    return availableGroups.filter(group => normalizeSearchText(group).includes(query));
  }, [availableGroups, groupFilterSearch]);

  // Helpers to get items associated with a location
  const getInstrumentsAtLocation = (locId) => {
    return instruments.filter(i => Number(i.locationId) === Number(locId));
  };

  const getSparePartsAtLocation = (locId) => {
    const location = locations.find(l => Number(l.locationId) === Number(locId));
    const directParts = spareParts.filter(sp => Number(sp.locationId) === Number(locId));

    if (Array.isArray(location?.partStock) && location.partStock.length > 0) {
      const quantities = new Map();
      location.partStock.forEach(s => quantities.set(s.sparePartId, (quantities.get(s.sparePartId) || 0) + s.remainingQuantity));
      const fromPartStock = [...quantities].filter(([, quantity]) => quantity > 0).map(([id, quantity]) => ({
        ...spareParts.find(p => p.sparePartId === id), sparePartId: id, stockQuantity: quantity,
      }));
      const mergedMap = new Map();
      directParts.forEach(p => mergedMap.set(p.sparePartId, p));
      fromPartStock.forEach(p => mergedMap.set(p.sparePartId, p));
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

  const selectedLocationSpareParts = useMemo(() => {
    if (!selectedLocation) return [];
    return getSparePartsAtLocation(selectedLocation.locationId);
  }, [selectedLocation, spareParts]);

  // Containers (thùng hàng) placed on the selected location: all, active (chưa hết) and depleted (đã hết)
  const selectedLocationAllContainers = useMemo(() => {
    if (!selectedLocation || !Array.isArray(selectedLocation.containers)) return [];
    return getRackContainerDetails(selectedLocation.locationId, selectedLocation.containers);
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

  useEffect(() => {
    if (!isMapFullscreen) return undefined;

    const previousOverflow = document.body.style.overflow;
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !isModalOpen && !isEditOpen && !isCreateOpen) {
        setIsMapFullscreen(false);
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isMapFullscreen, isModalOpen, isEditOpen, isCreateOpen]);

  // KPI Calculations
  const instrumentKpis = useMemo(() => {
    const total = instrumentLocations.length;
    const occupied = instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
    const empty = total - occupied;
    const totalStored = instrumentLocations.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0);
    const rowsCount = new Set(instrumentLocations.map(getInstrumentRowName)).size;
    return { total, occupied, empty, totalStored, rowsCount };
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

  // Instrument layout: Row -> Cells. Legacy zone data is treated as a row name.
  const instrumentGroupedByRow = useMemo(() => {
    const map = {};
    filteredLocations.forEach(loc => {
      const rowKey = getInstrumentRowName(loc);
      if (!map[rowKey]) map[rowKey] = [];
      map[rowKey].push(loc);
    });
    Object.values(map).forEach(rowLocs => rowLocs.sort((a, b) => {
      if (isInstrumentRowPlaceholder(a)) return 1;
      if (isInstrumentRowPlaceholder(b)) return -1;

      // Display cells by their physical sequence, descending: 8-7, 6-5,
      // 4-3, 2-1. This remains stable when an older soft-deleted cell is restored.
      const aSequence = getInstrumentCellSequence(a);
      const bSequence = getInstrumentCellSequence(b);
      if (aSequence !== null && bSequence !== null && aSequence !== bSequence) {
        return bSequence - aSequence;
      }
      if (aSequence !== null && bSequence === null) return -1;
      if (aSequence === null && bSequence !== null) return 1;

      const labelDifference = (b.rack || b.locationCode || '').localeCompare(
        a.rack || a.locationCode || '',
        'vi',
        { numeric: true }
      );
      if (labelDifference !== 0) return labelDifference;

      return Number(b.locationId || 0) - Number(a.locationId || 0);
    }));
    // Keep the ordered entries as an array. Converting back to an object would
    // make JavaScript move integer-like keys ("10", "11"...) before "00"/"01".
    return Object.entries(map).sort(([rowA], [rowB]) =>
      rowA.localeCompare(rowB, 'vi', { numeric: true })
    );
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
    if (!historyModalRack || !Array.isArray(historyModalRack.containers)) return [];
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

  // Open modal with a specific type and optionally preselect an instrument row.
  const openCreateModal = (type = activeTab, options = {}) => {
    const { rowName = '', intent = 'CELL', zoneName = '', aisleName = '', rackName = '' } = options;
    const suggestedCell = type === 'INSTRUMENT' && intent === 'CELL' && rowName
      ? buildQuickCellPayloads(rowName, 1)[0]
      : null;
    const rackCells = type === 'SPARE_PART' && rackName
      ? sparePartLocations.filter(loc => (loc.zone || '') === zoneName && (loc.aisle || '') === aisleName && (loc.rack || '') === rackName)
      : [];
    const nextCellNumber = rackCells.length + 1;
    const cleanAisle = aisleName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const cleanRack = rackName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    const spareCellCode = intent === 'SP_CELL' ? `LK-A${cleanAisle}-R${cleanRack}-O${String(nextCellNumber).padStart(2, '0')}` : '';
    setError("");
    setForm({
      ...initialForm,
      locationType: type,
      zone: type === 'SPARE_PART' ? zoneName : '',
      aisle: type === 'INSTRUMENT' ? rowName : (type === 'SPARE_PART' ? aisleName : ''),
      rack: suggestedCell?.rack || (type === 'SPARE_PART' ? rackName : ''),
      locationCode: suggestedCell?.locationCode || spareCellCode,
      locationName: suggestedCell?.locationName || (spareCellCode ? `Ô ${String(nextCellNumber).padStart(2, '0')} - Kệ ${rackName}` : ''),
      description: suggestedCell?.description || '',
      restoreLocationId: suggestedCell?.restoreLocationId || null,
    });
    setCreateIntent(intent);
    if (intent === 'BULK') setBulkQuantity(5);
    setIsCreateOpen(true);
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

  // Auto-generate suggested location code and name when fields change for spare parts
  const handleFormChange = (field, value) => {
    const updated = { ...form, [field]: value };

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

    if (['aisle', 'rack'].includes(field)) {
      if (updated.locationType === 'SPARE_PART') {
        const cleanAisle = (updated.aisle || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const cleanRack = (updated.rack || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if (cleanAisle || cleanRack) {
          const parts = ['LK'];
          if (cleanAisle) parts.push(`A${cleanAisle}`);
          if (cleanRack) parts.push(`R${cleanRack}`);
          updated.locationCode = parts.join('-');
        }
        if (updated.rack && !updated.locationName) {
          updated.locationName = `Kệ ${updated.rack}${updated.aisle ? ` - ${updated.aisle}` : ''}`;
        }
      } else {
        const cleanRow = (updated.aisle || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        const cleanCell = (updated.rack || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
        if ((cleanRow || cleanCell) && !updated.restoreLocationId) {
          updated.locationCode = ['NC', cleanRow, cleanCell].filter(Boolean).join('-');
        }
        if (updated.rack && !updated.locationName) {
          updated.locationName = `Ô ${updated.rack}${updated.aisle ? ` - ${updated.aisle}` : ''}`;
        }
      }
    }
    setForm(updated);
  };

  // Submit Create Location
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    if (form.locationType === 'INSTRUMENT' && createIntent === 'ROW') {
      const rowName = form.aisle.trim();
      if (!rowName) {
        setError("Vui lòng nhập tên hàng cần tạo.");
        return;
      }

      const rowAlreadyExists = instrumentLayoutLocations.some(
        loc => getInstrumentRowName(loc).localeCompare(rowName, 'vi', { sensitivity: 'base' }) === 0
      );
      if (rowAlreadyExists) {
        setError(`Hàng "${rowName}" đã tồn tại.`);
        return;
      }

      const cleanRow = rowName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() || 'ROW';
      const locationCode = `ROW-${cleanRow}-${Date.now().toString(36).toUpperCase()}`.slice(0, 50);
      setLoading(true);
      try {
        // There is no separate row entity yet. Keep the empty row as an inactive,
        // specially-marked location so it survives reloads without becoming a real cell.
        const placeholder = await warehouseLocationService.create({
          locationCode,
          locationName: `Hàng ${rowName}`,
          description: INSTRUMENT_ROW_PLACEHOLDER,
          locationType: 'INSTRUMENT',
          zone: null,
          aisle: rowName,
          rack: null,
          quantityBox: null,
        });
        await warehouseLocationService.remove(placeholder.locationId);

        setSuccessMessage(`Đã tạo hàng "${rowName}". Bấm dấu + để thêm ô đầu tiên.`);
        setIsCreateOpen(false);
        setForm(initialForm);
        await loadData();
      } catch (cause) {
        await loadData();
        setError(apiErrorMessage(cause, "Không thể tạo hàng mới."));
      } finally {
        setLoading(false);
      }
      return;
    }

    if (form.locationType === 'INSTRUMENT' && createIntent === 'BULK') {
      const quantity = Number(bulkQuantity);
      if (!form.aisle.trim()) {
        setError("Vui lòng chọn hàng cần thêm ô.");
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
        setError("Số lượng thêm nhanh phải từ 1 đến 100 ô.");
        return;
      }

      const payloads = buildQuickCellPayloads(form.aisle, quantity);
      let createdCount = 0;
      setLoading(true);
      try {
        for (const payload of payloads) {
          const { restoreLocationId, locationCode, ...locationData } = payload;
          if (restoreLocationId) {
            await warehouseLocationService.update(restoreLocationId, {
              ...locationData,
              isActive: true,
            });
          } else {
            await warehouseLocationService.create({ locationCode, ...locationData });
          }
          createdCount += 1;
        }
        setSuccessMessage(`Đã thêm nhanh ${createdCount} ô vào hàng "${form.aisle}".`);
        setIsCreateOpen(false);
        setForm(initialForm);
        await loadData();
      } catch (cause) {
        await loadData();
        const detail = apiErrorMessage(cause, "Không thể hoàn tất thao tác thêm nhanh.");
        setError(createdCount > 0
          ? `Đã tạo ${createdCount}/${payloads.length} ô. ${detail}`
          : detail);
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
      if (form.locationType === 'SPARE_PART' && (!form.zone.trim() || !form.aisle.trim() || !form.rack.trim())) {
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
    setEditForm({
      locationId: loc.locationId,
      locationCode: loc.locationCode || '',
      locationName: loc.locationName || '',
      description: loc.description || '',
      locationType: (loc.locationType || 'INSTRUMENT').toUpperCase(),
      zone: loc.zone || '',
      aisle: (loc.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT'
        ? getInstrumentRowName(loc)
        : (loc.aisle || ''),
      rack: loc.rack || ((loc.locationType || 'INSTRUMENT').toUpperCase() === 'INSTRUMENT' ? loc.locationCode : ''),
      quantityBox: loc.quantityBox != null ? String(loc.quantityBox) : '',
    });
    closeLocationInspector();
    setIsEditOpen(true);
  };

  const handleEditChange = (field, value) => {
    setEditForm(prev => ({ ...prev, [field]: value }));
  };

  // Submit Edit Location
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      const isSp = editForm.locationType === 'SPARE_PART';
      if (isSp && !editForm.zone.trim()) {
        setError("Vui lòng nhập khu vực (Zone).");
        return;
      }
      if (!editForm.aisle.trim() || !editForm.rack.trim()) {
        setError(isSp
          ? "Vui lòng nhập đầy đủ Dãy (Aisle) và Kệ (Rack) cho vị trí linh kiện."
          : "Vui lòng nhập đầy đủ tên hàng và tên/số ô.");
        return;
      }

      const payload = {
        locationName: editForm.locationName.trim() || null,
        description: editForm.description.trim() || null,
        locationType: editForm.locationType,
        zone: isSp ? (editForm.zone.trim() || null) : null,
        aisle: editForm.aisle.trim() || null,
        rack: editForm.rack.trim() || null,
        quantityBox: isSp && editForm.quantityBox !== '' ? parseInt(editForm.quantityBox, 10) : null,
        isActive: true,
      };

      await warehouseLocationService.update(editForm.locationId, payload);
      setSuccessMessage(`Đã cập nhật thành công vị trí "${editForm.locationCode}".`);
      setIsEditOpen(false);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể cập nhật thông tin vị trí."));
    }
  };

  // Handle Delete Location
  const handleDeleteLocation = async (loc) => {
    if (!loc) return;
    const isInst = (loc.locationType || 'INSTRUMENT') === 'INSTRUMENT';
    const hasItems = isInst 
      ? getInstrumentsAtLocation(loc.locationId).length > 0
      : (getSparePartsAtLocation(loc.locationId).length > 0 || (Array.isArray(loc.containers) && loc.containers.length > 0));

    if (hasItems) {
      setError("");
      showToast(isInst
        ? `Không thể xóa ô "${loc.locationCode}" vì đang có đàn. Hãy chuyển đàn sang ô khác trước.`
        : `Không thể xóa vị trí "${loc.locationCode}" vì đang có hàng lưu trữ.`);
      return;
    }

    const confirmPrompt = isInst
      ? `Xóa ô "${loc.locationCode}"? Vị trí của ô vẫn được giữ trên sơ đồ để không làm các ô phía sau dồn lên.`
      : `Bạn có chắc chắn muốn xóa vị trí "${loc.locationCode}"?`;

    if (!window.confirm(confirmPrompt)) return;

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
    if (!window.confirm(`Xóa ${label} và ${uniqueLocations.length} ô vị trí bên trong? Dữ liệu sẽ được xóa mềm.`)) return;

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

  // A row is represented by all instrument cells sharing the same aisle value.
  const handleDeleteInstrumentRow = async (rowName, rowLocs) => {
    const rowCells = rowLocs.filter(loc => !isInstrumentRowPlaceholder(loc));
    const occupiedCount = rowCells.filter(loc => getInstrumentsAtLocation(loc.locationId).length > 0).length;
    if (occupiedCount > 0) {
      setError(`Không thể xóa hàng "${rowName}" vì còn ${occupiedCount} ô đang chứa đàn.`);
      return;
    }

    const warning = rowCells.length > 0
      ? `Xóa hàng "${rowName}" và toàn bộ ${rowCells.length} ô? Các hàng bên phải sẽ dồn sang trái.`
      : `Xóa hàng rỗng "${rowName}"? Các hàng bên phải sẽ dồn sang trái.`;

    if (!window.confirm(warning)) return;

    setError("");
    setLoading(true);
    try {
      await Promise.all(rowLocs.map(loc => warehouseLocationService.update(loc.locationId, {
        locationName: loc.locationName || null,
        description: loc.description || null,
        locationType: 'INSTRUMENT',
        zone: null,
        aisle: null,
        rack: null,
        quantityBox: null,
        isActive: false,
      })));
      const deletedIds = new Set(rowLocs.map(loc => loc.locationId));
      setLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      setArchivedInstrumentLocations(prev => prev.filter(loc => !deletedIds.has(loc.locationId)));
      if (deletedIds.has(selectedLocationId)) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(rowCells.length > 0
        ? `Đã xóa hàng "${rowName}" và ${rowCells.length} ô.`
        : `Đã xóa hàng rỗng "${rowName}".`);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, `Không thể xóa hàng "${rowName}".`));
    } finally {
      setLoading(false);
    }
  };

  const getAllLocationsInInstrumentRow = (rowName) => instrumentLayoutLocations.filter(
    loc => getInstrumentRowName(loc).localeCompare(rowName, 'vi', { sensitivity: 'base' }) === 0
  );

  const startBulkRowSelection = () => {
    setIsBulkRowSelecting(true);
    setSelectedRowNames(new Set());
    setBulkDeleteRow(null);
    setSelectedCellIds(new Set());
    setError("");
  };

  const cancelBulkRowSelection = () => {
    setIsBulkRowSelecting(false);
    setSelectedRowNames(new Set());
  };

  const toggleRowForBulkDelete = (rowName) => {
    const fullRowLocs = getAllLocationsInInstrumentRow(rowName);
    const occupiedCount = fullRowLocs.filter(
      loc => !isInstrumentRowPlaceholder(loc) && getInstrumentsAtLocation(loc.locationId).length > 0
    ).length;
    if (occupiedCount > 0) {
      showToast(`Không thể chọn hàng "${rowName}" vì còn ${occupiedCount} ô đang chứa đàn.`);
      return;
    }

    setSelectedRowNames(previous => {
      const next = new Set(previous);
      if (next.has(rowName)) next.delete(rowName);
      else next.add(rowName);
      return next;
    });
  };

  const handleBulkDeleteRows = async () => {
    const rowNames = Array.from(selectedRowNames);
    if (rowNames.length === 0) {
      showToast("Hãy chọn ít nhất một hàng cần xóa.");
      return;
    }

    const rows = rowNames.map(rowName => ({
      rowName,
      locations: getAllLocationsInInstrumentRow(rowName),
    }));
    const occupiedRow = rows.find(({ locations: rowLocs }) => rowLocs.some(
      loc => !isInstrumentRowPlaceholder(loc) && getInstrumentsAtLocation(loc.locationId).length > 0
    ));
    if (occupiedRow) {
      showToast(`Không thể xóa hàng "${occupiedRow.rowName}" vì vẫn còn đàn.`);
      return;
    }

    const allLocations = rows.flatMap(row => row.locations);
    const totalCells = allLocations.filter(loc => !isInstrumentRowPlaceholder(loc)).length;
    const warning = `Xóa ${rowNames.length} hàng đã chọn${totalCells > 0 ? ` cùng ${totalCells} ô` : ''}? Các hàng bên phải sẽ dồn sang trái.`;
    if (!window.confirm(warning)) return;

    setLoading(true);
    setError("");
    try {
      await Promise.all(allLocations.map(loc => warehouseLocationService.update(loc.locationId, {
        locationName: loc.locationName || null,
        description: loc.description || null,
        locationType: 'INSTRUMENT',
        zone: null,
        aisle: null,
        rack: null,
        quantityBox: null,
        isActive: false,
      })));

      const deletedIds = new Set(allLocations.map(loc => loc.locationId));
      setLocations(previous => previous.filter(loc => !deletedIds.has(loc.locationId)));
      setArchivedInstrumentLocations(previous => previous.filter(loc => !deletedIds.has(loc.locationId)));
      if (deletedIds.has(selectedLocationId)) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      cancelBulkRowSelection();
      await loadData();
      setSuccessMessage(`Đã xóa ${rowNames.length} hàng${totalCells > 0 ? ` và ${totalCells} ô` : ''}.`);
    } catch (cause) {
      await loadData();
      setError(apiErrorMessage(cause, "Không thể hoàn tất thao tác xóa nhiều hàng."));
    } finally {
      setLoading(false);
    }
  };

  const startBulkCellSelection = (rowName) => {
    setBulkDeleteRow(rowName);
    setSelectedCellIds(new Set());
    setError("");
  };

  const cancelBulkCellSelection = () => {
    setBulkDeleteRow(null);
    setSelectedCellIds(new Set());
  };

  const toggleCellForBulkDelete = (loc) => {
    if (getInstrumentsAtLocation(loc.locationId).length > 0) {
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

  const handleBulkDeleteCells = async (rowName, rowLocs) => {
    const selectedLocations = rowLocs.filter(
      loc => loc.isActive !== false && selectedCellIds.has(loc.locationId)
    );
    if (selectedLocations.length === 0) {
      showToast("Hãy chọn ít nhất một ô trống cần xóa.");
      return;
    }

    const occupiedLocation = selectedLocations.find(
      loc => getInstrumentsAtLocation(loc.locationId).length > 0
    );
    if (occupiedLocation) {
      showToast(`Không thể xóa ô "${occupiedLocation.locationCode}" vì đang có đàn.`);
      return;
    }

    if (!window.confirm(`Xóa ${selectedLocations.length} ô đã chọn trong hàng "${rowName}"?`)) return;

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
      setSuccessMessage(`Đã xóa ${deletedCount} ô trong hàng "${rowName}".`);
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
              <button
                type="button"
                className="wl-btn wl-btn-danger"
                onClick={handleDeleteAllTestInventory}
                disabled={loading}
                title="Nút tạm thời: xóa toàn bộ đàn, phụ kiện và linh kiện để test"
              >
                <Trash2 size={16} />
                Xóa Dữ Liệu Test
              </button>
              <button className="wl-btn wl-btn-outline" onClick={loadData} disabled={loading} title="Tải lại dữ liệu">
                <RefreshCw size={16} className={loading ? "wl-spin" : ""} />
                Làm Mới
              </button>
              {activeTab === 'INSTRUMENT' && (
                <button className="wl-btn wl-btn-outline" onClick={() => openCreateModal('INSTRUMENT', { intent: 'ROW' })}>
                  <Plus size={18} />
                  Thêm Hàng Mới
                </button>
              )}
              {activeTab === 'SPARE_PART' && (
                <button className="wl-btn wl-btn-accent" onClick={() => openCreateModal('SPARE_PART')}>
                  <Plus size={18} />
                  Thêm Kệ Lưu Trữ Linh Kiện
                </button>
              )}
            </div>
          </div>

          {/* Location Type Tab Switcher */}
          <div className="wl-tabs-container">
            <button 
              className={`wl-tab-item ${activeTab === 'INSTRUMENT' ? 'active' : ''}`}
              onClick={() => { setActiveTab('INSTRUMENT'); setSelectedLocationId(null); setSelectedZoneFilter(""); }}
            >
              <Music size={18} />
              <span>Vị Trí Lưu Trữ Nhạc Cụ (Theo Hàng & Ô)</span>
            </button>
            <button 
              className={`wl-tab-item ${activeTab === 'SPARE_PART' ? 'active' : ''}`}
              onClick={() => { setActiveTab('SPARE_PART'); setSelectedLocationId(null); setSelectedZoneFilter(""); }}
            >
              <Boxes size={18} />
              <span>Vị Trí Lưu Trữ Linh Kiện</span>
            </button>
          </div>

          {/* Main Layout Container */}
          <div className={`wl-map-container ${isMapFullscreen ? 'is-fullscreen' : ''}`}>
            {/* Filter & Subheader Bar */}
            <div className="wl-map-header">
              <div className="wl-map-title-wrapper">
                <div>
                  <div className="wl-map-title-inner">
                    <div className="wl-map-title-dot" />
                    {activeTab === 'INSTRUMENT' 
                      ? 'Sơ Đồ Vị Trí Nhạc Cụ (Hàng → Ô)'
                      : 'Sơ Đồ Kệ Lưu Trữ Linh Kiện (Zone → Dãy → Kệ)'}
                  </div>
                  <div className="wl-map-desc">
                    {activeTab === 'INSTRUMENT'
                      ? 'Kho nhạc cụ được chia thành từng hàng; mỗi hàng gồm nhiều ô lưu trữ.'
                      : 'Vị trí kho linh kiện được thiết lập đến cấp Kệ. Thùng hàng đi theo từng phiếu nhập kho và được xếp vào các kệ này.'}
                  </div>
                </div>
              </div>

              <div className="wl-filter-actions">
                <button
                  type="button"
                  className="wl-map-fullscreen-btn"
                  onClick={() => setIsMapFullscreen(current => !current)}
                  aria-pressed={isMapFullscreen}
                  title={isMapFullscreen ? 'Thu nhỏ sơ đồ' : 'Xem toàn bộ sơ đồ toàn màn hình'}
                >
                  {isMapFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                  <span>{isMapFullscreen ? 'Thu nhỏ' : 'Phóng to'}</span>
                </button>

                {activeTab === 'INSTRUMENT' && (isBulkRowSelecting ? (
                  <div className="wl-bulk-row-toolbar">
                    <button
                      type="button"
                      className="wl-bulk-row-delete-btn"
                      onClick={handleBulkDeleteRows}
                      disabled={selectedRowNames.size === 0 || loading}
                    >
                      <Trash2 size={15} />
                      <span>Xóa hàng đã chọn ({selectedRowNames.size})</span>
                    </button>
                    <button
                      type="button"
                      className="wl-bulk-row-cancel-btn"
                      onClick={cancelBulkRowSelection}
                      disabled={loading}
                    >
                      <X size={15} />
                      <span>Hủy chọn</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="wl-bulk-row-start-btn"
                    onClick={startBulkRowSelection}
                    disabled={loading || instrumentGroupedByRow.length === 0}
                    title="Chọn nhiều hàng để xóa cùng lúc"
                  >
                    <Trash2 size={15} />
                    <span>Chọn xóa hàng</span>
                  </button>
                ))}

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

                {availableGroups.length > 0 && (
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

                {(searchTerm || selectedZoneFilter) && (
                  <button
                    type="button"
                    className="wl-clear-filters-btn"
                    onClick={() => {
                      setSearchTerm("");
                      setSelectedZoneFilter("");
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
                </div>
              </div>
            </div>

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
                  /* ===== INSTRUMENT VIEW: ROW -> CELLS ===== */
                  <div
                    className={`wl-instrument-zones-list ${isMapPanning ? 'is-panning' : ''}`}
                    onPointerDown={handleMapPointerDown}
                    onPointerMove={handleMapPointerMove}
                    onPointerUp={finishMapPan}
                    onPointerCancel={finishMapPan}
                    onClickCapture={handleMapClickCapture}
                    title="Giữ chuột và kéo để di chuyển sơ đồ theo chiều ngang hoặc dọc"
                  >
                    {instrumentGroupedByRow.map(([rowName, rowLocs]) => {
                      const fullRowLocs = getAllLocationsInInstrumentRow(rowName);
                      const cellLocs = rowLocs.filter(loc => !isInstrumentRowPlaceholder(loc));
                      const activeRowLocs = cellLocs.filter(l => l.isActive !== false);
                      const rowOccupied = activeRowLocs.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
                      const rowHasOccupiedCells = fullRowLocs.some(
                        loc => !isInstrumentRowPlaceholder(loc) && getInstrumentsAtLocation(loc.locationId).length > 0
                      );
                      const isRowMarkedForDelete = selectedRowNames.has(rowName);
                      const isBulkSelecting = bulkDeleteRow === rowName;
                      const selectedInRowCount = activeRowLocs.filter(
                        loc => selectedCellIds.has(loc.locationId)
                      ).length;
                      // With an odd number of cells, keep the newest cell alone at the
                      // top-right. The empty top-left position preserves all older pairs.
                      const rowLayoutItems = cellLocs.length % 2 === 1
                        ? [null, cellLocs[0], ...cellLocs.slice(1)]
                        : cellLocs;
                      return (
                        <div
                          key={rowName}
                          className={`wl-zone-card wl-instrument-row-card ${isBulkRowSelecting ? 'row-selection-mode' : ''} ${isRowMarkedForDelete ? 'row-marked-for-delete' : ''} ${isBulkRowSelecting && rowHasOccupiedCells ? 'row-not-deletable' : ''}`}
                        >
                          <div className="wl-zone-header">
                            <div className="wl-zone-title-area">
                              {isBulkRowSelecting && (
                                <button
                                  type="button"
                                  className={`wl-row-select-checkbox ${isRowMarkedForDelete ? 'checked' : ''} ${rowHasOccupiedCells ? 'disabled' : ''}`}
                                  onClick={() => toggleRowForBulkDelete(rowName)}
                                  aria-label={isRowMarkedForDelete ? `Bỏ chọn hàng ${rowName}` : `Chọn hàng ${rowName} để xóa`}
                                  aria-pressed={isRowMarkedForDelete}
                                  aria-disabled={rowHasOccupiedCells}
                                  title={rowHasOccupiedCells ? `Hàng ${rowName} đang có đàn nên không thể xóa` : `Chọn hàng ${rowName}`}
                                >
                                  {isRowMarkedForDelete ? '✓' : ''}
                                </button>
                              )}
                              <span className="wl-zone-tag wl-row-tag">HÀNG</span>
                              <h3 className="wl-zone-heading">{rowName}</h3>
                            </div>
                            <div className="wl-zone-meta">
                              <span className="wl-zone-stat">
                                Có đàn: <strong>{rowOccupied} / {activeRowLocs.length}</strong>
                              </span>
                              <span className="wl-zone-badge-count">
                                {activeRowLocs.length} ô
                              </span>
                              {isBulkRowSelecting ? (
                                <span className={`wl-row-selection-status ${rowHasOccupiedCells ? 'blocked' : isRowMarkedForDelete ? 'selected' : ''}`}>
                                  {rowHasOccupiedCells
                                    ? 'Đang có đàn'
                                    : isRowMarkedForDelete ? 'Đã chọn hàng' : 'Có thể chọn'}
                                </span>
                              ) : isBulkSelecting ? (
                                <>
                                  <button
                                    type="button"
                                    className="wl-row-action wl-row-delete-selected"
                                    onClick={() => handleBulkDeleteCells(rowName, cellLocs)}
                                    disabled={selectedInRowCount === 0 || loading}
                                  >
                                    <Trash2 size={14} /> Xóa đã chọn ({selectedInRowCount})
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
                                    className="wl-row-action wl-row-add-cell"
                                    onClick={() => openCreateModal('INSTRUMENT', { rowName })}
                                  >
                                    <Plus size={14} /> Thêm ô
                                  </button>
                                  <button
                                    type="button"
                                    className="wl-row-action wl-row-quick-add"
                                    onClick={() => openCreateModal('INSTRUMENT', { rowName, intent: 'BULK' })}
                                    title={`Thêm nhanh nhiều ô vào hàng ${rowName}`}
                                  >
                                    <Grid size={14} /> Thêm nhanh
                                  </button>
                                  <button
                                    type="button"
                                    className="wl-row-action wl-row-select-delete"
                                    onClick={() => startBulkCellSelection(rowName)}
                                    disabled={activeRowLocs.length === 0 || loading}
                                  >
                                    <Trash2 size={14} /> Chọn xóa
                                  </button>
                                  <button
                                    type="button"
                                    className="wl-row-action wl-row-delete"
                                    onClick={() => handleDeleteInstrumentRow(rowName, rowLocs)}
                                    disabled={loading}
                                    title={`Xóa hàng ${rowName}`}
                                  >
                                    <Trash2 size={14} /> Xóa hàng
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="wl-piano-grid">
                            {cellLocs.length === 0 ? (
                              <button
                                type="button"
                                className="wl-add-first-cell-placeholder"
                                onClick={() => isBulkRowSelecting
                                  ? toggleRowForBulkDelete(rowName)
                                  : openCreateModal('INSTRUMENT', { rowName })}
                                title={isBulkRowSelecting
                                  ? `Chọn hàng ${rowName} để xóa`
                                  : `Thêm ô đầu tiên vào hàng ${rowName}`}
                              >
                                <Plus size={24} />
                                <span>Thêm ô đầu tiên</span>
                              </button>
                            ) : rowLayoutItems.map((loc, layoutIndex) => {
                              if (!loc) {
                                return (
                                  <div
                                    key={`${rowName}-top-left-spacer-${layoutIndex}`}
                                    className="wl-piano-slot-spacer"
                                    aria-hidden="true"
                                  />
                                );
                              }

                              if (loc.isActive === false) {
                                return (
                                  <div
                                    key={loc.locationId}
                                    className="wl-piano-slot-spacer wl-deleted-position-spacer"
                                    aria-hidden="true"
                                  />
                                );
                              }

                              const items = getInstrumentsAtLocation(loc.locationId);
                              const isOccupied = items.length > 0;
                              const isSelected = selectedLocationId === loc.locationId;
                              const isMarkedForDelete = selectedCellIds.has(loc.locationId);

                              return (
                                <div
                                  key={loc.locationId}
                                  className={`wl-piano-slot ${isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''} ${isBulkSelecting ? 'bulk-select-mode' : ''} ${isMarkedForDelete ? 'marked-for-delete' : ''} ${isBulkSelecting && isOccupied ? 'not-deletable' : ''}`}
                                  onClick={() => isBulkRowSelecting
                                    ? toggleRowForBulkDelete(rowName)
                                    : isBulkSelecting
                                      ? toggleCellForBulkDelete(loc)
                                      : handleSelectLocation(loc.locationId)}
                                  title={isBulkRowSelecting
                                    ? (rowHasOccupiedCells ? `Hàng ${rowName} đang có đàn nên không thể xóa` : `Chọn hàng ${rowName} để xóa`)
                                    : isBulkSelecting
                                      ? (isOccupied ? `${loc.locationCode}: Không thể chọn vì đang có đàn` : `${loc.locationCode}: Chọn để xóa`)
                                    : `${loc.locationCode}: ${isOccupied ? 'Đang có 1 đàn' : 'Còn trống'}`}
                                >
                                  {isBulkSelecting && (
                                    <span className={`wl-cell-select-box ${isMarkedForDelete ? 'checked' : ''} ${isOccupied ? 'disabled' : ''}`}>
                                      {isMarkedForDelete ? '✓' : ''}
                                    </span>
                                  )}
                                  <div className="wl-piano-slot-code">{loc.locationCode}</div>
                                  <div className="wl-piano-slot-cell">Ô {loc.rack || loc.locationCode}</div>
                                  <div className="wl-piano-slot-icon">
                                    <Music size={20} />
                                  </div>
                                  <div className="wl-piano-slot-status">
                                    {isOccupied ? (
                                      <span className="wl-status-pill occupied">
                                        {items[0]?.inventoryNumber || '1 đàn'}
                                      </span>
                                    ) : (
                                      <span className="wl-status-pill empty">Còn trống</span>
                                    )}
                                  </div>
                                  {loc.locationName && (
                                    <div className="wl-piano-slot-name" title={loc.locationName}>
                                      {loc.locationName}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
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
                            <span className="wl-sp-zone-subtitle">Khu vực lưu trữ phụ tùng & linh kiện</span>
                            <button type="button" className="wl-sp-add-btn" onClick={() => openCreateModal('SPARE_PART', { intent: 'SP_AISLE', zoneName })}>
                              <Plus size={14} /> Thêm Dãy
                            </button>
                            <button type="button" className="wl-sp-add-btn danger" onClick={() => handleDeleteSparePartGroup(`Zone "${zoneName}"`, Object.values(aisles).flat())}>
                              <Trash2 size={14} /> Xóa Zone
                            </button>
                          </div>
                        </div>

                        {/* Aisles inside Zone */}
                        <div className="wl-sp-aisles-container">
                          {Object.entries(aisles).map(([aisleName, rackLocs]) => (
                            <div key={aisleName} className="wl-sp-aisle-block">
                              <div className="wl-sp-aisle-header">
                                <div className="wl-aisle-badge">
                                  <span>DÃY (AISLE)</span>
                                  <strong>{aisleName}</strong>
                                </div>
                                <div className="wl-sp-hierarchy-actions">
                                  <span className="wl-aisle-racks-count">{rackLocs.length} Kệ</span>
                                  <button type="button" className="wl-sp-add-btn compact" onClick={() => openCreateModal('SPARE_PART', { intent: 'SP_RACK', zoneName, aisleName })}>
                                    <Plus size={13} /> Thêm Kệ
                                  </button>
                                  <button type="button" className="wl-sp-add-btn compact danger" onClick={() => handleDeleteSparePartGroup(`Dãy "${aisleName}"`, rackLocs)}>
                                    <Trash2 size={13} /> Xóa Dãy
                                  </button>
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
                                          <span>Kệ: <strong>{rackLoc.rack || rackLoc.locationCode}</strong></span>
                                        </div>
                                        <div className="wl-rack-header-actions">
                                          <button
                                            type="button"
                                            className="wl-rack-add-cell-btn"
                                            title="Thêm ô vào kệ này"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openCreateModal('SPARE_PART', { intent: 'SP_CELL', zoneName, aisleName, rackName: rackLoc.rack || rackLoc.locationCode });
                                            }}
                                          >
                                            <Plus size={12} /> Thêm Ô
                                          </button>
                                          <button
                                            type="button"
                                            className="wl-rack-add-cell-btn danger"
                                            title="Xóa toàn bộ kệ này"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              const sameRackLocations = rackLocs.filter(loc => (loc.rack || loc.locationCode) === (rackLoc.rack || rackLoc.locationCode));
                                              handleDeleteSparePartGroup(`Kệ "${rackLoc.rack || rackLoc.locationCode}"`, sameRackLocations);
                                            }}
                                          >
                                            <Trash2 size={12} /> Xóa Kệ
                                          </button>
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
                                          <span className="wl-rack-code-badge">{rackLoc.locationCode}</span>
                                          <span className="wl-rack-loc-name" title={rackLoc.locationName}>
                                            {rackLoc.locationName || 'Kệ lưu trữ'}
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
                                                  title={`Thùng ${c.boxCode || c.containerName} (Còn ${c.remainingQty} cái) - Nhấp để xem lịch sử`}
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
                                          <button
                                            type="button"
                                            className="wl-delete-cell-btn"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              handleDeleteLocation(rackLoc);
                                            }}
                                          >
                                            <Trash2 size={12} /> Xóa Ô {rackLoc.locationCode}
                                          </button>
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
                            ) : (
                              <><Music size={18} /> Chi Tiết Vị Trí Nhạc Cụ</>
                            )}
                          </div>
                          <span className={`wl-inspector-status ${
                            selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'occupied' : 'empty')
                              : (selectedLocationInstruments.length > 0 ? 'occupied' : 'empty')
                          }`}>
                            {selectedLocation.locationType === 'SPARE_PART'
                              ? ((selectedLocationSpareParts.length > 0 || selectedLocationContainers.length > 0) ? 'Đang chứa hàng' : 'Kệ trống')
                              : (selectedLocationInstruments.length > 0 ? 'Có đàn' : 'Còn trống')}
                          </span>
                        </div>

                        {/* Hierarchical breadcrumb for Spare Parts */}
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
                            <span className="wl-bc-item">Hàng {getInstrumentRowName(selectedLocation)}</span>
                            <ChevronRight size={12} />
                            <span className="wl-bc-highlight">Ô {selectedLocation.rack || selectedLocation.locationCode}</span>
                          </div>
                        )}

                        <div className="wl-detail-list">
                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mã vị trí (LocationCode):</span>
                            <span className="wl-detail-value">{selectedLocation.locationCode}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Tên vị trí:</span>
                            <span className="wl-detail-value">{selectedLocation.locationName || "—"}</span>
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
                                <span className="wl-detail-label">Hàng:</span>
                                <span className="wl-detail-value">{getInstrumentRowName(selectedLocation)}</span>
                              </div>
                              <div className="wl-detail-row">
                                <span className="wl-detail-label">Ô:</span>
                                <span className="wl-detail-value">{selectedLocation.rack || selectedLocation.locationCode}</span>
                              </div>
                            </>
                          )}

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mô tả:</span>
                            <span className="wl-detail-value">{selectedLocation.description || "—"}</span>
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
                        ) : (
                          /* Instrument stored items */
                          <div className="wl-inspector-items-section">
                            <h4 className="wl-items-section-title">
                              Nhạc cụ tại vị trí ({selectedLocationInstruments.length})
                            </h4>
                            {selectedLocationInstruments.length === 0 ? (
                              <p className="wl-empty-items-text">
                                Vị trí ô này đang còn trống. Sẵn sàng tiếp nhận đàn lưu kho.
                              </p>
                            ) : (
                              <div className="wl-inspector-inst-list">
                                {selectedLocationInstruments.map(inst => (
                                  <div key={inst.instrumentId} className="wl-inst-mini-card">
                                    <div className="wl-inst-mini-code">{inst.inventoryNumber}</div>
                                    <div className="wl-inst-mini-name">{inst.instrumentName || inst.modelName || "Piano"}</div>
                                    {inst.serialNumber && (
                                      <div className="wl-inst-mini-serial">Serial: {inst.serialNumber}</div>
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
                          <button 
                            type="button"
                            className="wl-btn wl-btn-danger wl-btn-full"
                            onClick={() => handleDeleteLocation(selectedLocation)}
                          >
                            <Trash2 size={16} /> Xóa Vị Trí Này
                          </button>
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
                      <span className="wl-stat-label">Ô Nhạc cụ ({instrumentKpis.rowsCount} hàng)</span>
                      <span className="wl-stat-val">
                        {instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length} / {instrumentLocations.length}
                      </span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div 
                        className="wl-stat-bar-fill-1" 
                        style={{ 
                          width: instrumentLocations.length 
                            ? `${(instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length / instrumentLocations.length) * 100}%` 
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
          </div>
        </div>
      </main>

      {/* Modal: Thiết Lập Vị Trí Mới */}
      {isCreateOpen && (
        <div className="im-modal-overlay wl-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleCreateSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                {form.locationType === 'INSTRUMENT'
                  ? (createIntent === 'ROW'
                    ? 'Thêm Hàng Nhạc Cụ Mới'
                    : createIntent === 'BULK' ? 'Thêm Nhanh Ô Nhạc Cụ' : 'Thêm Ô Nhạc Cụ')
                  : createIntent === 'SP_AISLE' ? 'Thêm Dãy Linh Kiện'
                    : createIntent === 'SP_RACK' ? 'Thêm Kệ Linh Kiện'
                    : createIntent === 'SP_CELL' ? 'Thêm Ô Linh Kiện'
                    : 'Thiết Lập Kệ Linh Kiện Mới'}
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setIsCreateOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Switcher */}
              {!['BULK', 'ROW'].includes(createIntent) && (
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
                        <strong>Vị trí Nhạc cụ</strong>
                        <span>Sắp xếp theo Hàng → Ô</span>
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
                        <strong>Kệ Linh kiện (Rack)</strong>
                        <span>Sắp xếp theo Zone → Dãy → Kệ</span>
                      </div>
                    </div>
                  </label>
                </div>
                </div>
              )}

              {/* Conditional Fields: Nhạc cụ vs Linh kiện */}
              {form.locationType === 'INSTRUMENT' ? (
                /* === INSTRUMENT: ROW + CELL === */
                createIntent === 'ROW' ? (
                  <>
                    <div className="wl-notice-box">
                      Hàng mới sẽ được tạo rỗng, chưa có ô lưu trữ. Sau khi tạo, bấm vào ô dấu <strong>+</strong> để thêm ô đầu tiên.
                    </div>
                    <div className="im-form-group">
                      <label>Tên hàng <span className="wl-required">*</span></label>
                      <input
                        required
                        autoFocus
                        className="im-input"
                        value={form.aisle}
                        onChange={(e) => handleFormChange('aisle', e.target.value)}
                        placeholder="VD: A, 01, C..."
                      />
                    </div>
                  </>
                ) : createIntent === 'BULK' ? (
                  <>
                    <div className="wl-notice-box">
                      Nhập số lượng cần tạo. Mã ô sẽ tự động tiếp tục từ số lớn nhất trong hàng và không tạo trùng mã cũ.
                    </div>

                    <div className="im-form-row">
                      <div className="im-form-group">
                        <label>Hàng được thêm</label>
                        <input
                          className="im-input"
                          value={form.aisle}
                          readOnly
                        />
                      </div>
                      <div className="im-form-group">
                        <label>Số lượng ô <span className="wl-required">*</span></label>
                        <input
                          required
                          autoFocus
                          type="number"
                          min="1"
                          max="100"
                          step="1"
                          className="im-input"
                          value={bulkQuantity}
                          onChange={(e) => setBulkQuantity(e.target.value)}
                        />
                        <span className="wl-form-hint">Có thể tạo nhanh từ 1 đến 100 ô mỗi lần.</span>
                      </div>
                    </div>

                    {form.aisle && Number.isInteger(Number(bulkQuantity)) && Number(bulkQuantity) > 0 && (
                      <div className="wl-quick-preview">
                        <span>Mã sẽ tạo:</span>
                        <div className="wl-quick-preview-codes">
                          {buildQuickCellPayloads(form.aisle, Math.min(Number(bulkQuantity), 100))
                            .slice(0, 10)
                            .map(payload => (
                              <code key={payload.locationCode}>{payload.locationCode}</code>
                            ))}
                          {Number(bulkQuantity) > 10 && <small>+{Number(bulkQuantity) - 10} ô khác</small>}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                <>
                  <div className="wl-notice-box">
                    {form.restoreLocationId
                      ? <>Ưu tiên ô đã xóa: hệ thống sẽ kích hoạt lại ô <strong>{form.locationCode}</strong> tại đúng vị trí cũ.</>
                      : <>Chọn hàng hiện có hoặc nhập tên hàng mới, sau đó khai báo ô cần thêm.</>}
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Tên hàng <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.aisle}
                        onChange={(e) => handleFormChange('aisle', e.target.value)}
                        placeholder="VD: Hàng A, Hàng 1..."
                        list="existing-instrument-rows"
                      />
                      <datalist id="existing-instrument-rows">
                        {availableGroups.map(row => <option key={row} value={row} />)}
                      </datalist>
                    </div>
                    <div className="im-form-group">
                      <label>Tên / số ô <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.rack}
                        onChange={(e) => handleFormChange('rack', e.target.value)}
                        placeholder="VD: 01, A01, Ô 1..."
                      />
                      {createIntent === 'CELL' && (
                        <span className="wl-form-hint">Tự động lấy số tiếp theo của hàng; có thể chỉnh sửa thủ công.</span>
                      )}
                    </div>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Mã ô vị trí <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: NC-A-01"
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Tên hiển thị của ô</label>
                      <input
                        className="im-input"
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Ô 01 - Hàng A"
                      />
                    </div>
                  </div>
                </>
                )
              ) : (
                /* === SPARE PART: ZONE + AISLE + RACK (NO BOXCODE) === */
                <>
                  <div className="im-form-group">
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
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Dãy (Aisle) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.aisle}
                        onChange={(e) => handleFormChange('aisle', e.target.value)}
                        placeholder="VD: Dãy 1, Dãy A, D01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.rack}
                        onChange={(e) => handleFormChange('rack', e.target.value)}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                    </div>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Mã vị trí / Mã kệ <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: LK-A1-K1"
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Tên kệ lưu trữ</label>
                      <input
                        className="im-input"
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Kệ 1 - Dãy 1"
                      />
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

                  <div className="wl-notice-box">
                    💡 <strong>Lưu ý:</strong> Vị trí lưu trữ linh kiện chỉ quản lý đến cấp <strong>Kệ</strong>. Các thùng chứa linh kiện sẽ đi theo phiếu nhập kho và được xếp vào kệ này khi làm thủ tục nhập kho.
                  </div>
                </>
              )}

              {!['BULK', 'ROW'].includes(createIntent) && (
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
                {loading && createIntent === 'ROW'
                  ? 'Đang tạo hàng...'
                  : loading && createIntent === 'BULK'
                    ? 'Đang tạo các ô...'
                  : form.locationType === 'INSTRUMENT'
                  ? (createIntent === 'ROW'
                    ? 'Tạo Hàng Rỗng'
                    : createIntent === 'BULK' ? `Tạo Nhanh ${bulkQuantity || 0} Ô` : 'Thêm Ô')
                  : 'Lưu Vị Trí'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Chỉnh Sửa Thông Tin Vị Trí */}
      {isEditOpen && (
        <div className="im-modal-overlay wl-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleEditSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                Chỉnh Sửa Vị Trí: {editForm.locationCode}
              </h3>
              <button type="button" className="im-close-btn" onClick={() => setIsEditOpen(false)}>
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
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Phân loại theo Hàng → Ô</span>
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
                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Tên hàng <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.aisle}
                        onChange={(e) => handleEditChange('aisle', e.target.value)}
                        placeholder="VD: Hàng A, Hàng 1..."
                        list="existing-edit-instrument-rows"
                      />
                      <datalist id="existing-edit-instrument-rows">
                        {availableGroups.map(row => <option key={row} value={row} />)}
                      </datalist>
                    </div>
                    <div className="im-form-group">
                      <label>Tên / số ô <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.rack}
                        onChange={(e) => handleEditChange('rack', e.target.value)}
                        placeholder="VD: 01, A01, Ô 1..."
                      />
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label>Tên ô vị trí</label>
                    <input
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Ô 01 - Hàng A"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={editForm.zone}
                      onChange={(e) => handleEditChange('zone', e.target.value)}
                      placeholder="VD: Khu vực LK A, Khu LK Phụ kiện..."
                      list="existing-sp-zones"
                    />
                    <datalist id="existing-sp-zones">
                      {availableGroups.map(z => <option key={z} value={z} />)}
                    </datalist>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Dãy (Aisle) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.aisle}
                        onChange={(e) => handleEditChange('aisle', e.target.value)}
                        placeholder="VD: Dãy 1, Dãy A, D01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Kệ (Rack) <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={editForm.rack}
                        onChange={(e) => handleEditChange('rack', e.target.value)}
                        placeholder="VD: Kệ 1, Kệ A, K01..."
                      />
                    </div>
                  </div>

                  <div className="im-form-group">
                    <label>Tên kệ lưu trữ</label>
                    <input
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Kệ 1 - Dãy 1"
                    />
                  </div>

                  <div className="im-form-group">
                    <label>Sức chứa thùng tối đa (QuantityBox)</label>
                    <input
                      type="number"
                      min="0"
                      className="im-input"
                      value={editForm.quantityBox}
                      onChange={(e) => handleEditChange('quantityBox', e.target.value)}
                      placeholder="VD: 15, 20, 30... (để trống nếu không giới hạn)"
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
                  onChange={(e) => handleEditChange('description', e.target.value)}
                  placeholder="Ghi chú về kích thước hoặc loại hàng hóa lưu trữ..."
                />
              </div>
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setIsEditOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary">
                Lưu Thay Đổi
              </button>
            </div>
          </form>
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
                    Kệ: <strong>{historyModalRack.rack || historyModalRack.locationCode}</strong> • Dãy: <strong>{historyModalRack.aisle || '—'}</strong> • Zone: <strong>{historyModalRack.zone || '—'}</strong> • Mã: <code>{historyModalRack.locationCode}</code>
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
                    Đã dùng {modalTotalConsumed} cái{modalTotalReturned > 0 ? ` • Hoàn lại +${modalTotalReturned} cái` : ''}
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
                              🟢 ĐANG CHỨA ({c.remainingQty} cái)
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
                          <strong>{c.initialQty} cái</strong>
                        </div>
                        <div>
                          <span>Đã xuất (KTV lấy):</span>
                          <strong style={{ color: '#d97706' }}>{c.totalPicked || (c.consumedQty + (c.totalReturned || 0))} cái</strong>
                        </div>
                        <div>
                          <span>Hoàn lại thùng:</span>
                          <strong style={{ color: '#059669' }}>+{c.totalReturned || 0} cái</strong>
                        </div>
                        <div>
                          <span>Thực dùng:</span>
                          <strong style={{ color: '#dc2626' }}>{c.consumedQty} cái</strong>
                        </div>
                        <div>
                          <span>Tồn hiện tại:</span>
                          <strong style={{ color: c.remainingQty > 0 ? '#059669' : '#64748b' }}>
                            {c.remainingQty} cái
                          </strong>
                        </div>
                      </div>

                      {/* Progress bar */}
                      <div className="wl-hic-progress-wrap">
                        <div className="wl-hic-progress-bar">
                          <div 
                            className={`wl-hic-progress-fill ${c.isDepleted ? 'full' : ''}`}
                            style={{ 
                              width: c.initialQty > 0 
                                ? `${Math.min(100, Math.round((c.consumedQty / c.initialQty) * 100))}%` 
                                : '100%' 
                            }} 
                          />
                        </div>
                        <span className="wl-hic-progress-text">
                          Đã dùng {c.initialQty > 0 ? Math.round((c.consumedQty / c.initialQty) * 100) : 100}%
                        </span>
                      </div>

                      {/* Timeline: Vào, Lấy, Hoàn & Hết */}
                      <div className="wl-hic-timeline">
                        <div className="wl-hic-timeline-item in">
                          <div className="wl-ht-dot in" />
                          <div className="wl-ht-content">
                            <div className="wl-ht-time">
                              📥 <strong>VÀO KỆ:</strong> {c.receivedAt ? new Date(c.receivedAt).toLocaleString('vi-VN') : 'Khi nhập kho'}
                            </div>
                            <div className="wl-ht-desc">
                              Nhập <strong>{c.initialQty} cái</strong> {c.itemName} từ phiếu nhập <code>{c.receivingCode || '—'}</code>.
                            </div>
                          </div>
                        </div>

                        {c.consumptions && c.consumptions.map((u, uIdx) => {
                          const initialQty = u.initialPickedQty ?? u.quantity ?? u.pickedQty;
                          const hasFinalized = u.usedQuantity != null;
                          const usedQty = hasFinalized ? Number(u.usedQuantity) : null;
                          const returnedQty = Number(u.returnedQuantity) || 0;

                          return (
                            <React.Fragment key={uIdx}>
                              {/* Lần 1: KTV xác nhận lấy linh kiện */}
                              <div className="wl-hic-timeline-item out">
                                <div className="wl-ht-dot out" />
                                <div className="wl-ht-content">
                                  <div className="wl-ht-time">
                                    📤 <strong>XUẤT KHO / KTV XÁC NHẬN LẤY:</strong> {u.date ? new Date(u.date).toLocaleString('vi-VN') : '—'}
                                  </div>
                                  <div className="wl-ht-desc">
                                    Kỹ thuật viên <strong>{u.technician}</strong> đã xác nhận lấy <strong>{initialQty} cái</strong> cho Đơn sửa chữa <strong>#{u.repairOrderId}</strong> {u.slipCode ? <code>({u.slipCode})</code> : ''}.
                                    {!hasFinalized && (
                                      <span className="wl-ht-pill pending">⏳ Đang sửa chữa (chưa chốt thực dùng)</span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Lần 2: Hoàn linh kiện thừa về thùng (nếu có hoàn trả > 0) */}
                              {hasFinalized && returnedQty > 0 && (
                                <div className="wl-hic-timeline-item return">
                                  <div className="wl-ht-dot return" />
                                  <div className="wl-ht-content">
                                    <div className="wl-ht-time">
                                      ↩️ <strong>HOÀN LINH KIỆN THỪA VỀ THÙNG:</strong> {u.returnedAt ? new Date(u.returnedAt).toLocaleString('vi-VN') : (u.date ? new Date(u.date).toLocaleString('vi-VN') : '—')}
                                    </div>
                                    <div className="wl-ht-desc">
                                      Kỹ thuật viên <strong>{u.technician}</strong> hoàn trả <strong style={{ color: '#059669' }}>+{returnedQty} cái</strong> linh kiện thừa vào thùng (Đơn sửa chữa <strong>#{u.repairOrderId}</strong> chốt thực tế dùng <strong>{usedQty} cái</strong> / {initialQty} cái đã lấy).
                                      <span className="wl-ht-pill return">+{returnedQty} cái hoàn kho</span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Lần 2 (trường hợp dùng hết trọn vẹn, không có linh kiện thừa) */}
                              {hasFinalized && returnedQty === 0 && (
                                <div className="wl-hic-timeline-item finalized">
                                  <div className="wl-ht-dot finalized" />
                                  <div className="wl-ht-content">
                                    <div className="wl-ht-time">
                                      ✅ <strong>CHỐT TIÊU HAO TOÀN BỘ:</strong> {u.returnedAt ? new Date(u.returnedAt).toLocaleString('vi-VN') : (u.date ? new Date(u.date).toLocaleString('vi-VN') : '—')}
                                    </div>
                                    <div className="wl-ht-desc">
                                      Kỹ thuật viên <strong>{u.technician}</strong> đã sử dụng toàn bộ <strong>{usedQty} cái</strong> cho Đơn sửa chữa <strong>#{u.repairOrderId}</strong>. Không có linh kiện thừa hoàn lại.
                                      <span className="wl-ht-pill finalized">Đã dùng hết 100%</span>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </React.Fragment>
                          );
                        })}

                        {c.isDepleted && (
                          <div className="wl-hic-timeline-item depleted">
                            <div className="wl-ht-dot depleted" />
                            <div className="wl-ht-content">
                              <div className="wl-ht-time" style={{ color: '#dc2626' }}>
                                🏁 <strong>HẾT LINH KIỆN:</strong> {c.depletedAt ? new Date(c.depletedAt).toLocaleString('vi-VN') : 'Đã xuất hết'}
                              </div>
                              <div className="wl-ht-desc text-muted">
                                Thùng đã hết sạch linh kiện (0 cái). Đã tự động xóa/ẩn khỏi sơ đồ kệ hiển thị.
                              </div>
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
    </div>
  );
}

