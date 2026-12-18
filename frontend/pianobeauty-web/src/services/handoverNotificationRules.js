export function buildHandoverCancelledNotification(handover) {
  if (
    handover?.status !== 'CANCELLED' ||
    handover.orderHandoverId == null ||
    handover.saleStaffId == null
  ) {
    return null;
  }
  if (
    handover.cancelledByUserId != null &&
    String(handover.cancelledByUserId) === String(handover.saleStaffId)
  ) {
    return null;
  }
  const id = handover.orderHandoverId;
  const reason =
    String(handover.notes || '')
      .match(/Lý do hủy:\s*([^\r\n]*)/i)?.[1]
      ?.trim() || '';
  return {
    dedupKey: `order_handover_cancelled_${id}`,
    type: 'ORDER_HANDOVER_CANCELLED',
    role: 'SALE_STAFF',
    targetUserId: handover.saleStaffId,
    title: 'Đơn xuất hàng đã bị hủy',
    desc: `Đơn xuất hàng ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'} đã bị hủy.${reason ? ` Lý do: ${reason}` : ''}`,
    createdAt: handover.updatedAt,
    data: { orderHandoverId: id, outboundOrderId: handover.outboundOrderId },
  };
}

export function buildHandoverCancelledForOwnerNotification(handover, cancelledBy = 'Sale Staff') {
  if (handover?.status !== 'CANCELLED' || handover.orderHandoverId == null) {
    return null;
  }
  const id = handover.orderHandoverId;
  const reason = String(handover.notes || '')
    .split('Lý do hủy:')
    .slice(1)
    .join('Lý do hủy:')
    .trim();
  return {
    dedupKey: `order_handover_cancelled_owner_${id}`,
    type: 'ORDER_HANDOVER_CANCELLED',
    role: 'OWNER',
    title: 'Sale Staff đã hủy đơn xuất hàng',
    desc: `${cancelledBy} đã hủy đơn xuất hàng ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'}.${reason ? ` Lý do: ${reason}` : ''}`,
    createdAt: handover.updatedAt,
    data: { orderHandoverId: id, outboundOrderId: handover.outboundOrderId },
  };
}

export function buildHandoverUpdatedForOwnerNotification(handover) {
  const id = handover?.orderHandoverId;
  const createdAt = new Date(handover?.createdAt || 0).getTime();
  const updatedAt = new Date(handover?.updatedAt || 0).getTime();
  if (
    id == null ||
    handover?.status !== 'WAITING_PICKING' ||
    !Number.isFinite(createdAt) ||
    !Number.isFinite(updatedAt) ||
    updatedAt <= createdAt + 1000
  ) {
    return null;
  }

  return {
    dedupKey: `order_handover_updated_${id}_${handover.updatedAt}`,
    type: 'ORDER_HANDOVER_UPDATED',
    role: 'OWNER',
    title: 'Sale Staff đã cập nhật đơn xuất hàng',
    desc: `${handover.saleStaffName || 'Sale Staff'} đã cập nhật đơn xuất hàng ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'}.`,
    createdAt: handover.updatedAt,
    data: {
      orderHandoverId: id,
      handoverCode: handover.handoverCode,
      outboundOrderId: handover.outboundOrderId,
      outboundOrderCode: handover.outboundOrderCode,
      customerName: handover.customerName,
    },
  };
}

export function buildHandoverSubmittedForOwnerNotification(handover) {
  const id = handover?.orderHandoverId;
  const status = String(handover?.status || '').toUpperCase();
  const createdAt = new Date(handover?.createdAt || 0).getTime();
  const updatedAt = new Date(handover?.updatedAt || 0).getTime();
  const isNewWaitingPicking =
    status === 'WAITING_PICKING' &&
    Number.isFinite(createdAt) &&
    Number.isFinite(updatedAt) &&
    updatedAt <= createdAt + 1000;
  if (id == null || (status !== 'PENDING' && !isNewWaitingPicking)) {
    return null;
  }

  return {
    dedupKey: `order_handover_submitted_${id}`,
    type: 'ORDER_HANDOVER_SUBMITTED',
    role: 'OWNER',
    title: 'Đơn xuất hàng mới từ Sale Staff',
    desc: `${handover.saleStaffName || 'Sale Staff'} đã gửi đơn xuất hàng ${handover.handoverCode || `#${id}`} gồm ${handover.itemCount || 0} sản phẩm cho khách hàng ${handover.customerName || '—'}. Vui lòng xem xét duyệt xuất kho.`,
    createdAt: handover.createdAt,
    data: {
      orderHandoverId: id,
      handoverCode: handover.handoverCode,
      outboundOrderId: handover.outboundOrderId,
      outboundOrderCode: handover.outboundOrderCode,
      customerName: handover.customerName,
    },
  };
}

export function buildHandoverApprovedNotification(handover) {
  if (
    !['WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED'].includes(handover?.status) ||
    handover.orderHandoverId == null ||
    handover.saleStaffId == null
  ) {
    return null;
  }
  const id = handover.orderHandoverId;
  const outboundId = handover.outboundOrderId;
  return {
    dedupKey: `order_handover_approved_${outboundId || id}`,
    type: 'OUTBOUND_ORDER_APPROVED',
    role: 'SALE_STAFF',
    targetUserId: handover.saleStaffId,
    title: 'Đơn xuất hàng đã được duyệt và phân công',
    desc: `Đơn xuất hàng ${handover.handoverCode || `#${id}`} của khách hàng ${handover.customerName || '—'} đã được Owner duyệt và phân công nhân viên phụ trách.`,
    createdAt: handover.updatedAt,
    data: {
      orderHandoverId: id,
      handoverCode: handover.handoverCode,
      outboundOrderId: outboundId,
      orderCode: handover.outboundOrderCode,
    },
  };
}

export function buildOutboundReadyForDispatchNotification(order) {
  const id = Number(order?.outboundOrderId);
  const status = String(order?.status || '')
    .trim()
    .toLowerCase();
  if (
    !Number.isInteger(id) ||
    id <= 0 ||
    !['pendingdispatch', 'dispatched', 'completed', 'returning', 'returned'].includes(status)
  ) {
    return null;
  }
  const isWaiting = status === 'pendingdispatch';
  return {
    dedupKey: `outbound_ready_for_dispatch_owner_${id}`,
    type: 'OUTBOUND_ORDER_READY_FOR_DISPATCH',
    role: 'OWNER',
    title: 'Đơn hàng đã xuất kho',
    desc: `Đơn ${order.orderCode || `#${id}`} đã hoàn tất xuất kho${isWaiting ? ' và đang chờ giao hàng' : ''}.`,
    createdAt: order.updatedAt || order.createdAt || new Date().toISOString(),
    data: { outboundOrderId: id, orderCode: order.orderCode },
  };
}
