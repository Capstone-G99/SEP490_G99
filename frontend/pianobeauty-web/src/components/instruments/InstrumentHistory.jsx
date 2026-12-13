import { useEffect, useState } from 'react';
import instrumentService from '../../api/instrumentService';
import repairService from '../../api/repairService';
import axiosClient from '../../api/axiosClient';
import { apiErrorMessage } from '../../api/apiError';

const dateText = value => value ? new Date(value).toLocaleString('vi-VN') : 'Chưa ghi nhận';

export default function InstrumentHistory({ instrumentId }) {
  const [state, setState] = useState({ loading: true, error: '', movements: [], statuses: [], repairs: [] });
  useEffect(() => {
    let active = true;
    setState({ loading: true, error: '', movements: [], statuses: [], repairs: [] });
    (async () => {
      try {
        const [movements, statuses, orders] = await Promise.all([
          axiosClient.get(`/api/v1/instruments/${instrumentId}/history`).then(response => response.data),
          instrumentService.getStatusHistory(instrumentId),
          repairService.getOrders({ instrumentId }),
        ]);
        const repairs = await Promise.all(orders.map(async order => ({ ...order,
          details: await repairService.getDetails({ repairOrderId: order.repairOrderId }),
        })));
        repairs.sort((a, b) => new Date(a.startDate || a.createdAt) - new Date(b.startDate || b.createdAt)
          || a.repairOrderId - b.repairOrderId);
        if (active) setState({ loading: false, error: '', movements, statuses, repairs });
      } catch (cause) {
        if (active) setState({ loading: false, error: apiErrorMessage(cause, 'Không thể tải lịch sử đàn.'), movements: [], statuses: [], repairs: [] });
      }
    })();
    return () => { active = false; };
  }, [instrumentId]);

  return <section className="im-instrument-history" aria-label="Lịch sử đàn">
    <h3>Lịch sử đàn</h3>
    {state.loading && <p role="status">Đang tải lịch sử…</p>}
    {state.error && <p role="alert">{state.error}</p>}
    {!state.loading && !state.error && <>
      <h4>Lịch sử thay đổi trạng thái</h4>
      {!state.statuses.length && <p>Chưa có thay đổi trạng thái được ghi nhận.</p>}
      <ol>{state.statuses.map(event => <li key={event.id}>
        <strong>{event.previousStatus} → {event.newStatus}</strong>
        <p>{dateText(event.occurredAt)} — {event.performedByUsername || (event.performedBy ? `Người dùng #${event.performedBy}` : 'Hệ thống')}</p>
      </li>)}</ol>
      <h4>Lịch sử sửa chữa</h4>
      {!state.repairs.length && <p>Chưa có đơn sửa chữa.</p>}
      <ol>{state.repairs.map(order => <li key={order.repairOrderId}>
        <strong>Đơn sửa chữa #{order.repairOrderId}</strong>
        <p>Kỹ thuật viên: {order.technicianUsername || order.technicianName || 'Chưa phân công'}</p>
        <p>Ngày bắt đầu: {dateText(order.startDate)}. Ngày hoàn thành: {dateText(order.completionDate)}</p>
        <p>Kết quả: {order.status}. {order.notes}</p>
        {order.details.map(detail => <p key={detail.repairDetailId}>Vấn đề: {detail.description}. Kết quả sửa: {detail.status || detail.repairType || 'Chưa ghi nhận'}. {detail.notes}</p>)}
      </li>)}</ol>
      <h4>Lịch sử giao dịch kho</h4>
      {!state.movements.length && <p>Chưa có giao dịch kho.</p>}
      <ol>{state.movements.map(event => <li key={event.inventoryTransactionId}>
        <strong>{event.transactionType}</strong> — {dateText(event.occurredAt)}
        <p>{event.performedByUsername || 'Hệ thống'}: {event.notes}</p>
      </li>)}</ol>
    </>}
  </section>;
}
