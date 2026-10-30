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
import orderHandoverService from '../../api/orderHandoverService';
import { buildHandoverCancelledNotification } from '../../services/handoverNotificationRules';
import { notificationService } from '../../services/notificationService';
import modal from '../../services/modalService';
import { getCurrentUser } from '../../api/authService';
import { findMatchingMaterial } from '../../utils/repairPickingHelper';
import { businessGet } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import CreateHandoverModal from './CreateHandoverModal';
import HandoverDetailModal from './HandoverDetailModal';
import DispatchOrders from '../business/DispatchOrders';
import './OutboundOrderManagement.css';

const PAGE_SIZE = 15;

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  PendingReview: { label: 'Chờ xem xét', class: 'pending_review' },
  Assigned: { label: 'Chờ soạn hàng', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Đã kiểm hàng', class: 'inspected' },
  PendingDispatch: { label: 'Chờ xuất', class: 'assigned' },
  Dispatched: { label: 'Đã xuất', class: 'picking' },
  Returning: { label: 'Đang hoàn hàng', class: 'pending_review' },
  Returned: { label: 'Đã hoàn hàng', class: 'cancelled' },
  Completed: { label: 'Hoàn thành', class: 'completed' },
  Failed: { label: 'Thất bại', class: 'cancelled' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
};

const PART_STATUS_LIST = [
  { value: 'WAITING_TECHNICIAN_PICKUP', label: 'Chờ repair technician nhận hàng' },
  { value: 'TECHNICIAN_PICKED', label: 'Repair technician đã lấy hàng' },
  { value: 'CANCELLED_PART_WASTED', label: 'Hủy sửa chữa và hao hụt linh kiện' },
  { value: 'CANCELLED_PART_RETURNED', label: 'Hủy đơn sửa chữa và hoàn hàng' }
];

const HANDOVER_STATUS_LIST = [
  { value: 'PENDING', label: 'Chờ xem xét' },
  { value: 'WAITING_PICKING', label: 'Chờ soạn hàng' },
  { value: 'INSPECTED', label: 'Đã kiểm hàng' },
  { value: 'PENDING_DISPATCH', label: 'Chờ xuất' },
  { value: 'DISPATCHED', label: 'Đã xuất hàng' },
  { value: 'DELIVERING', label: 'Đang giao hàng' },
  { value: 'COMPLETED', label: 'Đã hoàn thành' },
  { value: 'RETURNED', label: 'Hoàn hàng' },
  { value: 'CANCELLED', label: 'Đã hủy' }
];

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
    if (isSaleStaff) {
      return rawTab === 'dispatch' ? 'dispatch' : 'handovers';
    }
    if (isOwner) {
      if (rawTab === 'dispatch') return 'dispatch';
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
  const [handovers, setHandovers] = useState([]);
  const [handoverLoading, setHandoverLoading] = useState(false);
  const [selectedHandover, setSelectedHandover] = useState(null);
  const [showCreateHandoverModal, setShowCreateHandoverModal] = useState(false);

  const rawHandoverId = searchParams.get('handoverId');
  useEffect(() => {
    if (rawHandoverId && handovers.length > 0 && !selectedHandover) {
      const match = handovers.find((h) => String(h.orderHandoverId) === String(rawHandoverId));
      if (match) setSelectedHandover(match);
    }
  }, [rawHandoverId, handovers, selectedHandover]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [partDetail, setPartDetail] = useState(null);
  const [partDetailMaterials, setPartDetailMaterials] = useState([]);
  const [allRepairMaterials, setAllRepairMaterials] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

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
    return partDetailMaterials.reduce((s, m) => s + (Number(m.returnedQuantity) || 0), 0);
  }, [partDetail, partDetailMaterials]);

  const loadPartOrders = useCallback(async () => {
    let localList = repairOutboundService.getAll();
    try {
      const mats = await businessGet('business-inventory/repair-materials');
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
              technicianName: 'Kỹ thuật viên',
              approvedBy: 'Manager',
              status: 'TECHNICIAN_PICKED',
              statusLabel: 'Repair technician đã lấy hàng',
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
                note: a.returnedQuantity > 0 ? `Đã hoàn trả ${a.returnedQuantity} cái về kho` : 'Đã sử dụng'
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
                statusLabel: 'Repair technician đã lấy hàng',
                pickedAt: record.pickedAt || firstAlloc.createdAt || new Date().toISOString(),
              };
            });
          }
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
      const [data, outboundOrders] = await Promise.all([
        orderHandoverService.getAll(),
        outboundOrderService.getOrders(),
      ]);
      const outboundStatusById = new Map((Array.isArray(outboundOrders) ? outboundOrders : [])
        .map((order) => [String(order.outboundOrderId), order.status]));
      const handoverList = Array.isArray(data) ? data : [];
      const details = await Promise.all(handoverList.map((handover) =>
        handover.instrumentCount != null && handover.accessoryCount != null
          ? Promise.resolve(null)
          : orderHandoverService.getById(handover.orderHandoverId).catch(() => null)
      ));
      const normalized = handoverList.map((handover, index) => {
        const outboundStatus = outboundStatusById.get(String(handover.outboundOrderId));
        const effectiveStatus = outboundStatus === 'Inspected'
          ? 'INSPECTED'
          : (outboundStatus === 'PendingDispatch' ? 'PENDING_DISPATCH' : handover.status);
        const detailItems = details[index]?.items || [];
        const instrumentCount = handover.instrumentCount ?? detailItems
          .filter((item) => item.itemType !== 'ACCESSORY' && !item.accessoryId)
          .reduce((sum, item) => sum + Number(item.quantity || 1), 0);
        const accessoryCount = handover.accessoryCount ?? detailItems
          .filter((item) => item.itemType === 'ACCESSORY' || item.accessoryId)
          .reduce((sum, item) => sum + Number(item.quantity || 1), 0);
        return { ...handover, status: effectiveStatus, instrumentCount, accessoryCount };
      });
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
        setOrders(await outboundOrderService.getOrders());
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
      setDetail(data);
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
        remarks: order.remarks,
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
      await orderHandoverService.cancel(handoverId, reason);
      const cancelled = await orderHandoverService.getById(handoverId);
      const notification = buildHandoverCancelledNotification(cancelled);
      if (notification) notificationService.add(notification);
      await Promise.all([loadHandovers(), loadOrders()]);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể hủy đơn bàn giao.'));
    }
  };

  const keyword = search.trim().toLowerCase();

  const filteredOrderItems = orders.filter((item) => {
    const matchesKeyword = !keyword || String(item.orderCode || '').toLowerCase().includes(keyword)
      || String(item.assignedStaffName || '').toLowerCase().includes(keyword);
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const outboundTime = new Date(item.outboundDate).getTime();
    const fromTime = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTime = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
    return matchesKeyword && matchesStatus
      && (fromTime === null || outboundTime >= fromTime)
      && (toTime === null || outboundTime <= toTime);
  });

  const filteredPartItems = partOrders.filter((item) => {
    const matchesKeyword = !keyword
      || String(item.orderCode || '').toLowerCase().includes(keyword)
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

  const statuses = ['Draft', 'PendingReview', 'Assigned', 'Picking', 'Inspected', 'PendingDispatch', 'Dispatched', 'Completed', 'Failed', 'Cancelled'];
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
        message: `Hủy đơn bàn giao ${handover.handoverCode}? Sale Staff phụ trách sẽ nhận được thông báo.`,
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
    const config = STATUS_MAP[status] || { label: status, class: 'default' };
    return <span className={`outbound-status ${config.class}`}>{config.label}</span>;
  };

  const formatPartStatus = (status) => {
    switch (status) {
      case 'WAITING_TECHNICIAN_PICKUP':
        return <span className="outbound-status waiting_technician_pickup">Chờ repair technician nhận hàng</span>;
      case 'TECHNICIAN_PICKED':
        return <span className="outbound-status technician_picked">Repair technician đã lấy hàng</span>;
      case 'CANCELLED_PART_WASTED':
        return <span className="outbound-status cancelled_part_wasted">Hủy sửa chữa và hao hụt linh kiện</span>;
      case 'CANCELLED_PART_RETURNED':
        return <span className="outbound-status cancelled_part_returned">Hủy đơn sửa chữa và hoàn hàng</span>;
      default:
        return <span className="outbound-status default">{status}</span>;
    }
  };

  const totalCount = orders.length;
  const pendingReviewOrderCount = orders.filter((o) => o.status === 'PendingReview').length;
  const assignedCount = orders.filter((o) => o.status === 'Assigned' || o.status === 'Draft').length;
  const pickingCount = orders.filter((o) => o.status === 'Picking').length;
  const inspectedCount = orders.filter((o) => o.status === 'Inspected').length;
  const completedCount = orders.filter((o) => ['Completed', 'PendingDispatch', 'Dispatched'].includes(o.status)).length;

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
        <div className="outbound-content">
          <header className="outbound-heading">
            <div>
              <span className="outbound-eyebrow"><Truck size={16} /> Quản lý xuất hàng</span>
              <h1>
                {activeTab === 'tasks'
                  ? 'Danh sách nhiệm vụ xuất hàng'
                  : (activeTab === 'parts'
                    ? 'Xuất linh kiện sửa chữa'
                    : (activeTab === 'handovers'
                      ? 'Bàn giao đơn hàng'
                      : (activeTab === 'dispatch'
                        ? 'Quản lý đơn đang xuất'
                        : 'Quản lý xuất hàng')))}
              </h1>
              <p>
                {activeTab === 'tasks'
                  ? 'Nhiệm vụ soạn và xuất kho yêu cầu nhân viên kho thực hiện.'
                  : (activeTab === 'parts'
                    ? 'Theo dõi và quản lý lịch sử các phiếu xuất linh kiện sửa chữa nhạc cụ.'
                    : (activeTab === 'handovers'
                      ? 'Sale Staff bàn giao danh sách đàn cho Owner tạo phiếu xuất kho.'
                      : (activeTab === 'dispatch'
                        ? 'Đơn được tạo tự động khi Owner duyệt phiếu xuất. Theo dõi giao hàng, thông tin vận chuyển, xử lý sửa chữa tận nơi và hoàn hàng tại đây.'
                        : 'Theo dõi các nhạc cụ đã xuất khỏi kho.')))}
              </p>
            </div>
            {activeTab === 'handovers' && isSaleStaff && (
              <div className="outbound-heading-actions">
                <button
                  type="button"
                  className="outbound-button primary"
                  onClick={() => setShowCreateHandoverModal(true)}
                >
                  <Plus size={18} /> Tạo bàn giao đơn hàng
                </button>
              </div>
            )}
            {activeTab === 'orders' && isOwner && (
              <div className="outbound-heading-actions">
                <button
                  type="button"
                  className="outbound-button primary"
                  onClick={() => navigate('/outbound-orders/create')}
                >
                  <Plus size={18} /> Tạo phiếu xuất
                </button>
              </div>
            )}
          </header>

          <div className="outbound-tab-nav">
            {isSaleStaff && (
              <button
                type="button"
                className={`outbound-tab-btn ${activeTab === 'handovers' ? 'active' : ''}`}
                onClick={() => setTab('handovers')}
              >
                <Send size={16} />
                Bàn giao đơn hàng
                {pendingHandoverCount > 0 && <span className="outbound-tab-badge">{pendingHandoverCount}</span>}
              </button>
            )}

            {isOwner && (
              <button
                type="button"
                className={`outbound-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
                onClick={() => setTab('orders')}
              >
                <Truck size={17} />
                Danh sách đơn xuất kho
                {pendingReviewOrderCount > 0 && <span className="outbound-tab-badge warning">{pendingReviewOrderCount}</span>}
              </button>
            )}

            {(isOwner || isSaleStaff) && (
              <button
                type="button"
                className={`outbound-tab-btn ${activeTab === 'dispatch' ? 'active' : ''}`}
                onClick={() => setTab('dispatch')}
              >
                <Truck size={17} />
                Quản lý đơn đang xuất
              </button>
            )}

            {isTaskStaff && (
              <button
                type="button"
                className={`outbound-tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
                onClick={() => setTab('tasks')}
              >
                <ClipboardList size={17} />
                Danh sách nhiệm vụ
                {pickingCount > 0 && <span className="outbound-tab-badge">{pickingCount}</span>}
              </button>
            )}

            {isOwner && (
              <button
                type="button"
                className={`outbound-tab-btn ${activeTab === 'parts' ? 'active' : ''}`}
                onClick={() => setTab('parts')}
              >
                <Wrench size={17} />
                Xuất linh kiện sửa chữa
                {waitingPickupCount > 0 && <span className="outbound-tab-badge">{waitingPickupCount}</span>}
              </button>
            )}
          </div>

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
                    <div className="outbound-stat-icon orange"><Clock size={22} /></div>
                    <div>
                      <span className="outbound-stat-label">Chờ xem xét</span>
                      <strong className="outbound-stat-value">{pendingReviewOrderCount}</strong>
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
                  <span className="outbound-stat-label">Tổng đơn bàn giao</span>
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
                            ? 'Tìm mã bàn giao, khách hàng, SĐT, sale...'
                            : 'Tìm mã phiếu...'))
                    }
                  />
                </label>
                <label className="outbound-filter-field">
                  <span>Trạng thái</span>
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="">Tất cả</option>
                    {activeTab === 'parts' ? (
                      PART_STATUS_LIST.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))
                    ) : activeTab === 'handovers' ? (
                      HANDOVER_STATUS_LIST.map((st) => (
                        <option key={st.value} value={st.value}>
                          {st.label}
                        </option>
                      ))
                    ) : (
                      statuses.map((status) => (
                        <option key={status} value={status}>
                          {STATUS_MAP[status]?.label || status}
                        </option>
                      ))
                    )}
                  </select>
                </label>
                <label className="outbound-filter-field">
                  <span>{activeTab === 'handovers' ? 'Từ ngày gửi' : 'Từ ngày xuất'}</span>
                  <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} />
                </label>
                <label className="outbound-filter-field">
                  <span>{activeTab === 'handovers' ? 'Đến ngày gửi' : 'Đến ngày xuất'}</span>
                  <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} />
                </label>
                <button type="button" className="outbound-clear-filter" onClick={clearFilters} disabled={!hasFilters}>
                  <FilterX size={17} /> Xóa lọc
                </button>
              </div>
              <strong className="outbound-toolbar-counter">
                Hiển thị {filteredItems.length} / {
                  activeTab === 'parts'
                    ? partOrders.length
                    : (activeTab === 'handovers' ? handovers.length : orders.length)
                }{' '}
                {activeTab === 'tasks' ? 'nhiệm vụ' : (activeTab === 'parts' ? 'phiếu LK' : (activeTab === 'handovers' ? 'đơn bàn giao' : 'đơn'))}
              </strong>
            </div>

            <div className="outbound-table-wrap">
              <table className="outbound-table">
                <thead>
                  {activeTab === 'parts' ? (
                    <tr>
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
                    <tr>
                      <th>STT</th>
                      <th>Mã bàn giao</th>
                      <th>Khách hàng</th>
                      <th>Sale phụ trách</th>
                      <th>Kênh bán</th>
                      <th>Số lượng</th>
                      <th>Ngày gửi</th>
                      <th>Trạng thái</th>
                      <th>Thao tác</th>
                    </tr>
                  ) : (
                    <tr>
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
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' || activeTab === 'parts' || activeTab === 'handovers' ? 9 : 7} className="outbound-empty">
                        Đang tải dữ liệu...
                      </td>
                    </tr>
                  )}
                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' || activeTab === 'parts' || activeTab === 'handovers' ? 9 : 7} className="outbound-empty">
                        <PackageOpen size={28} />
                        {activeTab === 'tasks'
                          ? 'Chưa có nhiệm vụ xuất kho.'
                          : (activeTab === 'parts'
                            ? 'Chưa có đơn xuất linh kiện sửa chữa nào.'
                            : (activeTab === 'handovers'
                              ? 'Chưa có đơn bàn giao nào từ Sale Staff.'
                              : 'Chưa có đơn xuất kho.'))}
                      </td>
                    </tr>
                  )}

                  {/* Render Part Orders Table */}
                  {!loading && activeTab === 'parts' && items.map((item, index) => (
                    <tr key={item.outboundOrderId || index}>
                      <td data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td data-label="Mã phiếu">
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
                      <td data-label="Đơn sửa chữa / Đàn">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <strong>#{item.repairOrderId}</strong>
                          <span style={{ fontSize: '11px', color: '#667085' }}>Serial: {item.instrumentSerial}</span>
                        </div>
                      </td>
                      <td data-label="Kỹ thuật viên">
                        <span className="outbound-staff-badge">
                          <User size={13} />
                          {item.technicianName || 'Chưa phân công'}
                        </span>
                      </td>
                      <td data-label="Linh kiện xuất kho">
                        {(() => {
                          const orderMats = (allRepairMaterials || []).filter(m => 
                            Number(m.repairOrderId) === Number(item.repairOrderId) &&
                            (item.repairDetailId && m.repairDetailId ? Number(m.repairDetailId) === Number(item.repairDetailId) : true)
                          );
                          const totalReturned = item.status === 'CANCELLED_PART_RETURNED'
                            ? (item.items?.reduce((sum, p) => sum + (p.quantity || 1), 0) || 0)
                            : orderMats.reduce((sum, m) => sum + (Number(m.returnedQuantity) || 0), 0);
                          return (
                            <div>
                              <strong>{item.items?.length || 0} loại ({item.items?.reduce((sum, p) => sum + (p.quantity || 1), 0) || 0} cái)</strong>
                              {totalReturned > 0 && (
                                <div style={{ fontSize: '11px', color: '#047857', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '2px', background: '#ecfdf5', padding: '1px 6px', borderRadius: '4px', border: '1px solid #a7f3d0' }}>
                                  ↩ Đã hoàn: {totalReturned} cái
                                </div>
                              )}
                              <div style={{ fontSize: '11px', color: '#667085', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px', marginTop: '2px' }}>
                                {item.items?.map((p) => `${p.partName} (x${p.quantity})`).join(', ')}
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td data-label="Ngày tạo phiếu">{formatDate(item.outboundDate)}</td>
                      <td data-label="Trạng thái">{formatPartStatus(item.status)}</td>
                      <td data-label="Thao tác">
                        <div className="outbound-row-actions">
                          <button type="button" title="Xem chi tiết phiếu xuất linh kiện" onClick={() => setPartDetail(item)}>
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            title={`Xem đơn sửa chữa #${item.repairOrderId}`}
                            style={{ color: '#7c3aed' }}
                            onClick={() => navigate(`/repair?repairOrderId=${item.repairOrderId}`)}
                          >
                            <Wrench size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Render Handover Table */}
                  {!loading && activeTab === 'handovers' && items.map((item, index) => (
                    <tr key={item.orderHandoverId || index}>
                      <td data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td data-label="Mã bàn giao">
                        <button
                          type="button"
                          className="outbound-inventory-btn"
                          title="Nhấn để xem chi tiết đơn bàn giao"
                          onClick={() => setSelectedHandover(item)}
                        >
                          <Send size={13} />
                          <span>{item.handoverCode}</span>
                        </button>
                      </td>
                      <td data-label="Khách hàng">
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <strong>{item.customerName}</strong>
                          {item.customerPhone && (
                            <span style={{ fontSize: '11px', color: '#667085' }}>{item.customerPhone}</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Sale phụ trách">
                        <span className="outbound-staff-badge">
                          <User size={13} />
                          {item.saleStaffName || 'Sale Staff'}
                        </span>
                      </td>
                      <td data-label="Kênh bán">
                        <span style={{ fontSize: '12px', fontWeight: 600, color: '#475467' }}>
                          {item.salesChannel || 'Retail'}
                        </span>
                      </td>
                      <td data-label="Số lượng">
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
                      <td data-label="Ngày gửi">{formatDate(item.createdAt)}</td>
                      <td data-label="Trạng thái">
                        {item.status === 'PENDING' && (
                          <span className="outbound-status pending_review">Chờ xem xét</span>
                        )}
                        {(item.status === 'WAITING_PICKING' || item.status === 'OUTBOUND_CREATED') && (
                          <span className="outbound-status assigned">
                            Chờ soạn hàng {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'INSPECTED' && (
                          <span className="outbound-status inspected">
                            Đã kiểm hàng {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'PENDING_DISPATCH' && (
                          <span className="outbound-status assigned">
                            Chờ xuất {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'DISPATCHED' && (
                          <span className="outbound-status picking">
                            Đã xuất hàng {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'DELIVERING' && (
                          <span className="outbound-status picking" style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}>
                            Đang giao hàng {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'COMPLETED' && (
                          <span className="outbound-status completed">
                            Đã hoàn thành {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'RETURNED' && (
                          <span className="outbound-status cancelled">
                            Hoàn hàng {item.outboundOrderCode ? `(#${item.outboundOrderCode})` : ''}
                          </span>
                        )}
                        {item.status === 'CANCELLED' && (
                          <span className="outbound-status cancelled">Đã hủy</span>
                        )}
                      </td>
                      <td data-label="Thao tác">
                        <div className="outbound-row-actions">
                          <button
                            type="button"
                            title="Xem chi tiết đơn bàn giao"
                            onClick={() => setSelectedHandover(item)}
                          >
                            <Eye size={16} />
                          </button>
                          {item.status === 'PENDING' && (
                            <button
                              type="button"
                              title="Hủy đơn"
                              className="danger"
                              onClick={async () => {
                                const reason = await modal.prompt({
                                  title: 'Hủy đơn bàn giao',
                                  message: `Hủy đơn bàn giao ${item.handoverCode}? Nhập lý do (tùy chọn):`,
                                  placeholder: 'Lý do hủy đơn bàn giao...',
                                  variant: 'danger',
                                  confirmText: 'Xác nhận hủy',
                                });
                                if (reason !== null) {
                                  handleCancelHandover(item.orderHandoverId, reason);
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
                    <tr key={item.outboundOrderId}>
                      <td data-label="STT" style={{ textAlign: 'center' }}><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td data-label="Mã phiếu">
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
                      <td data-label="Số lượng">
                        <span className="outbound-count-pill">
                          <Package size={13} />
                          <strong>{outboundQuantityLabel(item)}</strong>
                        </span>
                      </td>
                      <td data-label="Nhân viên phụ trách">
                        <span className="outbound-staff-badge">
                          <User size={13} />
                          {item.assignedStaffName || 'Chưa phân công'}
                        </span>
                      </td>
                      <td data-label="Ngày xuất">{formatDate(item.outboundDate)}</td>
                      <td data-label="Trạng thái">
                        {formatStatus(item.status)}
                      </td>
                      <td data-label="Ngày tạo">{formatDate(item.createdAt)}</td>
                      <td data-label="Thao tác" style={{ textAlign: 'right' }}>
                        <div className="outbound-row-actions" style={{ justifyContent: 'flex-end' }}>
                          {activeTab === 'tasks' ? (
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
                          ) : (
                            <>
                              <button
                                type="button"
                                title="Xem chi tiết"
                                onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}?mode=view`)}
                              >
                                <Eye size={16} />
                              </button>
                              {!isStaff && ['Draft', 'PendingReview', 'Assigned', 'Picking', 'Inspected'].includes(item.status) && (
                                <button
                                  type="button"
                                  title={handovers.some((h) => String(h.outboundOrderId) === String(item.outboundOrderId)) ? 'Hủy đơn' : 'Xóa đơn'}
                                  className="danger"
                                  onClick={() => deleteOrder(item)}
                                >
                                  {handovers.some((h) => String(h.outboundOrderId) === String(item.outboundOrderId)) ? <X size={16} /> : <Trash2 size={16} />}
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
                <span>Trang {page} / {totalPages} · Tối đa {PAGE_SIZE} mục mỗi trang</span>
                <div>
                  <button type="button" aria-label="Trang trước" disabled={page === 1} onClick={() => setPage((current) => current - 1)}>
                    <ChevronLeft size={18} />
                  </button>
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                    <button
                      type="button"
                      key={pageNumber}
                      className={pageNumber === page ? 'active' : ''}
                      aria-label={`Trang ${pageNumber}`}
                      onClick={() => setPage(pageNumber)}
                    >
                      {pageNumber}
                    </button>
                  ))}
                  <button type="button" aria-label="Trang sau" disabled={page === totalPages} onClick={() => setPage((current) => current + 1)}>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </footer>
            )}
          </section>
            </>
          )}

          {/* Create Handover Modal */}
          {showCreateHandoverModal && isSaleStaff && (
            <CreateHandoverModal
              isOpen={showCreateHandoverModal}
              onClose={() => setShowCreateHandoverModal(false)}
              onSuccess={async () => {
                setShowCreateHandoverModal(false);
                await Promise.all([loadHandovers(), loadOrders()]);
              }}
            />
          )}

          {/* Handover Detail Modal */}
          {selectedHandover && (
            <HandoverDetailModal
              handoverSummary={selectedHandover}
              onClose={() => setSelectedHandover(null)}
              isOwnerOrAdmin={isOwnerOrAdmin}
              isSaleStaff={isSaleStaff}
              onCreateOutbound={(ho) => {
                setSelectedHandover(null);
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
              <section className="outbound-modal" role="dialog" aria-modal="true" aria-label="Chi tiết đơn xuất kho" onMouseDown={(event) => event.stopPropagation()}>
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
                        <div>{formatStatus(detail.status)}</div>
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

                    {detail.remarks && (
                      <div className="outbound-detail-note">
                        <span>Ghi chú</span>
                        <p>{detail.remarks}</p>
                      </div>
                    )}

                    <div className="outbound-detail-items">
                      <h3>Danh sách nhạc cụ</h3>
                      <div className="outbound-table-wrap">
                        <table className="outbound-table">
                          <thead>
                            <tr>
                              <th>STT</th>
                              <th>Mã nhạc cụ</th>
                              <th>Serial</th>
                              <th>Kho xuất</th>
                              <th>Vị trí</th>
                              <th>Mã giao dịch</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.items && detail.items.length > 0 ? (
                              detail.items.map((item, index) => (
                                <tr key={item.outboundOrderItemId || index}>
                                  <td>{index + 1}</td>
                                  <td><strong>{item.inventoryNumber}</strong></td>
                                  <td>{item.serialNumber || '—'}</td>
                                  <td>#{item.fromWarehouseId}</td>
                                  <td>#{item.fromLocationId}</td>
                                  <td>{item.inventoryTransactionId ? `#${item.inventoryTransactionId}` : 'Chưa xuất'}</td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan="6" className="outbound-empty">Không có danh sách chi tiết.</td>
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
              <section className="outbound-modal" role="dialog" aria-modal="true" aria-label="Chi tiết phiếu xuất linh kiện" onMouseDown={(event) => event.stopPropagation()}>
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
                    <strong>{partDetail.technicianName || 'Chưa phân công'}</strong>
                  </div>
                  <div>
                    <span>Người duyệt xuất kho</span>
                    <strong>{partDetail.approvedBy || 'Manager'}</strong>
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
                    <strong>✓ Repair technician đã lấy hàng:</strong> Kỹ thuật viên đã nhận linh kiện tại kho và bắt đầu quy trình sửa chữa nhạc cụ.
                  </div>
                )}

                <div className="outbound-detail-items">
                  <h3>Danh sách linh kiện chỉ định xuất kho</h3>
                  <div className="outbound-table-wrap">
                    <table className="outbound-table">
                      <thead>
                        <tr>
                          <th style={{ width: '40px' }}>STT</th>
                          <th>Mã linh kiện</th>
                          <th>Tên linh kiện</th>
                          <th style={{ textAlign: 'center' }}>Đã xuất</th>
                          <th style={{ textAlign: 'center' }}>Thực dùng</th>
                          <th style={{ textAlign: 'center' }}>Hoàn trả kho</th>
                          <th>Vị trí thùng (Container)</th>
                          <th>Vị trí kệ kho</th>
                          <th>Chỉ dẫn &amp; Trạng thái hoàn trả</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const modalUsedAllocIds = new Set();
                          return (partDetail.items || []).map((p, idx) => {
                            const mat = findMatchingMaterial(p, partDetailMaterials, modalUsedAllocIds);
                            const issuedQty = Number(p.quantity ?? mat?.quantity) || 0;
                            const isCancelledReturn = partDetail.status === 'CANCELLED_PART_RETURNED';
                            const hasUsage = mat?.usedQuantity != null || isCancelledReturn;
                            const usedQty = isCancelledReturn ? 0 : (mat?.usedQuantity != null ? Number(mat.usedQuantity) : issuedQty);
                            const returnedQty = isCancelledReturn ? issuedQty : (mat?.returnedQuantity != null ? Number(mat.returnedQuantity) : 0);
                            const partCode = p.partCode || mat?.partCode || '—';

                            return (
                              <tr key={idx}>
                                <td><strong>{idx + 1}</strong></td>
                                <td>
                                  <strong style={{ color: '#475569', fontSize: '12px', letterSpacing: '0.5px' }}>
                                    {partCode}
                                  </strong>
                                </td>
                                <td><strong>{p.partName}</strong></td>
                                <td style={{ textAlign: 'center' }}>
                                  <strong style={{ color: '#334155' }}>{issuedQty} cái</strong>
                                </td>
                                <td style={{ textAlign: 'center' }}>
                                  {hasUsage ? (
                                    <strong style={{ color: usedQty > 0 ? '#1d4ed8' : '#64748b' }}>
                                      {usedQty} cái
                                    </strong>
                                  ) : (
                                    <span style={{ color: '#94a3b8', fontSize: '12px' }}>Chưa chốt</span>
                                  )}
                                </td>
                                <td style={{ textAlign: 'center' }}>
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
                                <td>
                                  <span className="outbound-container-tag">
                                    📦 {p.containerName || mat?.containerName || 'Kệ chung'}
                                  </span>
                                </td>
                                <td>
                                  <strong>{p.locationCode || mat?.locationCode || 'Chưa gán kệ'}</strong>
                                  {(p.locationFull || mat?.locationName) && (
                                    <div style={{ fontSize: '11px', color: '#667085' }}>{p.locationFull || mat?.locationName}</div>
                                  )}
                                </td>
                                <td>
                                  {returnedQty > 0 && usedQty === 0 ? (
                                    <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                      ✓ Đã hoàn trả kho 100%
                                    </span>
                                  ) : returnedQty > 0 ? (
                                    <span style={{ background: '#ecfdf5', color: '#047857', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #a7f3d0' }}>
                                      ✓ Hoàn {returnedQty} · Dùng {usedQty}
                                    </span>
                                  ) : p.isDepleted ? (
                                    <span style={{ background: '#eff6ff', color: '#1e40af', padding: '3px 8px', borderRadius: '4px', fontSize: '11px', fontWeight: 'bold', border: '1px solid #bfdbfe' }}>
                                      ✓ Dùng hết trọn thùng (100%)
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: '12px', color: '#475467' }}>
                                      {p.note || 'Lấy từ kệ lưu trữ'}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div style={{ padding: '0 24px 24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    className="outbound-button secondary"
                    onClick={() => {
                      const rId = partDetail.repairOrderId;
                      setPartDetail(null);
                      navigate(`/repair?repairOrderId=${rId}`);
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
