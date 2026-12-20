export function buildWarrantyAssignmentNotifications(order, userId) {
  if (userId == null || !Array.isArray(order?.warrantyRequests)) return [];
  const groups = new Map();
  for (const request of order.warrantyRequests) {
    if (request.id == null || String(request.technicianId) !== String(userId)) continue;
    // Tickets created in the same submission share a timestamp and requester.
    const key = request.requestedAt && request.requestedByUserId != null
      ? `${request.requestedAt}_${request.requestedByUserId}`
      : `ticket_${request.id}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(request);
  }
  return [...groups.values()].filter((requests) => requests.some((request) => request.status === 'Assigned'))
    .map((requests) => {
      const ids = requests.map((request) => String(request.id)).sort();
      const names = requests.map((request) => {
        const instrument = (order.items || []).find((item) => String(item.instrumentId) === String(request.instrumentId));
        return instrument ? [instrument.modelName || 'Đàn', instrument.serialNumber].filter(Boolean).join(' · ') : `Đàn #${request.instrumentId}`;
      });
      return {
        dedupKey: `warranty_assigned_${ids[0]}_${userId}`,
        type: 'AFTER_SALES_TASK',
        role: 'REPAIR_TECHNICIAN',
        targetUserId: userId,
        title: 'Nhiệm vụ bảo hành mới',
        desc: `Đơn ${order.orderCode}: bạn được giao bảo hành ${names.join(', ')}.`,
        createdAt: requests[0].requestedAt,
        data: { url: '/staff/repair-tasks?type=warranty', dispatchOrderId: order.dispatchOrderId, warrantyRequestIds: ids },
      };
    });
}
