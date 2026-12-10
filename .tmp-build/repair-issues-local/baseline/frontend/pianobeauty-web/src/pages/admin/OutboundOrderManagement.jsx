import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { UnifiedTableLoading } from '../../components/common/UnifiedLoading';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  FilterX,
  PackageCheck,
  PackageOpen,
  Package,
  Pencil,
  FileText,
  Plus,
  Search,
  Trash2,
  Truck,
  User,
  Wrench,
  X,
  RotateCcw,
  Send,
  ExternalLink,
} from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
import repairOutboundService from '../../api/repairOutboundService';
import repairService from '../../api/repairService';
import orderHandoverService from '../../api/orderHandoverService';
import {
  buildHandoverCancelledForOwnerNotification,
  buildHandoverCancelledNotification,
  buildOutboundReadyForDispatchNotification,
} from '../../services/handoverNotificationRules';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import { getCurrentUser } from '../../api/authService';
import { findMatchingMaterial, formatPickingLocationLabel } from '../../utils/repairPickingHelper';
import { businessGet } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import MobileDatePicker from '../../components/common/MobileDatePicker';
import MobileSelect from '../../components/common/MobileSelect';
import CreateHandoverModal from './CreateHandoverModal';
import HandoverDetailModal from './HandoverDetailModal';
import DispatchOrders from '../business/DispatchOrders';
import './OutboundOrderManagement.css';


const MOBILE_VIEWPORT = '(max-width: 768px)';
const STATUS_FILTER_ID = 'outbound-status-filter';
const FROM_DATE_FILTER_ID = 'outbound-date-from';
const TO_DATE_FILTER_ID = 'outbound-date-to';

const isFinalInspectionStatus = (status) => {
  const value = String(status || '').trim().toLowerCase();
  return ['pass', 'unrepairable', 'missing', 'lost', 'damaged', 'scratched'].includes(value);
};

const hasFinalAccessoryInspection = (notes) =>
  /^\[OUTBOUND_PICKING:status=(pass|missing);available=\d+\]/i.test(String(notes || '').trim());

