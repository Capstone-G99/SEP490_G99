import { useState } from 'react';
import { businessPut, businessPost, businessError, channelLabel } from '../../api/businessService';
import { isOwner } from './businessHooks';

export default function OrderPricing({ order, reload }) {
  const [prices, setPrices] = useState({});
  const [channel, setChannel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!order) {
    return null;
  }
  if (!isOwner() || ['Completed', 'Cancelled'].includes(order.status)) {
    return <p>Mô hình bán: {channelLabel(order.salesChannel)}</p>;
  }
  return (
    <details>
      <summary>Owner cấu hình mô hình bán và giá thực tế trên đơn</summary>
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await businessPut(`business-inventory/orders/${order.outboundOrderId}/prices`, {
              salesChannel: channel || order.salesChannel,
              items: order.items.map((i) => ({
                outboundOrderItemId: i.outboundOrderItemId,
                price: Number(prices[i.outboundOrderItemId] ?? i.salePrice),
              })),
            });
            await reload();
          } catch (cause) {
            setError(businessError(cause));
          } finally {
            setBusy(false);
          }
        }}
      >
        <label>
          Mô hình bán
          <select
            required
            value={channel || order.salesChannel || ''}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="">Chọn</option>
            <option value="Wholesale">Bán sỉ</option>
            <option value="Retail">Bán lẻ</option>
            <option
              disabled
              value="Unclassified"
            >
              Chưa phân loại
            </option>
          </select>
        </label>
        {order.items.map((i) => (
          <label key={i.outboundOrderItemId}>
            {i.inventoryNumber} — Giá bán (VNĐ)
            <input
              required
              type="number"
              min="0"
              step="1"
              value={prices[i.outboundOrderItemId] ?? i.salePrice ?? ''}
              onChange={(e) => setPrices({ ...prices, [i.outboundOrderItemId]: e.target.value })}
            />
          </label>
        ))}
        <button disabled={busy}>Lưu giá trên đơn</button>
      </form>
      {order.status === 'Inspected' &&
        order.items.some((i) =>
          ['damaged', 'missing', 'lost', 'scratched'].includes(String(i.status).toLowerCase()),
        ) && (
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                await businessPost(
                  `business-inventory/orders/${order.outboundOrderId}/approve-incidents`,
                );
                await reload();
              } catch (cause) {
                setError(businessError(cause));
              } finally {
                setBusy(false);
              }
            }}
          >
            Duyệt sự cố mất/trầy xước
          </button>
        )}
    </details>
  );
}
