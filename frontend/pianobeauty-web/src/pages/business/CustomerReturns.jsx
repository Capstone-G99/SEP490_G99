import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, Info, Search } from 'lucide-react';
import MobileSelect from '../../components/common/MobileSelect';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessDate } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import './AfterSales.css';

const list = (value) => (Array.isArray(value) ? value : value?.items || []);
const parse = (value) => {
  try {
    return typeof value === 'string' ? JSON.parse(value) : value;
  } catch {
    return null;
  }
};
const statuses = {
  Requested: 'Chờ nhận về kho',
  Received: 'Đã nhận · Chờ xử lý',
  Inspected: 'Đã kiểm tra',
};
const statusOptions = [
  { value: '', label: 'Tất cả trạng thái' },
  ...Object.entries(statuses).map(([value, label]) => ({ value, label })),
];
const mobileViewport = '(max-width: 768px)';
const statusFilterId = 'return-receiving-status-filter';
const columns = {
  order: 'Đơn xuất / Sản phẩm',
  date: 'Ngày nhận hoàn',
  status: 'Trạng thái / Vị trí',
  reason: 'Lý do hoàn',
  receipt: 'Phiếu nhập kho',
};

function ReturnCell({ field, children }) {
  return (
    <td
      role="cell"
      className={`return-receiving-${field}`}
    >
      <span
        className="return-receiving-label"
        aria-hidden="true"
      >
        {columns[field]}
      </span>
      {children}
    </td>
  );
}