export const isNewInstrumentCondition = condition => [
  'new', 'mới', 'đàn mới', 'new piano',
].includes(String(condition || '').trim().toLowerCase());

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  PendingReview: { label: 'Chờ soạn hàng', class: 'assigned' },
  Assigned: { label: 'Chờ soạn hàng', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Đã soạn hàng', class: 'inspected' },
  PendingDispatch: { label: 'Chờ xuất', class: 'assigned' },
  Dispatched: { label: 'Đã xuất', class: 'picking' },
  Returning: { label: 'Đang hoàn hàng', class: 'pending_review' },
  Returned: { label: 'Đã hoàn hàng', class: 'cancelled' },
  PartiallyReturned: { label: 'Đã hoàn một phần', class: 'completed' },
  Completed: { label: 'Hoàn thành', class: 'completed' },
  Failed: { label: 'Thất bại', class: 'cancelled' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
};

const ORDER_STATUS_LIST = [
  'Draft', 'PendingReview', 'Assigned', 'Picking', 'Inspected', 'PendingDispatch', 'Dispatched',
  'Completed', 'Returning', 'PartiallyReturned', 'Returned', 'Failed', 'Cancelled',
].map((value) => ({ value, label: STATUS_MAP[value].label }));

const effectiveOrderStatus = order => order?.returnStatus || order?.status;

const PART_STATUS_LIST = [
  { value: 'WAITING_TECHNICIAN_PICKUP', label: 'Chờ repair technician nhận hàng' },
  { value: 'TECHNICIAN_PICKED', label: 'Kỹ thuật viên đã lấy hàng' },
  { value: 'CANCELLED_PART_WASTED', label: 'Hủy sửa chữa và hao hụt linh kiện' },
  { value: 'CANCELLED_PART_RETURNED', label: 'Hủy đơn sửa chữa và hoàn hàng' }
];

const HANDOVER_STATUS_LIST = [
  { value: 'PENDING', label: 'Chờ soạn hàng' },
  { value: 'WAITING_PICKING', label: 'Chờ soạn hàng' },
  { value: 'PICKING', label: 'Đang soạn hàng' },
  { value: 'INSPECTED', label: 'Đã kiểm hàng' },
  { value: 'PENDING_DISPATCH', label: 'Chờ xuất' },
  { value: 'DISPATCHED', label: 'Đã xuất hàng' },
  { value: 'DELIVERING', label: 'Đang giao hàng' },
  { value: 'RETURNING', label: 'Đang hoàn hàng' },
  { value: 'PARTIALLY_RETURNED', label: 'Đã hoàn một phần' },
  { value: 'FAILED', label: 'Thất bại' },
  { value: 'COMPLETED', label: 'Đã hoàn thành' },
  { value: 'RETURNING', label: 'Đang hoàn hàng' },
  { value: 'PARTIALLY_RETURNED', label: 'Đã hoàn một phần' },
  { value: 'RETURNED', label: 'Hoàn hàng' },
  { value: 'FAILED', label: 'Không thành công' },
  { value: 'CANCELLED', label: 'Đã hủy' }
];

const HANDOVER_STATUS_MAP = {
  DRAFT: { label: 'Bản nháp', className: 'draft' },
  PENDING: { label: 'Chờ soạn hàng', className: 'assigned' },
  WAITING_PICKING: { label: 'Chờ soạn hàng', className: 'assigned' },
  OUTBOUND_CREATED: { label: 'Chờ soạn hàng', className: 'assigned' },
  PICKING: { label: 'Đang soạn hàng', className: 'picking' },
  INSPECTED: { label: 'Đã kiểm hàng', className: 'inspected' },
  PENDING_DISPATCH: { label: 'Chờ xuất', className: 'assigned' },
  DISPATCHED: { label: 'Đã xuất hàng', className: 'picking' },
  DELIVERING: { label: 'Đang giao hàng', className: 'picking' },
  RETURNING: { label: 'Đang hoàn hàng', className: 'pending_review' },
  PARTIALLY_RETURNED: { label: 'Đã hoàn một phần', className: 'completed' },
  RETURNED: { label: 'Hoàn hàng', className: 'cancelled' },
  FAILED: { label: 'Thất bại', className: 'cancelled' },
  COMPLETED: { label: 'Đã hoàn thành', className: 'completed' },
  CANCELLED: { label: 'Đã hủy', className: 'cancelled' },
};

export default function OutboundOrderManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const user = getCurrentUser();
  const currentRole = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = currentRole === 'OWNER' || currentRole === 'BUSINESS_OWNER';
  const isStaff = currentRole === 'STAFF' || currentRole === 'WAREHOUSE_STAFF' || currentRole === 'REPAIR_TECHNICIAN';
  const isSaleStaff = currentRole === 'SALE_STAFF' || currentRole === 'SALE';
  const isWarehouseStaff = currentRole === 'STAFF' || currentRole === 'WAREHOUSE_STAFF';
  const isRepairTechnician = currentRole === 'REPAIR_TECHNICIAN' || currentRole === 'TECHNICIAN';
  const isTaskStaff = isWarehouseStaff || isRepairTechnician;
  const isOwnerOrAdmin = ['ADMIN', 'OWNER', 'BUSINESS_OWNER', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(currentRole);

  const defaultTab = isSaleStaff ? 'handovers' : (isOwner ? 'orders' : 'tasks');
  const activeTab = useMemo(() => {
    if (rawTab === 'dispatch' && ['BUSINESS_OWNER', 'OWNER', 'ADMIN'].includes(currentRole)) return 'dispatch';
    if (isSaleStaff) {
      return rawTab === 'dispatch' ? 'dispatch' : 'handovers';
    }
    if (isOwner) {
      if (rawTab === 'parts') return 'parts';
      return 'orders';
    }
    if (isTaskStaff) {
      return 'tasks';
    }
    return 'tasks';
  }, [isSaleStaff, isOwner, isTaskStaff, rawTab]);

  const [orders, setOrders] = useState([]);
  const [partOrders, setPartOrders] = useState([]);
  const [technicianNamesByRepair, setTechnicianNamesByRepair] = useState(() => new Map());
  const [handovers, setHandovers] = useState([]);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [exportingHandoverId, setExportingHandoverId] = useState(null);
  const [deletingMissingOrderId, setDeletingMissingOrderId] = useState(null);
  const [selectedHandover, setSelectedHandover] = useState(null);
  const [showCreateHandoverModal, setShowCreateHandoverModal] = useState(false);
  const [editingHandover, setEditingHandover] = useState(null);

  const rawHandoverId = searchParams.get('handoverId');
  useEffect(() => {
    if (rawHandoverId && handovers.length > 0 && !selectedHandover) {
      const match = handovers.find((h) => String(h.orderHandoverId) === String(rawHandoverId));
      if (match) setSelectedHandover(match);
    }
  }, [rawHandoverId, handovers, selectedHandover]);

  const closeHandoverDetail = () => {
    setSelectedHandover(null);
    if (searchParams.has('handoverId')) {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('handoverId');
      setSearchParams(nextParams, { replace: true });
    }
  };

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_VIEWPORT).matches);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [PAGE_SIZE, setPageSize] = useState(15);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [partDetail, setPartDetail] = useState(null);
  const [partDetailMaterials, setPartDetailMaterials] = useState([]);
  const [allRepairMaterials, setAllRepairMaterials] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_VIEWPORT);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!partDetail?.repairOrderId) {
      setPartDetailMaterials([]);
      return;
    }
    let active = true;
    businessGet('business-inventory/repair-materials', { repairOrderId: partDetail.repairOrderId })
      .then((data) => {
        if (active && Array.isArray(data)) {
          const filtered = partDetail.repairDetailId
            ? data.filter(m => Number(m.repairDetailId) === Number(partDetail.repairDetailId))
            : data;
          setPartDetailMaterials(filtered);
        }
      })
      .catch(() => {
        if (active) setPartDetailMaterials([]);
      });
    return () => { active = false; };
  }, [partDetail?.repairOrderId, partDetail?.repairDetailId]);

  const totalPartsReturned = useMemo(() => {
    if (!partDetail) return 0;
    if (partDetail.status === 'CANCELLED_PART_RETURNED') {
      return (partDetail.items || []).reduce((s, p) => s + (Number(p.quantity) || 0), 0);
    }
    if (partDetail.isDispatchRepair) {
      return (partDetail.items || []).reduce((s, p) => s + (Number(p.returnedQuantity) || 0), 0);
    }
    return partDetailMaterials.reduce((s, m) => s + (Number(m.returnedQuantity) || 0), 0);
  }, [partDetail, partDetailMaterials]);

  const loadPartOrders = useCallback(async () => {
    let localList = repairOutboundService.getAll();
    try {
      const [mats, onSiteSlips] = await Promise.all([
        businessGet('business-inventory/repair-materials'),
        businessGet('business-inventory/on-site-repair-materials').catch(() => []),
      ]);
      if (Array.isArray(mats)) {
        setAllRepairMaterials(mats);

        const groups = new Map();
        mats.forEach(m => {
          if (!m.repairOrderId) return;
          const detailId = m.repairDetailId || 1;
          const key = `${m.repairOrderId}_${detailId}`;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(m);
        });

        for (const [key, allocs] of groups.entries()) {
          const [orderIdStr, detailIdStr] = key.split('_');
          const orderId = Number(orderIdStr);
          const detailId = Number(detailIdStr);
          const firstAlloc = allocs[0];

          const exists = localList.some(o => 
            Number(o.repairOrderId) === orderId && 
            (Number(o.repairDetailId) === detailId || (typeof o.outboundOrderId === 'string' && o.outboundOrderId.endsWith(`-D${detailId}`)))
          );

          if (!exists) {
            const roundNum = detailId;
            const restoredRecord = {
              outboundOrderId: `XK-LK-${orderId}-D${detailId}`,
              orderCode: `XK-LK-${orderId} (Đợt ${roundNum})`,
              repairOrderId: orderId,
              repairDetailId: detailId,
              roundNumber: roundNum,
              outboundType: 'SPARE_PART',
              outboundDate: firstAlloc.createdAt || new Date().toISOString(),
              instrumentSerial: `#${orderId}`,
              approvedBy: 'Manager',
              status: 'TECHNICIAN_PICKED',
              statusLabel: 'Kỹ thuật viên đã lấy hàng',
              items: allocs.map(a => ({
                partName: a.partName,
                partCode: a.partCode || '',
                quantity: a.quantity,
                usedQuantity: a.usedQuantity,
                returnedQuantity: a.returnedQuantity,
                repairPartId: a.repairPartId,
                repairDetailId: detailId,
                sparePartLotId: a.sparePartLotId,
                repairMaterialAllocationId: a.repairMaterialAllocationId,
                unitCost: a.unitCost,
                containerName: a.containerName || '1',
                locationCode: a.locationCode || 'Chưa gán',
                locationName: a.locationName || '',
                note: a.returnedQuantity > 0 ? `Đã hoàn trả ${a.returnedQuantity} cái về kho`
                  : a.usedQuantity != null ? 'Đã sử dụng' : ''
              })),
              remarks: `Lịch sử xuất linh kiện đợt ${roundNum} cho đơn #${orderId}`
            };
            localList.push(restoredRecord);
          } else {
            // RepairMaterialAllocation chỉ được tạo sau khi KTV thực sự nhận
            // linh kiện qua API issue-materials. Đồng bộ trạng thái phiếu xuất
            // từ backend thay vì yêu cầu Owner xác nhận thủ công.
            localList = localList.map((record) => {
              const matchesOrder = Number(record.repairOrderId) === orderId;
              const matchesDetail = Number(record.repairDetailId) === detailId
                || (typeof record.outboundOrderId === 'string' && record.outboundOrderId.endsWith(`-D${detailId}`));
              const isCancelled = String(record.status || '').startsWith('CANCELLED_');
              if (!matchesOrder || !matchesDetail || isCancelled) return record;
              return {
                ...record,
                status: 'TECHNICIAN_PICKED',
                statusLabel: 'Kỹ thuật viên đã lấy hàng',
                pickedAt: record.pickedAt || firstAlloc.createdAt || new Date().toISOString(),
              };
            });
          }
        }

        if (Array.isArray(onSiteSlips) && onSiteSlips.length > 0) {
          onSiteSlips.forEach((slip) => {
            const idx = localList.findIndex((record) =>
              record.isDispatchRepair
              && (String(record.outboundOrderId) === String(slip.outboundOrderId)
                || (slip.outboundOrderIdRef && Number(record.outboundOrderIdRef) === Number(slip.outboundOrderIdRef)))
            );
            if (idx >= 0) {
              localList[idx] = { ...localList[idx], ...slip, isDispatchRepair: true };
            } else {
              localList.push({ ...slip, isDispatchRepair: true });
            }
          });
        }

        localList = repairOutboundService.cleanAndDeduplicate(localList, mats);
        repairOutboundService.saveAll(localList);
      }
    } catch (e) {
      console.error('Error loading part orders:', e);
      localList = repairOutboundService.cleanAndDeduplicate(localList, []);
      repairOutboundService.saveAll(localList);
    }

    setPartOrders(localList);
    setPartDetail((current) => {
      if (!current) return current;
      return localList.find((record) =>
        Number(record.repairOrderId) === Number(current.repairOrderId)
        && Number(record.repairDetailId || 0) === Number(current.repairDetailId || 0)
      ) || current;
    });
  }, []);

  const loadHandovers = useCallback(async () => {
    setHandoverLoading(true);
    try {
      const outboundOrders = await outboundOrderService.getOrders();
      const statusMap = {
        Draft: 'DRAFT',
        PendingReview: 'WAITING_PICKING',
        Assigned: 'WAITING_PICKING',
        Picking: 'PICKING',
        Inspected: 'INSPECTED',
        PendingDispatch: 'PENDING_DISPATCH',
        Dispatched: 'DISPATCHED',
        Returning: 'RETURNING',
        PartiallyReturned: 'PARTIALLY_RETURNED',
        Returned: 'RETURNED',
        PartiallyReturned: 'PARTIALLY_RETURNED',
        Failed: 'FAILED',
        Completed: 'COMPLETED',
        Failed: 'FAILED',
        Cancelled: 'CANCELLED',
      };
      // Older API versions may omit the inspection summary.
      const summaries = await Promise.all((Array.isArray(outboundOrders) ? outboundOrders : []).map(async (order) => {
        if (typeof order.allInstrumentsMissing === 'boolean' || !['Picking', 'Inspected'].includes(order.status)) return order;
        try {
          const detail = await outboundOrderService.getById(order.outboundOrderId);
          const items = (detail?.items || []).filter((item) => !item.replacedByItemId && !item.removedFromHandover);
          return { ...order, allInstrumentsMissing: items.length > 0 && items.every((item) => ['missing', 'lost'].includes(String(item.status || '').trim().toLowerCase())) };
        } catch (error) {
          console.error('Could not load outbound inspection details:', error);
          return { ...order, allInstrumentsMissing: null };
        }
      }));
      const normalized = summaries.map((order) => ({
        orderHandoverId: order.outboundOrderId,
        handoverCode: order.orderCode,
        outboundOrderId: order.outboundOrderId,
        outboundOrderCode: order.orderCode,
        customerName: order.customerName || 'Khách hàng',
        customerPhone: order.customerPhone || '',
        deliveryAddress: order.deliveryAddress || '',
        saleStaffId: order.createdBy,
        allInstrumentsMissing: order.allInstrumentsMissing ?? null,
        saleStaffName: order.createdByName || 'Sale Staff',
        salesChannel: order.salesChannel || 'Retail',
        expectedDeliveryDate: order.expectedDeliveryDate,
        status: statusMap[effectiveOrderStatus(order)] || effectiveOrderStatus(order),
        instrumentCount: Number(order.itemCount || 0),
        accessoryCount: 0,
        itemCount: Number(order.itemCount || 0),
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      }));
      setHandovers(normalized);
    } catch (cause) {
      console.error('Error loading handovers:', cause);
    } finally {
      setHandoverLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'parts') {
        await loadPartOrders();
      } else if (activeTab === 'handovers') {
        await loadHandovers();
      } else {
        const summaries = await outboundOrderService.getOrders();
        const list = Array.isArray(summaries) ? summaries : [];
        setOrders(list);
      }
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải danh sách phiếu xuất kho.'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, loadPartOrders, loadHandovers]);

  useEffect(() => {
    loadOrders();
    if (activeTab !== 'handovers') loadHandovers();
  }, [activeTab, loadOrders, loadHandovers]);

  useEffect(() => {
    if (activeTab !== 'parts') return undefined;
    let active = true;
    repairService.getOrders()
      .then((repairs) => {
        if (!active) return;
        setTechnicianNamesByRepair(new Map((Array.isArray(repairs) ? repairs : []).map((repair) => [
          Number(repair.repairOrderId),
          repair.technicianName?.trim() || repair.technicianUsername?.trim(),
        ])));
      })
      .catch((cause) => console.error('Error loading repair technician names:', cause));
    return () => { active = false; };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'parts') return undefined;
    const refresh = () => loadPartOrders();
    const intervalId = window.setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', refresh);
    };
  }, [activeTab, loadPartOrders]);

  const setTab = (tab) => {
    if (tab === 'tasks') setSearchParams({ tab: 'tasks' });
    else if (tab === 'parts') setSearchParams({ tab: 'parts' });
    else if (tab === 'handovers') setSearchParams({ tab: 'handovers' });
    else if (tab === 'dispatch') setSearchParams({ tab: 'dispatch' });
    else setSearchParams({});
  };

  const openDetail = async (orderId) => {
    setDetailLoading(true);
    setError('');
    try {
      const data = await outboundOrderService.getById(orderId);
      let normalized = data;
      if (['Picking', 'Inspected'].includes(data?.status)) {
        const handovers = await orderHandoverService.getAll().catch(() => []);
        const handover = (Array.isArray(handovers) ? handovers : [])
          .find((item) => Number(item.outboundOrderId) === Number(orderId));
        const handoverDetail = handover?.orderHandoverId
          ? await orderHandoverService.getById(handover.orderHandoverId).catch(() => null)
          : null;
        const instrumentsComplete = (data.items || []).every((item) => isFinalInspectionStatus(item.status));
        const accessoryItems = (handoverDetail?.items || []).filter((item) => item.itemType === 'ACCESSORY' || item.accessoryId);
        const accessoriesComplete = accessoryItems.every((item) => hasFinalAccessoryInspection(item.notes));
        normalized = { ...data, status: instrumentsComplete && accessoriesComplete ? 'Inspected' : 'Picking' };
      }
      setDetail(normalized);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lấy thông tin chi tiết phiếu xuất kho.'));
    } finally {
      setDetailLoading(false);
    }
  };

  const updateStatus = async (order, newStatus) => {
    setUpdatingId(order.outboundOrderId);
    try {
      await outboundOrderService.update(order.outboundOrderId, {
        orderCode: order.orderCode,
        status: newStatus,
        outboundDate: order.outboundDate,
      });
      await loadOrders();
      if (detail && detail.outboundOrderId === order.outboundOrderId) {
        setDetail((prev) => prev ? { ...prev, status: newStatus } : null);
      }
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể cập nhật trạng thái phiếu xuất kho.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCancelHandover = async (handoverId, reason = '') => {
    try {
      const assignedOutbound = await outboundOrderService.getById(handoverId);
      const beforeCancel = {
        ...assignedOutbound,
        orderHandoverId: assignedOutbound.outboundOrderId,
        handoverCode: assignedOutbound.orderCode,
        outboundOrderId: assignedOutbound.outboundOrderId,
      };
      await outboundOrderService.update(assignedOutbound.outboundOrderId, {
        orderCode: assignedOutbound.orderCode,
        outboundDate: assignedOutbound.outboundDate,
        status: 'Cancelled',
        notes: reason ? `Lý do hủy đơn: ${reason}` : 'Đơn xuất hàng đã bị hủy bởi Sale Staff.',
      });
      const cancelled = { ...beforeCancel, status: 'CANCELLED', cancellationReason: reason };
      const saleDisplayName = user?.fullName || user?.username || 'Sale Staff';
      const notification = isSaleStaff
        ? buildHandoverCancelledForOwnerNotification(cancelled, saleDisplayName)
        : buildHandoverCancelledNotification(cancelled);
      if (notification) notificationService.add(notification);
      if (assignedOutbound?.assignedTo) {
        notificationService.add({
          dedupKey: `handover_cancelled_assignee_${handoverId}_${assignedOutbound.assignedTo}`,
          type: 'OUTBOUND_ORDER_CANCELLED', role: 'WAREHOUSE_STAFF',
          targetUserId: assignedOutbound.assignedTo,
          targetUsername: assignedOutbound.assignedStaffName,
          title: 'Đơn xuất hàng đã bị hủy',
          desc: `Sale Staff đã hủy đơn ${beforeCancel?.handoverCode || `#${handoverId}`}. Vui lòng xử lý hàng đã soạn theo nhiệm vụ được hiển thị.`,
          data: { outboundOrderId: assignedOutbound.outboundOrderId, handoverId: assignedOutbound.outboundOrderId },
        });
      }
      const technicianIds = [...new Set((assignedOutbound?.items || [])
        .map((item) => Number(item.repairTechnicianId)).filter((id) => id > 0))];
      technicianIds.forEach((technicianId) => notificationService.add({
        dedupKey: `handover_cancelled_technician_${handoverId}_${technicianId}`,
        type: 'OUTBOUND_ORDER_CANCELLED', role: 'REPAIR_TECHNICIAN', targetUserId: technicianId,
        title: 'Đơn xuất hàng đã bị hủy',
        desc: `Sale Staff đã hủy đơn ${beforeCancel?.handoverCode || `#${handoverId}`}. Chỉ tiếp tục các Đơn sửa đã có báo cáo kiểm định; các Đơn sửa còn lại đã được hủy.`,
        data: { outboundOrderId: assignedOutbound?.outboundOrderId, handoverId: assignedOutbound?.outboundOrderId },
      }));
      await Promise.all([loadHandovers(), loadOrders()]);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể hủy đơn xuất hàng.'));
    }
  };

  const handleExportHandover = async (handover) => {
    if (!handover?.orderHandoverId || exportingHandoverId != null) return;

    const confirmed = await modal.confirm({
      title: 'Xuất hàng',
      message: `Xác nhận xuất các sản phẩm đạt của đơn ${handover.handoverCode}? Hệ thống sẽ tạo đơn chờ giao hàng.`,
      confirmText: 'Xuất hàng',
      variant: 'primary',
    });
    if (!confirmed) return;

    setExportingHandoverId(handover.orderHandoverId);
    setError('');
    try {
      await orderHandoverService.finalize(handover.orderHandoverId);
      const notification = buildOutboundReadyForDispatchNotification({
        outboundOrderId: handover.outboundOrderId,
        orderCode: handover.outboundOrderCode || handover.handoverCode,
        status: 'PendingDispatch',
        updatedAt: new Date().toISOString(),
      });
      if (notification) notificationService.add(notification);
      await Promise.all([loadHandovers(), loadOrders()]);
      await modal.alert('Đã xuất hàng và tạo đơn chờ giao thành công.', 'Thành công', { variant: 'success' });
    } catch (cause) {
      const message = apiErrorMessage(cause, cause?.message || 'Không thể xuất hàng.');
      setError(message);
      await modal.alert(message, 'Không thể xuất hàng', { variant: 'danger' });
    } finally {
      setExportingHandoverId(null);
    }
  };

  const keyword = search.trim().toLowerCase();

  const currentUserId = Number(user?.userId || user?.id || 0);
  const currentUsername = String(user?.username || '').trim().toLowerCase();
  const additionalWarehouseOrderIds = new Set(
    notificationService.getAll()
      .filter((notification) =>
        notification.type === 'OUTBOUND_ORDER_ASSIGNED'
        && notification.data?.assignmentScope === 'WAREHOUSE_PICKING'
        && (
          (currentUserId > 0 && Number(notification.targetUserId) === currentUserId)
          || (currentUsername && String(notification.targetUsername || '').trim().toLowerCase() === currentUsername)
        )
      )
      .map((notification) => Number(notification.data?.outboundOrderId))
      .filter(Number.isFinite)
  );
  const taskOrders = orders.filter((item) => {
    if (item.status === 'PendingReview') return false;
    const isPrimaryAssignee = currentUserId > 0 && Number(item.assignedTo) === currentUserId;
    const isAdditionalWarehouseAssignee = isWarehouseStaff
      && additionalWarehouseOrderIds.has(Number(item.outboundOrderId));
    return isPrimaryAssignee || isAdditionalWarehouseAssignee;
  });
  const visibleOrderItems = activeTab === 'tasks' ? taskOrders : orders;

  const filteredOrderItems = visibleOrderItems.filter((item) => {
    const matchesKeyword = !keyword || String(item.orderCode || '').toLowerCase().includes(keyword)
      || String(item.assignedStaffName || '').toLowerCase().includes(keyword)
      || (item.repairTechnicianNames || []).some((name) => String(name).toLowerCase().includes(keyword));
    const matchesStatus = !statusFilter || effectiveOrderStatus(item) === statusFilter;
    const outboundTime = item.issuedAt ? new Date(item.issuedAt).getTime() : null;
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
    return matchesKeyword && matchesStatus
      && (fromTime === null || (outboundTime !== null && outboundTime >= fromTime))
      && (toTime === null || (outboundTime !== null && outboundTime <= toTime));
  });

  const getPartTechnicianName = (item) => technicianNamesByRepair.get(Number(item.repairOrderId))
    || item.technicianName;

  const filteredPartItems = partOrders.filter((item) => {
    const matchesKeyword = !keyword
      || String(item.orderCode || '').toLowerCase().includes(keyword)
      || String(getPartTechnicianName(item) || '').toLowerCase().includes(keyword)
      || String(item.technicianName || '').toLowerCase().includes(keyword)
      || String(item.instrumentSerial || '').toLowerCase().includes(keyword)
      || (item.items || []).some((p) => p.partName?.toLowerCase().includes(keyword));
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const outboundTime = new Date(item.outboundDate).getTime();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
    return matchesKeyword && matchesStatus
      && (fromTime === null || outboundTime >= fromTime)
      && (toTime === null || outboundTime <= toTime);
  });

  const filteredHandoverItems = handovers.filter((item) => {
    const matchesKeyword = !keyword
      || String(item.handoverCode || '').toLowerCase().includes(keyword)
      || String(item.customerName || '').toLowerCase().includes(keyword)
      || String(item.customerPhone || '').toLowerCase().includes(keyword)
      || String(item.saleStaffName || '').toLowerCase().includes(keyword);
    const matchesStatus = !statusFilter
      || (statusFilter === 'WAITING_PICKING'
          ? (item.status === 'WAITING_PICKING' || item.status === 'OUTBOUND_CREATED')
          : item.status === statusFilter);
    const itemTime = new Date(item.createdAt).getTime();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
    return matchesKeyword && matchesStatus
      && (fromTime === null || itemTime >= fromTime)
      && (toTime === null || itemTime <= toTime);
  });

  const filteredItems = activeTab === 'parts'
    ? filteredPartItems
    : (activeTab === 'handovers' ? filteredHandoverItems : filteredOrderItems);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const items = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const outboundQuantityLabel = (order) => {
    const handover = handovers.find((item) =>
      String(item.outboundOrderId) === String(order.outboundOrderId)
    );
    if (!handover) return `${order.itemCount || 0} đàn`;

    const instrumentCount = Number(handover.instrumentCount || 0);
    const accessoryCount = Number(handover.accessoryCount || 0);
    const parts = [`${instrumentCount} đàn`];
    if (accessoryCount > 0) parts.push(`${accessoryCount} phụ kiện`);
    return parts.join(' · ');
  };

  useEffect(() => { setPage(1); }, [search, statusFilter, dateFrom, dateTo, activeTab]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  const tabStatuses = activeTab === 'parts' ? PART_STATUS_LIST
    : activeTab === 'handovers' ? HANDOVER_STATUS_LIST : ORDER_STATUS_LIST;
  const statusOptions = [{ value: '', label: 'Tất cả' }, ...tabStatuses];
  const fromDateLabel = activeTab === 'handovers' ? 'Từ ngày gửi' : 'Từ ngày xuất';
  const toDateLabel = activeTab === 'handovers' ? 'Đến ngày gửi' : 'Đến ngày xuất';
  const hasFilters = Boolean(search || statusFilter || dateFrom || dateTo);
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
  };

  const deleteOrder = async (order) => {
    const handover = handovers.find((item) => String(item.outboundOrderId) === String(order.outboundOrderId));
    if (handover) {
      const reason = await modal.prompt({
        title: 'Hủy đơn',
        message: `Hủy đơn xuất hàng ${handover.handoverCode}? Sale Staff phụ trách sẽ nhận được thông báo.`,
        placeholder: 'Lý do hủy đơn (tùy chọn)',
        confirmText: 'Hủy đơn',
        variant: 'danger',
      });
      if (reason !== null) await handleCancelHandover(handover.orderHandoverId, reason);
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Xóa đơn xuất kho',
      message: `Xóa đơn xuất kho ${order.orderCode}?`,
      confirmText: 'Xóa đơn',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await outboundOrderService.remove(order.outboundOrderId);
      await loadOrders();
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể xóa đơn xuất kho.')); }
  };

  const formatDate = (value) => formatDateTime(value);

  const formatStatus = (status) => {
    const rawStatus = String(status || '').trim();
    const matchedKey = Object.keys(STATUS_MAP).find((key) => key.toLowerCase() === rawStatus.toLowerCase());
    const config = STATUS_MAP[matchedKey] || { label: rawStatus || 'Chưa xác định', class: 'default' };
    return <span className={`outbound-status ${config.class}`}>{config.label}</span>;
  };

  const formatPartStatus = (status) => {
    switch (status) {
      case 'WAITING_TECHNICIAN_PICKUP':
        return <span className="outbound-status waiting_technician_pickup">Chờ repair technician nhận hàng</span>;
      case 'TECHNICIAN_PICKED':
        return <span className="outbound-status technician_picked">Kỹ thuật viên đã lấy hàng</span>;
      case 'CANCELLED_PART_WASTED':
        return <span className="outbound-status cancelled_part_wasted">Hủy sửa chữa và hao hụt linh kiện</span>;
      case 'CANCELLED_PART_RETURNED':
        return <span className="outbound-status cancelled_part_returned">Hủy đơn sửa chữa và hoàn hàng</span>;
      default:
        return <span className="outbound-status default">{status}</span>;
    }
  };

  const formatHandoverStatus = (item) => {
    const status = String(item?.status || '').trim().toUpperCase();
    const config = HANDOVER_STATUS_MAP[status] || {
      label: status || 'Chưa xác định',
      className: 'default',
    };
    return (
      <span className={`outbound-status ${config.className}`}>
        {config.label}
      </span>
    );
  };

  const totalCount = activeTab === 'tasks' ? taskOrders.length : orders.length;
  const statusCountSource = activeTab === 'tasks' ? taskOrders : orders;
  const assignedCount = statusCountSource.filter((o) => ['Draft', 'PendingReview'].includes(o.status)).length;
  const pickingCount = statusCountSource.filter((o) => ['Assigned', 'Picking'].includes(o.status)).length;
  const inspectedCount = statusCountSource.filter((o) => o.status === 'Inspected').length;
  const completedCount = statusCountSource.filter((o) => ['Completed', 'PendingDispatch', 'Dispatched'].includes(o.status)).length;

  const waitingPickupCount = partOrders.filter((p) => p.status === 'WAITING_TECHNICIAN_PICKUP').length;
  const pickedCount = partOrders.filter((p) => p.status === 'TECHNICIAN_PICKED').length;
  const cancelledCount = partOrders.filter((p) => p.status?.startsWith('CANCELLED')).length;

  const pendingHandoverCount = handovers.filter((h) => h.status === 'PENDING').length;
  const createdHandoverCount = handovers.filter((h) => h.status === 'WAITING_PICKING' || h.status === 'OUTBOUND_CREATED').length;
  const inspectedHandoverCount = handovers.filter((h) => h.status === 'INSPECTED').length;
  const pendingDispatchHandoverCount = handovers.filter((h) => h.status === 'PENDING_DISPATCH').length;
  const dispatchedHandoverCount = handovers.filter((h) => ['DISPATCHED', 'DELIVERING'].includes(h.status)).length;
  const completedHandoverCount = handovers.filter((h) => h.status === 'COMPLETED').length;
  const cancelledHandoverCount = handovers.filter((h) => h.status === 'CANCELLED' || h.status === 'RETURNED').length;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <div className="outbound-content outbound-management">
          <header className={`outbound-heading${activeTab === 'handovers' && isSaleStaff ? ' outbound-heading-has-action' : ''}`}>
            <div>
              <span className="outbound-eyebrow"><Truck size={16} /> Quản lý xuất hàng</span>
              <h1>
                {activeTab === 'tasks'
                  ? 'Danh sách nhiệm vụ xuất hàng'
                  : (activeTab === 'parts'
                    ? 'Xuất linh kiện sửa chữa'
                    : (activeTab === 'handovers'
                      ? 'Đơn xuất hàng'
                      : (activeTab === 'dispatch'
                        ? 'Quản lý đơn đang xuất'
                        : 'Quản lý xuất hàng')))}
              </h1>
            </div>
            {activeTab === 'handovers' && isSaleStaff && (
              <div className="outbound-heading-actions">
                <button
                  type="button"
                  className="outbound-button primary"
                  onClick={() => setShowCreateHandoverModal(true)}
                  aria-label="Tạo đơn xuất hàng"
                >
                  <Plus size={18} /><span className="outbound-create-full">Tạo đơn xuất hàng</span><span className="outbound-create-short">Tạo đơn</span>
                </button>
              </div>
            )}
          </header>

          {activeTab === 'dispatch' ? (
            <DispatchOrders embedded={true} />
          ) : (
            <>
              {activeTab === 'orders' && (
                <div className="outbound-stats-grid">
                  <div className="outbound-stat-card">
                    <div className="outbound-stat-icon purple"><Truck size={22} /></div>
                    <div>
                      <span className="outbound-stat-label">Tổng đơn xuất kho</span>
                      <strong className="outbound-stat-value">{totalCount}</strong>
                    </div>
                  </div>
                  <div className="outbound-stat-card">
                    <div className="outbound-stat-icon blue"><PackageCheck size={22} /></div>
                    <div>
                      <span className="outbound-stat-label">Chờ soạn hàng</span>
                      <strong className="outbound-stat-value">{assignedCount}</strong>
                    </div>
                  </div>
                  <div className="outbound-stat-card">
                    <div className="outbound-stat-icon green"><CheckCircle2 size={22} /></div>
                    <div>
                      <span className="outbound-stat-label">Đang xử lý / Hoàn tất</span>
                      <strong className="outbound-stat-value">{pickingCount + inspectedCount + completedCount}</strong>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'handovers' && (
            <div className="outbound-stats-grid">
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon purple"><Send size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Tổng đơn xuất hàng</span>
                  <strong className="outbound-stat-value">{handovers.length}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon orange"><Clock size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Chờ xem xét</span>
                  <strong className="outbound-stat-value">{pendingHandoverCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon blue"><PackageCheck size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Chờ soạn hàng</span>
                  <strong className="outbound-stat-value">{createdHandoverCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon green"><CheckCircle2 size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đã kiểm hàng</span>
                  <strong className="outbound-stat-value">{inspectedHandoverCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon orange"><Truck size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Chờ xuất</span>
                  <strong className="outbound-stat-value">{pendingDispatchHandoverCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon orange" style={{ background: '#eff6ff', color: '#2563eb' }}><Truck size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đã xuất / Đang giao</span>
                  <strong className="outbound-stat-value">{dispatchedHandoverCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon green"><CheckCircle2 size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đã hoàn thành</span>
                  <strong className="outbound-stat-value">{completedHandoverCount}</strong>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tasks' && (
            <div className="outbound-stats-grid">
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon purple"><ClipboardList size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Tổng nhiệm vụ</span>
                  <strong className="outbound-stat-value">{totalCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon orange"><Clock size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Chờ soạn hàng</span>
                  <strong className="outbound-stat-value">{assignedCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon blue"><PackageCheck size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đang soạn hàng</span>
                  <strong className="outbound-stat-value">{pickingCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon green"><CheckCircle2 size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đã hoàn thành</span>
                  <strong className="outbound-stat-value">{completedCount}</strong>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'parts' && (
            <div className="outbound-stats-grid">
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon purple"><Wrench size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Tổng phiếu xuất LK</span>
                  <strong className="outbound-stat-value">{partOrders.length}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon orange"><Clock size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Chờ KTV nhận hàng</span>
                  <strong className="outbound-stat-value">{waitingPickupCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon green"><CheckCircle2 size={22} /></div>
                <div>
                  <span className="outbound-stat-label">KTV đã lấy hàng</span>
                  <strong className="outbound-stat-value">{pickedCount}</strong>
                </div>
              </div>
              <div className="outbound-stat-card">
                <div className="outbound-stat-icon blue"><PackageCheck size={22} /></div>
                <div>
                  <span className="outbound-stat-label">Đã hủy / Hoàn hàng</span>
                  <strong className="outbound-stat-value">{cancelledCount}</strong>
                </div>
              </div>
            </div>
          )}

          {error && <div className="outbound-alert" role="alert">{error}</div>}

          <section className="outbound-card">
            <div className="outbound-toolbar">
              <div className="outbound-filters">
                <label className="outbound-search">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={
                      activeTab === 'tasks'
                        ? 'Tìm mã phiếu, nhân viên...'
                        : (activeTab === 'parts'
                          ? 'Tìm mã phiếu, KTV, đàn, linh kiện...'
                          : (activeTab === 'handovers'
                            ? 'Tìm mã đơn xuất, khách hàng, SĐT, sale...'
                            : 'Tìm mã phiếu...'))
                    }
                  />
                </label>
                <div className="outbound-filter-field outbound-status-filter">
                  <label htmlFor={STATUS_FILTER_ID}>Trạng thái</label>
                  {isMobile ? (
                    <MobileSelect id={STATUS_FILTER_ID} label="Trạng thái" value={statusFilter} onChange={setStatusFilter} options={statusOptions} />
                  ) : (
                    <select id={STATUS_FILTER_ID} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                      {statusOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  )}
                </div>
                <div className="outbound-filter-field">
                  <label htmlFor={FROM_DATE_FILTER_ID}>{fromDateLabel}</label>
                  <MobileDatePicker id={FROM_DATE_FILTER_ID} label={fromDateLabel} value={dateFrom} max={dateTo || undefined} onChange={setDateFrom} />
                </div>
                <div className="outbound-filter-field">
                  <label htmlFor={TO_DATE_FILTER_ID}>{toDateLabel}</label>
                  <MobileDatePicker id={TO_DATE_FILTER_ID} label={toDateLabel} value={dateTo} min={dateFrom || undefined} onChange={setDateTo} />
                </div>
                <button type="button" className="outbound-clear-filter" onClick={clearFilters} disabled={!hasFilters}>
                  <FilterX size={17} /> Xóa lọc
                </button>
              </div>
              <strong className="outbound-toolbar-counter">
                Hiển thị {filteredItems.length} / {
                  activeTab === 'parts'
                    ? partOrders.length
                    : (activeTab === 'handovers' ? handovers.length : visibleOrderItems.length)
                }{' '}
                {activeTab === 'tasks' ? 'nhiệm vụ' : (activeTab === 'parts' ? 'phiếu LK' : (activeTab === 'handovers' ? 'đơn xuất hàng' : 'đơn'))}
              </strong>
            </div>

            <div className="outbound-table-wrap">
              <table className="outbound-table outbound-records-table" role="table" aria-label="Danh sách xuất hàng">
                <thead role="rowgroup">
                  {activeTab === 'parts' ? (
                    <tr role="row">
                      <th>STT</th>
                      <th>Mã phiếu</th>
                      <th>Đơn sửa chữa / Đàn</th>
                      <th>Kỹ thuật viên</th>
                      <th>Linh kiện xuất kho</th>
                      <th>Ngày tạo phiếu</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  ) : activeTab === 'handovers' ? (
                    <tr role="row">
                      <th>STT</th>
                      <th>Mã đơn xuất</th>
                      <th>Khách hàng</th>
                      <th>Sale phụ trách</th>
                      <th>Kênh bán</th>
                      <th>Số lượng</th>
                      <th>Ngày gửi</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  ) : (
                    <tr role="row">
                      <th style={{ width: '50px', textAlign: 'center' }}>STT</th>
                      <th>Mã phiếu</th>
                      <th>Số lượng</th>
                      <th>Nhân viên phụ trách</th>
                      <th>Ngày xuất</th>
                      <th>Trạng thái</th>
                      <th>Ngày tạo</th>
                      <th style={{ textAlign: 'right' }}>Thao tác</th>
                    </tr>
                  )}
                </thead>
                <tbody role="rowgroup">
                  {loading && <UnifiedTableLoading colSpan={activeTab === 'handovers' ? 9 : 8} message="Đang tải dữ liệu xuất kho..." />}
                  {!loading && items.length === 0 && (
                    <tr role="row">
                      <td role="cell" colSpan={activeTab === 'handovers' ? 9 : 8} className="outbound-empty">
                        <PackageOpen size={28} />
                        {activeTab === 'tasks'
                          ? 'Chưa có nhiệm vụ xuất kho.'
                          : (activeTab === 'parts'
                            ? 'Chưa có đơn xuất linh kiện sửa chữa nào.'
                            : (activeTab === 'handovers'
                              ? 'Chưa có đơn xuất hàng nào từ Sale Staff.'
                              : 'Chưa có đơn xuất kho.'))}
                      </td>
                    </tr>
                  )}

                  {/* Render Part Orders Table */}
                  {!loading && activeTab === 'parts' && items.map((item, index) => (
                    <tr role="row" key={item.outboundOrderId || index}>
                      <td role="cell" data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td role="cell" data-label="Mã phiếu">
                        <button
                          type="button"
                          className="outbound-inventory-btn"
                          title="Nhấn để xem chi tiết phiếu xuất linh kiện"
                          onClick={() => setPartDetail(item)}
                        >
                          <Wrench size={13} />
                          <span>{item.orderCode}</span>
                        </button>
                      </td>
                      <td role="cell" data-label="Đơn sửa chữa / Đàn">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <strong>#{item.repairOrderId}</strong>
                          <span style={{ fontSize: '11px', color: '#667085' }}>Serial: {item.instrumentSerial}</span>
                        </div>
                      </td>
                      <td role="cell" data-label="Kỹ thuật viên">
                        <span className="outbound-staff-badge">
                          <User size={13} />
                          {getPartTechnicianName(item) || 'Chưa phân công'}
                        </span>
                      </td>
                      <td role="cell" data-label="Linh kiện xuất kho">
                        {(() => {
                          const orderMats = (allRepairMaterials || []).filter(m => 
                            Number(m.repairOrderId) === Number(item.repairOrderId) &&
                            (item.repairDetailId && m.repairDetailId ? Number(m.repairDetailId) === Number(item.repairDetailId) : true)
                          );
                          const totalReturned = item.status === 'CANCELLED_PART_RETURNED'
                            ? (item.items?.reduce((sum, p) => sum + (p.quantity || 1), 0) || 0)
                            : item.isDispatchRepair
                              ? (item.items || []).reduce((sum, part) => sum + (Number(part.returnedQuantity) || 0), 0)
                              : orderMats.reduce((sum, m) => sum + (Number(m.returnedQuantity) || 0), 0);
                          return (
                            <div>
                              <strong>{item.items?.length || 0} loại ({item.items?.reduce((sum, p) => sum + (p.quantity || 1), 0) || 0} cái)</strong>
                              {totalReturned > 0 && (
                                <div style={{ fontSize: '11px', color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '2px', background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                                  ↩ Đã hoàn: {totalReturned} cái
                                </div>
                              )}
                              <div className="outbound-part-summary">
                                {item.items?.map((p) => `${p.partName} (x${p.quantity})`).join(', ')}
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td role="cell" data-label="Ngày tạo phiếu">{formatDate(item.outboundDate)}</td>
                      <td role="cell" data-label="Trạng thái">{formatPartStatus(item.status)}</td>
                      <td role="cell" data-label="Thao tác">
                        <div className="outbound-row-actions">
                          <button type="button" title="Xem chi tiết phiếu xuất linh kiện" onClick={() => setPartDetail(item)}>
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title={item.isDispatchRepair ? 'Xem yêu cầu sửa chữa tận nơi' : `Xem đơn sửa chữa #${item.repairOrderId}`}
                            style={{ color: '#7c3aed' }}
                            onClick={() => navigate(item.isDispatchRepair
                              ? `/outbound-orders?tab=dispatch&orderId=${item.outboundOrderIdRef}`
                              : `/repair/${item.repairOrderId}`)}
                          >
                            <Wrench size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Render Handover Table */}
                  {!loading && activeTab === 'handovers' && items.map((item, index) => (
                    <tr role="row" key={item.orderHandoverId || index}>
                      <td role="cell" data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td role="cell" data-label="Mã đơn xuất">
                        <button
                          type="button"
                          className="outbound-inventory-btn"
                          title="Nhấn để xem chi tiết đơn xuất hàng"
                          onClick={() => setSelectedHandover(item)}
                        >
                          <Send size={13} />
                          <span>{item.handoverCode}</span>
                        </button>
                      </td>
                      <td role="cell" data-label="Khách hàng">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <strong>{item.customerName}</strong>
                          {item.customerPhone && (
                            <span style={{ fontSize: '11px', color: '#667085' }}>{item.customerPhone}</span>
                          )}
                        </div>
                      </td>
                      <td role="cell" data-label="Sale phụ trách">
                        <span className="outbound-staff-badge">
                          <User size={13} />
                          {item.saleStaffName || 'Sale Staff'}
                        </span>
                      </td>
                      <td role="cell" data-label="Kênh bán">
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#475467' }}>
                          {item.salesChannel || 'Retail'}
                        </span>
                      </td>
                      <td role="cell" data-label="Số lượng">
                        <div>
                          <strong>
                            {item.instrumentCount || 0} đàn
                            {(item.accessoryCount || 0) > 0 && ` · ${item.accessoryCount} phụ kiện`}
                          </strong>
                          {item.totalAmount > 0 && (
                            <div style={{ fontSize: '11px', color: '#059669', fontWeight: 700, marginTop: '2px' }}>
                              {new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(item.totalAmount)}
                            </div>
                          )}
                        </div>
                      </td>
                      <td role="cell" data-label="Ngày gửi">{formatDate(item.createdAt)}</td>
                      <td role="cell" data-label="Trạng thái">
                        {formatHandoverStatus(item)}
                      </td>
                      <td role="cell" data-label="Thao tác">
                        <div className="outbound-row-actions">
                          <button
                            type="button"
                            title="Xem chi tiết đơn xuất hàng"
                            aria-label={`Xem chi tiết đơn xuất hàng ${item.handoverCode || ''}`}
                            onClick={() => setSelectedHandover(item)}
                          >
                            <Eye size={16} />
                          </button>
                          {isSaleStaff && item.status === 'INSPECTED' && item.allInstrumentsMissing === false && (
                            <button
                              type="button"
                              title={exportingHandoverId === item.orderHandoverId ? 'Đang xuất hàng...' : 'Xuất hàng'}
                              aria-label={`Xuất hàng đơn ${item.handoverCode || ''}`}
                              disabled={exportingHandoverId != null}
                              onClick={() => handleExportHandover(item)}
                            >
                              <Truck size={16} />
                            </button>
                          )}
                          {isSaleStaff && ['PENDING', 'WAITING_PICKING', 'OUTBOUND_CREATED', 'PICKING', 'INSPECTED', 'PENDING_DISPATCH'].includes(item.status) && (
                            <button
                              type="button"
                              title="Chỉnh sửa đơn xuất hàng"
                              aria-label={`Chỉnh sửa đơn xuất hàng ${item.handoverCode}`}
                              onClick={() => {
                                setEditingHandover(item);
                                setShowCreateHandoverModal(true);
                              }}
                            >
                              <Pencil size={16} />
                            </button>
                          )}
                          {isSaleStaff && item.allInstrumentsMissing && currentUserId > 0 && Number(item.saleStaffId) === currentUserId && ['PICKING', 'INSPECTED'].includes(item.status) && (
                            <button type="button" className="danger" title="Hủy đơn có tất cả đàn không tìm thấy" aria-label={`Hủy đơn xuất hàng ${item.handoverCode}`}
                              disabled={deletingMissingOrderId != null} onClick={async () => {
                                const confirmed = await modal.confirm({ title: 'Hủy đơn xuất hàng', message: `Tất cả đàn trong đơn ${item.handoverCode} đã được báo không tìm thấy. Hủy đơn và hoàn phụ kiện còn lại về kho?`, confirmText: 'Hủy đơn', variant: 'danger' });
                                if (!confirmed) return;
                                setDeletingMissingOrderId(item.orderHandoverId);
                                try {
                                  await outboundOrderService.cancelMissing(item.outboundOrderId);
                                  setStatusFilter('');
                                  setPage(1);
                                  await Promise.all([loadHandovers(), loadOrders()]);
                                } catch (cause) { await modal.alert(apiErrorMessage(cause, 'Không thể hủy đơn xuất hàng.'), 'Không thể hủy đơn', { variant: 'danger' }); }
                                finally { setDeletingMissingOrderId(null); }
                              }}><X size={16} /></button>
                          )}
                          {isSaleStaff && !item.allInstrumentsMissing && ['PENDING', 'WAITING_PICKING', 'PICKING'].includes(item.status) && (
                            <button
                              type="button"
                              title="Hủy đơn xuất hàng"
                              aria-label={`Hủy đơn xuất hàng ${item.handoverCode}`}
                              className="danger"
                              onClick={async () => {
                                const reason = await modal.prompt({
                                  title: 'Hủy đơn xuất hàng',
                                  message: `Hủy đơn xuất hàng ${item.handoverCode}? Nhập lý do (tùy chọn):`,
                                  placeholder: 'Lý do hủy đơn xuất hàng...',
                                  variant: 'danger',
                                  confirmText: 'Xác nhận hủy',
                                });
                                if (reason !== null) {
                                  await handleCancelHandover(item.orderHandoverId, reason);
                                }
                              }}
                            >
                              <X size={16} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Render Outbound Orders Table */}
                  {!loading && activeTab !== 'parts' && activeTab !== 'handovers' && items.map((item, index) => (
                    <tr role="row" key={item.outboundOrderId}>
                      <td role="cell" data-label="STT" style={{ textAlign: 'center' }}><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td role="cell" data-label="Mã phiếu">
                        <button
                          type="button"
                          className="outbound-inventory-btn"
                          title="Nhấn để xem chi tiết đơn xuất kho"
                          onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}?mode=view`)}
                        >
                          <FileText size={13} />
                          <span>{item.orderCode}</span>
                        </button>
                      </td>
                      <td role="cell" data-label="Số lượng">
                        <span className="outbound-count-pill">
                          <Package size={13} />
                          <strong>{outboundQuantityLabel(item)}</strong>
                        </span>
                      </td>
                      <td role="cell" data-label="Nhân viên phụ trách">
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '6px' }}>
                          <span className="outbound-staff-badge">
                            <User size={13} />
                            Nhân viên kho: {item.assignedStaffName || 'Chưa phân công'}
                          </span>
                          {item.requiresTechnician !== false && (
                            <span className="outbound-staff-badge">
                              <Wrench size={13} />
                              Kỹ thuật viên: {(item.repairTechnicianNames || []).join(', ') || 'Chưa phân công'}
                            </span>
                          )}
                        </div>
                      </td>
                      <td role="cell" className="outbound-issued-date" data-label="Ngày xuất">
                        {item.issuedAt ? formatDate(item.issuedAt) : '—'}
                      </td>
                      <td role="cell" data-label="Trạng thái">
                        {formatStatus(effectiveOrderStatus(item))}
                      </td>
                      <td role="cell" data-label="Ngày tạo">{formatDate(item.createdAt)}</td>
                      <td role="cell" data-label="Thao tác" style={{ textAlign: 'right' }}>
                        <div className="outbound-row-actions" style={{ justifyContent: 'flex-end' }}>
                          {activeTab === 'tasks' ? (
                            ['Inspected', 'PendingDispatch', 'Dispatched', 'Completed'].includes(item.status) ? (
                            <button
                              type="button"
                              title="Xem chi tiết đơn xuất"
                              aria-label={`Xem chi tiết đơn xuất ${item.orderCode || ''}`}
                              onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}?mode=view`)}
                            >
                              <Eye size={16} />
                            </button>
                            ) : item.status === 'Cancelled' && Number(item.restockPendingCount) > 0 ? (
                            <button
                              type="button"
                              className="action-btn primary-action"
                              title="Mở chi tiết để xác nhận xếp lại kho"
                              onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}?mode=picking`)}
                            >
                              <Eye size={15} />
                              <span>Xem chi tiết trả kho</span>
                            </button>
                            ) : isWarehouseStaff && ['Returning', 'Returned', 'Failed', 'PartiallyReturned'].includes(item.status) ? (
                            <button type="button" className="action-btn primary-action"
                              onClick={() => navigate(`/staff/return-storage?orderId=${item.outboundOrderId}`)}>
                              <PackageCheck size={15} /><span>Xem nhiệm vụ cất hàng</span>
                            </button>
                            ) : item.status === 'Cancelled' ? (
                            <span
                              className="outbound-staff-badge"
                              title="Hàng của đơn đã hủy đã được xử lý và xếp lại vào kho"
                            >
                              <PackageCheck size={15} />
                              Đã xếp lại vào kho
                            </span>
                            ) : (
                            <button
                              type="button"
                              className="action-btn primary-action"
                              title="Tiến hành nhặt hàng"
                              onClick={async () => {
                                if (item.status === 'Draft' || item.status === 'Assigned') {
                                  try {
                                    await updateStatus(item, 'Picking');
                                  } catch (err) {
                                    console.error('Error auto-updating status to Picking:', err);
                                  }
                                }
                                navigate(`/outbound-orders/${item.outboundOrderId}?mode=picking`);
                              }}
                            >
                              <PackageCheck size={15} />
                              <span>Nhặt hàng</span>
                            </button>
                            )
                          ) : (
                            <>
                              <button
                                type="button"
                                title="Xem chi tiết"
                                aria-label={`Xem chi tiết đơn ${item.orderCode || ''}`}
                                onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}?mode=view`)}
                              >
                                <Eye size={16} />
                              </button>
                              {!isStaff
                                && !handovers.some((h) => String(h.outboundOrderId) === String(item.outboundOrderId))
                                && ['Draft', 'PendingReview', 'Assigned', 'Picking', 'Inspected'].includes(item.status) && (
                                <button
                                  type="button"
                                  title="Xóa đơn"
                                  className="danger"
                                  onClick={() => deleteOrder(item)}
                                >
                                  <Trash2 size={16} />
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

            {!loading && filteredItems.length > 0 && (
              <footer className="outbound-pagination">
                <PaginationSummary count={items.length} total={filteredItems.length} label="đơn" />
                <Pagination page={page} totalPages={totalPages} onChange={setPage} pageSize={PAGE_SIZE} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} />
              </footer>
            )}
          </section>
            </>
          )}

          {/* Create Handover Modal */}
          {showCreateHandoverModal && isSaleStaff && (
            <CreateHandoverModal
              isOpen={showCreateHandoverModal}
              initialHandover={editingHandover}
              onClose={() => { setShowCreateHandoverModal(false); setEditingHandover(null); }}
              onSuccess={async () => {
                setShowCreateHandoverModal(false);
                setEditingHandover(null);
                await Promise.all([loadHandovers(), loadOrders()]);
              }}
            />
          )}

          {/* Handover Detail Modal */}
          {selectedHandover && (
            <HandoverDetailModal
              handoverSummary={selectedHandover}
              onClose={closeHandoverDetail}
              isOwnerOrAdmin={isOwnerOrAdmin}
              isSaleStaff={isSaleStaff}
              currentUserId={currentUserId}
              onEdit={(handover) => {
                closeHandoverDetail();
                setEditingHandover(handover);
                setShowCreateHandoverModal(true);
              }}
              onUpdated={async () => {
                setStatusFilter('');
                setPage(1);
                await Promise.all([loadHandovers(), loadOrders()]);
              }}
              onCreateOutbound={(ho) => {
                closeHandoverDetail();
                navigate(`/outbound-orders/create?handoverId=${ho.orderHandoverId}`);
              }}
              onCancel={async (handoverId, reason) => {
                await handleCancelHandover(handoverId, reason);
              }}
            />
          )}

          {/* Existing Outbound Order Detail Modal */}
          {(detail || detailLoading) && (
            <div className="outbound-modal-backdrop" onMouseDown={() => !detailLoading && setDetail(null)}>
              <section className="outbound-modal outbound-managed-modal" role="dialog" aria-modal="true" aria-label="Chi tiết đơn xuất kho" onMouseDown={(event) => event.stopPropagation()}>
                {detailLoading ? (
                  <div className="outbound-modal-loading">Đang tải chi tiết...</div>
                ) : (
                  <>
                    <header>
                      <div>
                        <span>CHI TIẾT PHIẾU XUẤT</span>
                        <h2>{detail.orderCode}</h2>
                      </div>
                      <button type="button" aria-label="Đóng" onClick={() => setDetail(null)}>
                        <X size={20} />
                      </button>
                    </header>

                    <div className="outbound-detail-grid">
                      <div>
                        <span>Ngày xuất dự kiến</span>
                        <strong>{formatDate(detail.outboundDate)}</strong>
                      </div>
                      <div>
                        <span>Trạng thái</span>
                        <div>{formatStatus(detail.returnStatus || detail.status)}</div>
                      </div>
                      <div>
                        <span>Nhân viên nhặt hàng</span>
                        <strong>{detail.assignedStaffName || 'Chưa phân công'}</strong>
                      </div>
                      <div>
                        <span>Ngày tạo</span>
                        <strong>{formatDate(detail.createdAt)}</strong>
                      </div>
                      <div>
                        <span>Cập nhật lần cuối</span>
                        <strong>{formatDate(detail.updatedAt)}</strong>
                      </div>
                      <div>
                        <span>Số nhạc cụ</span>
                        <strong>{detail.itemCount}</strong>
                      </div>
                    </div>

                    <div className="outbound-detail-items">
                      <h3>Danh sách nhạc cụ</h3>
                      <div className="outbound-table-wrap">
                        <table className="outbound-table outbound-records-table" role="table" aria-label="Danh sách nhạc cụ xuất kho">
                          <thead role="rowgroup">
                            <tr role="row">
                              <th>STT</th>
                              <th>Mã nhạc cụ</th>
                              <th>Serial</th>
                              <th>Kho xuất</th>
                              <th>Vị trí</th>
                              <th>Mã giao dịch</th>
                            </tr>
                          </thead>
                          <tbody role="rowgroup">
                            {detail.items && detail.items.length > 0 ? (
                              detail.items.map((item, index) => (
                                <tr role="row" key={item.outboundOrderItemId || index}>
                                  <td role="cell" data-label="STT">{index + 1}</td>
                                  <td role="cell" data-label="Mã nhạc cụ"><strong>{item.inventoryNumber}</strong></td>
                                  <td role="cell" data-label="Serial">{item.serialNumber || '—'}</td>
                                  <td role="cell" data-label="Kho xuất">#{item.fromWarehouseId}</td>
                                  <td role="cell" data-label="Vị trí">#{item.fromLocationId}</td>
                                  <td role="cell" data-label="Mã giao dịch">{item.inventoryTransactionId ? `#${item.inventoryTransactionId}` : 'Chưa xuất'}</td>
                                </tr>
                              ))
                            ) : (
                              <tr role="row">
                                <td role="cell" colSpan="6" className="outbound-empty">Không có danh sách chi tiết.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {/* Existing Part Detail Modal */}
          {partDetail && (
            <div className="outbound-modal-backdrop" onMouseDown={() => setPartDetail(null)}>
              <section className="outbound-modal outbound-managed-modal outbound-part-detail-modal" role="dialog" aria-modal="true" aria-label="Chi tiết phiếu xuất linh kiện" onMouseDown={(event) => event.stopPropagation()}>
                <header>
                  <div>
                    <span>PHIẾU XUẤT KHO LINH KIỆN SỬA CHỮA</span>
                    <h2>{partDetail.orderCode}</h2>
                  </div>
                  <button type="button" aria-label="Đóng" onClick={() => setPartDetail(null)}>
                    <X size={20} />
                  </button>
                </header>

                <div className="outbound-detail-grid">
                  <div>
                    <span>Đơn sửa chữa</span>
                    <strong>#{partDetail.repairOrderId} (Đàn: {partDetail.instrumentSerial})</strong>
                  </div>
                  <div>
                    <span>Trạng thái</span>
                    <div>{formatPartStatus(partDetail.status)}</div>
                  </div>
                  <div>
                    <span>Kỹ thuật viên</span>
                    <strong>{getPartTechnicianName(partDetail) || 'Chưa phân công'}</strong>
                  </div>
                  <div>
                    <span>Thời gian lập phiếu</span>
                    <strong>{formatDate(partDetail.outboundDate)}</strong>
                  </div>
                  <div>
                    <span>Thời gian nhận / xử lý</span>
                    <strong>
                      {partDetail.pickedAt
                        ? formatDate(partDetail.pickedAt)
                        : (partDetail.cancelledAt ? formatDate(partDetail.cancelledAt) : 'Chờ lấy linh kiện')}
                    </strong>
                  </div>
                </div>

                {partDetail.status === 'CANCELLED_PART_WASTED' && (
                  <div className="outbound-part-alert wasted">
                    <strong>⚠️ Đã hủy sửa chữa và hao hụt linh kiện:</strong>
                    <p style={{ margin: '4px 0 0' }}>
                      Kỹ thuật viên báo cáo linh kiện đã sử dụng trước khi đơn bị hủy. Hệ thống ghi nhận hao hụt linh kiện, không hoàn lại kho.
                      {partDetail.cancelReason && ` (Ghi chú: ${partDetail.cancelReason})`}
                    </p>
                  </div>
                )}

                {partDetail.status === 'CANCELLED_PART_RETURNED' && (
                  <div className="outbound-part-alert returned">
                    <strong>📦 Đã hủy đơn sửa chữa và hoàn hàng:</strong>
                    <p style={{ margin: '4px 0 0' }}>
                      Kỹ thuật viên báo cáo chưa sử dụng và đã hoàn trả lại linh kiện. Hệ thống đã cộng hoàn lại số lượng vào đúng thùng và vị trí kho ban đầu.
                      {partDetail.cancelReason && ` (Ghi chú: ${partDetail.cancelReason})`}
                    </p>
                  </div>
                )}

                {totalPartsReturned > 0 && partDetail.status !== 'CANCELLED_PART_RETURNED' && (
                  <div className="outbound-part-alert returned" style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                    <RotateCcw size={18} style={{ flexShrink: 0, marginTop: '2px', color: '#7c3aed' }} />
                    <div>
                      <strong>📦 Có linh kiện hoàn lại kho ({totalPartsReturned} cái):</strong>
                      <p style={{ margin: '4px 0 0' }}>
                        Kỹ thuật viên đã đối chiếu thực tế và hoàn trả {totalPartsReturned} linh kiện dư về đúng vị trí thùng ban đầu. Số lượng tồn kho và thùng lưu trữ đã được cộng hoàn tương ứng.
                      </p>
                    </div>
                  </div>
                )}

                {partDetail.status === 'WAITING_TECHNICIAN_PICKUP' && (
                  <div className="outbound-part-alert waiting">
                    <strong>⏳ Chờ repair technician nhận hàng:</strong> Phiếu xuất đã được Manager duyệt. Linh kiện đang sẵn sàng tại các thùng và kệ kho theo chỉ dẫn dưới đây.
                  </div>
                )}

                {partDetail.status === 'TECHNICIAN_PICKED' && (
                  <div className="outbound-part-alert picked">
                    <strong>✓ Kỹ thuật viên đã lấy hàng:</strong> Kỹ thuật viên đã nhận linh kiện tại kho và bắt đầu quy trình sửa chữa nhạc cụ.
                  </div>
                )}

                <div className="outbound-detail-items">
                  <h3>Danh sách linh kiện chỉ định xuất kho</h3>
                  <div className="outbound-table-wrap">
                    <table className="outbound-table outbound-records-table outbound-part-table" role="table" aria-label="Danh sách linh kiện xuất kho">
                      <thead role="rowgroup">
                        <tr role="row">
                          <th style={{ width: '40px' }}>STT</th>
                          <th>Mã linh kiện</th>
                          <th>Tên linh kiện</th>
                          <th>Đã xuất</th>
                          <th>Thực dùng</th>
                          <th>Hoàn trả kho</th>
                          <th>Vị trí thùng (Container)</th>
                          <th>Vị trí kệ kho</th>
                          <th>Chỉ dẫn &amp; Trạng thái hoàn trả</th>
                        </tr>
                      </thead>
                      <tbody role="rowgroup">
                        {(() => {
                          const modalUsedAllocIds = new Set();
                          return (partDetail.items || []).map((p, idx) => {
                            const mat = findMatchingMaterial(p, partDetailMaterials, modalUsedAllocIds);
                            const issuedQty = Number(p.quantity ?? mat?.quantity) || 0;
                            const isCancelledReturn = partDetail.status === 'CANCELLED_PART_RETURNED';
                            const recordedUsedQty = mat ? mat.usedQuantity : p.usedQuantity;
                            const hasUsage = recordedUsedQty != null || isCancelledReturn;
                            const usedQty = isCancelledReturn ? 0 : Number(recordedUsedQty ?? 0);
                            const returnedQty = isCancelledReturn ? issuedQty : Number((mat ? mat.returnedQuantity : p.returnedQuantity) ?? 0);
                            const remainingQty = mat?.remainingQuantity;
                            const boxStatus = remainingQty != null
                              ? (Number(remainingQty) === 0 ? 'Thùng đã hết' : `Thùng còn ${remainingQty} cái`)
                              : (p.isDepleted ? 'Lấy hết thùng (100%)' : null);
                            const partCode = p.partCode || mat?.partCode || '—';
                            const locationLabel = formatPickingLocationLabel(
                              p.locationCode || mat?.locationCode,
                              p.locationFull,
                              p.locationName,
                              mat?.locationName
                            );

                            return (
                              <tr role="row" key={idx}>
                                <td role="cell" data-label="STT"><strong>{idx + 1}</strong></td>
                                <td role="cell" data-label="Mã linh kiện">
                                  <strong style={{ color: '#475569', fontSize: '12px', letterSpacing: '0.5px' }}>
                                    {partCode}
                                  </strong>
                                </td>
                                <td role="cell" data-label="Tên linh kiện"><strong>{p.partName}</strong></td>
                                <td role="cell" data-label="Đã xuất">
                                  <strong style={{ color: '#334155' }}>{issuedQty} cái</strong>
                                </td>
                                <td role="cell" data-label="Thực dùng">
                                  {hasUsage ? (
                                    <strong style={{ color: usedQty > 0 ? '#1d4ed8' : '#64748b' }}>
                                      {usedQty} cái
                                    </strong>
                                  ) : (
                                    <span style={{ color: '#94a3b8', fontSize: '12px' }}>Chưa chốt</span>
                                  )}
                                </td>
                                <td role="cell" data-label="Hoàn trả kho">
                                  {returnedQty > 0 ? (
                                    <span style={{ 
                                      background: '#ecfdf5', 
                                      color: '#047857', 
                                      padding: '3px 8px', 
                                      borderRadius: '6px', 
                                      fontSize: '11.5px', 
                                      fontWeight: 700, 
                                      border: '1px solid #a7f3d0',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '3px'
                                    }}>
                                      ↩ {returnedQty} cái
                                    </span>
                                  ) : hasUsage ? (
                                    <span style={{ color: '#94a3b8', fontSize: '12px' }}>0</span>
                                  ) : (
                                    <span style={{ color: '#cbd5e1', fontSize: '12px' }}>—</span>
                                  )}
                                </td>
                                <td role="cell" data-label="Vị trí thùng">
                                  <span className="outbound-container-tag">
                                    📦 {p.containerName || mat?.containerName || 'Kệ chung'}
                                  </span>
                                </td>
                                <td role="cell" data-label="Vị trí kệ kho"><strong>{locationLabel}</strong></td>
                                <td role="cell" data-label="Chỉ dẫn & trạng thái hoàn trả">
                                  <div style={{ fontSize: '12px', color: returnedQty > 0 ? '#047857' : '#475467' }}>
                                    {hasUsage
                                      ? `Dùng ${usedQty} cái · Hoàn ${returnedQty} cái`
                                      : partDetail.status === 'TECHNICIAN_PICKED'
                                        ? `Đã lấy ${issuedQty} cái · Chưa chốt thực dùng`
                                        : (p.note || `Lấy ${issuedQty} cái`)}
                                    {!hasUsage && returnedQty > 0 && ` · Hoàn ${returnedQty} cái`}
                                  </div>
                                  {boxStatus && <div style={{ fontSize: '11px', color: '#1e40af', fontWeight: 600 }}>{boxStatus}</div>}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="outbound-managed-modal-actions">
                  <button
                    type="button"
                    className="outbound-button secondary"
                    onClick={() => {
                      const rId = partDetail.repairOrderId;
                      setPartDetail(null);
                      navigate(`/repair/${rId}`);
                    }}
                  >
                    <Wrench size={16} /> Đến đơn sửa chữa #{partDetail.repairOrderId}
                  </button>
                  <button
                    type="button"
                    className="outbound-button secondary"
                    onClick={() => setPartDetail(null)}
                  >
                    Đóng
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
