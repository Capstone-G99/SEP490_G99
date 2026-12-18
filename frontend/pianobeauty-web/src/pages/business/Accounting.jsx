import HistoricalOrderPrices from './HistoricalOrderPrices';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import BusinessLayout from './BusinessLayout';
import { isOwner, useBusinessLoad } from './businessHooks';
import {
  businessGet,
  businessPost,
  channelLabel,
  money,
  businessDate,
} from '../../api/businessService';

const categoryLabels = {
  SalePayment: 'Thu bán hàng',
  Refund: 'Hoàn tiền',
  Salary: 'Chi lương',
  OperatingExpense: 'Chi phí vận hành',
  PurchasePayment: 'Chi mua hàng',
  Other: 'Thu/chi khác',
};
const localToday = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
export default function Accounting() {
  const [tab, setTab] = useState('reports');
  const [from, setFrom] = useState(
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`,
  );
  const [to, setTo] = useState(
    new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).toLocaleDateString('sv-SE'),
  );
  const state = useBusinessLoad(async () => {
    const [sources, entries, payroll, orders, report] = await Promise.all([
      businessGet('accounting/sources'),
      businessGet('accounting/entries'),
      businessGet('accounting/payroll'),
      businessGet('accounting/orders'),
      businessGet('accounting/reports', {
        from: from ? new Date(`${from}T00:00:00+07:00`).toISOString() : '',
        to: to ? new Date(`${to}T00:00:00+07:00`).toISOString() : '',
      }),
    ]);
    return { sources, entries, payroll, orders, report };
  }, [from, to]);
  const [source, setSource] = useState({ name: '', type: 'Cash' });
  const [period, setPeriod] = useState({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
  });
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [cash, setCash] = useState({
    moneySourceId: '',
    direction: 'In',
    category: 'SalePayment',
    amount: '',
    outboundOrderId: '',
    payrollEntryId: '',
    salesChannel: 'Unallocated',
    occurredDate: localToday(),
    notes: '',
  });
  const data = state.data;
  const submitCash = (e) => {
    e.preventDefault();
    state.run(async () => {
      await businessPost('accounting/entries', {
        ...cash,
        requestKey,
        occurredAt: new Date(`${cash.occurredDate}T00:00:00+07:00`).toISOString(),
        moneySourceId: Number(cash.moneySourceId),
        amount: Number(cash.amount),
        outboundOrderId:
          cash.category === 'SalePayment' || cash.category === 'Refund'
            ? Number(cash.outboundOrderId)
            : null,
        payrollEntryId: cash.category === 'Salary' ? Number(cash.payrollEntryId) : null,
      });
      setCash({ ...cash, amount: '', notes: '' });
      setRequestKey(crypto.randomUUID());
    });
  };
  return (
    <BusinessLayout
      title="Kế toán và báo cáo quản trị"
      state={state}
    >
      <div
        className="business-tabs"
        role="tablist"
      >
        {[
          ['reports', 'Báo cáo'],
          ['cash', 'Thu/chi'],
          ['payroll', 'Lương'],
          ['orders', 'Theo dõi đơn'],
        ].map(([key, label]) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'reports' && (
        <>
          <form onSubmit={(e) => e.preventDefault()}>
            <label>
              Từ ngày
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label>
              Đến trước ngày
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
          </form>
          <p>
            Khoảng báo cáo: {businessDate(from)} đến trước {businessDate(to)} (giờ Việt Nam).
          </p>
          <p>
            Doanh thu và giá vốn ghi theo giao hàng, điều chỉnh hàng hoàn theo ngày nhận. Dòng tiền
            ghi theo chứng từ. Chi phí chung hiển thị ở Chưa phân bổ.
          </p>
          {data?.report.missingHistoricalPrices > 0 && (
            <p className="business-warning">
              {data.report.missingHistoricalPrices} sản phẩm lịch sử thiếu giá, báo cáo cần đối
              chiếu.
            </p>
          )}
          <div className="business-cards">
            {[
              ['revenue', 'Doanh thu thuần'],
              ['cost', 'Giá vốn'],
              ['grossProfit', 'Lợi nhuận gộp'],
              ['expense', 'Chi phí'],
              ['netProfit', 'Lợi nhuận thuần'],
            ].map(([key, label]) => (
              <div
                className="business-card"
                key={key}
              >
                {label}
                <b>{money(data?.report.total[key])}</b>
              </div>
            ))}
          </div>
          <p>Biên lợi nhuận gộp tổng: {data?.report.total.grossMargin == null
              ? 'Không áp dụng'
              : `${data.report.total.grossMargin}%`} · Biên lợi nhuận thuần tổng: {data?.report.total.netMargin == null
              ? 'Không áp dụng'
              : `${data.report.total.netMargin}%`}
          </p>
          <div className="business-table">
            <table>
              <thead>
                <tr>
                  <th>Mô hình</th>
                  <th>Doanh thu</th>
                  <th>Giá vốn</th>
                  <th>LN gộp</th>
                  <th>Chi phí</th>
                  <th>LN thuần</th>
                  <th>Biên gộp</th>
                  <th>Biên thuần</th>
                </tr>
              </thead>
              <tbody>
                {(data?.report.channels || []).map((r) => (
                  <tr key={r.salesChannel}>
                    <td>{channelLabel(r.salesChannel)}</td>
                    {['revenue', 'cost', 'grossProfit', 'expense', 'netProfit'].map((k) => (
                      <td key={k}>{money(r[k])}</td>
                    ))}
                    <td>{r.grossMargin == null ? '—' : `${r.grossMargin}%`}</td>
                    <td>{r.netMargin == null ? '—' : `${r.netMargin}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Tổng thu thực tế: {money(data?.report.cashIn)} · Tổng chi thực tế: {money(data?.report.cashOut)} · Dòng tiền ròng: {money((data?.report.cashIn || 0) - (data?.report.cashOut || 0))}
          </p>
        </>
      )}
      {tab === 'cash' && (
        <>
          <details>
            <summary>Thêm nguồn tiền</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                state.run(() => businessPost('accounting/sources', source));
              }}
            >
              <label>
                Tên quỹ/tài khoản
                <input
                  required
                  maxLength={150}
                  value={source.name}
                  onChange={(e) => setSource({ ...source, name: e.target.value })}
                />
              </label>
              <label>
                Loại
                <select
                  value={source.type}
                  onChange={(e) => setSource({ ...source, type: e.target.value })}
                >
                  <option value="Cash">Tiền mặt</option>
                  <option value="Bank">Ngân hàng</option>
                </select>
              </label>
              <button>Thêm nguồn</button>
            </form>
          </details>
          <form onSubmit={submitCash}>
            <label>
              Nguồn tiền
              <select
                required
                value={cash.moneySourceId}
                onChange={(e) => setCash({ ...cash, moneySourceId: e.target.value })}
              >
                <option value="">Chọn nguồn</option>
                {(data?.sources || []).map((s) => (
                  <option
                    key={s.moneySourceId}
                    value={s.moneySourceId}
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nghiệp vụ
              <select
                value={cash.category}
                onChange={(e) =>
                  setCash({
                    ...cash,
                    category: e.target.value,
                    direction: e.target.value === 'SalePayment' ? 'In' : 'Out',
                  })
                }
              >
                {Object.entries(categoryLabels).map(([k, v]) => (
                  <option
                    key={k}
                    value={k}
                  >
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Thu/chi
              <select
                value={cash.direction}
                onChange={(e) => setCash({ ...cash, direction: e.target.value })}
              >
                <option value="In">Thu</option>
                <option value="Out">Chi</option>
              </select>
            </label>
            <label>
              Số tiền
              <input
                type="number"
                min="1"
                step="1"
                required
                value={cash.amount}
                onChange={(e) => setCash({ ...cash, amount: e.target.value })}
              />
            </label>
            {['SalePayment', 'Refund'].includes(cash.category) && (
              <label>
                Đơn xuất
                <select
                  required
                  value={cash.outboundOrderId}
                  onChange={(e) => setCash({ ...cash, outboundOrderId: e.target.value })}
                >
                  <option value="">Chọn đơn</option>
                  {(data?.orders || [])
                    .filter((o) => !o.isBusinessCompleted && !o.missingHistoricalPrices)
                    .map((o) => (
                      <option
                        key={o.outboundOrderId}
                        value={o.outboundOrderId}
                      >
                        {o.orderCode} · Cần thu {money(o.receivable)} · Cần hoàn {money(o.refundDue)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {cash.category === 'Salary' && (
              <label>
                Khoản lương
                <select
                  required
                  value={cash.payrollEntryId}
                  onChange={(e) => setCash({ ...cash, payrollEntryId: e.target.value })}
                >
                  <option value="">Chọn khoản lương</option>
                  {(data?.payroll || [])
                    .filter((p) => p.status === 'Unpaid')
                    .map((p) => (
                      <option
                        key={p.payrollEntryId}
                        value={p.payrollEntryId}
                      >
                        {p.fullName} · {p.month}/{p.year} · Còn {money(p.amount - p.paidAmount)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {cash.category === 'OperatingExpense' && (
              <label>
                Phân bổ
                <select
                  value={cash.salesChannel}
                  onChange={(e) => setCash({ ...cash, salesChannel: e.target.value })}
                >
                  {['Unallocated', 'Wholesale', 'Retail'].map((c) => (
                    <option
                      key={c}
                      value={c}
                    >
                      {channelLabel(c)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Ngày thu/chi
              <input
                type="date"
                required
                value={cash.occurredDate}
                onChange={(e) => setCash({ ...cash, occurredDate: e.target.value })}
              />
            </label>
            <label>
              Nội dung
              <input
                maxLength={2000}
                value={cash.notes}
                onChange={(e) => setCash({ ...cash, notes: e.target.value })}
              />
            </label>
            <button>Ghi nhận</button>
          </form>
          <div className="business-table">
            <table>
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Nguồn</th>
                  <th>Nghiệp vụ</th>
                  <th>Thu/chi</th>
                  <th>Số tiền</th>
                  <th>Nội dung</th>
                </tr>
              </thead>
              <tbody>
                {(data?.entries || []).map((e) => (
                  <tr key={e.cashEntryId}>
                    <td>{businessDate(e.occurredAt, true)}</td>
                    <td>{e.source}</td>
                    <td>{categoryLabels[e.category]}</td>
                    <td>{e.direction === 'In' ? 'Thu' : 'Chi'}</td>
                    <td>{money(e.amount)}</td>
                    <td>{e.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      {tab === 'payroll' && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              state.run(() =>
                businessPost('accounting/payroll', {
                  year: Number(period.year),
                  month: Number(period.month),
                }),
              );
            }}
          >
            <label>
              Năm
              <input
                required
                type="number"
                min="2000"
                max="2100"
                value={period.year}
                onChange={(e) => setPeriod({ ...period, year: e.target.value })}
              />
            </label>
            <label>
              Tháng
              <input
                required
                type="number"
                min="1"
                max="12"
                value={period.month}
                onChange={(e) => setPeriod({ ...period, month: e.target.value })}
              />
            </label>
            <button>Tạo lương theo cấu hình Owner</button>
          </form>
          <div className="business-table">
            <table>
              <thead>
                <tr>
                  <th>Nhân viên</th>
                  <th>Kỳ</th>
                  <th>Lương</th>
                  <th>Đã trả</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {(data?.payroll || []).map((p) => (
                  <tr key={p.payrollEntryId}>
                    <td>{p.fullName}</td>
                    <td>
                      {p.month}/{p.year}
                    </td>
                    <td>{money(p.amount)}</td>
                    <td>{money(p.paidAmount)}</td>
                    <td>{p.status === 'Paid' ? 'Đã thanh toán' : 'Chưa thanh toán'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>Thanh toán lương tại tab Thu/chi.</p>
        </>
      )}
      {tab === 'orders' && (
        <>
          <p>
            <Link to="/customer-returns">Nhập lại hàng hoàn từ đơn xuất</Link>
          </p>
          <div className="business-table">
            <table>
              <thead>
                <tr>
                  <th>Đơn</th>
                  <th>Mô hình</th>
                  <th>Giao hàng</th>
                  <th>Thanh toán</th>
                  <th>Hoàn tiền</th>
                  <th>Hoàn thành</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {(data?.orders || []).map((o) => (
                  <tr key={o.outboundOrderId}>
                    <td>
                      <Link to={`/outbound-orders/${o.outboundOrderId}`}>{o.orderCode}</Link>
                    </td>
                    <td>{channelLabel(o.salesChannel)}</td>
                    <td>
                      {
                        { Returned: 'Hoàn hàng', Delivered: 'Đã giao', Undelivered: 'Chưa giao' }[
                          o.deliveryStatus
                        ]
                      }
                    </td>
                    <td>
                      {o.paymentStatus === 'NeedsReconciliation'
                        ? 'Chưa đối chiếu giá lịch sử'
                        : o.paymentStatus === 'Paid'
                          ? 'Đã thanh toán'
                          : 'Chưa thanh toán'}
                      <small>Còn thu {money(o.receivable)}</small>
                    </td>
                    <td>
                      {
                        {
                          Unrefunded: 'Chưa hoàn tiền',
                          Refunded: 'Đã hoàn tiền',
                          NotApplicable: 'Không áp dụng',
                        }[o.refundStatus]
                      }
                      <small>Còn hoàn {money(o.refundDue)}</small>
                    </td>
                    <td>
                      {o.isBusinessCompleted ? 'Hoàn thành đơn hàng' : 'Chưa hoàn thành đơn hàng'}
                    </td>
                    <td>
                      <div className="business-actions">
                        {o.dispatchOrderId ? (
                          <Link to={`/dispatch-orders?orderId=${o.outboundOrderId}`}>
                            Quản lý giao hàng
                          </Link>
                        ) : (
                          !o.deliveredAt &&
                          !o.missingHistoricalPrices && (
                            <button
                              onClick={() =>
                                state.run(() =>
                                  businessPost(`accounting/orders/${o.outboundOrderId}/delivery`),
                                )
                              }
                            >
                              Đã giao
                            </button>
                          )
                        )}
                        <button
                          disabled={o.missingHistoricalPrices}
                          onClick={() =>
                            state.run(() =>
                              businessPost(`accounting/orders/${o.outboundOrderId}/completion`, {
                                complete: !o.isBusinessCompleted,
                              }),
                            )
                          }
                        >
                          {o.isBusinessCompleted ? 'Mở lại đơn' : 'Hoàn thành'}
                        </button>
                      </div>
                      {o.missingHistoricalPrices && isOwner() && (
                        <HistoricalOrderPrices
                          orderId={o.outboundOrderId}
                          reload={state.load}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </BusinessLayout>
  );
}
