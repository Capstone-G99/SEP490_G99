import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { floorCategory } from '../../utils/warehouseFloorPlan';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Users,
  Clock,
  CheckCircle2,
  Search,
  RefreshCw,
  Eye,
  X,
  AlertTriangle,
  PackageCheck,
  MapPin,
  Building2,
  Box,
  Layers,
  Send,
  Check,
  AlertCircle,
  FileText,
  Filter,
  CheckSquare,
  Square,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  TrendingUp,
  MinusSquare,
  ChevronDown,
  ChevronUp,
  Package,
  PackagePlus,
  PackageMinus,
  PackageX,
  History,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import inventoryAuditService from '../../api/inventoryAuditService.js';
import { warehouseLocationService } from '../../api/masterDataService.js';
import instrumentService from '../../api/instrumentService.js';
import sparePartService from '../../api/sparePartService.js';
import accessoryService from '../../api/accessoryService.js';
import { formatDateTime } from '../../utils/dateUtils';
import {
  getAuditDateTimeInputValue,
  parseAuditDeadlineInput,
  parseAuditDeadline,
  isTaskOverdue,
} from '../../utils/inventoryAuditDeadline.js';
import userService from '../../api/userService.js';
import { getCurrentUser } from '../../api/authStorage.js';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import InventoryAuditItemHistory from '../../components/admin/InventoryAuditItemHistory.jsx';
import InstrumentLocationTrace from '../../components/inventory/InstrumentLocationTrace.jsx';
import MobileSelect from '../../components/common/MobileSelect.jsx';
import MobileDateTimePicker from '../../components/common/MobileDateTimePicker.jsx';
import {
  auditItemKey,
  getAuditItemResult,
  getAuditLocation,
  getReportVersions,
  getTaskAuditHistory,
  formatAuditTime,
} from '../../services/inventoryAuditReview.js';
import './InventoryTaskAssignment.css';
import '../inventory/InventoryAuditResponsive.css';

const MOBILE_QUERY = '(max-width: 768px)';

const STATUS_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả trạng thái' },
  { value: 'pending', label: 'Chờ thực hiện' },
  { value: 'in_progress', label: 'Đang kiểm kê' },
  { value: 'submitted', label: 'Chờ Owner duyệt' },
  { value: 'approved', label: 'Đã duyệt' },
  { value: 'rejected', label: 'Yêu cầu kiểm lại' },
];
const RESULT_FILTER_OPTIONS = [
  { value: 'all', label: 'Tất cả kết quả' },
  { value: 'has_issues', label: 'Có sai lệch / sự cố' },
  { value: 'matched', label: 'Số lượng khớp 100%' },
];

// Helpers to accurately determine Zone and Aisle matching WarehouseLocation
export const getCategoryKey = (loc) => {
  const mechanism = floorCategory(loc);
  if (mechanism === 'ACOUSTIC' || mechanism === 'ELECTRIC') {
    return mechanism;
  }
  const z = String(loc?.zone || '')
    .toUpperCase()
    .trim();
  const d = String(loc?.description || '')
    .toUpperCase()
    .trim();
  const c = String(loc?.locationCode || '')
    .toUpperCase()
    .trim();
  const a = String(loc?.aisle || '')
    .toUpperCase()
    .trim();

  if (
    d.includes('[CAT:LIQUIDATION]') ||
    z.includes('THANH') ||
    z.includes('LIQUIDATION') ||
    d.includes('THANH LÝ') ||
    c.startsWith('TL-') ||
    (!loc?.rack && c.startsWith('TL'))
  ) {
    return 'LIQUIDATION';
  }
  if (
    d.includes('[CAT:ACCESSORY]') ||
    z.includes('PHỤ KIỆN') ||
    z.includes('PHU KIEN') ||
    z.includes('ACCESSORY') ||
    d.includes('PHỤ KIỆN') ||
    c.startsWith('PK-') ||
    (!loc?.rack && c.startsWith('PK'))
  ) {
    return 'ACCESSORY';
  }
  if (d.includes('[CAT:USED]') || z.includes('CŨ') || z.includes('USED') || d.includes('ĐÀN CŨ')) {
    return 'USED';
  }
  if (d.includes('[CAT:NEW]') || z.includes('MỚI') || z.includes('NEW') || d.includes('ĐÀN MỚI')) {
    return 'NEW';
  }
  if (a.includes('THANH LÝ')) {
    return 'LIQUIDATION';
  }
  if (a.includes('PHỤ KIỆN')) {
    return 'ACCESSORY';
  }
  if (a.includes('CŨ')) {
    return 'USED';
  }
  return 'NEW';
};

export const getInstrumentZoneName = (loc) => {
  const z = String(loc?.zone || '').trim();
  if (z) {
    if (
      z.toLowerCase() === 'mới' ||
      z.toUpperCase() === 'NEW' ||
      z.toLowerCase().includes('đàn mới')
    ) {
      return 'Khu vực Đàn Mới';
    }
    if (
      z.toLowerCase() === 'cũ' ||
      z.toUpperCase() === 'USED' ||
      z.toLowerCase().includes('đàn cũ')
    ) {
      return 'Khu vực Đàn Cũ';
    }
    if (
      z.toLowerCase() === 'thanh lý' ||
      z.toUpperCase() === 'LIQUIDATION' ||
      z.toLowerCase().includes('thanh lý')
    ) {
      return 'Khu vực Đàn Thanh Lý';
    }
    if (
      z.toLowerCase() === 'phụ kiện' ||
      z.toUpperCase() === 'ACCESSORY' ||
      z.toLowerCase().includes('phụ kiện')
    ) {
      return 'Khu vực Phụ Kiện';
    }
    return z;
  }
  const cat = getCategoryKey(loc);
  if (cat === 'ACOUSTIC') {
    return 'Khu vực Đàn cơ';
  }
  if (cat === 'ELECTRIC') {
    return 'Khu vực Đàn điện';
  }
  if (cat === 'USED') {
    return 'Khu vực Đàn Cũ';
  }
  if (cat === 'LIQUIDATION') {
    return 'Khu vực Đàn Thanh Lý';
  }
  if (cat === 'ACCESSORY') {
    return 'Khu vực Phụ Kiện';
  }
  return 'Khu vực Đàn Mới';
};

export const getInstrumentAisleName = (loc) => {
  const a = String(loc?.aisle || '').trim();
  if (a) {
    return a;
  }
  return 'Dãy chung';
};

export const formatContainerStatus = (rawStatus) => {
  if (!rawStatus) {
    return 'Chưa kiểm tra';
  }
  const s = String(rawStatus).toLowerCase().trim();
  if (s === 'good') {
    return 'Đầy đủ & Nguyên vẹn';
  }
  if (s === 'surplus') {
    return 'Dư thừa';
  }
  if (s === 'shortage') {
    return 'Hao hụt / Thiếu số lượng';
  }
  if (s === 'damaged_box') {
    return 'Rách / Hư bao bì';
  }
  if (s === 'damaged') {
    return 'Hư hỏng';
  }
  if (s === 'lost') {
    return 'Bị mất';
  }
  return rawStatus;
};

export const getContainerBadgeClass = (rawStatus) => {
  const s = String(rawStatus || '')
    .toLowerCase()
    .trim();
  if (s === 'good') {
    return 'res-badge res-ok';
  }
  if (s === 'lost') {
    return 'res-badge res-lost';
  }
  if (s === 'shortage' || s === 'damaged_box' || s === 'damaged') {
    return 'res-badge res-damaged';
  }
  return 'res-badge res-box';
};

const getAssignmentErrorMessage = (error) => {
  const responseData = error?.response?.data;
  return (
    responseData?.error?.message ||
    responseData?.message ||
    error?.message ||
    'Không thể giao nhiệm vụ kiểm kê. Vui lòng thử lại.'
  );
};

