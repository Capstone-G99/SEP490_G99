export default function RemovedOrderInstruments({ items = [] }) {
  const removed = items.filter(item => item.instrumentId && !item.replacedByItemId
    && (item.removedFromHandover || String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]')));
  if (!removed.length) return null;

  return (
    <section className="outbound-detail-items" style={{ marginTop: 20 }}>
      <h3>Đàn đã xóa khỏi đơn ({removed.length})</h3>
      <p style={{ color: '#64748b', fontSize: 13 }}>Chỉ lưu lịch sử, không tính vào số lượng sản phẩm và hàng cần xuất.</p>
      <div className="outbound-table-wrap">
        <table className="outbound-table">
          <thead><tr><th>STT</th><th>Mã sản phẩm</th><th>Tên sản phẩm</th><th>Serial</th><th>Trạng thái</th></tr></thead>
          <tbody>
            {removed.map((item, index) => (
              <tr key={item.outboundOrderItemId || item.instrumentId}>
                <td>{index + 1}</td>
                <td><strong>{item.inventoryNumber || `#${item.instrumentId}`}</strong></td>
                <td>{[item.modelName, item.makerName || item.brandName].filter(Boolean).join(' - ') || '—'}</td>
                <td>{item.serialNumber || '—'}</td>
                <td><span className="sbm-badge sbm-badge-red">Đã xóa khỏi đơn</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
