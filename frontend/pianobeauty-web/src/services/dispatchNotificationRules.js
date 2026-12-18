export function buildCustomerReceivedNotification(order) {
  const orderId = Number(order?.dispatchOrderId);
  const receivedAt = order?.customerReceivedAt;
  if (
    !Number.isInteger(orderId) ||
    orderId <= 0 ||
    !receivedAt ||
    !Number.isFinite(Date.parse(receivedAt))
  ) {
    return null;
  }
  return {
    dedupKey: `dispatch_customer_received_${orderId}_${new Date(receivedAt).toISOString()}`,
    type: 'DISPATCH_CUSTOMER_RECEIVED',
    role: 'OWNER',
    title: 'Kh\u00e1ch h\u00e0ng \u0111\u00e3 nh\u1eadn h\u00e0ng',
    desc: `Kh\u00e1ch h\u00e0ng \u0111\u00e3 nh\u1eadn \u0111\u01a1n h\u00e0ng #${order.orderCode || orderId}.`,
    createdAt: receivedAt,
    data: {
      dispatchOrderId: orderId,
      outboundOrderId: order.outboundOrderId,
      orderCode: order.orderCode,
    },
  };
}
