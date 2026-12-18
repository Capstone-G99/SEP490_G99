export function onSiteRepairRequests(order) {
  const history = Array.isArray(order?.onSiteRepairHistory) ? order.onSiteRepairHistory : [];
  let current = order?.onSiteRepair;
  if (typeof current === 'string') {
    try {
      current = JSON.parse(current);
    } catch {
      current = null;
    }
  }
  return [...history, current].filter((request) => request && typeof request === 'object');
}

export function onSiteRepairTasks(order) {
  const history = Array.isArray(order?.onSiteRepairHistory) ? order.onSiteRepairHistory : [];
  let current = order?.onSiteRepair;
  if (typeof current === 'string') {
    try {
      current = JSON.parse(current);
    } catch {
      current = null;
    }
  }
  if (!current || typeof current !== 'object') {
    current = null;
  }
  const toTask = (repair, key, isHistorical) => ({
    ...order,
    onSiteTaskKey: `${order.dispatchOrderId}:${key}`,
    isHistorical,
    parsedRepair: repair,
    items: Array.isArray(repair.instrumentIds)
      ? (order.items || []).filter((item) =>
          repair.instrumentIds.some((id) => String(id) === String(item.instrumentId)),
        )
      : order.items,
  });
  return [
    ...(current ? [toTask(current, 'current', false)] : []),
    ...history
      .filter((repair) => repair && typeof repair === 'object')
      .map((repair, index) => toTask(repair, `history-${index}`, true)),
  ];
}
