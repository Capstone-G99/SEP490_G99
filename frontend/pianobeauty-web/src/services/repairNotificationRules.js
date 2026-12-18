const REWORK_MARKER = '[Yêu cầu sửa lại]';

export function buildRepairNotFoundNotification(order) {
  if (
    String(order?.status || '')
      .trim()
      .toUpperCase() !== 'NOT_FOUND'
  ) {
    return null;
  }
  const orderId = order.repairOrderId ?? order.id;
  if (orderId == null) {
    return null;
  }
  const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
  const source = order.sourceHandoverCode ? ` · Đơn xuất hàng ${order.sourceHandoverCode}` : '';
  return {
    dedupKey: `repair_order_not_found_${orderId}`,
    type: 'REPAIR_ORDER_NOT_FOUND',
    role: 'OWNER',
    title: 'Không tìm thấy đàn để kiểm định',
    desc: `${order.technicianUsername || 'Kỹ thuật viên'} báo không tìm thấy đàn ${serial} của nhiệm vụ #${orderId}${source}. Vui lòng xem lịch sử để truy vết.`,
    time: 'Vừa xong',
    createdAt: order.updatedAt || order.createdAt || new Date().toISOString(),
    data: { repairOrderId: orderId, instrumentId: order.instrumentId, serialNumber: serial },
  };
}

const latestTaggedValue = (notes, marker) => {
  const text = String(notes || '');
  const index = text.lastIndexOf(marker);
  if (index < 0) {
    return '';
  }
  return text
    .slice(index + marker.length)
    .replace(/^\s*:\s*/, '')
    .split(/\r?\n/)[0]
    .trim();
};

export function buildRepairReworkNotification(order, currentUser) {
  if (String(order?.status || '').toUpperCase() !== 'INSPECTING') {
    return null;
  }
  const reason = latestTaggedValue(order?.notes, REWORK_MARKER);
  if (!reason) {
    return null;
  }

  const orderId = order.repairOrderId ?? order.id;
  const technicianId = order.technicianId ?? currentUser?.userId ?? currentUser?.id;
  if (orderId == null || technicianId == null) {
    return null;
  }
  const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
  const version = order.updatedAt || order.createdAt || 'latest';

  return {
    dedupKey: `repair_order_rework_${orderId}_${version}`,
    type: 'REPAIR_ORDER_REWORK',
    role: 'REPAIR_TECHNICIAN',
    targetUserId: technicianId,
    targetUsername: order.technicianUsername || currentUser?.username || null,
    title: 'Yêu cầu sửa chữa lại đàn',
    desc: `Owner yêu cầu sửa lại đơn #${orderId} (Serial: ${serial}). Nội dung: “${reason}”`,
    time: 'Vừa xong',
    createdAt: version === 'latest' ? new Date().toISOString() : version,
    data: {
      repairOrderId: orderId,
      instrumentId: order.instrumentId,
      technicianId,
      serialNumber: serial,
      reason,
    },
  };
}
