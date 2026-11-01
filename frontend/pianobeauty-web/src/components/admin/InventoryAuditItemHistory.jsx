import { useEffect, useState } from 'react';
import { History, RefreshCw } from 'lucide-react';
import inventoryAuditService from '../../api/inventoryAuditService.js';
import { auditItemKey, getAuditLocation, getItemAuditHistory, formatAuditTime } from '../../services/inventoryAuditReview.js';

const actionNames = { Inbound: 'Nhập kho', Receipt: 'Nhập kho', Receiving: 'Nhập kho', Outbound: 'Xuất kho',
  TransferIn: 'Chuyển vào vị trí', TransferOut: 'Chuyển khỏi vị trí', Adjustment: 'Điều chỉnh tồn kho', Return: 'Hoàn trả',
  PickingCompleted: 'Đã soạn hàng', Restocked: 'Đã xếp lại vào kho' };
const statusNames = { normal: 'Bình thường', good: 'Đầy đủ & Nguyên vẹn', shortage: 'Hao hụt', surplus: 'Dư thừa',
  lost: 'Bị mất', damaged: 'Hư hỏng', damaged_box: 'Hư bao bì' };

export default function InventoryAuditItemHistory({ item, taskId, tasks, reports, locations }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const key = auditItemKey(item);
  useEffect(() => {
    let active = true;
    setData(null); setError('');
    inventoryAuditService.getItemHistory(taskId, key).then(result => { if (active) setData(result); })
      .catch(() => { if (active) setError('Không thể tải lịch sử vật phẩm. Vui lòng thử lại.'); });
    return () => { active = false; };
  }, [taskId, key, attempt]);
  const audits = getItemAuditHistory(item, tasks, reports);
  const locationName = id => id == null ? '' : (() => {
    const loc = getAuditLocation({ locationId: id, type: item.type }, [], locations);
    return [loc.name, loc.detail].filter(Boolean).join(' · ');
  })();
  return <div className="audit-item-history">
    <h4><History size={16} aria-hidden="true" /> Lịch sử vật phẩm</h4>
    {!data && !error && <p role="status">Đang tải lịch sử nhập kho, di chuyển và sửa chữa…</p>}
    {error && <p role="alert">{error} <button type="button" className="audit-history-link" onClick={() => setAttempt(value => value + 1)}><RefreshCw size={14} /> Thử lại</button></p>}
    {data && <>
      {data.limitation && <p className="audit-history-hint">{data.limitation}</p>}
      {!data.events?.length && <p>Chưa có giao dịch nguồn được ghi nhận cho vật phẩm này.</p>}
      <ol className="audit-history-list">
        {(data.events || []).map(event => <li key={event.id}>
          <strong>{actionNames[event.action] || event.action}</strong>
          <span>{formatAuditTime(event.at)} · {event.actor || 'Chưa ghi nhận người thực hiện'}</span>
          {event.reference && <span>Chứng từ: {event.reference}</span>}
          {event.quantity != null && <span>Số lượng: {event.quantity}</span>}
          {(event.fromLocationId != null || event.toLocationId != null) && <span>
            {event.fromLocationId != null && `Từ: ${locationName(event.fromLocationId)}`}
            {event.fromLocationId != null && event.toLocationId != null && ' → '}
            {event.toLocationId != null && `Đến: ${locationName(event.toLocationId)}`}
            {event.action === 'PickingCompleted' && ' → Đến: Đã soạn hàng'}
          </span>}
          {event.note && <p>{event.note}</p>}
        </li>)}
      </ol>
      {data.notes && <details><summary>Ghi chú đang lưu trong hồ sơ</summary><p className="audit-history-notes">{data.notes}</p></details>}
    </>}
    <h4>Các lần kiểm kê đã lưu ({audits.length})</h4>
    {!audits.length && <p>Chưa có kết quả kiểm kê được lưu.</p>}
    <ol className="audit-history-list">
      {audits.map(audit => <li key={audit.id}>
        <strong>{audit.taskTitle}</strong><span>{formatAuditTime(audit.at)} · {audit.actorName || '—'}</span>
        <span>Hệ thống: {audit.expected} · Thực tế: {audit.actual ?? '—'} · {statusNames[audit.status] || audit.status || 'Chưa kiểm tra'}</span>
        {audit.note && <p>{audit.note}</p>}
        {audit.review && <p>{audit.review.status === 'rejected' ? 'Yêu cầu kiểm lại' : 'Đã duyệt'} · {audit.review.actorName} · {formatAuditTime(audit.review.at)}{audit.review.note && ` · ${audit.review.note}`}</p>}
      </li>)}
    </ol>
  </div>;
}
