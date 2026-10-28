import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessPost } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';

export default function CustomerReturns() {
  const navigate = useNavigate();
  const role = currentRole();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(role)) {
        navigate('/personnel-management', { replace: true });
      } else if (['WAREHOUSE_STAFF', 'STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (['REPAIR_TECHNICIAN'].includes(role)) {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (['ACCOUNTANT'].includes(role)) {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const state = useBusinessLoad(async () => {
    const [returns, orders, locations] = await Promise.all([businessGet('business-inventory/returns'), businessGet('outbound-orders'), warehouseLocationService.getAll()]);
    const details = await Promise.all(orders.filter(o => o.status === 'Completed').map(o => businessGet(`outbound-orders/${o.outboundOrderId}`)));
    return { returns, locations: Array.isArray(locations) ? locations : locations.items || [], items: details.flatMap(o => o.items.filter(i => i.wasIssued).map(i => ({ ...i, orderCode: o.orderCode }))) };
  });

  const [form, setForm] = useState({ outboundOrderItemId: '', reason: '' });
  const [locations, setLocations] = useState({});
  const [results, setResults] = useState({});
  return <BusinessLayout title="Nhập lại hàng hoàn từ đơn xuất" state={state}>
    <p>Phiếu này liên kết đơn xuất và serial đã giao. Hàng thực nhận phải kiểm định trước khi trở lại tồn khả dụng.</p>
    {isOwner && <form onSubmit={e => { e.preventDefault(); state.run(() => businessPost('business-inventory/returns', { ...form, outboundOrderItemId: Number(form.outboundOrderItemId), requestKey: crypto.randomUUID() })); }}>
      <label>Sản phẩm đã xuất<select required value={form.outboundOrderItemId} onChange={e => setForm({ ...form, outboundOrderItemId: e.target.value })}><option value="">Chọn sản phẩm</option>{(state.data?.items || []).filter(i => !state.data.returns.some(r => r.outboundOrderItemId === i.outboundOrderItemId)).map(i => <option key={i.outboundOrderItemId} value={i.outboundOrderItemId}>{i.orderCode} · {i.inventoryNumber} · {i.serialNumber || '—'}</option>)}</select></label>
      <label>Lý do hoàn<input required maxLength={2000} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} /></label><button>Tạo yêu cầu nhận hoàn</button>
    </form>}
    {(state.data?.returns || []).map(r => <details key={r.customerReturnId}><summary>{r.orderCode} · {r.inventoryNumber} · {({ Requested: 'Chờ nhận hàng', Received: 'Chờ kiểm định', Inspected: 'Đã kiểm định' })[r.status]}</summary><p>{r.reason}</p>
      {r.receivedAt && <p>Đã nhận: {new Date(r.receivedAt).toLocaleString('vi-VN')}</p>}
      {r.status === 'Requested' && isOwner && <form onSubmit={e => { e.preventDefault(); state.run(() => businessPost(`business-inventory/returns/${r.customerReturnId}/receive`, { locationId: Number(locations[r.customerReturnId]) })); }}>
        <label>Vị trí thực nhận<select required value={locations[r.customerReturnId] || ''} onChange={e => setLocations({ ...locations, [r.customerReturnId]: e.target.value })}><option value="">Chọn vị trí</option>{(state.data?.locations || []).filter(l => l.isActive !== false).map(l => <option key={l.locationId} value={l.locationId}>{l.locationCode} · {l.locationName}</option>)}</select></label><button>Xác nhận thực nhận</button>
      </form>}
      {r.status === 'Received' && isOwner && <form onSubmit={e => { e.preventDefault(); state.run(() => businessPost(`business-inventory/returns/${r.customerReturnId}/inspect`, { result: results[r.customerReturnId] || 'Passed' })); }}><label>Kết quả kiểm định<select value={results[r.customerReturnId] || 'Passed'} onChange={e => setResults({ ...results, [r.customerReturnId]: e.target.value })}><option value="Passed">Đạt</option><option value="NeedsRepair">Cần sửa chữa</option><option value="Unrepairable">Không thể sửa — chờ Owner duyệt</option></select></label><button>Gửi kiểm định</button></form>}
    </details>)}
  </BusinessLayout>;
}
