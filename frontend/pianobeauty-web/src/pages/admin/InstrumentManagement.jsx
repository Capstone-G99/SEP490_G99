import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import MobileSelect from '../../components/common/MobileSelect';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authStorage';
import instrumentService from '../../api/instrumentService';
import inventoryService from '../../api/inventoryService';
import inventoryAuditService from '../../api/inventoryAuditService';
import repairService from '../../api/repairService';
import {
  brandService,
  instrumentModelService,
  warehouseLocationService,
} from '../../api/masterDataService';
import {
  isEmptyInstrumentLocation,
  isLiquidationStorageLocation,
  liquidationZoneLabel,
} from '../../utils/storageLocations';
import { buildInstrumentLocationTimeline } from '../../utils/instrumentLocationHistory';
import { readableWorkflowNotes } from '../../utils/workflowNotes';
import { salesContractService } from '../../services/salesContractService';
import warehouseTransferService from '../../services/warehouseTransferService';
import userService from '../../api/userService';
import axiosClient from '../../api/axiosClient';
import { apiErrorMessage } from '../../api/apiError';
import { getInstrumentStatusLabel, toInstrumentView } from '../../api/instrumentAdapter';
import CatalogFilterInput from '../../components/common/CatalogFilterInput';
import SellingPriceEditor from '../../components/instruments/SellingPriceEditor';
import InstrumentSellingPriceDialog from '../../components/instruments/InstrumentSellingPriceDialog';
import WarehouseLocationMapDialog from '../../components/admin/WarehouseLocationMapDialog';
import { Header } from '../../components/header/Header';
import Sidebar from '../../components/sidebar/Sidebar';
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
} from 'lucide-react';
import './PersonnelManagement.css';
import './InstrumentManagement.css';
import './SupplierBatchManagement.css';

const CONDITION_CONFIG = {
  NEW: {
    key: 'NEW',
    label: 'Đàn mới',
    badgeClass: 'badge-new',
    icon: Sparkles,
    color: '#2563eb',
  },
  USED: {
    key: 'USED',
    label: 'Đàn cũ',
    badgeClass: 'badge-used',
    icon: Wrench,
    color: '#d97706',
  },
  REPAIRED: {
    key: 'REPAIRED',
    label: 'Đã sửa chữa',
    badgeClass: 'badge-repaired',
    icon: CheckCircle2,
    color: '#16a34a',
  },
  UNREPAIRABLE: {
    key: 'UNREPAIRABLE',
    label: 'Không thể sửa chữa',
    badgeClass: 'badge-unrepairable',
    icon: AlertOctagon,
    color: '#dc2626',
  },
  OTHER: {
    key: 'OTHER',
    label: 'Khác',
    badgeClass: 'badge-default',
    icon: Music,
    color: '#64748b',
  },
};

const DEFAULT_FILTER_STATUSES = [
  'Available',
  'Out-for-repair',
  'Under-repair',
  'Repaired',
  'Reserved',
  'Dispatching',
  'PendingDisposal',
  'Lost',
];

const getLocationAisle = (location) => location.aisle || 'Dãy chung';
const normalizeLocationText = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const getLocationZone = (location) =>
  location.zone ||
  (normalizeLocationText(location.description).includes('dan cu')
    ? 'Khu vực Đàn Cũ'
    : normalizeLocationText(location.description).includes('dan moi')
      ? 'Khu vực Đàn Mới'
      : normalizeLocationText(location.description).includes('thanh ly')
        ? 'Khu vực Thanh Lý'
        : 'Khu vực Kho');

function groupFilterLocations(locations) {
  const zones = new Map();
  for (const location of locations) {
    if (location.isActive === false) {
      continue;
    }
    const zoneKey = location.zone || getLocationZone(location);
    const aisleKey = getLocationAisle(location);
    if (!zones.has(zoneKey)) {
      zones.set(zoneKey, {
        label: isLiquidationStorageLocation(location)
          ? liquidationZoneLabel(location)
          : getLocationZone(location),
        locationZone: location.zone,
        aisles: new Map(),
      });
    }
    const { aisles } = zones.get(zoneKey);
    if (!aisles.has(aisleKey)) {
      aisles.set(aisleKey, { locationAisle: location.aisle, cells: [] });
    }
    aisles.get(aisleKey).cells.push(location);
  }
  return zones;
}