export default function InventoryTaskAssignment() {
  const navigate = useNavigate();
  const currentUser = getCurrentUser();
  const role = (currentUser?.role || currentUser?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(role)) {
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

  // Core data states
  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [spareParts, setSpareParts] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [expandedAisleKeys, setExpandedAisleKeys] = useState(new Set());
  const [staffUsers, setStaffUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [syncError, setSyncError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [reviewTask, setReviewTask] = useState(null); // Task being viewed or reviewed
  const [selectedReportId, setSelectedReportId] = useState('');
  const [expandedHistoryKey, setExpandedHistoryKey] = useState('');
  const [reviewItemFilter, setReviewItemFilter] = useState('all');
  const [reviewPage, setReviewPage] = useState(1);
  const MOBILE_REVIEW_PAGE_SIZE = 10;
  const reviewItemsHeadingRef = useRef(null);
  const [managerNotes, setManagerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [recheckDeadline, setRecheckDeadline] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [extensionDeadline, setExtensionDeadline] = useState('');
  const [extensionReason, setExtensionReason] = useState('');

  // Create Task Form State
  const [formTitle, setFormTitle] = useState('');
  const [formStaffId, setFormStaffId] = useState('');
  const [formDeadline, setFormDeadline] = useState('');
  const [formNote, setFormNote] = useState('');
  const [selectedLocationIds, setSelectedLocationIds] = useState(new Set());
  const [locationTypeFilter, setLocationTypeFilter] = useState('ALL'); // 'ALL' | 'INSTRUMENT' | 'SPARE_PART'
  const [locationZoneFilter, setLocationZoneFilter] = useState('ALL');
  const [locationSearch, setLocationSearch] = useState('');

  // Only allow active users with role WAREHOUSE_STAFF or legacy STAFF
  const warehouseStaffUsers = useMemo(() => {
    return staffUsers.filter((u) => {
      if (u.isActive === false) {
        return false;
      }
      const roleCode = String(
        u.roleCode || u.role?.roleCode || (typeof u.role === 'string' ? u.role : '') || '',
      )
        .toUpperCase()
        .trim();
      const roleName = String(u.roleName || u.role?.roleName || '')
        .toLowerCase()
        .trim();

      if (roleCode === 'WAREHOUSE_STAFF' || roleCode === 'STAFF') {
        return true;
      }
      if (roleName === 'warehouse staff' || roleName === 'nhân viên kho') {
        return true;
      }
      if (
        roleName.includes('kho') &&
        !roleName.includes('quản lý') &&
        !roleName.includes('manager')
      ) {
        return true;
      }
      return false;
    });
  }, [staffUsers]);

  const openAssignment = async () => {
    setLoading(true);
    try {
      setInstruments(await instrumentService.getEveryItem());
      setShowCreateModal(true);
    } catch (error) {
      await modal.alert(getAssignmentErrorMessage(error), 'Không thể cập nhật danh sách đàn');
    } finally {
      setLoading(false);
    }
  };

  // Load all system data
  const loadSystemData = async () => {
    setLoading(true);
    try {
      const [locList, instList, spList, accList, userRes] = await Promise.all([
        warehouseLocationService.getAll({ isActive: true }).catch(() => []),
        instrumentService.getEveryItem().catch(() => []),
        sparePartService.getAll().catch(() => []),
        accessoryService.getAll().catch(() => []),
        userService.getEveryUser().catch(() => ({ items: [] })),
      ]);

      setLocations(Array.isArray(locList) ? locList : []);
      setInstruments(Array.isArray(instList) ? instList : []);
      setSpareParts(Array.isArray(spList) ? spList : []);
      setAccessories(Array.isArray(accList) ? accList : []);

      const allUsers = Array.isArray(userRes) ? userRes : userRes?.items || [];
      setStaffUsers(allUsers);
    } catch (err) {
      console.error('Lỗi khi tải dữ liệu kiểm kho:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshTasks = () => {
    setSyncError('');
    const nextTasks = inventoryAuditService.getTasks();
    setTasks(nextTasks);
    setReviewTask((previous) =>
      previous ? nextTasks.find((task) => task.id === previous.id) || previous : null,
    );
    setReports(inventoryAuditService.getReports());
  };

  useEffect(() => {
    if (role && !isOwner) {
      return;
    }
    loadSystemData();
    refreshTasks();
    inventoryAuditService
      .syncWithBackend()
      .catch(() => setSyncError('Không thể tải nhiệm vụ kiểm kê từ máy chủ. Vui lòng tải lại.'));

    const handleUpdate = () => refreshTasks();
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('stocktake-updated', handleUpdate);
    window.addEventListener('inventory-audit-changed', handleUpdate);

    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('stocktake-updated', handleUpdate);
      window.removeEventListener('inventory-audit-changed', handleUpdate);
    };
  }, [role, isOwner]);

  // Map locations with their item counts (Instruments, Accessories, Spare Parts)
  const enrichedLocations = useMemo(() => {
    return locations.map((loc) => {
      // 1. Strict separation: SPARE_PART is ONLY when locationType is explicitly 'SPARE_PART'
      const isSparePart = (loc.locationType || '').toUpperCase() === 'SPARE_PART';
      const isRepairWorkspace =
        (loc.locationType || '').toUpperCase() === 'REPAIR_WORKSPACE' ||
        ['WORK_ACOUSTIC', 'WORK_ELECTRIC'].includes((loc.locationCode || '').toUpperCase());

      let isAccessory = false;
      let isInst = false;
      let normalizedType = '';
      let zoneName = '';
      let aisleName = '';

      if (isSparePart) {
        normalizedType = 'SPARE_PART';
        zoneName = loc.zone?.trim() || 'Khu Vực Linh Kiện';
        aisleName = loc.aisle?.trim() || (loc.rack ? `Dãy kệ ${loc.rack}` : 'Dãy linh kiện');
      } else {
        // Instrument layout location (Piano or Accessory)
        const catKey = getCategoryKey(loc);
        isAccessory =
          catKey === 'ACCESSORY' ||
          (loc.locationType || '').toUpperCase() === 'ACCESSORY' ||
          (loc.zone || '').toLowerCase().includes('phụ kiện') ||
          (loc.locationCode || '').startsWith('PK-');

        isInst = !isAccessory;
        normalizedType = isAccessory ? 'ACCESSORY' : 'INSTRUMENT';
        zoneName = isAccessory
          ? loc.zone?.trim() || 'Khu vực Phụ Kiện'
          : getInstrumentZoneName(loc);
        aisleName = getInstrumentAisleName(loc);
      }

      // Instruments: only at piano locations
      const atLocation = isInst
        ? instruments.filter((inst) => Number(inst.locationId) === Number(loc.locationId))
        : [];
      const outbound = atLocation.filter((inst) => ['Reserved', 'Dispatching'].includes(inst.status));
      const locInstruments = atLocation.filter((inst) => !outbound.includes(inst));
      const newInstCount = locInstruments.filter(
        (i) =>
          String(i.condition || '').toLowerCase() === 'new' ||
          String(i.condition || '')
            .toLowerCase()
            .includes('mới'),
      ).length;
      const usedInstCount = locInstruments.length - newInstCount;

      // Accessories: only at accessory locations
      const locAccessories = isAccessory
        ? accessories.filter((acc) => Number(acc.locationId) === Number(loc.locationId))
        : [];
      const accessoryCount = locAccessories.length;
      const totalAccessoryStock = locAccessories.reduce(
        (sum, a) => sum + Number(a.stockQuantity ?? a.quantity ?? a.stock ?? 0),
        0,
      );

      // Spare part containers: only at spare part locations
      let containers = [];
      if (isSparePart) {
        if (Array.isArray(loc.partStock) && loc.partStock.length > 0) {
          containers = loc.partStock
            .filter(
              (s) =>
                Number(s.remainingQuantity) > 0 ||
                (Number(s.receivedQuantity) > 0 && s.remainingQuantity != null),
            )
            .map((s, idx) => ({
              containerId: s.sparePartLotId
                ? `LOT-${s.sparePartLotId}`
                : `BOX-${loc.locationId}-${s.sparePartId || idx + 1}`,
              containerCode: s.boxCode || s.containerName || `Thùng #${idx + 1}`,
              sparePartId: s.sparePartId,
              sparePartName: s.partName,
              partCode: s.partCode,
              unit:
                s.unit ||
                spareParts.find((part) => String(part.sparePartId) === String(s.sparePartId))?.unit,
              remainingQuantity: Number(s.remainingQuantity) || 0,
              quantity: Number(s.remainingQuantity) || 0,
              receivedQuantity: Number(s.receivedQuantity) || Number(s.remainingQuantity) || 0,
              unitCost: Number(s.unitCost) || 0,
            }));
        }

        if (containers.length === 0 && Array.isArray(loc.containers) && loc.containers.length > 0) {
          containers = loc.containers
            .filter((c) => Number(c.quantity) > 0 || Number(c.remainingQuantity) > 0)
            .map((c, idx) => ({
              containerId: c.receivingQuantityEntryId
                ? `ENTRY-${c.receivingQuantityEntryId}`
                : c.containerId || `BOX-${loc.locationId}-${idx + 1}`,
              containerCode: c.boxCode || c.containerName || c.containerCode || `Thùng #${idx + 1}`,
              sparePartId: c.sparePartId,
              sparePartName: c.sparePartName || c.itemName || 'Linh kiện',
              unit:
                c.unit ||
                spareParts.find((part) => String(part.sparePartId) === String(c.sparePartId))?.unit,
              remainingQuantity: Number(c.remainingQuantity ?? c.quantity ?? 0),
              quantity: Number(c.quantity ?? c.remainingQuantity ?? 0),
              receivedQuantity: Number(c.receivedQuantity ?? c.quantity ?? 0),
            }));
        }

        if (containers.length === 0) {
          const locSpareParts = (spareParts || []).filter(
            (sp) =>
              Number(sp.locationId) === Number(loc.locationId) && Number(sp.stockQuantity) > 0,
          );
          if (locSpareParts.length > 0) {
            containers = locSpareParts.map((sp, idx) => {
              let boxCode = null;
              if (sp.description) {
                const matchThung = String(sp.description).match(/Thùng\s*#?\d+/i);
                if (matchThung) {
                  boxCode = matchThung[0];
                } else {
                  const m = String(sp.description).match(/Mã thùng:\s*([^;\n\r|]+)/i);
                  if (m) {
                    boxCode = m[1].trim();
                  }
                }
              }
              if (!boxCode && sp.partCode) {
                boxCode = `Thùng ${sp.partCode}`;
              }
              const containerName = boxCode
                ? `${boxCode}${sp.partCode && !boxCode.includes(sp.partCode) ? ` (${sp.partCode})` : ''}`
                : `Thùng #${idx + 1}`;

              return {
                containerId: `SP-${sp.sparePartId}-${loc.locationId}`,
                containerCode: containerName,
                sparePartId: sp.sparePartId,
                sparePartName: sp.partName,
                partCode: sp.partCode,
                unit: sp.unit,
                remainingQuantity: Number(sp.stockQuantity) || 0,
                quantity: Number(sp.stockQuantity) || 0,
                receivedQuantity: Number(sp.stockQuantity) || 0,
              };
            });
          }
        }
      }

      const containerCount = containers.length;
      const totalPartQuantity = containers.reduce(
        (sum, c) => sum + (Number(c.remainingQuantity) || 0),
        0,
      );

      return {
        ...loc,
        locationType: normalizedType,
        isAccessory,
        isSparePart,
        isRepairWorkspace,
        isInstrument: isInst,
        zone: zoneName,
        aisle: aisleName,
        instruments: locInstruments,
        outbound,
        instrumentCount: locInstruments.length,
        newInstCount,
        usedInstCount,
        accessories: locAccessories,
        accessoryCount,
        totalAccessoryStock,
        containers,
        containerCount,
        totalPartQuantity,
        hasProducts: isSparePart
          ? totalPartQuantity > 0
          : isAccessory
            ? totalAccessoryStock > 0
            : locInstruments.length > 0,
      };
    });
  }, [locations, instruments, spareParts, accessories]);

  const assignmentLocations = useMemo(
    () =>
      enrichedLocations.filter(
        (loc) => !loc.isRepairWorkspace && getCategoryKey(loc) !== 'LIQUIDATION',
      ),
    [enrichedLocations],
  );

  const selectableLocationIds = useMemo(
    () =>
      new Set(assignmentLocations.filter((loc) => loc.hasProducts).map((loc) => loc.locationId)),
    [assignmentLocations],
  );

  useEffect(() => {
    setSelectedLocationIds((prev) => {
      const next = new Set([...prev].filter((id) => selectableLocationIds.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [selectableLocationIds]);

  // Unique Zones for filter dropdown
  const zones = useMemo(() => {
    const set = new Set();
    assignmentLocations.forEach((loc) => {
      if (loc.zone) {
        set.add(loc.zone);
      }
    });
    return Array.from(set).sort();
  }, [assignmentLocations]);

  // Hierarchical Grouping for Zone - Aisle (Đàn & Phụ kiện) + Spare Part Racks
  const groupedZones = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();

    // 1. Non-spare parts: Đàn & Phụ kiện (Gom theo Khu vực -> Dãy)
    const instAccLocs = assignmentLocations.filter((loc) => {
      if (loc.locationType === 'SPARE_PART') {
        return false;
      }
      if (locationZoneFilter !== 'ALL' && loc.zone !== locationZoneFilter) {
        return false;
      }
      if (q) {
        const matchCode = (loc.locationCode || '').toLowerCase().includes(q);
        const matchName = (loc.locationName || '').toLowerCase().includes(q);
        const matchZone = (loc.zone || '').toLowerCase().includes(q);
        const matchAisle = (loc.aisle || '').toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchZone && !matchAisle) {
          return false;
        }
      }
      return true;
    });

    const zoneMap = new Map();
    instAccLocs.forEach((loc) => {
      const zName = loc.zone;
      if (!zoneMap.has(zName)) {
        zoneMap.set(zName, {
          zoneName: zName,
          isAccessory: loc.locationType === 'ACCESSORY' || zName.toLowerCase().includes('phụ kiện'),
          aisleMap: new Map(),
        });
      }
      const zoneObj = zoneMap.get(zName);
      const aName = loc.aisle;
      if (!zoneObj.aisleMap.has(aName)) {
        zoneObj.aisleMap.set(aName, {
          aisleKey: `${zName}__${aName}`,
          aisleName: aName,
          zoneName: zName,
          isAccessory:
            loc.locationType === 'ACCESSORY' ||
            aName.toLowerCase().includes('phụ kiện') ||
            zName.toLowerCase().includes('phụ kiện'),
          locations: [],
        });
      }
      zoneObj.aisleMap.get(aName).locations.push(loc);
    });

    const zonesList = Array.from(zoneMap.values()).map((z) => {
      const aisles = Array.from(z.aisleMap.values()).map((a) => {
        // Sort locations within this aisle naturally by rack / locationCode
        a.locations.sort((l1, l2) =>
          (l1.rack || l1.locationCode || '').localeCompare(l2.rack || l2.locationCode || '', 'vi', {
            numeric: true,
          }),
        );

        const locIds = a.locations.filter((l) => l.hasProducts).map((l) => l.locationId);
        const selectedCount = locIds.filter((id) => selectedLocationIds.has(id)).length;
        const isSelected = locIds.length > 0 && selectedCount === locIds.length;
        const isPartial = selectedCount > 0 && selectedCount < locIds.length;

        const instrumentCount = a.locations.reduce((sum, l) => sum + (l.instrumentCount || 0), 0);
        const newInstCount = a.locations.reduce((sum, l) => sum + (l.newInstCount || 0), 0);
        const usedInstCount = a.locations.reduce((sum, l) => sum + (l.usedInstCount || 0), 0);
        const accessoryCount = a.locations.reduce((sum, l) => sum + (l.accessoryCount || 0), 0);
        const totalAccessoryStock = a.locations.reduce(
          (sum, l) => sum + (l.totalAccessoryStock || 0),
          0,
        );

        return {
          ...a,
          locationIds: locIds,
          selectedCount,
          isSelected,
          isPartial,
          instrumentCount,
          newInstCount,
          usedInstCount,
          accessoryCount,
          totalAccessoryStock,
        };
      });

      // Sort aisles naturally (Dãy 01, Dãy 02, Dãy 03...)
      aisles.sort((a1, a2) => a1.aisleName.localeCompare(a2.aisleName, 'vi', { numeric: true }));

      const allLocIds = aisles.flatMap((a) => a.locationIds);
      const allSelectedCount = allLocIds.filter((id) => selectedLocationIds.has(id)).length;
      const isAllSelected = allLocIds.length > 0 && allSelectedCount === allLocIds.length;
      const isPartial = allSelectedCount > 0 && allSelectedCount < allLocIds.length;

      const totalInstruments = aisles.reduce((sum, a) => sum + a.instrumentCount, 0);
      const newInstCount = aisles.reduce((sum, a) => sum + a.newInstCount, 0);
      const usedInstCount = aisles.reduce((sum, a) => sum + a.usedInstCount, 0);
      const totalAccessories = aisles.reduce((sum, a) => sum + a.accessoryCount, 0);
      const totalAccessoryStock = aisles.reduce((sum, a) => sum + a.totalAccessoryStock, 0);

      return {
        zoneName: z.zoneName,
        isAccessory: z.isAccessory,
        aisles,
        allLocationIds: allLocIds,
        totalLocations: aisles.reduce((sum, a) => sum + a.locations.length, 0),
        selectedCount: allSelectedCount,
        isAllSelected,
        isPartial,
        totalInstruments,
        newInstCount,
        usedInstCount,
        totalAccessories,
        totalAccessoryStock,
      };
    });

    // Sort zones logically: Khu vực Đàn Mới -> Khu vực Đàn Cũ -> Khu vực Đàn Thanh Lý -> Khu vực Phụ Kiện
    const ZONE_ORDER = {
      'Khu vực Đàn Mới': 1,
      'Khu vực Đàn Cũ': 2,
      'Khu vực Đàn Thanh Lý': 3,
      'Khu vực Phụ Kiện': 4,
    };
    zonesList.sort((z1, z2) => {
      const order1 = ZONE_ORDER[z1.zoneName] || 99;
      const order2 = ZONE_ORDER[z2.zoneName] || 99;
      if (order1 !== order2) {
        return order1 - order2;
      }
      return z1.zoneName.localeCompare(z2.zoneName, 'vi');
    });

    // 2. Spare Part Locations (Kệ linh kiện ONLY)
    const sparePartLocs = assignmentLocations.filter((loc) => {
      if (loc.locationType !== 'SPARE_PART') {
        return false;
      }
      if (locationZoneFilter !== 'ALL' && loc.zone !== locationZoneFilter) {
        return false;
      }
      if (q) {
        const matchCode = (loc.locationCode || '').toLowerCase().includes(q);
        const matchName = (loc.locationName || '').toLowerCase().includes(q);
        const matchZone = (loc.zone || '').toLowerCase().includes(q);
        const matchRack = (loc.rack || '').toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchZone && !matchRack) {
          return false;
        }
      }
      return true;
    });

    // Sort spare parts by Zone, Aisle, Rack
    sparePartLocs.sort((l1, l2) => {
      const zDiff = (l1.zone || '').localeCompare(l2.zone || '', 'vi');
      if (zDiff !== 0) {
        return zDiff;
      }
      return (l1.rack || l1.locationCode || '').localeCompare(
        l2.rack || l2.locationCode || '',
        'vi',
        { numeric: true },
      );
    });

    return {
      instAccZones: zonesList,
      sparePartLocs,
    };
  }, [assignmentLocations, locationZoneFilter, locationSearch, selectedLocationIds]);

  // Toggle selection for an entire Aisle (Dãy)
  const toggleAisle = (aisle) => {
    if (aisle.locationIds.length === 0) {
      return;
    }
    setSelectedLocationIds((prev) => {
      const next = new Set(prev);
      const isAllSelected = aisle.locationIds.every((id) => next.has(id));
      if (isAllSelected) {
        aisle.locationIds.forEach((id) => next.delete(id));
      } else {
        aisle.locationIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  // Toggle selection for an entire Zone (Khu vực)
  const toggleZone = (zone) => {
    if (zone.allLocationIds.length === 0) {
      return;
    }
    setSelectedLocationIds((prev) => {
      const next = new Set(prev);
      const isAllSelected = zone.allLocationIds.every((id) => next.has(id));
      if (isAllSelected) {
        zone.allLocationIds.forEach((id) => next.delete(id));
      } else {
        zone.allLocationIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  // Toggle single location
  const toggleLocation = (locId) => {
    if (!selectableLocationIds.has(locId)) {
      return;
    }
    setSelectedLocationIds((prev) => {
      const next = new Set(prev);
      if (next.has(locId)) {
        next.delete(locId);
      } else {
        next.add(locId);
      }
      return next;
    });
  };

  // Toggle expand/collapse drawer for an aisle
  const toggleExpandAisle = (aisleKey) => {
    setExpandedAisleKeys((prev) => {
      const next = new Set(prev);
      if (next.has(aisleKey)) {
        next.delete(aisleKey);
      } else {
        next.add(aisleKey);
      }
      return next;
    });
  };

  // Stats calculation for modal summary
  const modalSelectedSummary = useMemo(() => {
    let instCount = 0;
    let newInst = 0;
    let usedInst = 0;
    let accStock = 0;
    let accCount = 0;
    let boxCount = 0;

    const selectedAisleKeys = new Set();

    assignmentLocations.forEach((loc) => {
      if (selectedLocationIds.has(loc.locationId)) {
        if (loc.locationType === 'INSTRUMENT') {
          instCount += loc.instrumentCount || 0;
          newInst += loc.newInstCount || 0;
          usedInst += loc.usedInstCount || 0;
          if (loc.aisle) {
            selectedAisleKeys.add(`${loc.zone}__${loc.aisle}`);
          }
        } else if (loc.locationType === 'ACCESSORY') {
          accStock += loc.totalAccessoryStock || 0;
          accCount += loc.accessoryCount || 0;
          if (loc.aisle) {
            selectedAisleKeys.add(`${loc.zone}__${loc.aisle}`);
          }
        } else {
          boxCount += loc.containerCount || 0;
        }
      }
    });

    return {
      aisleCount: selectedAisleKeys.size,
      locationCount: selectedLocationIds.size,
      instCount,
      newInst,
      usedInst,
      accStock,
      accCount,
      boxCount,
    };
  }, [assignmentLocations, selectedLocationIds]);

  // Handle Create Task
  const handleCreateTask = async (e) => {
    e.preventDefault();

    const deadline = parseAuditDeadlineInput(formDeadline);
    const validationErrors = [];

    if (!formStaffId) {
      validationErrors.push('Vui lòng chọn nhân viên kho phụ trách.');
    }
    if (!formDeadline) {
      validationErrors.push('Vui lòng chọn hạn hoàn thành.');
    } else if (!deadline) {
      validationErrors.push('Hạn hoàn thành không hợp lệ.');
    } else if (deadline < new Date()) {
      validationErrors.push('Hạn hoàn thành không được là ngày trong quá khứ.');
    }
    if (selectedLocationIds.size === 0) {
      validationErrors.push('Vui lòng chọn ít nhất 1 vị trí để kiểm kê.');
    }
    if ([...selectedLocationIds].some((id) => !selectableLocationIds.has(id))) {
      validationErrors.push('Vui lòng chỉ chọn vị trí có sản phẩm để kiểm kê.');
    }

    if (validationErrors.length > 0) {
      await modal.alert(validationErrors.join('\n'), 'Vui lòng kiểm tra thông tin', {
        variant: 'warning',
      });
      return;
    }

    const assignedStaff = warehouseStaffUsers.find(
      (u) => String(u.userId || u.id) === String(formStaffId),
    );
    if (!assignedStaff) {
      await modal.alert(
        'Chỉ được phân công cho nhân viên có vai trò Nhân viên kho (Warehouse Staff).',
        'Thông báo',
        { variant: 'warning' },
      );
      return;
    }

    const staffName = assignedStaff?.fullName || assignedStaff?.username || 'Nhân viên kho';

    // Gather selected locations and snapshots of items
    const selectedLocs = assignmentLocations.filter((loc) =>
      selectedLocationIds.has(loc.locationId),
    );
    const snapshotItems = [];

    selectedLocs.forEach((loc) => {
      if (loc.locationType === 'INSTRUMENT' || loc.instruments?.length > 0) {
        (loc.instruments || []).forEach((inst) => {
          snapshotItems.push({
            type: 'INSTRUMENT',
            locationId: loc.locationId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            zone: loc.zone,
            aisle: loc.aisle,
            instrumentId: inst.instrumentId,
            id: inst.inventoryNumber || inst.instrumentId,
            inventoryNumber: inst.inventoryNumber,
            serialNumber: inst.serialNumber || '',
            modelName: inst.modelName || inst.model?.modelName || '',
            brandName: inst.brandName || inst.model?.brand?.brandName || '',
            name: `${inst.modelName || inst.model?.modelName || 'Chưa có model'} - ${inst.serialNumber || 'Chưa có serial'}`,
            condition: inst.condition || 'New',
            status: inst.status || 'Available',
            expectedQuantity: 1,
            rawItem: inst,
          });
        });
      }

      if (loc.locationType === 'ACCESSORY' || loc.accessories?.length > 0) {
        (loc.accessories || []).forEach((acc, idx) => {
          snapshotItems.push({
            type: 'ACCESSORY',
            locationId: loc.locationId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            zone: loc.zone,
            aisle: loc.aisle,
            accessoryId: acc.accessoryId,
            id: `ACC-${acc.accessoryId || idx + 1}`,
            accessoryCode: acc.accessoryCode || `PK-${acc.accessoryId}`,
            name: acc.accessoryName || acc.name || 'Phụ kiện',
            category: acc.category || 'Phụ kiện',
            unit: acc.unit,
            brand: acc.brand || '',
            stockQuantity: Number(acc.stockQuantity ?? acc.quantity ?? acc.stock ?? 1),
            expectedQuantity: Number(acc.stockQuantity ?? acc.quantity ?? acc.stock ?? 1),
            rawItem: acc,
          });
        });
      }

      if (loc.locationType === 'SPARE_PART') {
        (loc.containers || []).forEach((c, idx) => {
          snapshotItems.push({
            type: 'SPARE_PART_CONTAINER',
            locationId: loc.locationId,
            locationCode: loc.locationCode,
            locationName: loc.locationName,
            zone: loc.zone,
            aisle: loc.aisle,
            containerId: c.containerId || `BOX-${loc.locationId}-${idx + 1}`,
            containerCode: c.containerCode || c.boxCode || c.containerName || `THUNG-${idx + 1}`,
            sparePartId: c.sparePartId,
            sparePartName: c.sparePartName || c.partName || 'Linh kiện',
            unit: c.unit,
            expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
            boxIndex: idx + 1,
          });
        });
      }
    });

    const uniqueAisles = Array.from(
      new Set(selectedLocs.map((l) => l.aisle || 'Dãy chung')),
    ).filter(Boolean);
    const defaultTitle =
      uniqueAisles.length > 0
        ? `Kiểm kê ${uniqueAisles.slice(0, 3).join(', ')}${uniqueAisles.length > 3 ? '...' : ''} (${selectedLocs.length} vị trí)`
        : `Kiểm kê ${selectedLocs.length} vị trí kho`;

    setAssignmentLoading(true);
    try {
      const createdTask = await inventoryAuditService.createTask({
        title: formTitle.trim() || defaultTitle,
        staffId: formStaffId,
        staffName,
        deadline: deadline.toISOString(),
        note: formNote,
        selectedLocations: selectedLocs.map((l) => ({
          locationId: l.locationId,
          locationCode: l.locationCode,
          locationName: l.locationName,
          locationType: l.locationType,
          zone: l.zone,
          aisle: l.aisle,
          rack: l.rack,
          expectedCount: l.locationType === 'INSTRUMENT' ? l.instrumentCount : l.containerCount,
        })),
        items: snapshotItems,
      });

      // Tự động gửi thông báo đến tài khoản của Nhân viên kho phụ trách (Warehouse Staff)
      try {
        const deadlineText = createdTask.deadline
          ? formatDateTime(createdTask.deadline)
          : 'Sớm nhất';
        notificationService.add({
          dedupKey: `audit_assigned_${createdTask.id}`,
          type: 'INVENTORY_TASK_ASSIGNED',
          role: 'WAREHOUSE_STAFF',
          targetUserId: assignedStaff.userId || assignedStaff.id,
          targetUsername: assignedStaff.username,
          targetEmail: assignedStaff.email,
          assignedToStaffId: formStaffId,
          assignedToStaffName: staffName,
          title: 'Nhiệm vụ kiểm kho mới',
          desc: `Bạn vừa được giao nhiệm vụ kiểm kho: "${createdTask.title}" (${selectedLocs.length} vị trí, ${snapshotItems.length} sản phẩm). Hạn chót: ${deadlineText}.`,
          time: 'Vừa xong',
          data: {
            taskId: createdTask.id,
            taskTitle: createdTask.title,
            staffId: formStaffId,
            staffName,
            deadline: createdTask.deadline,
            locationCount: selectedLocs.length,
            itemCount: snapshotItems.length,
          },
        });
      } catch (err) {
        console.warn('Không thể gửi thông báo phân công kiểm kho:', err);
      }

      // Reset and close
      setShowCreateModal(false);
      setFormTitle('');
      setFormStaffId('');
      setFormDeadline('');
      setFormNote('');
      setSelectedLocationIds(new Set());
      refreshTasks();
      await modal.alert('Đã phân công nhiệm vụ kiểm kê thành công!', 'Thành công', {
        variant: 'success',
      });
    } catch (error) {
      if (error?.response?.status === 409) await openAssignment();
      await modal.alert(getAssignmentErrorMessage(error), 'Không thể giao nhiệm vụ', {
        variant: 'danger',
      });
    } finally {
      setAssignmentLoading(false);
    }
  };

  // KPIs
  const stats = useMemo(() => {
    return {
      total: tasks.length,
      pending: tasks.filter((t) => t.status === 'pending').length,
      inProgress: tasks.filter((t) => t.status === 'in_progress').length,
      submitted: tasks.filter((t) => t.status === 'submitted').length,
      approved: tasks.filter((t) => t.status === 'approved' || t.status === 'completed').length,
      rejected: tasks.filter((t) => t.status === 'rejected').length,
    };
  }, [tasks]);

  // Filter tasks in table
  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((task) => {
      if (statusFilter !== 'all' && task.status !== statusFilter) {
        return false;
      }

      const report = reports.find((r) => r.taskId === task.id);
      const hasDamaged =
        (report?.findings?.damagedCount || task.findingsSummary?.damagedCount || 0) > 0;
      const hasLost = (report?.findings?.lostCount || task.findingsSummary?.lostCount || 0) > 0;
      const hasMisplaced =
        (report?.findings?.wrongLocationCount || task.findingsSummary?.wrongLocationCount || 0) > 0;
      const hasFoundElsewhere =
        (report?.findings?.foundElsewhereCount || task.findingsSummary?.foundElsewhereCount || 0) >
        0;

      if (
        resultFilter === 'has_issues' &&
        !hasDamaged &&
        !hasLost &&
        !hasMisplaced &&
        !hasFoundElsewhere
      ) {
        return false;
      }
      if (
        resultFilter === 'matched' &&
        (hasDamaged || hasLost || hasMisplaced || hasFoundElsewhere)
      ) {
        return false;
      }

      if (q) {
        const matchId = (task.id || '').toLowerCase().includes(q);
        const matchTitle = (task.title || '').toLowerCase().includes(q);
        const matchStaff = (task.staffName || '').toLowerCase().includes(q);
        const matchLoc = (task.locations || []).some(
          (l) =>
            (l.locationCode || '').toLowerCase().includes(q) ||
            (l.locationName || '').toLowerCase().includes(q),
        );
        if (!matchId && !matchTitle && !matchStaff && !matchLoc) {
          return false;
        }
      }
      return true;
    });
  }, [tasks, reports, search, statusFilter, resultFilter]);

  // Open review modal
  const handleOpenReview = (task) => {
    setReviewTask(task);
    setSelectedReportId('');
    setExpandedHistoryKey('');
    setReviewItemFilter('all');
    setManagerNotes(task.managerNotes || '');
    setRejectionReason('');
    setRecheckDeadline('');
    setShowRejectInput(false);
    setExtensionDeadline('');
    setExtensionReason('');
  };

  const [searchParams] = useSearchParams();
  const location = useLocation();

  useEffect(() => {
    const targetTaskId = searchParams.get('taskId') || location.state?.taskId;
    if (targetTaskId && tasks.length > 0) {
      const foundTask = tasks.find((t) => t.id === targetTaskId);
      if (foundTask) {
        handleOpenReview(foundTask);
      }
    }
  }, [location.search, location.state, tasks]);

  // Approve Report
  const handleApproveReport = async () => {
    if (!reviewTask || !isLatestReport || !latestReport || actionLoading) {
      return;
    }
    const hasLocationComparison = Object.values(latestReport.instrumentResults || {}).some(
      (result) =>
        result.locationTrace?.enabled &&
        ['found', 'not_found'].includes(result.locationTrace.outcome),
    );
    const confirmMsg =
      'Xác nhận phê duyệt kết quả kiểm kê?\n\n' +
      'Hệ thống sẽ tự động cập nhật:\n' +
      "- Các cây đàn mới bị hỏng -> Phân loại 'Đàn cũ' & Trạng thái 'Chưa sửa chữa'\n" +
      ((latestReport.findings?.lostCount || 0) > 0
        ? "- Các cây đàn bị mất trong báo cáo cũ -> Trạng thái 'Bị mất'\n"
        : '') +
      ((latestReport.findings?.wrongLocationCount || 0) > 0
        ? '- Ghi nhận đàn không tìm thấy tại vị trí lưu kho để kiểm tra lại\n'
        : '') +
      (hasLocationComparison
        ? '- Cập nhật vị trí thực tế của toàn bộ đàn trong chuỗi đối chiếu và ghi lịch sử vị trí. Đàn chưa tìm thấy sẽ chuyển sang chưa xác định vị trí\n'
        : '') +
      '- Tồn từng thùng linh kiện, tổng tồn linh kiện và phụ kiện -> Số lượng thực tế đã kiểm kê';

    const confirmed = await modal.confirm({
      title: 'Phê duyệt kết quả kiểm kê',
      message: confirmMsg,
      variant: 'warning',
      confirmText: 'Xác nhận duyệt',
    });
    if (!confirmed) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await inventoryAuditService.approveReport(reviewTask.id, managerNotes);
      refreshTasks();
      loadSystemData();

      const damagedCount = res.updatedPianos.filter((p) => p.type === 'damaged').length;
      const lostCount = res.updatedPianos.filter((p) => p.type === 'lost').length;
      const correctedLocations = (res.stockChanges || []).filter(
        (change) => change.status === 'location_corrected',
      ).length;
      const unconfirmedLocations = (res.stockChanges || []).filter(
        (change) => change.status === 'location_unconfirmed',
      ).length;

      await modal.alert(
        `Phê duyệt thành công!\n\n` +
          `Đã tự động cập nhật:\n` +
          (damagedCount > 0
            ? `• ${damagedCount} đàn mới bị hỏng -> Chuyển thành Đàn cũ (Chưa sửa chữa)\n`
            : '') +
          (lostCount > 0 ? `• ${lostCount} đàn bị mất -> Chuyển trạng thái Bị mất\n` : '') +
          ((latestReport.findings?.wrongLocationCount || 0) > 0
            ? `• ${latestReport.findings.wrongLocationCount} đàn không tìm thấy đã được ghi nhận\n`
            : '') +
          (correctedLocations > 0
            ? `• ${correctedLocations} đàn đã cập nhật vị trí thực tế và ghi lịch sử\n`
            : '') +
          (unconfirmedLocations > 0
            ? `• ${unconfirmedLocations} đàn chưa xác định vị trí; đã bỏ vị trí cũ và ghi lịch sử đối chiếu\n`
            : '') +
          `• ${(res.stockChanges || []).filter((change) => !change.instrumentId && change.before !== change.after).length} dòng linh kiện/phụ kiện đã cập nhật số tồn thực tế`,
        'Phê duyệt thành công',
        { variant: 'success' },
      );

      // Gửi thông báo đến nhân viên kho phụ trách
      try {
        notificationService.add({
          dedupKey: `audit_approved_${reviewTask.id}_${inventoryAuditService.getTaskById(reviewTask.id)?.approvedAt}`,
          type: 'INVENTORY_TASK_ASSIGNED',
          role: 'WAREHOUSE_STAFF',
          targetUserId: reviewTask.staffId,
          targetUsername: reviewTask.staffName,
          title: 'Đợt kiểm kê đã được Quản lý duyệt',
          desc: `Quản lý đã phê duyệt và hoàn tất kết quả kiểm kho cho nhiệm vụ "${reviewTask.title}".`,
          time: 'Vừa xong',
          data: { taskId: reviewTask.id },
        });
      } catch {}

      setReviewTask(null);
    } catch (err) {
      await modal.alert(
        'Lỗi khi duyệt kết quả: ' +
          (err.response?.data?.error?.message || err.message || 'Vui lòng thử lại'),
        'Lỗi',
        { variant: 'danger' },
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Reject Report
  const handleRejectReport = async () => {
    if (!reviewTask || !isLatestReport || !latestReport || actionLoading) {
      return;
    }
    if (!rejectionReason.trim()) {
      await modal.alert('Vui lòng nhập lý do yêu cầu kiểm tra lại.', 'Thông báo', {
        variant: 'warning',
      });
      return;
    }
    const deadline = parseAuditDeadlineInput(recheckDeadline);
    if (!deadline || deadline <= new Date()) {
      await modal.alert(
        'Vui lòng chọn ngày, giờ và phút hoàn thành kiểm kê lại trong tương lai.',
        'Thời hạn không hợp lệ',
        { variant: 'warning' },
      );
      return;
    }

    setActionLoading(true);
    try {
      await inventoryAuditService.rejectReport(
        reviewTask.id,
        rejectionReason,
        deadline.toISOString(),
      );
      refreshTasks();

      // Gửi thông báo yêu cầu kiểm lại đến nhân viên kho phụ trách
      try {
        notificationService.add({
          dedupKey: `audit_rejected_${reviewTask.id}_${inventoryAuditService.getTaskById(reviewTask.id)?.rejectedAt}`,
          type: 'INVENTORY_TASK_ASSIGNED',
          role: 'WAREHOUSE_STAFF',
          targetUserId: reviewTask.staffId,
          targetUsername: reviewTask.staffName,
          title: 'Yêu cầu kiểm tra lại kho',
          desc: `Quản lý yêu cầu kiểm tra lại nhiệm vụ "${reviewTask.title}". Lý do: "${rejectionReason.trim()}". Hạn hoàn thành mới: ${formatDateTime(deadline)}.`,
          time: 'Vừa xong',
          data: { taskId: reviewTask.id },
        });
      } catch {}

      await modal.alert('Đã gửi yêu cầu kiểm tra lại cho nhân viên kho.', 'Thành công', {
        variant: 'success',
      });
      setReviewTask(null);
    } catch (err) {
      await modal.alert('Lỗi: ' + err.message, 'Lỗi', { variant: 'danger' });
    } finally {
      setActionLoading(false);
    }
  };

  // Delete task
  const handleDeleteTask = async (taskId) => {
    const confirmed = await modal.confirm({
      title: 'Xóa nhiệm vụ kiểm kê',
      message: 'Bạn có chắc muốn xóa nhiệm vụ kiểm kê này?',
      variant: 'danger',
      confirmText: 'Xóa nhiệm vụ',
    });
    if (confirmed) {
      try {
        await inventoryAuditService.deleteTask(taskId);
        refreshTasks();
      } catch (error) {
        await modal.alert(
          error.response?.data?.error?.message || 'Không thể xóa nhiệm vụ kiểm kê.',
          'Lỗi',
          { variant: 'danger' },
        );
      }
    }
  };

  const handleExtendDeadline = async () => {
    if (!reviewTask || actionLoading) {
      return;
    }
    if (!extensionDeadline) {
      await modal.alert('Vui lòng chọn thời hạn mới.', 'Thiếu thông tin', { variant: 'warning' });
      return;
    }
    const deadline = parseAuditDeadlineInput(extensionDeadline);
    const currentDeadline = parseAuditDeadline(reviewTask.deadline);
    if (!deadline || !currentDeadline || deadline <= currentDeadline || deadline < new Date()) {
      await modal.alert(
        'Thời hạn mới phải sau thời hạn hiện tại và không nằm trong quá khứ.',
        'Thời hạn không hợp lệ',
        { variant: 'warning' },
      );
      return;
    }
    const reason =
      (reviewTask.extensionRequest?.status === 'pending'
        ? reviewTask.extensionRequest.reason
        : extensionReason
      )?.trim() || '';
    if (!reason) {
      await modal.alert('Vui lòng nhập lý do gia hạn.', 'Thiếu lý do gia hạn', {
        variant: 'warning',
      });
      return;
    }

    setActionLoading(true);
    try {
      const updatedTask = await inventoryAuditService.updateTask(reviewTask.id, {
        deadline: deadline.toISOString(),
        extensionReason: reason,
      });
      setReviewTask(updatedTask);
      setExtensionDeadline('');
      setExtensionReason('');
      refreshTasks();
      await modal.alert('Đã cập nhật thời hạn mới và lưu lịch sử gia hạn.', 'Gia hạn thành công', {
        variant: 'success',
      });
    } catch (error) {
      await modal.alert(getAssignmentErrorMessage(error), 'Không thể gia hạn', {
        variant: 'danger',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleRejectExtension = async () => {
    if (!reviewTask || actionLoading || reviewTask.extensionRequest?.status !== 'pending') {
      return;
    }
    setActionLoading(true);
    try {
      const updatedTask = await inventoryAuditService.rejectDeadlineExtension(reviewTask.id);
      setReviewTask(updatedTask);
      refreshTasks();
      await modal.alert(
        'Đã từ chối gia hạn và tự động gửi các kết quả kiểm kê đã có.',
        'Đã xử lý',
        { variant: 'success' },
      );
    } catch (error) {
      await modal.alert(getAssignmentErrorMessage(error), 'Không thể từ chối gia hạn', {
        variant: 'danger',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status, task = null) => {
    if (task && isTaskOverdue(task)) {
      const overdueLabel =
        status === 'submitted'
          ? 'Quá hạn · Chờ Owner duyệt'
          : task.extensionRequest?.status === 'pending'
            ? 'Quá hạn · Chờ gia hạn'
            : 'Quá hạn';
      return (
        <span className="audit-badge badge-rejected"><AlertTriangle size={12} /> {overdueLabel}</span>
      );
    }
    switch (status) {
      case 'pending':
        return (
          <span className="audit-badge badge-pending">Chờ thực hiện</span>
        );
      case 'in_progress':
        return (
          <span className="audit-badge badge-progress">Đang kiểm kê</span>
        );
      case 'submitted':
        return (
          <span className="audit-badge badge-submitted">Chờ Owner duyệt</span>
        );
      case 'approved':
      case 'completed':
        return (
          <span className="audit-badge badge-approved">Đã duyệt & Cập nhật</span>
        );
      case 'rejected':
        return (
          <span className="audit-badge badge-rejected">Yêu cầu kiểm lại</span>
        );
      default:
        return (
          <span className="audit-badge">{status}</span>
        );
    }
  };

  const latestReport = reviewTask ? reports.find((r) => r.taskId === reviewTask.id) : null;
  const reportVersions = getReportVersions(latestReport);
  const activeReport =
    reportVersions.find((report) => report.id === selectedReportId) || latestReport;
  const isLatestReport = Boolean(latestReport && activeReport?.id === latestReport.id);
  const taskHistory = getTaskAuditHistory(reviewTask, latestReport);
  const historyActionNames = {
    assigned: 'Giao nhiệm vụ',
    in_progress: 'Bắt đầu / tiếp tục kiểm kê',
    submitted: 'Gửi kết quả — Chờ Owner duyệt',
    rejected: 'Yêu cầu kiểm lại',
    approved: 'Owner phê duyệt',
    extension_requested: 'Nhân viên xin gia hạn',
    extension_rejected: 'Owner từ chối gia hạn',
    deadline_extended: 'Gia hạn nhiệm vụ',
  };
  const reviewLocations = activeReport?.locations || reviewTask?.locations || [];
  const locationDisplay = (item) => getAuditLocation(item, reviewLocations, enrichedLocations);

  useEffect(() => {
    setReviewPage(1);
    setExpandedHistoryKey('');
  }, [reviewTask?.id, activeReport?.id, reviewItemFilter, isMobile]);

  const changeReviewPage = (page) => {
    setReviewPage(page);
    setExpandedHistoryKey('');
    reviewItemsHeadingRef.current?.scrollIntoView({ block: 'start' });
    reviewItemsHeadingRef.current?.focus({ preventScroll: true });
  };

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout inventory-audit-page">
      <Sidebar />

      <main className="personnel-main">
        <Header />

        <div className="personnel-content stocktake-manager">
          {syncError && <p role="alert" style={{ color: "#b91c1c" }}>{syncError}</p>}
          {/* Unified Branch Navigation Tabs */}
          <div className="stocktake-nav-tabs">
            <button
              type="button"
              className="stocktake-nav-tab active"
              onClick={() => navigate("/manager/inventory-task-assignment")}
            >
              <ClipboardList size={16} />
              <span>Phân công kiểm kho</span>
            </button>
          </div>

          {/* Heading */}
          <div className="stocktake-heading">
            <div>
              <h1>Phân công & Quản lý kiểm kê</h1>
            </div>

            <div className="stocktake-heading-actions">
              <button
                type="button"
                className="stocktake-primary-btn"
                onClick={openAssignment}
                disabled={loading}
                aria-label="Giao nhiệm vụ kiểm kê"
              >
                <Plus size={18} />
                <span className="stocktake-add-full">Giao nhiệm vụ kiểm kê</span><span className="stocktake-add-short">Giao</span>
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="stocktake-stat-grid">
            <div
              className={`stocktake-stat-card ${statusFilter === "all" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              <span className="stocktake-stat-icon icon-total"><ClipboardList /></span>
              <div>
                <p>Tổng đợt kiểm kê</p>
                <strong>{stats.total}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "pending" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("pending")}
            >
              <span className="stocktake-stat-icon icon-pending"><Clock /></span>
              <div>
                <p>Chờ thực hiện</p>
                <strong>{stats.pending}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "in_progress" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("in_progress")}
            >
              <span className="stocktake-stat-icon icon-progress"><Users /></span>
              <div>
                <p>Đang kiểm kê</p>
                <strong>{stats.inProgress}</strong>
              </div>
            </div>

            <div
              className={`stocktake-stat-card card-alert ${statusFilter === "submitted" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("submitted")}
            >
              <span className="stocktake-stat-icon icon-submitted"><AlertCircle /></span>
              <div>
                <p>Chờ duyệt</p>
                <strong>{stats.submitted}</strong>
              </div>
              {stats.submitted > 0 && <span className="stat-pulse-dot" />}
            </div>

            <div
              className={`stocktake-stat-card ${statusFilter === "approved" ? "card-active" : ""}`}
              onClick={() => setStatusFilter("approved")}
            >
              <span className="stocktake-stat-icon icon-approved"><CheckCircle2 /></span>
              <div>
                <p>Đã duyệt hoàn thành</p>
                <strong>{stats.approved}</strong>
              </div>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="stocktake-filter-bar">
            <div className="filter-search-box">
              <Search size={16} />
              <input
                type="text"
                placeholder="Tìm mã đợt, tên nhiệm vụ, nhân viên, vị trí..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="clear-search-btn" onClick={() => setSearch("")}>
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="filter-selects">
              {isMobile ? <>
                <MobileSelect label="Lọc trạng thái kiểm kê" value={statusFilter} onChange={setStatusFilter} options={STATUS_FILTER_OPTIONS} />
                <MobileSelect label="Lọc kết quả kiểm kê" value={resultFilter} onChange={setResultFilter} options={RESULT_FILTER_OPTIONS} />
              </> : <>
                <select aria-label="Lọc trạng thái kiểm kê" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  {STATUS_FILTER_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
                <select aria-label="Lọc kết quả kiểm kê" value={resultFilter} onChange={(e) => setResultFilter(e.target.value)}>
                  {RESULT_FILTER_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </>}
            </div>
          </div>

          {/* Tasks Table */}
          <div className="stocktake-table-card">
            <table className="stocktake-table">
              <thead>
                <tr>
                  <th>Mã nhiệm vụ</th>
                  <th>Nhân viên phụ trách</th>
                  <th>Hạn hoàn thành</th>
                  <th>Thời gian hoàn thành</th>
                  <th>Trạng thái</th>
                  <th>Kết quả phát hiện</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {visibleTasks.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="stocktake-empty">
                      <div className="empty-state-wrap">
                        <ClipboardList size={40} />
                        <p>Không có nhiệm vụ kiểm kê nào phù hợp bộ lọc.</p>
                        <button
                          type="button"
                          className="stocktake-primary-btn"
                          onClick={openAssignment}
                          disabled={loading}
                        >
                          <Plus size={16} /> Tạo nhiệm vụ mới
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  visibleTasks.map((task) => {
                    const taskReport = reports.find((r) => r.taskId === task.id);
                    const damagedCount = taskReport?.findings?.damagedCount || task.findingsSummary?.damagedCount || 0;
                    const newDamagedCount = taskReport?.findings?.newDamagedCount || task.findingsSummary?.newDamagedCount || 0;
                    const lostCount = taskReport?.findings?.lostCount || task.findingsSummary?.lostCount || 0;
                    const misplacedCount = taskReport?.findings?.wrongLocationCount || task.findingsSummary?.wrongLocationCount || 0;
                    const foundElsewhereCount = taskReport?.findings?.foundElsewhereCount || task.findingsSummary?.foundElsewhereCount || 0;
                    const isSubmitted = task.status === "submitted";
                    const overdue = isTaskOverdue(task);
                    const completedAt = task.completedAt || task.approvedAt || null;

                    return (
                      <tr key={task.id} className={`${isSubmitted ? "row-submitted" : ""} ${overdue ? "row-overdue" : ""}`}>
                        <td data-label="Mã nhiệm vụ">
                          <span className="task-id-code">{task.id}</span>
                          <div className="task-created-time">
                            {formatDateTime(task.createdAt)}
                          </div>
                        </td>
                        <td data-label="Nhân viên phụ trách">
                          <div className="staff-cell">
                            <Users size={14} />
                            <span>{task.staffName || "Chưa phân công"}</span>
                          </div>
                        </td>
                        <td data-label="Hạn hoàn thành">
                          <div className={`deadline-cell ${overdue ? "text-danger" : ""}`}>
                            <Clock size={13} />
                            <span>{formatDateTime(task.deadline)}</span>
                          </div>
                        </td>
                        <td data-label="Thời gian hoàn thành">
                          {completedAt ? (
                            <div className="deadline-cell">
                              <CheckCircle2 size={13} />
                              <span>{formatDateTime(completedAt)}</span>
                            </div>
                          ) : <span className="text-muted">—</span>}
                        </td>
                        <td data-label="Trạng thái">{getStatusBadge(task.status, task)}</td>
                        <td data-label="Kết quả phát hiện">
                          {task.status === "pending" || task.status === "in_progress" ? (
                            <span className="finding-badge finding-pending">Đang chờ thực hiện</span>
                          ) : damagedCount > 0 || lostCount > 0 || misplacedCount > 0 || foundElsewhereCount > 0 ? (
                            <div className="findings-badges">
                              {newDamagedCount > 0 && (
                                <span className="finding-badge badge-damaged" title="Đàn mới bị hỏng">
                                  ⚠️ {newDamagedCount} đàn mới hỏng
                                </span>
                              )}
                              {lostCount > 0 && (
                                <span className="finding-badge badge-lost" title="Đàn bị mất">
                                  ❌ {lostCount} đàn mất
                                </span>
                              )}
                              {misplacedCount > 0 && <span className="finding-badge badge-damaged"><MapPin size={12} /> {misplacedCount} đàn không tìm thấy</span>}
                              {foundElsewhereCount > 0 && <span className="finding-badge badge-damaged"><MapPin size={12} /> {foundElsewhereCount} đàn tìm thấy ở vị trí khác</span>}
                            </div>
                          ) : taskReport?.isPartial ? (
                            <span className="finding-badge finding-pending">Tự động gửi kết quả đã có</span>
                          ) : (
                            <span className="finding-badge badge-matched">
                              <Check size={12} /> Khớp hoàn toàn
                            </span>
                          )}
                        </td>
                        <td data-label="Thao tác" style={{ textAlign: "right" }}>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="stocktake-view-btn"
                              onClick={() => handleOpenReview(task)}
                              title="Xem chi tiết nhiệm vụ"
                            >
                              <Eye size={15} />
                              <span>Xem chi tiết</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* MODAL 1: GIAO NHIỆM VỤ KIỂM KÊ (MULTI-LOCATION ASSIGNMENT) */}
      {showCreateModal && (
        <div className="stocktake-modal-overlay inventory-audit-overlay">
          <div className="stocktake-modal-card modal-large assignment-create-modal" role="dialog" aria-modal="true" aria-labelledby="assignment-create-title">
            <div className="modal-header">
              <div>
                <h2 id="assignment-create-title">Giao nhiệm vụ kiểm kê kho</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Đóng form giao nhiệm vụ"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateTask} noValidate className="modal-body-form assignment-form">
              <div className="assignment-form-content">
              <section className="assignment-details" aria-labelledby="assignment-details-title">
                <h3 id="assignment-details-title"><ClipboardList size={18} /> Thông tin nhiệm vụ</h3>
              <div className="form-meta-grid">
                <div className="form-field">
                  <label htmlFor="assignment-title">Tên nhiệm vụ</label>
                  <input
                    id="assignment-title"
                    type="text"
                    placeholder="VD: Kiểm kê định kỳ Khu A & B..."
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="assignment-staff">Nhân viên kho phụ trách <span className="assignment-required">*</span></label>
                  {isMobile ? <MobileSelect
                    id="assignment-staff"
                    label="Nhân viên kho phụ trách"
                    value={String(formStaffId)}
                    onChange={setFormStaffId}
                    options={[{ value: '', label: '-- Chọn nhân viên kho --' }, ...warehouseStaffUsers.map(user => ({
                      value: String(user.userId || user.id), label: user.fullName || user.username,
                    }))]}
                  /> : <select
                    id="assignment-staff"
                    required
                    value={formStaffId}
                    onChange={(e) => setFormStaffId(e.target.value)}
                  >
                    <option value="">-- Chọn nhân viên kho --</option>
                    {warehouseStaffUsers.map((u) => (
                      <option key={u.userId || u.id} value={u.userId || u.id}>
                        {u.fullName || u.username}
                      </option>
                    ))}
                  </select>}
                  {warehouseStaffUsers.length === 0 && (
                    <small style={{ color: "#d97706", fontSize: "11px", marginTop: "4px", display: "block" }}>
                      * Không tìm thấy nhân viên nào có vai trò Nhân viên kho.
                    </small>
                  )}
                </div>

                <div className="form-field">
                  <label htmlFor="assignment-deadline">Hạn hoàn thành <span className="assignment-required">*</span></label>
                  {isMobile ? <MobileDateTimePicker id="assignment-deadline" label="Hạn hoàn thành"
                    value={formDeadline} onChange={setFormDeadline} min={getAuditDateTimeInputValue()} /> : <input
                    id="assignment-deadline"
                    required
                    type="datetime-local"
                    step={60}
                    min={getAuditDateTimeInputValue()}
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                  />}
                </div>
              </div>

              <div className="form-field full-width">
                <label htmlFor="assignment-note">Ghi chú cho nhân viên</label>
                <textarea
                  id="assignment-note"
                  rows={4}
                  placeholder="Ghi chú nhắc nhở nhân viên lưu ý khi kiểm đếm..."
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                />
              </div>
              </section>

              {/* Multi-Location Picker Section (Phân công Đàn - Phụ kiện theo Khu vực - Dãy) */}
              <section className="location-picker-section" aria-labelledby="assignment-locations-title">
                <div className="location-picker-header">
                  <h3 id="assignment-locations-title"><MapPin size={18} /> Phạm vi kiểm kê</h3>
                  <span className="assignment-selected-count" aria-live="polite">
                    {modalSelectedSummary.locationCount} vị trí đã chọn
                  </span>
                </div>

                {/* Sub-filters for locations */}
                <p className="assignment-location-hint">Khi chọn cả khu vực hoặc dãy, hệ thống bỏ qua ô trống và đàn đã có trong đơn xuất hàng.</p>
                <div className="location-sub-filters">
                  <div className="type-toggle-group">
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "ALL" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("ALL")}
                    >
                      Tất cả ({assignmentLocations.length})
                    </button>
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "INST_ACC" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("INST_ACC")}
                    >
                      Đàn & Phụ kiện ({assignmentLocations.filter((l) => l.locationType !== "SPARE_PART").length})
                    </button>
                    <button
                      type="button"
                      className={`type-toggle-btn ${locationTypeFilter === "SPARE_PART" ? "active" : ""}`}
                      onClick={() => setLocationTypeFilter("SPARE_PART")}
                    >
                      Kệ linh kiện ({assignmentLocations.filter((l) => l.locationType === "SPARE_PART").length})
                    </button>
                  </div>

                  <div className="loc-search-row">
                    {isMobile ? <MobileSelect
                      label="Lọc khu vực kiểm kê"
                      value={locationZoneFilter}
                      onChange={setLocationZoneFilter}
                      options={[{ value: 'ALL', label: 'Tất cả khu vực (Zone)' }, ...zones.map(zone => ({ value: zone, label: zone }))]}
                    /> : <select
                      aria-label="Lọc khu vực kiểm kê"
                      value={locationZoneFilter}
                      onChange={(e) => setLocationZoneFilter(e.target.value)}
                      className="zone-select"
                    >
                      <option value="ALL">Tất cả khu vực (Zone)</option>
                      {zones.map((z) => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </select>}

                    <div className="loc-quick-search">
                      <Search size={14} />
                      <input
                        aria-label="Tìm vị trí kiểm kê"
                        type="text"
                        placeholder="Tìm dãy, khu vực, kệ..."
                        value={locationSearch}
                        onChange={(e) => setLocationSearch(e.target.value)}
                      />
                    </div>
                  </div>
                </div>

                {/* ZONE & AISLE PICKER FOR INSTRUMENTS & ACCESSORIES */}
                {locationTypeFilter !== "SPARE_PART" && (
                  <div className="picker-zones-container">
                    {groupedZones.instAccZones.length === 0 ? (
                      <div className="location-empty-hint">Không tìm thấy khu vực - dãy nào phù hợp.</div>
                    ) : (
                      groupedZones.instAccZones.map((zone) => (
                        <div key={zone.zoneName} className="picker-zone-block">
                          {/* Zone Header */}
                          <div className="picker-zone-header">
                            <div className="picker-zone-title-group">
                              <span className="zone-icon">{zone.isAccessory ? "📦" : "🎹"}</span>
                              <h4 className="picker-zone-title">{zone.zoneName}</h4>
                            </div>

                            <button
                              type="button"
                              className={`zone-toggle-btn ${zone.isAllSelected ? "selected" : ""}`}
                              aria-pressed={zone.isAllSelected}
                              disabled={zone.allLocationIds.length === 0}
                              title={zone.allLocationIds.length === 0 ? "Khu vực không có sản phẩm" : undefined}
                              onClick={() => toggleZone(zone)}
                            >
                              {zone.isAllSelected ? (
                                <>
                                  <CheckSquare size={14} className="text-primary" /> Bỏ chọn cả khu vực
                                </>
                              ) : zone.isPartial ? (
                                <>
                                  <MinusSquare size={14} className="text-warning" /> Chọn cả khu vực
                                </>
                              ) : (
                                <>
                                  <Square size={14} /> Chọn cả khu vực
                                </>
                              )}
                            </button>
                          </div>

                          {/* Aisles Grid in this Zone */}
                          <div className="picker-aisles-grid">
                            {zone.aisles.map((aisle) => {
                              const isExpanded = expandedAisleKeys.has(aisle.aisleKey);

                              return (
                                <div
                                  key={aisle.aisleKey}
                                  className={`aisle-card ${aisle.isSelected ? "selected" : aisle.isPartial ? "partial" : ""}`}
                                  data-empty={aisle.locationIds.length === 0}
                                  onClick={() => toggleAisle(aisle)}
                                >
                                  <div className="aisle-card-header">
                                    <div className="aisle-card-checkbox">
                                      <input
                                        type="checkbox"
                                        checked={aisle.isSelected}
                                        disabled={aisle.locationIds.length === 0}
                                        title={aisle.locationIds.length === 0 ? "Dãy không có sản phẩm" : undefined}
                                        ref={input => { if (input) { input.indeterminate = aisle.isPartial; } }}
                                        aria-label={`Chọn ${aisle.aisleName}, ${zone.zoneName}`}
                                        onClick={event => event.stopPropagation()}
                                        onChange={() => toggleAisle(aisle)}
                                      />
                                    </div>
                                    <div className="aisle-card-title-wrap">
                                      <span className="aisle-card-name">{aisle.aisleName}</span>
                                      <span className={`aisle-badge ${aisle.isAccessory ? "badge-acc" : "badge-inst"}`}>
                                        {aisle.isAccessory ? "📦 Phụ kiện" : "🎹 Đàn piano"}
                                      </span>
                                    </div>
                                    <span className="aisle-loc-count">
                                      {aisle.selectedCount > 0 ? (
                                        <strong className="text-primary">{aisle.selectedCount}/{aisle.locations.length} ô</strong>
                                      ) : (
                                        <span>{aisle.locations.length} ô</span>
                                      )}
                                    </span>
                                  </div>

                                  <div className="aisle-card-body">
                                    {aisle.isAccessory ? (
                                      <div className="aisle-stat-row">
                                        <strong>{aisle.totalAccessoryStock}</strong> sản phẩm phụ kiện ({aisle.accessoryCount} mặt hàng)
                                      </div>
                                    ) : (
                                      <div className="aisle-stat-row">
                                        <strong>{aisle.instrumentCount}</strong> cây đàn
                                        <span className="inst-breakdown">({aisle.newInstCount} mới, {aisle.usedInstCount} cũ)</span>
                                      </div>
                                    )}
                                  </div>

                                  <div className="aisle-card-footer">
                                    <button
                                      type="button"
                                      className="aisle-drawer-toggle"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        toggleExpandAisle(aisle.aisleKey);
                                      }}
                                    >
                                      {isExpanded ? (
                                        <>
                                          <ChevronUp size={13} /> Thu gọn các ô ({aisle.locations.length})
                                        </>
                                      ) : (
                                        <>
                                          <ChevronDown size={13} /> Xem danh sách ô ({aisle.locations.length})
                                        </>
                                      )}
                                    </button>
                                  </div>

                                  {/* Collapsible cells drawer */}
                                  {isExpanded && (
                                    <div className="aisle-cells-drawer" onClick={(e) => e.stopPropagation()}>
                                      <div className="drawer-cells-list">
                                        {aisle.locations.map((loc) => {
                                          const isLocSelected = selectedLocationIds.has(loc.locationId);
                                          return (
                                            <div
                                              key={loc.locationId}
                                              className={`drawer-cell-item ${isLocSelected ? "selected" : ""} ${loc.outbound.length ? "has-outbound" : ""}`}
                                              role="checkbox"
                                              aria-checked={isLocSelected}
                                              aria-disabled={!loc.hasProducts}
                                              title={loc.outbound.length ? "Đàn đã có trong đơn xuất hàng" : !loc.hasProducts ? "Vị trí không có sản phẩm" : undefined}
                                              tabIndex={loc.hasProducts ? 0 : -1}
                                              onKeyDown={event => {
                                                if (event.key === ' ' || event.key === 'Enter') {
                                                  event.preventDefault();
                                                  toggleLocation(loc.locationId);
                                                }
                                              }}
                                              onClick={() => toggleLocation(loc.locationId)}
                                            >
                                              <span className="cell-checkbox">
                                                {isLocSelected ? <CheckSquare size={14} className="text-primary" /> : <Square size={14} />}
                                              </span>
                                              <span className="cell-name">{loc.locationName}</span>

                                              {loc.instruments?.length > 0 && (
                                                <span className="cell-items-tag">
                                                  {loc.instruments.map((i) => `${i.modelName || i.model?.modelName || "Chưa có model"} - ${i.serialNumber || "Chưa có serial"}`).join(", ")}
                                                </span>
                                              )}
                                              {loc.totalAccessoryStock > 0 && (
                                                <span className="cell-items-tag">
                                                  {loc.accessories.map((a) => `${a.accessoryName || a.name} (x${a.stockQuantity ?? a.quantity ?? a.stock ?? 0})`).join(", ")}
                                                </span>
                                              )}
                                              {loc.outbound.length > 0 && (
                                                <span className="cell-outbound-tag">
                                                  {loc.outbound.map((i) => i.serialNumber || i.inventoryNumber).join(', ')}
                                                  <br />Đã có trong đơn xuất hàng
                                                </span>
                                              )}
                                              {!loc.hasProducts && !loc.outbound.length && (
                                                <span className="cell-empty-tag">(Ô trống)</span>
                                              )}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* SPARE PART RACKS SECTION */}
                {(locationTypeFilter === "ALL" || locationTypeFilter === "SPARE_PART") && (
                  <div style={{ marginTop: locationTypeFilter === "ALL" ? "14px" : "0" }}>
                    {locationTypeFilter === "ALL" && (
                      <div style={{ marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ fontSize: "15px" }}>📦</span>
                        <strong style={{ fontSize: "13px", color: "#0f172a" }}>KỆ LƯU TRỮ LINH KIỆN</strong>
                        <span style={{ fontSize: "11.5px", color: "#64748b" }}>({groupedZones.sparePartLocs.length} kệ)</span>
                      </div>
                    )}
                    <div className="spare-parts-rack-grid">
                      {groupedZones.sparePartLocs.length === 0 ? (
                        <div className="location-empty-hint">Không tìm thấy kệ linh kiện nào.</div>
                      ) : (
                        groupedZones.sparePartLocs.map((loc) => {
                          const isSelected = selectedLocationIds.has(loc.locationId);
                          const locationLabel = loc.locationName || (loc.rack ? `Kệ ${loc.rack}` : "Kệ linh kiện");
                          return (
                            <div
                              key={loc.locationId}
                              className={`loc-card-item ${isSelected ? "selected" : ""} type-SPARE_PART`}
                              role="checkbox"
                              aria-checked={isSelected}
                              aria-disabled={!loc.hasProducts}
                              title={!loc.hasProducts ? "Vị trí không có sản phẩm" : undefined}
                              aria-label={`Chọn ${locationLabel}`}
                              tabIndex={loc.hasProducts ? 0 : -1}
                              onKeyDown={event => {
                                if (event.key === ' ' || event.key === 'Enter') {
                                  event.preventDefault();
                                  toggleLocation(loc.locationId);
                                }
                              }}
                              onClick={() => toggleLocation(loc.locationId)}
                            >
                              <div className="loc-card-top">
                                <span className="loc-checkbox">
                                  {isSelected ? <CheckSquare size={18} className="text-primary" /> : <Square size={18} />}
                                </span>
                                <span className="loc-type-tag tag-SPARE_PART">📦 Kệ linh kiện</span>
                              </div>
                              <div className="loc-card-title">{locationLabel}</div>
                              <div className="loc-card-meta">
                                <span>Khu: <strong>{loc.zone || "—"}</strong></span>
                                {loc.aisle && <span>Dãy: <strong>{loc.aisle}</strong></span>}
                              </div>
                              <div className="loc-card-contents">
                                <div className="loc-box-info">
                                  <strong>{loc.containerCount}{loc.quantityBox ? ` / ${loc.quantityBox}` : ""}</strong> thùng
                                  {loc.totalPartQuantity > 0 ? (
                                    <span className="inst-breakdown" style={{ display: "block", fontSize: "11px", color: "#64748b", marginTop: "2px" }}>
                                      ({loc.totalPartQuantity} linh kiện)
                                    </span>
                                  ) : (
                                    <span className="inst-breakdown" style={{ display: "block", fontSize: "11px", color: "#94a3b8", marginTop: "2px" }}>
                                      (Kệ trống)
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {/* Selection Summary Bar */}
                <div className="modal-selection-summary">
                  <div className="summary-left" style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span>Đã chọn: <strong>{modalSelectedSummary.aisleCount}</strong> dãy • <strong>{modalSelectedSummary.locationCount}</strong> vị trí lưu kho</span>
                    <span className="divider">•</span>
                    <span><strong>{modalSelectedSummary.instCount}</strong> cây đàn ({modalSelectedSummary.newInst} mới, {modalSelectedSummary.usedInst} cũ)</span>
                    {modalSelectedSummary.accStock > 0 && (
                      <>
                        <span className="divider">•</span>
                        <span><strong>{modalSelectedSummary.accStock}</strong> sản phẩm phụ kiện ({modalSelectedSummary.accCount} loại)</span>
                      </>
                    )}
                    <span className="divider">•</span>
                    <span><strong>{modalSelectedSummary.boxCount}</strong> thùng linh kiện</span>
                  </div>
                </div>
              </section>
              </div>

              {/* Modal Footer */}
              <div className="modal-footer assignment-footer">
                <span className="assignment-footer-count"><MapPin size={16} /> <strong>{selectedLocationIds.size}</strong> vị trí đã chọn</span>
                <div className="assignment-footer-actions">
                <button
                  type="button"
                  className="stocktake-secondary-btn"
                  onClick={() => setShowCreateModal(false)}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="stocktake-primary-btn"
                  disabled={assignmentLoading}
                >
                  <Send size={16} /> {assignmentLoading ? "Đang giao nhiệm vụ..." : "Giao nhiệm vụ"}
                </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: XEM & DUYỆT BÁO CÁO KIỂM KÊ (MANAGER REVIEW & APPROVAL) */}
      {reviewTask && (
        <div className="stocktake-modal-overlay inventory-audit-overlay">
          <div className="stocktake-modal-card modal-large review-modal-card" role="dialog" aria-modal="true" aria-labelledby="audit-review-title">
            <div className="modal-header">
              <div>
                <div className="modal-eyebrow-row">
                  <span className="audit-review-eyebrow">Kết quả kiểm kê</span>
                  {getStatusBadge(reviewTask.status, reviewTask)}
                </div>
                <h2 id="audit-review-title">{reviewTask.title}</h2>
                <p className="audit-review-code">Mã nhiệm vụ: {reviewTask.id}</p>
                <dl className="audit-review-meta">
                  <div><dt>Nhân viên kiểm kê</dt><dd>{reviewTask.staffName}</dd></div>
                  <div><dt>Thời gian giao</dt><dd>{formatDateTime(reviewTask.createdAt)}</dd></div>
                  <div><dt>Hạn hoàn thành</dt><dd>{formatDateTime(reviewTask.deadline)}</dd></div>
                </dl>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Đóng kết quả kiểm kê"
                onClick={() => setReviewTask(null)}
              >
                <X size={20} />
              </button>
            </div>

            <div className="modal-body-review">
              {reviewTask.stockApplicationError && <p role="alert" className="audit-history-hint">
                Chưa cập nhật được tồn kho: {reviewTask.stockApplicationError}
              </p>}
              {isTaskOverdue(reviewTask) && (
                <section className="assignment-details" aria-labelledby="deadline-extension-title">
                  <h3 id="deadline-extension-title"><Clock size={18} /> Xử lý nhiệm vụ quá hạn</h3>
                  <p className="audit-history-hint">
                    Nhân viên cần được gia hạn trước khi gửi kết quả kiểm kê. Owner đặt thời hạn mới bên dưới.
                  </p>
                  {reviewTask.extensionRequest?.status === "pending" && (
                    <div className="audit-history-hint" role="status">
                      <strong>Yêu cầu gia hạn từ {reviewTask.extensionRequest.requestedBy}</strong>
                      <p>Gửi lúc {formatDateTime(reviewTask.extensionRequest.requestedAt)}</p>
                      <p>Duyệt gia hạn để nhân viên tiếp tục kiểm kê. Nếu từ chối, hệ thống tự động gửi các kết quả đã có.</p>
                    </div>
                  )}
                  <div className="form-meta-grid">
                    <div className="form-field">
                      <label htmlFor="extension-deadline">Thời hạn mới <span className="assignment-required">*</span></label>
                      {isMobile ? <MobileDateTimePicker id="extension-deadline" label="Thời hạn mới"
                        value={extensionDeadline} onChange={setExtensionDeadline} min={getAuditDateTimeInputValue()} /> : <input
                        id="extension-deadline"
                        type="datetime-local"
                        step={60}
                        min={getAuditDateTimeInputValue()}
                        value={extensionDeadline}
                        onChange={(event) => setExtensionDeadline(event.target.value)}
                      />}
                    </div>
                    <div className="form-field">
                      <label htmlFor="extension-reason">
                        {reviewTask.extensionRequest?.status === "pending" ? "Lý do gia hạn nhân viên gửi" : "Lý do gia hạn"}
                        {reviewTask.extensionRequest?.status !== "pending" && <span className="assignment-required"> *</span>}
                      </label>
                      {reviewTask.extensionRequest?.status === "pending" ? (
                        <textarea id="extension-reason" rows={3} readOnly value={reviewTask.extensionRequest.reason || ""} />
                      ) : <input
                        id="extension-reason"
                        type="text"
                        maxLength={500}
                        placeholder="Nhập lý do cần gia hạn nhiệm vụ..."
                        value={extensionReason}
                        onChange={(event) => setExtensionReason(event.target.value)}
                      />}
                    </div>
                    <div className="form-field">
                      <label>&nbsp;</label>
                      <button type="button" className="stocktake-primary-btn" disabled={actionLoading} onClick={handleExtendDeadline}>
                        <Clock size={15} /> {actionLoading ? "Đang cập nhật..." : reviewTask.extensionRequest?.status === "pending" ? "Duyệt và gia hạn" : "Cập nhật thời hạn"}
                      </button>
                      {reviewTask.extensionRequest?.status === "pending" && (
                        <button type="button" className="stocktake-secondary-btn" disabled={actionLoading} onClick={handleRejectExtension}>
                          Từ chối và gửi kết quả đã có
                        </button>
                      )}
                    </div>
                  </div>
                </section>
              )}
              <section className="audit-review-history" aria-label="Lịch sử kiểm kê">
                <div className="audit-review-tools">
                <div>
                <h3><FileText size={18} aria-hidden="true" /> Báo cáo đang xem</h3>
                {reportVersions.length > 0 && <label className="audit-version-picker">
                  <span>Lần gửi kết quả</span>
                  <select value={activeReport?.id || ''} onChange={event => { setSelectedReportId(event.target.value); setExpandedHistoryKey(''); setReviewItemFilter('all'); }}>
                    {reportVersions.map((report, index) => <option key={report.id} value={report.id}>
                      {index === 0 ? 'Mới nhất' : `Lần gửi trước ${reportVersions.length - index}`} · {formatAuditTime(report.submittedAt)} · {report.submittedBy}
                    </option>)}
                  </select>
                </label>}
                {!isLatestReport && <p className="audit-report-archive-notice" role="status">Đang xem báo cáo cũ. Chọn bản mới nhất để duyệt hoặc yêu cầu kiểm lại.</p>}
                </div>
                <details className="audit-task-timeline">
                  <summary>Lịch sử xử lý nhiệm vụ ({taskHistory.length} mốc)</summary>
                  <ol className="audit-history-list">
                    {taskHistory.map(event => <li key={event.id}>
                      <strong>{historyActionNames[event.action] || event.action}</strong>
                      <span>{formatAuditTime(event.at)} · {event.actorName || 'Chưa ghi nhận người thực hiện'}</span>
                      {event.note && <p>{event.note}</p>}
                    </li>)}
                  </ol>
                </details>
                </div>
              </section>
              {/* Alert Callouts if there are Damaged New Pianos or Lost Pianos */}
              {activeReport && (
                <>
                  {/* Alert 1: New Pianos Damaged */}
                  {(activeReport.findings?.damagedInstruments || []).length > 0 && (
                    <div className="audit-critical-callout callout-warning">
                      <div className="callout-header">
                        <AlertTriangle size={20} />
                        <h4>Phát hiện {(activeReport.findings.damagedInstruments || []).length} đàn bị hư hỏng</h4>
                      </div>
                      <p className="callout-action-desc">
                        ⚡ <strong>Quy định nghiệp vụ khi Quản lý duyệt:</strong> Đối với các cây <em>đàn mới</em> bị hỏng trong danh sách, hệ thống sẽ tự động chuyển phân loại sang <strong>Đàn cũ</strong> và trạng thái là <strong>Chưa sửa chữa</strong>.
                      </p>
                      <div className="callout-table-wrap">
                        <table className="mini-audit-table">
                          <thead>
                            <tr>
                              <th>Số Serial đàn</th>
                              <th>Tên đàn</th>
                              <th>Phân loại ban đầu</th>
                              <th>Mô tả hư hỏng</th>
                              <th>Chuyển đổi sau duyệt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.findings.damagedInstruments.map((item, idx) => (
                              <tr key={idx}>
                                <td>
                                  <strong>{item.serialNumber || item.inventoryNumber || item.instrumentId}</strong>
                                </td>
                                <td>{item.name}</td>
                                <td>
                                  <span className={`pill-cond ${item.isNewDamaged ? "cond-new" : "cond-used"}`}>
                                    {item.isNewDamaged ? "Đàn mới (New)" : "Đàn cũ (Used)"}
                                  </span>
                                </td>
                                <td className="text-danger font-medium">{item.note || "Hư hại vật lý"}</td>
                                <td>
                                  {item.isNewDamaged ? (
                                    <span className="auto-change-badge">
                                      ➡️ Đàn cũ • Chưa sửa chữa
                                    </span>
                                  ) : (
                                    <span className="auto-change-badge">
                                      ➡️ Giữ Đàn cũ • Chưa sửa chữa
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Alert 2: Lost Pianos */}
                  {(activeReport.findings?.lostInstruments || []).length > 0 && (
                    <div className="audit-critical-callout callout-danger">
                      <div className="callout-header">
                        <AlertCircle size={20} />
                        <h4>Phát hiện {(activeReport.findings.lostInstruments || []).length} đàn bị mất / thất lạc</h4>
                      </div>
                      <div className="callout-table-wrap">
                        <table className="mini-audit-table">
                          <thead>
                            <tr>
                              <th>Số Serial đàn</th>
                              <th>Tên đàn</th>
                              <th>Vị trí</th>
                              <th>Ghi chú báo mất</th>
                              <th>Chuyển đổi sau duyệt</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.findings.lostInstruments.map((item, idx) => (
                              <tr key={idx}>
                                <td>
                                  <strong>{item.serialNumber || item.inventoryNumber || item.instrumentId}</strong>
                                </td>
                                <td>{item.name}</td>
                                <td><strong>{locationDisplay(item.rawItem || item).name}</strong><span className="zone-sub">{locationDisplay(item.rawItem || item).detail}</span></td>
                                <td className="text-danger font-medium">{item.note || "Không tìm thấy đàn tại vị trí"}</td>
                                <td>
                                  <span className="auto-change-badge badge-lost-change">
                                    ➡️ Trạng thái: Bị mất
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Staff Notes */}
                  {activeReport.generalNote && (
                    <div className="staff-note-box">
                      <FileText size={16} />
                      <div>
                        <strong>Ghi chú tổng kết của nhân viên ({activeReport.submittedBy}):</strong>
                        <p>{activeReport.generalNote}</p>
                      </div>
                    </div>
                  )}
                </>
              )}

              {(activeReport?.findings?.wrongLocationCount || 0) > 0 && (
                <div className="audit-critical-callout callout-warning">
                  <h4><MapPin size={18} /> {activeReport.findings.wrongLocationCount} đàn không tìm thấy</h4>
                  <p>Cần kiểm tra lại các đàn chưa tìm thấy tại vị trí được giao:</p>
                  <ul>{(activeReport.findings.wrongLocationInstruments || []).map(item => (
                    <li key={item.instrumentId}>
                      <strong>{item.name || item.serialNumber}</strong>
                      {item.note && <span> · {item.note}</span>}
                    </li>
                  ))}</ul>
                </div>
              )}
              {/* Full Details of Items in Task */}
              {activeReport?.isPartial && <p className="audit-history-hint" role="status">
                Báo cáo được tự động gửi sau khi Owner từ chối gia hạn, gồm các kết quả đã có. Mục chưa kiểm tra không được tự tính là thiếu hoặc mất hàng.
              </p>}
              {(() => {
                const items = [...(activeReport?.items || reviewTask.items || [])];
                // If spare part locations don't have container items in older snapshots, enrich from enrichedLocations
                reviewLocations.forEach((loc) => {
                  if (loc.locationType === "SPARE_PART") {
                    const hasContainers = items.some(
                      (it) => String(it.locationId) === String(loc.locationId) && it.type !== "INSTRUMENT"
                    );
                    if (!hasContainers && !activeReport) {
                      const enrichedLoc = enrichedLocations.find(
                        (l) => String(l.locationId) === String(loc.locationId)
                      );
                      if (enrichedLoc && Array.isArray(enrichedLoc.containers)) {
                        enrichedLoc.containers.forEach((c, cIdx) => {
                          items.push({
                            type: "SPARE_PART_CONTAINER",
                            locationId: loc.locationId,
                            locationCode: loc.locationCode,
                            locationName: loc.locationName,
                            zone: loc.zone,
                            containerId: c.containerId || `BOX-${loc.locationId}-${cIdx + 1}`,
                            containerCode: c.containerCode || c.boxCode || c.containerName || `Thùng #${cIdx + 1}`,
                            sparePartId: c.sparePartId,
                            sparePartName: c.sparePartName || c.partName || "Linh kiện",
                            unit: c.unit,
                            expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
                          });
                        });
                      }
                    }
                  }
                });

                const rows = items.map(item => ({ item, result: getAuditItemResult(item, activeReport) }));
                const incomplete = row => !row.result.status || row.result.status === 'trace_pending' || row.result.actual == null;
                const needsAttention = row => !incomplete(row) && !['normal', 'good'].includes(row.result.status);
                const attentionCount = rows.filter(needsAttention).length;
                const incompleteCount = rows.filter(incomplete).length;
                const matchingCount = rows.length - attentionCount - incompleteCount;
                const visibleRows = rows.filter(row => reviewItemFilter === 'attention' ? needsAttention(row)
                  : reviewItemFilter === 'incomplete' ? incomplete(row) : true);
                const pageCount = Math.max(1, Math.ceil(visibleRows.length / MOBILE_REVIEW_PAGE_SIZE));
                const currentPage = Math.min(reviewPage, pageCount);
                const pageStart = (currentPage - 1) * MOBILE_REVIEW_PAGE_SIZE;
                const pageEnd = Math.min(pageStart + MOBILE_REVIEW_PAGE_SIZE, visibleRows.length);
                const pageRows = isMobile ? visibleRows.slice(pageStart, pageEnd) : visibleRows;
                const foundCount = rows.filter(row => row.result.status === 'found_elsewhere').length;
                return (
                  <div className="review-items-container">
                    <div className="audit-result-overview" aria-label="Tổng quan kết quả">
                      <div><span>Tổng vật phẩm</span><strong>{items.length}<small> mục</small></strong></div>
                      <div className="overview-matched"><span>Khớp hệ thống</span><strong>{matchingCount}<small> mục</small></strong></div>
                      <div className="overview-attention"><span>Cần chú ý</span><strong>{attentionCount}<small> mục</small></strong></div>
                      <div><span>Chưa hoàn tất</span><strong>{incompleteCount}<small> mục</small></strong></div>
                    </div>
                    {foundCount > 0 && <p className="audit-found-notice"><MapPin size={18} aria-hidden="true" /><span><strong>{foundCount} đàn được tìm thấy tại vị trí khác.</strong> Xem vị trí tìm thấy và chuỗi đối chiếu ngay bên dưới từng đàn.</span></p>}
                    <div className="review-items-header">
                      <h3 ref={reviewItemsHeadingRef} tabIndex={-1}>Chi tiết kết quả kiểm kê</h3>
                      <span className="review-items-count">{visibleRows.length} / {items.length} mục</span>
                    </div>
                    <div className="audit-result-filters" role="group" aria-label="Lọc kết quả kiểm kê">
                      {[['all', 'Tất cả', items.length], ['attention', 'Cần chú ý', attentionCount], ['incomplete', 'Chưa hoàn tất', incompleteCount]].map(([value, text, count]) =>
                        <button key={value} type="button" aria-pressed={reviewItemFilter === value} onClick={() => setReviewItemFilter(value)}>{text}<span>{count}</span></button>)}
                    </div>
                    <p className="audit-quantity-explanation">SL thực tế được ghi nhận tại vị trí kiểm kê. Đàn tìm thấy ở vị trí khác có SL tại ô ban đầu là 0, không phải báo mất đàn.</p>
                    <div className="review-items-table-wrap" id="audit-review-items">
                      <table className="review-items-table">
                        <colgroup>
                          <col style={{ width: "10%" }} />
                          <col style={{ width: "18%" }} />
                          <col style={{ width: "17%" }} />
                          <col style={{ width: "7%" }} />
                          <col style={{ width: "8%" }} />
                          <col style={{ width: "20%" }} />
                          <col style={{ width: "10%" }} />
                          <col style={{ width: "10%" }} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th>Loại</th>
                            <th>Vị trí theo hệ thống</th>
                            <th>Số Serial / Vật phẩm</th>
                            <th className="text-center">SL hệ thống</th>
                            <th className="text-center">SL thực tế tại vị trí</th>
                            <th>Tình trạng</th>
                            <th>Ghi chú</th>
                            <th className="text-center">Truy vết</th>
                          </tr>
                        </thead>
                        <tbody>
                          {!visibleRows.length && <tr className="audit-empty-row"><td colSpan={8}>Không có vật phẩm trong nhóm kết quả này.</td></tr>}
                          {pageRows.map(({ item: it, result }, idx) => {
                            const isInst = it.type === "INSTRUMENT";
                            const isAccessory = it.type === "ACCESSORY";
                            const status = result.status;
                            const StatusIcon = ({ normal: CheckCircle2, wrong_location: MapPin, found_elsewhere: MapPin, trace_pending: Clock, good: PackageCheck, shortage: PackageMinus,
                              surplus: PackagePlus, damaged: AlertTriangle, damaged_box: AlertTriangle, lost: PackageX })[status] || Clock;
                            const label = isInst ? ({ normal: 'Đúng vị trí', wrong_location: 'Không tìm thấy', found_elsewhere: 'Tìm thấy tại vị trí khác', trace_pending: 'Đối chiếu chưa hoàn tất', damaged: 'Bị hỏng', lost: 'Bị mất (báo cáo cũ)' })[status] || 'Chưa kiểm tra' : formatContainerStatus(status);
                            const badgeClass = status === 'found_elsewhere' ? 'res-badge res-found' : status === 'trace_pending' ? 'res-badge res-pending'
                              : status === 'normal' ? 'res-badge res-ok' : status === 'wrong_location' ? 'res-badge res-damaged' : getContainerBadgeClass(status);
                            const position = locationDisplay(it);
                            const key = auditItemKey(it);
                            const expanded = expandedHistoryKey === key;
                            return (
                              <Fragment key={`${key}-${idx}`}>
                                <tr className={`row-item-${status}`}>
                                  <td data-label="Loại">
                                    <span className={`pill-type ${isInst ? "type-inst" : isAccessory ? "type-acc" : "type-part"}`}>
                                      {isInst ? "Đàn piano" : isAccessory ? "Phụ kiện" : "Linh kiện"}
                                    </span>
                                  </td>
                                  <td data-label="Vị trí theo hệ thống">
                                    <strong className="item-pos-name">{position.name}</strong>
                                    <span className="zone-sub">{position.detail}</span>
                                  </td>
                                  <td data-label="Vật phẩm">
                                    {isInst ? (
                                      <><strong className="mono-serial">{it.serialNumber || it.inventoryNumber || "—"}</strong>
                                      {(it.modelName || it.name) && <span className="zone-sub">{it.modelName || it.name}</span>}</>
                                    ) : (
                                      <>
                                        <strong className="item-name">{it.name || it.accessoryName || it.sparePartName}</strong>
                                        <div className="mono-sub">{it.containerCode ? `Thùng: ${it.containerCode}` : it.accessoryCode || ""}</div>
                                      </>
                                    )}
                                  </td>
                                  <td data-label="SL hệ thống" className="text-center font-medium">{result.expected}</td>
                                  <td data-label="SL thực tế tại vị trí" className={`text-center audit-actual-quantity ${result.actual != null && Number(result.actual) !== Number(result.expected) ? 'quantity-different' : ''}`}><strong>{result.actual ?? '—'}</strong></td>
                                  <td data-label="Tình trạng">
                                    <span className={badgeClass}>
                                      <StatusIcon size={13} aria-hidden="true" />
                                      <span>{label}</span>
                                    </span>
                                    {status === 'found_elsewhere' && <span className="audit-found-location"><MapPin size={13} aria-hidden="true" />{result.locationTrace.foundLocationLabel || result.locationTrace.steps?.at(-1)?.locationLabel}</span>}
                                  </td>
                                  <td data-label="Ghi chú">
                                    <span className="item-note-text" title={result.note || ""}>{result.note || '—'}</span>
                                  </td>
                                  <td data-label="Truy vết" className="text-center">
                                    <button
                                      type="button"
                                      className="audit-history-link"
                                      aria-expanded={expanded}
                                      onClick={() => setExpandedHistoryKey(expanded ? '' : key)}
                                      title={expanded ? 'Thu gọn lịch sử' : 'Xem lịch sử nhập/xuất/di chuyển'}
                                    >
                                      <History size={13} aria-hidden="true" />
                                      <span>{expanded ? 'Thu gọn' : 'Lịch sử'}</span>
                                    </button>
                                  </td>
                                </tr>
                                {isInst && result.locationTrace?.enabled && <tr className="audit-history-row audit-trace-row"><td colSpan={8}>
                                  <InstrumentLocationTrace instrument={it} location={reviewLocations.find(loc => String(loc.locationId) === String(it.locationId)) || it}
                                    trace={result.locationTrace} locations={enrichedLocations} readOnly />
                                </td></tr>}
                                {expanded && (
                                  <tr className="audit-history-row">
                                    <td colSpan={8}>
                                      <InventoryAuditItemHistory item={it} taskId={reviewTask.id} currentReportId={activeReport?.id} tasks={tasks} reports={reports} locations={enrichedLocations} />
                                    </td>
                                  </tr>
                                )}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {isMobile && visibleRows.length > 0 && <div className="pb-pagination-bar"><PaginationSummary count={pageRows.length} total={visibleRows.length} label="mục" /><Pagination page={currentPage} totalPages={pageCount} onChange={changeReviewPage} /></div>}
                  </div>
                );
              })()}

              {/* Approval History if already approved */}
              {reviewTask.status === "approved" && (
                <div className="approval-history-box">
                  <ShieldCheck size={20} className="text-success" />
                  <div>
                    <strong>Đã phê duyệt bởi: {reviewTask.approvedBy || "Quản lý kho"}</strong>
                    <p>Thời gian: {formatDateTime(reviewTask.approvedAt)}</p>
                    {reviewTask.managerNotes && (
                      <p className="mt-1">Ý kiến chỉ đạo: <em>{reviewTask.managerNotes}</em></p>
                    )}
                  </div>
                </div>
              )}

              {/* Rejection History if rejected */}
              {reviewTask.status === "rejected" && (
                <div className="rejection-history-box">
                  <RotateCcw size={20} className="text-danger" />
                  <div>
                    <strong>Yêu cầu kiểm tra lại bởi: {reviewTask.rejectedBy || "Quản lý kho"}</strong>
                    <p>Lý do: <em>{reviewTask.rejectionReason}</em></p>
                  </div>
                </div>
              )}

              {/* Manager Feedback Input for Submitted Tasks */}
              {reviewTask.status === "submitted" && isLatestReport && (
                <div className="manager-action-section">
                  <label htmlFor="audit-manager-note">Ý kiến của Quản lý <span className="audit-optional-label">(tùy chọn)</span></label>
                  <textarea
                    id="audit-manager-note"
                    rows={2}
                    placeholder="Nhập ý kiến chỉ đạo, yêu cầu chuyển sửa chữa hoặc lưu ý nhập hàng bổ sung..."
                    value={managerNotes}
                    onChange={(e) => setManagerNotes(e.target.value)}
                  />

                  {showRejectInput && (
                    <div className="reject-reason-box mt-3">
                      <label htmlFor="recheck-reason" className="text-danger">Lý do yêu cầu kiểm tra lại *</label>
                      <input
                        id="recheck-reason"
                        type="text"
                        maxLength={500}
                        placeholder="VD: Số lượng tại Kệ A-01 chưa khớp với phiếu nhập sáng nay, vui lòng kiểm lại..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                      />
                      <label htmlFor="recheck-deadline" className="text-danger">Hạn hoàn thành kiểm kê lại *</label>
                      {isMobile ? <MobileDateTimePicker id="recheck-deadline" label="Hạn hoàn thành kiểm kê lại"
                        value={recheckDeadline} onChange={setRecheckDeadline} min={getAuditDateTimeInputValue()} /> : <input
                        id="recheck-deadline"
                        type="datetime-local"
                        step={60}
                        required
                        min={getAuditDateTimeInputValue()}
                        value={recheckDeadline}
                        onChange={event => setRecheckDeadline(event.target.value)}
                      />}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="modal-footer">
              <button
                type="button"
                className="stocktake-secondary-btn"
                onClick={() => setReviewTask(null)}
              >
                Đóng
              </button>

              {reviewTask.status === "submitted" && isLatestReport && (
                <div className="footer-approval-actions">
                  {!showRejectInput ? (
                    <button
                      type="button"
                      className="reject-toggle-btn"
                      onClick={() => setShowRejectInput(true)}
                    >
                      <RotateCcw size={15} /> Yêu cầu kiểm lại
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="reject-confirm-btn"
                      onClick={handleRejectReport}
                      disabled={actionLoading}
                    >
                      Xác nhận yêu cầu kiểm lại
                    </button>
                  )}

                  <button
                    type="button"
                    className="stocktake-primary-btn approve-btn"
                    onClick={handleApproveReport}
                    disabled={actionLoading}
                  >
                    {actionLoading ? (
                      <RefreshCw size={16} className="spin-icon" />
                    ) : (
                      <CheckCircle2 size={16} />
                    )}
                    <span>Phê duyệt & Cập nhật kho</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
