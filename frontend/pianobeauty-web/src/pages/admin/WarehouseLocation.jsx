import React, { useState, useEffect, useMemo, useCallback } from 'react';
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
  AlertCircle, X, ChevronRight, RefreshCw,
  FolderTree, Grid, Calendar, FileText,
  History, Archive
} from "lucide-react";
import "./WarehouseLocation.css";

export default function WarehouseLocation() {
  const [activeTab, setActiveTab] = useState(() => new URLSearchParams(window.location.search).get('tab') === 'SPARE_PART' ? 'SPARE_PART' : 'INSTRUMENT');
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [repairOrders, setRepairOrders] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState(() => Number(new URLSearchParams(window.location.search).get('locationId')) || null);
  const [isModalOpen, setIsModalOpen] = useState(() => !!new URLSearchParams(window.location.search).get('locationId'));
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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

  // Search & Filter
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedZoneFilter, setSelectedZoneFilter] = useState("");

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
      const [locResult, instResult, spResult, repResult] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
        repairService.getOrders().catch(() => []),
      ]);
      setLocations(Array.isArray(locResult) ? locResult : []);
      setInstruments(Array.isArray(instResult) ? instResult : []);
      setSpareParts(Array.isArray(spResult) ? spResult : []);
      setRepairOrders(Array.isArray(repResult) ? repResult : []);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải dữ liệu vị trí kho."));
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

  // Current list based on active tab
  const currentLocations = activeTab === 'INSTRUMENT' ? instrumentLocations : sparePartLocations;

  // Filtered by search and zone
  const filteredLocations = useMemo(() => {
    return currentLocations.filter(loc => {
      const matchSearch = 
        !searchTerm.trim() ||
        (loc.locationCode && loc.locationCode.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.locationName && loc.locationName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.rack && loc.rack.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.aisle && loc.aisle.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (loc.zone && loc.zone.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchZone = !selectedZoneFilter || loc.zone === selectedZoneFilter;
      return matchSearch && matchZone;
    });
  }, [currentLocations, searchTerm, selectedZoneFilter]);

  // Distinct zones for filtering dropdown
  const availableZones = useMemo(() => {
    const set = new Set();
    currentLocations.forEach(l => {
      if (l.zone) set.add(l.zone);
    });
    return Array.from(set);
  }, [currentLocations]);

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

  // KPI Calculations
  const instrumentKpis = useMemo(() => {
    const total = instrumentLocations.length;
    const occupied = instrumentLocations.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
    const empty = total - occupied;
    const totalStored = instrumentLocations.reduce((sum, l) => sum + getInstrumentsAtLocation(l.locationId).length, 0);
    const zonesCount = new Set(instrumentLocations.map(l => l.zone || "Chưa phân khu")).size;
    return { total, occupied, empty, totalStored, zonesCount };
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

  // Grouping for Instrument view: purely by Zone
  const instrumentGroupedByZone = useMemo(() => {
    const map = {};
    filteredLocations.forEach(loc => {
      const zoneKey = loc.zone || "Khu vực chung";
      if (!map[zoneKey]) map[zoneKey] = [];
      map[zoneKey].push(loc);
    });
    return map;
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

  // Open modal with specific type
  const openCreateModal = (type = activeTab) => {
    setForm({
      ...initialForm,
      locationType: type,
    });
    setIsCreateOpen(true);
  };

  // Auto-generate suggested location code and name when fields change for spare parts
  const handleFormChange = (field, value) => {
    const updated = { ...form, [field]: value };

    if (updated.locationType === 'SPARE_PART') {
      if (['aisle', 'rack'].includes(field)) {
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
      }
    }
    setForm(updated);
  };

  // Submit Create Location
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");
    try {
      if (!form.locationCode.trim()) {
        setError("Vui lòng nhập mã vị trí.");
        return;
      }

      const payload = {
        locationCode: form.locationCode.trim(),
        locationName: form.locationName.trim() || null,
        description: form.description.trim() || null,
        locationType: form.locationType,
        zone: form.zone.trim() || null,
        aisle: form.locationType === 'SPARE_PART' ? (form.aisle.trim() || null) : null,
        rack: form.locationType === 'SPARE_PART' ? (form.rack.trim() || null) : null,
        quantityBox: form.locationType === 'SPARE_PART' && form.quantityBox ? parseInt(form.quantityBox, 10) : null,
      };

      await warehouseLocationService.create(payload);
      setSuccessMessage(`Đã tạo thành công vị trí "${payload.locationCode}".`);
      setIsCreateOpen(false);
      setForm(initialForm);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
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
      aisle: loc.aisle || '',
      rack: loc.rack || '',
      quantityBox: loc.quantityBox != null ? String(loc.quantityBox) : '',
    });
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
      if (!editForm.zone.trim()) {
        setError("Vui lòng nhập khu vực (Zone).");
        return;
      }
      if (isSp && (!editForm.aisle.trim() || !editForm.rack.trim())) {
        setError("Vui lòng nhập đầy đủ Dãy (Aisle) và Kệ (Rack) cho vị trí linh kiện.");
        return;
      }

      const payload = {
        locationName: editForm.locationName.trim() || null,
        description: editForm.description.trim() || null,
        locationType: editForm.locationType,
        zone: editForm.zone.trim() || null,
        aisle: isSp ? (editForm.aisle.trim() || null) : null,
        rack: isSp ? (editForm.rack.trim() || null) : null,
        quantityBox: isSp && editForm.quantityBox !== '' ? parseInt(editForm.quantityBox, 10) : null,
        isActive: true,
      };

      await warehouseLocationService.update(editForm.locationId, payload);
      setSuccessMessage(`Đã cập nhật thành công vị trí "${editForm.locationCode}".`);
      setIsEditOpen(false);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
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

    const confirmPrompt = hasItems
      ? `CẢNH BÁO: Vị trí "${loc.locationCode}" đang có hàng lưu trữ (hoặc thùng từ phiếu nhập kho)! Bạn có chắc chắn muốn xóa không?`
      : `Bạn có chắc chắn muốn xóa vị trí "${loc.locationCode}"?`;

    if (!window.confirm(confirmPrompt)) return;

    setError("");
    try {
      await warehouseLocationService.remove(loc.locationId);
      // Ngay lập tức loại bỏ khỏi danh sách trên giao diện
      setLocations(prev => prev.filter(l => l.locationId !== loc.locationId));
      if (selectedLocationId === loc.locationId) {
        setSelectedLocationId(null);
        setIsModalOpen(false);
      }
      setSuccessMessage(`Đã xóa vị trí "${loc.locationCode}".`);
      await loadData();
      setTimeout(() => setSuccessMessage(""), 4000);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa vị trí này."));
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="personnel-content">
          {error && (
            <div className="wl-alert wl-alert-error">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button className="wl-alert-close" onClick={() => setError("")}><X size={16} /></button>
            </div>
          )}

          {successMessage && (
            <div className="wl-alert wl-alert-success">
              <CheckCircle2 size={18} />
              <span>{successMessage}</span>
              <button className="wl-alert-close" onClick={() => setSuccessMessage("")}><X size={16} /></button>
            </div>
          )}

          {/* Top Page Header */}
          <div className="wl-header">
            <div className="wl-title-wrapper">
              <div className="wl-title-mark" />
              <div className="wl-title-content">
                <h1>Sơ Đồ Kho & Quản Lý Vị Trí Lưu Kho</h1>
              </div>
            </div>
            <div className="wl-actions">
              <button className="wl-btn wl-btn-outline" onClick={loadData} disabled={loading} title="Tải lại dữ liệu">
                <RefreshCw size={16} className={loading ? "wl-spin" : ""} />
                Làm Mới
              </button>
              <button className="wl-btn wl-btn-accent" onClick={() => openCreateModal(activeTab)}>
                <Plus size={18} />
                {activeTab === 'INSTRUMENT' ? 'Thêm Ô Vị Trí Nhạc Cụ' : 'Thêm Kệ Lưu Trữ Linh Kiện'}
              </button>
            </div>
          </div>

          {/* Location Type Tab Switcher */}
          <div className="wl-tabs-container">
            <button 
              className={`wl-tab-item ${activeTab === 'INSTRUMENT' ? 'active' : ''}`}
              onClick={() => { setActiveTab('INSTRUMENT'); setSelectedLocationId(null); setSelectedZoneFilter(""); }}
            >
              <Music size={18} />
              <span>Vị Trí Lưu Trữ Nhạc Cụ (Theo Zone)</span>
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
          <div className="wl-map-container">
            {/* Filter & Subheader Bar */}
            <div className="wl-map-header">
              <div className="wl-map-title-wrapper">
                <div>
                  <div className="wl-map-title-inner">
                    <div className="wl-map-title-dot" />
                    {activeTab === 'INSTRUMENT' 
                      ? 'Sơ Đồ Vị Trí Nhạc Cụ (Phân Khu Zone)' 
                      : 'Sơ Đồ Kệ Lưu Trữ Linh Kiện (Zone → Dãy → Kệ)'}
                  </div>
                  <div className="wl-map-desc">
                    {activeTab === 'INSTRUMENT'
                      ? 'Nhạc cụ được đặt tại các ô lưu trữ trực tiếp trong từng Zone.'
                      : 'Vị trí kho linh kiện được thiết lập đến cấp Kệ. Thùng hàng đi theo từng phiếu nhập kho và được xếp vào các kệ này.'}
                  </div>
                </div>
              </div>

              <div className="wl-filter-actions">
                <div className="wl-search-box">
                  <Search size={16} />
                  <input
                    type="text"
                    placeholder={activeTab === 'INSTRUMENT' ? "Tìm mã vị trí, zone..." : "Tìm mã kệ, dãy, zone..."}
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button className="wl-clear-search" onClick={() => setSearchTerm("")}>
                      <X size={14} />
                    </button>
                  )}
                </div>

                {availableZones.length > 0 && (
                  <select
                    className="wl-select-filter"
                    value={selectedZoneFilter}
                    onChange={(e) => setSelectedZoneFilter(e.target.value)}
                  >
                    <option value="">-- Tất cả khu vực (Zone) --</option>
                    {availableZones.map(z => (
                      <option key={z} value={z}>{z}</option>
                    ))}
                  </select>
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

            {/* Layout Main Grid: Canvas + Sidebar Inspector */}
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
                  /* ===== INSTRUMENT VIEW: GROUPED SOLELY BY ZONE ===== */
                  <div className="wl-instrument-zones-list">
                    {Object.entries(instrumentGroupedByZone).map(([zoneName, zoneLocs]) => {
                      const zoneOccupied = zoneLocs.filter(l => getInstrumentsAtLocation(l.locationId).length > 0).length;
                      return (
                        <div key={zoneName} className="wl-zone-card">
                          <div className="wl-zone-header">
                            <div className="wl-zone-title-area">
                              <span className="wl-zone-tag">ZONE</span>
                              <h3 className="wl-zone-heading">{zoneName}</h3>
                            </div>
                            <div className="wl-zone-meta">
                              <span className="wl-zone-stat">
                                Có đàn: <strong>{zoneOccupied} / {zoneLocs.length}</strong>
                              </span>
                              <span className="wl-zone-badge-count">{zoneLocs.length} ô</span>
                            </div>
                          </div>

                          <div className="wl-piano-grid">
                            {zoneLocs.map(loc => {
                              const items = getInstrumentsAtLocation(loc.locationId);
                              const isOccupied = items.length > 0;
                              const isSelected = Number(selectedLocationId) === Number(loc.locationId);

                              return (
                                <div
                                  key={loc.locationId}
                                  className={`wl-piano-slot ${isOccupied ? 'occupied' : 'empty'} ${isSelected ? 'selected' : ''}`}
                                  onClick={() => handleSelectLocation(loc.locationId)}
                                  title={`${loc.locationCode}: ${isOccupied ? `Đang có ${items.length} đàn` : 'Còn trống'}`}
                                >
                                  <div className="wl-piano-slot-code">{loc.locationCode}</div>
                                  <div className="wl-piano-slot-icon">
                                    <Music size={20} />
                                  </div>
                                  <div className="wl-piano-slot-status">
                                    {isOccupied ? (
                                      <span className="wl-status-pill occupied">
                                        {items[0]?.inventoryNumber || `${items.length} đàn`}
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
                          <span className="wl-sp-zone-subtitle">Khu vực lưu trữ phụ tùng & linh kiện</span>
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
                                <span className="wl-aisle-racks-count">
                                  {rackLocs.length} Kệ
                                </span>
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

              {/* Right Sidebar: Inspector Panel */}
              <div className="wl-sidebar">
                <div className={`wl-inspector-wrapper ${isModalOpen ? 'open' : ''}`}>
                  <div className="wl-inspector-modal-overlay" onClick={() => setIsModalOpen(false)} />
                  <div className="wl-inspector-card">
                    <button className="wl-inspector-close-btn" onClick={() => setIsModalOpen(false)}>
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

                        <div className="wl-detail-list">
                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Mã vị trí (LocationCode):</span>
                            <span className="wl-detail-value">{selectedLocation.locationCode}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Tên vị trí:</span>
                            <span className="wl-detail-value">{selectedLocation.locationName || "—"}</span>
                          </div>

                          <div className="wl-detail-row">
                            <span className="wl-detail-label">Khu vực (Zone):</span>
                            <span className="wl-detail-value">{selectedLocation.zone || "—"}</span>
                          </div>

                          {selectedLocation.locationType === 'SPARE_PART' && (
                            <>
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
                      <span className="wl-stat-label">Vị trí Nhạc cụ (Zone)</span>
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

            </div>
          </div>
        </div>
      </main>

      {/* Modal: Thiết Lập Vị Trí Mới */}
      {isCreateOpen && (
        <div className="im-modal-overlay">
          <form className="im-modal wl-create-modal" onSubmit={handleCreateSubmit}>
            <div className="im-modal-header">
              <h3 className="im-modal-title">Thiết Lập Vị Trí Kho Mới</h3>
              <button type="button" className="im-close-btn" onClick={() => setIsCreateOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="im-modal-body">
              {/* Type Switcher */}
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
                        <span>Chỉ sắp xếp theo Khu vực (Zone)</span>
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

              {/* Conditional Fields: Nhạc cụ vs Linh kiện */}
              {form.locationType === 'INSTRUMENT' ? (
                /* === INSTRUMENT: ONLY ZONE === */
                <>
                  <div className="im-form-group">
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={form.zone}
                      onChange={(e) => handleFormChange('zone', e.target.value)}
                      placeholder="VD: Khu vực A (Grand Piano), Khu vực B..."
                      list="existing-zones"
                    />
                    <datalist id="existing-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                    <span className="wl-form-hint">Nhạc cụ chỉ phân loại theo khu vực (Zone).</span>
                  </div>

                  <div className="im-form-row">
                    <div className="im-form-group">
                      <label>Mã ô vị trí <span className="wl-required">*</span></label>
                      <input
                        required
                        className="im-input"
                        value={form.locationCode}
                        onChange={(e) => handleFormChange('locationCode', e.target.value)}
                        placeholder="VD: LOC-A-01, P-01..."
                      />
                    </div>
                    <div className="im-form-group">
                      <label>Tên ô vị trí</label>
                      <input
                        className="im-input"
                        value={form.locationName}
                        onChange={(e) => handleFormChange('locationName', e.target.value)}
                        placeholder="VD: Ô số 1 khu Grand Piano"
                      />
                    </div>
                  </div>
                </>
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
                      {availableZones.map(z => <option key={z} value={z} />)}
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
            </div>

            <div className="im-modal-footer">
              <button type="button" className="im-btn im-btn-outline" onClick={() => setIsCreateOpen(false)}>
                Hủy
              </button>
              <button type="submit" className="im-btn im-btn-primary">
                Lưu Vị Trí
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Chỉnh Sửa Thông Tin Vị Trí */}
      {isEditOpen && (
        <div className="im-modal-overlay">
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
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Phân loại theo Khu vực (Zone)</span>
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
                    <label>Khu vực (Zone) <span className="wl-required">*</span></label>
                    <input
                      required
                      className="im-input"
                      value={editForm.zone}
                      onChange={(e) => handleEditChange('zone', e.target.value)}
                      placeholder="VD: Khu vực A (Grand Piano), Khu vực B..."
                      list="existing-zones"
                    />
                    <datalist id="existing-zones">
                      {availableZones.map(z => <option key={z} value={z} />)}
                    </datalist>
                    <span className="wl-form-hint">Nhạc cụ chỉ phân loại theo khu vực (Zone).</span>
                  </div>

                  <div className="im-form-group">
                    <label>Tên ô vị trí</label>
                    <input
                      className="im-input"
                      value={editForm.locationName}
                      onChange={(e) => handleEditChange('locationName', e.target.value)}
                      placeholder="VD: Ô số 1 khu Grand Piano"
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
                      {availableZones.map(z => <option key={z} value={z} />)}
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
        <div className="im-modal-overlay">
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

