export function buildHandoverCancelledNotification(handover) {
  if (handover?.status !== 'CANCELLED' || handover.orderHandoverId == null || handover.saleStaffId == null) return null;
  const id = handover.orderHandoverId;
  const reason = String(handover.notes || '').split('Lý do hủy:').slice(1).join('Lý do hủy:').trim();
  return {
    dedupKey: `order_handover_cancelled_${id}`,
    type: 'ORDER_HANDOVER_CANCELLED',
    role: 'SALE_STAFF',
    targetUserId: handover.saleStaffId,
    title: 'Đơn bàn giao đã bị hủy',
    desc: `Đơn bàn giao ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'} đã bị hủy.${reason ? ` Lý do: ${reason}` : ''}`,
    createdAt: handover.updatedAt,
    data: { orderHandoverId: id, outboundOrderId: handover.outboundOrderId },
  };
}

export function buildHandoverApprovedNotification(handover) {
  if (!['WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED'].includes(handover?.status)
    || handover.orderHandoverId == null || handover.saleStaffId == null) return null;
  const id = handover.orderHandoverId;
  const outboundId = handover.outboundOrderId;
  return {
    dedupKey: `order_handover_approved_${outboundId || id}`,
    type: 'OUTBOUND_ORDER_APPROVED',
    role: 'SALE_STAFF',
    targetUserId: handover.saleStaffId,
    title: 'Đơn bàn giao đã được duyệt và phân công',
    desc: `Đơn bàn giao ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'} đã được Owner duyệt và phân công nhân viên phụ trách.`,
    createdAt: handover.updatedAt,
    data: {
      orderHandoverId: id,
      handoverCode: handover.handoverCode,
      outboundOrderId: outboundId,
      orderCode: handover.outboundOrderCode,
    },
  };
}
