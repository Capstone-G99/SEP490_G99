import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, RefreshCw, X } from 'lucide-react';
import repairService from '../../api/repairService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';
import './RepairHistoryModal.css';

const statusNames = {
  Reserved: 'Đã giữ cho đơn xuất',
  Available: 'Có sẵn',
  'Under-repair': 'Đang sửa chữa',
  'Out-for-repair': 'Chờ sửa chữa',
  Repaired: 'Đã sửa chữa',
  Lost: 'Bị mất',
  Sold: 'Đã bán',
  Dispatching: 'Đang xuất',
  PendingDisposal: 'Chờ thanh lý',
  PendingInspection: 'Chờ kiểm định',
  PendingStorage: 'Chờ Staff cất hàng',
  New: 'Mới',
  Used: 'Cũ',
  Unrepairable: 'Không thể sửa chữa',
  Assigned: 'Đã phân công',
  Picking: 'Đang soạn hàng',
  Inspected: 'Chờ duyệt kết quả',
  Completed: 'Đã duyệt xuất',
  Cancelled: 'Đã hủy',
  PendingDispatch: 'Chờ giao hàng',
};
const cleanNotes = (value) =>
  String(value || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

export default function RepairHistoryModal({ repairOrderId, repairAssignmentId, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    let active = true;
    setData(null);
    setError('');
    const request = repairAssignmentId
      ? repairService.getAssignmentHistory(repairAssignmentId)
      : repairService.getHistory(repairOrderId);
    request
      .then((result) => {
        if (active) {
          setData(result);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(apiErrorMessage(cause, 'Không thể tải lịch sử.'));
        }
      });
    return () => {
      active = false;
    };
  }, [repairOrderId, repairAssignmentId, attempt]);

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    return () => {
      previousFocus?.focus();
    };
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
    if (event.key !== 'Tab') {
      return;
    }
    const focusable = dialogRef.current?.querySelectorAll('button:not(:disabled), a[href]');
    if (!focusable?.length) {
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div
      className="repair-history-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="repair-history-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="repair-history-title"
        onKeyDown={handleKeyDown}
      >
        <header className="repair-history-header">
          <h2 id="repair-history-title">
            <History size={21} /> Lịch sử đơn {repairAssignmentId ? `SC-${repairAssignmentId}` : `#${repairOrderId}`}
          </h2>
          <button
            ref={closeRef}
            type="button"
            className="repair-modal-close-btn"
            onClick={onClose}
            aria-label="Đóng lịch sử"
          >
            <X size={21} />
          </button>
        </header>
        <div className="repair-history-body">
          {!data && !error && <p role="status">Đang tải lịch sử đơn sửa chữa…</p>}
          {error && (
            <div
              role="alert"
              className="repair-history-error"
            >
              <p>{error}</p>
              <button
                type="button"
                className="repair-btn-secondary"
                onClick={() => setAttempt((value) => value + 1)}
              >
                <RefreshCw size={15} /> Thử lại
              </button>
            </div>
          )}
          {data && (
            <>
              {repairAssignmentId && <p>{data.instrumentCount} nhạc cụ trong đơn sửa chữa</p>}
              {data.instrument && (
                <dl className="repair-history-snapshot">
                  <div>
                    <dt>Serial / Mã đàn</dt>
                    <dd>{data.instrument.serialNumber}</dd>
                  </div>
                  <div>
                    <dt>Model - Maker</dt>
                    <dd>
                      {[data.instrument.modelName, data.instrument.makerName]
                        .filter(Boolean)
                        .join(' - ') || 'Chưa ghi nhận'}
                    </dd>
                  </div>
                  <div>
                    <dt>Vị trí đang lưu trong hồ sơ</dt>
                    <dd>{data.instrument.location || 'Chưa ghi nhận'}</dd>
                  </div>
                  <div>
                    <dt>Tình trạng / Trạng thái trong kho</dt>
                    <dd>
                      {[data.instrument.condition, data.instrument.status]
                        .filter(Boolean)
                        .map((value) => statusNames[value] || value)
                        .join(' / ') || 'Chưa ghi nhận'}
                    </dd>
                  </div>
                </dl>
              )}
              {data.relatedOrders?.length > 0 && (
                <section className="repair-history-sources">
                  <h3>Đơn xuất / bàn giao liên quan</h3>
                  {data.relatedOrders.map((source) => (
                    <div key={source.outboundOrderId}>
                      <Link to={`/outbound-orders/${source.outboundOrderId}`}>
                        {source.orderCode}
                      </Link>
                      {source.handoverCode && <span> · Bàn giao: {source.handoverCode}</span>}
                      <p>
                        {statusNames[source.status] || source.status} · Người tạo: {source.createdBy || 'Chưa ghi nhận'} · Phụ trách: {source.assignedStaff || 'Chưa phân công'}
                      </p>
                    </div>
                  ))}
                </section>
              )}
              <h3>Các mốc đã lưu ({data.events?.length || 0})</h3>
              {!data.events?.length && <p>Chưa có mốc nào được ghi nhận cho đơn sửa chữa này.</p>}
              <ol className="repair-history-timeline">
                {(data.events || []).map((event) => (
                  <li key={event.id}>
                    <strong>{event.action}</strong>
                    {event.instrumentLabel && <span>Nhạc cụ: {event.instrumentLabel}</span>}
                    <span>
                      {event.at ? formatDateTime(event.at) : 'Chưa ghi nhận thời gian'} · {event.actor || 'Chưa ghi nhận người thực hiện'}
                    </span>
                    {event.reference && <span>Chứng từ: {event.reference}</span>}
                    {(event.fromLocation || event.toLocation) && (
                      <span>
                        {event.fromLocation && `Từ: ${event.fromLocation}`}
                        {event.fromLocation && event.toLocation && ' → '}
                        {event.toLocation && `Đến: ${event.toLocation}`}
                      </span>
                    )}
                    {cleanNotes(event.note) && <p>{cleanNotes(event.note)}</p>}
                  </li>
                ))}
              </ol>
              {cleanNotes(data.notes) && (
                <section className="repair-history-sources">
                  <h3>Ghi chú hồ sơ sửa chữa hiện tại</h3>
                  <p>{cleanNotes(data.notes)}</p>
                </section>
              )}
            </>
          )}
        </div>
        <footer className="repair-history-footer">
          <button
            type="button"
            className="repair-btn-secondary"
            onClick={onClose}
          >
            Đóng
          </button>
        </footer>
      </section>
    </div>
  );
}