export default function CustomerReturns() {
  const role = currentRole();
  const allowed = [
    'BUSINESS_OWNER',
    'OWNER',
    'ADMIN',
    'ACCOUNTANT',
    'WAREHOUSE_STAFF',
    'STAFF',
  ].includes(role);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(mobileViewport).matches);
  useEffect(() => {
    const media = window.matchMedia(mobileViewport);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const state = useBusinessLoad(async () => {
    if (!allowed) {
      return { rows: [], locations: [], orders: [] };
    }
    const [rows, locations, orders] = await Promise.all([
      businessGet('business-inventory/returns'),
      warehouseLocationService.getAll(),
      role === 'ACCOUNTANT' ? [] : businessGet('dispatch-orders'),
    ]);
    return { rows: list(rows), locations: list(locations), orders: list(orders) };
  }, [role]);
  const data = state.data || { rows: [], locations: [], orders: [] };
  const query = search.trim().toLocaleLowerCase('vi');
  const rows = data.rows
    .map((row) => {
      const order = data.orders.find(
        (order) => Number(order.outboundOrderId) === Number(row.outboundOrderId),
      );
      const returned = parse(order?.directReturn);
      const item = order?.items?.find(
        (item) => Number(item.instrumentId) === Number(row.instrumentId),
      );
      const currentReturn =
        returned &&
        (!returned.instrumentIds?.length ||
          returned.instrumentIds.some((id) => Number(id) === Number(row.instrumentId)));
      const previousReturn = returned?.history?.find((entry) =>
        entry.instrumentIds?.some((id) => Number(id) === Number(row.instrumentId)),
      );
      const receiptId = currentReturn
        ? order?.returnReceivingRecordId
        : previousReturn?.receivingRecordId;
      return {
        ...row,
        serialNumber: item?.serialNumber,
        receiptId,
        location: data.locations.find(
          (location) => Number(location.locationId) === Number(row.locationId),
        ),
      };
    })
    .filter(
      (row) =>
        (!status || row.status === status) &&
        (!query ||
          [row.orderCode, row.inventoryNumber, row.serialNumber, row.reason].some((value) =>
            String(value || '')
              .toLocaleLowerCase('vi')
              .includes(query),
          )),
    );
  return (
    <BusinessLayout
      title="Nhập lại hàng hoàn"
      state={state}
      className="after-sales-layout return-receiving-layout"
      hideRefresh
    >
      <div className="return-receiving-guide">
        <PackageCheck size={24} />
        <div>
          <strong>Sổ theo dõi hàng hoàn nhận vào kho</strong>
          <p>Tra cứu đàn đã nhận hoàn, ngày nhận, vị trí và phiếu nhập kho tại đây.</p>
          <p>
            <Info size={14} /> Phân công KTV, Staff và xác nhận cất hàng thực hiện tại <Link to="/customer-returns">Nhập lại hàng hoàn</Link>.
          </p>
        </div>
      </div>
      {!allowed ? (
        <p role="alert">Bạn không có quyền xem sổ hàng hoàn.</p>
      ) : (
        <>
          <div
            className="after-sales-filters"
            role="search"
            aria-label="Lọc hàng nhập hoàn"
          >
            <div className="after-sales-filter-grid return-receiving-filters">
              <label className="after-sales-search">
                <span>Tìm kiếm hàng hoàn</span>
                <div>
                  <Search size={17} />
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Mã đơn, mã đàn, serial..."
                  />
                </div>
              </label>
              <div className="return-receiving-status-filter">
                <label htmlFor={statusFilterId}>Trạng thái nhập kho</label>
                {isMobile ? (
                  <MobileSelect
                    id={statusFilterId}
                    label="Trạng thái nhập kho"
                    value={status}
                    onChange={setStatus}
                    options={statusOptions}
                  />
                ) : (
                  <select
                    id={statusFilterId}
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    {statusOptions.map(({ value, label }) => (
                      <option
                        key={value}
                        value={value}
                      >
                        {label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
            <div className="after-sales-results">
              Hiển thị {rows.length} / {data.rows.length} đàn hoàn
            </div>
          </div>
          <div className="business-table return-receiving-table">
            <table
              role="table"
              aria-label="Danh sách đàn hoàn"
            >
              <thead role="rowgroup">
                <tr role="row">
                  {Object.entries(columns).map(([field, label]) => (
                    <th
                      key={field}
                      role="columnheader"
                      scope="col"
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody role="rowgroup">
                {rows.map((row) => (
                  <tr
                    role="row"
                    key={row.customerReturnId}
                  >
                    <ReturnCell field="order">
                      <strong>{row.orderCode}</strong>
                      <div className="return-receiving-secondary">
                        {row.serialNumber || row.inventoryNumber}
                      </div>
                    </ReturnCell>
                    <ReturnCell field="date">{businessDate(row.receivedAt, true)}</ReturnCell>
                    <ReturnCell field="status">
                      <span
                        className={`after-sales-badge ${row.status === 'Inspected' ? 'done' : 'processing'}`}
                      >
                        {statuses[row.status] || row.status}
                      </span>
                      <div className="return-receiving-secondary">
                        {row.location
                          ? [
                              row.location.zone,
                              row.location.aisle,
                              row.location.rack,
                              row.location.locationCode,
                            ]
                              .filter(Boolean)
                              .join(' / ')
                          : 'Chưa xác định vị trí'}
                      </div>
                    </ReturnCell>
                    <ReturnCell field="reason">{row.reason || '—'}</ReturnCell>
                    <ReturnCell field="receipt">
                      {row.receiptId ? (
                        <Link to={`/supplier-batch-management/receiving/${row.receiptId}`}>
                          Xem phiếu nhập #{row.receiptId}
                        </Link>
                      ) : (
                        <span>Chưa có phiếu nhập</span>
                      )}
                    </ReturnCell>
                  </tr>
                ))}
                {!state.busy && !rows.length && (
                  <tr role="row">
                    <td
                      role="cell"
                      className="return-receiving-empty"
                      colSpan={Object.keys(columns).length}
                    >
                      Chưa có hàng hoàn phù hợp. Hàng sẽ xuất hiện khi có ghi nhận nhận hoàn vào
                      kho.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </BusinessLayout>
  );
}