function InstrumentLocationFilter({ locations, value, onChange }) {
  const zones = useMemo(() => groupFilterLocations(locations), [locations]);
  const [open, setOpen] = useState(false);
  const [zoneKey, setZoneKey] = useState('');
  const [aisleKey, setAisleKey] = useState('');
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);
  const stepRef = useRef(null);
  const zone = zones.get(zoneKey);
  const aisle = zone?.aisles.get(aisleKey);
  const step = aisle ? 2 : zone ? 1 : 0;

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const closeOutside = (event) => {
      if (!wrapperRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => {
    if (open) {
      stepRef.current?.focus({ preventScroll: true });
    }
  }, [open, step]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };
  const select = (nextValue) => {
    onChange(nextValue);
    close();
  };

  return (
    <div
      className="im-filter-item im-filter-location"
      ref={wrapperRef}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.preventDefault();
          close();
        }
      }}
    >
      <label
        id="im-filter-location-label"
        htmlFor="im-filter-location"
      >VỊ TRÍ</label>
      <div className="im-filter-location-wrap">
        <button
          ref={triggerRef}
          id="im-filter-location"
          type="button"
          className="im-location-picker-trigger im-location-filter-trigger"
          aria-labelledby="im-filter-location-label im-filter-location-value"
          aria-expanded={open}
          aria-controls={open ? 'im-location-filter-popover' : undefined}
          onClick={() => {
            if (open) {
              return close();
            }
            setZoneKey(value?.zoneKey || '');
            setAisleKey(value?.aisleKey || '');
            setOpen(true);
          }}
        >
          <MapPin
            size={16}
            aria-hidden="true"
          />
          <span id="im-filter-location-value">{value?.label || 'Chọn vị trí'}</span>
          <ChevronDown
            size={15}
            aria-hidden="true"
          />
        </button>

        {open && (
          <div
            id="im-location-filter-popover"
            className="im-filter-location-popover im-location-filter-popover"
            role="group"
            aria-labelledby="im-location-filter-step"
          >
            <div className="im-filter-location-popover-header">
              <div className="im-location-picker-breadcrumb">
                {['Khu vực', 'Dãy', 'Ô'].map((label, index) => (
                  <span
                    key={label}
                    className={index === step ? 'is-current' : index < step ? 'is-complete' : ''}
                    aria-current={index === step ? 'step' : undefined}
                  >
                    {label}
                  </span>
                ))}
              </div>
              <button
                type="button"
                aria-label="Đóng bộ lọc vị trí"
                onClick={close}
              >
                <X size={16} />
              </button>
            </div>
            <p
              id="im-location-filter-step"
              ref={stepRef}
              tabIndex={-1}
              className="im-location-picker-label"
            >
              {aisle
                ? `Chọn ô trong ${aisleKey}`
                : zone
                  ? `Chọn dãy trong ${zone.label}`
                  : 'Chọn khu vực'}
            </p>
            <div
              key={step}
              className="im-location-picker-options im-filter-location-options"
            >
              {!zones.size && <p role="status">Chưa có vị trí để chọn.</p>}
              {!zone &&
                [...zones].map(([key, entry]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setZoneKey(key);
                      setAisleKey('');
                    }}
                  >
                    <Layers size={17} />
                    <span>{entry.label}</span>
                    <ArrowRight size={15} />
                  </button>
                ))}
              {zone &&
                !aisle &&
                [...zone.aisles.keys()].map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAisleKey(key)}
                  >
                    <ArchiveX size={17} />
                    <span>{key}</span>
                    <ArrowRight size={15} />
                  </button>
                ))}
              {aisle?.cells.map(({ locationId, rack, locationName }) => {
                const label = rack ? `Ô ${rack}` : locationName || 'Ô chưa đặt tên';
                return (
                  <button
                    key={locationId}
                    type="button"
                    aria-current={value?.locationId === locationId || undefined}
                    className={value?.locationId === locationId ? 'is-selected' : ''}
                    onClick={() =>
                      select({
                        zoneKey,
                        aisleKey,
                        locationId,
                        label: `${zone.label} › ${aisleKey} › ${label}`,
                      })
                    }
                  >
                    <MapPin size={17} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
            <div className="im-location-picker-footer im-location-filter-footer">
              {zone && (
                <button
                  type="button"
                  className="im-location-picker-back back-action-button"
                  onClick={() => (aisle ? setAisleKey('') : setZoneKey(''))}
                >
                  <Undo2 size={15} /> Quay lại</button>
              )}
              {zone?.locationZone && !aisle && (
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  onClick={() =>
                    select({
                      zoneKey,
                      locationZone: zone.locationZone,
                      label: `${zone.label} › Tất cả dãy`,
                    })
                  }
                >Chọn cả khu</button>
              )}
              {zone?.locationZone && aisle?.locationAisle && (
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  onClick={() =>
                    select({
                      zoneKey,
                      aisleKey,
                      locationZone: zone.locationZone,
                      locationAisle: aisle.locationAisle,
                      label: `${zone.label} › ${aisleKey} › Tất cả ô`,
                    })
                  }
                >Chọn cả dãy</button>
              )}
              {value && (
                <button
                  type="button"
                  className="im-btn im-btn-outline"
                  onClick={() => select(null)}
                >
                  <X size={15} /> Xóa lọc</button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const CONDITION_TABS = [
  { value: '', label: 'Tất cả', description: 'Toàn bộ danh sách', icon: Music, tone: 'all' },
  {
    value: 'Used',
    label: 'Đàn cũ',
    description: 'Đàn đã qua sử dụng',
    icon: History,
    tone: 'used',
  },
  { value: 'New', label: 'Đàn mới', description: 'Đàn mới nhập kho', icon: Sparkles, tone: 'new' },
  {
    value: 'Unrepairable',
    label: 'Không thể sửa chữa',
    description: 'Chờ xử lý hoặc thanh lý',
    icon: AlertOctagon,
    tone: 'unrepairable',
  },
];

function getConditionGroup(item) {
  const cond = String(item.raw?.condition || item.condition || '')
    .trim()
    .toLowerCase();
  const status = String(item.raw?.status || item.status || '')
    .trim()
    .toLowerCase();

  if (
    cond === 'unrepairable' ||
    cond === 'không thể sửa chữa' ||
    status === 'pendingdisposal' ||
    status === 'chờ thanh lý' ||
    status === 'pendingdisposaltransfer' ||
    status === 'chờ điều chuyển thanh lý'
  ) {
    return CONDITION_CONFIG.UNREPAIRABLE;
  }
  if (
    cond === 'repaired' ||
    cond === 'đã sửa chữa' ||
    status === 'repaired' ||
    status === 'đã sửa chữa'
  ) {
    return CONDITION_CONFIG.USED;
  }
  if (['used', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond)) {
    return CONDITION_CONFIG.USED;
  }
  if (['new', 'mới', 'đàn mới'].includes(cond)) {
    return CONDITION_CONFIG.NEW;
  }
  return {
    ...CONDITION_CONFIG.OTHER,
    label: item.condition || 'Khác',
  };
}

function isUnrepairableItem(item, condGroupKey) {
  if (condGroupKey === 'UNREPAIRABLE') {
    return true;
  }
  if (!item) {
    return false;
  }
  const cond = String(item.raw?.condition || item.condition || '')
    .trim()
    .toLowerCase();
  const status = String(item.raw?.status || item.status || '')
    .trim()
    .toLowerCase();
  return (
    cond === 'unrepairable' ||
    cond === 'không thể sửa chữa' ||
    status === 'pendingdisposal' ||
    status === 'chờ thanh lý' ||
    status === 'pendingdisposaltransfer' ||
    status === 'chờ điều chuyển thanh lý'
  );
}

const REPAIR_ORDER_STATUS_MAP = {
  PENDING: 'Chờ kiểm định',
  INSPECTING: 'Đang kiểm định',
  PENDING_REVIEW: 'Chờ xem xét',
  REJECTED: 'Từ chối',
  APPROVED: 'Đã duyệt (Chờ LK)',
  IN_PROGRESS: 'Đang sửa chữa',
  PENDING_QA: 'Chờ QC',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

const isSoldInstrument = (item) => {
  const status = String(item?.raw?.status || item?.status || '')
    .trim()
    .toLowerCase();
  return ['sold', 'đã bán', 'đã xuất'].includes(status);
};

const isMissingInstrument = (item) => {
  const status = String(item?.raw?.status || item?.status || '')
    .trim()
    .toLowerCase();
  return ['lost', 'bị mất', 'không tìm thấy'].includes(status);
};

const getInstrumentAge = (item) => {
  const receivedValue = item?.raw?.receivedDate || item?.raw?.receivedAt || item?.raw?.createdAt;
  if (!receivedValue) {
    return null;
  }
  const receivedDate = new Date(receivedValue);
  if (Number.isNaN(receivedDate.getTime())) {
    return null;
  }
  const soldValue =
    item?.raw?.soldAt || item?.raw?.dispatchedAt || item?.raw?.updatedAt || item?.updatedAt;
  const soldDate = isSoldInstrument(item) && soldValue ? new Date(soldValue) : null;
  const endTime = soldDate && !Number.isNaN(soldDate.getTime()) ? soldDate.getTime() : Date.now();
  const days = Math.max(0, Math.floor((endTime - receivedDate.getTime()) / 86400000));
  if (days >= 365) {
    return { label: `${Math.floor(days / 365)} năm`, days, receivedDate };
  }
  if (days >= 30) {
    return { label: `${Math.floor(days / 30)} tháng`, days, receivedDate };
  }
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
  const catalogsRef = useRef({ brands: [], models: [], locations: [] });
  const catalogsPromiseRef = useRef(null);
  const [total, setTotal] = useState(0);
  const [conditionTotals, setConditionTotals] = useState(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [loading, setLoading] = useState(false);
  const hasLoadedDataRef = useRef(false);
  const loadRequestId = useRef(0);
  const summaryRequestId = useRef(0);
  const [error, setError] = useState('');
  const location = useLocation();
  const [search, setSearch] = useState(location.state?.search || '');
  const searchRef = useRef(location.state?.search || '');
  const [filterBrandId, setFilterBrandId] = useState(location.state?.filterBrandId || '');
  const [filterTypeId] = useState(location.state?.filterTypeId || '');
  const [filterModelId, setFilterModelId] = useState(location.state?.filterModelId || '');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterAge, setFilterAge] = useState('');
  const filterAgeRef = useRef('');
  const [ageOptions, setAgeOptions] = useState([]);
  const [filterStatuses, setFilterStatuses] = useState(DEFAULT_FILTER_STATUSES);
  const [filterCondition, setFilterCondition] = useState('');
  const [filterLocation, setFilterLocation] = useState(null);
  const liquidationLocationPickerRef = useRef(null);
  const [collapsedConditions, setCollapsedConditions] = useState({});
  const [inventoryActionModal, setInventoryActionModal] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);
  const showToast = (msg, isError = false) => {
    setToastMessage({ text: msg, isError });
    setTimeout(() => setToastMessage(null), 4000);
  };
  const [warehouseStaffList, setWarehouseStaffList] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [selectedLiquidationLocationId, setSelectedLiquidationLocationId] = useState('');
  const [liquidationNotes, setLiquidationNotes] = useState('');
  const [isMovingToShowroom, setIsMovingToShowroom] = useState(false);

  const loadCatalogs = () => {
    const cached = catalogsRef.current;
    if (cached.brands.length || cached.models.length || cached.locations.length) {
      return Promise.resolve(cached);
    }
    if (catalogsPromiseRef.current) {
      return catalogsPromiseRef.current;
    }

    catalogsPromiseRef.current = Promise.all([
      brandService.getAll(),
      instrumentModelService.getAll(),
      warehouseLocationService.getOptions(),
    ])
      .then(([brands, models, locations]) => {
        const nextCatalogs = { brands, models, locations };
        catalogsRef.current = nextCatalogs;
        setCatalogs(nextCatalogs);
        return nextCatalogs;
      })
      .finally(() => {
        catalogsPromiseRef.current = null;
      });
    return catalogsPromiseRef.current;
  };

  const modelFilterOptions = useMemo(
    () =>
      catalogs.models.map((model) => {
        const brand = catalogs.brands.find((entry) => entry.brandId === model.brandId)?.brandName;
        return {
          value: model.modelId,
          label: brand ? `${model.modelName} (${brand})` : model.modelName,
          searchText: brand || model.modelName,
        };
      }),
    [catalogs.models, catalogs.brands],
  );
  const statusFilterOptions = useMemo(
    () =>
      filterStatuses.map((value) => ({
        value,
        label: getInstrumentStatusLabel(value, { sentenceCase: true }),
        searchText: value,
      })),
    [filterStatuses],
  );

  const isWarehouseStaffUser = (u) => {
    if (!u) {
      return false;
    }
    if (u.isActive === false) {
      return false;
    }

    const roleCode = String(
      u.roleCode || u.role?.roleCode || (typeof u.role === 'string' ? u.role : '') || '',
    )
      .toUpperCase()
      .trim();

    const roleName = String(u.roleName || u.role?.roleName || '')
      .trim()
      .toLowerCase();

    // Loại trừ rõ ràng các vai trò khác không phải nhân viên kho
    if (
      roleCode.includes('SALE') ||
      roleCode.includes('TECH') ||
      roleCode.includes('MANAGER') ||
      roleCode.includes('ADMIN') ||
      roleCode.includes('OWNER') ||
      roleCode.includes('ACCOUNT') ||
      roleName.includes('bán hàng') ||
      roleName.includes('sale') ||
      roleName.includes('quản lý') ||
      roleName.includes('manager') ||
      roleName.includes('kỹ thuật') ||
      roleName.includes('technician') ||
      roleName.includes('kế toán')
    ) {
      return false;
    }

    // Chỉ chọn nhân viên có vai trò Warehouse Staff
    if (roleCode === 'WAREHOUSE_STAFF' || roleCode === 'STAFF') {
      return true;
    }
    if (roleName === 'warehouse staff' || roleName === 'nhân viên kho') {
      return true;
    }
    if (roleName.includes('kho')) {
      return true;
    }

    return false;
  };

  useEffect(() => {
    userService
      .getEveryUser()
      .then((res) => {
        const users = Array.isArray(res) ? res : res?.items || [];
        const staffUsers = users.filter(isWarehouseStaffUser);
        setWarehouseStaffList(staffUsers);
      })
      .catch((error) => {
        setWarehouseStaffList([]);
        showToast(apiErrorMessage(error, 'Không thể tải nhân viên kho.'), true);
      });
  }, []);

  useEffect(() => {
    if (inventoryActionModal?.type === 'liquidation') {
      const exists = warehouseStaffList.some(
        (s) => String(s.userId || s.id) === String(selectedStaffId),
      );
      if (!exists && warehouseStaffList.length > 0) {
        setSelectedStaffId(String(warehouseStaffList[0].userId || warehouseStaffList[0].id));
      }
    }
  }, [inventoryActionModal, warehouseStaffList, selectedStaffId]);

  useEffect(() => {
    const handleTransferUpdated = () => {
      refreshInventory();
    };
    window.addEventListener('warehouse-transfer-updated', handleTransferUpdated);
    window.addEventListener('pb_transfer_tasks_updated', handleTransferUpdated);
    window.addEventListener('storage', handleTransferUpdated);
    window.addEventListener('focus', handleTransferUpdated);

    const handleVisibility = () => {
      if (!document.hidden) {
        handleTransferUpdated();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    let channel = null;
    try {
      channel = new BroadcastChannel('pb_warehouse_transfer_channel');
      channel.onmessage = (event) => {
        if (event.data?.type === 'TRANSFER_COMPLETED') {
          const t = event.data.task;
          showToast(
            `Nhân viên kho đã hoàn thành điều chuyển đàn [${t?.instrumentName || 'Piano'} - Serial: ${t?.serialNumber || '—'}] sang vị trí thanh lý. Trạng thái đàn hiện là CHỜ THANH LÝ.`,
          );
        }
        handleTransferUpdated();
      };
    } catch {}

    return () => {
      window.removeEventListener('warehouse-transfer-updated', handleTransferUpdated);
      window.removeEventListener('pb_transfer_tasks_updated', handleTransferUpdated);
      window.removeEventListener('storage', handleTransferUpdated);
      window.removeEventListener('focus', handleTransferUpdated);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
    };
    // Re-register the external refresh handlers whenever the active criteria change.
    // Otherwise the focus/visibility callbacks keep the filters captured when the
    // current page was first opened and can reload an unfiltered list on tab return.
  }, [
    page,
    pageSize,
    filterBrandId,
    filterTypeId,
    filterModelId,
    filterStatus,
    filterAge,
    filterCondition,
    filterLocation,
  ]);
  const [locationModalItem, setLocationModalItem] = useState(null);
  const [locationMapTarget, setLocationMapTarget] = useState(null);
  const [locationHistoryModalItem, setLocationHistoryModalItem] = useState(null);
  const [locationHistoryList, setLocationHistoryList] = useState({
    apiTransactions: [],
    localHistory: [],
  });
  const [locationHistoryLoading, setLocationHistoryLoading] = useState(false);
  const locationHistoryRequest = useRef(0);

  const handleOpenLocationHistory = async (item) => {
    const request = ++locationHistoryRequest.current;
    setLocationHistoryModalItem(item);
    setLocationHistoryLoading(true);

    const instId = item.instrumentId || item.raw?.instrumentId;
    const loadTransactions = async () => {
      const transactions = [];
      let page = 1;
      let hasNextPage;
      do {
        const { data } = await axiosClient.get('/api/v1/inventory/transactions', {
          params: { instrumentId: instId, page, pageSize: 100 },
        });
        if (Array.isArray(data)) {
          return data;
        }
        transactions.push(...(data?.items ?? []));
        hasNextPage = data?.hasNextPage;
        page++;
      } while (hasNextPage && request === locationHistoryRequest.current);
      return transactions;
    };
    const [loadedTransactions, orders] = instId
      ? await Promise.all([
          loadTransactions().catch((err) => {
            console.warn('Không thể tải inventory transactions từ API:', err);
            return [];
          }),
          repairService.getOrders({ instrumentId: instId }).catch(() => []),
        ])
      : [[], []];
    if (request !== locationHistoryRequest.current) {
      return;
    }

    let transactions = loadedTransactions;
    if (loadedTransactions.some((transaction) => transaction.referenceType === 'InventoryAudit')) {
      const auditData = await inventoryAuditService.syncWithBackend().catch(() => null);
      if (request !== locationHistoryRequest.current) {
        return;
      }
      const reports = auditData?.reports ?? inventoryAuditService.getReports();
      const reportById = new Map(reports.map((report) => [String(report.id), report]));
      transactions = loadedTransactions.map((transaction) => {
        if (transaction.referenceType !== 'InventoryAudit') {
          return transaction;
        }
        const reportId = transaction.notes?.match(/báo cáo\s+([\w-]+)/i)?.[1];
        const checkedBy = reportById.get(String(reportId))?.submittedBy?.trim();
        return checkedBy ? { ...transaction, auditCheckedBy: checkedBy } : transaction;
      });
    }

    let localHistory = [];
    try {
      const raw = localStorage.getItem(`pb_loc_history_${instId || item.id}`);
      if (raw) {
        localHistory = JSON.parse(raw);
      }
    } catch {}

    setLocationHistoryList({
      apiTransactions: transactions,
      localHistory,
      repairOrders: Array.isArray(orders) ? orders : [],
    });
    setLocationHistoryLoading(false);
  };

  const buildLegacyLocationHistoryTimeline = (item, historyState, catalogsList) => {
    if (!item) {
      return [];
    }

    const locId = item.locationId || item.raw?.locationId;
    const currentLoc =
      item.locationObj ||
      catalogsList.locations.find((l) => Number(l.locationId) === Number(locId));

    const formatLocationObject = (loc) => {
      if (!loc) {
        return 'Chưa xếp vị trí';
      }
      const locationSearchText = normalizeLocationText(
        [loc.zone, loc.locationCode, loc.locationName, loc.description].join(' '),
      );
      if (locationSearchText.includes('showroom') || locationSearchText.includes('trung bay')) {
        return 'Showroom';
      }
      const zone =
        loc.zone ||
        (loc.description?.includes('Đàn Cũ')
          ? 'Khu vực Đàn Cũ'
          : loc.description?.includes('Đàn Mới')
            ? 'Khu vực Đàn Mới'
            : 'Khu vực Kho');
      const aisle = loc.aisle || 'Dãy chung';
      const rack = loc.rack
        ? String(loc.rack).startsWith('Ô')
          ? loc.rack
          : 'Ô ' + loc.rack
        : loc.locationName || loc.locationCode || '';
      return zone + ' › ' + aisle + ' › ' + rack;
    };

    const currentLocLabel = formatLocationObject(currentLoc);

    const getLocLabelByIdOrCode = (id, code) => {
      if (!id && !code) {
        return 'Chưa xác định';
      }
      const found = catalogsList.locations.find(
        (l) => Number(l.locationId) === Number(id) || l.locationCode === code,
      );
      if (found) {
        return formatLocationObject(found);
      }
      return code || (id ? 'Vị trí #' + id : 'Chưa xác định');
    };

    const events = [];

    if (historyState?.localHistory && Array.isArray(historyState.localHistory)) {
      historyState.localHistory.forEach((h, idx) => {
        events.push({
          id: 'local-' + idx,
          date: new Date(h.timestamp || Date.now()),
          type: 'TRANSFER',
          typeLabel: 'Điều chuyển vị trí',
          from: h.fromLocationLabel || getLocLabelByIdOrCode(h.fromLocationId),
          to: h.toLocationLabel || getLocLabelByIdOrCode(h.toLocationId),
          performedBy: h.performedBy || 'Thủ kho',
          notes: h.reason || h.notes || 'Cập nhật vị trí lưu kho',
          isCurrent: idx === 0,
        });
      });
    }

    if (historyState?.apiTransactions && Array.isArray(historyState.apiTransactions)) {
      historyState.apiTransactions.forEach((t) => {
        // Assessment only changes condition/status. It is not a warehouse
        // location movement and must not appear in the location timeline.
        if (String(t.transactionType || '').toUpperCase() === 'ASSESSMENT') {
          return;
        }
        const pairedTransfer = historyState.apiTransactions.find(
          (entry) =>
            entry.transactionDate === t.transactionDate &&
            entry.transactionType ===
              (t.transactionType === 'TransferIn' ? 'TransferOut' : 'TransferIn'),
        );
        if (t.transactionType === 'TransferOut' && pairedTransfer) {
          return;
        }
        const isTransfer = ['TRANSFER', 'TransferIn', 'TransferOut'].includes(t.transactionType);
        const isShowroomTransfer = normalizeLocationText(t.notes).includes('showroom');
        const fromLabel = getLocLabelByIdOrCode(
          t.fromLocationId ||
            (t.transactionType === 'TransferIn' ? pairedTransfer?.fromLocationId : null),
          t.fromLocationCode || pairedTransfer?.fromLocationCode,
        );
        const toLabel =
          t.transactionType === 'PickingCompleted'
            ? 'Soạn hàng'
            : isShowroomTransfer
              ? 'Showroom'
              : getLocLabelByIdOrCode(t.toLocationId, t.toLocationCode);
        events.push({
          id: 'api-' + t.inventoryTransactionId,
          date: new Date(t.transactionDate),
          type: isTransfer ? 'TRANSFER' : t.transactionType,
          typeLabel:
            t.transactionType === 'RECEIVING'
              ? 'Tiếp nhận kho'
              : t.transactionType === 'PickingCompleted'
                ? 'Đã soạn hàng'
                : t.transactionType === 'Restocked'
                  ? 'Đã xếp lại vào kho'
                  : t.transactionType === 'Adjustment'
                    ? 'Điều chỉnh tồn kho'
                    : isShowroomTransfer
                      ? 'Chuyển qua trưng bày Showroom'
                      : isTransfer
                        ? 'Điều chuyển vị trí'
                        : t.transactionType,
          from: fromLabel,
          to: toLabel,
          performedBy: isShowroomTransfer ? 'Owner' : t.performedByUsername || 'Hệ thống',
          notes: isShowroomTransfer
            ? null
            : readableWorkflowNotes(t.notes, 'Giao dịch thay đổi vị trí kho'),
          isCurrent: false,
        });
      });
    }

    const receivedValue = item.raw?.receivedDate || item.raw?.receivedAt || item.raw?.createdAt;
    const receivedDate = receivedValue
      ? new Date(receivedValue)
      : new Date(Date.now() - 30 * 86400000);
    const contractNo = getInstrumentContractNo(item);

    const initialReceivingEvent = {
      id: 'initial-receiving',
      date: receivedDate,
      type: 'RECEIVING',
      typeLabel: events.length === 0 ? 'Nhập kho ban đầu (Vị trí hiện tại)' : 'Nhập kho ban đầu',
      from: 'Container nhập khẩu (HĐ: ' + contractNo + ')',
      to:
        events.length > 0
          ? [...events].sort((a, b) => a.date.getTime() - b.date.getTime())[0].from
          : currentLoc
            ? currentLocLabel
            : 'Khu vực tiếp nhận',
      performedBy: 'Owner',
      notes: item.raw?.notes || 'Tiếp nhận đàn từ container nhập khẩu theo hợp đồng ' + contractNo,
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
    if (!item) {
      return '—';
    }
    if (item.contractNo && item.contractNo !== '—') {
      return item.contractNo;
    }
    if (item.raw?.contractNo) {
      return item.raw.contractNo;
    }
    if (item.raw?.contract_no) {
      return item.raw.contract_no;
    }

    const notes = String(item.raw?.notes || item.notes || '');
    const contractMatch =
      notes.match(/(?:contract|hợp đồng|hd)[\s:#_-]+([A-Za-z0-9_-]+)/i) ||
      notes.match(/Invoice:\s*([A-Za-z0-9_-]+)/i) ||
      notes.match(/REC-([A-Za-z0-9_-]+)/i);
    if (contractMatch && contractMatch[1]) {
      return contractMatch[1];
    }

    const serial = String(item.serial || item.serialNumber || '')
      .trim()
      .toLowerCase();
    if (serial) {
      try {
        const scList = salesContractService.getAll();
        if (Array.isArray(scList)) {
          const found = scList.find(
            (c) =>
              Array.isArray(c?.items) &&
              c.items.some(
                (it) =>
                  String(it.serialNo || '')
                    .trim()
                    .toLowerCase() === serial,
              ),
          );
          if (found) {
            return found.contractNo || found.contract_no || '—';
          }
        }
      } catch {}
    }

    return '—';
  };

  const historyDisplayItem =
    locationHistoryModalItem || (isSoldInstrument(locationModalItem) ? locationModalItem : null);
  const locationHistoryTimeline = locationHistoryLoading
    ? []
    : buildInstrumentLocationTimeline(
        historyDisplayItem,
        locationHistoryList,
        catalogs.locations,
        getInstrumentContractNo(historyDisplayItem),
      );

  const formatItemLocationLabel = (item) => {
    if (!item) {
      return 'Chưa xếp';
    }
    if (isSoldInstrument(item)) {
      return 'Đã rời kho';
    }
    if (isMissingInstrument(item) || item.raw?.locationUnconfirmedByAudit) {
      return 'Không xác định';
    }
    const locId = item.locationId || item.raw?.locationId;
    const loc =
      item.locationObj || catalogs.locations.find((l) => Number(l.locationId) === Number(locId));
    if (!loc) {
      return item.location || 'Chưa xếp';
    }
    const locationSearchText = String(
      [loc.zone, loc.locationCode, loc.locationName, loc.description].filter(Boolean).join(' '),
    )
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
    if (locationSearchText.includes('showroom') || locationSearchText.includes('trung bay')) {
      return 'Showroom';
    }
    if (isLiquidationStorageLocation(loc)) {
      return liquidationZoneLabel(loc);
    }
    const rackStr = loc.rack ? (String(loc.rack).startsWith('Ô') ? loc.rack : 'Ô ' + loc.rack) : '';
    if (loc.aisle && rackStr) {
      return loc.aisle + ' › ' + rackStr;
    }
    if (rackStr) {
      return rackStr;
    }
    return loc.locationName || loc.locationCode || item.location || 'Chưa xếp';
  };

  const toggleCondition = (key) =>
    setCollapsedConditions((prev) => ({ ...prev, [key]: !prev[key] }));

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);
  const [sellingPriceItem, setSellingPriceItem] = useState(null);
  const [repairContext, setRepairContext] = useState({
    loading: false,
    error: '',
    activeOrder: null,
    completedOrder: null,
    cost: null,
  });

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  const [formData, setFormData] = useState({});
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [locationPickerPurpose, setLocationPickerPurpose] = useState('form');
  const [selectedLocationZone, setSelectedLocationZone] = useState('');
  const [selectedLocationAisle, setSelectedLocationAisle] = useState('');

  useEffect(() => {
    if (!isLocationPickerOpen || locationPickerPurpose !== 'liquidation') {
      return undefined;
    }
    const handleOutsideClick = (event) => {
      if (
        liquidationLocationPickerRef.current &&
        !liquidationLocationPickerRef.current.contains(event.target)
      ) {
        setIsLocationPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isLocationPickerOpen, locationPickerPurpose]);

  const isShowroomLocation = (location) => {
    const searchable = normalizeLocationText(
      [
        getLocationZone(location),
        location.locationCode,
        location.locationName,
        location.description,
      ].join(' '),
    );
    return searchable.includes('showroom') || searchable.includes('trung bay');
  };
  const selectableLocations = useMemo(
    () => catalogs.locations.filter(isEmptyInstrumentLocation),
    [catalogs.locations],
  );
  const locationZones = useMemo(
    () => [...new Set(selectableLocations.map(getLocationZone))],
    [selectableLocations],
  );
  const liquidationLocationsByZone = new Map();
  const currentLiquidationLocationId =
    inventoryActionModal?.item?.locationId ?? inventoryActionModal?.item?.raw?.locationId;
  for (const location of selectableLocations) {
    if (
      !isLiquidationStorageLocation(location) ||
      Number(location.locationId) === Number(currentLiquidationLocationId)
    ) {
      continue;
    }
    const zone = liquidationZoneLabel(location);
    if (!liquidationLocationsByZone.has(zone)) {
      liquidationLocationsByZone.set(zone, location);
    }
  }
  const locationsInSelectedZone = selectableLocations.filter(
    (location) => getLocationZone(location) === selectedLocationZone,
  );
  const selectedZoneIsLiquidation = locationsInSelectedZone.some(isLiquidationStorageLocation);
  const locationAisles = selectedZoneIsLiquidation
    ? []
    : [...new Set(locationsInSelectedZone.map(getLocationAisle))];
  const locationsInSelectedAisle = locationsInSelectedZone.filter(
    (location) => getLocationAisle(location) === selectedLocationAisle,
  );
  const getPickerLocationLabel = (location) =>
    isLiquidationStorageLocation(location)
      ? liquidationZoneLabel(location)
      : `${getLocationZone(location)} › ${getLocationAisle(location)} › ${location.rack ? `Ô ${location.rack}` : location.locationName || location.locationCode}`;
  const getZoneLocation = (zone) =>
    selectableLocations.find((location) => getLocationZone(location) === zone);
  const selectedFormLocation = catalogs.locations.find(
    (location) => Number(location.locationId) === Number(formData.locationId),
  );
  const openLocationPicker = async (purpose = 'form') => {
    try {
      const locations = await warehouseLocationService.getOptions();
      setCatalogs((current) => ({ ...current, locations }));
    } catch (cause) {
      showToast(apiErrorMessage(cause), true);
      return;
    }
    const selectedId =
      purpose === 'liquidation' ? selectedLiquidationLocationId : formData.locationId;
    const current = catalogs.locations.find(
      (location) => Number(location.locationId) === Number(selectedId),
    );
    setLocationPickerPurpose(purpose);
    const openAtLocation = current && !isLiquidationStorageLocation(current);
    setSelectedLocationZone(openAtLocation ? getLocationZone(current) : '');
    setSelectedLocationAisle(openAtLocation ? getLocationAisle(current) : '');
    setIsLocationPickerOpen(true);
  };
  const chooseLocation = (location) => {
    if (locationPickerPurpose === 'liquidation') {
      setSelectedLiquidationLocationId(String(location.locationId));
    } else {
      setFormData((current) => ({ ...current, locationId: String(location.locationId) }));
    }
    setIsLocationPickerOpen(false);
  };

  const loadData = async (targetPage = page, query = searchRef.current, overrides = {}) => {
    const requestId = ++loadRequestId.current;
    setLoading(true);
    setError('');
    const brandIdVal = overrides.brandId !== undefined ? overrides.brandId : filterBrandId;
    const typeIdVal = overrides.typeId !== undefined ? overrides.typeId : filterTypeId;
    const modelIdVal = overrides.modelId !== undefined ? overrides.modelId : filterModelId;
    const statusVal = overrides.status !== undefined ? overrides.status : filterStatus;
    const conditionVal = overrides.condition !== undefined ? overrides.condition : filterCondition;
    const ageVal = overrides.age !== undefined ? overrides.age : filterAgeRef.current;
    const locationFilter = overrides.location !== undefined ? overrides.location : filterLocation;
    try {
      const [result, nextCatalogs] = await Promise.all([
        instrumentService.getAll({
          page: targetPage,
          pageSize,
          search: query || undefined,
          brandId: brandIdVal || undefined,
          typeId: typeIdVal || undefined,
          modelId: modelIdVal || undefined,
          status: statusVal || undefined,
          condition: conditionVal || undefined,
          age: ageVal.trim() || undefined,
          locationId: locationFilter?.locationId,
          locationZone: locationFilter?.locationZone,
          locationAisle: locationFilter?.locationAisle,
        }),
        loadCatalogs(),
      ]);
      if (requestId !== loadRequestId.current) {
        return;
      }
      setData(result.items.map((item) => toInstrumentView(item, nextCatalogs)));
      setTotal(result.total);
      setPage(result.page);
      hasLoadedDataRef.current = true;
    } catch (cause) {
      if (requestId === loadRequestId.current) {
        setError(apiErrorMessage(cause));
      }
    } finally {
      if (requestId === loadRequestId.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (role && !isOwner) {
      return undefined;
    }
    const timer = setTimeout(
      () => loadData(1, searchRef.current),
      hasLoadedDataRef.current ? 350 : 0,
    );
    return () => clearTimeout(timer);
  }, [role, isOwner, search, filterAge, pageSize]);

  useEffect(() => {
    if (role && !isOwner) {
      return undefined;
    }
    instrumentService
      .getAgeOptions()
      .then(setAgeOptions)
      .catch(() => setAgeOptions([]));
    warehouseTransferService.syncWithBackend().catch(() => {});
    return undefined;
  }, [role, isOwner]);

  const loadConditionTotals = async () => {
    const requestId = ++summaryRequestId.current;
    const params = { typeId: filterTypeId || undefined };
    const summary = await instrumentService.getSummary(params).catch(() => null);
    if (requestId !== summaryRequestId.current) {
      return;
    }
    if (Array.isArray(summary?.statuses)) {
      setFilterStatuses(summary.statuses);
    }

    const totals = await Promise.all(
      CONDITION_TABS.map(async ({ value }) => {
        const key = value.toLowerCase() || 'total';
        const count = summary?.[key];
        if (Number.isInteger(count) && count >= 0) {
          return [key, count];
        }

        // Older APIs omit the condition breakdown from the summary.
        const result = await instrumentService
          .getAll({
            ...params,
            condition: value || undefined,
            page: 1,
            pageSize: 1,
          })
          .catch(() => null);
        return [key, result?.total];
      }),
    );
    if (requestId === summaryRequestId.current) {
      setConditionTotals(Object.fromEntries(totals));
    }
  };

  useEffect(() => {
    if (role && !isOwner) {
      return undefined;
    }
    loadConditionTotals();
    return () => {
      summaryRequestId.current++;
    };
  }, [role, isOwner, filterTypeId]);

  const refreshInventory = () => Promise.all([loadData(page), loadConditionTotals()]);

  const hasActiveFilters = Boolean(
    search.trim() ||
    filterBrandId ||
    filterModelId ||
    filterStatus ||
    filterAge ||
    filterLocation ||
    filterCondition,
  );
  const clearFilters = () => {
    searchRef.current = '';
    filterAgeRef.current = '';
    setSearch('');
    setFilterBrandId('');
    setFilterModelId('');
    setFilterStatus('');
    setFilterAge('');
    setFilterLocation(null);
    setFilterCondition('');
    loadData(1, '', {
      brandId: '',
      modelId: '',
      status: '',
      age: '',
      location: null,
      condition: '',
    });
  };

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData({
      condition: 'Tốt',
      status: 'CÓ SẴN',
      id: '',
      modelId: '',
      serial: '',
      locationId: '',
      purchasePrice: 0,
      currentCostPrice: 0,
    });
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
    setRepairContext({
      loading: false,
      error: '',
      activeOrder: null,
      completedOrder: null,
      cost: null,
    });

    const cond = item.raw?.condition?.toLowerCase();
    const isUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired'].includes(cond);
    if (!isUsed) {
      return;
    }

    setRepairContext({
      loading: true,
      error: '',
      activeOrder: null,
      completedOrder: null,
      cost: null,
    });
    try {
      const orders = await repairService.getOrders({ instrumentId: item.instrumentId });
      const activeOrder = orders.find((order) => ['PENDING', 'IN_PROGRESS'].includes(order.status));
      const completedOrder = orders.find((order) => order.status === 'COMPLETED');
      const selectedOrder = activeOrder || completedOrder;
      let cost = null;
      let costError = '';
      try {
        cost = selectedOrder
          ? await repairService.getCostByOrder(selectedOrder.repairOrderId)
          : await repairService.getCostByInstrument(item.instrumentId);
      } catch (cause) {
        costError = apiErrorMessage(cause, 'Không thể tải chi phí sửa chữa.');
      }
      setRepairContext({
        loading: false,
        error: costError,
        activeOrder: activeOrder || null,
        completedOrder: completedOrder || null,
        cost,
      });
    } catch (cause) {
      setRepairContext({
        loading: false,
        error: apiErrorMessage(cause, 'Không thể tải thông tin sửa chữa.'),
        activeOrder: null,
        completedOrder: null,
        cost: null,
      });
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
      setError('Vui lòng chọn model và nhập số serial.');
      return;
    }
    const serialVal = formData.serial?.trim() || '';
    const locationId = editingItem
      ? (editingItem.raw?.locationId ?? editingItem.locationId ?? null)
      : Number(formData.locationId) || null;
    const payload = {
      instrumentTypeId: model.instrumentTypeId,
      modelId: model.modelId,
      serialNumber: serialVal || null,
      condition: editingItem ? formData.raw?.condition || 'New' : 'New',
      purchasePrice: editingItem
        ? Number(editingItem.raw?.purchasePrice) || 0
        : Number(formData.purchasePrice) || 0,
      currentCostPrice: editingItem
        ? Number(editingItem.raw?.currentCostPrice) || 0
        : Number(formData.currentCostPrice) || 0,
      year: formData.raw?.year || null,
      warehouseId:
        catalogs.locations.find((item) => item.locationId === Number(locationId))?.warehouseId ||
        formData.raw?.warehouseId ||
        null,
      locationId,
      notes: formData.raw?.notes || null,
    };
    try {
      if (editingItem) {
        await instrumentService.update(editingItem.instrumentId, {
          ...payload,
          status: editingItem.raw?.status || 'Available',
          color: formData.raw?.color || null,
          size: formData.raw?.size || null,
        });
      } else {
        await instrumentService.create({
          ...payload,
          inventoryNumber: serialVal || `INST-${Date.now()}`,
        });
      }
      setIsFormModalOpen(false);
      await refreshInventory();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu nhạc cụ.'));
    }
  };

  const handleDelete = async () => {
    if (deletingItem) {
      try {
        await instrumentService.remove(deletingItem.instrumentId);
        setIsDeleteModalOpen(false);
        setDeletingItem(null);
        await refreshInventory();
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể xóa nhạc cụ.'));
      }
    }
  };

  const handleAssignLiquidationTask = async () => {
    const item = inventoryActionModal?.item;
    if (!item) {
      return;
    }

    if (!selectedStaffId) {
      showToast('Vui lòng chọn nhân viên kho nhận nhiệm vụ điều chuyển.', true);
      return;
    }

    if (!selectedLiquidationLocationId) {
      showToast('Vui lòng chọn vị trí lưu kho thanh lý đích mới.', true);
      return;
    }

    const currentItemLocId = item.locationId || item.raw?.locationId;
    if (currentItemLocId && Number(selectedLiquidationLocationId) === Number(currentItemLocId)) {
      showToast('Vị trí lưu kho thanh lý đích mới phải khác vị trí hiện tại của đàn.', true);
      return;
    }

    const assignedStaff = warehouseStaffList.find(
      (u) => String(u.userId || u.id) === String(selectedStaffId),
    );
    if (!assignedStaff) {
      showToast('Không tìm thấy nhân viên được chọn. Vui lòng chọn lại.', true);
      return;
    }

    const targetLoc = catalogs.locations.find(
      (l) => Number(l.locationId) === Number(selectedLiquidationLocationId),
    );
    if (!isLiquidationStorageLocation(targetLoc) || !isEmptyInstrumentLocation(targetLoc)) {
      showToast('Vị trí đích không tồn tại hoặc đã ngừng sử dụng. Vui lòng chọn lại.', true);
      return;
    }

    try {
      const prevStatus = item.raw?.status || item.status || 'Out-for-repair';
      const prevCondition = item.raw?.condition || item.condition || 'Unrepairable';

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
        toLocationLabel: targetLoc
          ? formatItemLocationLabel({ locationObj: targetLoc, locationId: targetLoc.locationId })
          : 'Khu vực Thanh Lý',
        toLocationCode: targetLoc?.locationCode || 'TL-3',
        assignedStaffId: assignedStaff.userId || assignedStaff.id,
        assignedStaffName: assignedStaff.fullName || assignedStaff.username || 'Nhân viên kho',
        assignedStaffUsername: assignedStaff.username || '',
        assignedBy: isOwner ? 'Owner' : user?.username || 'Owner',
        notes: liquidationNotes || 'Điều chuyển đàn sang khu vực thanh lý',
        previousStatus: prevStatus,
        previousCondition: prevCondition,
      });

      setInventoryActionModal(null);
      showToast('Đã giao nhiệm vụ điều chuyển thanh lý thành công!');
      await refreshInventory();
    } catch (err) {
      console.error('Lỗi khi giao nhiệm vụ điều chuyển:', err);
      showToast('Không thể giao nhiệm vụ: ' + apiErrorMessage(err, 'Lỗi hệ thống'), true);
    }
  };

  const handleCancelTransfer = (item) => {
    if (!item) {
      return;
    }
    setInventoryActionModal({ type: 'cancel_transfer', item });
  };

  const handleConfirmCancelTransfer = async (item) => {
    if (!item) {
      return;
    }

    try {
      await warehouseTransferService.cancelTaskForInstrument(item.instrumentId);

      setInventoryActionModal(null);
      showToast('Đã hủy nhiệm vụ điều chuyển và khôi phục trạng thái đàn.');
      await refreshInventory();
    } catch (err) {
      console.error('Lỗi khi hủy điều chuyển:', err);
      showToast('Không thể hủy điều chuyển: ' + (err.message || 'Lỗi hệ thống'), true);
    }
  };

  const handleMoveToLiquidation = async () => {
    const item = inventoryActionModal?.item;
    if (!item) {
      return;
    }
    try {
      await instrumentService.updateStatus(item.instrumentId, 'PendingDisposal');
      await refreshInventory();
      setInventoryActionModal(null);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể chuyển đàn sang thanh lý.'));
    }
  };

  function renderCondition(condition) {
    if (condition === 'Tốt') {
      return (
        <span className="im-badge im-badge-success">
          <span className="im-badge-dot im-bg-success"></span>Tốt
        </span>
      );
    } else if (condition === 'Trung bình') {
      return (
        <span className="im-badge im-badge-warning">
          <span className="im-badge-dot im-bg-warning"></span>Trung bình
        </span>
      );
    }
    return (
      <span className="im-badge im-badge-danger">
        <span className="im-badge-dot im-bg-danger"></span>
        {condition || '—'}
      </span>
    );
  }

  function renderStatus(status) {
    if (
      status === 'CHỜ ĐIỀU CHUYỂN THANH LÝ' ||
      status === 'PendingDisposalTransfer' ||
      status === 'Chờ điều chuyển thanh lý'
    ) {
      return (
        <span
          className="im-status"
          style={{
            background: '#fef3c7',
            color: '#b45309',
            border: '1px solid #fde68a',
            fontWeight: 600,
          }}
        >
          CHỜ ĐIỀU CHUYỂN THANH LÝ
        </span>
      );
    }
    if (status === 'CÓ SẴN') {
      return <span className="im-status im-status-ready">CÓ SẴN</span>;
    } else if (status === 'ĐÃ SỬA CHỮA') {
      return <span className="im-status im-status-repaired">ĐÃ SỬA CHỮA</span>;
    } else if (status === 'ĐANG SỬA CHỮA') {
      return <span className="im-status im-status-in-repair">ĐANG SỬA CHỮA</span>;
    } else if (status === 'CHỜ SỬA CHỮA' || status === 'CHƯA SỬA CHỮA') {
      return <span className="im-status im-status-repair">CHỜ SỬA CHỮA</span>;
    } else if (status === 'CHỜ XUẤT') {
      return <span className="im-status im-status-pending-outbound">CHỜ XUẤT</span>;
    } else if (status === 'ĐANG XUẤT') {
      return <span className="im-status im-status-dispatching">ĐANG XUẤT</span>;
    } else if (status === 'Sold' || status === 'ĐÃ BÁN' || status === 'ĐÃ XUẤT') {
      return <span className="im-status im-status-storage">ĐÃ XUẤT</span>;
    } else if (
      status === 'CHỜ THANH LÝ' ||
      status === 'PendingDisposal' ||
      status === 'Chờ thanh lý'
    ) {
      return <span className="im-status im-status-disposal">CHỜ THANH LÝ</span>;
    } else if (
      status === 'KHÔNG TÌM THẤY' ||
      status === 'Không tìm thấy' ||
      status === 'BỊ MẤT' ||
      status === 'Lost' ||
      status === 'Bị mất'
    ) {
      return <span className="im-status im-status-lost">KHÔNG TÌM THẤY</span>;
    }
    return <span className="im-status im-status-storage">{status}</span>;
  }

  const isReservedForOutbound = (item) => {
    const status = String(item?.raw?.status || item?.status || '')
      .trim()
      .toLowerCase();
    return status === 'reserved' || status === 'chờ xuất';
  };

  const canMoveToShowroom = (item) => {
    const condition = normalizeLocationText(item?.raw?.condition || item?.condition);
    const status = normalizeLocationText(item?.raw?.status || item?.status);
    return (
      condition === 'new' ||
      condition.includes('dan moi') ||
      condition === 'repaired' ||
      condition.includes('da sua chua') ||
      status === 'repaired' ||
      status.includes('da sua chua')
    );
  };

  const isItemInShowroom = (item) => {
    const locationId = item?.locationId || item?.raw?.locationId;
    const location =
      item?.locationObj ||
      item?.raw?.location ||
      catalogs.locations.find((candidate) => Number(candidate.locationId) === Number(locationId));
    return Boolean(location && isShowroomLocation(location));
  };

  const openShowroomModal = async (item) => {
    setInventoryActionModal({ type: 'showroom', item });
  };

  const handleMoveToShowroom = async () => {
    const item = inventoryActionModal?.item;
    if (!item) {
      return;
    }
    setIsMovingToShowroom(true);
    try {
      await inventoryService.transferInstrument({
        instrumentId: item.instrumentId,
        toLocationId: 0,
        notes: 'Chuyển đàn qua trưng bày Showroom',
      });
      setInventoryActionModal(null);
      showToast('Đã chuyển đàn qua trưng bày Showroom thành công.');
      await loadData(page);
    } catch (cause) {
      showToast(apiErrorMessage(cause, 'Không thể chuyển đàn qua Showroom.'), true);
    } finally {
      setIsMovingToShowroom(false);
    }
  };

  const groupedInstruments = useMemo(() => {
    const conditionOrder = ['NEW', 'USED', 'REPAIRED', 'UNREPAIRABLE', 'OTHER'];
    const groups = {};

    data.forEach((item) => {
      const condInfo = getConditionGroup(item);
      if (!groups[condInfo.key]) {
        groups[condInfo.key] = {
          ...condInfo,
          models: {},
        };
      }
      const brandName = item.brand || 'Chưa rõ thương hiệu';
      const modelName = item.model || 'Chưa rõ model';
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
          0,
        ),
        modelList: Object.values(condGroup.models).sort(
          (a, b) =>
            a.modelName.localeCompare(b.modelName, 'vi') ||
            a.brandName.localeCompare(b.brandName, 'vi'),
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

  const formatCurrency = (value) =>
    `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;
  const getRepairCostForPriceColumn = (item) => {
    const purchasePrice = Number(item?.raw?.purchasePrice) || 0;
    const currentCostPrice = Number(item?.raw?.currentCostPrice) || 0;
    const condition = normalizeLocationText(item?.raw?.condition || item?.condition);
    const status = normalizeLocationText(item?.raw?.status || item?.status);
    const wasRepaired =
      condition.includes('repaired') ||
      condition.includes('da sua chua') ||
      status.includes('repaired') ||
      status.includes('da sua chua');
    if (!wasRepaired || currentCostPrice <= purchasePrice) {
      return 0;
    }
    return currentCostPrice - purchasePrice;
  };
  const viewingIsUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired'].includes(
    viewingItem?.raw?.condition?.toLowerCase(),
  );
  const viewingPurchasePrice = Number(viewingItem?.raw?.purchasePrice) || 0;
  const activeRepairPartsCost = Number(repairContext.cost?.repairOrderPartsCost) || 0;
  const completedRepairPartsCost =
    Number(repairContext.cost?.repairOrderPartsCost) ||
    Number(repairContext.cost?.totalRepairPartsCost) ||
    Math.max(0, (Number(viewingItem?.raw?.currentCostPrice) || 0) - viewingPurchasePrice);
  const priceAfterRepair = repairContext.activeOrder
    ? (Number(repairContext.cost?.currentCostPrice) || viewingPurchasePrice) + activeRepairPartsCost
    : Number(repairContext.cost?.currentCostPrice) ||
      Number(viewingItem?.raw?.currentCostPrice) ||
      viewingPurchasePrice;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstVisiblePage = Math.max(1, Math.min(page - 2, totalPages - 4));
  const visiblePages = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => firstVisiblePage + index,
  );

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout im-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="im-main-content">
          {toastMessage && (
            <div
              style={{
                position: 'fixed',
                top: '80px',
                right: '30px',
                zIndex: 9999,
                background: toastMessage.isError ? '#dc2626' : '#059669',
                color: '#ffffff',
                padding: '12px 20px',
                borderRadius: '8px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 600,
                fontSize: '14px',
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

            <div
              className="im-filter-section"
              role="search"
              aria-label="Lọc danh sách đàn"
            >
              <div className="im-search-row">
                <div className="im-search-box">
                  <Search
                    className="im-search-icon"
                    size={16}
                  />
                  <input
                    type="search"
                    className="im-search-input"
                    aria-label="Tìm theo thương hiệu, model hoặc số serial"
                    placeholder="Tìm theo thương hiệu, model, số serial..."
                    value={search}
                    onChange={(event) => {
                      searchRef.current = event.target.value;
                      setSearch(event.target.value);
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="im-clear-filters"
                  onClick={clearFilters}
                  disabled={!hasActiveFilters}
                >
                  <X size={15} /> Xóa bộ lọc
                </button>
              </div>

              <div className="im-filter-grid">
                <div className="im-filter-item">
                  <label htmlFor="im-filter-model">MODEL</label>
                  <CatalogFilterInput
                    id="im-filter-model"
                    label="Model"
                    placeholder="Nhập model hoặc thương hiệu"
                    value={filterModelId}
                    options={modelFilterOptions}
                    onChange={(modelId) => {
                      setFilterModelId(modelId);
                      loadData(1, searchRef.current, { modelId });
                    }}
                  />
                </div>
                <div className="im-filter-item">
                  <label htmlFor="im-filter-status">TRẠNG THÁI</label>
                  <CatalogFilterInput
                    id="im-filter-status"
                    label="Trạng thái"
                    placeholder="Nhập trạng thái"
                    value={filterStatus}
                    options={statusFilterOptions}
                    onChange={(status) => {
                      setFilterStatus(status);
                      loadData(1, searchRef.current, { status });
                    }}
                  />
                </div>
                <div className="im-filter-item">
                  <label htmlFor="im-filter-age">TUỔI ĐÀN</label>
                  <CatalogFilterInput
                    id="im-filter-age"
                    label="Tuổi đàn"
                    placeholder="Tất cả tuổi đàn"
                    value={filterAge}
                    options={ageOptions}
                    onChange={(age) => {
                      filterAgeRef.current = age;
                      setFilterAge(age);
                    }}
                  />
                </div>
                <InstrumentLocationFilter
                  locations={catalogs.locations}
                  value={filterLocation}
                  onChange={(nextLocation) => {
                    setFilterLocation(nextLocation);
                    loadData(1, searchRef.current, { location: nextLocation });
                  }}
                />
              </div>
            </div>

            <div className="im-catalog-tabs">
              <div
                className="im-condition-tabs"
                role="tablist"
                aria-label="Lọc đàn theo tình trạng"
              >
                {CONDITION_TABS.map((tab) => {
                  const TabIcon = tab.icon;
                  const isActive = filterCondition === tab.value;
                  const count = conditionTotals?.[tab.value.toLowerCase() || 'total'];
                  return (
                    <button
                      key={tab.value || 'all'}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`im-condition-tab im-condition-tab-${tab.tone} ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setFilterCondition(tab.value);
                        setFilterModelId('');
                        loadData(1, searchRef.current, { condition: tab.value, modelId: '' });
                      }}
                    >
                      <span className="im-condition-tab-icon">
                        <TabIcon size={18} />
                      </span>
                      <span className="im-condition-tab-copy">
                        <strong>{tab.label}</strong>
                        <small>{tab.description}</small>
                        <span className="im-condition-tab-count">
                          {count == null ? '—' : `${count.toLocaleString('vi-VN')} Đàn`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="im-groups-container">
              {error && (
                <p
                  className="login-error"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {loading && <UnifiedLoading message="Đang tải danh mục nhạc cụ..." />}

              {!loading && groupedInstruments.length === 0 && (
                <div className="im-empty-state">
                  <Music
                    size={40}
                    className="im-empty-icon"
                  />
                  <p className="im-empty-text">Không tìm thấy nhạc cụ nào phù hợp với bộ lọc hiện tại.</p>
                </div>
              )}

              {groupedInstruments.map((condGroup) => {
                const IconComponent = condGroup.icon || Music;
                const isCollapsed = Boolean(collapsedConditions[condGroup.key]);
                const conditionTotal = conditionTotals?.[condGroup.key.toLowerCase()];
                const visibleCount = condGroup.totalCount.toLocaleString('vi-VN');
                const totalCount = conditionTotal?.toLocaleString('vi-VN');

                return (
                  <div
                    key={condGroup.key}
                    className="im-condition-card"
                  >
                    <button
                      type="button"
                      className="im-condition-header"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleCondition(condGroup.key)}
                    >
                      <span className="im-condition-header-left">
                        <IconComponent
                          size={20}
                          style={{ color: condGroup.color }}
                        />
                        <span className="im-condition-title">{condGroup.label.toUpperCase()}</span>
                        <span className={`im-condition-badge ${condGroup.badgeClass}`}>
                          {totalCount == null
                            ? `${visibleCount} đàn`
                            : `${visibleCount} / ${totalCount} đàn`}
                        </span>
                      </span>
                      <span
                        className="im-collapse-btn"
                        aria-hidden="true"
                      >
                        {isCollapsed ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
                      </span>
                    </button>

                    {!isCollapsed && (
                      <div className="im-condition-body">
                        <div className="im-brand-models">
                          {condGroup.modelList.map((model) => (
                            <div
                              key={model.modelKey}
                              className="im-model-section"
                            >
                              <div className="im-model-header">
                                <span className="im-model-title">
                                  <Layers
                                    size={16}
                                    className="im-text-primary"
                                  />
                                      Model: <strong>{model.modelName}</strong>
                                  <span className="im-model-brand">{model.brandName}</span>
                                </span>
                                <span className="im-model-badge">{model.items.length} cây
                                    </span>
                              </div>

                              <div className="im-model-selling-price">
                                <SellingPriceEditor
                                  group={{
                                    modelId: model.modelId,
                                    brandId: model.items[0]?.brandId,
                                    brandName: model.brandName,
                                    modelName: model.modelName,
                                    condition:
                                      model.items[0]?.raw?.priceGroupCondition ||
                                      model.items[0]?.raw?.condition,
                                    price: model.items[0]?.raw?.groupSellingPrice ?? null,
                                  }}
                                  onSaved={() => loadData(page)}
                                />
                              </div>
                              <div className="im-table-responsive">
                                <table
                                  className="im-table"
                                  role="table"
                                  aria-label={`Danh sách đàn ${model.brandName} ${model.modelName}`}
                                >
                                  <thead role="rowgroup">
                                    <tr role="row">
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="im-row-number text-center"
                                        style={{ width: '40px' }}
                                      >#</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >SỐ SERIAL</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                      >THƯƠNG HIỆU</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                      >MODEL</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >TUỔI ĐÀN</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >VỊ TRÍ</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >GIÁ NHẬP</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >GIÁ BÁN</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                      >TRẠNG THÁI</th>
                                      <th
                                        role="columnheader"
                                        scope="col"
                                        className="text-center"
                                        style={{ width: '190px' }}
                                      >THAO TÁC</th>
                                    </tr>
                                  </thead>
                                  <tbody role="rowgroup">
                                    {model.items.map((item, idx) => (
                                      <tr
                                        role="row"
                                        key={item.id}
                                      >
                                        <td
                                          role="cell"
                                          className="im-row-number text-center text-muted"
                                          style={{ fontSize: '11px' }}
                                        >
                                          {idx + 1}
                                        </td>
                                        <td
                                          role="cell"
                                          className="im-row-serial text-center"
                                          data-label="Số serial"
                                        >
                                          <span className="im-id-badge">{item.serial || '—'}</span>
                                        </td>
                                        <td
                                          role="cell"
                                          data-label="Thương hiệu"
                                        >
                                          <span className="im-brand-text">{item.brand}</span>
                                        </td>
                                        <td
                                          role="cell"
                                          className="im-font-mono"
                                          data-label="Model"
                                        >
                                          {item.model}
                                        </td>
                                        <td
                                          role="cell"
                                          className="text-center"
                                          data-label="Tuổi đàn"
                                        >
                                          {getInstrumentAge(item) === null ? (
                                            <span className="text-muted">—</span>
                                          ) : (
                                            <span
                                              className="im-age-badge"
                                              title={`Nhập kho: ${getInstrumentAge(item).receivedDate.toLocaleDateString('vi-VN')}`}
                                            >
                                              {getInstrumentAge(item).label}
                                            </span>
                                          )}
                                        </td>
                                        <td
                                          role="cell"
                                          className="text-center"
                                          data-label="Vị trí"
                                        >
                                          <button
                                            type="button"
                                            className="im-location-badge im-location-btn"
                                            onClick={() => {
                                              setLocationModalItem(item);
                                              if (isSoldInstrument(item)) {
                                                void handleOpenLocationHistory(item);
                                                setLocationHistoryModalItem(null);
                                              }
                                            }}
                                            title="Nhấn để xem chi tiết vị trí lưu kho"
                                          >
                                            <MapPin size={12} />
                                            <span>{formatItemLocationLabel(item)}</span>
                                          </button>
                                        </td>
                                        <td
                                          role="cell"
                                          className="text-center im-price-text"
                                          data-label="Giá nhập"
                                        >
                                          <span className="im-purchase-price-base">
                                            {formatCurrency(item.raw?.purchasePrice)}
                                          </span>
                                          {getRepairCostForPriceColumn(item) > 0 && (
                                            <span className="im-purchase-price-repair">
                                                  + {formatCurrency(getRepairCostForPriceColumn(item))} sửa chữa
                                                </span>
                                          )}
                                        </td>
                                        <td
                                          role="cell"
                                          className="im-row-selling-price text-center"
                                          data-label="Giá bán"
                                        >
                                          <strong className="im-selling-price-value">
                                            {item.sellingPrice == null
                                              ? 'Chưa cấu hình'
                                              : formatCurrency(item.sellingPrice)}
                                          </strong>
                                          <small className="im-selling-price-source">
                                            {item.raw?.sellingPriceOverride != null
                                              ? 'Giá riêng'
                                              : item.sellingPrice != null
                                                ? 'Theo giá nhóm'
                                                : 'Chưa có giá nhóm'}
                                          </small>
                                          <button
                                            type="button"
                                            className="im-price-edit-button"
                                            onClick={() => setSellingPriceItem(item)}
                                            aria-label={`Chỉnh giá bán riêng cho đàn ${item.serial || item.id}`}
                                          >
                                            {item.raw?.sellingPriceOverride != null
                                              ? 'Sửa giá riêng'
                                              : 'Đặt giá riêng'}
                                          </button>
                                        </td>
                                        <td
                                          role="cell"
                                          className="text-center"
                                          data-label="Trạng thái"
                                        >
                                          {renderStatus(item.status)}
                                        </td>
                                        <td
                                          role="cell"
                                          className="im-row-actions text-center im-dropdown-container"
                                        >
                                          <div className="im-actions">
                                            <button
                                              onClick={() => handleViewDetails(item)}
                                              className="im-icon-btn im-view-btn"
                                              aria-label="Xem chi tiết"
                                              title="Xem chi tiết"
                                            >
                                              <Eye size={16} />
                                              {!isSoldInstrument(item) &&
                                                !isMissingInstrument(item) && (
                                                  <span
                                                    className="im-action-label"
                                                    aria-hidden="true"
                                                  >Chi tiết</span>
                                                )}
                                            </button>
                                            {!isSoldInstrument(item) &&
                                              !isMissingInstrument(item) && (
                                                <>
                                                  <button
                                                    onClick={() => handleEditClick(item)}
                                                    className="im-icon-btn im-edit-btn"
                                                    disabled={isReservedForOutbound(item)}
                                                    aria-label="Chỉnh sửa"
                                                    title={
                                                      isReservedForOutbound(item)
                                                        ? 'Không thể chỉnh sửa đàn đang chờ xuất'
                                                        : 'Chỉnh sửa'
                                                    }
                                                  >
                                                    <Pencil size={16} />
                                                    <span
                                                      className="im-action-label"
                                                      aria-hidden="true"
                                                    >Chỉnh sửa</span>
                                                  </button>
                                                  {canMoveToShowroom(item) &&
                                                    !isItemInShowroom(item) && (
                                                      <button
                                                        type="button"
                                                        onClick={() => openShowroomModal(item)}
                                                        className="im-icon-btn im-showroom-btn"
                                                        disabled={isReservedForOutbound(item)}
                                                        title={
                                                          isReservedForOutbound(item)
                                                            ? 'Không thể chuyển đàn đang chờ xuất'
                                                            : 'Chuyển qua trưng bày Showroom'
                                                        }
                                                      >
                                                        <Store size={16} />
                                                      </button>
                                                    )}
                                                  {item.status === 'CHỜ ĐIỀU CHUYỂN THANH LÝ' ||
                                                  item.raw?.status === 'PendingDisposalTransfer' ||
                                                  Boolean(
                                                    warehouseTransferService.getPendingTaskForInstrument?.(
                                                      item.instrumentId,
                                                    ),
                                                  ) ? (
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        setInventoryActionModal({
                                                          type: 'cancel_transfer',
                                                          item,
                                                        })
                                                      }
                                                      className="im-icon-btn im-cancel-transfer-btn"
                                                      aria-label="Hủy điều chuyển thanh lý"
                                                      title="Hủy điều chuyển thanh lý (trở lại như cũ)"
                                                    >
                                                      <Undo2 size={16} />
                                                      <span
                                                        className="im-action-label"
                                                        aria-hidden="true"
                                                      >Hủy điều chuyển</span>
                                                    </button>
                                                  ) : (
                                                    <button
                                                      onClick={() => {
                                                        const staff = warehouseStaffList[0];
                                                        setSelectedStaffId(
                                                          String(staff?.userId || staff?.id || '2'),
                                                        );
                                                        setSelectedLiquidationLocationId('');
                                                        setLiquidationNotes(
                                                          'Điều chuyển đàn sang khu vực thanh lý, sắp xếp vào vị trí quy định.',
                                                        );
                                                        setInventoryActionModal({
                                                          type: 'liquidation',
                                                          item,
                                                        });
                                                      }}
                                                      className="im-icon-btn im-liquidation-btn"
                                                      disabled={isReservedForOutbound(item)}
                                                      aria-label="Chuyển sang thanh lý"
                                                      title={
                                                        isReservedForOutbound(item)
                                                          ? 'Không thể chuyển thanh lý đàn đang chờ xuất'
                                                          : 'Chuyển sang thanh lý'
                                                      }
                                                    >
                                                      <ArchiveX size={16} />
                                                      <span
                                                        className="im-action-label"
                                                        aria-hidden="true"
                                                      >Chuyển thanh lý</span>
                                                    </button>
                                                  )}
                                                </>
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
                <PaginationSummary
                  count={data.length}
                  total={total}
                  label="nhạc cụ"
                />
                <Pagination
                  page={page}
                  totalPages={totalPages}
                  onChange={(value) => loadData(value, searchRef.current)}
                  disabled={loading}
                />
              </div>
            </div>
          </div>
        </div>
      </main>

      {sellingPriceItem && (
        <InstrumentSellingPriceDialog
          instrument={sellingPriceItem}
          onClose={() => setSellingPriceItem(null)}
          onSaved={async () => {
            await loadData(page);
            showToast('Đã cập nhật giá bán.');
          }}
        />
      )}

      {inventoryActionModal?.type === 'showroom' && (
        <div
          className="im-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isMovingToShowroom) {
              setInventoryActionModal(null);
            }
          }}
        >
          <div
            className="im-modal im-action-modal"
            style={{ maxWidth: '520px' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="showroom-modal-title"
          >
            <div className="im-modal-header">
              <h3
                id="showroom-modal-title"
                className="im-modal-title im-showroom-title"
              >
                <Store size={20} /> Chuyển qua trưng bày Showroom
              </h3>
              <button
                type="button"
                className="im-close-btn"
                disabled={isMovingToShowroom}
                onClick={() => setInventoryActionModal(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div className="im-action-modal-body">
              <div className="im-showroom-instrument">
                <strong>
                  {inventoryActionModal.item.brand} {inventoryActionModal.item.model}
                </strong>
                <span>Serial: {inventoryActionModal.item.serial || '—'}</span>
                <span>Vị trí hiện tại: {formatItemLocationLabel(inventoryActionModal.item)}</span>
              </div>
              <p className="im-showroom-confirm-text">
                Xác nhận chuyển cây đàn này sang khu trưng bày Showroom?
              </p>
            </div>
            <div className="im-modal-footer">
              <button
                type="button"
                className="im-btn im-btn-secondary"
                disabled={isMovingToShowroom}
                onClick={() => setInventoryActionModal(null)}
              >Hủy</button>
              <button
                type="button"
                className="im-btn im-btn-primary"
                disabled={isMovingToShowroom}
                onClick={handleMoveToShowroom}
              >
                {isMovingToShowroom ? 'Đang chuyển...' : 'Xác nhận chuyển'}
              </button>
            </div>
          </div>
        </div>
      )}

      {inventoryActionModal?.type === 'liquidation' && (
        <div
          className="im-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setInventoryActionModal(null);
            }
          }}
        >
          <div
            className="im-modal im-action-modal"
            style={{ maxWidth: '560px' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="liquidation-modal-title"
          >
            <div className="im-modal-header">
              <h3
                id="liquidation-modal-title"
                className="im-modal-title im-liquidation-title"
              >
                <ArchiveX size={20} /> Giao Nhiệm Vụ Điều Chuyển Sang Thanh Lý
              </h3>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setInventoryActionModal(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div
              className="im-action-modal-body"
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div
                style={{
                  background: '#f8fafc',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                }}
              >
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#1e293b',
                    marginBottom: '4px',
                  }}
                >
                  {inventoryActionModal.item.brand} {inventoryActionModal.item.model}
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', display: 'flex', gap: '12px' }}>
                  <span>Serial: <strong style={{ color: '#0f172a', fontFamily: 'monospace' }}>
                      {inventoryActionModal.item.serial || '—'}
                    </strong>
                  </span>
                  <span>Vị trí hiện tại: <strong style={{ color: '#7c3aed' }}>
                      {formatItemLocationLabel(inventoryActionModal.item)}
                    </strong>
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                  Nhân viên kho nhận nhiệm vụ <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <select
                  className="im-select"
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                >
                  {warehouseStaffList.length === 0 ? (
                    <option
                      value=""
                      disabled
                    >-- Không có nhân viên kho (Warehouse Staff) khả dụng --</option>
                  ) : (
                    warehouseStaffList.map((st) => (
                      <option
                        key={st.userId || st.id}
                        value={st.userId || st.id}
                      >
                        {st.fullName || st.username} ({st.username}) - {st.roleName || 'Warehouse Staff'}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                  Vị trí lưu kho thanh lý đích mới <span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div
                  className="im-filter-location-wrap im-liquidation-location-wrap"
                  ref={liquidationLocationPickerRef}
                >
                  <button
                    type="button"
                    className="im-location-picker-trigger"
                    onClick={() => {
                      if (isLocationPickerOpen && locationPickerPurpose === 'liquidation') {
                        setIsLocationPickerOpen(false);
                      } else {
                        openLocationPicker('liquidation');
                      }
                    }}
                  >
                    <MapPin size={17} />
                    <span>
                      {(() => {
                        const location = catalogs.locations.find(
                          (item) =>
                            Number(item.locationId) === Number(selectedLiquidationLocationId),
                        );
                        if (!location) {
                          return 'Chọn vị trí lưu kho thanh lý đích mới';
                        }
                        return liquidationZoneLabel(location);
                      })()}
                    </span>
                    <ChevronDown
                      size={15}
                      className={
                        isLocationPickerOpen && locationPickerPurpose === 'liquidation'
                          ? 'is-open'
                          : ''
                      }
                    />
                  </button>

                  {isLocationPickerOpen && locationPickerPurpose === 'liquidation' && (
                    <div className="im-filter-location-popover im-liquidation-location-popover">
                      <div className="im-filter-location-popover-header">
                        <div>
                          <strong>Chọn vị trí thanh lý</strong>
                          <small>Chọn khu vực đích</small>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsLocationPickerOpen(false)}
                          aria-label="Đóng"
                        >
                          <X size={16} />
                        </button>
                      </div>
                      <div className="im-location-picker-options im-filter-location-options">
                        {liquidationLocationsByZone.size === 0 && (
                          <p role="status">Hiện không có khu thanh lý khả dụng.</p>
                        )}
                        {[...liquidationLocationsByZone].map(([zone, location]) => (
                          <button
                            key={zone}
                            type="button"
                            onClick={() => chooseLocation(location)}
                          >
                            <Layers size={18} />
                            <span>{zone}</span>
                            <ArrowRight size={16} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                {inventoryActionModal?.item &&
                  selectedLiquidationLocationId &&
                  Number(selectedLiquidationLocationId) ===
                    Number(
                      inventoryActionModal.item.locationId ||
                        inventoryActionModal.item.raw?.locationId,
                    ) && (
                    <span style={{ fontSize: '12px', color: '#dc2626', marginTop: '2px' }}>
                      * Vị trí lưu kho thanh lý đích mới phải khác vị trí lưu kho hiện tại ({formatItemLocationLabel(inventoryActionModal.item)}).
                    </span>
                  )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                  Ghi chú yêu cầu điều chuyển
                </label>
                <textarea
                  className="im-input"
                  style={{ height: '65px', resize: 'vertical', fontSize: '13px' }}
                  value={liquidationNotes}
                  onChange={(e) => setLiquidationNotes(e.target.value)}
                  placeholder="Nhập ghi chú yêu cầu cho nhân viên kho..."
                />
              </div>
            </div>
            <div className="im-modal-footer">
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={() => setInventoryActionModal(null)}
              >Hủy</button>
              {(() => {
                const currentItemLocId =
                  inventoryActionModal?.item?.locationId ||
                  inventoryActionModal?.item?.raw?.locationId;
                const isCurrentLoc = Boolean(
                  currentItemLocId &&
                  selectedLiquidationLocationId &&
                  Number(selectedLiquidationLocationId) === Number(currentItemLocId),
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
                        ? 'Vui lòng chọn vị trí lưu kho thanh lý đích mới'
                        : isCurrentLoc
                          ? 'Vị trí lưu kho thanh lý đích mới phải khác vị trí hiện tại của đàn'
                          : 'Giao nhiệm vụ điều chuyển'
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

      {inventoryActionModal?.type === 'cancel_transfer' && (
        <div
          className="im-modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setInventoryActionModal(null);
            }
          }}
        >
          <div
            className="im-modal im-action-modal"
            style={{ maxWidth: '520px' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-transfer-modal-title"
          >
            <div className="im-modal-header">
              <h3
                id="cancel-transfer-modal-title"
                className="im-modal-title"
                style={{ color: '#d97706', display: 'flex', alignItems: 'center', gap: '8px' }}
              >
                <Undo2 size={20} /> Xác Nhận Hủy Nhiệm Vụ Điều Chuyển
              </h3>
              <button
                type="button"
                className="im-close-btn"
                onClick={() => setInventoryActionModal(null)}
              >
                <X size={20} />
              </button>
            </div>
            <div
              className="im-action-modal-body"
              style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
            >
              <div
                style={{
                  background: '#fffbeb',
                  padding: '14px 16px',
                  borderRadius: '8px',
                  border: '1px solid #fde68a',
                }}
              >
                <div
                  style={{
                    fontSize: '14px',
                    fontWeight: 700,
                    color: '#92400e',
                    marginBottom: '6px',
                  }}
                >
                  {inventoryActionModal.item.brand} {inventoryActionModal.item.model}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: '#78350f',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div>Số Serial: <strong style={{ fontFamily: 'monospace', color: '#0f172a' }}>
                      {inventoryActionModal.item.serial || '—'}
                    </strong>
                  </div>
                  <div>Vị trí kho hiện tại: <strong>{formatItemLocationLabel(inventoryActionModal.item)}</strong>
                  </div>
                  <div>Trạng thái hiện tại: <span
                      className="im-status-badge pending"
                      style={{
                        background: '#fed7aa',
                        color: '#c2410c',
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontWeight: 600,
                      }}
                    >CHỜ ĐIỀU CHUYỂN THANH LÝ</span>
                  </div>
                </div>
              </div>

              <p style={{ margin: 0, fontSize: '13px', color: '#334155', lineHeight: '1.6' }}>
                Bạn có chắc chắn muốn <strong>hủy nhiệm vụ điều chuyển thanh lý</strong> cho cây đàn này?
              </p>
              <div
                style={{
                  fontSize: '12px',
                  color: '#64748b',
                  background: '#f8fafc',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #e2e8f0',
                  lineHeight: '1.5',
                }}
              >
                • Trạng thái của đàn sẽ được hoàn tác về như cũ (cho phép quản lý hoặc sửa chữa tiếp).<br />
                • Nhiệm vụ của nhân viên kho sẽ được chuyển thành <strong>Đã hủy</strong>.<br />
                • Hệ thống sẽ gửi thông báo hủy nhiệm vụ đến nhân viên kho phụ trách.
              </div>
            </div>
            <div className="im-modal-footer">
              <button
                type="button"
                className="im-btn im-btn-outline"
                onClick={() => setInventoryActionModal(null)}
              >
                Không hủy
              </button>
              <button
                type="button"
                className="im-btn"
                style={{
                  background: '#d97706',
                  borderColor: '#d97706',
                  color: '#ffffff',
                  fontWeight: 600,
                }}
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
          <div
            className="im-modal im-instrument-form-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="im-instrument-form-title"
          >
            <div className="im-modal-header">
              <h3
                id="im-instrument-form-title"
                className="im-modal-title"
              >
                <Music
                  size={20}
                  className="im-text-primary"
                />
                {editingItem ? 'Sửa Thông Tin Đàn' : 'Thêm Đàn Mới'}
              </h3>
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="im-close-btn"
              >
                <X size={20} />
              </button>
            </div>
            <div className="im-modal-body">
              <div className="im-form-grid">
                <div className="im-form-group">
                  <label>Serial</label>
                  <input
                    className="im-input"
                    value={formData.serial || ''}
                    disabled={Boolean(editingItem)}
                    onChange={(event) => setFormData({ ...formData, serial: event.target.value })}
                    placeholder="VD: YU123456"
                  />
                </div>
                <div className="im-form-group">
                  <label>Thương hiệu</label>
                  <select
                    className="im-select im-instrument-native-select"
                    aria-label="Thương hiệu"
                    value={formData.brand || ''}
                    onChange={(event) =>
                      setFormData({ ...formData, brand: event.target.value, modelId: '' })
                    }
                  >
                    <option value="">Chọn thương hiệu</option>
                    {catalogs.brands.map((brand) => (
                      <option
                        key={brand.brandId}
                        value={brand.brandName}
                      >
                        {brand.brandName}
                      </option>
                    ))}
                  </select>
                  <div className="im-instrument-mobile-select">
                    <MobileSelect
                      label="Thương hiệu"
                      value={formData.brand || ''}
                      placeholder="Chọn thương hiệu"
                      onChange={(value) => setFormData({ ...formData, brand: value, modelId: '' })}
                      options={[
                        { value: '', label: 'Chọn thương hiệu' },
                        ...catalogs.brands.map((brand) => ({
                          value: brand.brandName,
                          label: brand.brandName,
                        })),
                      ]}
                    />
                  </div>
                </div>
                <div className="im-form-group">
                  <label>Model</label>
                  <select
                    className="im-select im-instrument-native-select"
                    aria-label="Model"
                    value={formData.modelId || ''}
                    onChange={(event) => {
                      const model = catalogs.models.find(
                        (item) => item.modelId === Number(event.target.value),
                      );
                      setFormData({
                        ...formData,
                        modelId: event.target.value,
                        model: model?.modelName || '',
                      });
                    }}
                  >
                    <option value="">Chọn model</option>
                    {catalogs.models
                      .filter(
                        (model) =>
                          !formData.brand ||
                          catalogs.brands.find((brand) => brand.brandId === model.brandId)
                            ?.brandName === formData.brand,
                      )
                      .map((model) => (
                        <option
                          key={model.modelId}
                          value={model.modelId}
                        >
                          {model.modelName}
                        </option>
                      ))}
                  </select>
                  <div className="im-instrument-mobile-select">
                    <MobileSelect
                      label="Model"
                      value={String(formData.modelId || '')}
                      placeholder="Chọn model"
                      onChange={(value) => {
                        const model = catalogs.models.find(
                          (item) => item.modelId === Number(value),
                        );
                        setFormData({ ...formData, modelId: value, model: model?.modelName || '' });
                      }}
                      options={[
                        { value: '', label: 'Chọn model' },
                        ...catalogs.models
                          .filter(
                            (model) =>
                              !formData.brand ||
                              catalogs.brands.find((brand) => brand.brandId === model.brandId)
                                ?.brandName === formData.brand,
                          )
                          .map((model) => ({
                            value: String(model.modelId),
                            label: model.modelName,
                          })),
                      ]}
                    />
                  </div>
                </div>
                {!editingItem && (
                  <div className="im-form-group">
                    <label>Vị trí</label>
                    <button
                      type="button"
                      className="im-location-picker-trigger"
                      onClick={() => openLocationPicker('form')}
                    >
                      <MapPin size={17} />
                      <span>
                        {selectedFormLocation
                          ? getPickerLocationLabel(selectedFormLocation)
                          : 'Chọn vị trí trong kho'}
                      </span>
                      <ChevronDown size={15} />
                    </button>
                  </div>
                )}
              </div>
              {error && (
                <p
                  className="login-error"
                  role="alert"
                >
                  {error}
                </p>
              )}
            </div>
            <div className="im-modal-footer">
              <button
                onClick={() => setIsFormModalOpen(false)}
                className="im-btn im-btn-outline"
              >Hủy</button>
              <button
                onClick={handleSave}
                className="im-btn im-btn-primary"
              >
                {editingItem ? 'Lưu Thay Đổi' : 'Tạo Mới'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isLocationPickerOpen && locationPickerPurpose === 'form' && (
        <div
          className="im-modal-overlay im-location-picker-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setIsLocationPickerOpen(false);
            }
          }}
        >
          <div className="im-modal im-location-picker-modal">
            <div className="im-modal-header">
              <h3 className="im-modal-title">
                <MapPin size={20} /> Chọn vị trí trong kho</h3>
              <button
                type="button"
                onClick={() => setIsLocationPickerOpen(false)}
                className="im-close-btn"
              >
                <X size={20} />
              </button>
            </div>
            <div className="im-modal-body">
              <div className="im-location-picker-breadcrumb">
                <span className={selectedLocationZone ? 'is-complete' : 'is-current'}>Khu vực</span>
                <ChevronDown size={14} />
                <span
                  className={
                    selectedLocationAisle ? 'is-complete' : selectedLocationZone ? 'is-current' : ''
                  }
                >Dãy</span>
                <ChevronDown size={14} />
                <span className={selectedLocationAisle ? 'is-current' : ''}>Ô</span>
              </div>
              <p className="im-location-picker-label">
                {!selectedLocationZone
                  ? 'Chọn khu vực'
                  : !selectedLocationAisle
                    ? 'Chọn dãy'
                    : 'Chọn ô'}
              </p>
              <div className="im-location-picker-options">
                {!selectableLocations.length && <p role="status">Không còn ô trống để cất đàn.</p>}
                {!selectedLocationZone &&
                  locationZones.map((zone) => (
                    <button
                      key={zone}
                      type="button"
                      onClick={() => {
                        const location = getZoneLocation(zone);
                        if (isLiquidationStorageLocation(location)) {
                          chooseLocation(location);
                          return;
                        }
                        setSelectedLocationZone(zone);
                        setSelectedLocationAisle('');
                      }}
                    >
                      <Layers size={18} />
                      <span>
                        {isLiquidationStorageLocation(getZoneLocation(zone))
                          ? liquidationZoneLabel(getZoneLocation(zone))
                          : zone}
                      </span>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                {selectedLocationZone &&
                  !selectedLocationAisle &&
                  locationAisles.map((aisle) => (
                    <button
                      key={aisle}
                      type="button"
                      onClick={() => {
                        setSelectedLocationAisle(aisle);
                      }}
                    >
                      <ArchiveX size={18} />
                      <span>{aisle}</span>
                      <ArrowRight size={16} />
                    </button>
                  ))}
                {selectedLocationAisle &&
                  locationsInSelectedAisle.map((location) => (
                    <button
                      key={location.locationId}
                      type="button"
                      onClick={() => chooseLocation(location)}
                    >
                      <MapPin size={18} />
                      <span>
                        {location.rack
                          ? `Ô ${location.rack}`
                          : location.locationName || location.locationCode}
                      </span>
                      <small>{location.locationCode}</small>
                    </button>
                  ))}
              </div>
              <div className="im-location-picker-footer">
                {(selectedLocationZone || selectedLocationAisle) && (
                  <button
                    type="button"
                    className="im-location-picker-back back-action-button"
                    onClick={() => {
                      if (selectedLocationAisle) {
                        setSelectedLocationAisle('');
                      } else {
                        setSelectedLocationZone('');
                      }
                    }}
                  >
                    <Undo2 size={15} /> Quay lại</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {isDetailModalOpen && viewingItem && (
        <div className="im-modal-overlay">
          <div
            className="im-modal im-detail-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="im-detail-name"
          >
            <button
              type="button"
              onClick={() => setIsDetailModalOpen(false)}
              className="im-close-btn absolute"
              aria-label="Đóng chi tiết đàn"
            >
              <X size={20} />
            </button>
            <div className="im-detail-header">
              {viewingItem.image ? (
                <img
                  src={viewingItem.image}
                  alt={`${viewingItem.brand} ${viewingItem.model}`}
                  className="im-detail-img"
                />
              ) : (
                <div className="im-detail-img-placeholder">
                  <Music size={32} />
                </div>
              )}
              <h2
                id="im-detail-name"
                className="im-detail-name"
              >
                {viewingItem.brand} {viewingItem.model}
              </h2>
              <div className="im-detail-header-badges">
                <span className="im-detail-id">{viewingItem.serial || viewingItem.id}</span>
                {renderInstrumentType(viewingItem)}
              </div>
            </div>

            <div className="im-detail-list">
              <div className="im-detail-row">
                <span>Số Serial</span>
                <strong>{viewingItem.serial || '—'}</strong>
              </div>
              <div className="im-detail-row">
                <span>Số HĐ nhập đàn</span>
                <strong style={{ fontFamily: 'monospace', color: '#166534' }}>
                  {getInstrumentContractNo(viewingItem)}
                </strong>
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
                <div className="im-repair-loading">
                  <RefreshCw
                    size={15}
                    className="im-spin"
                  /> Đang tải thông tin sửa chữa...</div>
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
                      {REPAIR_ORDER_STATUS_MAP[repairContext.activeOrder.status] ||
                        repairContext.activeOrder.status}
                    </span>
                  </div>
                  <div className="im-repair-meta-grid">
                    <div>
                      <span>Kỹ thuật viên</span>
                      <strong>
                        {repairContext.activeOrder.technicianUsername || 'Chưa phân công'}
                      </strong>
                    </div>
                    <div>
                      <span>Ngày bắt đầu</span>
                      <strong>
                        {repairContext.activeOrder.startDate
                          ? new Date(repairContext.activeOrder.startDate).toLocaleDateString(
                              'vi-VN',
                            )
                          : 'Chưa bắt đầu'}
                      </strong>
                    </div>
                    <div>
                      <span>Chi phí linh kiện</span>
                      <strong>{formatCurrency(activeRepairPartsCost)}</strong>
                    </div>
                    <div>
                      <span>Giá dự kiến sau sửa</span>
                      <strong className="im-price-value">{formatCurrency(priceAfterRepair)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="im-view-repair-button"
                    onClick={() =>
                      navigate(`/repair/${repairContext.activeOrder.repairOrderId}`, {
                        state: {
                          repairOrderId: repairContext.activeOrder.repairOrderId,
                          instrumentId: viewingItem.instrumentId,
                        },
                      })
                    }
                  >
                    <Wrench size={15} /> Xem chi tiết trên trang Sửa chữa
                  </button>
                </div>
              )}

              {viewingIsUsed &&
                !repairContext.loading &&
                !repairContext.activeOrder &&
                repairContext.completedOrder && (
                  <div className="im-active-repair-card im-completed-repair-card">
                    <div className="im-active-repair-heading">
                      <div>
                        <span className="im-active-repair-label">Lần sửa chữa gần nhất</span>
                        <strong>#{repairContext.completedOrder.repairOrderId}</strong>
                      </div>
                      <span className="im-repair-status-badge im-repair-status-completed">Đã sửa chữa</span>
                    </div>
                    <div className="im-repair-meta-grid">
                      <div>
                        <span>Kỹ thuật viên</span>
                        <strong>
                          {repairContext.completedOrder.technicianUsername || 'Chưa cập nhật'}
                        </strong>
                      </div>
                      <div>
                        <span>Ngày hoàn thành</span>
                        <strong>
                          {repairContext.completedOrder.completionDate
                            ? new Date(
                                repairContext.completedOrder.completionDate,
                              ).toLocaleDateString('vi-VN')
                            : 'Chưa cập nhật'}
                        </strong>
                      </div>
                      <div>
                        <span>Chi phí phụ tùng</span>
                        <strong>{formatCurrency(completedRepairPartsCost)}</strong>
                      </div>
                      <div>
                        <span>Giá sau sửa chữa</span>
                        <strong className="im-price-value">
                          {formatCurrency(priceAfterRepair)}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="im-view-repair-button"
                      onClick={() =>
                        navigate(`/repair/${repairContext.completedOrder.repairOrderId}`, {
                          state: {
                            repairOrderId: repairContext.completedOrder.repairOrderId,
                            instrumentId: viewingItem.instrumentId,
                          },
                        })
                      }
                    >
                      <Wrench size={15} /> Xem hạng mục và phụ tùng đã sửa chữa
                  </button>
                  </div>
                )}

              {viewingIsUsed &&
                !repairContext.loading &&
                !repairContext.activeOrder &&
                !repairContext.completedOrder && (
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
            if (e.target === e.currentTarget) {
              setLocationModalItem(null);
            }
          }}
        >
          <div
            className={`im-modal im-location-detail-modal${isSoldInstrument(locationModalItem) ? ' im-location-history-modal' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-modal-title"
          >
            <div className="im-modal-header">
              <h3
                id="location-modal-title"
                className="im-modal-title"
              >
                <MapPin
                  size={20}
                  className="im-text-primary"
                />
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
                      Serial: <strong>{locationModalItem.serial || '—'}</strong>
                    </span>
                    <span className="im-loc-tag im-loc-tag-contract">
                      Số HĐ nhập: <strong>{getInstrumentContractNo(locationModalItem)}</strong>
                    </span>
                    <span className="im-loc-status">{renderStatus(locationModalItem.status)}</span>
                  </div>
                </div>
              </div>

              {/* Thông tin vị trí lưu kho */}
              {(() => {
                if (isSoldInstrument(locationModalItem)) {
                  return (
                    <div className="im-loc-history-timeline-wrap">
                      <div className="im-loc-history-header-bar">
                        <span className="im-loc-history-title">
                          <Clock size={16} /> Dòng thời gian thay đổi vị trí
                          {!locationHistoryLoading && ` (${locationHistoryTimeline.length} mốc)`}
                        </span>
                      </div>
                      <div className="im-loc-history-timeline">
                        {locationHistoryLoading && <p role="status">Đang tải lịch sử vị trí…</p>}
                        {!locationHistoryLoading && locationHistoryTimeline.length === 0 && (
                          <p>Chưa có lịch sử vị trí.</p>
                        )}
                        {locationHistoryTimeline.map((event, index, events) => (
                          <div
                            key={event.id || index}
                            className={'im-loc-history-node' + (event.isCurrent ? ' current' : '')}
                          >
                            <div className="im-loc-history-marker">
                              {event.isCurrent ? (
                                <span
                                  className="im-marker-dot active"
                                  title="Vị trí cuối trước khi xuất"
                                >
                                  <MapPin size={14} />
                                </span>
                              ) : event.type === 'RECEIVING' ? (
                                <span
                                  className="im-marker-dot receiving"
                                  title="Nhập kho ban đầu"
                                >
                                  <CheckCircle2 size={13} />
                                </span>
                              ) : (
                                <span
                                  className="im-marker-dot transfer"
                                  title="Điều chuyển"
                                >
                                  <History size={13} />
                                </span>
                              )}
                              {index < events.length - 1 && <div className="im-marker-line" />}
                            </div>
                            <div className="im-loc-history-card">
                              <div className="im-loc-history-card-header">
                                <span
                                  className={
                                    'im-loc-history-type-badge ' +
                                    (event.isCurrent
                                      ? 'badge-current'
                                      : event.type === 'RECEIVING'
                                        ? 'badge-receiving'
                                        : 'badge-transfer')
                                  }
                                >
                                  {event.typeLabel ||
                                    (event.isCurrent
                                      ? 'Vị trí cuối trước khi xuất'
                                      : 'Điều chuyển')}
                                </span>
                                <span className="im-loc-history-time">
                                  <Clock size={12} />
                                  {event.date instanceof Date && !Number.isNaN(event.date.getTime())
                                    ? event.date.toLocaleDateString('vi-VN', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        day: '2-digit',
                                        month: '2-digit',
                                        year: 'numeric',
                                      })
                                    : '—'}
                                </span>
                              </div>
                              <div className="im-loc-history-route">
                                <div className="im-route-box from">
                                  <span className="im-route-label">Từ vị trí:</span>
                                  <strong className="im-route-text">
                                    {event.from || 'Chưa xác định'}
                                  </strong>
                                </div>
                                <div className="im-route-arrow">
                                  <ArrowRight size={16} />
                                </div>
                                <div
                                  className={
                                    'im-route-box to' +
                                    (event.isCurrent ? ' active-destination' : '')
                                  }
                                >
                                  <span className="im-route-label">
                                    {event.isCurrent
                                      ? 'Vị trí cuối trước khi xuất:'
                                      : 'Đến vị trí:'}
                                  </span>
                                  <strong className="im-route-text">
                                    {event.to || 'Đã rời kho'}
                                  </strong>
                                </div>
                              </div>
                              <div className="im-loc-history-meta">
                                <span className="im-meta-actor">Người thực hiện: <strong>{event.performedBy || 'Hệ thống'}</strong>
                                </span>
                                {event.notes && (
                                  <span className="im-meta-notes">Ghi chú: <em>{event.notes}</em>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }

                const locId = locationModalItem.locationId || locationModalItem.raw?.locationId;
                const loc =
                  locationModalItem.locationObj ||
                  catalogs.locations.find((l) => Number(l.locationId) === Number(locId));

                if (
                  locationModalItem.isRepairWorkspace ||
                  (!loc && locationModalItem.locationName)
                ) {
                  return (
                    <div className="im-loc-breadcrumb-card">
                      <span className="im-loc-breadcrumb-label">Vị trí hiện tại</span>
                      <div className="im-loc-breadcrumb-path">
                        <span className="im-loc-step im-loc-step-zone">
                          <strong>{locationModalItem.locationName}</strong>
                        </span>
                      </div>
                    </div>
                  );
                }

                if (!loc) {
                  const isMissing =
                    isMissingInstrument(locationModalItem) || locationModalItem.raw?.locationUnconfirmedByAudit;
                  return (
                    <div className="im-loc-empty-state">
                      <div className="im-loc-empty-icon">
                        <AlertTriangle
                          size={36}
                          color="#f59e0b"
                        />
                      </div>
                      <h4>
                        {isMissing ? 'Không Xác Định Vị Trí Lưu Kho' : 'Chưa Xếp Vị Trí Lưu Kho'}
                      </h4>
                      <p>
                        {isMissing
                          ? 'Cây đàn này không được tìm thấy trong lần kiểm kê gần nhất nên vị trí lưu kho hiện tại không xác định.'
                          : 'Cây đàn này hiện đang ở trạng thái chưa được xếp vào bất kỳ ô vị trí nào trong kho.'}
                      </p>
                      {!isMissing && (
                        <button
                          type="button"
                          className="im-btn im-btn-primary"
                          style={{ marginTop: '12px' }}
                          onClick={() => {
                            const itemToEdit = locationModalItem;
                            setLocationModalItem(null);
                            handleEditClick(itemToEdit);
                          }}
                        >
                          <Pencil
                            size={15}
                            style={{ marginRight: '6px' }}
                          />
                          Xếp vị trí ngay
                        </button>
                      )}
                    </div>
                  );
                }

                const zoneLabel =
                  loc.zone ||
                  (loc.description?.includes('Đàn Cũ')
                    ? 'Khu vực Đàn Cũ'
                    : loc.description?.includes('Đàn Mới')
                      ? 'Khu vực Đàn Mới'
                      : loc.locationType === 'INSTRUMENT'
                        ? 'Khu vực Đàn'
                        : 'Khu vực Kho');
                const aisleLabel = loc.aisle || 'Dãy chung';
                const rackLabel = loc.rack
                  ? String(loc.rack).startsWith('Ô')
                    ? loc.rack
                    : 'Ô ' + loc.rack
                  : loc.locationName || loc.locationCode || '—';

                return (
                  <div className="im-loc-detail-content">
                    {/* Breadcrumb banner */}
                    <div className="im-loc-breadcrumb-card">
                      <span className="im-loc-breadcrumb-label">Lộ trình vị trí lưu kho:</span>
                      <button
                        type="button"
                        className="im-loc-map-button"
                        aria-label="Xem vị trí cụ thể trên sơ đồ kho"
                        title="Xem vị trí cụ thể trên sơ đồ kho"
                        aria-haspopup="dialog"
                        onClick={() =>
                          setLocationMapTarget({
                            id: loc.locationId || locId,
                            code: loc.locationCode,
                            label: [zoneLabel, aisleLabel, rackLabel].filter(Boolean).join(' / '),
                          })
                        }
                      >
                        <MapPin
                          size={19}
                          aria-hidden="true"
                        />
                      </button>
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
                        <span className="im-loc-grid-val">
                          {loc.locationName || rackLabel + ' - ' + aisleLabel}
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Mã vị trí hệ thống</span>
                        <span className="im-loc-grid-val">
                          <code className="im-code-badge">
                            {loc.locationCode || '#' + loc.locationId}
                          </code>
                        </span>
                      </div>
                      <div className="im-loc-grid-item">
                        <span className="im-loc-grid-label">Loại vị trí</span>
                        <span className="im-loc-grid-val">
                          {loc.locationType === 'INSTRUMENT'
                            ? 'Đàn Piano (Nhạc cụ)'
                            : loc.locationType || 'INSTRUMENT'}
                        </span>
                      </div>
                      <div className="im-loc-grid-item full-width">
                        <span className="im-loc-grid-label">Trạng thái ô lưu kho</span>
                        <span className="im-loc-grid-val">
                          <span
                            className="sbm-badge"
                            style={{
                              background: '#ecfdf5',
                              color: '#065f46',
                              border: '1px solid #a7f3d0',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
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
                const loc =
                  locationModalItem.locationObj ||
                  catalogs.locations.find((l) => Number(l.locationId) === Number(locId));

                return (
                  <>
                    {!isSoldInstrument(locationModalItem) && (
                      <button
                        type="button"
                        className="im-btn im-btn-primary"
                        onClick={() => handleOpenLocationHistory(locationModalItem)}
                        title="Xem lịch sử vị trí lưu kho của cây đàn này"
                      >
                        <History
                          size={15}
                          style={{ marginRight: '6px' }}
                        />
                      Lịch sử vị trí lưu kho
                    </button>
                    )}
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

      {locationMapTarget && (
        <WarehouseLocationMapDialog
          target={locationMapTarget}
          startAtLocation
          onClose={() => setLocationMapTarget(null)}
        />
      )}

      {locationHistoryModalItem && (
        <div
          className="im-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setLocationHistoryModalItem(null);
            }
          }}
        >
          <div
            className="im-modal im-location-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="loc-history-modal-title"
          >
            <div className="im-modal-header">
              <h3
                id="loc-history-modal-title"
                className="im-modal-title"
              >
                <History
                  size={20}
                  className="im-text-primary"
                />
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
                      Serial: <strong>{locationHistoryModalItem.serial || '—'}</strong>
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
                    <Clock size={16} /> Dòng thời gian thay đổi vị trí
                    {!locationHistoryLoading && ` (${locationHistoryTimeline.length} mốc)`}
                  </span>
                </div>

                <div className="im-loc-history-timeline">
                  {locationHistoryLoading && <p role="status">Đang tải lịch sử vị trí…</p>}
                  {!locationHistoryLoading && locationHistoryTimeline.length === 0 && (
                    <p>Chưa có lịch sử vị trí.</p>
                  )}
                  {locationHistoryTimeline.map((event, idx, arr) => (
                    <div
                      key={event.id || idx}
                      className={'im-loc-history-node' + (event.isCurrent ? ' current' : '')}
                    >
                      <div className="im-loc-history-marker">
                        {event.isCurrent ? (
                          <span
                            className="im-marker-dot active"
                            title="Vị trí hiện tại"
                          >
                            <MapPin size={14} />
                          </span>
                        ) : event.type === 'RECEIVING' ? (
                          <span
                            className="im-marker-dot receiving"
                            title="Nhập kho ban đầu"
                          >
                            <CheckCircle2 size={13} />
                          </span>
                        ) : (
                          <span
                            className="im-marker-dot transfer"
                            title="Điều chuyển"
                          >
                            <History size={13} />
                          </span>
                        )}
                        {idx < arr.length - 1 && <div className="im-marker-line" />}
                      </div>

                      <div className="im-loc-history-card">
                        <div className="im-loc-history-card-header">
                          <span
                            className={
                              'im-loc-history-type-badge ' +
                              (event.isCurrent
                                ? 'badge-current'
                                : event.type === 'RECEIVING'
                                  ? 'badge-receiving'
                                  : 'badge-transfer')
                            }
                          >
                            {event.typeLabel ||
                              (event.isCurrent ? 'Vị trí hiện tại' : 'Điều chuyển')}
                          </span>
                          <span className="im-loc-history-time">
                            <Clock size={12} /> {event.date.toLocaleDateString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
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
                          <div
                            className={
                              'im-route-box to' + (event.isCurrent ? ' active-destination' : '')
                            }
                          >
                            <span className="im-route-label">
                              {event.type === 'AuditLocationUnconfirmed' || event.type === 'PickingCompleted'
                                ? 'Trạng thái:'
                                : event.isCurrent
                                  ? 'Đang lưu kho tại:'
                                  : 'Đến vị trí:'}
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
              {!isMissingInstrument(locationHistoryModalItem) && (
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
                  <Pencil
                    size={14}
                    style={{ marginRight: '6px' }}
                  />
                  Chuyển vị trí mới
                </button>
              )}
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
              <button
                onClick={() => setIsDeleteModalOpen(false)}
                className="im-btn im-btn-outline flex-1"
              >Hủy bỏ</button>
              <button
                onClick={handleDelete}
                className="im-btn im-btn-danger flex-1"
              >Xóa ngay</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
