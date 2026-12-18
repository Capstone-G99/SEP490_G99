import { useEffect, useState } from 'react';
import { businessGet, businessPost, businessError } from '../../api/businessService';

export default function HistoricalOrderPrices({ orderId, reload }) {
  const [items, setItems] = useState([]);
  const [prices, setPrices] = useState({});
  const [channel, setChannel] = useState('');
  const [date, setDate] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    businessGet(`outbound-orders/${orderId}`)
      .then((o) => {
        if (active) {
          setItems(o.items.filter((i) => i.wasIssued));
        }
      })
      .catch((e) => {
        if (active) {
          setError(businessError(e));
        }
      });
    return () => {
      active = false;
    };
  }, [orderId]);
  return (
    <details>
      <summary>Owner đối chiếu chứng từ lịch sử</summary>
      <p>Nhập giá bán thực tế, giá vốn tại lúc xuất và ngày giao từ chứng từ gốc.</p>
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError('');
          try {
            await businessPost(`accounting/orders/${orderId}/reconcile-history`, {
              salesChannel: channel,
              deliveredAt: new Date(`${date}T00:00:00+07:00`).toISOString(),
              items: items.map((i) => ({
                outboundOrderItemId: i.outboundOrderItemId,
                salePrice: Number(prices[i.outboundOrderItemId]?.sale ?? i.salePrice),
                costPrice: Number(prices[i.outboundOrderItemId]?.cost ?? i.costPrice),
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
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            <option value="">Chọn theo chứng từ</option>
            <option value="Wholesale">Bán sỉ</option>
            <option value="Retail">Bán lẻ</option>
          </select>
        </label>
        <label>
          Ngày giao thực tế
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        {items.map((i) => (
          <div key={i.outboundOrderItemId}>
            <b>{i.inventoryNumber}</b>
            <label>
              Giá bán thực tế
              <input
                type="number"
                required
                min="0"
                step="1"
                disabled={i.salePrice != null}
                value={prices[i.outboundOrderItemId]?.sale ?? i.salePrice ?? ''}
                onChange={(e) =>
                  setPrices({
                    ...prices,
                    [i.outboundOrderItemId]: {
                      ...prices[i.outboundOrderItemId],
                      sale: e.target.value,
                    },
                  })
                }
              />
            </label>
            <label>
              Giá vốn lúc xuất
              <input
                type="number"
                required
                min="0"
                step="1"
                disabled={i.costPrice != null}
                value={prices[i.outboundOrderItemId]?.cost ?? i.costPrice ?? ''}
                onChange={(e) =>
                  setPrices({
                    ...prices,
                    [i.outboundOrderItemId]: {
                      ...prices[i.outboundOrderItemId],
                      cost: e.target.value,
                    },
                  })
                }
              />
            </label>
          </div>
        ))}
        <button disabled={busy || items.length === 0}>Chốt đối chiếu lịch sử</button>
      </form>
    </details>
  );
}
