export function onSiteRepairResultLabel(repair) {
  const reports = Array.isArray(repair?.instrumentReports) ? repair.instrumentReports : [];
  if (reports.length) {
    const repaired = reports.filter((report) => report.repairResult === 'Repaired').length;
    const unrepairable = reports.filter((report) => report.repairResult === 'Unrepairable').length;
    return [`${repaired}/${reports.length} đàn đã sửa`, unrepairable ? `${unrepairable} đàn không thể sửa` : null].filter(Boolean).join(' · ');
  }
  return repair?.repairResult === 'Repaired' ? 'Đã sửa chữa' : repair?.repairResult === 'Unrepairable' ? 'Không thể sửa chữa' : 'Chưa có kết quả';
}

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
