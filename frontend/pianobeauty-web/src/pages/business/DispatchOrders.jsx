import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessPut, businessDate, conditionLabel, inventoryStatusLabel, money } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import './DispatchOrders.css';

const deliveryLabels = { PendingDispatch: 'Chờ xuất', Delivering: 'Đang giao', Delivered: 'Đã giao', Returned: 'Hoàn hàng' };
const paymentLabels = { Unpaid: 'Chưa thanh toán', Deposit: 'Đã cọc', Paid: 'Đã thanh toán', Refunded: 'Đã hoàn tiền' };
const outboundLabels = { PendingDispatch: 'Chờ xuất', Dispatched: 'Đã xuất', Completed: 'Hoàn thành', Failed: 'Thất bại' };

function DispatchOrderCard({ order, locations, canManagePayment, onUpdate }) {
  const [payment, setPayment] = useState(order.paymentStatus);
  const [deposit, setDeposit] = useState(String(order.depositAmount || ''));
  const [showReturn, setShowReturn] = useState(false);
  const [returnLocation, setReturnLocation] = useState('');
  const [refund, setRefund] = useState(false);
  useEffect(() => { setPayment(order.paymentStatus); setDeposit(String(order.depositAmount || '')); }, [order.paymentStatus, order.depositAmount]);
  const refundable = ['Deposit', 'Paid'].includes(order.paymentStatus);
  const canReturn = order.items.some(i => i.canReturn);
  const priced = order.items.every(i => i.salePrice != null);
  return <article className="dispatch-card">
    <div className="dispatch-card-heading">
      <div><h2>{order.dispatchCode}</h2><Link to={`/outbound-orders/${order.outboundOrderId}`}>Phiếu xuất {order.orderCode}</Link><small>Tạo lúc {businessDate(order.createdAt, true)}</small></div>
      <div className="dispatch-badges"><span className={`dispatch-badge ${order.status}`}>{deliveryLabels[order.status]}</span><span className={`dispatch-badge ${order.paymentStatus}`}>{paymentLabels[order.paymentStatus]}</span></div>
    </div>
    <div className="dispatch-summary"><span>Phiếu xuất: <b>{outboundLabels[order.outboundStatus] || order.outboundStatus}</b></span><span>{order.items.length} nhạc cụ</span><span>Giá trị: <b>{priced ? money(order.items.reduce((sum, i) => sum + Number(i.salePrice), 0)) : 'Chưa cấu hình đủ giá'}</b></span>{order.depositAmount > 0 && <span>Tiền cọc: <b>{money(order.depositAmount)}</b></span>}</div>
    <details><summary>Danh sách nhạc cụ</summary><div className="business-table"><table><thead><tr><th>Số Serial</th><th>Thương hiệu · Model</th><th>Tình trạng khi xuất</th><th>Trạng thái hiện tại</th><th>Giá bán</th><th>Hoàn hàng</th></tr></thead><tbody>{order.items.map(i => <tr key={i.outboundOrderItemId}><td><strong>{i.serialNumber || 'Chưa có serial'}</strong></td><td>{i.brandName} · {i.modelName}</td><td>{conditionLabel(i.condition)}</td><td>{inventoryStatusLabel(i.instrumentStatus)}</td><td>{money(i.salePrice)}</td><td>{i.canReturn ? 'Được nhận hoàn' : 'Hàng thanh lý — không hoàn'}</td></tr>)}</tbody></table></div></details>
    {canManagePayment && !(order.status === 'Delivered' && order.paymentStatus === 'Paid') && order.paymentStatus !== 'Refunded' && <form onSubmit={e => { e.preventDefault(); onUpdate(order, { paymentStatus: payment, ...(payment === 'Deposit' ? { depositAmount: Number(deposit) } : {}) }); }}>
      <label>Thanh toán<select value={payment} onChange={e => setPayment(e.target.value)}>{(order.status === 'Returned' ? [order.paymentStatus, ...(refundable ? ['Refunded'] : [])] : ['Unpaid', 'Deposit', 'Paid']).map(p => <option key={p} value={p}>{paymentLabels[p]}</option>)}</select></label>
      {payment === 'Deposit' && order.status !== 'Returned' && <label>Số tiền cọc (VNĐ)<input type="number" required min="0.01" step="0.01" value={deposit} onChange={e => setDeposit(e.target.value)} /></label>}
      <button type="submit">Lưu thanh toán</button>
    </form>}
    <div className="business-actions">
      {order.status === 'PendingDispatch' && <button className="dispatch-primary" onClick={() => onUpdate(order, { status: 'Delivering' })}>Chuyển sang Đang giao</button>}
      {order.status === 'Delivering' && <><button className="dispatch-primary" onClick={() => onUpdate(order, { status: 'Delivered' })}>Xác nhận Đã giao</button><button disabled={!canReturn} onClick={() => setShowReturn(!showReturn)}>Hoàn hàng</button></>}
      {order.returnReceivingRecordId && <Link to={`/supplier-batch-management/receiving/${order.returnReceivingRecordId}`}>Phiếu nhập hoàn {order.returnReceivingCode}</Link>}
    </div>
    {order.status === 'Delivering' && !canReturn && <p className="dispatch-note">Đơn chỉ có hàng thanh lý nên không nhận hoàn.</p>}
    {order.status === 'Delivered' && order.paymentStatus !== 'Paid' && <p className="business-warning">Đã giao hàng. Phiếu xuất sẽ hoàn thành khi xác nhận Đã thanh toán.</p>}
    {showReturn && order.status === 'Delivering' && <form className="dispatch-return" onSubmit={e => { e.preventDefault(); onUpdate(order, { status: 'Returned', ...(returnLocation ? { returnLocationId: Number(returnLocation) } : {}), ...(refund ? { paymentStatus: 'Refunded' } : {}) }); }}>
      <p>Hệ thống tạo phiếu nhập cho các nhạc cụ được hoàn, chuyển thành Đàn cũ / Chờ sửa chữa. Hàng thanh lý không nằm trong phiếu nhập.</p>
      <label>Vị trí nhận hoàn<select value={returnLocation} onChange={e => setReturnLocation(e.target.value)}><option value="">Trả về vị trí kho ban đầu</option>{locations.filter(l => l.isActive !== false).map(l => <option key={l.locationId} value={l.locationId}>{l.locationName || l.locationCode}</option>)}</select></label>
      {canManagePayment && refundable && <label className="dispatch-check"><input type="checkbox" checked={refund} onChange={e => setRefund(e.target.checked)} />Đã hoàn tiền cho khách</label>}
      <button type="submit">Xác nhận hoàn hàng và tạo phiếu nhập</button><button type="button" onClick={() => setShowReturn(false)}>Đóng</button>
    </form>}
    {(order.deliveredAt || order.returnedAt) && <small>{order.returnedAt ? `Hoàn hàng: ${businessDate(order.returnedAt, true)}` : `Đã giao: ${businessDate(order.deliveredAt, true)}`}</small>}
  </article>;
}

