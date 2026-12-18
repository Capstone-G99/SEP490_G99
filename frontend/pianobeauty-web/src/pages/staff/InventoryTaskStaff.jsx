import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import {
  ClipboardCheck,
  Clock3,
  CheckCircle2,
  AlertTriangle,
  Search,
  Send,
  RefreshCw,
  PackageCheck,
  MapPin,
  CalendarDays,
  Warehouse,
  Check,
  X,
  AlertCircle,
  FileText,
  Boxes,
  Music,
  User,
  ShieldCheck,
  RotateCcw,
  ClipboardList,
  PackagePlus,
  PackageMinus,
  PackageX,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import MobileSelect from '../../components/common/MobileSelect';
import inventoryAuditService, {
  isAuditTaskAssignedToUser,
} from '../../api/inventoryAuditService.js';
import { getCurrentUser } from '../../api/authStorage.js';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import { warehouseLocationService } from '../../api/masterDataService.js';
import sparePartService from '../../api/sparePartService.js';
import { getInventoryInspectionProgress } from '../../services/inventoryInspectionProgress';
import { formatDateTime } from '../../utils/dateUtils';
import { isTaskOverdue } from '../../utils/inventoryAuditDeadline.js';
import InstrumentLocationTrace from '../../components/inventory/InstrumentLocationTrace.jsx';
import {
  getLocationTraceState,
  isInstrumentInspectionComplete,
  traceLocationLabel,
} from '../../services/inventoryLocationTrace.js';
import {
  changeInspectionStatus,
  changeInspectionQuantity,
  getExpectedQuantity,
  isInspectionResultValid,
  getInspectionUnit,
  getInspectionInstrumentDetails,
  groupInspectionLocations,
} from '../../services/inventoryInspectionRules.js';
import './InventoryTaskStaff.css';
import '../inventory/InventoryAuditResponsive.css';
import './InventoryTaskWorkbench.css';

const MOBILE_LOCATION_VIEWPORT = '(max-width: 768px)';
const normalizeWorkspaceSearch = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();

function InspectionLocationSelect({ id, label, value, options, onChange, isMobile, emptyLabel }) {
  const disabled = options.length === 0;
  const choices = disabled ? [{ value: '', label: emptyLabel }] : options;
  return (
    <div className="staff-location-field">
      <label htmlFor={id}>{label}</label>
      {isMobile ? (
        <MobileSelect
          id={id}
          label={label}
          value={value}
          options={choices}
          onChange={onChange}
          disabled={disabled}
        />
      ) : (
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {choices.map((option) => (
            <option
              key={option.value}
              value={option.value}
            >
              {option.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

function InspectionStatusSelect({
  value,
  onChange,
  disabled,
  label,
  expectedQuantity,
  accessory = false,
}) {
  const legacyAccessoryStatus = accessory && ['damaged', 'damaged_box', 'lost'].includes(value);
  if (disabled && legacyAccessoryStatus) {
    return (
      <span aria-label={label}>{value === 'lost' ? 'Thất lạc / Mất' : 'Hư hỏng'} (báo cáo cũ)</span>
    );
  }
  const selectedValue = legacyAccessoryStatus ? '' : value;
  const Icon =
    {
      good: PackageCheck,
      shortage: PackageMinus,
      surplus: PackagePlus,
      damaged: AlertTriangle,
      damaged_box: AlertTriangle,
      lost: PackageX,
    }[selectedValue] || ClipboardCheck;
  return (
    <div className={`inspection-status-control status-${selectedValue || 'pending'}`}>
      <Icon
        size={18}
        aria-hidden="true"
      />
      <select
        disabled={disabled}
        value={selectedValue || ''}
        aria-label={label}
        onChange={onChange}
        className={`box-status-select ${!selectedValue ? 'select-unselected' : ''}`}
      >
        <option value="">Chọn tình trạng</option>
        <option value="good">Đầy đủ & Nguyên vẹn</option>
        <option
          value="shortage"
          disabled={Number(expectedQuantity) <= (accessory ? 0 : 1)}
        >Hao hụt / Thiếu số lượng</option>
        <option value="surplus">Dư thừa</option>
        {!accessory && <option value="damaged_box">Rách / Hư bao bì</option>}
        {!accessory && <option value="lost">Mất cả thùng</option>}
      </select>
    </div>
  );
}

const getActualContainerCountFromStatuses = (location, results) => {
  const containers = location?.containerItems || [];
  if (containers.length === 0) {
    return 0;
  }

  const statuses = containers.map((container) => results[container.containerId]?.status || '');
  if (statuses.some((status) => !status)) {
    return '';
  }

  return statuses.filter((status) => status !== 'lost').length;
};

const getInspectionDraftKey = (taskId, user) => {
  const userId = user?.userId || user?.id || user?.username || 'warehouse-staff';
  return `inventory-audit-draft:${userId}:${taskId}`;
};

const readInspectionDraft = (taskId, user) => {
  try {
    const rawDraft = localStorage.getItem(getInspectionDraftKey(taskId, user));
    if (!rawDraft) {
      return null;
    }
    const draft = JSON.parse(rawDraft);
    return draft && typeof draft === 'object' ? draft : null;
  } catch (error) {
    console.warn('Không thể đọc bản nháp kiểm kê:', error);
    return null;
  }
};

export default function InventoryTaskStaff() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const currentUser = getCurrentUser();
  const role = (currentUser?.role || currentUser?.roleCode || '').trim().toUpperCase();
  const isWarehouseStaff = ['WAREHOUSE_STAFF', 'STAFF'].includes(role);

  useEffect(() => {
    if (role && !isWarehouseStaff) {
      if (['BUSINESS_OWNER', 'OWNER'].includes(role)) {
        navigate('/manager/inventory-task-assignment', { replace: true });
      } else if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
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
  }, [role, isWarehouseStaff, navigate]);

  const [tasks, setTasks] = useState([]);
  const [reports, setReports] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [search, setSearch] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmingSubmit, setIsConfirmingSubmit] = useState(false);
  const [extensionReason, setExtensionReason] = useState('');
  const [extensionError, setExtensionError] = useState('');
  const [isRequestingExtension, setIsRequestingExtension] = useState(false);
  const [deadlineClock, setDeadlineClock] = useState(Date.now());
  const [syncError, setSyncError] = useState('');
  const [activeLocationId, setActiveLocationId] = useState('');
  const [workspaceSearch, setWorkspaceSearch] = useState('');
  useEffect(() => setWorkspaceSearch(''), [selectedTaskId]);
  const [showTaskList, setShowTaskList] = useState(false);
  const [isMobileLocation, setIsMobileLocation] = useState(
    () => window.matchMedia(MOBILE_LOCATION_VIEWPORT).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(MOBILE_LOCATION_VIEWPORT);
    const update = () => setIsMobileLocation(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const inspectionAreaRef = useRef(null);
  const openInspectionLocation = (locationId) => {
    setActiveLocationId(String(locationId));
    inspectionAreaRef.current?.scrollIntoView({ block: 'start' });
  };

  const [liveLocations, setLiveLocations] = useState([]);
  const [liveSpareParts, setLiveSpareParts] = useState([]);

  // Inspection form states for the currently selected task
  // instrumentResults: { [instId]: { conditionStatus: 'normal' | 'damaged' | 'wrong_location', note: '' } }
  const [instrumentResults, setInstrumentResults] = useState({});
  const [traceAutoUpdateNotice, setTraceAutoUpdateNotice] = useState('');

  // containerResults: { [containerId]: { status: 'good' | 'shortage' | 'damaged_box' | 'lost', actualQuantity: number, note: '' } }
  const [containerResults, setContainerResults] = useState({});

  // locationSummaries: { [locationId]: { actualContainerCount: number, isContainerMatch: boolean, note: '' } }
  const [locationSummaries, setLocationSummaries] = useState({});

  const [generalNote, setGeneralNote] = useState('');
  const [initializedDraftTaskId, setInitializedDraftTaskId] = useState('');
  const [draftSaved, setDraftSaved] = useState(false);

  // Load and refresh tasks
  const refreshData = () => {
    setSyncError('');
    const allTasks = inventoryAuditService.getTasks();
    const allReports = inventoryAuditService.getReports();
    setTasks(allTasks);
    setReports(allReports);

    setSelectedTaskId((previous) => previous || allTasks[0]?.id || '');
  };

  useEffect(() => {
    const targetTaskId = searchParams.get('taskId') || location.state?.taskId;
    if (targetTaskId) {
      setSelectedTaskId(targetTaskId);
    }
  }, [location.search, location.state]);

  useEffect(() => {
    if (role && !isWarehouseStaff) {
      return;
    }
    refreshData();
    inventoryAuditService
      .syncWithBackend()
      .catch(() => setSyncError('Không thể tải nhiệm vụ kiểm kê từ máy chủ. Vui lòng tải lại.'));

    // Fetch locations & spare parts to enrich boxes on shelves if missing from snapshot
    warehouseLocationService
      .getAll({ isActive: true })
      .then((data) => {
        setLiveLocations(Array.isArray(data) ? data : data?.items || []);
      })
      .catch(() => {});

    sparePartService
      .getAll()
      .then((data) => {
        setLiveSpareParts(Array.isArray(data) ? data : data?.items || []);
      })
      .catch(() => {});

    const handleUpdate = () => refreshData();
    window.addEventListener('storage', handleUpdate);
    window.addEventListener('stocktake-updated', handleUpdate);
    window.addEventListener('inventory-audit-changed', handleUpdate);

    return () => {
      window.removeEventListener('storage', handleUpdate);
      window.removeEventListener('stocktake-updated', handleUpdate);
      window.removeEventListener('inventory-audit-changed', handleUpdate);
    };
  }, []);

  const myTasks = useMemo(() => {
    return tasks.filter((task) => isAuditTaskAssignedToUser(task, currentUser));
  }, [tasks, currentUser]);

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return myTasks;
    }
    return myTasks.filter(
      (t) =>
        (t.id || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q) ||
        (t.staffName || '').toLowerCase().includes(q),
    );
  }, [myTasks, search]);

  // Current selected task
  const selectedTask = useMemo(() => {
    if (!selectedTaskId) {
      return myTasks[0] || null;
    }
    return myTasks.find((t) => t.id === selectedTaskId) || myTasks[0] || null;
  }, [myTasks, selectedTaskId]);

  // Must be initialized before effects and handlers that reference it.
  const pendingExtension = selectedTask?.extensionRequest?.status === 'pending';
  const isReportReadOnly = ['submitted', 'approved', 'completed'].includes(selectedTask?.status);
  const isReadOnly = isReportReadOnly || pendingExtension || isRequestingExtension;
  const selectedTaskOverdue = isTaskOverdue(selectedTask, new Date(deadlineClock));
  const awaitingReview = selectedTaskOverdue || pendingExtension;

  useEffect(() => {
    const timer = setInterval(() => setDeadlineClock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setExtensionReason('');
    setExtensionError('');
  }, [selectedTask?.id]);

  const selectedReport = useMemo(() => {
    if (!selectedTask) {
      return null;
    }
    return reports.find((r) => r.taskId === selectedTask.id) || null;
  }, [reports, selectedTask]);

  // When switching task, initialize inspection state
  useEffect(() => {
    if (!selectedTask) {
      return;
    }
    setActiveLocationId('');
    setDraftSaved(false);

    // If report exists (already submitted or approved), load its data
    if (selectedReport) {
      const savedDraft = readInspectionDraft(selectedTask.id, currentUser);
      const recheckDraft =
        !isReportReadOnly && savedDraft?.recheckRequestedAt === (selectedTask.rejectedAt || null)
          ? savedDraft
          : null;
      const initial =
        (pendingExtension ? selectedTask.extensionRequest.draft : recheckDraft) || selectedReport;
      setInitializedDraftTaskId(isReportReadOnly ? '' : String(selectedTask.id));
      setInstrumentResults(initial.instrumentResults || {});
      setContainerResults(initial.containerResults || {});
      setLocationSummaries(initial.locationSummaries || {});
      setGeneralNote(initial.generalNote || '');
    } else {
      // New or in-progress inspection: initialize default values
      const initInst = {};
      const initCont = {};
      const initLoc = {};

      (selectedTask.items || []).forEach((item) => {
        if (item.type === 'INSTRUMENT') {
          const key = item.instrumentId || item.id;
          initInst[key] = {
            conditionStatus: '', // Bắt đầu để trống, nhân viên bắt buộc chọn
            note: '',
          };
        } else {
          // Container or Accessory
          const key = item.containerId || item.accessoryId || item.id;
          initCont[key] = {
            status: '', // Bắt đầu để trống, nhân viên bắt buộc chọn
            actualQuantity: '', // Bắt đầu để trống, nhân viên bắt buộc nhập
            note: '',
          };
        }
      });

      (selectedTask.locations || []).forEach((loc) => {
        initLoc[loc.locationId] = {
          actualContainerCount: '', // Bắt đầu để trống, nhân viên bắt buộc nhập
          note: '',
        };
      });

      const savedDraft = pendingExtension
        ? selectedTask.extensionRequest.draft
        : readInspectionDraft(selectedTask.id, currentUser) || selectedTask.extensionRequest?.draft;

      setInstrumentResults({ ...initInst, ...(savedDraft?.instrumentResults || {}) });
      setContainerResults({ ...initCont, ...(savedDraft?.containerResults || {}) });
      setLocationSummaries({ ...initLoc, ...(savedDraft?.locationSummaries || {}) });
      setGeneralNote(typeof savedDraft?.generalNote === 'string' ? savedDraft.generalNote : '');
      setInitializedDraftTaskId(String(selectedTask.id));

      // If pending, mark as in_progress
      if (selectedTask.status === 'pending' && !pendingExtension) {
        inventoryAuditService
          .startTask(selectedTask.id)
          .catch(() => setSyncError('Không thể cập nhật trạng thái nhiệm vụ kiểm kê.'));
      }
    }
  }, [selectedTask?.id, selectedReport?.id, selectedTask?.rejectedAt]);

  // Persist an in-progress inspection per user and task so work can resume after interruption.
  useEffect(() => {
    if (!selectedTask || isReadOnly || initializedDraftTaskId !== String(selectedTask.id)) {
      return;
    }

    try {
      localStorage.setItem(
        getInspectionDraftKey(selectedTask.id, currentUser),
        JSON.stringify({
          version: 1,
          savedAt: new Date().toISOString(),
          recheckRequestedAt: selectedTask.rejectedAt || null,
          instrumentResults,
          containerResults,
          locationSummaries,
          generalNote,
        }),
      );
      setDraftSaved(true);
    } catch (error) {
      setDraftSaved(false);
      console.warn('Không thể lưu bản nháp kiểm kê:', error);
    }
  }, [
    selectedTask?.id,
    isReadOnly,
    initializedDraftTaskId,
    currentUser,
    instrumentResults,
    containerResults,
    locationSummaries,
    generalNote,
  ]);

  // Group items by location
  const groupedLocations = useMemo(() => {
    if (!selectedTask) {
      return [];
    }

    const locMap = new Map();
    (selectedTask.locations || []).forEach((loc) => {
      const locKey = String(loc.locationId);
      locMap.set(locKey, {
        ...loc,
        instrumentItems: [],
        accessoryItems: [],
        containerItems: [],
      });
    });

    (selectedTask.items || []).forEach((it) => {
      const locKey = String(it.locationId || it.location_id || '');
      const locObj = locMap.get(locKey);
      if (locObj) {
        if (it.type === 'INSTRUMENT') {
          locObj.instrumentItems.push(it);
        } else if (it.type === 'ACCESSORY') {
          locObj.accessoryItems.push(it);
        } else {
          locObj.containerItems.push(it);
        }
      }
    });

    // Fallback enrich for spare part locations if containerItems is empty
    locMap.forEach((locObj, locKey) => {
      const isInst = locObj.locationType === 'INSTRUMENT';
      const isAcc =
        locObj.locationType === 'ACCESSORY' ||
        (locObj.accessoryItems && locObj.accessoryItems.length > 0);
      if (!isInst && !isAcc && locObj.containerItems.length === 0) {
        const masterLoc = liveLocations.find((l) => String(l.locationId) === String(locKey));

        let containers = [];
        // 1. masterLoc.partStock
        if (masterLoc && Array.isArray(masterLoc.partStock) && masterLoc.partStock.length > 0) {
          containers = masterLoc.partStock
            .filter(
              (s) =>
                Number(s.remainingQuantity) > 0 ||
                (Number(s.receivedQuantity) > 0 && s.remainingQuantity != null),
            )
            .map((s, idx) => ({
              type: 'SPARE_PART_CONTAINER',
              locationId: locObj.locationId,
              locationCode: locObj.locationCode,
              containerId: s.sparePartLotId
                ? `LOT-${s.sparePartLotId}`
                : `BOX-${locObj.locationId}-${s.sparePartId || idx + 1}`,
              containerCode: s.boxCode || s.containerName || `Thùng #${idx + 1}`,
              sparePartId: s.sparePartId,
              sparePartName: s.partName || 'Linh kiện',
              unit: s.unit,
              expectedQuantity: Number(s.remainingQuantity) || Number(s.receivedQuantity) || 1,
            }));
        }

        // 2. masterLoc.containers
        if (
          containers.length === 0 &&
          masterLoc &&
          Array.isArray(masterLoc.containers) &&
          masterLoc.containers.length > 0
        ) {
          containers = masterLoc.containers
            .filter((c) => Number(c.quantity) > 0 || Number(c.remainingQuantity) > 0)
            .map((c, idx) => ({
              type: 'SPARE_PART_CONTAINER',
              locationId: locObj.locationId,
              locationCode: locObj.locationCode,
              containerId: c.receivingQuantityEntryId
                ? `ENTRY-${c.receivingQuantityEntryId}`
                : c.containerId || `BOX-${locObj.locationId}-${idx + 1}`,
              containerCode: c.boxCode || c.containerName || c.containerCode || `Thùng #${idx + 1}`,
              sparePartId: c.sparePartId,
              sparePartName: c.sparePartName || c.itemName || 'Linh kiện',
              unit: c.unit,
              expectedQuantity: Number(c.remainingQuantity ?? c.quantity ?? 1),
            }));
        }

        // 3. liveSpareParts
        if (containers.length === 0 && liveSpareParts.length > 0) {
          const locSpareParts = liveSpareParts.filter(
            (sp) => String(sp.locationId) === String(locKey) && Number(sp.stockQuantity) > 0,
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
                type: 'SPARE_PART_CONTAINER',
                locationId: locObj.locationId,
                locationCode: locObj.locationCode,
                containerId: `SP-${sp.sparePartId}-${locObj.locationId}`,
                containerCode: containerName,
                sparePartId: sp.sparePartId,
                sparePartName: sp.partName,
                unit: sp.unit,
                expectedQuantity: Number(sp.stockQuantity) || 1,
              };
            });
          }
        }

        // 4. Fallback if masterLoc has quantityBox
        if (containers.length === 0 && masterLoc && Number(masterLoc.quantityBox) > 0) {
          const count = Number(masterLoc.quantityBox);
          containers = Array.from({ length: count }, (_, idx) => ({
            type: 'SPARE_PART_CONTAINER',
            locationId: locObj.locationId,
            locationCode: locObj.locationCode,
            containerId: `BOX-${locObj.locationId}-${idx + 1}`,
            containerCode: `Thùng #${idx + 1}`,
            sparePartName: 'Linh kiện lưu kho',
            expectedQuantity: 1,
          }));
        }

        if (containers.length > 0) {
          locObj.containerItems = containers;
          if (!locObj.expectedCount || locObj.expectedCount === 0) {
            locObj.expectedCount = containers.length;
          }
        }
      }
    });

    return Array.from(locMap.values());
  }, [selectedTask, liveLocations, liveSpareParts]);

  // Ensure newly enriched containers have initial entries in containerResults
  useEffect(() => {
    if (!selectedTask || isReadOnly) {
      return;
    }

    setContainerResults((previous) => {
      let changed = false;
      const next = { ...previous };

      groupedLocations.forEach((loc) => {
        [...(loc.containerItems || []), ...(loc.accessoryItems || [])].forEach((item) => {
          const key = item.containerId || item.accessoryId || item.id;
          if (key != null && !next[key]) {
            next[key] = { status: '', actualQuantity: '', note: '' };
            changed = true;
          }
        });
      });

      return changed ? next : previous;
    });

    setLocationSummaries((previous) => {
      let changed = false;
      const next = { ...previous };

      groupedLocations.forEach((loc) => {
        if (
          loc.locationType === 'SPARE_PART' &&
          next[loc.locationId]?.actualContainerCount === undefined
        ) {
          next[loc.locationId] = {
            ...(next[loc.locationId] || {}),
            actualContainerCount: '',
          };
          changed = true;
        }
      });

      return changed ? next : previous;
    });
  }, [groupedLocations, selectedTask, isReadOnly]);

  // The physical box total is derived from the inspection statuses below:
  // every inspected box counts as one, except a box marked as completely lost.
  useEffect(() => {
    if (!selectedTask || isReadOnly) {
      return;
    }

    setLocationSummaries((previous) => {
      let changed = false;
      const next = { ...previous };

      groupedLocations.forEach((loc) => {
        if (loc.locationType !== 'SPARE_PART') {
          return;
        }
        const actualContainerCount = getActualContainerCountFromStatuses(loc, containerResults);
        const current = previous[loc.locationId]?.actualContainerCount;
        if (current !== actualContainerCount) {
          next[loc.locationId] = {
            ...(previous[loc.locationId] || {}),
            actualContainerCount,
          };
          changed = true;
        }
      });

      return changed ? next : previous;
    });
  }, [containerResults, groupedLocations, selectedTask, isReadOnly]);

  // Handlers for instrument inspection
  const setInstrumentCondition = (instId, status) => {
    if (isReadOnly) {
      return;
    }
    // Kiểm kê vị trí đàn không cho phép ghi nhận trạng thái hư hỏng.
    const safeStatus = status === 'damaged' ? 'normal' : status;

    setInstrumentResults((prev) => ({
      ...prev,
      [instId]: {
        ...(prev[instId] || {}),
        conditionStatus: safeStatus,
        locationTrace: safeStatus === 'wrong_location' ? prev[instId]?.locationTrace : undefined,
      },
    }));
  };

  const setInstrumentNote = (instId, note) => {
    if (isReadOnly) {
      return;
    }
    setInstrumentResults((prev) => ({
      ...prev,
      [instId]: {
        ...(prev[instId] || {}),
        note,
      },
    }));
  };

  // Handlers for spare part location & containers
  const setLocationNote = (locId, note) => {
    if (isReadOnly) {
      return;
    }
    setLocationSummaries((prev) => ({
      ...prev,
      [locId]: {
        ...(prev[locId] || {}),
        note,
      },
    }));
  };

  const setContainerStatus = (containerId, status, expectedQuantity, accessory = false) => {
    if (isReadOnly) {
      return;
    }
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: changeInspectionStatus(
        prev[containerId] || {},
        status,
        expectedQuantity,
        accessory,
      ),
    }));
  };

  const setContainerActualQty = (containerId, qty, expectedQuantity, accessory = false) => {
    if (isReadOnly) {
      return;
    }
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: changeInspectionQuantity(
        prev[containerId] || {},
        qty,
        expectedQuantity,
        accessory,
      ),
    }));
  };

  const setContainerNote = (containerId, note) => {
    if (isReadOnly) {
      return;
    }
    setContainerResults((prev) => ({
      ...prev,
      [containerId]: {
        ...(prev[containerId] || {}),
        note,
      },
    }));
  };

  // Inspection Stats Summary
  const inspectionSummary = useMemo(() => {
    if (!selectedTask) {
      return {
        totalInst: 0,
        inspected: 0,
        normal: 0,
        damaged: 0,
        newDamaged: 0,
        misplaced: 0,
        foundElsewhere: 0,
        boxIssues: 0,
      };
    }

    let totalInst = 0;
    let normal = 0;
    let damaged = 0;
    let newDamaged = 0;
    let misplaced = 0;
    let foundElsewhere = 0;
    let inspected = 0;

    groupedLocations.forEach((loc) => {
      (loc.instrumentItems || []).forEach((item) => {
        totalInst += 1;
        const res = instrumentResults[item.instrumentId || item.id];
        const status = res?.conditionStatus;
        const isNew =
          String(item.condition || '').toLowerCase() === 'new' ||
          String(item.condition || '')
            .toLowerCase()
            .includes('mới');

        if (status === 'wrong_location' || status === 'lost') {
          const trace = getLocationTraceState(res.locationTrace, item.instrumentId || item.id);
          if (trace.complete) {
            if (trace.outcome === 'found') {
              foundElsewhere += 1;
            } else {
              misplaced += 1;
            }
            inspected += 1;
          }
        } else if (status === 'damaged' && isNew) {
          damaged += 1;
          newDamaged += 1;
          inspected += 1;
        } else if (status === 'normal') {
          normal += 1;
          inspected += 1;
        }
      });
    });

    let boxIssues = 0;
    groupedLocations.forEach((loc) => {
      if (loc.locationType === 'SPARE_PART') {
        const expected = loc.expectedCount ?? loc.containerItems.length;
        const actual = locationSummaries[loc.locationId]?.actualContainerCount;
        if (
          actual !== undefined &&
          actual !== '' &&
          actual !== null &&
          Number(actual) !== expected
        ) {
          boxIssues += 1;
        }
      }
    });

    return {
      totalInst,
      inspected,
      normal,
      damaged,
      newDamaged,
      misplaced,
      foundElsewhere,
      boxIssues,
    };
  }, [selectedTask, instrumentResults, groupedLocations, locationSummaries]);

  const progress = useMemo(
    () =>
      getInventoryInspectionProgress(
        groupedLocations,
        instrumentResults,
        containerResults,
        locationSummaries,
      ),
    [groupedLocations, instrumentResults, containerResults, locationSummaries],
  );
  const isInspectionComplete =
    groupedLocations.length > 0 &&
    progress.completedLocations === groupedLocations.length &&
    progress.completedChecks === progress.totalChecks;
  // The task supplies the selectable locations; the catalog only fills in their labels.
  const locationGroups = useMemo(
    () => groupInspectionLocations(groupedLocations, liveLocations),
    [groupedLocations, liveLocations],
  );
  const orderedLocations = useMemo(
    () => locationGroups.flatMap((group) => group.aisles.flatMap((aisle) => aisle.locations)),
    [locationGroups],
  );
  const activeLocation =
    orderedLocations.find((loc) => String(loc.locationId) === String(activeLocationId)) ||
    orderedLocations[0];
  const activeZone = locationGroups.find((group) =>
    group.aisles.some((aisle) =>
      aisle.locations.some((loc) => String(loc.locationId) === String(activeLocation?.locationId)),
    ),
  );
  const activeAisle = activeZone?.aisles.find((aisle) =>
    aisle.locations.some((loc) => String(loc.locationId) === String(activeLocation?.locationId)),
  );
  const activeLocationIndex = orderedLocations.indexOf(activeLocation);
  const handleLocationTraceChange = (targetKey, trace) => {
    const otherSightings = new Map();
    for (const [resultKey, result] of Object.entries(instrumentResults)) {
      if (String(resultKey) === String(targetKey)) {
        continue;
      }
      for (const step of result?.locationTrace?.steps || []) {
        if (step.observation !== 'instrument' || !step.observedInstrumentId) {
          continue;
        }
        const id = String(step.observedInstrumentId);
        const locations = otherSightings.get(id) || new Set();
        locations.add(String(step.locationId));
        otherSightings.set(id, locations);
      }
    }
    const duplicate = (trace?.steps || []).find(
      (step) =>
        step.observation === 'instrument' &&
        otherSightings.get(String(step.observedInstrumentId))?.size &&
        !otherSightings.get(String(step.observedInstrumentId)).has(String(step.locationId)),
    );
    if (duplicate) {
      setTraceAutoUpdateNotice(
        `Serial ${duplicate.observedSerialNumber || duplicate.observedInstrumentName || duplicate.observedInstrumentId} đã được ghi nhận tại một ô khác trong phiếu. Hãy kiểm tra lại, không thể ghi nhận cùng một đàn ở hai ô.`,
      );
      return;
    }

    const allInstruments = groupedLocations.flatMap((loc) =>
      (loc.instrumentItems || []).map((item) => ({ item, location: loc })),
    );
    const displaced = [];
    for (const step of trace?.steps || []) {
      if (step.observation !== 'instrument' || !step.observedInstrumentId) {
        continue;
      }
      const match = allInstruments.find(
        ({ item }) => String(item.instrumentId || item.id) === String(step.observedInstrumentId),
      );
      if (
        !match ||
        String(match.location.locationId) === String(step.locationId) ||
        (instrumentResults[match.item.instrumentId || match.item.id]?.conditionStatus !==
          'normal' &&
          instrumentResults[match.item.instrumentId || match.item.id]?.locationTrace
            ?.autoGenerated !== true)
      ) {
        continue;
      }
      displaced.push(match);
    }
    const traceState = getLocationTraceState(trace, targetKey);
    const reconciled = displaced.map(({ item, location }) => {
      const displacedId = item.instrumentId || item.id;
      const stepIndex = (trace?.steps || []).findIndex(
        (step) => String(step.observedInstrumentId) === String(displacedId),
      );
      let steps = [
        {
          locationId: location.locationId,
          locationLabel: traceLocationLabel(location),
          observation: '',
        },
      ];
      if (traceState.outcome === 'found' && stepIndex >= 0) {
        steps = [...trace.steps.slice(stepIndex + 1), ...trace.steps.slice(0, stepIndex + 1)];
        if (
          String(steps[0]?.locationId) !== String(location.locationId) ||
          String(steps.at(-1)?.observedInstrumentId) !== String(displacedId)
        ) {
          setTraceAutoUpdateNotice(
            `Serial ${item.serialNumber || item.inventoryNumber || displacedId} đã được ghi nhận ở ô khác, nhưng chưa thể tạo chuỗi đối chiếu ngược đầy đủ. Hãy kiểm tra lại các vị trí trong chuỗi.`,
          );
          return null;
        }
      } else if (traceState.outcome === 'not_found') {
        steps = [
          {
            locationId: location.locationId,
            locationLabel: traceLocationLabel(location),
            observation: 'empty',
          },
        ];
      }
      return { item, steps, state: getLocationTraceState({ enabled: true, steps }, displacedId) };
    });
    if (reconciled.some((item) => item == null)) {
      return;
    }

    setInstrumentResults((previous) => {
      const updated = {
        ...previous,
        [targetKey]: { ...previous[targetKey], locationTrace: trace },
      };
      for (const { item, steps, state } of reconciled) {
        const key = item.instrumentId || item.id;
        updated[key] = {
          ...previous[key],
          conditionStatus: 'wrong_location',
          locationTrace: {
            enabled: true,
            steps,
            autoGenerated: true,
            ...state,
          },
        };
      }
      return updated;
    });
    if (displaced.length) {
      setTraceAutoUpdateNotice(
        displaced
          .map(({ item, location }) =>
            traceState.outcome === 'found'
              ? `Serial ${item.serialNumber || item.inventoryNumber || item.instrumentId} ở ${location.locationCode || location.locationName || 'ô cũ'} đã tự chuyển sang “Tìm thấy tại vị trí khác” và được điền chuỗi đối chiếu đầy đủ.`
              : traceState.outcome === 'not_found'
                ? `Serial ${item.serialNumber || item.inventoryNumber || item.instrumentId} không còn ở ${location.locationCode || location.locationName || 'ô cũ'}; kết quả ô này đã tự chuyển sang “Không tìm thấy”.`
                : `Serial ${item.serialNumber || item.inventoryNumber || item.instrumentId} đã được ghi nhận ở ô khác; ${location.locationCode || location.locationName || 'ô cũ'} đã chuyển sang “Không tìm thấy” và đang chờ hoàn tất chuỗi đối chiếu.`,
          )
          .join(' '),
      );
    } else {
      setTraceAutoUpdateNotice('');
    }
  };

  const nextIncompleteLocation = orderedLocations.find(
    (loc) =>
      !progress.byLocation[String(loc.locationId)]?.isComplete &&
      String(loc.locationId) !== String(activeLocation?.locationId),
  );

  useEffect(() => {
    const query = normalizeWorkspaceSearch(workspaceSearch);
    if (!query) {
      return;
    }

    const matchingLocation = orderedLocations.find((location) => {
      const items = [
        ...(location.instrumentItems || []),
        ...(location.accessoryItems || []),
        ...(location.containerItems || []),
      ];
      return items.some((item) => normalizeWorkspaceSearch(JSON.stringify(item)).includes(query));
    });

    if (matchingLocation && String(matchingLocation.locationId) !== String(activeLocationId)) {
      setActiveLocationId(String(matchingLocation.locationId));
    }
  }, [activeLocationId, orderedLocations, workspaceSearch]);

  const handleRequestExtension = async () => {
    if (!selectedTask || isReadOnly || pendingExtension || isRequestingExtension) {
      return;
    }
    const reason = extensionReason.trim();
    if (!reason || reason.length > 500) {
      setExtensionError('Vui lòng nhập lý do xin gia hạn, tối đa 500 ký tự.');
      return;
    }
    setExtensionError('');
    setIsRequestingExtension(true);
    try {
      const allItems = groupedLocations.flatMap((loc) => [
        ...loc.instrumentItems,
        ...loc.containerItems,
        ...loc.accessoryItems,
      ]);
      if (allItems.length > (selectedTask.items || []).length) {
        await inventoryAuditService.updateTask(selectedTask.id, { items: allItems });
      }
      await inventoryAuditService.requestDeadlineExtension(selectedTask.id, reason, {
        instrumentResults,
        containerResults,
        locationSummaries,
        generalNote,
      });
      setExtensionReason('');
      refreshData();
    } catch (error) {
      setExtensionError(
        error.response?.data?.error?.message || 'Không thể gửi yêu cầu gia hạn. Vui lòng thử lại.',
      );
    } finally {
      setIsRequestingExtension(false);
    }
  };

  // Submit report to Manager
  const handleSubmitReport = async (e) => {
    e.preventDefault();

    if (
      !selectedTask ||
      isReadOnly ||
      isSubmitting ||
      isConfirmingSubmit ||
      !isInspectionComplete
    ) {
      return;
    }
    if (isTaskOverdue(selectedTask)) {
      setDeadlineClock(Date.now());
      setExtensionError(
        'Nhiệm vụ đã quá hạn. Vui lòng gửi yêu cầu gia hạn và chờ Owner cập nhật thời hạn mới.',
      );
      document.getElementById('audit-extension-reason')?.focus();
      return;
    }
    const missingLocation = groupedLocations.find(
      (loc) => !progress.byLocation[String(loc.locationId)]?.isComplete,
    );
    if (missingLocation) {
      setActiveLocationId(String(missingLocation.locationId));
    }

    // 1. Validation BẮT BUỘC: Tất cả đàn phải được nhân viên chọn tình trạng kiểm kê
    const uninspectedInsts = [];
    groupedLocations.forEach((loc) => {
      (loc.instrumentItems || []).forEach((inst) => {
        const key = inst.instrumentId || inst.id;
        const res = instrumentResults[key];
        if (!isInstrumentInspectionComplete(res, key)) {
          uninspectedInsts.push(
            `Serial: ${inst.serialNumber || inst.inventoryNumber || '—'} (${loc.locationCode})`,
          );
        }
      });
    });

    if (uninspectedInsts.length > 0) {
      alert(
        `Vui lòng chọn tình trạng và hoàn tất chuỗi đối chiếu đang nhập trước khi gửi kết quả!\n\n` +
          `Còn ${uninspectedInsts.length} đàn chưa kiểm tra xong:\n• ` +
          uninspectedInsts.slice(0, 5).join('\n• ') +
          (uninspectedInsts.length > 5 ? `\n... và ${uninspectedInsts.length - 5} cây khác` : ''),
      );
      return;
    }

    const sightings = new Map();
    const addSighting = (id, locationId, serial) => {
      const key = String(id);
      const prior = sightings.get(key);
      if (prior && String(prior.locationId) !== String(locationId)) {
        return { serial: serial || prior.serial, prior, locationId };
      }
      sightings.set(key, { locationId, serial: serial || prior?.serial });
      return null;
    };
    for (const loc of groupedLocations) {
      for (const item of loc.instrumentItems || []) {
        const key = item.instrumentId || item.id;
        if (instrumentResults[key]?.conditionStatus === 'normal') {
          const conflict = addSighting(
            key,
            loc.locationId,
            item.serialNumber || item.inventoryNumber,
          );
          if (conflict) {
            alert(
              `Serial ${conflict.serial || key} đang được ghi nhận có mặt ở hai vị trí. Hãy kiểm tra lại trước khi gửi.`,
            );
            return;
          }
        }
      }
    }
    for (const result of Object.values(instrumentResults)) {
      for (const step of result?.locationTrace?.steps || []) {
        if (step.observation !== 'instrument' || !step.observedInstrumentId) {
          continue;
        }
        const conflict = addSighting(
          step.observedInstrumentId,
          step.locationId,
          step.observedSerialNumber || step.observedInstrumentName,
        );
        if (conflict) {
          alert(
            `Serial ${conflict.serial || step.observedInstrumentId} đang được ghi nhận có mặt ở hai vị trí. Hãy kiểm tra lại trước khi gửi.`,
          );
          return;
        }
      }
    }

    // 2. Số lượng thùng thực tế được tự động tổng hợp từ tình trạng từng thùng.
    const sparePartLocs = groupedLocations.filter((l) => l.locationType === 'SPARE_PART');
    for (const loc of sparePartLocs) {
      const act = locationSummaries[loc.locationId]?.actualContainerCount;
      if (act === undefined || act === '' || act === null || Number(act) < 0) {
        alert(
          `Vui lòng chọn tình trạng cho tất cả thùng tại kệ: ${loc.locationCode} - ${loc.locationName || 'Kệ linh kiện'}. Số lượng thùng thực tế sẽ được tự động tính.`,
        );
        return;
      }
    }

    // 3. Validation BẮT BUỘC: Số lượng thực tế & Tình trạng của từng thùng linh kiện
    for (const loc of sparePartLocs) {
      for (const c of loc.containerItems) {
        const key = c.containerId;
        const cRes = containerResults[key];
        if (
          cRes?.actualQuantity === undefined ||
          cRes?.actualQuantity === '' ||
          cRes?.actualQuantity === null ||
          Number(cRes.actualQuantity) < 0
        ) {
          alert(
            `Vui lòng nhập số lượng thực tế cho: ${c.containerCode} (${c.sparePartName}) tại kệ ${loc.locationCode}`,
          );
          return;
        }
        if (!cRes?.status || cRes.status.trim() === '') {
          alert(
            `Vui lòng chọn tình trạng thùng cho: ${c.containerCode} (${c.sparePartName}) tại kệ ${loc.locationCode}`,
          );
          return;
        }
      }
    }

    // 4. Validation BẮT BUỘC: Phụ kiện (nếu có vị trí phụ kiện)
    const accLocs = groupedLocations.filter(
      (l) => l.locationType === 'ACCESSORY' || (l.accessoryItems && l.accessoryItems.length > 0),
    );
    for (const loc of accLocs) {
      for (const acc of loc.accessoryItems) {
        const key = acc.accessoryId || acc.id;
        const aRes = containerResults[key];
        if (
          aRes?.actualQuantity === undefined ||
          aRes?.actualQuantity === '' ||
          aRes?.actualQuantity === null ||
          Number(aRes.actualQuantity) < 0
        ) {
          alert(
            `Vui lòng nhập số lượng thực tế cho mặt hàng phụ kiện: ${acc.name || acc.accessoryName} tại vị trí ${loc.locationCode}`,
          );
          return;
        }
        if (!aRes?.status || aRes.status.trim() === '') {
          alert(
            `Vui lòng chọn tình trạng cho mặt hàng phụ kiện: ${acc.name || acc.accessoryName} tại vị trí ${loc.locationCode}`,
          );
          return;
        }
      }
    }

    for (const loc of groupedLocations) {
      for (const item of [...loc.containerItems, ...loc.accessoryItems]) {
        const result = containerResults[item.containerId || item.accessoryId || item.id];
        if (
          !isInspectionResultValid(
            result,
            getExpectedQuantity(item),
            loc.accessoryItems.includes(item),
          )
        ) {
          setActiveLocationId(String(loc.locationId));
          alert(
            `Tình trạng và số lượng thực tế chưa phù hợp: ${item.containerCode || item.name || item.accessoryName} tại ${loc.locationCode}. Vui lòng kiểm tra lại.`,
          );
          return;
        }
      }
    }

    // Ghi chú là TÙY CHỌN (không bắt buộc nhập ghi chú)

    // Confirmation message highlighting findings
    let confirmPrompt = `Xác nhận gửi kết quả kiểm kê cho Quản lý kho duyệt?\n\n`;
    confirmPrompt += `• Tổng đàn kiểm tra: ${inspectionSummary.totalInst} (Đã kiểm: ${inspectionSummary.inspected})\n`;
    if (inspectionSummary.newDamaged > 0) {
      confirmPrompt += `⚠️ CẢNH BÁO: Có ${inspectionSummary.newDamaged} cây ĐÀN MỚI BỊ HỎNG (Quản lý duyệt sẽ tự động chuyển thành Đàn cũ - Chưa sửa chữa)\n`;
    }
    if (inspectionSummary.misplaced > 0) {
      confirmPrompt += `⚠️ Có ${inspectionSummary.misplaced} đàn không tìm thấy tại vị trí lưu kho\n`;
    }
    if (inspectionSummary.foundElsewhere > 0) {
      confirmPrompt += `📍 Đã tìm thấy ${inspectionSummary.foundElsewhere} đàn tại vị trí khác sau đối chiếu\n`;
    }
    if (inspectionSummary.boxIssues > 0) {
      confirmPrompt += `📦 Có ${inspectionSummary.boxIssues} kệ linh kiện bị chênh lệch số lượng thùng\n`;
    }

    setIsConfirmingSubmit(true);
    let confirmed;
    try {
      confirmed = await modal.confirm({
        title: 'Xác nhận gửi kết quả kiểm kê',
        message: confirmPrompt,
        variant: 'primary',
        confirmText: 'Xác nhận gửi',
        cancelText: 'Hủy',
      });
    } finally {
      setIsConfirmingSubmit(false);
    }
    if (!confirmed) {
      return;
    }

    setIsSubmitting(true);
    try {
      // Persist any dynamically enriched container items into the task
      const allItems = [];
      groupedLocations.forEach((l) => {
        allItems.push(...l.instrumentItems);
        allItems.push(...l.containerItems);
        allItems.push(...l.accessoryItems);
      });

      if (allItems.length > (selectedTask.items || []).length) {
        await inventoryAuditService.updateTask(selectedTask.id, {
          items: allItems,
          itemCount: allItems.length,
          locations: groupedLocations.map((l) => ({
            locationId: l.locationId,
            locationCode: l.locationCode,
            locationName: l.locationName,
            locationType: l.locationType,
            zone: l.zone,
            aisle: l.aisle,
            rack: l.rack,
            expectedCount:
              l.expectedCount ??
              (l.locationType === 'INSTRUMENT'
                ? l.instrumentItems.length
                : l.containerItems.length),
          })),
        });
      }

      const report = await inventoryAuditService.submitReport({
        taskId: selectedTask.id,
        staffName: currentUser?.fullName || currentUser?.username || selectedTask.staffName,
        generalNote,
        instrumentResults,
        containerResults,
        locationSummaries,
      });

      try {
        localStorage.removeItem(getInspectionDraftKey(selectedTask.id, currentUser));
      } catch (error) {
        console.warn('Không thể xóa bản nháp kiểm kê đã gửi:', error);
      }
      setInitializedDraftTaskId('');

      // Tự động gửi thông báo đến Owner (Người giao nhiệm vụ / Quản lý)
      try {
        const staffDisplayName =
          currentUser?.fullName ||
          currentUser?.username ||
          selectedTask.staffName ||
          'Nhân viên kho';
        let findingsHighlight = '';
        if (
          inspectionSummary.newDamaged > 0 ||
          inspectionSummary.misplaced > 0 ||
          inspectionSummary.foundElsewhere > 0 ||
          inspectionSummary.boxIssues > 0
        ) {
          const parts = [];
          if (inspectionSummary.newDamaged > 0) {
            parts.push(`${inspectionSummary.newDamaged} đàn mới hỏng`);
          }
          if (inspectionSummary.misplaced > 0) {
            parts.push(`${inspectionSummary.misplaced} đàn không tìm thấy`);
          }
          if (inspectionSummary.foundElsewhere > 0) {
            parts.push(`${inspectionSummary.foundElsewhere} đàn tìm thấy ở vị trí khác`);
          }
          if (inspectionSummary.boxIssues > 0) {
            parts.push(`${inspectionSummary.boxIssues} kệ lệch thùng`);
          }
          findingsHighlight = ` (Phát hiện: ${parts.join(', ')})`;
        } else {
          findingsHighlight = ` (Số liệu khớp, không có phát sinh)`;
        }

        notificationService.add({
          dedupKey: `audit_submitted_${selectedTask.id}_${report?.id}`,
          type: 'INVENTORY_TASK_SUBMITTED',
          role: 'OWNER',
          targetUserId: selectedTask.createdById || null,
          targetUsername: selectedTask.createdByName || null,
          taskId: selectedTask.id,
          taskTitle: selectedTask.title,
          submittedBy: staffDisplayName,
          title: 'Báo cáo kiểm kê kho mới',
          desc: `Nhân viên kho ${staffDisplayName} vừa gửi kết quả kiểm kê cho nhiệm vụ "${selectedTask.title}"${findingsHighlight}. Vui lòng xem và phê duyệt.`,
          time: 'Vừa xong',
          data: {
            taskId: selectedTask.id,
            reportId: report?.id,
            taskTitle: selectedTask.title,
            staffName: staffDisplayName,
            findings: report?.findings || null,
          },
        });
      } catch (errNotif) {
        console.warn('Không thể gửi thông báo cho Owner:', errNotif);
      }

      refreshData();
      alert(
        "Đã gửi kết quả kiểm kê cho Quản lý thành công! Trạng thái nhiệm vụ chuyển sang 'Chờ Owner duyệt'.",
      );
    } catch (err) {
      const apiMessage =
        err.response?.data?.message ||
        err.response?.data?.error?.message ||
        (typeof err.response?.data?.error === 'string' ? err.response.data.error : '');
      alert('Lỗi khi gửi báo cáo: ' + (apiMessage || err.message || 'Vui lòng thử lại'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status, task = null) => {
    if (task && isTaskOverdue(task)) {
      return (
        <span className="audit-badge badge-rejected">
          <AlertTriangle size={12} /> Quá hạn</span>
      );
    }
    switch (status) {
      case 'pending':
        return <span className="audit-badge badge-pending">Chờ thực hiện</span>;
      case 'in_progress':
        return <span className="audit-badge badge-progress">Đang kiểm kê</span>;
      case 'submitted':
        return <span className="audit-badge badge-submitted">Chờ Owner duyệt</span>;
      case 'approved':
      case 'completed':
        return <span className="audit-badge badge-approved">Đã duyệt & Cập nhật</span>;
      case 'rejected':
        return <span className="audit-badge badge-rejected">Yêu cầu kiểm lại</span>;
      default:
        return <span className="audit-badge">{status}</span>;
    }
  };

  if (role && !isWarehouseStaff) {
    return null;
  }

  return (
    <div className="personnel-layout inventory-audit-page">
      <Sidebar />

      <main className="personnel-main">
        <Header />

        <div className="personnel-content stocktake-staff">
          {/* Heading */}
          <div className="stocktake-heading">
            <div>
              <h1>Nhiệm vụ kiểm kê</h1>
              {syncError && (
                <p
                  role="alert"
                  style={{ color: '#b91c1c' }}
                >
                  {syncError}
                </p>
              )}
            </div>
          </div>

          {/* Main 2-Column Layout: Left (Tasks list) & Right (Execution Workspace) */}
          <div className="staff-workspace-layout">
            {/* LEFT COLUMN: TASK LIST */}
            <div className={`staff-tasks-sidebar ${showTaskList ? 'expanded' : ''}`}>
              <div className="tasks-sidebar-header">
                <div className="staff-task-list-heading">
                  <h3>
                    <ClipboardList size={18} /> Nhiệm vụ được giao</h3>
                  <span className="staff-task-count">{visibleTasks.length}</span>
                </div>
                <button
                  type="button"
                  className="staff-toggle-tasks"
                  aria-expanded={showTaskList}
                  aria-controls="staff-assigned-task-list"
                  onClick={() => setShowTaskList((previous) => !previous)}
                >
                  {showTaskList ? 'Thu gọn danh sách' : 'Đổi nhiệm vụ'} <ClipboardList size={15} />
                </button>
                {!showTaskList && selectedTask && (
                  <span className="staff-current-task-mobile">{selectedTask.title}</span>
                )}
                <div className="sidebar-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Tìm nhiệm vụ..."
                    aria-label="Tìm nhiệm vụ được giao"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <ul
                className="tasks-list-scroll"
                id="staff-assigned-task-list"
                aria-label="Danh sách nhiệm vụ kiểm kê"
              >
                {visibleTasks.length === 0 ? (
                  <li className="empty-tasks-hint">
                    <ClipboardList size={28} />
                    <strong>
                      {search.trim() ? 'Không tìm thấy nhiệm vụ' : 'Chưa có nhiệm vụ được giao'}
                    </strong>
                    <span>
                      {search.trim()
                        ? 'Thử tìm theo tên hoặc mã nhiệm vụ khác.'
                        : 'Nhiệm vụ mới sẽ hiển thị tại đây khi được phân công.'}
                    </span>
                  </li>
                ) : (
                  visibleTasks.map((task) => {
                    const isSelected = selectedTask?.id === task.id;
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          className={`task-select-card ${isSelected ? 'selected' : ''} status-${task.status}`}
                          aria-pressed={isSelected}
                          aria-controls="inventory-task-workspace"
                          onClick={() => {
                            setSelectedTaskId(task.id);
                            setShowTaskList(false);
                          }}
                        >
                          <span className="task-card-top">
                            <span className="staff-task-selection">
                              {isSelected ? (
                                <CheckCircle2 size={16} />
                              ) : (
                                <ClipboardList size={16} />
                              )}
                              {isSelected ? 'Đang xem' : 'Xem nhiệm vụ'}
                            </span>
                            {getStatusBadge(task.status, task)}
                          </span>

                          <span className="task-title-text">{task.title}</span>
                          <span className="task-code">{task.id}</span>

                          <span className="task-meta-row">
                            <span className="staff-task-meta-item">
                              <MapPin size={14} />
                              <span>
                                <small>Phạm vi</small>
                                <strong>{(task.locations || []).length} vị trí</strong>
                              </span>
                            </span>
                            <span className="staff-task-meta-item">
                              <CalendarDays size={14} />
                              <span>
                                <small>Hạn hoàn thành</small>
                                <strong>{formatDateTime(task.deadline)}</strong>
                              </span>
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>

            {/* RIGHT COLUMN: AUDIT EXECUTION FORM */}
            <div
              className="staff-execution-main"
              id="inventory-task-workspace"
            >
              {!selectedTask ? (
                <div className="no-task-selected">
                  <ClipboardCheck size={48} />
                  <p>Vui lòng chọn một nhiệm vụ kiểm kê ở danh sách bên trái để bắt đầu kiểm đếm.</p>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmitReport}
                  className="execution-form-wrap"
                >
                  {traceAutoUpdateNotice && (
                    <div
                      className="status-notice"
                      role="status"
                      style={{ marginBottom: 12 }}
                    >
                      <AlertCircle size={18} />
                      <div>
                        <strong>Đã đồng bộ kết quả vị trí</strong>
                        <p>{traceAutoUpdateNotice}</p>
                      </div>
                    </div>
                  )}
                  <div className="staff-task-overview">
                    {/* Active Task Banner */}
                    <div className="active-task-banner">
                      <div className="banner-left">
                        <div className="banner-code-row">
                          <span className="code-pill">{selectedTask.id}</span>
                          {getStatusBadge(selectedTask.status, selectedTask)}
                        </div>
                        <h2>{selectedTask.title}</h2>
                        <div className="staff-task-facts">
                          <span>
                            <User size={14} /> {selectedTask.createdByName || 'Owner'}
                          </span>
                          <span>
                            <CalendarDays size={14} /> Hạn: {formatDateTime(selectedTask.deadline)}
                          </span>
                        </div>
                        {selectedTask.note && <p className="banner-notes">{selectedTask.note}</p>}
                      </div>
                    </div>

                    <section
                      className="staff-field-progress"
                      aria-label="Tiến độ kiểm kê"
                    >
                      <div>
                        <strong>
                          {progress.completedChecks}/{progress.totalChecks} mục đã kiểm</strong>
                        <span>
                          {progress.completedLocations}/{groupedLocations.length} vị trí hoàn tất</span>
                      </div>
                      <progress
                        max="100"
                        value={progress.percent}
                        aria-label="Phần trăm hoàn thành kiểm kê"
                      />
                      {!isReadOnly && (
                        <small
                          className={draftSaved ? '' : 'draft-warning'}
                          role="status"
                        >
                          {draftSaved
                            ? 'Bản nháp đã lưu trên thiết bị này · Chưa gửi quản lý'
                            : 'Bản nháp chưa lưu được trên thiết bị. Giữ màn hình mở để tránh mất dữ liệu.'}
                        </small>
                      )}
                    </section>
                  </div>

                  {/* Status Notices */}
                  {selectedTaskOverdue && (
                    <div
                      className="status-notice notice-rejected"
                      role="alert"
                    >
                      <AlertTriangle size={18} />
                      <div>
                        <strong>Nhiệm vụ đã quá hạn hoàn thành</strong>
                        <p>
                          {selectedTask.status === 'submitted'
                            ? 'Kết quả đã được lưu và đang chờ Owner xác nhận.'
                            : 'Kết quả đã kiểm vẫn được lưu nháp. Bạn cần gửi lý do xin gia hạn và chờ Owner cập nhật thời hạn mới để gửi kết quả.'}
                        </p>
                      </div>
                    </div>
                  )}
                  {selectedTaskOverdue && !isReportReadOnly && (
                    <section
                      className="audit-extension-request"
                      aria-labelledby="audit-extension-title"
                    >
                      <h3 id="audit-extension-title">
                        {pendingExtension ? 'Đang chờ Owner gia hạn' : 'Xin gia hạn nhiệm vụ'}
                      </h3>
                      {pendingExtension ? (
                        <div role="status">
                          <p>
                            <strong>Lý do đã gửi:</strong> {selectedTask.extensionRequest.reason}
                          </p>
                          <p>Gửi lúc {formatDateTime(selectedTask.extensionRequest.requestedAt)}. Kết quả đã có được giữ lại trong thời gian chờ xem xét.</p>
                        </div>
                      ) : (
                        <>
                          <label htmlFor="audit-extension-reason">Lý do xin gia hạn <span aria-hidden="true">*</span>
                          </label>
                          <textarea
                            id="audit-extension-reason"
                            rows={3}
                            maxLength={500}
                            required
                            value={extensionReason}
                            disabled={isRequestingExtension}
                            aria-invalid={Boolean(extensionError)}
                            aria-describedby={extensionError ? 'audit-extension-error' : undefined}
                            placeholder="Nêu lý do chưa hoàn thành kiểm kê đúng thời hạn..."
                            onChange={(event) => {
                              setExtensionReason(event.target.value);
                              setExtensionError('');
                            }}
                          />
                          <button
                            type="button"
                            className="stocktake-primary-btn"
                            disabled={isRequestingExtension}
                            onClick={handleRequestExtension}
                          >
                            <Send size={16} /> {isRequestingExtension ? 'Đang gửi...' : 'Gửi Owner yêu cầu gia hạn'}
                          </button>
                        </>
                      )}
                      {extensionError && (
                        <p
                          id="audit-extension-error"
                          role="alert"
                          className="text-danger"
                        >
                          {extensionError}
                        </p>
                      )}
                    </section>
                  )}
                  {selectedTask.status === 'submitted' && (
                    <div className="status-notice notice-submitted">
                      <Clock3 size={18} />
                      <div>
                        <strong>Báo cáo đã được gửi và đang chờ Owner duyệt</strong>
                        <p>Bạn đang ở chế độ xem lại kết quả đã nộp. Không thể chỉnh sửa cho đến khi Quản lý có phản hồi.</p>
                        {selectedReport?.isPartial && (
                          <p>Owner đã từ chối gia hạn. Hệ thống tự động gửi các kết quả đã kiểm kê; những mục chưa kiểm vẫn được ghi nhận là chưa kiểm tra.</p>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedTask.status === 'approved' && (
                    <div className="status-notice notice-approved">
                      <ShieldCheck size={18} />
                      <div>
                        <strong>Đợt kiểm kê đã được Quản lý phê duyệt & Hoàn thành</strong>
                        <p>Người duyệt: <strong>{selectedTask.approvedBy || 'Quản lý'}</strong> lúc {formatDateTime(selectedTask.approvedAt)}.</p>
                        {selectedTask.managerNotes && (
                          <p>Ghi chú duyệt: <em>"{selectedTask.managerNotes}"</em>
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedTask.status === 'rejected' && (
                    <div className="status-notice notice-rejected">
                      <RotateCcw size={18} />
                      <div>
                        <strong>Quản lý yêu cầu kiểm tra lại</strong>
                        <p>Lý do: <strong className="text-danger">"{selectedTask.rejectionReason}"</strong>. Vui lòng kiểm đếm lại và gửi lại kết quả.</p>
                      </div>
                    </div>
                  )}

                  <section
                    className="staff-location-navigator"
                    aria-label="Chọn vị trí kiểm kê"
                  >
                    <div className="staff-section-heading">
                      <h3>Kiểm tra từng vị trí</h3>
                      {nextIncompleteLocation && (
                        <button
                          type="button"
                          className="staff-text-action"
                          onClick={() => openInspectionLocation(nextIncompleteLocation.locationId)}
                        >
                        Đến vị trí chưa xong <ChevronRight size={15} />
                        </button>
                      )}
                    </div>
                    <div className="staff-location-selectors">
                      <InspectionLocationSelect
                        id="staff-inspection-zone"
                        label="1. Chọn khu vực"
                        emptyLabel="Chưa có khu vực"
                        isMobile={isMobileLocation}
                        value={activeZone?.zone || ''}
                        options={locationGroups.map((group) => ({
                          value: group.zone,
                          label: group.zone,
                        }))}
                        onChange={(value) => {
                          const first = locationGroups.find((group) => group.zone === value)
                            ?.aisles[0]?.locations[0];
                          if (first) {
                            setActiveLocationId(String(first.locationId));
                          }
                        }}
                      />
                      <ChevronRight
                        className="staff-location-select-arrow"
                        size={18}
                        aria-hidden="true"
                      />
                      <InspectionLocationSelect
                        id="staff-inspection-aisle"
                        label="2. Chọn dãy"
                        emptyLabel="Chưa có dãy"
                        isMobile={isMobileLocation}
                        value={activeAisle?.aisle || ''}
                        options={(activeZone?.aisles || []).map((aisle) => ({
                          value: aisle.aisle,
                          label: /^dãy/i.test(aisle.aisle) ? aisle.aisle : `Dãy ${aisle.aisle}`,
                        }))}
                        onChange={(value) => {
                          const first = activeZone?.aisles.find((aisle) => aisle.aisle === value)
                            ?.locations[0];
                          if (first) {
                            setActiveLocationId(String(first.locationId));
                          }
                        }}
                      />
                      <ChevronRight
                        className="staff-location-select-arrow"
                        size={18}
                        aria-hidden="true"
                      />
                      <InspectionLocationSelect
                        id="staff-inspection-position"
                        label="3. Chọn ô hoặc kệ"
                        emptyLabel="Chưa có ô hoặc kệ"
                        isMobile={isMobileLocation}
                        value={activeLocation ? String(activeLocation.locationId) : ''}
                        onChange={setActiveLocationId}
                        options={(activeAisle?.locations || []).map((loc) => {
                          const itemProgress = progress.byLocation[String(loc.locationId)];
                          return {
                            value: String(loc.locationId),
                            label: `${loc.positionLabel} · ${itemProgress.isComplete ? 'Hoàn tất' : `${itemProgress.completed}/${itemProgress.total} mục`}`,
                          };
                        })}
                      />
                    </div>
                  </section>

                  <div
                    className="inventory-workspace-search"
                    role="search"
                  >
                    <Search
                      size={17}
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      aria-label="Tìm trong toàn bộ nhiệm vụ kiểm kê"
                      placeholder="Tìm serial, model, maker, mã thùng, linh kiện hoặc phụ kiện..."
                      value={workspaceSearch}
                      onChange={(event) => setWorkspaceSearch(event.target.value)}
                    />
                    {workspaceSearch && (
                      <button
                        type="button"
                        onClick={() => setWorkspaceSearch('')}
                        aria-label="Xóa nội dung tìm kiếm"
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>

                  {/* Keep inspection state for every location while showing one work area. */}
                  <div
                    className="inspection-locations-container"
                    ref={inspectionAreaRef}
                  >
                    {(activeLocation ? [activeLocation] : []).map((loc) => {
                      const isInstLoc = loc.locationType === 'INSTRUMENT';
                      const isAccLoc =
                        loc.locationType === 'ACCESSORY' ||
                        (loc.accessoryItems && loc.accessoryItems.length > 0);
                      const workspaceQuery = normalizeWorkspaceSearch(workspaceSearch);
                      const matchesWorkspaceSearch = (item) =>
                        !workspaceQuery ||
                        normalizeWorkspaceSearch(JSON.stringify(item)).includes(workspaceQuery);
                      const visibleInstrumentItems =
                        loc.instrumentItems.filter(matchesWorkspaceSearch);
                      const visibleAccessoryItems =
                        loc.accessoryItems.filter(matchesWorkspaceSearch);
                      const visibleContainerItems =
                        loc.containerItems.filter(matchesWorkspaceSearch);

                      return (
                        <div
                          key={loc.locationId}
                          className={`loc-inspection-card type-${loc.locationType}`}
                        >
                          {/* Location Header */}
                          <div className="loc-card-header">
                            <div className="loc-card-title-group">
                              <span
                                className={`pill-type ${isInstLoc ? 'type-inst' : isAccLoc ? 'type-inst' : 'type-part'}`}
                              >
                                {isInstLoc ? (
                                  <Music
                                    size={14}
                                    aria-hidden="true"
                                  />
                                ) : (
                                  <Boxes
                                    size={14}
                                    aria-hidden="true"
                                  />
                                )}
                                {isInstLoc
                                  ? 'VỊ TRÍ ĐÀN'
                                  : isAccLoc
                                    ? 'VỊ TRÍ PHỤ KIỆN'
                                    : 'KỆ LINH KIỆN'}
                              </span>
                              <h3>{loc.positionLabel}</h3>
                              <span className="zone-pill">Khu: {loc.zone || '—'}</span>
                              <span
                                className={`staff-location-completion ${progress.byLocation[String(loc.locationId)]?.isComplete ? 'is-complete' : ''}`}
                              >
                                {progress.byLocation[String(loc.locationId)]?.isComplete ? (
                                  <CheckCircle2 size={16} />
                                ) : (
                                  <ClipboardCheck size={16} />
                                )}
                                {progress.byLocation[String(loc.locationId)]?.completed}/{progress.byLocation[String(loc.locationId)]?.total} mục
                              </span>
                            </div>

                            {/* For spare part locations: check if enough containers at this location */}
                            {!isInstLoc && !isAccLoc && (
                              <div className="rack-box-checker">
                                <span className="checker-label">Kiểm tra số thùng tại kệ:</span>
                                <span className="expected-badge">Hệ thống: <strong>
                                    {loc.expectedCount ?? loc.containerItems.length} thùng</strong>
                                </span>
                                <div className="actual-input-group">
                                  <span>Thực tế:</span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    step="1"
                                    min="0"
                                    readOnly
                                    placeholder="Tự động"
                                    aria-label={`Số thùng thực tế tại ${loc.positionLabel}`}
                                    aria-readonly="true"
                                    title="Tự động tính theo tình trạng của từng thùng bên dưới"
                                    value={
                                      locationSummaries[loc.locationId]?.actualContainerCount ?? ''
                                    }
                                  />
                                  <span>thùng</span>
                                </div>

                                {/* Evaluation badge */}
                                {(() => {
                                  const exp = loc.expectedCount ?? loc.containerItems.length;
                                  const act =
                                    locationSummaries[loc.locationId]?.actualContainerCount;
                                  if (act === undefined || act === '' || act === null) {
                                    return (
                                      <span className="eval-badge eval-pending">Chưa đủ tình trạng thùng</span>
                                    );
                                  }
                                  if (Number(act) === exp) {
                                    return (
                                      <span className="eval-badge eval-matched">Đủ thùng</span>
                                    );
                                  } else if (Number(act) < exp) {
                                    return (
                                      <span className="eval-badge eval-shortage">
                                        Thiếu {exp - Number(act)} thùng
                                      </span>
                                    );
                                  } else {
                                    return (
                                      <span className="eval-badge eval-surplus">
                                        Thừa {Number(act) - exp} thùng
                                      </span>
                                    );
                                  }
                                })()}
                              </div>
                            )}
                          </div>

                          {/* Location Content: Instruments Table or Containers Table */}
                          {isInstLoc ? (
                            /* INSTRUMENT LOCATION TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: '28%' }}>Số Serial đàn</th>
                                    <th style={{ width: '14%' }}>Phân loại ban đầu</th>
                                    <th style={{ width: '32%' }}>Tình trạng kiểm kê *</th>
                                    <th style={{ width: '26%' }}>Ghi chú tình trạng</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleInstrumentItems.length === 0 ? (
                                    <tr>
                                      <td
                                        colSpan={4}
                                        className="text-muted text-center py-3"
                                      >
                                        {workspaceQuery
                                          ? 'Không tìm thấy đàn phù hợp.'
                                          : 'Không có cây đàn nào tại vị trí này.'}
                                      </td>
                                    </tr>
                                  ) : (
                                    visibleInstrumentItems.map((inst) => {
                                      const key = inst.instrumentId || inst.id;
                                      const res = instrumentResults[key] || {
                                        conditionStatus: '',
                                        note: '',
                                      };
                                      const isNew =
                                        String(inst.condition || '').toLowerCase() === 'new' ||
                                        String(inst.condition || '')
                                          .toLowerCase()
                                          .includes('mới');
                                      const details = getInspectionInstrumentDetails(inst);
                                      const isMisplaced =
                                        res.conditionStatus === 'wrong_location' ||
                                        res.conditionStatus === 'lost';
                                      const isNormal = res.conditionStatus === 'normal';
                                      const isUnselected = !res.conditionStatus;

                                      return (
                                        <Fragment key={key}>
                                          <tr
                                            className={`inst-row ${isMisplaced ? 'row-misplaced' : ''} ${isUnselected ? 'row-unselected' : ''}`}
                                          >
                                            <td data-label="Đàn cần kiểm tra">
                                              <div className="inst-name-cell">
                                                <strong>{details.model}</strong>
                                                <span className="mono-sub">Số Serial: {details.serial}
                                                </span>
                                                <span className="mono-sub">Maker: {details.maker}
                                                </span>
                                              </div>
                                            </td>

                                            <td data-label="Phân loại">
                                              <span
                                                className={`pill-cond ${isNew ? 'cond-new' : 'cond-used'}`}
                                              >
                                                {isNew ? 'Đàn mới' : 'Đàn cũ'}
                                              </span>
                                            </td>

                                            <td
                                              data-label="Tình trạng thực tế *"
                                              className="staff-inspection-condition"
                                            >
                                              <div className="condition-toggle-buttons">
                                                <button
                                                  type="button"
                                                  disabled={isReadOnly}
                                                  aria-pressed={isNormal}
                                                  className={`cond-btn btn-normal ${isNormal ? 'active' : ''}`}
                                                  onClick={() =>
                                                    setInstrumentCondition(key, 'normal')
                                                  }
                                                >
                                                  <CheckCircle2
                                                    size={16}
                                                    aria-hidden="true"
                                                  /> Đúng vị trí
                                              </button>

                                                <button
                                                  type="button"
                                                  disabled={isReadOnly}
                                                  aria-pressed={isMisplaced}
                                                  className={`cond-btn btn-misplaced ${isMisplaced ? 'active' : ''}`}
                                                  onClick={() =>
                                                    setInstrumentCondition(key, 'wrong_location')
                                                  }
                                                >
                                                  <MapPin
                                                    size={16}
                                                    aria-hidden="true"
                                                  /> Không tìm thấy
                                              </button>
                                              </div>

                                              {isUnselected && !isReadOnly && (
                                                <div className="unselected-hint">Chưa chọn tình trạng *</div>
                                              )}
                                            </td>

                                            <td
                                              data-label="Ghi chú (tùy chọn)"
                                              className="staff-inspection-note"
                                            >
                                              <input
                                                type="text"
                                                disabled={isReadOnly}
                                                className="inst-note-input"
                                                placeholder="Ghi chú tình trạng (tùy chọn)..."
                                                value={res.note || ''}
                                                aria-label={`Ghi chú đàn ${inst.serialNumber || inst.inventoryNumber || key}`}
                                                onChange={(e) =>
                                                  setInstrumentNote(key, e.target.value)
                                                }
                                              />
                                            </td>
                                          </tr>
                                          {isMisplaced && (
                                            <tr className="inspection-trace-row">
                                              <td colSpan={4}>
                                                <InstrumentLocationTrace
                                                  instrument={inst}
                                                  location={loc}
                                                  trace={res.locationTrace}
                                                  locations={liveLocations}
                                                  readOnly={isReadOnly}
                                                  onChange={(trace) =>
                                                    handleLocationTraceChange(key, trace)
                                                  }
                                                />
                                              </td>
                                            </tr>
                                          )}
                                        </Fragment>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : isAccLoc ? (
                            /* ACCESSORY LOCATION TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: '25%' }}>Mặt hàng phụ kiện</th>
                                    <th style={{ width: '15%' }}>SL theo hệ thống</th>
                                    <th style={{ width: '15%' }}>SL thực tế *</th>
                                    <th style={{ width: '22%' }}>Tình trạng *</th>
                                    <th style={{ width: '23%' }}>Ghi chú phụ kiện</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleAccessoryItems.length === 0 ? (
                                    <tr>
                                      <td
                                        colSpan={5}
                                        className="text-muted text-center py-3"
                                      >
                                        {workspaceQuery
                                          ? 'Không tìm thấy phụ kiện phù hợp.'
                                          : 'Không có mặt hàng phụ kiện nào tại vị trí này.'}
                                      </td>
                                    </tr>
                                  ) : (
                                    visibleAccessoryItems.map((acc, idx) => {
                                      const key = acc.accessoryId || acc.id || idx;
                                      const aRes = containerResults[key] || {
                                        status: '',
                                        actualQuantity: '',
                                        note: '',
                                      };

                                      return (
                                        <tr key={key}>
                                          <td data-label="Phụ kiện cần kiểm tra">
                                            <div className="inst-name-cell">
                                              <strong>{acc.name || acc.accessoryName}</strong>
                                              <div className="mono-sub">Mã: {acc.accessoryCode ||
                                                  `PK-${acc.accessoryId || idx + 1}`}
                                              </div>
                                            </div>
                                          </td>
                                          <td data-label="Số lượng hệ thống">
                                            <strong>
                                              {getExpectedQuantity(acc)} {getInspectionUnit(acc)}
                                            </strong>
                                          </td>
                                          <td data-label="Số lượng thực tế *">
                                            <input
                                              type="number"
                                              inputMode="numeric"
                                              step="1"
                                              min="0"
                                              disabled={isReadOnly}
                                              className="qty-input"
                                              placeholder="Nhập SL..."
                                              value={aRes.actualQuantity ?? ''}
                                              aria-label={`Số lượng thực tế ${acc.name || acc.accessoryName || key}`}
                                              onChange={(e) =>
                                                setContainerActualQty(
                                                  key,
                                                  e.target.value,
                                                  getExpectedQuantity(acc),
                                                  true,
                                                )
                                              }
                                            />
                                          </td>
                                          <td
                                            data-label="Tình trạng thực tế *"
                                            className="staff-inspection-condition"
                                          >
                                            <InspectionStatusSelect
                                              accessory
                                              disabled={isReadOnly}
                                              value={aRes.status}
                                              expectedQuantity={getExpectedQuantity(acc)}
                                              label={`Tình trạng ${acc.name || acc.accessoryName || key}`}
                                              onChange={(e) =>
                                                setContainerStatus(
                                                  key,
                                                  e.target.value,
                                                  getExpectedQuantity(acc),
                                                  true,
                                                )
                                              }
                                            />
                                            {['shortage', 'surplus'].includes(aRes.status) && (
                                              <small className="inspection-quantity-hint">
                                                {aRes.status === 'shortage'
                                                  ? 'Nhập số lượng từ 0 và nhỏ hơn'
                                                  : 'Nhập số lượng lớn hơn'} {getExpectedQuantity(acc)}.
                                            </small>
                                            )}
                                          </td>
                                          <td
                                            data-label="Ghi chú (tùy chọn)"
                                            className="staff-inspection-note"
                                          >
                                            <input
                                              type="text"
                                              disabled={isReadOnly}
                                              className="inst-note-input"
                                              placeholder="Ghi chú (tùy chọn)..."
                                              value={aRes.note || ''}
                                              aria-label={`Ghi chú ${acc.name || acc.accessoryName || key}`}
                                              onChange={(e) =>
                                                setContainerNote(key, e.target.value)
                                              }
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            /* SPARE PART CONTAINERS TABLE */
                            <div className="loc-items-table-wrap">
                              <table className="staff-check-table">
                                <thead>
                                  <tr>
                                    <th style={{ width: '25%' }}>Mã thùng & Tên linh kiện</th>
                                    <th style={{ width: '15%' }}>SL trong hệ thống</th>
                                    <th style={{ width: '15%' }}>SL thực tế *</th>
                                    <th style={{ width: '22%' }}>Tình trạng thùng *</th>
                                    <th style={{ width: '23%' }}>Ghi chú thùng</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {visibleContainerItems.length === 0 ? (
                                    <tr>
                                      <td
                                        colSpan={5}
                                        className="text-muted text-center py-3"
                                      >
                                        {workspaceQuery
                                          ? 'Không tìm thấy thùng linh kiện phù hợp.'
                                          : 'Không có thùng linh kiện nào tại vị trí này.'}
                                      </td>
                                    </tr>
                                  ) : (
                                    visibleContainerItems.map((c) => {
                                      const key = c.containerId;
                                      const cRes = containerResults[key] || {
                                        status: '',
                                        actualQuantity: '',
                                        note: '',
                                      };

                                      return (
                                        <tr key={key}>
                                          <td data-label="Thùng cần kiểm tra">
                                            <div className="inst-name-cell">
                                              <strong>{c.containerCode}</strong>
                                              <div className="mono-sub">{c.sparePartName}</div>
                                            </div>
                                          </td>

                                          <td data-label="Số lượng hệ thống">
                                            <strong>
                                              {getExpectedQuantity(c)} {getInspectionUnit(c, liveSpareParts)}
                                            </strong>
                                          </td>

                                          <td data-label="Số lượng thực tế *">
                                            <input
                                              type="number"
                                              inputMode="numeric"
                                              step="1"
                                              min="0"
                                              disabled={isReadOnly}
                                              className="qty-input"
                                              placeholder="Nhập SL..."
                                              value={cRes.actualQuantity ?? ''}
                                              aria-label={`Số lượng thực tế ${c.containerCode}`}
                                              onChange={(e) =>
                                                setContainerActualQty(
                                                  key,
                                                  e.target.value,
                                                  getExpectedQuantity(c),
                                                )
                                              }
                                            />
                                          </td>

                                          <td
                                            data-label="Tình trạng thùng *"
                                            className="staff-inspection-condition"
                                          >
                                            <InspectionStatusSelect
                                              disabled={isReadOnly}
                                              value={cRes.status}
                                              expectedQuantity={getExpectedQuantity(c)}
                                              label={`Tình trạng ${c.containerCode}`}
                                              onChange={(e) =>
                                                setContainerStatus(
                                                  key,
                                                  e.target.value,
                                                  getExpectedQuantity(c),
                                                )
                                              }
                                            />
                                            {['shortage', 'surplus'].includes(cRes.status) && (
                                              <small className="inspection-quantity-hint">
                                                {cRes.status === 'shortage'
                                                  ? 'Nhập số lượng lớn hơn 0 và nhỏ hơn'
                                                  : 'Nhập số lượng lớn hơn'} {getExpectedQuantity(c)}.
                                            </small>
                                            )}
                                          </td>

                                          <td
                                            data-label="Ghi chú (tùy chọn)"
                                            className="staff-inspection-note"
                                          >
                                            <input
                                              type="text"
                                              disabled={isReadOnly}
                                              className="inst-note-input"
                                              placeholder="Ghi chú thùng (tùy chọn)..."
                                              value={cRes.note || ''}
                                              aria-label={`Ghi chú ${c.containerCode}`}
                                              onChange={(e) =>
                                                setContainerNote(key, e.target.value)
                                              }
                                            />
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {orderedLocations.length > 1 && (
                    <div className="staff-location-pagination">
                      <button
                        type="button"
                        disabled={activeLocationIndex <= 0}
                        onClick={() =>
                          openInspectionLocation(
                            orderedLocations[activeLocationIndex - 1].locationId,
                          )
                        }
                      >
                        <ChevronLeft size={16} /> Vị trí trước
                    </button>
                      <span>
                        {activeLocationIndex + 1} / {orderedLocations.length}
                      </span>
                      <button
                        type="button"
                        disabled={activeLocationIndex >= orderedLocations.length - 1}
                        onClick={() =>
                          openInspectionLocation(
                            orderedLocations[activeLocationIndex + 1].locationId,
                          )
                        }
                      >
                      Vị trí tiếp <ChevronRight size={16} />
                      </button>
                    </div>
                  )}

                  {/* General Staff Note & Submit Bar */}
                  <details
                    className="staff-report-note"
                    key={`note-${selectedTask.id}`}
                    open={generalNote ? true : undefined}
                  >
                    <summary>Ghi chú tổng kết (tùy chọn)</summary>
                    <div className="general-note-field">
                      <textarea
                        id="staff-audit-summary-note"
                        aria-label="Ghi chú tổng kết (tùy chọn)"
                        rows={2}
                        disabled={isReadOnly}
                        placeholder="Ghi chú phát sinh hoặc đề xuất xử lý..."
                        value={generalNote}
                        onChange={(e) => setGeneralNote(e.target.value)}
                      />
                    </div>
                  </details>

                  {!isReportReadOnly && (
                    <div className="staff-submit-bar">
                      <div className="staff-submit-caption">
                        <strong>
                          {progress.completedLocations}/{groupedLocations.length} vị trí hoàn tất</strong>
                        <span
                          className="staff-submit-readiness"
                          aria-live="polite"
                        >
                          {selectedTaskOverdue
                            ? 'Quá hạn · Chờ Owner gia hạn để gửi kết quả'
                            : isInspectionComplete
                              ? 'Đã đủ thông tin để gửi'
                              : `Còn ${progress.totalChecks - progress.completedChecks} mục cần kiểm tra`}
                        </span>
                      </div>
                      <div className="submit-action-right">
                        <button
                          type={awaitingReview ? 'button' : 'submit'}
                          className="stocktake-primary-btn submit-audit-btn"
                          disabled={
                            isReadOnly ||
                            isSubmitting ||
                            isConfirmingSubmit ||
                            awaitingReview ||
                            !isInspectionComplete
                          }
                        >
                          {isSubmitting ? (
                            <RefreshCw
                              size={16}
                              className="spin-icon"
                            />
                          ) : (
                            <Send size={16} />
                          )}
                          <span>
                            {awaitingReview
                              ? 'Chờ xem xét'
                              : isSubmitting
                                ? 'Đang gửi kết quả...'
                                : 'Gửi kết quả kiểm kê'}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
