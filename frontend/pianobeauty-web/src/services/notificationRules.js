export function notificationKey(notification) {
  // Older screens and server reconstruction use different keys for this event.
  const handoverId = notification.data?.orderHandoverId || notification.orderHandoverId;
  if (
    handoverId &&
    ['ORDER_HANDOVER_SUBMITTED', 'HANDOVER_ORDER_CREATED'].includes(notification.type)
  ) {
    return `handover_submitted_${handoverId}`;
  }
  // The inspected notification is also reconstructed while the order remains inspected.
  // Use the order and recipient so both paths refer to the same notification.
  if (
    notification.type === 'OUTBOUND_ORDER_INSPECTED' &&
    notification.role === 'SALE_STAFF' &&
    notification.data?.outboundOrderId &&
    notification.targetUserId
  ) {
    return `outbound_picked_sale_${notification.data.outboundOrderId}_${notification.targetUserId}`;
  }
  return notification.dedupKey || String(notification.id);
}

export function notificationBelongsToUser(notification, user) {
  if (!user) {
    return false;
  }
  const targetId = notification.targetUserId ?? notification.assignedToStaffId;
  if (targetId != null) {
    return String(targetId) === String(user.userId ?? user.id);
  }
  if (notification.targetUsername) {
    return notification.targetUsername.toLowerCase() === String(user.username || '').toLowerCase();
  }
  const role = String(user.role || user.roleCode || user.roleName || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  const target = String(notification.role || 'ALL').toUpperCase();
  if (target === 'ALL' || target === role) {
    return true;
  }
  const groups = [
    ['BUSINESS_OWNER', 'OWNER', 'ADMIN', 'ADMINISTRATOR', 'MANAGER', 'WAREHOUSE_MANAGER'],
    ['WAREHOUSE_STAFF', 'STAFF'],
    ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'],
    ['SALE_STAFF', 'SALE'],
  ];
  return groups.some((group) => group.includes(role) && group.includes(target));
}

export function notificationTimestamp(notification) {
  const value = notification.createdAt;
  if (!value) {
    return 0;
  }
  const normalized = /Z$|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}Z`;
  return new Date(normalized).getTime() || 0;
}

export function visibleNotificationsFor(notifications, user) {
  const unique = new Map();
  for (const item of notifications.filter((item) => notificationBelongsToUser(item, user))) {
    const userId = user?.userId ?? user?.id;
    const notification = {
      ...item,
      isRead: Boolean(item.isRead || (userId != null && item.readBy?.[String(userId)])),
    };
    const key = notificationKey(notification);
    const previous = unique.get(key);
    // Retain the read state when migrating duplicate notifications.
    unique.set(
      key,
      previous ? { ...previous, isRead: previous.isRead || notification.isRead } : notification,
    );
  }
  return [...unique.values()].sort((a, b) => notificationTimestamp(b) - notificationTimestamp(a));
}

export function notificationTimeLabel(notification, now = Date.now()) {
  const time = notificationTimestamp(notification);
  if (!time) {
    return notification.time || 'Thông báo';
  }
  const minutes = Math.max(0, Math.floor((now - time) / 60000));
  if (minutes < 1) {
    return 'Vừa xong';
  }
  if (minutes < 60) {
    return `${minutes} phút trước`;
  }
  if (minutes < 1440) {
    return `${Math.floor(minutes / 60)} giờ trước`;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(time));
}