export default function DispatchOrders() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const state = useBusinessLoad(async () => {
    const [orders, locations] = await Promise.all([businessGet('dispatch-orders'), warehouseLocationService.getAll()]);
    return { orders, locations: Array.isArray(locations) ? locations : locations.items || [] };
  });
  const canManagePayment = ['BUSINESS_OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT'].includes(currentRole());
  const orders = state.data?.orders || [];
  const keyword = search.trim().toLowerCase();
  const visible = orders.filter(o => (!params.get('orderId') || String(o.outboundOrderId) === params.get('orderId')) && (!status || o.status === status) && (!payment || o.paymentStatus === payment)
    && (!keyword || `${o.dispatchCode} ${o.orderCode} ${o.items.map(i => `${i.serialNumber || ''} ${i.brandName} ${i.modelName}`).join(' ')}`.toLowerCase().includes(keyword)));
  return <BusinessLayout title="Quản lý đơn đang xuất" state={state}>
    <p>Đơn được tạo tự động khi Owner duyệt phiếu xuất. Theo dõi giao hàng, thanh toán và nhập lại hàng hoàn tại đây.</p>
    <div className="business-cards">{Object.entries(deliveryLabels).map(([key, label]) => <div className="business-card" key={key}>{label}<b>{orders.filter(o => o.status === key).length}</b></div>)}</div>
    <div className="dispatch-filters"><label>Tìm đơn hoặc serial<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Mã đơn, phiếu xuất, serial, model…" /></label><label>Giao hàng<select value={status} onChange={e => setStatus(e.target.value)}><option value="">Tất cả</option>{Object.entries(deliveryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>Thanh toán<select value={payment} onChange={e => setPayment(e.target.value)}><option value="">Tất cả</option>{Object.entries(paymentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>{params.get('orderId') && <button onClick={() => setParams({})}>Xem tất cả đơn</button>}</div>
    {!visible.length && !state.busy && <p className="business-empty">Chưa có đơn đang xuất phù hợp.</p>}
    {visible.map(order => <DispatchOrderCard key={order.dispatchOrderId} order={order} locations={state.data.locations} canManagePayment={canManagePayment} onUpdate={(item, changes) => state.run(() => businessPut(`dispatch-orders/${item.dispatchOrderId}`, { revision: item.revision, ...changes }))} />)}
  </BusinessLayout>;
}
