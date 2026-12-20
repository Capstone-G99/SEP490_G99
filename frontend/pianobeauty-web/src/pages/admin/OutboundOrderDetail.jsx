import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { getCurrentUser } from '../../api/authService';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MapPin,
  PackageCheck,
  RefreshCw,
  Truck,
  User,
  Wrench,
  X,
  Send,
} from 'lucide-react';
import { businessGet } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import { isOwner } from '../business/businessHooks';
import outboundOrderService from '../../api/outboundOrderService';
import accessoryService from '../../api/accessoryService';
import orderHandoverService from '../../api/orderHandoverService';
import repairService from '../../api/repairService';
import MobileSelect from '../../components/common/MobileSelect';
import WarehouseLocationMapDialog from '../../components/admin/WarehouseLocationMapDialog';
import RemovedOrderInstruments from '../../components/orders/RemovedOrderInstruments';
import AttachedAccessories from '../../components/orders/AttachedAccessories';
import { getHandoverCancellationReason } from '../../utils/handoverCancellation';
import userService from '../../api/userService';
import modal from '../../services/modalService';
import { notificationService } from '../../services/notificationService';
import { subscribeNotificationChanges } from '../../services/notificationRealtime';
import { buildSalePickingCompletedNotification } from '../../services/outboundPickingNotification';
import { apiErrorMessage } from '../../api/apiError';
import { formatCalendarDate, formatDateTime } from '../../utils/dateUtils';
import {
  groupAccessoryInspectionSources,
  groupDispatchAccessories,
} from '../../utils/dispatchAccessoryDisplay';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import RepairDetailModal from './RepairDetailModal';
import './OutboundOrderManagement.css';

const OUTBOUND_MOBILE_VIEWPORT = '(max-width: 768px)';
const MISSING_INSPECTION_OPTION = { value: 'missing', label: '❌ Còn thiếu / Bị mất' };
const WAREHOUSE_PICKING_OPTIONS = [
  { value: '', label: 'Chưa nhặt hàng' },
  { value: 'pass', label: 'Đã nhặt hàng' },
];
const WAREHOUSE_PICKING_PLACEHOLDER = 'Chưa nhặt hàng';
const LEGACY_WAREHOUSE_PICKING_LABELS = new Map([
  ['damaged', 'Hư hỏng / Trầy xước'],
  ['scratched', 'Hư hỏng / Trầy xước'],
  ['unrepairable', 'Không thể sửa chữa'],
]);
const ACCESSORY_INSPECTION_OPTIONS = [
  { value: '', label: '-- Chưa kiểm tra --' },
  { value: 'pass', label: '✓ Đạt (Đủ hàng)' },
  MISSING_INSPECTION_OPTION,
];

function OutboundInspectionSelect({
  isMobile,
  label,
  value,
  status,
  options,
  onChange,
  disabled,
  placeholder,
}) {
  const className = `outbound-inspection-select ${status || 'pending'}`;
  const selectedValue =
    placeholder && !options.some((option) => option.value === value) ? '' : value;
  const displayedOptions =
    placeholder && value && selectedValue === ''
      ? options.map((option) => (option.value === '' ? { ...option, label: placeholder } : option))
      : options;
  return isMobile ? (
    <div className="outbound-mobile-inspection">
      <MobileSelect
        label={label}
        value={selectedValue}
        triggerClassName={className}
        options={displayedOptions}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
      />
    </div>
  ) : (
    <select
      aria-label={label}
      value={selectedValue}
      className={className}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    >
      {placeholder && !options.some((option) => option.value === '') && (
        <option
          value=""
          disabled
          hidden
        >
          {placeholder}
        </option>
      )}
      {displayedOptions.map((option) => (
        <option
          key={option.value}
          value={option.value}
          disabled={option.disabled}
        >
          {option.label}
        </option>
      ))}
    </select>
  );
}

