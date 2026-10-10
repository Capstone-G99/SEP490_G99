import { useCallback, useEffect, useState } from 'react';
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
  X,
} from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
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
  Completed: { label: 'Đã xuất kho', class: 'completed' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
};

export default function OutboundOrderManagement() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'tasks' ? 'tasks' : 'orders';

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrders(await outboundOrderService.getOrders());
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải danh sách phiếu xuất kho.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  const setTab = (tab) => {
    setSearchParams(tab === 'tasks' ? { tab: 'tasks' } : {});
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
  const filteredItems = orders.filter((item) => {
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

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const items = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, statusFilter, dateFrom, dateTo, activeTab]);
  useEffect(() => { if (page > totalPages) setPage(totalPages); }, [page, totalPages]);

  const statuses = ['Draft', 'Assigned', 'Picking', 'Inspected', 'Completed', 'Cancelled'];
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

  const totalCount = orders.length;
  const assignedCount = orders.filter((o) => o.status === 'Assigned' || o.status === 'Draft').length;
  const pickingCount = orders.filter((o) => o.status === 'Picking').length;
  const completedCount = orders.filter((o) => o.status === 'Completed').length;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <div className="outbound-content">
          <header className="outbound-heading">
            <div>
              <span className="outbound-eyebrow"><Truck size={16} /> Quản lý kho</span>
              <h1>{activeTab === 'tasks' ? 'Danh sách nhiệm vụ xuất hàng' : 'Quản lý xuất hàng'}</h1>
              <p>{activeTab === 'tasks' ? 'Nhiệm vụ soạn và xuất kho yêu cầu nhân viên kho thực hiện.' : 'Theo dõi các nhạc cụ đã xuất khỏi kho.'}</p>
            </div>
            <div className="outbound-heading-actions">
              <button type="button" className="outbound-button secondary" onClick={loadOrders} disabled={loading}>
                <RefreshCw size={17} className={loading ? 'outbound-spin' : ''} /> Làm mới
              </button>
              <button type="button" className="outbound-button primary" onClick={() => navigate('/outbound-orders/create')}>
                <Plus size={18} /> Tạo phiếu xuất
              </button>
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

          {error && <div className="outbound-alert" role="alert">{error}</div>}

          <section className="outbound-card">
            <div className="outbound-toolbar">
              <div className="outbound-filters">
                <label className="outbound-search">
                  <Search size={18} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={activeTab === 'tasks' ? 'Tìm mã phiếu, nhân viên...' : 'Tìm mã phiếu...'}
                  />
                </label>
                <label className="outbound-filter-field">
                  <span>Trạng thái</span>
                  <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                    <option value="">Tất cả</option>
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {STATUS_MAP[status]?.label || status}
                      </option>
                    ))}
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
              <strong>Hiển thị {filteredItems.length} / {orders.length} {activeTab === 'tasks' ? 'nhiệm vụ' : 'đơn'}</strong>
            </div>

            <div className="outbound-table-wrap">
              <table className="outbound-table">
                <thead>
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
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' ? 8 : 7} className="outbound-empty">
                        Đang tải dữ liệu...
                      </td>
                    </tr>
                  )}
                  {!loading && items.length === 0 && (
                    <tr>
                      <td colSpan={activeTab === 'tasks' ? 8 : 7} className="outbound-empty">
                        <PackageOpen size={28} />
                        {activeTab === 'tasks' ? 'Chưa có nhiệm vụ xuất kho.' : 'Chưa có đơn xuất kho.'}
                      </td>
                    </tr>
                  )}
                  {!loading && items.map((item, index) => (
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
                              <PackageCheck size={15} /> Soạn hàng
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
        </div>
      </main>
    </div>
  );
}

