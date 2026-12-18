import { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import inventoryAuditService from '../../api/inventoryAuditService.js';
import InstrumentLocationTrace from '../inventory/InstrumentLocationTrace.jsx';
import {
  auditItemKey,
  getAuditLocation,
  getItemAuditHistory,
  formatAuditTime,
} from '../../services/inventoryAuditReview.js';
import { formatInventoryMovementNote } from '../../utils/inventoryMovementNotes.js';

const actionNames = {
  Inbound: 'Nhập kho',
  Receipt: 'Nhập kho',
  Receiving: 'Nhập kho',
  Outbound: 'Xuất kho',
  TransferIn: 'Chuyển vào vị trí',
  TransferOut: 'Chuyển khỏi vị trí',
  Adjustment: 'Điều chỉnh tồn kho',
  Return: 'Hoàn trả',
  PickingCompleted: 'Đã soạn hàng',
  Restocked: 'Đã xếp lại vào kho',
  AuditLocationCorrection: 'Đối chiếu vị trí sau kiểm kê',
  AuditLocationUnconfirmed: 'Chưa xác định vị trí sau kiểm kê',
};
const statusNames = {
  normal: 'Đúng vị trí',
  wrong_location: 'Không tìm thấy',
  found_elsewhere: 'Tìm thấy tại vị trí khác',
  trace_pending: 'Đối chiếu chưa hoàn tất',
  good: 'Đầy đủ & Nguyên vẹn',
  shortage: 'Hao hụt',
  surplus: 'Dư thừa',
  lost: 'Bị mất',
  damaged: 'Hư hỏng',
  damaged_box: 'Hư bao bì',
};

export default function InventoryAuditItemHistory({
  item,
  taskId,
  currentReportId,
  tasks,
  reports,
  locations,
}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const key = auditItemKey(item);
  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    inventoryAuditService
      .getItemHistory(taskId, key)
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch(() => {
        if (active) {
          setError('Không thể tải lịch sử vật phẩm. Vui lòng thử lại.');
        }
      });
    return () => {
      active = false;
    };
  }, [taskId, key, attempt]);
  const audits = getItemAuditHistory(item, tasks, reports);
  const locationName = (id) =>
    id == null
      ? ''
      : (() => {
          const loc = getAuditLocation({ locationId: id, type: item.type }, [], locations);
          return [loc.name, loc.detail].filter(Boolean).join(' · ');
        })();
  return (
    <div className="audit-item-history">
      <div className="audit-item-history-heading">
        <h4>
          <History
            size={16}
            aria-hidden="true"
          /> Lịch sử vật phẩm</h4>
        <span>Dữ liệu nhập/xuất và các lần kiểm kê được lưu riêng</span>
      </div>
      <div className="audit-item-history-columns">
        <section aria-label="Lịch sử nhập xuất và di chuyển">
          <h5>Nhập/xuất & di chuyển</h5>
          {!data && !error && (
            <p role="status">Đang tải lịch sử nhập kho, di chuyển và sửa chữa…</p>
          )}
          {error && (
            <p role="alert">
              {error} <button
                type="button"
                className="audit-history-link"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RefreshCw size={14} /> Thử lại</button>
            </p>
          )}
          {data && (
            <>
              {data.limitation && <p className="audit-history-hint">{data.limitation}</p>}
              {!data.events?.length && (
                <p>Chưa có giao dịch nguồn được ghi nhận cho vật phẩm này.</p>
              )}
              <ol className="audit-history-list">
                {(data.events || []).map((event) => (
                  <li key={event.id}>
                    <strong>{actionNames[event.action] || event.action}</strong>
                    <span>
                      {formatAuditTime(event.at)} · {event.actor || 'Chưa ghi nhận người thực hiện'}
                    </span>
                    {event.reference && <span>Chứng từ: {event.reference}</span>}
                    {event.quantity != null && <span>Số lượng: {event.quantity}</span>}
                    {(event.fromLocationId != null || event.toLocationId != null) && (
                      <span>
                        {event.fromLocationId != null &&
                          `Từ: ${locationName(event.fromLocationId)}`}
                        {event.fromLocationId != null && event.toLocationId != null && ' → '}
                        {event.toLocationId != null && `Đến: ${locationName(event.toLocationId)}`}
                        {event.action === 'PickingCompleted' && ' → Đến: Đã soạn hàng'}
                      </span>
                    )}
                    {event.note && <p>{formatInventoryMovementNote(event.action, event.note)}</p>}
                  </li>
                ))}
              </ol>
              {data.notes && (
                <details>
                  <summary>Ghi chú đang lưu trong hồ sơ</summary>
                  <p className="audit-history-notes">{data.notes}</p>
                </details>
              )}
            </>
          )}
        </section>
        <section aria-label="Các lần kiểm kê đã lưu">
          <h5>Các lần kiểm kê đã lưu <span>({audits.length})</span>
          </h5>
          {!audits.length && <p>Chưa có kết quả kiểm kê được lưu.</p>}
          <ol className="audit-history-list">
            {audits.map((audit) => (
              <li
                key={audit.id}
                className={audit.id === currentReportId ? 'audit-current-history' : ''}
              >
                {audit.id === currentReportId && (
                  <span className="audit-current-tag">Báo cáo đang xem</span>
                )}
                <strong>{audit.taskTitle || 'Kiểm kê'}</strong>
                <span>
                  {formatAuditTime(audit.at)} · {audit.actorName || '—'}
                </span>
                <span className={`audit-history-result history-result-${audit.status}`}>
                  {audit.status === 'lost' && item.type === 'INSTRUMENT'
                    ? 'Bị mất (báo cáo cũ)'
                    : statusNames[audit.status] || audit.status || 'Chưa kiểm tra'}
                </span>
                <dl className="audit-history-quantities">
                  <div>
                    <dt>SL hệ thống</dt>
                    <dd>{audit.expected}</dd>
                  </div>
                  <div>
                    <dt>SL thực tế tại vị trí</dt>
                    <dd>{audit.actual ?? '—'}</dd>
                  </div>
                </dl>
                {audit.note && <p>{audit.note}</p>}
                {audit.locationTrace?.enabled &&
                  (audit.id === currentReportId ? (
                    <p className="audit-history-hint">Chuỗi đối chiếu hiển thị tại kết quả của đàn ở trên.</p>
                  ) : (
                    <details className="audit-past-trace">
                      <summary>Xem chuỗi đối chiếu đã lưu</summary>
                      <InstrumentLocationTrace
                        instrument={item}
                        location={item}
                        trace={audit.locationTrace}
                        locations={locations}
                        readOnly
                      />
                    </details>
                  ))}
                {audit.review && (
                  <div className={`audit-history-review review-${audit.review.status}`}>
                    <strong>
                      {audit.review.status === 'rejected' ? 'Yêu cầu kiểm lại' : 'Đã duyệt'}
                    </strong>
                    <span>
                      {audit.review.actorName} · {formatAuditTime(audit.review.at)}
                    </span>
                    {audit.review.note && <p>{audit.review.note}</p>}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
