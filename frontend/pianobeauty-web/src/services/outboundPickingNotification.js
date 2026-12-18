export function buildSalePickingCompletedNotification(order) {
  const orderId = Number(order?.outboundOrderId);
  const saleId = Number(order?.createdBy);
  if (
    !Number.isInteger(orderId) ||
    orderId <= 0 ||
    !Number.isInteger(saleId) ||
    saleId <= 0 ||
    String(order.status || '').toLowerCase() !== 'inspected'
  ) {
    return null;
  }
  const updatedAt = order.updatedAt || order.createdAt || 'latest';
  return {
    dedupKey: `outbound_picked_sale_${orderId}_${updatedAt}`,
    type: 'OUTBOUND_ORDER_INSPECTED',
    role: 'SALE_STAFF',
    targetUserId: saleId,
    title: 'Đơn hàng đã hoàn tất nhặt hàng',
    desc: `Nhân viên kho đã hoàn tất soạn đơn #${order.orderCode || orderId}. Vui lòng xem kết quả; đơn đang chờ duyệt xuất kho.`,
    createdAt: updatedAt === 'latest' ? new Date().toISOString() : updatedAt,
    data: { outboundOrderId: orderId, orderCode: order.orderCode },
  };
}
