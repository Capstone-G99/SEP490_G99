export default function RemovedOrderInstruments({ items = [] }) {
  const removed = items.filter(item => item.instrumentId && !item.replacedByItemId
    && (item.removedFromHandover || String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]')));
  if (!removed.length) return null;

  return (
    <section className="outbound-detail-page-card outbound-detail-items" style={{ marginTop: 20 }}>
      <div className="outbound-detail-title">
        <div>
          <h2>Đàn đã xóa khỏi đơn ({removed.length})</h2>
          <span style={{ fontSize: '12px', color: '#667085' }}>
            Chỉ lưu lịch sử, không tính vào số lượng sản phẩm và hàng cần xuất.
          </span>
        </div>
      </div>

      <div className="outbound-table-wrap outbound-detail-table-wrap">
        <table
          className="outbound-table outbound-detail-responsive-table"
          role="table"
          aria-label="Đàn đã xóa khỏi đơn"
        >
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
                <td role="cell" data-label="STT" className="outbound-detail-item-index">{index + 1}</td>
                <td role="cell" data-label="Model" className="outbound-detail-item-identity">
                  <strong>{item.modelName || '—'}</strong>
                  {(item.makerName || item.brandName) && (
                    <div style={{ marginTop: 2, color: '#667085', fontSize: 12 }}>
                      {item.makerName || item.brandName}
                    </div>
                  )}
                </td>
                <td role="cell" data-label="Serial">
                  <strong className="outbound-serial">{item.serialNumber || '—'}</strong>
                </td>
                <td role="cell" data-label="Trạng thái">
                  <span className="sbm-badge sbm-badge-red">Đã xóa khỏi đơn</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
