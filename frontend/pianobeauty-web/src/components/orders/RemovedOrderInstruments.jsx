export default function RemovedOrderInstruments({ items = [] }) {
  const removed = items.filter(item => item.instrumentId && !item.replacedByItemId
    && (item.removedFromHandover || String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]')));
  if (!removed.length) return null;

  return (
    <section className="outbound-detail-items" style={{ marginTop: 20 }}>
      <h3>Đàn đã xóa khỏi đơn ({removed.length})</h3>
      <p style={{ color: '#64748b', fontSize: 13 }}>Chỉ lưu lịch sử, không tính vào số lượng sản phẩm và hàng cần xuất.</p>
      <div className="outbound-table-wrap outbound-detail-table-wrap">
        <table className="outbound-table outbound-detail-responsive-table" role="table" aria-label="Đàn đã xóa khỏi đơn">
          <thead role="rowgroup">
            <tr role="row">
              <th role="columnheader" scope="col">STT</th>
              <th role="columnheader" scope="col">Model</th>
              <th role="columnheader" scope="col">Serial</th>
              <th role="columnheader" scope="col">Trạng thái</th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {removed.map((item, index) => (
              <tr key={item.outboundOrderItemId || item.instrumentId} role="row">
                <td role="cell" className="outbound-detail-item-index">{index + 1}</td>
                <td role="cell" data-label="Model" className="outbound-detail-item-identity">{[item.modelName, item.makerName || item.brandName].filter(Boolean).join(' - ') || '—'}</td>
                <td role="cell" data-label="Serial">{item.serialNumber || '—'}</td>
                <td role="cell" data-label="Trạng thái"><span className="sbm-badge sbm-badge-red">Đã xóa khỏi đơn</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
