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
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Truck,
  User,
  Wrench,
  X,
  RotateCcw,
} from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
import repairOutboundService from '../../api/repairOutboundService';
import { findMatchingMaterial } from '../../utils/repairPickingHelper';
import { businessGet } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const PAGE_SIZE = 15;

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  Assigned: { label: 'Đã phân công', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Đã kiểm hàng', class: 'inspected' },
  PendingDispatch: { label: 'Chờ xuất', class: 'assigned' },
  Dispatched: { label: 'Đã xuất', class: 'picking' },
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

export default function OutboundOrderManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab === 'tasks' ? 'tasks' : (rawTab === 'parts' ? 'parts' : 'orders');

  const [orders, setOrders] = useState([]);
  const [partOrders, setPartOrders] = useState([]);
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

        // Tự động khôi phục / đồng bộ các đợt xuất kho từ backend nếu local bị thiếu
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

          // Kiểm tra xem đã có phiếu xuất cho đúng đợt này chưa
          const exists = localList.some(o => 
            Number(o.repairOrderId) === orderId && 
            (Number(o.repairDetailId) === detailId || (typeof o.outboundOrderId === 'string' && o.outboundOrderId.endsWith(`-D${detailId}`)))
          );

          if (!exists) {
            const firstAlloc = allocs[0];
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
          }
        }

        // Chạy khử trùng lặp loại bỏ bản ghi thừa legacy và chuẩn hóa số đợt
        localList = repairOutboundService.cleanAndDeduplicate(localList, mats);
        repairOutboundService.saveAll(localList);
      }
    } catch (e) {
      console.error('Error loading part orders:', e);
      localList = repairOutboundService.cleanAndDeduplicate(localList, []);
      repairOutboundService.saveAll(localList);
    }
    setPartOrders(localList);
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (activeTab === 'parts') {
        loadPartOrders();
      } else {
        setOrders(await outboundOrderService.getOrders());
      }
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải danh sách phiếu xuất kho.'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, loadPartOrders]);

  useEffect(() => {
    loadOrders();
    loadPartOrders();
  }, [loadOrders, loadPartOrders]);

  const setTab = (tab) => {
    if (tab === 'tasks') setSearchParams({ tab: 'tasks' });
    else if (tab === 'parts') setSearchParams({ tab: 'parts' });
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

  const filteredItems = activeTab === 'parts' ? filteredPartItems : filteredOrderItems;

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const items = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, statusFilter, dateFrom, dateTo, activeTab]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  const statuses = ['Draft', 'Assigned', 'Picking', 'Inspected', 'PendingDispatch', 'Dispatched', 'Completed', 'Failed', 'Cancelled'];
  const hasFilters = Boolean(search || statusFilter || dateFrom || dateTo);
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setDateFrom('');
    setDateTo('');
  };

  const editOrder = async (order) => {
    const orderCode = window.prompt('Mã phiếu xuất', order.orderCode);
    if (orderCode === null) return;
    try {
      await outboundOrderService.update(order.outboundOrderId, {
        orderCode: orderCode.trim(), status: order.status, outboundDate: order.outboundDate, remarks: order.remarks,
      });
      await loadOrders();
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể cập nhật đơn xuất kho.')); }
  };

  const deleteOrder = async (order) => {
    if (!window.confirm(`Xóa đơn xuất kho ${order.orderCode}?`)) return;
    try {
      await outboundOrderService.remove(order.outboundOrderId);
      await loadOrders();
    } catch (cause) { setError(apiErrorMessage(cause, 'Không thể xóa đơn xuất kho.')); }
  };

  const formatDate = (value) => value
    ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
    : '—';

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
  const assignedCount = orders.filter((o) => o.status === 'Assigned' || o.status === 'Draft').length;
  const pickingCount = orders.filter((o) => o.status === 'Picking').length;
  const completedCount = orders.filter((o) => o.status === 'Completed').length;

  const waitingPickupCount = partOrders.filter((p) => p.status === 'WAITING_TECHNICIAN_PICKUP').length;
  const pickedCount = partOrders.filter((p) => p.status === 'TECHNICIAN_PICKED').length;
  const cancelledCount = partOrders.filter((p) => p.status?.startsWith('CANCELLED')).length;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <div className="outbound-content">
          <header className="outbound-heading">
            <div>
              <span className="outbound-eyebrow"><Truck size={16} /> Quản lý kho</span>
              <h1>
                {activeTab === 'tasks'
                  ? 'Danh sách nhiệm vụ xuất hàng'
                  : (activeTab === 'parts' ? 'Xuất linh kiện sửa chữa' : 'Quản lý xuất hàng')}
              </h1>
              <p>
                {activeTab === 'tasks'
                  ? 'Nhiệm vụ soạn và xuất kho yêu cầu nhân viên kho thực hiện.'
                  : (activeTab === 'parts'
                    ? 'Theo dõi và quản lý lịch sử các phiếu xuất linh kiện sửa chữa nhạc cụ.'
                    : 'Theo dõi các nhạc cụ đã xuất khỏi kho.')}
              </p>
            </div>
            <div className="outbound-heading-actions">
              <button
                type="button"
                className="outbound-button secondary"
                onClick={() => {
                  loadOrders();
                  loadPartOrders();
                }}
                disabled={loading}
              >
                <RefreshCw size={17} className={loading ? 'outbound-spin' : ''} /> Làm mới
              </button>
              {activeTab !== 'parts' && (
                <button type="button" className="outbound-button primary" onClick={() => navigate('/outbound-orders/create')}>
                  <Plus size={18} /> Tạo phiếu xuất
                </button>
              )}
            </div>
          </header>

          <div className="outbound-tab-nav">
            <button
              type="button"
              className={`outbound-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setTab('orders')}
            >
              <Truck size={17} />
              Danh sách đơn xuất kho
            </button>
            <button
              type="button"
              className={`outbound-tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
              onClick={() => setTab('tasks')}
            >
              <ClipboardList size={17} />
              Danh sách nhiệm vụ
              {pickingCount > 0 && <span className="outbound-tab-badge">{pickingCount}</span>}
            </button>
            <button
              type="button"
              className={`outbound-tab-btn ${activeTab === 'parts' ? 'active' : ''}`}
              onClick={() => setTab('parts')}
            >
              <Wrench size={17} />
              Xuất linh kiện sửa chữa
              {waitingPickupCount > 0 && <span className="outbound-tab-badge">{waitingPickupCount}</span>}
            </button>
          </div>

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
                        : (activeTab === 'parts' ? 'Tìm mã phiếu, KTV, đàn, linh kiện...' : 'Tìm mã phiếu...')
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
                  <span>Từ ngày xuất</span>
                  <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} />
                </label>
                <label className="outbound-filter-field">
                  <span>Đến ngày xuất</span>
                  <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} />
                </label>
                <button type="button" className="outbound-clear-filter" onClick={clearFilters} disabled={!hasFilters}>
                  <FilterX size={17} /> Xóa lọc
                </button>
              </div>
              <strong>
                Hiển thị {filteredItems.length} / {activeTab === 'parts' ? partOrders.length : orders.length}{' '}
                {activeTab === 'tasks' ? 'nhiệm vụ' : (activeTab === 'parts' ? 'phiếu LK' : 'đơn')}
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
                  ) : (
                    <tr>
                      <th>STT</th>
                      <th>Mã phiếu</th>
                      {activeTab === 'tasks' && <th>Nhân viên phụ trách</th>}
                      {activeTab === 'tasks' && <th>Số lượng</th>}
                      <th>Ngày xuất</th>
                      <th>Trạng thái</th>
                      <th>Ngày tạo</th>
                      <th>Thao tác</th>
                    </tr>
                  )}
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' || activeTab === 'parts' ? 8 : 7} className="outbound-empty">
                        Đang tải dữ liệu...
                      </td>
                    </tr>
                  )}
                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' || activeTab === 'parts' ? 8 : 7} className="outbound-empty">
                        <PackageOpen size={28} />
                        {activeTab === 'tasks'
                          ? 'Chưa có nhiệm vụ xuất kho.'
                          : (activeTab === 'parts' ? 'Chưa có đơn xuất linh kiện sửa chữa nào.' : 'Chưa có đơn xuất kho.')}
                      </td>
                    </tr>
                  )}
                  {!loading && activeTab === 'parts' && items.map((item, index) => (
                    <tr key={item.outboundOrderId || index}>
                      <td data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td data-label="Mã phiếu"><span className="outbound-inventory">{item.orderCode}</span></td>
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
                          {item.status === 'WAITING_TECHNICIAN_PICKUP' && (
                            <button
                              type="button"
                              className="action-btn success"
                              title="Xác nhận KTV đã lấy hàng"
                              onClick={() => {
                                if (window.confirm(`Xác nhận kỹ thuật viên đã lấy linh kiện cho phiếu ${item.orderCode}?`)) {
                                  repairOutboundService.markTechnicianPicked(item.repairOrderId, item.repairDetailId);
                                  loadPartOrders();
                                }
                              }}
                            >
                              <CheckCircle2 size={15} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {!loading && activeTab !== 'parts' && items.map((item, index) => (
                    <tr key={item.outboundOrderId}>
                      <td data-label="STT"><strong>{(page - 1) * PAGE_SIZE + index + 1}</strong></td>
                      <td data-label="Mã phiếu"><span className="outbound-inventory">{item.orderCode}</span></td>
                      {activeTab === 'tasks' && (
                        <td data-label="Nhân viên phụ trách">
                          <span className="outbound-staff-badge">
                            <User size={13} />
                            {item.assignedStaffName || 'Chưa phân công'}
                          </span>
                        </td>
                      )}
                      {activeTab === 'tasks' && (
                        <td data-label="Số lượng">
                          <strong>{item.itemCount || 0} nhạc cụ</strong>
                        </td>
                      )}
                      <td data-label="Ngày xuất">{formatDate(item.outboundDate)}</td>
                      <td data-label="Trạng thái">
                        {formatStatus(item.status)}
                      </td>
                      <td data-label="Ngày tạo">{formatDate(item.createdAt)}</td>
                      <td data-label="Thao tác">
                        <div className="outbound-row-actions">
                          <button type="button" title="Xem chi tiết" onClick={() => navigate(`/outbound-orders/${item.outboundOrderId}`)}>
                            <Eye size={16} />
                          </button>
                          {activeTab === 'tasks' && (item.status === 'Draft' || item.status === 'Assigned') && (
                            <button
                              type="button"
                              className="action-btn primary-action"
                              title="Bắt đầu soạn hàng"
                              disabled={updatingId === item.outboundOrderId}
                              onClick={() => updateStatus(item, 'Picking')}
                            >
                              <PackageCheck size={15} />
                            </button>
                          )}
                          {activeTab === 'orders' && (
                            <>
                              <button type="button" title="Sửa đơn" onClick={() => editOrder(item)}>
                                <Pencil size={16} />
                              </button>
                              <button type="button" title="Xóa đơn" className="danger" onClick={() => deleteOrder(item)}>
                                <Trash2 size={16} />
                              </button>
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
                  {partDetail.status === 'WAITING_TECHNICIAN_PICKUP' && (
                    <button
                      type="button"
                      className="outbound-button primary"
                      onClick={() => {
                        repairOutboundService.markTechnicianPicked(partDetail.repairOrderId);
                        setPartDetail((prev) => (prev ? { ...prev, status: 'TECHNICIAN_PICKED' } : null));
                        loadPartOrders();
                      }}
                    >
                      <CheckCircle2 size={16} /> Xác nhận KTV đã lấy linh kiện
                    </button>
                  )}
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

