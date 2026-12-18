export default function RemovedOrderInstruments({ items = [], accessories = [] }) {
  const removed = items.filter(
    (item) =>
      item.instrumentId &&
      !item.replacedByItemId &&
      (item.removedFromHandover || String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]')),
  );
  if (!removed.length && !accessories.length) {
    return null;
  }

  return (
    <section
      className="outbound-detail-page-card outbound-detail-items"
      style={{ marginTop: 20 }}
    >
      <div className="outbound-detail-title">
        <div>
          <h2>Đã xóa khỏi đơn ({removed.length + accessories.length})</h2>
          <span style={{ fontSize: '12px', color: '#667085' }}>
            Sản phẩm đã xóa không tính vào hàng cần xuất. Sản phẩm đã nhặt cần được xác nhận xếp lại
            kho.
          </span>
        </div>
      </div>
      <div className="outbound-table-wrap outbound-detail-table-wrap">
        <table
          className="outbound-table outbound-detail-responsive-table"
          aria-label="Sản phẩm đã xóa khỏi đơn"
        >
          <thead>
            <tr>
              <th>STT</th>
              <th>Mã / Serial</th>
              <th>Tên sản phẩm</th>
              <th>Số lượng</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {removed.map((item, index) => (
              <tr key={`instrument-${item.outboundOrderItemId || item.instrumentId}`}>
                <td data-label="STT">{index + 1}</td>
                <td data-label="Mã / Serial">
                  <strong className="outbound-serial">{item.serialNumber || '—'}</strong>
                </td>
                <td data-label="Tên sản phẩm">
                  <strong>{item.modelName || '—'}</strong>
                  {(item.makerName || item.brandName) && (
                    <div style={{ marginTop: 2, color: '#667085', fontSize: 12 }}>
                      {item.makerName || item.brandName}
                    </div>
                  )}
                </td>
                <td data-label="Số lượng">1</td>
                <td data-label="Trạng thái">
                  <span className="sbm-badge sbm-badge-red">
                    {item.restockPending
                      ? 'Chờ xếp lại kho'
                      : item.restocked ||
                          String(item.notes || '').includes(
                            'Warehouse Staff đã xác nhận xếp lại đàn vào kho.',
                          )
                        ? 'Đã xếp lại kho'
                        : 'Đã xóa khỏi đơn'}
                  </span>
                </td>
              </tr>
            ))}
            {accessories.map((item, index) => (
              <tr
                key={`accessory-${item.clientInspectionKey || item.orderHandoverItemId || item.accessoryId}-${index}`}
              >
                <td data-label="STT">{removed.length + index + 1}</td>
                <td data-label="Mã / Serial">
                  <strong className="outbound-serial">
                    {item.accessoryCode || `PK-${item.accessoryId}`}
                  </strong>
                </td>
                <td data-label="Tên sản phẩm">
                  <strong>{item.accessoryName || 'Phụ kiện'}</strong>
                </td>
                <td data-label="Số lượng">
                  {Number(item.quantity || 1)} {item.unit || ''}
                </td>
                <td data-label="Trạng thái">
                  <span className="sbm-badge sbm-badge-red">
                    {String(item.notes || '').includes('[RESTOCK_PENDING]')
                      ? 'Chờ xếp lại kho'
                      : String(item.notes || '').includes('[RESTOCKED]')
                        ? 'Đã xếp lại kho'
                        : 'Đã xóa khỏi đơn'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
