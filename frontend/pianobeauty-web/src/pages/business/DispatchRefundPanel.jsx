import { CheckCircle2, ChevronDown, Clock, CreditCard } from 'lucide-react';
import { businessDate } from '../../api/businessService';

export default function DispatchRefundPanel({ state, canManage, busy, onConfirm }) {
  if (!state.visible) {
    return null;
  }
  const received = state.rows.filter((item) => item.returnedToWarehouse);
  const pending = received.filter((item) => !item.refunded);
  const keptCount = state.rows.length - received.length;
  const complete = state.rows.length > 0 && state.refundedCount === state.rows.length;
  const caption =
    pending.length > 0
      ? `${pending.length} đàn nhận hoàn chưa xác nhận hoàn tiền`
      : received.length > 0
        ? `Đã xác nhận ${received.length}/${received.length} đàn nhận hoàn`
        : 'Chưa có đàn nhận hoàn';

  return (
    <details
      className="dispatch-refund-panel"
      open={pending.length > 0}
    >
      <summary className="dispatch-refund-summary">
        <span className="dispatch-refund-icon">
          <CreditCard
            size={18}
            aria-hidden="true"
          />
        </span>
        <span className="dispatch-refund-heading">
          <strong>Hoàn tiền cho khách</strong>
          <small>
            {caption}
            {keptCount > 0 && ` · ${keptCount} đàn khách đang giữ`}
          </small>
        </span>
        <span
          className={`dispatch-refund-status ${complete ? 'done' : state.refundedCount > 0 ? 'partial' : 'pending'}`}
        >
          {complete ? <CheckCircle2 size={13} /> : <Clock size={13} />}
          {state.label}
        </span>
        <ChevronDown
          className="dispatch-refund-chevron"
          size={17}
          aria-hidden="true"
        />
      </summary>
      <div className="dispatch-refund-content">
        <p className="dispatch-refund-help">
          Xác nhận từng đàn sau khi đã hoàn tiền cho khách. Đàn còn ở khách tiếp tục được theo dõi
          riêng.
        </p>
        <div
          className="dispatch-refund-table-head"
          aria-hidden="true"
        >
          <span>Sản phẩm</span>
          <span>Trạng thái hoàn tiền</span>
          <span>Xác nhận</span>
        </div>
        <ul className="dispatch-refund-list">
          {state.rows.map((item) => {
            const audit = item.audit || (item.refunded ? state.confirmation : null);
            const serial = item.serialNumber || item.inventoryNumber || `Đàn #${item.instrumentId}`;
            return (
              <li
                key={item.instrumentId}
                className={`dispatch-refund-row ${!item.returnedToWarehouse ? 'customer-kept' : ''}`}
              >
                <div className="dispatch-refund-product">
                  <strong>{serial}</strong>
                  <small>
                    {[item.brandName, item.modelName].filter(Boolean).join(' · ') || 'Nhạc cụ'}
                  </small>
                </div>
                <span
                  className={`dispatch-refund-item-status ${item.refunded ? 'done' : item.canConfirm ? 'pending' : 'muted'}`}
                >
                  {item.refunded && (
                    <CheckCircle2
                      size={13}
                      aria-hidden="true"
                    />
                  )}
                  {item.refundLabel}
                </span>
                <div className="dispatch-refund-action">
                  {canManage && item.canConfirm ? (
                    <button
                      type="button"
                      className="dispatch-refund-confirm"
                      disabled={busy}
                      aria-label={`Xác nhận đã hoàn tiền cho đàn ${serial}`}
                      onClick={() => onConfirm(item)}
                    >
                      <CheckCircle2 size={15} />
                      {busy ? 'Đang lưu…' : 'Xác nhận hoàn tiền'}
                    </button>
                  ) : audit?.refundConfirmedAt ? (
                    <div className="dispatch-refund-audit">
                      <span>{audit.refundConfirmedBy || 'Nhân viên phụ trách'}</span>
                      <time>{businessDate(audit.refundConfirmedAt, true)}</time>
                    </div>
                  ) : (
                    <span className="dispatch-refund-empty">—</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