const formatPurchasePrice = (value) => `${Number(value).toLocaleString('vi-VN')} đ`;

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  PendingReview: { label: 'Chờ soạn hàng', class: 'assigned' },
  Assigned: { label: 'Chờ soạn hàng', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Đã soạn hàng', class: 'inspected' },
  PendingDispatch: { label: 'Chờ xuất', class: 'assigned' },
  Dispatched: { label: 'Đã xuất', class: 'picking' },
  Completed: { label: 'Hoàn thành', class: 'completed' },
  Returning: { label: 'Đang hoàn hàng', class: 'pending_review' },
  NotReturned: { label: 'Chưa hoàn', class: 'picking' },
  PartiallyReturned: { label: 'Đã hoàn một phần', class: 'completed' },
  Returned: { label: 'Đã hoàn hàng', class: 'cancelled' },
  Failed: { label: 'Thất bại', class: 'cancelled' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
};

const REPAIR_STATUS_CONFIG = {
  NOT_FOUND: { label: 'Không tìm thấy', badgeClass: 'sbm-badge-red' },
  PENDING: { label: 'Chờ KTV sửa chữa', badgeClass: 'sbm-badge-orange' },
  INSPECTING: { label: 'Đang kiểm định', badgeClass: 'sbm-badge-blue' },
  PENDING_REVIEW: { label: 'Chờ duyệt phương án (PENDING_REVIEW)', badgeClass: 'sbm-badge-orange' },
  REJECTED: { label: 'Từ chối sửa chữa (REJECTED)', badgeClass: 'sbm-badge-red' },
  APPROVED: { label: 'Đã duyệt (Chờ linh kiện)', badgeClass: 'sbm-badge-purple' },
  IN_PROGRESS: { label: 'Đang sửa chữa (IN_PROGRESS)', badgeClass: 'sbm-badge-blue' },
  PENDING_QA: { label: 'Chờ QC kiểm định', badgeClass: 'sbm-badge-purple' },
  COMPLETED: { label: '✓ Đạt (Đã sửa chữa hoàn tất)', badgeClass: 'sbm-badge-green' },
  CANCELLED: { label: 'Đã hủy sửa chữa (CANCELLED)', badgeClass: 'sbm-badge-red' },
};

const parseAccessoryInspection = (notes = '', quantity) => {
  const match = String(notes).match(
    /\[OUTBOUND_PICKING:status=(pass|missing);available=(\d+)\](?:\r?\n)?/i,
  );
  if (match?.[1]?.toLowerCase() === 'pass' && Number(match[2]) < Number(quantity)) {
    return {
      status: '',
      availableQuantity: match[2],
      reason: `Đã soạn ${match[2]}/${quantity}. Phần bổ sung chưa được kiểm hàng.`,
    };
  }
  return {
    status: match?.[1]?.toLowerCase() || '',
    availableQuantity: match?.[2] ?? '',
    reason: String(notes || '')
      .replace(/\[OUTBOUND_PICKING:status=(?:pass|missing);available=\d+\]/gi, '')
      .replace(/\[ATTACHED_TO_INSTRUMENT:\d+\]/gi, '')
      .replace(/\[(?:REMOVED_FROM_HANDOVER|RESTOCK_PENDING|RESTOCKED)\]/gi, '')
      .replace(/(?:\r?\n)?Đã soạn \d+\/\d+\. Phần bổ sung chưa được kiểm hàng\./g, '')
      .trim(),
  };
};

const attachedInstrumentIdFromNotes = (notes) => {
  const match = String(notes || '').match(/\[ATTACHED_TO_INSTRUMENT:(\d+)\]/i);
  return match ? Number(match[1]) : null;
};
const accessoryInspectionKey = (item, fallback = '') =>
  String(item?.clientInspectionKey || item?.orderHandoverItemId || item?.accessoryId || fallback);

const accessoryReturnStatus = (item) => {
  if (item?.itemReturnStatus) {
    return item.itemReturnStatus;
  }
  const notes = String(item?.notes || '');
  if (notes.includes('[CUSTOMER_RETURN_RESTOCKED]')) {
    return 'Returned';
  }
  const returned = Number(notes.match(/\[CUSTOMER_RETURN_QUANTITY:(\d+)\]/i)?.[1] || 0);
  if (returned <= 0) {
    return 'NotReturned';
  }
  return returned < Number(item?.quantity || 0) ? 'PartiallyReturned' : 'Returned';
};

const groupAccessoryInspectionRows = (items, inspections) => {
  return groupAccessoryInspectionSources(items).map((rows) => {
    const quantity = rows.reduce((sum, row) => sum + Number(row.quantity || 1), 0);
    const rowReturnStatuses = rows.map(accessoryReturnStatus);
    const itemReturnStatus = rowReturnStatuses.every((status) => status === 'Returned')
      ? 'Returned'
      : rowReturnStatuses.every((status) => status === 'NotReturned')
        ? 'NotReturned'
        : 'PartiallyReturned';
    const reports = rows.map((row) => parseAccessoryInspection(row.notes, row.quantity));
    const available = reports.reduce(
      (sum, report, index) =>
        sum +
        (report.status === 'pass'
          ? Number(rows[index].quantity || 1)
          : Number(report.availableQuantity || 0)),
      0,
    );
    const pending = reports.some((report) => !report.status);
    const reasons = [...new Set(reports.map((report) => report.reason).filter(Boolean))];
    if (pending && available > 0) {
      reasons.unshift(`Đã soạn ${available}/${quantity}. Phần bổ sung chưa được kiểm hàng.`);
    }
    const pendingRows = rows.filter(
      (row, index) => !reports[index].status && !isRemovedAccessory(row),
    );
    const pendingQuantity = pendingRows.reduce((sum, row) => sum + Number(row.quantity || 1), 0);
    const pendingReports = pendingRows.map(
      (row) =>
        inspections?.[accessoryInspectionKey(row)] ||
        parseAccessoryInspection(row.notes, row.quantity),
    );
    const pendingAvailable = pendingReports.every(
      (report) => report.status && report.availableQuantity !== '',
    )
      ? pendingReports.reduce(
          (sum, report, index) =>
            sum +
            (report.status === 'pass'
              ? Number(pendingRows[index].quantity || 1)
              : Number(report.availableQuantity)),
          0,
        )
      : '';
    const pickingInspection = pendingRows.length
      ? {
          status: pendingReports.some((report) => !report.status)
            ? ''
            : pendingReports.every((report) => report.status === 'pass')
              ? 'pass'
              : 'missing',
          availableQuantity: pendingAvailable,
          reason: [...new Set(pendingReports.map((report) => report.reason).filter(Boolean))].join(
            '\n',
          ),
        }
      : null;
    return {
      ...rows[0],
      rows,
      quantity,
      itemReturnStatus,
      pendingRows,
      pendingQuantity,
      pickedQuantity: available,
      pickingInspection,
      readonlyInspection: {
        status: pending
          ? ''
          : reports.every((report) => report.status === 'pass')
            ? 'pass'
            : 'missing',
        availableQuantity: available,
        reason: reasons.join('\n'),
      },
    };
  });
};

const sortAccessoriesByInstrument = (items, instruments) => {
  const instrumentOrder = new Map(
    (instruments || []).map((item, index) => [Number(item.instrumentId), index]),
  );
  return items
    .map((item, index) => ({ item, index }))
    .sort((left, right) => {
      const leftInstrument = Number(
        left.item.attachedInstrumentId || attachedInstrumentIdFromNotes(left.item.notes),
      );
      const rightInstrument = Number(
        right.item.attachedInstrumentId || attachedInstrumentIdFromNotes(right.item.notes),
      );
      const leftOrder = instrumentOrder.get(leftInstrument) ?? Number.MAX_SAFE_INTEGER;
      const rightOrder = instrumentOrder.get(rightInstrument) ?? Number.MAX_SAFE_INTEGER;
      return leftOrder - rightOrder || left.index - right.index;
    })
    .map(({ item }) => item);
};

const isSubmittedInspectionStatus = (status) =>
  ['pass', 'unrepairable', 'missing', 'lost', 'damaged', 'scratched'].includes(
    String(status || '')
      .trim()
      .toLowerCase(),
  );

const isRemovedAccessory = (item) => String(item?.notes || '').includes('[REMOVED_FROM_HANDOVER]');

const isAccessoryRestockPending = (item) => String(item?.notes || '').includes('[RESTOCK_PENDING]');

const updateGroupedAccessoryInspection = (previous, item, field, value) => {
  const next = { ...previous };
  let available = Number(value);
  if (
    field === 'availableQuantity' &&
    (value === '' ||
      !Number.isInteger(available) ||
      available < 0 ||
      available >= item.pendingQuantity)
  ) {
    item.pendingRows.forEach((row) => {
      const key = accessoryInspectionKey(row);
      next[key] = { ...previous[key], status: 'missing', availableQuantity: '' };
    });
    return next;
  }
  item.pendingRows.forEach((row) => {
    const key = accessoryInspectionKey(row);
    const quantity = Number(row.quantity || 1);
    if (field === 'availableQuantity') {
      const allocated = Math.min(available, quantity);
      next[key] = {
        ...previous[key],
        status: allocated === quantity ? 'pass' : 'missing',
        availableQuantity: allocated,
      };
      available -= allocated;
    } else {
      next[key] = {
        ...previous[key],
        [field]: value,
        ...(field === 'status' ? { availableQuantity: value === 'pass' ? quantity : '' } : {}),
      };
    }
  });
  return next;
};

const isPendingDisposal = (condition) =>
  [
    'unrepairable',
    'không thể sửa chữa',
    'pendingdisposal',
    'chờ thanh lý',
    'chờ thanh lí',
  ].includes(
    String(condition || '')
      .trim()
      .toLowerCase(),
  );

const hasUnrepairableRepair = (item) =>
  String(item?.repairStatus || '')
    .trim()
    .toUpperCase() === 'UNREPAIRABLE';

function getInstrumentInspectionOptions(item, repairInProgress, usesConclusionOptions) {
  const pendingDisposal = isPendingDisposal(item.condition);
  const usesRepairOptions = repairInProgress || usesConclusionOptions;
  let initialOption = { value: '', label: '-- Chưa kiểm tra --' };
  if (repairInProgress) {
    initialOption = { value: 'under_inspection', label: '⏳ Chờ kiểm định', disabled: true };
  } else if (usesConclusionOptions) {
    initialOption = { value: '', label: '— Chưa kết luận —' };
  } else if (isRepairedPiano(item)) {
    initialOption = { value: '', label: '⏳ Chờ kiểm định' };
  }

  const passLabel = usesRepairOptions || pendingDisposal ? '✓ Đạt' : '✓ Đạt (Đủ hàng)';
  const options = [initialOption, { value: 'pass', label: passLabel }];
  if (!pendingDisposal && usesRepairOptions) {
    options.push({ value: 'unrepairable', label: '✕ Không thể sửa chữa' });
  } else if (!pendingDisposal && !isRepairedPiano(item)) {
    options.push({ value: 'damaged', label: '⚠ Hư hỏng / Trầy xước' });
  }
  options.push(
    pendingDisposal && !usesRepairOptions
      ? { value: 'missing', label: '❌ Mất' }
      : MISSING_INSPECTION_OPTION,
  );
  return options;
}

const getReplacementGroup = (instrument, reservedForOrder = false) => {
  const condition = String(instrument?.condition || '')
    .trim()
    .toLowerCase();
  const status = String(instrument?.instrumentStatus ?? instrument?.status ?? '')
    .trim()
    .toLowerCase();
  if (['new', 'mới', 'tốt', 'good'].includes(condition)) {
    return 'New';
  }
  if (['repaired', 'đã sửa chữa'].includes(condition)) {
    return 'Repaired';
  }
  if (isPendingDisposal(condition)) {
    return 'Unrepairable';
  }
  if (
    ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(condition) &&
    (['repaired', 'đã sửa chữa'].includes(status) ||
      (reservedForOrder && ['reserved', 'chờ xuất'].includes(status)))
  ) {
    return 'Repaired';
  }
  return null;
};

const replacementGroupLabels = {
  New: 'Đàn mới',
  Repaired: 'Đàn cũ đã sửa chữa',
  Unrepairable: 'Chờ thanh lý',
};

const isRepairedPiano = (instrument) => {
  if (!instrument) {
    return false;
  }
  if (getReplacementGroup(instrument, true) === 'Repaired') {
    return true;
  }
  const cond = String(instrument?.condition || '')
    .trim()
    .toLowerCase();
  const status = String(instrument?.instrumentStatus ?? instrument?.status ?? '')
    .trim()
    .toLowerCase();
  if (['repaired', 'đã sửa chữa'].includes(cond)) {
    return true;
  }
  if (['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond)) {
    return true;
  }
  if (['repaired', 'đã sửa chữa'].includes(status)) {
    return true;
  }
  return false;
};

const isSuitableReplacement = (instrument, target) => {
  const group = getReplacementGroup(instrument);
  if (!group || group !== getReplacementGroup(target, true) || !instrument.locationId) {
    return false;
  }
  const status = String(instrument.status || '')
    .trim()
    .toLowerCase();
  return group === 'Unrepairable'
    ? ['pendingdisposal', 'chờ thanh lý'].includes(status)
    : ['available', 'có sẵn', 'repaired', 'đã sửa chữa'].includes(status);
};

const renderCondition = (condition, instrumentStatus) => {
  const normalized = String(condition || '')
    .trim()
    .toLowerCase();
  const status = String(instrumentStatus || '')
    .trim()
    .toLowerCase();
  let label = condition || 'Chưa xác định';
  let color = 'sbm-badge-gray';
  if (['dispatching', 'đang xuất'].includes(status)) {
    label = 'Đang xuất';
    color = 'sbm-badge-purple';
  } else if (['reserved', 'chờ xuất'].includes(status)) {
    label = 'Chờ xuất';
    color = 'sbm-badge-purple';
  } else if (['out-for-repair', 'chờ sửa chữa', 'chưa sửa chữa'].includes(status)) {
    label = 'Chờ sửa chữa';
    color = 'sbm-badge-orange';
  } else if (['lost', 'bị mất'].includes(status)) {
    label = 'Bị mất';
    color = 'sbm-badge-red';
  } else if (isPendingDisposal(condition)) {
    label = 'Chờ thanh lý';
    color = 'sbm-badge-red';
  } else if (['repaired', 'đã sửa chữa'].includes(normalized)) {
    label = 'Đã sửa chữa (Repaired)';
    color = 'sbm-badge-purple';
  } else if (['used', 'old', 'cũ', 'đàn cũ', 'đã qua sử dụng'].includes(normalized)) {
    label = 'Đàn cũ (Used)';
    color = 'sbm-badge-orange';
  } else if (['new', 'mới', 'tốt', 'good'].includes(normalized)) {
    label = 'Mới (New)';
    color = 'sbm-badge-green';
  }
  return (
    <span
      className={`sbm-badge ${color}`}
      style={{ padding: '2px 8px', fontSize: '11px' }}
    >
      {label}
    </span>
  );
};

const renderProductCondition = (item) => {
  const condition = String(item?.condition || '')
    .trim()
    .toLowerCase();
  const repairStatus = String(item?.repairStatus || '')
    .trim()
    .toUpperCase();

  if (isPendingDisposal(condition) || repairStatus === 'UNREPAIRABLE') {
    return (
      <span
        className="sbm-badge sbm-badge-red"
        style={{ fontSize: '12px', fontWeight: 600 }}
      >Không thể sửa chữa</span>
    );
  }
  if (repairStatus === 'COMPLETED' || ['repaired', 'đã sửa chữa'].includes(condition)) {
    return (
      <span
        className="sbm-badge sbm-badge-purple"
        style={{ fontSize: '12px', fontWeight: 600 }}
      >Đã sửa chữa</span>
    );
  }
  if (['used', 'old', 'cũ', 'đàn cũ', 'đã qua sử dụng'].includes(condition)) {
    return (
      <span
        className="sbm-badge sbm-badge-orange"
        style={{ fontSize: '12px', fontWeight: 600 }}
      >Đàn cũ</span>
    );
  }
  if (['new', 'mới', 'tốt', 'good'].includes(condition)) {
    return (
      <span
        className="sbm-badge sbm-badge-green"
        style={{ fontSize: '12px', fontWeight: 600 }}
      >Đàn mới</span>
    );
  }
  return (
    <span
      className="sbm-badge sbm-badge-gray"
      style={{ fontSize: '12px', fontWeight: 600 }}
    >Chưa xác định</span>
  );
};

const getRepairTechnicianNames = (order) => {
  const names = order?.repairTechnicianNames?.length
    ? order.repairTechnicianNames
    : (order?.items || []).map((item) => item.repairTechnicianName);
  return [...new Set(names.filter(Boolean))];
};

function MissingReplacementInstruments({
  items = [],
  onSelectReplacement,
  highlightedMissingId,
  getLocationLabel,
}) {
  const byItemId = new Map(items.map((item) => [Number(item.outboundOrderItemId), item]));
  const missing = items.filter(
    (item) =>
      item.instrumentId &&
      item.replacedByItemId &&
      ['missing', 'lost'].includes(
        String(item.status || '')
          .trim()
          .toLowerCase(),
      ),
  );
  if (!missing.length) {
    return null;
  }

  return (
    <section
      className="outbound-detail-page-card outbound-detail-items"
      style={{ marginTop: 20 }}
    >
      <div className="outbound-detail-title">
        <div>
          <h2>Đàn không tìm thấy ({missing.length})</h2>
          <span style={{ fontSize: '12px', color: '#667085' }}>Danh sách đàn đã được đổi và đàn thay thế tương ứng trong đơn.</span>
        </div>
      </div>
      <div className="outbound-table-wrap outbound-detail-table-wrap">
        <table
          className="outbound-table outbound-detail-responsive-table"
          role="table"
          aria-label="Đàn không tìm thấy"
        >
          <thead>
            <tr>
              <th scope="col">STT</th>
              <th scope="col">Model</th>
              <th scope="col">Serial</th>
              <th scope="col">Vị trí lưu kho</th>
              <th scope="col">Trạng thái</th>
              <th scope="col">Đàn thay thế</th>
            </tr>
          </thead>
          <tbody>
            {missing.map((item, index) => {
              const replacement = byItemId.get(Number(item.replacedByItemId));
              return (
                <tr
                  id={`missing-outbound-item-${item.outboundOrderItemId}`}
                  className={
                    Number(highlightedMissingId) === Number(item.outboundOrderItemId)
                      ? 'outbound-replacement-highlight'
                      : undefined
                  }
                  key={item.outboundOrderItemId || item.instrumentId}
                >
                  <td
                    data-label="STT"
                    className="outbound-detail-item-index"
                  >
                    {index + 1}
                  </td>
                  <td data-label="Model">{item.modelName || '—'}</td>
                  <td data-label="Serial">
                    <strong className="outbound-serial">{item.serialNumber || '—'}</strong>
                  </td>
                  <td data-label="Vị trí lưu kho">
                    {getLocationLabel?.(item.fromLocationId, item.condition) || '—'}
                  </td>
                  <td data-label="Trạng thái">
                    <span className="sbm-badge sbm-badge-red">Không tìm thấy</span>
                  </td>
                  <td data-label="Đàn thay thế">
                    {replacement ? (
                      <button
                        type="button"
                        className="outbound-replacement-link"
                        onClick={() => onSelectReplacement?.(replacement.outboundOrderItemId)}
                      >
                        <strong>{replacement.modelName || 'Đàn'}</strong>
                        <span>Serial: {replacement.serialNumber || '—'}</span>
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function OutboundOrderDetail() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(OUTBOUND_MOBILE_VIEWPORT).matches,
  );
  useEffect(() => {
    const media = window.matchMedia(OUTBOUND_MOBILE_VIEWPORT);
    const syncViewport = () => setIsMobile(media.matches);
    syncViewport();
    media.addEventListener('change', syncViewport);
    return () => media.removeEventListener('change', syncViewport);
  }, []);
  const currentUser = getCurrentUser();
  const currentRole = (currentUser?.role || currentUser?.roleCode || '').trim().toUpperCase();
  const isStaff =
    currentRole === 'STAFF' ||
    currentRole === 'WAREHOUSE_STAFF' ||
    currentRole === 'REPAIR_TECHNICIAN';
  const isWarehouseAccount = currentRole === 'STAFF' || currentRole === 'WAREHOUSE_STAFF';
  const isSaleStaff = currentRole === 'SALE_STAFF' || currentRole === 'SALE';
  const showPurchasePrice = !isWarehouseAccount;
  const canManage = isOwner() || currentRole === 'MANAGER' || currentRole === 'WAREHOUSE_MANAGER';
  const modeParam = searchParams.get('mode');
  const isPickingMode = modeParam === 'picking' || (isStaff && modeParam !== 'view');

  const [detail, setDetail] = useState(null);
  const hasReturnOrder = Boolean(detail?.returnStatus);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [highlightedReplacementId, setHighlightedReplacementId] = useState(null);
  const [highlightedMissingId, setHighlightedMissingId] = useState(null);
  const replacementHighlightTimer = useRef(null);
  const detailRef = useRef(null);
  useEffect(() => () => window.clearTimeout(replacementHighlightTimer.current), []);

  // Item inspection states: key = outboundOrderItemId -> { status: 'pass'|'damaged'|'missing', reason: string }
  const [itemInspections, setItemInspections] = useState({});
  const [accessoryInspections, setAccessoryInspections] = useState({});

  // Swap modal states
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapTargetItem, setSwapTargetItem] = useState(null);
  const [availableInstruments, setAvailableInstruments] = useState([]);
  const [swapError, setSwapError] = useState('');
  const [selectedReplacementId, setSelectedReplacementId] = useState(null);
  const [loadingInstruments, setLoadingInstruments] = useState(false);
  const [locations, setLocations] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [repairOrders, setRepairOrders] = useState([]);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [selectedWarehouseStaffId, setSelectedWarehouseStaffId] = useState('');
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [selectedRepairOrder, setSelectedRepairOrder] = useState(null);
  const [pickingMapTarget, setPickingMapTarget] = useState(null);

  const getLocationName = (locationId, condition) => {
    const location = locations.find((item) => String(item.locationId) === String(locationId));
    if (!location) {
      return 'Chưa có vị trí';
    }

    const locationName = String(location.locationName || '').trim();
    const conditionGroup = getReplacementGroup({ condition }, true);
    const inferredZone =
      conditionGroup === 'New'
        ? 'Khu vực Đàn Mới'
        : conditionGroup === 'Repaired'
          ? 'Khu vực Đàn Cũ'
          : conditionGroup === 'Unrepairable'
            ? 'Khu vực Thanh Lý'
            : '';
    const zone = String(
      location.zone || (/khu/i.test(locationName) ? locationName : '') || inferredZone,
    ).trim();
    const aisle = String(location.aisle || '').trim();
    const rack = String(location.rack || '').trim();
    const storagePosition = [
      zone && (/^khu(?:\s|$)/i.test(zone) ? zone : `Khu vực ${zone}`),
      aisle && (/^dãy(?:\s|$)/i.test(aisle) ? aisle : `Dãy ${aisle}`),
      rack && (/^ô(?:\s|$)/i.test(rack) ? rack : `Ô ${rack}`),
    ]
      .filter(Boolean)
      .join(' - ');

    return storagePosition || 'Chưa có vị trí';
  };

  const load = useCallback(
    async ({ silent = false, preserveDraft = false } = {}) => {
      if (!silent) {
        setLoading(true);
      }
      if (!silent) {
        setError('');
      }
      try {
        const [data, locationData, handovers, accessoryCatalogData] = await Promise.all([
          outboundOrderService.getById(orderId),
          warehouseLocationService.getAll({ isActive: '' }),
          Promise.resolve([]),
          accessoryService.getAll().catch(() => []),
        ]);
        const accessoryCatalog = Array.isArray(accessoryCatalogData)
          ? accessoryCatalogData
          : accessoryCatalogData?.items || [];
        const enrichAccessory = (item) => {
          const accessory = accessoryCatalog.find(
            (candidate) => Number(candidate.accessoryId) === Number(item.accessoryId),
          );
          return {
            ...item,
            accessoryCode: item.accessoryCode || accessory?.accessoryCode,
            accessoryName: item.accessoryName || accessory?.accessoryName,
            unit: item.unit || accessory?.unit,
            attachedInstrumentId:
              item.attachedInstrumentId || attachedInstrumentIdFromNotes(item.notes),
          };
        };
        let enrichedData = data;
        const linkedHandover = (Array.isArray(handovers) ? handovers : []).find(
          (handover) =>
            Number(handover.outboundOrderId) === Number(data.outboundOrderId) ||
            handover.outboundOrderCode === data.orderCode,
        );
        let accessoryItems = (enrichedData.accessories || []).map((item) => ({
          ...enrichAccessory(item),
          orderHandoverItemId: item.orderHandoverItemId || item.accessoryId,
          clientInspectionKey: item.orderHandoverItemId
            ? `item-${item.orderHandoverItemId}`
            : `accessory-${item.accessoryId}-instrument-${attachedInstrumentIdFromNotes(item.notes) || 'unknown'}`,
          itemType: 'ACCESSORY',
        }));
        if (linkedHandover?.orderHandoverId) {
          const handoverDetail = await orderHandoverService
            .getById(linkedHandover.orderHandoverId)
            .catch(() => null);
          accessoryItems = (handoverDetail?.items || [])
            .filter(
              (item) =>
                item.accessoryId != null ||
                String(item.itemType || '').toUpperCase() === 'ACCESSORY',
            )
            .map((item) => ({
              ...enrichAccessory(item),
              clientInspectionKey: `item-${item.orderHandoverItemId}`,
            }));
        }
        enrichedData = {
          ...enrichedData,
          items: (enrichedData.items || [])
            .filter(
              (item) =>
                !item.removedFromHandover &&
                !String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]'),
            )
            .map((item) => {
              // Older APIs/data treated repair completion as a picking result.
              // A real warehouse confirmation records an inventory transaction.
              const unconfirmedRepair =
                item.repairStatus === 'COMPLETED' &&
                ['Assigned', 'Picking'].includes(enrichedData.status) &&
                !item.removedFromHandover &&
                !item.wasIssued &&
                !item.inventoryTransactionId &&
                String(item.status || '').toLowerCase() === 'pass';
              return unconfirmedRepair ? { ...item, status: null } : item;
            }),
          accessoryItems,
          cancellationReason:
            getHandoverCancellationReason(data) || getHandoverCancellationReason(linkedHandover),
          expectedDeliveryDate:
            data.expectedDeliveryDate === undefined
              ? (linkedHandover?.expectedDeliveryDate ?? null)
              : data.expectedDeliveryDate,
        };
        if (['Picking', 'Inspected'].includes(enrichedData.status)) {
          const instrumentsComplete = (enrichedData.items || []).every((item) => {
            const status = String(item.status || '')
              .trim()
              .toLowerCase();
            return ['pass', 'unrepairable', 'missing', 'lost', 'damaged', 'scratched'].includes(
              status,
            );
          });
          const accessoriesComplete = accessoryItems.every((item) =>
            Boolean(parseAccessoryInspection(item.notes, item.quantity).status),
          );
          enrichedData = {
            ...enrichedData,
            status: instrumentsComplete && accessoriesComplete ? 'Inspected' : 'Picking',
          };
        }
        const previousDetail = detailRef.current;
        const previouslyRemovedIds = new Set(
          (previousDetail?.allItems || [])
            .filter((item) => item.removedFromHandover)
            .map((item) => Number(item.outboundOrderItemId)),
        );
        const newlyRemoved = previousDetail
          ? (enrichedData.allItems || []).filter(
              (item) =>
                item.removedFromHandover &&
                !previouslyRemovedIds.has(Number(item.outboundOrderItemId)),
            )
          : [];

        detailRef.current = enrichedData;
        setDetail(enrichedData);
        setLocations(Array.isArray(locationData) ? locationData : locationData?.items || []);

        // Initialize item inspection status map from DB values
        const initialMap = {};
        (enrichedData.items || []).forEach((item) => {
          let st = item.status || '';
          if (item.repairStatus && st !== 'pass' && st !== 'unrepairable') {
            if (item.repairStatus === 'COMPLETED') {
              // KTV hoàn tất chỉ có nghĩa đàn đã sẵn sàng cho kho. Nhân viên kho
              // vẫn phải xác nhận "Đã nhặt" riêng; không tự đánh dấu pass ở đây.
              if (st.startsWith('repair_')) {
                st = '';
              }
            } else if (st !== 'missing' && st !== 'damaged') {
              st = `repair_${item.repairStatus.toLowerCase()}`;
            }
          }
          // Đàn cũ đã sửa chữa hoặc chờ thanh lý không có trường hợp bị hỏng
          if (st === 'damaged' && (isPendingDisposal(item.condition) || isRepairedPiano(item))) {
            st = '';
          }
          if (st === 'unrepairable' && isPendingDisposal(item.condition)) {
            st = '';
          }
          initialMap[item.outboundOrderItemId] = {
            status: st,
            reason: item.notes || '',
          };
        });
        setItemInspections((previous) =>
          preserveDraft
            ? Object.fromEntries(
                Object.entries(initialMap).map(([itemId, serverInspection]) => [
                  itemId,
                  previous[itemId] || serverInspection,
                ]),
              )
            : initialMap,
        );
        const nextAccessoryInspections = Object.fromEntries(
          accessoryItems.map((item, index) => [
            accessoryInspectionKey(item, index),
            parseAccessoryInspection(item.notes, item.quantity),
          ]),
        );
        setAccessoryInspections((previous) =>
          preserveDraft
            ? Object.fromEntries(
                Object.entries(nextAccessoryInspections).map(([itemKey, serverInspection]) => [
                  itemKey,
                  previous[itemKey] || serverInspection,
                ]),
              )
            : nextAccessoryInspections,
        );

        if (newlyRemoved.length > 0 && isWarehouseAccount) {
          const removedLabels = newlyRemoved
            .map((item) => `${item.modelName || 'Đàn'} - ${item.serialNumber || '—'}`)
            .join(', ');
          const message = `Sale Staff đã xóa ${removedLabels} khỏi đơn. Danh sách soạn hàng đã được cập nhật.`;
          setSuccessMsg(message);
          window.setTimeout(
            () => setSuccessMsg((current) => (current === message ? '' : current)),
            6000,
          );
          notificationService.add({
            dedupKey: `outbound_removed_items_${orderId}_${newlyRemoved.map((item) => item.outboundOrderItemId).join('_')}`,
            type: 'OUTBOUND_ORDER_ITEMS_REMOVED',
            role: 'WAREHOUSE_STAFF',
            targetUserId: currentUser?.userId || currentUser?.id,
            targetUsername: currentUser?.username || null,
            title: 'Đơn xuất hàng vừa được cập nhật',
            desc: message,
            time: 'Vừa xong',
            createdAt: enrichedData.updatedAt || new Date().toISOString(),
            data: { outboundOrderId: enrichedData.outboundOrderId },
          });
        }
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn xuất kho.'));
      } finally {
        setLoading(false);
      }
    },
    [orderId],
  );

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!isWarehouseAccount) {
      return undefined;
    }
    let refreshTimer;
    const refresh = () => {
      window.clearTimeout(refreshTimer);
      refreshTimer = window.setTimeout(() => load({ silent: true, preserveDraft: true }), 250);
    };
    const unsubscribe = subscribeNotificationChanges(refresh);
    const interval = window.setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        refresh();
      }
    }, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      unsubscribe();
      window.clearTimeout(refreshTimer);
      window.clearInterval(interval);
      window.removeEventListener('focus', refresh);
    };
  }, [isWarehouseAccount, load]);

  const handleInspectionStatusChange = (itemId, newStatus) => {
    const item = detail?.items?.find((i) => i.outboundOrderItemId === itemId);
    if (newStatus === 'damaged' && (isPendingDisposal(item?.condition) || isRepairedPiano(item))) {
      return;
    }
    setItemInspections((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        status: newStatus,
      },
    }));
    // Save all inspection changes together when the employee sends the report.
  };

  const handleReasonChange = (itemId, reason) => {
    setItemInspections((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        reason,
      },
    }));
  };

  const buildItemsPayload = () => {
    return Object.entries(itemInspections)
      .map(([itemId, val]) => ({
        outboundOrderItemId: Number(itemId),
        status: val.status || null,
        notes: val.reason ? val.reason.trim() : null,
      }))
      .filter((payload) => {
        const item = detail?.items?.find(
          (entry) => Number(entry.outboundOrderItemId) === payload.outboundOrderItemId,
        );
        return !item?.removedFromHandover && !(isWarehouseAccount && hasUnrepairableRepair(item));
      });
  };

  const accessoryItems = detail?.accessoryItems || [];
  const activeAccessoryItems = accessoryItems.filter((item) => !isRemovedAccessory(item));
  const removedAccessoryItems = accessoryItems.filter(isRemovedAccessory);
  const missingCount = Object.values(itemInspections).filter(
    (item) => item.status === 'missing',
  ).length;
  const damagedCount = Object.values(itemInspections).filter(
    (item) => item.status === 'damaged',
  ).length;
  const passCount = Object.values(itemInspections).filter((item) => item.status === 'pass').length;
  const accessoryMissingCount = Object.values(accessoryInspections).filter(
    (item) => item.status === 'missing',
  ).length;
  const accessoryMissingQuantity = accessoryItems.reduce((sum, item, index) => {
    const key = accessoryInspectionKey(item, index);
    const inspection = accessoryInspections[key];
    if (inspection?.status !== 'missing' || inspection.availableQuantity === '') {
      return sum;
    }
    return sum + Math.max(0, Number(item.quantity || 1) - Number(inspection.availableQuantity));
  }, 0);
  const accessoryUninspectedCount = accessoryItems.filter((item, index) => {
    if (isRemovedAccessory(item)) {
      return false;
    }
    const key = accessoryInspectionKey(item, index);
    return !accessoryInspections[key]?.status;
  }).length;
  const hasUnsubmittedWarehouseItems =
    (detail?.items || []).some((item) => {
      if (item.removedFromHandover) {
        return false;
      }
      return !isSubmittedInspectionStatus(item.status);
    }) ||
    accessoryItems.some(
      (item) =>
        !isRemovedAccessory(item) && !parseAccessoryInspection(item.notes, item.quantity).status,
    );
  const hasPendingRestock =
    Number(detail?.restockPendingCount) > 0 || accessoryItems.some(isAccessoryRestockPending);
  const hasIssues = missingCount > 0 || damagedCount > 0 || accessoryMissingCount > 0;
  const uninspectedCount = (detail?.items || []).filter((item) => {
    if (item.removedFromHandover || (isWarehouseAccount && hasUnrepairableRepair(item))) {
      return false;
    }
    const status = itemInspections[item.outboundOrderItemId]?.status || '';
    return !status || status.startsWith('repair_');
  }).length;
  const canApprove = passCount > 0 && uninspectedCount === 0;
  const hasReplacementHistory = (detail?.allItems || detail?.items || []).some(
    (item) => item.replacedByItemId != null || item.replacementHistory?.length > 0,
  );
  const canSwapIncidents =
    isOwner() &&
    (detail?.status === 'Inspected' || (detail?.status === 'Assigned' && hasReplacementHistory));
  const accessoryQuantity = accessoryItems
    .filter((item) => !isRemovedAccessory(item))
    .reduce((sum, item) => sum + Number(item.quantity || 1), 0);
  const totalProductQuantity = (detail?.items?.length || 0) + accessoryQuantity;

  useEffect(() => {
    if (!isOwner()) {
      return;
    }
    Promise.allSettled([userService.getEveryUser(), repairService.getOrders()])
      .then(([userResult, repairOrderResult]) => {
        const userData = userResult.status === 'fulfilled' ? userResult.value : null;
        const repairOrderData =
          repairOrderResult.status === 'fulfilled' ? repairOrderResult.value : [];
        const list = userData?.items || userData || [];
        setAllUsers(Array.isArray(list) ? list : []);
        setRepairOrders(Array.isArray(repairOrderData) ? repairOrderData : []);
        if (userResult.status === 'rejected') {
          console.warn('Không thể tải danh sách nhân sự:', userResult.reason);
        }
        if (repairOrderResult.status === 'rejected') {
          console.warn('Không thể tải số lượng đơn sửa chữa:', repairOrderResult.reason);
        }
      })
      .catch((err) => {
        console.warn('Không thể tải danh sách nhân sự và đơn sửa chữa:', err);
        setAllUsers([]);
        setRepairOrders([]);
      });
  }, []);

  const hasUsedUnrepaired = useMemo(() => {
    const activeItems = (detail?.items || []).filter((item) => !item.removedFromHandover);
    if (activeItems.length === 0) {
      return false;
    }
    const groups = activeItems.map((item) => getReplacementGroup(item, true));
    const isAllNew = groups.every((group) => group === 'New');
    const isAllLiquidation = groups.every((group) => group === 'Unrepairable');
    return !isAllNew && !isAllLiquidation;
  }, [detail]);

  const requiresWarehousePicking = true;

  const warehouseStaffMembers = useMemo(
    () =>
      allUsers.filter(
        (user) =>
          user.isActive !== false &&
          ['WAREHOUSE_STAFF', 'STAFF'].includes(
            String(user.roleCode || user.role || '')
              .trim()
              .toUpperCase(),
          ),
      ),
    [allUsers],
  );

  const assignedWarehouseStaff = useMemo(() => {
    if (!detail?.assignedTo) {
      return null;
    }
    return (
      warehouseStaffMembers.find((user) => Number(user.userId) === Number(detail.assignedTo)) ||
      null
    );
  }, [detail?.assignedTo, warehouseStaffMembers]);

  const assignedRepairTechnician = useMemo(() => {
    const technicianIds = (detail?.items || [])
      .map((item) => Number(item.repairTechnicianId))
      .filter(Boolean);
    return (
      allUsers.find(
        (user) =>
          technicianIds.includes(Number(user.userId)) &&
          ['REPAIR_TECHNICIAN', 'TECHNICIAN'].includes(
            String(user.roleCode || user.role || '')
              .trim()
              .toUpperCase(),
          ),
      ) || null
    );
  }, [detail?.items, allUsers]);

  const needsAdditionalWarehouseAssignment =
    hasUnsubmittedWarehouseItems && allUsers.length > 0 && !assignedWarehouseStaff;
  const needsAdditionalTechnicianAssignment =
    hasUsedUnrepaired &&
    (detail?.items || []).some(
      (item) =>
        !item.removedFromHandover &&
        !isSubmittedInspectionStatus(item.status) &&
        (getReplacementGroup(item, true) === 'Repaired' ||
          ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(
            String(item.condition || '')
              .trim()
              .toLowerCase(),
          )) &&
        !(Number(item.repairOrderId) > 0 && Number(item.repairTechnicianId) > 0),
    );
  const canAssignOrderStaff =
    detail?.status === 'PendingReview' ||
    ((needsAdditionalTechnicianAssignment || needsAdditionalWarehouseAssignment) &&
      ['Assigned', 'Picking'].includes(detail?.status));
  const isInitialAssignment = !detail?.assignedTo && !assignedRepairTechnician;

  const eligibleStaffMembers = useMemo(() => {
    if (hasUsedUnrepaired) {
      return allUsers.filter(
        (user) =>
          user.isActive !== false &&
          ['REPAIR_TECHNICIAN', 'TECHNICIAN'].includes(
            String(user.roleCode || user.role || '')
              .trim()
              .toUpperCase(),
          ),
      );
    }
    return allUsers.filter(
      (user) =>
        user.isActive !== false &&
        ['WAREHOUSE_STAFF', 'STAFF'].includes(
          String(user.roleCode || user.role || '')
            .trim()
            .toUpperCase(),
        ),
    );
  }, [allUsers, hasUsedUnrepaired]);

  const activeRepairCountByTechnician = useMemo(() => {
    const terminalStatuses = new Set([
      'COMPLETED',
      'CANCELLED',
      'UNREPAIRABLE',
      'REJECTED',
      'NOT_FOUND',
    ]);
    return repairOrders.reduce((counts, order) => {
      if (
        terminalStatuses.has(
          String(order.status || '')
            .trim()
            .toUpperCase(),
        )
      ) {
        return counts;
      }
      const technicianId = String(order.technicianId || '');
      if (technicianId) {
        counts[technicianId] = (counts[technicianId] || 0) + 1;
      }
      return counts;
    }, {});
  }, [repairOrders]);

  const assignmentRole = hasUsedUnrepaired ? 'Kỹ thuật viên' : 'Nhân viên kho';
  const staffOptions = [
    {
      value: '',
      label: eligibleStaffMembers.length
        ? `Chọn ${assignmentRole.toLowerCase()}`
        : 'Không có nhân viên phù hợp',
    },
    ...eligibleStaffMembers.map((user) => ({
      value: String(user.userId),
      label: hasUsedUnrepaired
        ? `${user.fullName || user.username} (Số lượng đang sửa chữa: ${activeRepairCountByTechnician[String(user.userId)] || 0})`
        : `${user.fullName || user.username} (${user.roleCode || user.role})`,
    })),
  ];
  const warehouseAssignmentLocked =
    Boolean(assignedWarehouseStaff) &&
    detail?.status !== 'PendingReview' &&
    !needsAdditionalWarehouseAssignment;
  const warehouseStaffOptions = [
    { value: '', label: 'Chọn nhân viên kho nhặt hàng' },
    ...warehouseStaffMembers.map((user) => ({
      value: String(user.userId),
      label: `${user.fullName || user.username} (${user.roleCode || user.role})`,
    })),
  ];

  useEffect(() => {
    if (hasUsedUnrepaired && assignedRepairTechnician) {
      setSelectedStaffId(String(assignedRepairTechnician.userId));
    } else if (!hasUsedUnrepaired && detail?.assignedTo) {
      setSelectedStaffId(String(detail.assignedTo));
    } else if (eligibleStaffMembers.length === 1 && !selectedStaffId) {
      setSelectedStaffId(String(eligibleStaffMembers[0].userId));
    }
  }, [detail?.assignedTo, eligibleStaffMembers, hasUsedUnrepaired, assignedRepairTechnician]);

  useEffect(() => {
    if (assignedWarehouseStaff) {
      setSelectedWarehouseStaffId(String(assignedWarehouseStaff.userId));
    }
  }, [assignedWarehouseStaff]);

  useEffect(() => {
    if (
      requiresWarehousePicking &&
      hasUsedUnrepaired &&
      warehouseStaffMembers.length === 1 &&
      !selectedWarehouseStaffId
    ) {
      setSelectedWarehouseStaffId(String(warehouseStaffMembers[0].userId));
    }
  }, [
    requiresWarehousePicking,
    hasUsedUnrepaired,
    warehouseStaffMembers,
    selectedWarehouseStaffId,
  ]);

  const findSaleStaffForDetail = async () => {
    let saleStaffId = null;
    let saleStaffUsername = null;
    let saleStaffFullName = null;

    // Ưu tiên 1: Lấy từ OrderHandover liên kết
    try {
      const handovers = [];
      const linkedHandover = Array.isArray(handovers)
        ? handovers.find(
            (h) =>
              Number(h.outboundOrderId) === Number(detail?.outboundOrderId) ||
              (h.outboundOrderCode && h.outboundOrderCode === detail?.orderCode),
          )
        : null;

      if (linkedHandover?.saleStaffId) {
        saleStaffId = linkedHandover.saleStaffId;
        saleStaffFullName = linkedHandover.saleStaffName;
        const matchedUser = allUsers.find((u) => Number(u.userId) === Number(saleStaffId));
        saleStaffUsername = matchedUser?.username || null;
      }
    } catch (e) {
      console.warn('Lỗi tìm đơn bàn giao liên kết:', e);
    }

    // Ưu tiên 2: Kiểm tra nếu detail.createdBy thuộc role SALE
    if (!saleStaffId && detail?.createdBy) {
      const matchedCreator = allUsers.find((u) => Number(u.userId) === Number(detail.createdBy));
      if (
        matchedCreator &&
        (matchedCreator.roleCode === 'SALE_STAFF' || matchedCreator.roleCode === 'SALE')
      ) {
        saleStaffId = matchedCreator.userId;
        saleStaffUsername = matchedCreator.username;
        saleStaffFullName = matchedCreator.fullName;
      }
    }

    return { saleStaffId, saleStaffUsername, saleStaffFullName };
  };

  const handleApproveAndAssign = async (staffIdToAssign) => {
    const targetStaffId = staffIdToAssign || selectedStaffId;
    if (!targetStaffId) {
      setError(
        hasUsedUnrepaired
          ? 'Vui lòng chọn Kỹ thuật viên (Repair Technician) phụ trách kiểm tra chất lượng và sửa chữa.'
          : 'Vui lòng chọn Nhân viên kho (Warehouse Staff) phụ trách nhặt hàng.',
      );
      return;
    }
    if (hasUsedUnrepaired && requiresWarehousePicking && !selectedWarehouseStaffId) {
      setError(
        'Vui lòng chọn thêm Nhân viên kho (Warehouse Staff) phụ trách nhặt phụ kiện, đàn mới hoặc đàn thanh lý.',
      );
      return;
    }
    setUpdating(true);
    setError('');
    setSuccessMsg('');
    try {
      const primaryAssigneeId =
        hasUsedUnrepaired && requiresWarehousePicking
          ? Number(selectedWarehouseStaffId)
          : Number(targetStaffId);
      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: 'Assigned',
        assignedTo: primaryAssigneeId,
        technicianId: hasUsedUnrepaired ? Number(targetStaffId) : null,
        instrumentIds: (detail.items || [])
          .filter((i) => !i.removedFromHandover)
          .map((i) => i.instrumentId),
      });

      // Sau khi Manager phân công đủ nhân sự, cả Sale và Manager đều nhìn thấy
      // đơn ở trạng thái Đang soạn hàng.
      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: 'Picking',
        assignedTo: primaryAssigneeId,
        technicianId: hasUsedUnrepaired ? Number(targetStaffId) : null,
      });

      const staff = allUsers.find((u) => Number(u.userId) === Number(targetStaffId));
      const staffRole = (staff?.roleCode || staff?.role || '').trim().toUpperCase();
      const isTech = ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(staffRole);
      const warehouseStaff = allUsers.find(
        (u) => Number(u.userId) === Number(selectedWarehouseStaffId),
      );
      const currentUser = getCurrentUser();

      // 1. Gửi thông báo đến Repair Technician (hoặc Staff) được phân công
      try {
        notificationService.add({
          dedupKey: `outbound_assigned_${detail.outboundOrderId}_${staff?.userId || Number(targetStaffId)}_${detail.updatedAt || ''}`,
          type: 'OUTBOUND_ORDER_ASSIGNED',
          role: isTech ? 'REPAIR_TECHNICIAN' : 'WAREHOUSE_STAFF',
          targetUserId: staff?.userId || Number(targetStaffId),
          targetUsername: staff?.username || null,
          title: isTech ? 'Nhiệm vụ kiểm định & xuất đàn mới' : 'Nhiệm vụ soạn hàng xuất kho mới',
          desc: `Bạn được phân công phụ trách đơn xuất kho #${detail.orderCode} (${detail.items?.length || 0} sản phẩm). Vui lòng kiểm tra và xử lý.`,
          time: 'Vừa xong',
          data: {
            outboundOrderId: detail.outboundOrderId,
            orderCode: detail.orderCode,
            assignedTo: Number(targetStaffId),
            assignedStaffName: staff?.fullName || staff?.username,
            itemCount: detail.items?.length || 0,
            assignmentScope: isTech ? 'REPAIR_AND_INSPECTION' : 'WAREHOUSE_PICKING',
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo phân công cho kỹ thuật viên:', notifErr);
      }

      if (warehouseStaff && Number(warehouseStaff.userId) !== Number(targetStaffId)) {
        try {
          notificationService.add({
            dedupKey: `outbound_warehouse_assigned_${detail.outboundOrderId}_${warehouseStaff.userId}_${detail.updatedAt || ''}`,
            type: 'OUTBOUND_ORDER_ASSIGNED',
            role: 'WAREHOUSE_STAFF',
            targetUserId: warehouseStaff.userId,
            targetUsername: warehouseStaff.username || null,
            title: 'Nhiệm vụ nhặt hàng xuất kho mới',
            desc: `Bạn được phân công nhặt phụ kiện, đàn mới hoặc đàn thanh lý cho đơn xuất kho #${detail.orderCode}.`,
            time: 'Vừa xong',
            data: {
              outboundOrderId: detail.outboundOrderId,
              orderCode: detail.orderCode,
              assignedTo: warehouseStaff.userId,
              assignmentScope: 'WAREHOUSE_PICKING',
            },
          });
        } catch (notifErr) {
          console.warn('Không thể gửi nhiệm vụ nhặt hàng cho nhân viên kho:', notifErr);
        }
      }

      // 2. Tìm Sale Staff đã tạo đơn bàn giao và gửi thông báo đã duyệt
      try {
        const saleInfo = await findSaleStaffForDetail();

        if (saleInfo.saleStaffId) {
          notificationService.add({
            dedupKey: `order_handover_approved_${detail.outboundOrderId}_${detail.updatedAt || ''}`,
            type: 'OUTBOUND_ORDER_APPROVED',
            role: 'SALE_STAFF',
            targetUserId: saleInfo.saleStaffId,
            targetUsername: saleInfo.saleStaffUsername || null,
            title: 'Đơn xuất kho đã được duyệt',
            desc: `Đơn xuất kho #${detail.orderCode} (${detail.items?.length || 0} sản phẩm) đã được Owner phê duyệt và phân công cho ${staff?.fullName || 'kỹ thuật viên phụ trách'}.`,
            time: 'Vừa xong',
            data: {
              outboundOrderId: detail.outboundOrderId,
              orderCode: detail.orderCode,
              approvedBy: currentUser?.fullName || currentUser?.username || 'Owner',
              assignedStaffName: staff?.fullName || staff?.username,
              saleStaffName: saleInfo.saleStaffFullName || null,
              itemCount: detail.items?.length || 0,
            },
          });
        }
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo duyệt đơn cho Sale Staff:', notifErr);
      }

      setSuccessMsg(
        `Đã phân công cho ${staff?.fullName || staff?.username || 'nhân viên'}${warehouseStaff ? ` và ${warehouseStaff.fullName || warehouseStaff.username}` : ''} phụ trách soạn hàng.`,
      );
      setShowApproveModal(false);
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể duyệt và phân công đơn xuất kho.'));
    } finally {
      setUpdating(false);
    }
  };

  const updateOrderStatus = async (newStatus) => {
    if (!detail) {
      return;
    }
    setUpdating(true);
    setError('');
    setSuccessMsg('');

    try {
      const currentUser = getCurrentUser();
      const currentUserId = currentUser?.userId ? Number(currentUser.userId) : null;

      const updatedOrder = await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: newStatus,
        items: buildItemsPayload(),
        accessoryItems: accessoryItems
          .filter((item) => !isRemovedAccessory(item))
          .map((item, index) => {
            const key = accessoryInspectionKey(item, index);
            const inspection = accessoryInspections[key] || {};
            return {
              orderHandoverItemId: Number(item.orderHandoverItemId),
              status: inspection.status || null,
              availableQuantity:
                inspection.status === 'missing'
                  ? Number(inspection.availableQuantity)
                  : Number(item.quantity || 1),
              notes: inspection.reason?.trim() || null,
            };
          })
          .filter(
            (item) => Number.isFinite(item.orderHandoverItemId) && item.orderHandoverItemId > 0,
          ),
        assignedTo: detail.assignedTo || currentUserId,
      });
      const effectiveNewStatus = updatedOrder?.status || newStatus;

      // Gửi thông báo đến các bên liên quan tùy theo trạng thái thay đổi
      try {
        const actorName = currentUser?.fullName || currentUser?.username || 'Nhân viên';
        const staffRole = hasUsedUnrepaired ? 'REPAIR_TECHNICIAN' : 'WAREHOUSE_STAFF';

        // Owner notification must not depend on resolving the linked Sale Staff.
        if (newStatus === 'Inspected' && effectiveNewStatus === 'Inspected') {
          notificationService.add({
            dedupKey: `outbound_inspected_owner_${detail.outboundOrderId}_${Date.now()}`,
            type: 'OUTBOUND_ORDER_INSPECTED',
            role: 'OWNER',
            title: 'Kết quả soạn hàng xuất kho mới',
            desc: `${actorName} đã hoàn tất soạn hàng cho đơn #${detail.orderCode} (${hasIssues ? `Có sự cố: ${missingCount + accessoryMissingQuantity} sản phẩm thiếu, ${damagedCount} hỏng` : 'Toàn bộ đạt yêu cầu'}). Vui lòng xem xét duyệt xuất kho.`,
            time: 'Vừa xong',
            data: {
              outboundOrderId: detail.outboundOrderId,
              orderCode: detail.orderCode,
              actorName,
              hasIssues,
            },
          });
        }

        const saleInfo = await findSaleStaffForDetail().catch(() => ({}));

        if (newStatus === 'Picking') {
          // 1. KTV/NV bắt đầu soạn hàng -> Báo cho Owner
          notificationService.add({
            type: 'OUTBOUND_ORDER_PICKING',
            role: 'OWNER',
            title: 'Bắt đầu soạn hàng xuất kho',
            desc: `${actorName} đã bắt đầu soạn hàng cho đơn xuất kho #${detail.orderCode} (${detail.items?.length || 0} sản phẩm).`,
            time: 'Vừa xong',
            data: {
              outboundOrderId: detail.outboundOrderId,
              orderCode: detail.orderCode,
              actorName,
            },
          });

          // 2. Báo cho Sale Staff (người tạo đơn bàn giao)
          if (saleInfo.saleStaffId) {
            notificationService.add({
              type: 'OUTBOUND_ORDER_PICKING',
              role: 'SALE_STAFF',
              targetUserId: saleInfo.saleStaffId,
              targetUsername: saleInfo.saleStaffUsername,
              title: 'Đang soạn hàng cho đơn xuất kho',
              desc: `Đơn xuất kho #${detail.orderCode} liên kết đơn xuất hàng đang được ${actorName} tiến hành soạn hàng.`,
              time: 'Vừa xong',
              data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
            });
          }
        } else if (newStatus === 'Inspected' && effectiveNewStatus === 'Inspected') {
          const saleNotification = buildSalePickingCompletedNotification({
            ...detail,
            ...updatedOrder,
            status: effectiveNewStatus,
            createdBy: detail.createdBy || saleInfo.saleStaffId,
          });
          if (saleNotification) {
            notificationService.add(saleNotification);
          }
        } else if (newStatus === 'Completed') {
          // 1. Owner duyệt xuất kho hoàn tất -> Báo cho Sale Staff
          if (saleInfo.saleStaffId) {
            notificationService.add({
              type: 'OUTBOUND_ORDER_COMPLETED',
              role: 'SALE_STAFF',
              targetUserId: saleInfo.saleStaffId,
              targetUsername: saleInfo.saleStaffUsername,
              title: 'Đơn xuất kho đã xuất kho thành công',
              desc: `Đơn xuất kho #${detail.orderCode} đã được Owner phê duyệt xuất kho hoàn tất. Sẵn sàng bàn giao cho khách hàng.`,
              time: 'Vừa xong',
              data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
            });
          }

          // 2. Báo cho KTV / Nhân viên kho phụ trách
          if (detail.assignedTo) {
            notificationService.add({
              type: 'OUTBOUND_ORDER_COMPLETED',
              role: staffRole,
              targetUserId: detail.assignedTo,
              targetUsername: detail.assignedStaffName,
              title: 'Đơn xuất kho đã hoàn tất',
              desc: `Đơn xuất kho #${detail.orderCode} bạn phụ trách đã được Owner phê duyệt xuất kho thành công.`,
              time: 'Vừa xong',
              data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
            });
          }
        } else if (newStatus === 'Cancelled') {
          // 1. Owner hủy đơn -> Báo cho Sale Staff
          if (saleInfo.saleStaffId) {
            notificationService.add({
              type: 'OUTBOUND_ORDER_CANCELLED',
              role: 'SALE_STAFF',
              targetUserId: saleInfo.saleStaffId,
              targetUsername: saleInfo.saleStaffUsername,
              title: 'Đơn xuất kho đã bị hủy',
              desc: `Đơn xuất kho #${detail.orderCode} đã bị hủy bởi Owner. Toàn bộ nhạc cụ đã hoàn lại kho.`,
              time: 'Vừa xong',
              data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
            });
          }

          // 2. Báo cho nhân viên phụ trách
          if (detail.assignedTo) {
            notificationService.add({
              type: 'OUTBOUND_ORDER_CANCELLED',
              role: staffRole,
              targetUserId: detail.assignedTo,
              targetUsername: detail.assignedStaffName,
              title: 'Đơn xuất kho đã bị hủy',
              desc: `Đơn xuất kho #${detail.orderCode} bạn phụ trách đã bị hủy bởi Owner.`,
              time: 'Vừa xong',
              data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
            });
          }

          const assignedTechnicianIds = [
            ...new Set(
              (detail.items || [])
                .map((item) => Number(item.repairTechnicianId))
                .filter((id) => Number.isFinite(id) && id > 0),
            ),
          ];
          assignedTechnicianIds.forEach((technicianId) => {
            const technician = allUsers.find(
              (userItem) => Number(userItem.userId) === technicianId,
            );
            notificationService.add({
              dedupKey: `outbound_cancelled_repair_${detail.outboundOrderId}_${technicianId}`,
              type: 'OUTBOUND_ORDER_CANCELLED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: technicianId,
              targetUsername: technician?.username || null,
              title: 'Nhiệm vụ kiểm định đã bị hủy',
              desc: `Owner đã hủy đơn xuất kho #${detail.orderCode}. Các nhiệm vụ kiểm định liên quan đã được hủy tự động.`,
              time: 'Vừa xong',
              data: {
                outboundOrderId: detail.outboundOrderId,
                orderCode: detail.orderCode,
                repairOrderIds: (detail.items || [])
                  .filter((item) => Number(item.repairTechnicianId) === technicianId)
                  .map((item) => item.repairOrderId)
                  .filter(Boolean),
              },
            });
          });
        }
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo cập nhật trạng thái đơn xuất kho:', notifErr);
      }

      setSuccessMsg(
        newStatus === 'Completed'
          ? hasIssues
            ? 'Đã xuất các sản phẩm Đủ. Hàng hỏng chuyển thành Đàn cũ / Chờ sửa chữa và ở lại kho; hàng thiếu chuyển sang Bị mất.'
            : 'Đã duyệt đơn xuất hàng. Các sản phẩm Đủ đã chuyển sang Đang xuất.'
          : newStatus === 'Inspected'
            ? effectiveNewStatus === 'Inspected'
              ? 'Đã gửi kết quả soạn hàng. Tất cả sản phẩm đã được soạn xong.'
              : 'Đã lưu kết quả kiểm hàng. Đơn vẫn đang soạn hàng vì còn sản phẩm chờ kiểm định hoặc chưa kiểm tra.'
            : newStatus === 'Picking'
              ? 'Đã chuyển trạng thái sang Đang soạn hàng.'
              : newStatus === 'Cancelled'
                ? 'Đơn xuất hàng đã được hủy bỏ. Toàn bộ nhạc cụ đã được hoàn trả lại kho (Available).'
                : 'Cập nhật trạng thái phiếu xuất thành công.',
      );
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể cập nhật phiếu xuất kho.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleStartPicking = () => {
    updateOrderStatus('Picking');
  };

  const handleConfirmRestock = async () => {
    if (!detail?.outboundOrderId || updating) {
      return;
    }
    setUpdating(true);
    setError('');
    try {
      await outboundOrderService.confirmRestock(detail.outboundOrderId);
      notificationService.add({
        type: 'OUTBOUND_RESTOCK_COMPLETED',
        role: 'OWNER',
        title: 'Đã xếp lại đàn vào kho',
        desc: `Warehouse Staff đã xác nhận xếp lại các sản phẩm đã soạn của phiếu ${detail.orderCode} về vị trí cũ.`,
        data: { outboundOrderId: detail.outboundOrderId },
      });
      setSuccessMsg('Đã xác nhận xếp lại sản phẩm về vị trí cũ.');
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể xác nhận xếp lại kho.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleSendPickingResults = async () => {
    const unrepairedItems = (detail?.items || []).filter((item) => {
      const status = itemInspections[item.outboundOrderItemId]?.status || '';
      return item.repairStatus && (!status || status.startsWith('repair_'));
    });
    if (!isWarehouseAccount && unrepairedItems.length > 0) {
      const serials = unrepairedItems
        .map((i) => i.serialNumber || i.inventoryNumber || `#${i.instrumentId}`)
        .join(', ');
      setError(
        `Không thể gửi kết quả: Các đàn cũ sau chưa hoàn tất sửa chữa & kiểm định: ${serials}. Vui lòng xử lý hoàn tất tại Quản lý sửa chữa trước khi gửi.`,
      );
      return;
    }

    const invalidAccessoryQuantity = accessoryItems.find((item, index) => {
      const key = accessoryInspectionKey(item, index);
      const inspection = accessoryInspections[key];
      if (inspection?.status !== 'missing') {
        return false;
      }
      const available = Number(inspection.availableQuantity);
      const required = Number(item.quantity || 1);
      return (
        inspection.availableQuantity === '' ||
        !Number.isInteger(available) ||
        available < 0 ||
        available >= required
      );
    });
    if (invalidAccessoryQuantity) {
      setError(
        `Phụ kiện ${invalidAccessoryQuantity.accessoryName || invalidAccessoryQuantity.accessoryCode || ''}: số lượng đang có phải là số nguyên từ 0 đến nhỏ hơn số lượng yêu cầu.`,
      );
      return;
    }

    if (uninspectedCount > 0 || accessoryUninspectedCount > 0) {
      setError(
        `Vui lòng chọn trạng thái kiểm hàng cho ${uninspectedCount} nhạc cụ và ${accessoryUninspectedCount} phụ kiện còn lại trước khi gửi kết quả.`,
      );
      return;
    } else {
      const summaryMsg =
        hasIssues || accessoryMissingCount > 0
          ? `Phát hiện có sự cố sai lệch thực tế (${missingCount + accessoryMissingQuantity} sản phẩm thiếu/mất, ${damagedCount} hư hỏng). Bạn có chắc chắn muốn gửi kết quả soạn hàng đến Quản lý?`
          : `Xác nhận gửi kết quả soạn hàng cho phiếu ${detail?.orderCode}? Báo cáo kiểm hàng đầy đủ sẽ được gửi đến Quản lý để duyệt xuất kho.`;
      const confirmed = await modal.confirm({
        title:
          hasIssues || accessoryMissingCount > 0
            ? 'Cảnh báo sai lệch kiểm hàng'
            : 'Gửi kết quả soạn hàng',
        message: summaryMsg,
        variant: hasIssues || accessoryMissingCount > 0 ? 'warning' : 'primary',
        confirmText: 'Gửi kết quả',
      });
      if (!confirmed) {
        return;
      }
    }

    const reportTimestamp = new Intl.DateTimeFormat('vi-VN', {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(new Date());
    const reportNote = `\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - ${reportTimestamp}]: Nhân viên kho đã hoàn tất soạn hàng. ${hasIssues || accessoryMissingCount > 0 ? `Phát hiện sự cố: ${missingCount + accessoryMissingQuantity} sản phẩm thiếu/mất, ${damagedCount} hư hỏng.` : 'Toàn bộ nhạc cụ và phụ kiện đều đạt yêu cầu.'}`;

    updateOrderStatus('Inspected', reportNote);
  };

  const handleApproveOutbound = async () => {
    if (!canApprove) {
      return setError('Cần kiểm tra đầy đủ và có ít nhất 1 sản phẩm Đủ mới được duyệt xuất hàng.');
    }
    const confirmed = await modal.confirm({
      title: 'Duyệt xuất kho',
      message: `Xác nhận duyệt đơn ${detail?.orderCode} và xuất ${passCount} sản phẩm Đủ?`,
      confirmText: 'Duyệt xuất kho',
      variant: 'primary',
    });
    if (!confirmed) {
      return;
    }
    updateOrderStatus('Completed');
  };

  const handleApproveWithIssues = async () => {
    if (!canApprove) {
      return setError('Cần kiểm tra đầy đủ và có ít nhất 1 sản phẩm Đủ mới được duyệt xuất hàng.');
    }
    const confirmMsg =
      `Quản lý xác nhận duyệt xuất hàng theo thực tế cho phiếu ${detail?.orderCode}?\n\n` +
      `- ${missingCount} sản phẩm thiếu/mất: sẽ chuyển trạng thái sang "Bị mất" (Lost) và không tính là sản phẩm xuất kho.\n` +
      `- ${damagedCount} sản phẩm hư hỏng: chuyển thành "Đàn cũ / Chờ sửa chữa", giữ lại trong kho và không xuất kho.\n` +
      `- ${passCount} sản phẩm đạt: xuất kho bình thường.\n\n` +
      `Bạn có chắc chắn muốn duyệt xuất hàng theo thực tế này?`;

    const confirmed = await modal.confirm({
      title: 'Duyệt xuất kho có sai lệch',
      message: confirmMsg,
      confirmText: 'Xác nhận duyệt',
      variant: 'warning',
    });
    if (!confirmed) {
      return;
    }
    updateOrderStatus('Completed');
  };

  const handleCancelOutbound = async () => {
    const confirmed = await modal.confirm({
      title: 'Hủy bỏ đơn xuất hàng',
      message: `Bạn có chắc chắn muốn hủy bỏ đơn xuất hàng ${detail?.orderCode}? Toàn bộ nhạc cụ đang giữ (Reserved) sẽ được hoàn trả lại kho (Available).`,
      confirmText: 'Hủy đơn xuất',
      variant: 'danger',
    });
    if (!confirmed) {
      return;
    }
    updateOrderStatus('Cancelled', '\n[QUYẾT ĐỊNH: ĐÃ HỦY BỎ ĐƠN XUẤT HÀNG]');
  };

  const handleOpenSwapModal = async (item) => {
    setSwapTargetItem(item);
    setSelectedReplacementId(null);
    setSwapError('');
    setAvailableInstruments([]);
    setShowSwapModal(true);
    setLoadingInstruments(true);
    try {
      const groups = await businessGet('business-inventory/instrument-groups');
      const data = {
        items: groups.flatMap((g) =>
          g.instruments.map((i) => ({
            ...i,
            condition: g.condition,
            modelId: g.modelId,
            modelName: g.modelName,
            receivedDate: i.receivedAt,
          })),
        ),
      };
      const currentIds = new Set(
        (detail?.allItems || detail?.items || []).map((i) => i.instrumentId),
      );
      const availableList = (data.items || []).filter(
        (inst) => !currentIds.has(inst.instrumentId) && isSuitableReplacement(inst, item),
      );
      setAvailableInstruments(
        availableList.sort(
          (a, b) =>
            new Date(a.receivedDate) - new Date(b.receivedDate) ||
            Number(a.instrumentId) - Number(b.instrumentId),
        ),
      );
    } catch (err) {
      setSwapError(apiErrorMessage(err, 'Không thể tải danh sách nhạc cụ phù hợp để đổi.'));
    } finally {
      setLoadingInstruments(false);
    }
  };

  const handleConfirmSwap = async () => {
    if (!selectedReplacementId || !swapTargetItem) {
      return;
    }
    setUpdating(true);
    setSwapError('');
    setError('');
    setSuccessMsg('');
    try {
      const targetInspection = itemInspections[swapTargetItem.outboundOrderItemId];
      const targetReason =
        targetInspection?.reason ||
        (targetInspection?.status === 'missing'
          ? 'Sản phẩm còn thiếu / bị mất khi kiểm kho'
          : 'Sản phẩm bị hư hỏng / trầy xước khi kiểm kho');

      await outboundOrderService.swapItem(detail.outboundOrderId, {
        targetItemId: swapTargetItem.outboundOrderItemId,
        replacementInstrumentId: selectedReplacementId,
        reason: targetReason,
      });

      const newInstrument = availableInstruments.find(
        (i) => i.instrumentId === selectedReplacementId,
      );
      const originalOutcome = targetInspection?.status === 'missing' ? 'Bị mất' : 'Chờ sửa chữa';
      setSuccessMsg(
        `Đã đổi thành công sang nhạc cụ ${newInstrument?.serialNumber || 'Chưa có serial'}! Cây đàn được thay thế đã chuyển sang ${originalOutcome}.`,
      );

      // Gửi thông báo đổi đàn cho Nhân viên phụ trách và Sale Staff
      try {
        const oldSerial = swapTargetItem.serialNumber || `#${swapTargetItem.instrumentId}`;
        const newSerial = newInstrument?.serialNumber || `#${newInstrument?.instrumentId}`;
        const saleInfo = await findSaleStaffForDetail();
        const staffRole = hasUsedUnrepaired ? 'REPAIR_TECHNICIAN' : 'WAREHOUSE_STAFF';

        if (detail.assignedTo) {
          notificationService.add({
            type: 'OUTBOUND_ORDER_SWAPPED',
            role: staffRole,
            targetUserId: detail.assignedTo,
            targetUsername: detail.assignedStaffName,
            title: 'Đổi nhạc cụ thay thế trong đơn xuất kho',
            desc: `Đơn xuất kho #${detail.orderCode} vừa được Owner đổi đàn sự cố [${oldSerial}] sang đàn mới [${newSerial}]. Vui lòng kiểm tra lại.`,
            time: 'Vừa xong',
            data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
          });
        }

        if (saleInfo.saleStaffId) {
          notificationService.add({
            type: 'OUTBOUND_ORDER_SWAPPED',
            role: 'SALE_STAFF',
            targetUserId: saleInfo.saleStaffId,
            targetUsername: saleInfo.saleStaffUsername,
            title: 'Đổi đàn thay thế cho đơn xuất kho',
            desc: `Đơn xuất kho #${detail.orderCode} đã được Owner đổi sang đàn thay thế [${newSerial}].`,
            time: 'Vừa xong',
            data: { outboundOrderId: detail.outboundOrderId, orderCode: detail.orderCode },
          });
        }
      } catch (swapNotifErr) {
        console.warn('Lỗi gửi thông báo đổi đàn:', swapNotifErr);
      }

      setShowSwapModal(false);
      setSwapTargetItem(null);
      await load();
    } catch (cause) {
      setSwapError(apiErrorMessage(cause, 'Không thể thay thế nhạc cụ.'));
    } finally {
      setUpdating(false);
    }
  };

  const renderSubBranches = (historyList, depth = 1) => {
    if (!historyList || historyList.length === 0) {
      return null;
    }
    return historyList.map((child, cIdx) => (
      <Fragment key={child.outboundOrderItemId || `sub-${depth}-${cIdx}`}>
        <tr
          className="outbound-branch-row"
          role="row"
        >
          <td
            role="cell"
            className="outbound-branch-cell-indicator"
            style={{ textAlign: 'right', color: '#7c3aed', fontWeight: 'bold' }}
          >
            <span style={{ display: 'inline-block', marginLeft: `${(depth - 1) * 16}px` }}>
              └──
            </span>
          </td>
          <td
            role="cell"
            colSpan={(hasReturnOrder ? 9 : 8) - (showPurchasePrice ? 0 : 1)}
            className="outbound-branch-content-cell"
          >
            <div className="outbound-branch-banner">
              <div className="outbound-branch-header">
                <span className="outbound-branch-tag">
                  Nhánh con {depth} (n{depth > 1 ? `+${depth - 1}` : ''}) · Đã đổi thay thế
                </span>
                <span className="outbound-branch-serial">
                  Serial: <strong className="outbound-serial">
                    {child.serialNumber || 'Chưa có serial'}
                  </strong>
                </span>
                {renderCondition(child.condition, child.instrumentStatus)}
                <span className="outbound-branch-loc">
                  {getLocationName(child.fromLocationId, child.condition)}
                </span>
              </div>
              <div className="outbound-branch-detail">
                <span
                  className={`outbound-branch-status-badge ${child.status === 'missing' ? 'missing' : 'damaged'}`}
                >
                  {child.status === 'missing' ? '❌ Bị mất / Còn thiếu' : '⚠ Hư hỏng / Trầy xước'}
                </span>
                <span className="outbound-branch-reason">
                  <strong>Lý do sự cố:</strong> {child.notes || 'Đã ghi nhận sự cố khi kiểm hàng'}
                </span>
              </div>
            </div>
          </td>
        </tr>
        {child.replacementHistory &&
          child.replacementHistory.length > 0 &&
          renderSubBranches(child.replacementHistory, depth + 1)}
      </Fragment>
    ));
  };

  const focusReplacementInstrument = (itemId) => {
    window.clearTimeout(replacementHighlightTimer.current);
    setHighlightedMissingId(null);
    setHighlightedReplacementId(Number(itemId));
    window.requestAnimationFrame(() =>
      document
        .getElementById(`outbound-item-${itemId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
    replacementHighlightTimer.current = window.setTimeout(
      () => setHighlightedReplacementId(null),
      2000,
    );
  };

  const focusMissingInstrument = (itemId) => {
    window.clearTimeout(replacementHighlightTimer.current);
    setHighlightedReplacementId(null);
    setHighlightedMissingId(Number(itemId));
    window.requestAnimationFrame(() =>
      document
        .getElementById(`missing-outbound-item-${itemId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
    );
    replacementHighlightTimer.current = window.setTimeout(
      () => setHighlightedMissingId(null),
      2000,
    );
  };

  const formatStatus = (status) => {
    const config = STATUS_MAP[status] || { label: status, class: 'default' };
    return <span className={`outbound-status ${config.class}`}>{config.label}</span>;
  };
  const renderReturnStatus = (status) =>
    status === 'NotReturned' ? '—' : formatStatus('Returned');

  const pickingStatusLabel = isWarehouseAccount ? 'Trạng thái nhặt hàng' : 'Trạng thái kiểm hàng';
  const inspectionColumn = isPickingMode ? pickingStatusLabel : 'Kết quả soạn hàng';
  const noteColumn = isPickingMode ? 'Ghi lý do / Ghi chú kiểm hàng' : 'Ghi chú / Sự cố';

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <div
          className={`outbound-content outbound-detail-content${isPickingMode && isWarehouseAccount ? ' outbound-staff-picking' : ''}`}
        >
          {isPickingMode ? (
            <button
              type="button"
              className="outbound-back back-action-button"
              onClick={() => navigate('/outbound-orders?tab=tasks')}
            >
              <ArrowLeft size={17} /> Quay lại
            </button>
          ) : (
            <button
              type="button"
              className="outbound-back back-action-button"
              onClick={() => navigate('/outbound-orders?tab=orders')}
            >
              <ArrowLeft size={17} /> Quay lại
            </button>
          )}

          <div className="outbound-detail-hero">
            <header className="outbound-heading outbound-detail-heading">
              <div>
                <span className="outbound-eyebrow">
                  {isPickingMode ? (
                    <>
                      <ClipboardList size={16} /> Kiểm kê & Soạn hàng xuất
                    </>
                  ) : (
                    <>
                      <Truck size={16} /> Quản lý xuất kho
                    </>
                  )}
                </span>
                <h1>{isPickingMode ? 'Soạn hàng xuất kho' : 'Chi tiết phiếu xuất'}</h1>
                <div className="outbound-detail-heading-meta">
                  <span className="outbound-detail-order-code">
                    {detail?.orderCode || 'Đang tải mã phiếu...'}
                  </span>
                  {detail && formatStatus(detail.returnStatus || detail.status)}
                  {detail && (
                    <span className="outbound-detail-product-count">
                      {detail.items?.length || 0} đàn · {accessoryQuantity} phụ kiện
                  </span>
                  )}
                </div>
              </div>
              <div className="outbound-heading-actions">
                {/* Thao tác cho Warehouse Staff / Repair Technician khi nhặt hàng */}
                {isPickingMode && isWarehouseAccount && hasPendingRestock && (
                  <button
                    type="button"
                    className="outbound-button primary"
                    onClick={handleConfirmRestock}
                    disabled={updating}
                  >
                    <RefreshCw size={18} /> Xác nhận xếp lại vào kho
                </button>
                )}
                {isPickingMode &&
                  detail &&
                  (detail.status === 'Draft' || detail.status === 'Assigned') && (
                    <button
                      type="button"
                      className="outbound-button primary"
                      onClick={handleStartPicking}
                      disabled={updating || uninspectedCount > 0}
                      title={
                        uninspectedCount > 0
                          ? `Còn ${uninspectedCount} đàn đang kiểm định`
                          : undefined
                      }
                    >
                      <PackageCheck size={18} /> Bắt đầu soạn hàng
                </button>
                  )}

                {isPickingMode && detail && ['Picking', 'Inspected'].includes(detail.status) && (
                  <button
                    type="button"
                    className="outbound-button primary outbound-btn-success"
                    onClick={handleSendPickingResults}
                    disabled={updating || !hasUnsubmittedWarehouseItems}
                    title={
                      !hasUnsubmittedWarehouseItems
                        ? 'Tất cả sản phẩm hiện tại đã được gửi kết quả. Nút sẽ bật lại khi có sản phẩm mới.'
                        : undefined
                    }
                  >
                    <Send size={18} /> Gửi kết quả soạn hàng
                </button>
                )}
              </div>
            </header>
          </div>

          {error && (
            <div
              className="outbound-alert"
              role="alert"
            >
              {error}
            </div>
          )}
          {successMsg && (
            <div
              className="outbound-alert outbound-alert-success"
              role="alert"
            >
              {successMsg.replace(/^Đã duyệt đơn xuất kho thành công!\s*/u, '')}
            </div>
          )}

          {detail && canAssignOrderStaff && canManage && (
            <div className="outbound-inspection-banner warning outbound-assignment-banner">
              <div className="outbound-assignment-message">
                <AlertCircle
                  size={24}
                  aria-hidden="true"
                />
                <h4>
                  {isInitialAssignment
                    ? 'Đơn xuất kho từ Sale Staff đang chờ Owner phân công soạn hàng'
                    : 'Đơn có hàng bổ sung chưa chuẩn bị — phân công nhân sự xử lý phần còn lại'}
                </h4>
              </div>

              <div className="outbound-assignment-controls">
                <div className="outbound-assignment-field">
                  <label htmlFor="outbound-assignment-staff">Phân công {assignmentRole.toLowerCase()}:</label>
                  <MobileSelect
                    id="outbound-assignment-staff"
                    label={assignmentRole}
                    value={selectedStaffId}
                    onChange={setSelectedStaffId}
                    options={staffOptions}
                  />
                </div>

                {hasUsedUnrepaired && requiresWarehousePicking && (
                  <div
                    className="outbound-assignment-field"
                    title={
                      warehouseAssignmentLocked
                        ? 'Nhân viên kho đã được phân công trước đó.'
                        : undefined
                    }
                  >
                    <label htmlFor="outbound-assignment-warehouse">Nhân viên kho:</label>
                    <MobileSelect
                      id="outbound-assignment-warehouse"
                      label="Nhân viên kho"
                      value={selectedWarehouseStaffId}
                      onChange={setSelectedWarehouseStaffId}
                      disabled={warehouseAssignmentLocked}
                      options={warehouseStaffOptions}
                    />
                  </div>
                )}

                <button
                  type="button"
                  className="outbound-button primary outbound-btn-success"
                  style={{ padding: '8px 16px', fontSize: '13px' }}
                  onClick={() => handleApproveAndAssign(selectedStaffId)}
                  disabled={
                    updating ||
                    !selectedStaffId ||
                    (hasUsedUnrepaired && requiresWarehousePicking && !selectedWarehouseStaffId)
                  }
                >
                  <CheckCircle2 size={16} /> {isInitialAssignment ? 'Phân công' : 'Phân công hàng bổ sung'}
                </button>
              </div>
            </div>
          )}

          {loading && (
            <section className="outbound-detail-page-card outbound-detail-state">
              <UnifiedLoading message="Đang tải chi tiết đơn xuất kho..." />
            </section>
          )}

          {!loading && detail && (
            <>
              {isWarehouseAccount &&
                ['Returning', 'Returned', 'Failed', 'PartiallyReturned'].includes(
                  detail.status,
                ) && (
                  <section className="outbound-detail-page-card outbound-detail-return-task">
                    <h2>Nhiệm vụ cất hàng hoàn</h2>
                    <p>Kiểm tra kết quả sửa chữa, chọn vị trí và xác nhận cất hàng tại trang Cất hàng hoàn.</p>
                    <button
                      type="button"
                      className="outbound-button primary"
                      onClick={() =>
                        navigate(`/staff/return-storage?orderId=${detail.outboundOrderId}`)
                      }
                    >
                      <PackageCheck size={16} /> Mở nhiệm vụ cất hàng
                  </button>
                  </section>
                )}
              {!canManage && (
                <section className="outbound-detail-page-card">
                  <div className="outbound-detail-grid outbound-detail-summary">
                    <div>
                      <span>Mã phiếu xuất</span>
                      <strong>{detail.orderCode}</strong>
                    </div>
                    <div>
                      <span>Trạng thái</span>
                      <div>{formatStatus(detail.returnStatus || detail.status)}</div>
                    </div>
                    <div>
                      <span>Người tạo đơn</span>
                      <strong>{detail.createdByName || 'Chưa xác định'}</strong>
                    </div>
                    <div className="outbound-detail-staff">
                      <span>Nhân viên phụ trách</span>
                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: '6px',
                        }}
                      >
                        <strong className="outbound-staff-badge">
                          <User size={13} />
                        Nhân viên kho: {detail.assignedStaffName || 'Chưa phân công'}
                        </strong>
                        <strong className="outbound-staff-badge">
                          <Wrench size={13} />
                        Kỹ thuật viên: {getRepairTechnicianNames(detail).join(', ') ||
                            (hasUsedUnrepaired ? 'Chưa phân công' : '—')}
                        </strong>
                      </div>
                    </div>
                    <div>
                      <span>Ngày giao dự kiến</span>
                      <strong>
                        {formatCalendarDate(detail.expectedDeliveryDate, 'Chưa xác định')}
                      </strong>
                    </div>
                    <div>
                      <span>Ngày tạo đơn</span>
                      <strong>{formatDateTime(detail.createdAt)}</strong>
                    </div>
                    <div>
                      <span>Cập nhật lần cuối</span>
                      <strong>{formatDateTime(detail.updatedAt)}</strong>
                    </div>
                  </div>
                </section>
              )}

              {canManage && (
                <section
                  className="handover-info-sections"
                  aria-label="Thông tin khách hàng và giao hàng"
                >
                  {[
                    {
                      title: 'Thông tin khách hàng',
                      fields: [
                        ['Họ và tên', detail.customerName],
                        ['Số điện thoại', detail.customerPhone],
                        ['Email', detail.deliveryInfo?.recipientEmail],
                        ['MST / CCCD', detail.deliveryInfo?.taxOrCccd],
                        ['Công ty / Đơn vị mua hàng', detail.deliveryInfo?.companyName],
                        ['Số tài khoản', detail.paymentDetails?.customerBankAccountNumber],
                        ['Ngân hàng', detail.paymentDetails?.customerBankName],
                      ],
                    },
                    {
                      title: 'Thanh toán và giao hàng',
                      fields: [
                        [
                          'Phương thức thanh toán',
                          { Cash: 'Tiền mặt', BankTransfer: 'Chuyển khoản' }[
                            detail.paymentDetails?.paymentMethod
                          ] || detail.paymentDetails?.paymentMethod,
                        ],
                        [
                          'Thuế suất',
                          detail.paymentDetails?.taxRate == null
                            ? null
                            : `${detail.paymentDetails.taxRate}%`,
                        ],
                        [
                          'Tỷ lệ chiết khấu',
                          detail.paymentDetails?.discountRate == null
                            ? null
                            : `${detail.paymentDetails.discountRate}%`,
                        ],
                        ['Kênh bán hàng', detail.salesChannel],
                        [
                          'Ngày hẹn giao dự kiến',
                          detail.expectedDeliveryDate
                            ? formatCalendarDate(detail.expectedDeliveryDate, '__')
                            : null,
                        ],
                        ['Địa chỉ giao hàng', detail.deliveryAddress],
                        ['Ghi chú giao hàng', detail.deliveryInfo?.deliveryNotes],
                        ['Ghi chú nội bộ', detail.saleNotes],
                      ],
                    },
                    {
                      title: 'Thông tin đơn',
                      fields: [
                        ['Mã phiếu xuất', detail.orderCode],
                        [
                          'Trạng thái',
                          STATUS_MAP[detail.returnStatus || detail.status]?.label ||
                            detail.returnStatus ||
                            detail.status,
                        ],
                        ['Người tạo đơn', detail.createdByName],
                        ['Nhân viên kho', detail.assignedStaffName],
                        ['Kỹ thuật viên', getRepairTechnicianNames(detail).join(', ')],
                        [
                          'Ngày tạo đơn',
                          detail.createdAt ? formatDateTime(detail.createdAt) : null,
                        ],
                        [
                          'Cập nhật lần cuối',
                          detail.updatedAt ? formatDateTime(detail.updatedAt) : null,
                        ],
                      ],
                    },
                  ].map((section) => (
                    <section
                      className="handover-info-section"
                      key={section.title}
                    >
                      <h3>{section.title}</h3>
                      <dl className="handover-info-grid">
                        {section.fields.map(([label, value]) => (
                          <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value == null || String(value).trim() === '' ? '__' : value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  ))}
                </section>
              )}

              <section className="outbound-detail-page-card outbound-detail-items">
                <div className="outbound-detail-title">
                  <div>
                    {isPickingMode ? (
                      <>
                        <h2 id="outbound-detail-items-title">Bảng kiểm kê từng mặt hàng ({totalProductQuantity} sản phẩm)</h2>
                        <span style={{ fontSize: '12px', color: '#667085' }}>Kiểm tra thực tế kho</span>
                      </>
                    ) : (
                      <>
                        <h2 id="outbound-detail-items-title">Danh sách sản phẩm xuất kho ({totalProductQuantity} sản phẩm)</h2>
                        <span style={{ fontSize: '12px', color: '#667085' }}>
                          {detail.items?.length || 0} đàn · {accessoryQuantity} phụ kiện
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="outbound-table-wrap outbound-detail-table-wrap">
                  <table
                    className="outbound-table outbound-detail-responsive-table"
                    role="table"
                    aria-labelledby="outbound-detail-items-title"
                  >
                    <thead role="rowgroup">
                      <tr role="row">
                        <th
                          role="columnheader"
                          scope="col"
                          style={{ width: '50px' }}
                        >STT</th>
                        <th
                          role="columnheader"
                          scope="col"
                          className="outbound-serial-heading"
                        >Mã / Serial</th>
                        <th
                          role="columnheader"
                          scope="col"
                        >Tên sản phẩm</th>
                        <th
                          role="columnheader"
                          scope="col"
                          style={{ width: '90px', textAlign: 'center' }}
                        >Số lượng</th>
                        <th
                          role="columnheader"
                          scope="col"
                        >Tình trạng đàn</th>
                        <th
                          role="columnheader"
                          scope="col"
                        >Vị trí lấy hàng</th>
                        {showPurchasePrice && (
                          <th
                            role="columnheader"
                            scope="col"
                          >Giá nhập</th>
                        )}
                        {hasReturnOrder && (
                          <th
                            role="columnheader"
                            scope="col"
                          >Trạng thái đơn</th>
                        )}
                        <th
                          role="columnheader"
                          scope="col"
                          style={{ width: isPickingMode ? '220px' : '200px' }}
                        >
                          {inspectionColumn}
                        </th>
                        <th
                          role="columnheader"
                          scope="col"
                        >
                          {noteColumn}
                        </th>
                      </tr>
                    </thead>
                    <tbody role="rowgroup">
                      {detail.items?.length > 0 || activeAccessoryItems.length > 0 ? (
                        <>
                          {(detail.items || []).map((item, index) => {
                            const inspection = itemInspections[item.outboundOrderItemId] || {
                              status: '',
                              reason: '',
                            };
                            const warehouseGroup = getReplacementGroup(item, true);
                            const hideUnrepairablePickingStatus =
                              isWarehouseAccount && hasUnrepairableRepair(item);
                            const canEditInspection =
                              isWarehouseAccount ||
                              warehouseGroup === 'New' ||
                              warehouseGroup === 'Unrepairable';
                            const wasInspectionSubmitted =
                              isSubmittedInspectionStatus(item.status) || item.removedFromHandover;
                            const repairInProgress =
                              item.repairStatus &&
                              item.repairStatus !== 'COMPLETED' &&
                              inspection.status !== 'pass' &&
                              inspection.status !== 'unrepairable';
                            const warehouseWaitingForRepair =
                              isWarehouseAccount &&
                              Boolean(item.repairOrderId || item.repairStatus) &&
                              String(item.repairStatus || '').toUpperCase() !== 'COMPLETED';
                            const usesConclusionOptions =
                              item.repairStatus === 'COMPLETED' ||
                              inspection.status === 'pass' ||
                              inspection.status === 'unrepairable';
                            const usesRepairOptions = repairInProgress || usesConclusionOptions;
                            const reportedStatus = String(item.status || '')
                              .trim()
                              .toLowerCase();
                            let inspectionValue = inspection.status;
                            if (isWarehouseAccount && reportedStatus === 'lost') {
                              inspectionValue = 'missing';
                            }
                            if (
                              !isWarehouseAccount &&
                              repairInProgress &&
                              inspection.status !== 'missing'
                            ) {
                              inspectionValue = 'under_inspection';
                            }
                            const warehousePlaceholder =
                              (wasInspectionSubmitted &&
                                LEGACY_WAREHOUSE_PICKING_LABELS.get(reportedStatus)) ||
                              WAREHOUSE_PICKING_PLACEHOLDER;
                            const locationLabel = getLocationName(
                              item.fromLocationId,
                              item.condition,
                            );
                            const hasPickingLocation = Number(item.fromLocationId) > 0;
                            const mapLabel =
                              locationLabel === 'Chưa có vị trí'
                                ? 'Xem vị trí trên sơ đồ kho'
                                : locationLabel;
                            const purchasePrice = item.purchasePrice ?? item.costPrice;
                            const repairCost =
                              item.purchasePrice != null && item.currentCostPrice != null
                                ? Number(item.currentCostPrice) - Number(item.purchasePrice)
                                : 0;
                            const missingPredecessor = (item.replacementHistory || []).find(
                              (history) =>
                                ['missing', 'lost'].includes(
                                  String(history.status || '')
                                    .trim()
                                    .toLowerCase(),
                                ),
                            );
                            const attachedAccessories = groupDispatchAccessories(
                              accessoryItems.filter(
                                (accessory) =>
                                  !isRemovedAccessory(accessory) &&
                                  Number(
                                    accessory.attachedInstrumentId ||
                                      attachedInstrumentIdFromNotes(accessory.notes),
                                  ) === Number(item.instrumentId),
                              ),
                            );

                            return (
                              <Fragment key={item.outboundOrderItemId || index}>
                                <tr
                                  id={`outbound-item-${item.outboundOrderItemId}`}
                                  role="row"
                                  className={
                                    Number(highlightedReplacementId) ===
                                    Number(item.outboundOrderItemId)
                                      ? 'outbound-replacement-highlight'
                                      : undefined
                                  }
                                  style={
                                    item.removedFromHandover
                                      ? { opacity: 0.55, textDecoration: 'line-through' }
                                      : undefined
                                  }
                                  title={
                                    item.removedFromHandover
                                      ? 'Sản phẩm đã bị Sale Staff xóa khỏi đơn; không cần soạn để xuất hàng.'
                                      : undefined
                                  }
                                >
                                  <td
                                    role="cell"
                                    className="outbound-detail-item-index"
                                  >
                                    <strong>{index + 1}</strong>
                                  </td>
                                  <td
                                    role="cell"
                                    data-label="Serial"
                                    className="outbound-serial-cell outbound-detail-item-identity"
                                  >
                                    <strong className="outbound-serial">
                                      {item.serialNumber || 'Chưa có serial'}
                                    </strong>
                                    {item.replacementHistory &&
                                      item.replacementHistory.length > 0 && (
                                        <div style={{ marginTop: '4px' }}>
                                          <span
                                            className="sbm-badge sbm-badge-purple"
                                            style={{ fontSize: '10px', padding: '1px 6px' }}
                                          >
                                        Đàn đổi mới ({item.replacementHistory.length} đàn tiền nhiệm)
                                      </span>
                                        </div>
                                      )}
                                  </td>
                                  <td
                                    role="cell"
                                    data-label="Tên sản phẩm"
                                  >
                                    <strong>{item.modelName || 'Chưa có Model'}</strong>
                                    <div
                                      style={{
                                        fontSize: '11px',
                                        color: '#667085',
                                        marginTop: '2px',
                                      }}
                                    >
                                      {item.makerName || 'Chưa có thương hiệu'}
                                    </div>
                                    <AttachedAccessories items={attachedAccessories} />
                                  </td>
                                  <td
                                    role="cell"
                                    data-label="Số lượng"
                                    style={{ textAlign: 'center', fontWeight: 700 }}
                                  >1</td>
                                  <td
                                    role="cell"
                                    data-label="Tình trạng đàn"
                                  >
                                    {renderProductCondition(item)}
                                  </td>
                                  <td
                                    role="cell"
                                    data-label="Vị trí lấy hàng"
                                  >
                                    {hasPickingLocation ? (
                                      <button
                                        type="button"
                                        className="outbound-location-map-button"
                                        aria-haspopup="dialog"
                                        onClick={() =>
                                          setPickingMapTarget({
                                            id: item.fromLocationId,
                                            label: mapLabel,
                                          })
                                        }
                                      >
                                        <MapPin
                                          size={16}
                                          aria-hidden="true"
                                        />
                                        <span>{mapLabel}</span>
                                      </button>
                                    ) : (
                                      locationLabel
                                    )}
                                  </td>
                                  {showPurchasePrice && (
                                    <td
                                      role="cell"
                                      data-label="Giá nhập"
                                      className="outbound-detail-item-price"
                                    >
                                      {purchasePrice == null ? (
                                        '—'
                                      ) : (
                                        <strong>{formatPurchasePrice(purchasePrice)}</strong>
                                      )}
                                      {repairCost > 0 && (
                                        <div
                                          style={{
                                            color: '#b45309',
                                            fontSize: '12px',
                                            fontWeight: 600,
                                            marginTop: '3px',
                                          }}
                                        >
                                      + {formatPurchasePrice(repairCost)} sửa chữa
                                    </div>
                                      )}
                                    </td>
                                  )}
                                  {hasReturnOrder && (
                                    <td
                                      role="cell"
                                      data-label="Trạng thái đơn"
                                    >
                                      {formatStatus(detail.returnStatus)}
                                    </td>
                                  )}
                                  <td
                                    role="cell"
                                    data-label={inspectionColumn}
                                    className="outbound-detail-item-wide"
                                  >
                                    {detail.status === 'Cancelled' &&
                                    (item.restocked ||
                                      String(item.notes || '').includes(
                                        'Warehouse Staff đã xác nhận xếp lại đàn vào kho.',
                                      )) ? (
                                      <span className="sbm-badge sbm-badge-green">Đã xếp lại kho</span>
                                    ) : detail.status === 'Cancelled' && item.restockPending ? (
                                      <span className="sbm-badge sbm-badge-red">Chờ xếp lại kho</span>
                                    ) : isPickingMode && hideUnrepairablePickingStatus ? (
                                      <span
                                        style={{
                                          display: 'block',
                                          textAlign: 'center',
                                          color: '#94a3b8',
                                          fontSize: '14px',
                                          fontWeight: 500,
                                        }}
                                      >_</span>
                                    ) : isPickingMode ? (
                                      <div className="outbound-repair-picking-cell">
                                        {repairInProgress && (
                                          <div style={{ marginBottom: '4px' }}>
                                            <span
                                              className={`sbm-badge ${REPAIR_STATUS_CONFIG[item.repairStatus]?.badgeClass || 'sbm-badge-orange'}`}
                                              style={{ fontSize: '11px', fontWeight: 600 }}
                                            >
                                              {REPAIR_STATUS_CONFIG[item.repairStatus]?.label ||
                                                item.repairStatus}
                                            </span>
                                          </div>
                                        )}
                                        <OutboundInspectionSelect
                                          isMobile={isMobile}
                                          label={`${pickingStatusLabel} serial ${item.serialNumber || index + 1}`}
                                          value={inspectionValue}
                                          status={
                                            inspectionValue === 'under_inspection'
                                              ? 'under_repair'
                                              : inspectionValue
                                          }
                                          options={
                                            isWarehouseAccount
                                              ? WAREHOUSE_PICKING_OPTIONS
                                              : getInstrumentInspectionOptions(
                                                  item,
                                                  repairInProgress,
                                                  usesConclusionOptions,
                                                )
                                          }
                                          placeholder={
                                            isWarehouseAccount ? warehousePlaceholder : undefined
                                          }
                                          onChange={(value) =>
                                            handleInspectionStatusChange(
                                              item.outboundOrderItemId,
                                              value,
                                            )
                                          }
                                          disabled={
                                            detail.status !== 'Picking' ||
                                            updating ||
                                            !canEditInspection ||
                                            wasInspectionSubmitted ||
                                            warehouseWaitingForRepair
                                          }
                                        />
                                        {warehouseWaitingForRepair && (
                                          <small
                                            style={{
                                              display: 'block',
                                              color: '#b42318',
                                              marginTop: 4,
                                            }}
                                          >
                                        Chờ KTV hoàn tất sửa chữa trước khi nhặt đàn.
                                      </small>
                                        )}
                                        {repairInProgress &&
                                          item.repairReportHasParts &&
                                          !isWarehouseAccount && (
                                            <small
                                              style={{
                                                display: 'block',
                                                color: '#b42318',
                                                marginTop: 4,
                                              }}
                                            >
                                          Đã có báo cáo kèm linh kiện — không thể đổi trạng thái
                                        </small>
                                          )}
                                        {usesRepairOptions &&
                                          !isWarehouseAccount &&
                                          !isSaleStaff &&
                                          item.repairOrderId && (
                                            <button
                                              type="button"
                                              className="outbound-repair-badge-link"
                                              title="Nhấn để xem chi tiết đơn sửa chữa"
                                              onClick={() =>
                                                setSelectedRepairOrder({
                                                  id: item.repairOrderId,
                                                  item,
                                                })
                                              }
                                            >
                                              <Wrench size={12} /> Đơn sửa #{item.repairOrderId}
                                              {usesConclusionOptions ? ' (Đạt)' : ''}
                                            </button>
                                          )}
                                      </div>
                                    ) : repairInProgress &&
                                      !['missing', 'damaged'].includes(inspection.status) ? (
                                      <span
                                        className="sbm-badge sbm-badge-orange"
                                        style={{ fontSize: '12px', fontWeight: 600 }}
                                      >
                                      Chờ KTV sửa xong
                                    </span>
                                    ) : detail.status === 'PendingReview' &&
                                      !['pass', 'missing', 'damaged', 'unrepairable'].includes(
                                        inspection.status,
                                      ) ? (
                                      <span
                                        style={{
                                          color: '#94a3b8',
                                          fontSize: '14px',
                                          fontWeight: 500,
                                        }}
                                      >-</span>
                                    ) : (
                                      <div>
                                        {inspection.status === 'missing' ? (
                                          <span
                                            className="sbm-badge sbm-badge-red"
                                            style={{ fontSize: '12px', fontWeight: 600 }}
                                          >
                                            {isWarehouseAccount
                                              ? 'Không tìm thấy'
                                              : '❌ Còn thiếu / Bị mất'}
                                          </span>
                                        ) : inspection.status === 'damaged' ? (
                                          <span
                                            className="sbm-badge sbm-badge-orange"
                                            style={{ fontSize: '12px', fontWeight: 600 }}
                                          >
                                          ⚠ Hư hỏng / Trầy xước
                                        </span>
                                        ) : inspection.status === 'pass' ? (
                                          <span
                                            className="sbm-badge sbm-badge-green"
                                            style={{ fontSize: '12px', fontWeight: 600 }}
                                          >
                                          Đã nhặt hàng
                                        </span>
                                        ) : item.repairStatus ? (
                                          <div className="outbound-repair-view-cell">
                                            <span
                                              className={`sbm-badge ${REPAIR_STATUS_CONFIG[item.repairStatus]?.badgeClass || 'sbm-badge-orange'}`}
                                              style={{ fontSize: '12px', fontWeight: 600 }}
                                            >
                                              {REPAIR_STATUS_CONFIG[item.repairStatus]?.label ||
                                                item.repairStatus}
                                            </span>
                                            {!isWarehouseAccount &&
                                              !isSaleStaff &&
                                              item.repairOrderId && (
                                                <div style={{ marginTop: '4px' }}>
                                                  <button
                                                    type="button"
                                                    className="outbound-repair-badge-link"
                                                    title="Xem chi tiết đơn sửa chữa"
                                                    onClick={() =>
                                                      setSelectedRepairOrder({
                                                        id: item.repairOrderId,
                                                        item,
                                                      })
                                                    }
                                                  >
                                                    <Wrench size={12} /> Chi tiết đơn sửa chữa
                                              </button>
                                                </div>
                                              )}
                                          </div>
                                        ) : (
                                          <span
                                            className="sbm-badge sbm-badge-gray"
                                            style={{ fontSize: '12px', fontWeight: 600 }}
                                          >
                                            {detail.status === 'PendingReview'
                                              ? 'Chưa bắt đầu soạn'
                                              : isRepairedPiano(item)
                                                ? 'Chờ kiểm định'
                                                : detail.status === 'Picking' &&
                                                    isPendingDisposal(item.condition)
                                                  ? 'Đang soạn hàng'
                                                  : detail.status === 'Draft'
                                                    ? 'Chưa bắt đầu soạn'
                                                    : 'Đang soạn hàng'}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                  </td>
                                  <td
                                    role="cell"
                                    data-label={noteColumn}
                                    className="outbound-detail-item-wide"
                                  >
                                    {isPickingMode ? (
                                      <>
                                        <input
                                          type="text"
                                          aria-label={`Ghi chú kiểm hàng serial ${item.serialNumber || index + 1}`}
                                          className="outbound-item-reason-input"
                                          placeholder="Ghi rõ lý do nếu thiếu / hư hỏng / lưu ý..."
                                          value={inspection.reason}
                                          onChange={(e) =>
                                            handleReasonChange(
                                              item.outboundOrderItemId,
                                              e.target.value,
                                            )
                                          }
                                          disabled={
                                            detail.status !== 'Picking' ||
                                            updating ||
                                            !canEditInspection ||
                                            wasInspectionSubmitted
                                          }
                                        />
                                        {!canEditInspection && (
                                          <div
                                            style={{
                                              fontSize: '11px',
                                              color: '#7c3aed',
                                              marginTop: '4px',
                                              fontWeight: 600,
                                            }}
                                          >
                                          Kỹ thuật viên phụ trách cập nhật đàn cũ/đàn sửa chữa.
                                        </div>
                                        )}
                                        {inspection.status === 'missing' && (
                                          <div
                                            style={{
                                              fontSize: '11px',
                                              color: '#b42318',
                                              marginTop: '4px',
                                              fontWeight: 500,
                                            }}
                                          >
                                          * Khi Owner duyệt, đàn thiếu này sẽ được cập nhật cột status sang <strong>"Bị mất" (Lost)</strong> và không tính là sản phẩm xuất kho.
                                        </div>
                                        )}
                                        {inspection.status === 'damaged' && (
                                          <div
                                            style={{
                                              fontSize: '11px',
                                              color: '#b54708',
                                              marginTop: '4px',
                                              fontWeight: 500,
                                            }}
                                          >
                                          * Khi Owner duyệt, đàn hư hỏng sẽ được chuyển thành <strong>Đàn cũ / Chờ sửa chữa</strong>, giữ lại vị trí trong kho và không xuất kho.
                                        </div>
                                        )}
                                      </>
                                    ) : (
                                      <div>
                                        {missingPredecessor ? (
                                          <div style={{ fontSize: '12px', color: '#334155' }}>
                                            <strong>Ghi chú từ kho:</strong>{' '}
                                          <button
                                              type="button"
                                              className="outbound-replacement-note-link"
                                              onClick={() =>
                                                focusMissingInstrument(
                                                  missingPredecessor.outboundOrderItemId,
                                                )
                                              }
                                            >
                                            Đổi thay thế cho đàn {missingPredecessor.modelName || 'Đàn'}-{missingPredecessor.serialNumber || '—'}
                                            </button>
                                          </div>
                                        ) : inspection.reason ? (
                                          <div style={{ fontSize: '12px', color: '#334155' }}>
                                            <strong>Ghi chú từ kho:</strong> {inspection.reason}
                                          </div>
                                        ) : (
                                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                                        )}
                                      </div>
                                    )}

                                    {canSwapIncidents &&
                                      (inspection.status === 'missing' ||
                                        inspection.status === 'damaged') && (
                                        <div style={{ marginTop: '6px' }}>
                                          <button
                                            type="button"
                                            className="outbound-button secondary"
                                            style={{
                                              minHeight: '28px',
                                              padding: '0 10px',
                                              fontSize: '11px',
                                              gap: '5px',
                                            }}
                                            onClick={() => handleOpenSwapModal(item)}
                                            disabled={updating}
                                          >
                                            <RefreshCw size={12} /> Đổi cây đàn khác
                                      </button>
                                        </div>
                                      )}
                                  </td>
                                </tr>
                              </Fragment>
                            );
                          })}
                          {groupAccessoryInspectionRows(
                            activeAccessoryItems,
                            isPickingMode ? accessoryInspections : undefined,
                          ).map((item, index) => {
                            const inspectionKey = accessoryInspectionKey(item, index);
                            const inspection =
                              (isPickingMode && item.pickingInspection) || item.readonlyInspection;
                            const wasAccessoryInspectionSubmitted = item.pendingRows.length === 0;
                            const inspectionQuantity =
                              isPickingMode && !wasAccessoryInspectionSubmitted
                                ? item.pendingQuantity
                                : item.quantity;
                            const changeGroupedInspection = (field, value) =>
                              setAccessoryInspections((previous) =>
                                updateGroupedAccessoryInspection(previous, item, field, value),
                              );
                            return (
                              <tr
                                role="row"
                                key={`accessory-${inspectionKey}`}
                                style={
                                  isRemovedAccessory(item)
                                    ? { opacity: 0.55, textDecoration: 'line-through' }
                                    : undefined
                                }
                                title={
                                  isRemovedAccessory(item)
                                    ? 'Phụ kiện đã bị Sale Staff xóa khỏi đơn; chờ xác nhận hoàn lại kho.'
                                    : undefined
                                }
                              >
                                <td
                                  role="cell"
                                  className="outbound-detail-item-index"
                                >
                                  <strong>{(detail.items?.length || 0) + index + 1}</strong>
                                </td>
                                <td
                                  role="cell"
                                  data-label="Mã phụ kiện"
                                  className="outbound-serial-cell outbound-detail-item-identity"
                                >
                                  <strong className="outbound-serial">
                                    {item.accessoryCode || `PK-${item.accessoryId}`}
                                  </strong>
                                </td>
                                <td
                                  role="cell"
                                  data-label="Tên sản phẩm"
                                >
                                  <strong>{item.accessoryName || 'Phụ kiện'}</strong>
                                </td>
                                <td
                                  role="cell"
                                  data-label="Số lượng"
                                  style={{ textAlign: 'center', fontWeight: 700 }}
                                >
                                  {Number(item.quantity || 1)} {item.unit || ''}
                                </td>
                                <td
                                  role="cell"
                                  data-label="Tình trạng đàn"
                                >
                                  <span
                                    className="sbm-badge sbm-badge-blue"
                                    style={{ fontSize: '12px', fontWeight: 600 }}
                                  >
                                Phụ kiện
                              </span>
                                </td>
                                <td
                                  role="cell"
                                  data-label="Vị trí lấy hàng"
                                >Kho phụ kiện</td>
                                {showPurchasePrice && (
                                  <td
                                    role="cell"
                                    data-label="Giá nhập"
                                  >—</td>
                                )}
                                {hasReturnOrder && (
                                  <td
                                    role="cell"
                                    data-label="Trạng thái đơn"
                                  >
                                    {formatStatus(detail.returnStatus)}
                                  </td>
                                )}
                                <td
                                  role="cell"
                                  data-label={inspectionColumn}
                                  className="outbound-detail-item-wide"
                                >
                                  {detail.status === 'Cancelled' &&
                                  item.rows.every((row) =>
                                    String(row.notes || '').includes('[RESTOCKED]'),
                                  ) ? (
                                    <span className="sbm-badge sbm-badge-green">Đã xếp lại kho</span>
                                  ) : isAccessoryRestockPending(item) ? (
                                    <span className="sbm-badge sbm-badge-red">Chờ xếp lại vào kho</span>
                                  ) : isPickingMode ? (
                                    <>
                                      <OutboundInspectionSelect
                                        isMobile={isMobile}
                                        label={`${pickingStatusLabel} phụ kiện ${item.accessoryName || inspectionKey}`}
                                        value={inspection.status}
                                        status={inspection.status}
                                        options={
                                          isWarehouseAccount
                                            ? WAREHOUSE_PICKING_OPTIONS
                                            : ACCESSORY_INSPECTION_OPTIONS
                                        }
                                        placeholder={
                                          isWarehouseAccount
                                            ? WAREHOUSE_PICKING_PLACEHOLDER
                                            : undefined
                                        }
                                        onChange={(value) =>
                                          changeGroupedInspection('status', value)
                                        }
                                        disabled={
                                          detail.status !== 'Picking' ||
                                          updating ||
                                          !isWarehouseAccount ||
                                          wasAccessoryInspectionSubmitted
                                        }
                                      />
                                      {!wasAccessoryInspectionSubmitted && (
                                        <small
                                          style={{
                                            display: 'block',
                                            marginTop: '4px',
                                            color: '#667085',
                                          }}
                                        >Kết quả cho {inspectionQuantity} {item.unit || 'cái'} cần kiểm thêm</small>
                                      )}
                                      {inspection.status === 'missing' && (
                                        <div
                                          style={{
                                            display: 'block',
                                            marginTop: '6px',
                                            fontSize: '11px',
                                            fontWeight: 600,
                                            color: '#b42318',
                                          }}
                                        >
                                          {wasAccessoryInspectionSubmitted
                                            ? 'Số lượng đang có'
                                            : 'Đang có trong phần cần kiểm thêm'}
                                          {isWarehouseAccount && item.pendingRows.length > 1 && (
                                            <small style={{ display: 'block', fontWeight: 400 }}>Số lượng có sẵn được phân bổ theo thứ tự danh sách đàn.</small>
                                          )}
                                          <input
                                            type="number"
                                            aria-label={`Số lượng ${item.accessoryName || 'phụ kiện'} hiện có`}
                                            min="0"
                                            max={Math.max(0, Number(inspectionQuantity || 1) - 1)}
                                            step="1"
                                            required
                                            className="outbound-item-reason-input"
                                            style={{ marginTop: '4px' }}
                                            placeholder={`0 - ${Math.max(0, Number(inspectionQuantity || 1) - 1)}`}
                                            value={inspection.availableQuantity}
                                            onChange={(event) =>
                                              changeGroupedInspection(
                                                'availableQuantity',
                                                event.target.value,
                                              )
                                            }
                                            disabled={
                                              detail.status !== 'Picking' ||
                                              updating ||
                                              !isWarehouseAccount ||
                                              wasAccessoryInspectionSubmitted
                                            }
                                          />
                                          {isWarehouseAccount && item.pendingRows.length > 1 && (
                                            <div style={{ marginTop: '6px' }}>
                                              {item.pendingRows.map((row, rowIndex) => {
                                                const rowKey = accessoryInspectionKey(
                                                  row,
                                                  rowIndex,
                                                );
                                                const instrumentId =
                                                  row.attachedInstrumentId ||
                                                  attachedInstrumentIdFromNotes(row.notes);
                                                const instrument = (detail.items || []).find(
                                                  (candidate) =>
                                                    Number(candidate.instrumentId) ===
                                                    Number(instrumentId),
                                                );
                                                const rowInspection =
                                                  accessoryInspections[rowKey] ||
                                                  parseAccessoryInspection(row.notes, row.quantity);
                                                const rowQuantity = Number(row.quantity || 1);
                                                return (
                                                  <label
                                                    key={rowKey}
                                                    style={{
                                                      display: 'block',
                                                      marginTop: '5px',
                                                      color: '#475467',
                                                    }}
                                                  >
                                                    {instrument
                                                      ? `${instrument.modelName || 'Đàn'} · ${instrument.serialNumber || instrument.instrumentId}`
                                                      : `Đàn #${instrumentId || '—'}`} (0–{rowQuantity})
                                          <input
                                                      type="number"
                                                      min="0"
                                                      max={rowQuantity}
                                                      step="1"
                                                      className="outbound-item-reason-input"
                                                      aria-label={`Số lượng ${item.accessoryName || 'phụ kiện'} cho đàn ${instrument?.serialNumber || instrumentId || rowIndex + 1}`}
                                                      value={rowInspection.availableQuantity}
                                                      disabled={
                                                        detail.status !== 'Picking' ||
                                                        updating ||
                                                        wasAccessoryInspectionSubmitted
                                                      }
                                                      onChange={(event) => {
                                                        const raw = event.target.value;
                                                        const value = Number(raw);
                                                        const valid =
                                                          raw !== '' &&
                                                          Number.isInteger(value) &&
                                                          value >= 0 &&
                                                          value <= rowQuantity;
                                                        setAccessoryInspections((previous) => ({
                                                          ...previous,
                                                          [rowKey]: {
                                                            ...previous[rowKey],
                                                            status:
                                                              valid && value === rowQuantity
                                                                ? 'pass'
                                                                : 'missing',
                                                            availableQuantity: valid ? value : '',
                                                          },
                                                        }));
                                                      }}
                                                    />
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          )}
                                        </div>
                                      )}
                                    </>
                                  ) : item.pickedQuantity > 0 && item.pendingQuantity > 0 ? (
                                    <span
                                      className="sbm-badge sbm-badge-orange"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                  Đã nhặt {item.pickedQuantity}/{item.quantity} · Chờ nhặt {Math.max(0, item.quantity - item.pickedQuantity)}
                                    </span>
                                  ) : detail.status === 'PendingReview' &&
                                    inspection.status !== 'pass' &&
                                    inspection.status !== 'missing' ? (
                                    <span
                                      className="sbm-badge sbm-badge-gray"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                  Chưa bắt đầu soạn
                                </span>
                                  ) : inspection.status === 'pass' ? (
                                    <span
                                      className="sbm-badge sbm-badge-green"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                      {isWarehouseAccount ? 'Đã nhặt hàng' : '✓ Đạt (Đủ hàng)'}
                                    </span>
                                  ) : inspection.status === 'missing' ? (
                                    <span
                                      className="sbm-badge sbm-badge-red"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                      {isWarehouseAccount ? 'Không tìm thấy' : 'Còn thiếu / Bị mất'} · đang có {inspection.availableQuantity}/{Number(item.quantity || 1)}
                                    </span>
                                  ) : detail.status === 'Draft' ? (
                                    <span
                                      className="sbm-badge sbm-badge-gray"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                  Chưa bắt đầu soạn
                                </span>
                                  ) : ['Assigned', 'Picking'].includes(detail.status) ? (
                                    <span
                                      className="sbm-badge sbm-badge-gray"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                  Đang soạn hàng
                                </span>
                                  ) : (
                                    <span
                                      className="sbm-badge sbm-badge-gray"
                                      style={{ fontSize: '12px', fontWeight: 600 }}
                                    >
                                  Chưa kiểm tra
                                </span>
                                  )}
                                </td>
                                <td
                                  role="cell"
                                  data-label={noteColumn}
                                  className="outbound-detail-item-wide"
                                >
                                  {isPickingMode ? (
                                    <input
                                      type="text"
                                      aria-label={`Ghi chú kiểm hàng phụ kiện ${item.accessoryName || inspectionKey}`}
                                      className="outbound-item-reason-input"
                                      placeholder="Ghi chú kiểm hàng phụ kiện..."
                                      value={inspection.reason}
                                      onChange={(event) =>
                                        changeGroupedInspection('reason', event.target.value)
                                      }
                                      disabled={
                                        detail.status !== 'Picking' ||
                                        updating ||
                                        !isWarehouseAccount ||
                                        wasAccessoryInspectionSubmitted
                                      }
                                    />
                                  ) : (
                                    <span
                                      style={{
                                        color: inspection.reason ? '#334155' : '#94a3b8',
                                        fontSize: '12px',
                                      }}
                                    >
                                      {inspection.reason || '—'}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </>
                      ) : (
                        <tr role="row">
                          <td
                            role="cell"
                            colSpan={(hasReturnOrder ? 10 : 9) - (showPurchasePrice ? 0 : 1)}
                            className="outbound-empty"
                          >
                            Không có sản phẩm trong đơn này.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
              <MissingReplacementInstruments
                items={detail.allItems || []}
                onSelectReplacement={focusReplacementInstrument}
                highlightedMissingId={highlightedMissingId}
                getLocationLabel={getLocationName}
              />
              {(canManage || isWarehouseAccount || isSaleStaff) && (
                <RemovedOrderInstruments
                  items={detail.allItems || []}
                  accessories={removedAccessoryItems}
                />
              )}
            </>
          )}

          {pickingMapTarget && (
            <WarehouseLocationMapDialog
              target={pickingMapTarget}
              startAtLocation
              onClose={() => setPickingMapTarget(null)}
            />
          )}

          {showSwapModal && swapTargetItem && (
            <div
              className="outbound-modal-backdrop"
              onMouseDown={() => setShowSwapModal(false)}
            >
              <section
                className="outbound-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Đổi nhạc cụ thay thế"
                onMouseDown={(e) => e.stopPropagation()}
                style={{ maxWidth: '650px' }}
              >
                <header>
                  <div>
                    <span>THAY THẾ SẢN PHẨM SỰ CỐ</span>
                    <h2>Đổi cây đàn khác cho serial {swapTargetItem.serialNumber || 'Chưa có serial'}
                    </h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Đóng"
                    onClick={() => setShowSwapModal(false)}
                  >
                    <X size={20} />
                  </button>
                </header>

                <div style={{ padding: '20px 24px' }}>
                  <div
                    style={{
                      padding: '12px 16px',
                      background: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #eaecf0',
                      marginBottom: '12px',
                      fontSize: '13px',
                    }}
                  >
                    <div>
                      <strong>Đàn hiện tại:</strong> <span className="outbound-serial">
                        {swapTargetItem.serialNumber || 'Chưa có serial'}
                      </span>
                    </div>
                    <div style={{ marginTop: '4px', color: '#b54708' }}>
                      <strong>Tình trạng kiểm kho:</strong> {swapTargetItem.status === 'missing' ||
                      itemInspections[swapTargetItem.outboundOrderItemId]?.status === 'missing'
                        ? '❌ Còn thiếu / Bị mất'
                        : '⚠ Hư hỏng / Trầy xước'}
                    </div>
                  </div>

                  <div
                    style={{
                      fontSize: '12px',
                      color: '#027a48',
                      background: '#ecfdf3',
                      border: '1px solid #a6f4c5',
                      borderRadius: '8px',
                      padding: '8px 12px',
                      marginBottom: '14px',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong>Quy định đổi đàn:</strong> Đàn mới chỉ đổi Đàn mới; Đàn cũ đã sửa chữa chỉ đổi Đàn cũ đã sửa chữa; Chờ thanh lý chỉ đổi Chờ thanh lý.
                  </div>

                  <p className="outbound-swap-heading">Danh sách đàn phù hợp: <strong>
                      {replacementGroupLabels[getReplacementGroup(swapTargetItem, true)] ||
                        'Chưa xác định nhóm'}
                    </strong> ({availableInstruments.length} nhạc cụ)</p>
                  {swapError && (
                    <div
                      className="outbound-alert"
                      role="alert"
                    >
                      {swapError}
                    </div>
                  )}

                  <div className="outbound-swap-list">
                    {loadingInstruments ? (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Đang tải danh sách đàn phù hợp...</div>
                    ) : availableInstruments.length > 0 ? (
                      availableInstruments.map((inst) => {
                        const isSelected = selectedReplacementId === inst.instrumentId;
                        return (
                          <div
                            key={inst.instrumentId}
                            className={`outbound-swap-item ${isSelected ? 'selected' : ''}`}
                            onClick={() => setSelectedReplacementId(inst.instrumentId)}
                          >
                            <div>
                              <strong className="outbound-serial">Serial: {inst.serialNumber || 'Chưa có serial'}
                              </strong>
                              {renderCondition(inst.condition, inst.status)}
                              <div style={{ fontSize: '12px', color: '#475467', marginTop: '4px' }}>
                                {inst.modelName || `Model #${inst.modelId}`}
                              </div>
                              <div style={{ fontSize: '11px', color: '#667085', marginTop: '4px' }}>
                                  Vị trí: {getLocationName(inst.locationId, inst.condition)}
                              </div>
                            </div>
                            <input
                              type="radio"
                              name="swapReplacement"
                              aria-label={`Chọn đàn serial ${inst.serialNumber || inst.instrumentId}`}
                              checked={isSelected}
                              onChange={() => setSelectedReplacementId(inst.instrumentId)}
                            />
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Không có đàn cùng nhóm sẵn sàng trong kho để thay thế.</div>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: '10px',
                      marginTop: '20px',
                    }}
                  >
                    <button
                      type="button"
                      className="outbound-button secondary"
                      onClick={() => setShowSwapModal(false)}
                      disabled={updating}
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      className="outbound-button primary outbound-btn-success"
                      onClick={handleConfirmSwap}
                      disabled={!selectedReplacementId || updating}
                    >
                      <CheckCircle2 size={17} /> Xác nhận đổi đàn
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {showApproveModal && detail && (
            <div
              className="outbound-modal-backdrop"
              onMouseDown={() => setShowApproveModal(false)}
            >
              <section
                className="outbound-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Phê duyệt và phân công đơn xuất kho"
                onMouseDown={(e) => e.stopPropagation()}
                style={{ maxWidth: '600px' }}
              >
                <header>
                  <div>
                    <span>XEM XÉT & PHÊ DUYỆT</span>
                    <h2>Duyệt đơn & Phân công nhân viên</h2>
                  </div>
                  <button
                    type="button"
                    aria-label="Đóng"
                    onClick={() => setShowApproveModal(false)}
                  >
                    <X size={20} />
                  </button>
                </header>

                <div style={{ padding: '20px 24px' }}>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '12px',
                      padding: '12px 16px',
                      background: '#f8fafc',
                      borderRadius: '10px',
                      border: '1px solid #eaecf0',
                      marginBottom: '16px',
                      fontSize: '13px',
                    }}
                  >
                    <div>
                      <span
                        style={{
                          color: '#64748b',
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                        }}
                      >Mã phiếu</span>
                      <div style={{ fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
                        {detail.orderCode}
                      </div>
                    </div>
                    <div>
                      <span
                        style={{
                          color: '#64748b',
                          fontSize: '11px',
                          textTransform: 'uppercase',
                          fontWeight: 700,
                        }}
                      >Số lượng nhạc cụ</span>
                      <div style={{ fontWeight: 700, color: '#1e293b', marginTop: '2px' }}>
                        {detail.items?.length || 0} cây đàn</div>
                    </div>
                  </div>

                  {hasUsedUnrepaired ? (
                    <div
                      style={{
                        background: '#fffbeb',
                        border: '1px solid #fde68a',
                        borderRadius: '8px',
                        padding: '12px 14px',
                        fontSize: '13px',
                        color: '#92400e',
                        display: 'flex',
                        gap: '10px',
                        alignItems: 'flex-start',
                        marginBottom: '16px',
                      }}
                    >
                      <AlertTriangle
                        size={18}
                        style={{ color: '#d97706', flexShrink: 0, marginTop: '2px' }}
                      />
                      <div>
                        <strong>Đơn có đàn cũ chưa sửa chữa:</strong>
                        <div style={{ marginTop: '2px' }}>
                          Yêu cầu phân công <strong>Kỹ thuật viên (Repair Technician)</strong> để kiểm tra chất lượng và sửa chữa trước khi xuất kho.
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: '8px',
                        padding: '12px 14px',
                        fontSize: '13px',
                        color: '#166534',
                        display: 'flex',
                        gap: '10px',
                        alignItems: 'flex-start',
                        marginBottom: '16px',
                      }}
                    >
                      <CheckCircle2
                        size={18}
                        style={{ color: '#16a34a', flexShrink: 0, marginTop: '2px' }}
                      />
                      <div>
                        <strong>Đơn hàng sẵn sàng xuất:</strong>
                        <div style={{ marginTop: '2px' }}>
                          Phân công <strong>Nhân viên kho (Warehouse Staff)</strong> phụ trách soạn và kiểm tra hàng.
                        </div>
                      </div>
                    </div>
                  )}

                  <div style={{ marginBottom: '16px' }}>
                    <label
                      style={{
                        display: 'block',
                        fontSize: '13px',
                        fontWeight: 700,
                        color: '#334155',
                        marginBottom: '6px',
                      }}
                    >
                      {hasUsedUnrepaired
                        ? 'Chọn kỹ thuật viên phụ trách'
                        : 'Chọn nhân viên kho phụ trách'} <span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <select
                      value={selectedStaffId}
                      onChange={(e) => setSelectedStaffId(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '14px',
                        background: '#fff',
                      }}
                    >
                      <option value="">
                        {eligibleStaffMembers.length === 0
                          ? 'Không tìm thấy nhân viên phù hợp'
                          : `-- Chọn ${hasUsedUnrepaired ? 'Kỹ thuật viên' : 'Nhân viên kho'} --`}
                      </option>
                      {eligibleStaffMembers.map((u) => (
                        <option
                          key={u.userId}
                          value={u.userId}
                        >
                          {hasUsedUnrepaired
                            ? `${u.fullName || u.username} (Số lượng đang sửa chữa: ${activeRepairCountByTechnician[String(u.userId)] || 0})`
                            : `${u.fullName || u.username} (${u.roleCode || u.role})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {hasUsedUnrepaired && requiresWarehousePicking && (
                    <div style={{ marginBottom: '16px' }}>
                      <label
                        style={{
                          display: 'block',
                          fontSize: '13px',
                          fontWeight: 700,
                          color: '#334155',
                          marginBottom: '6px',
                        }}
                      >
                        Chọn thêm Nhân viên kho nhặt hàng <span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        value={selectedWarehouseStaffId}
                        onChange={(e) => setSelectedWarehouseStaffId(e.target.value)}
                        disabled={Boolean(assignedWarehouseStaff)}
                        title={
                          assignedWarehouseStaff
                            ? 'Warehouse Staff đã được phân công trước đó và không thể thay đổi tại bước bổ sung Kỹ thuật viên.'
                            : undefined
                        }
                        style={{
                          width: '100%',
                          padding: '10px 14px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          fontSize: '14px',
                          background: assignedWarehouseStaff ? '#f1f5f9' : '#fff',
                        }}
                      >
                        <option value="">-- Chọn Warehouse Staff --</option>
                        {warehouseStaffMembers.map((u) => (
                          <option
                            key={u.userId}
                            value={u.userId}
                          >
                            {u.fullName || u.username} ({u.roleCode || u.role})</option>
                        ))}
                      </select>
                      <small style={{ display: 'block', marginTop: '6px', color: '#64748b' }}>
                        Nhân viên này phụ trách nhặt phụ kiện, đàn mới và đàn thanh lý trong đơn.
                      </small>
                    </div>
                  )}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      gap: '10px',
                      marginTop: '24px',
                    }}
                  >
                    <button
                      type="button"
                      className="outbound-button secondary"
                      onClick={() => setShowApproveModal(false)}
                      disabled={updating}
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      className="outbound-button primary outbound-btn-success"
                      onClick={() => handleApproveAndAssign(selectedStaffId)}
                      disabled={
                        !selectedStaffId ||
                        updating ||
                        (hasUsedUnrepaired && requiresWarehousePicking && !selectedWarehouseStaffId)
                      }
                    >
                      <CheckCircle2 size={17} /> {updating ? 'Đang duyệt...' : 'Xác nhận duyệt & Phân công'}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {selectedRepairOrder && (
            <RepairDetailModal
              repairOrderId={selectedRepairOrder.id}
              initialData={selectedRepairOrder.item}
              onClose={() => setSelectedRepairOrder(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
}
