import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, Info, Search } from 'lucide-react';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessDate } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import './AfterSales.css';

const list = value => Array.isArray(value) ? value : value?.items || [];
const parse = value => { try { return typeof value === 'string' ? JSON.parse(value) : value; } catch { return null; } };
const statuses = { Requested: 'Chờ nhận về kho', Received: 'Đã nhận · Chờ xử lý', Inspected: 'Đã kiểm tra' };
export default function CustomerReturns() {
  const role = currentRole();
  const allowed = ['BUSINESS_OWNER', 'OWNER', 'ADMIN', 'ACCOUNTANT', 'WAREHOUSE_STAFF', 'STAFF'].includes(role);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const state = useBusinessLoad(async () => {
    if (!allowed) return { rows: [], locations: [], orders: [] };
    const [rows, locations, orders] = await Promise.all([
      businessGet('business-inventory/returns'), warehouseLocationService.getAll(),
      role === 'ACCOUNTANT' ? [] : businessGet('dispatch-orders'),
    ]);
    return { rows: list(rows), locations: list(locations), orders: list(orders) };
  }, [role]);
  const data = state.data || { rows: [], locations: [], orders: [] };
  const query = search.trim().toLocaleLowerCase('vi');
  const rows = data.rows.map(row => {
    const order = data.orders.find(order => Number(order.outboundOrderId) === Number(row.outboundOrderId));
    const returned = parse(order?.directReturn);
    const item = order?.items?.find(item => Number(item.instrumentId) === Number(row.instrumentId));
    const currentReturn = returned && (!returned.instrumentIds?.length || returned.instrumentIds.some(id => Number(id) === Number(row.instrumentId)));
    const previousReturn = returned?.history?.find(entry => entry.instrumentIds?.some(id => Number(id) === Number(row.instrumentId)));
    const receiptId = currentReturn ? order?.returnReceivingRecordId : previousReturn?.receivingRecordId;
    return { ...row, serialNumber: item?.serialNumber, receiptId,
      location: data.locations.find(location => Number(location.locationId) === Number(row.locationId)) };
  }).filter(row => (!status || row.status === status) && (!query || [row.orderCode, row.inventoryNumber, row.serialNumber, row.reason]
    .some(value => String(value || '').toLocaleLowerCase('vi').includes(query))));
  return <BusinessLayout title="Nhập lại hàng hoàn" state={state} className="after-sales-layout return-receiving-layout">
    <div className="return-receiving-guide"><PackageCheck size={24} /><div><strong>Sổ theo dõi hàng hoàn nhận vào kho</strong>
      <p>Tra cứu đàn đã nhận hoàn, ngày nhận, vị trí và phiếu nhập kho tại đây.</p>
      <p><Info size={14} /> Phân công KTV, Staff và xác nhận cất hàng thực hiện tại <Link to="/after-sales">Xử lý sau bán hàng</Link>.</p>
    </div></div>
    {!allowed ? <p role="alert">Bạn không có quyền xem sổ hàng hoàn.</p> : <>
      <div className="after-sales-filters" role="search" aria-label="Lọc hàng nhập hoàn">
        <div className="after-sales-filter-grid return-receiving-filters">
          <label className="after-sales-search"><span>Tìm kiếm hàng hoàn</span><div><Search size={17} /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Mã đơn, mã đàn, serial..." /></div></label>
          <label><span>Trạng thái nhập kho</span><select value={status} onChange={event => setStatus(event.target.value)}><option value="">Tất cả trạng thái</option>{Object.entries(statuses).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></label>
        </div>
        <div className="after-sales-results">Hiển thị {rows.length} / {data.rows.length} đàn hoàn</div>
      </div>
      <div className="business-table"><table><thead><tr><th>Đơn xuất / Sản phẩm</th><th>Ngày nhận hoàn</th><th>Trạng thái / Vị trí</th><th>Lý do hoàn</th><th>Phiếu nhập kho</th></tr></thead><tbody>
        {rows.map(row => <tr key={row.customerReturnId}>
          <td><strong>{row.orderCode}</strong><div>{row.serialNumber || row.inventoryNumber}</div></td>
          <td>{businessDate(row.receivedAt, true)}</td>
          <td><span className={`after-sales-badge ${row.status === 'Inspected' ? 'done' : 'processing'}`}>{statuses[row.status] || row.status}</span><div>{row.location ? [row.location.zone, row.location.aisle, row.location.rack, row.location.locationCode].filter(Boolean).join(' / ') : 'Chưa xác định vị trí'}</div></td>
          <td>{row.reason || '—'}</td>
          <td>{row.receiptId ? <Link to={`/supplier-batch-management/receiving/${row.receiptId}`}>Xem phiếu nhập #{row.receiptId}</Link> : <span>Chưa có phiếu nhập</span>}</td>
        </tr>)}
        {!state.busy && !rows.length && <tr><td colSpan={5}>Chưa có hàng hoàn phù hợp. Hàng sẽ xuất hiện khi có ghi nhận nhận hoàn vào kho.</td></tr>}
      </tbody></table></div>
    </>}
  </BusinessLayout>;
}
