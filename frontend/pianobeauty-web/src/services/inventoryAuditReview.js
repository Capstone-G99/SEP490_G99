export const auditItemKey = (item) =>
  item.type === 'INSTRUMENT'
    ? `INSTRUMENT:${item.instrumentId ?? item.id}`
    : item.type === 'ACCESSORY'
      ? `ACCESSORY:${item.accessoryId ?? item.id}`
      : `CONTAINER:${item.containerId ?? item.id}`;

export function getAuditItemResult(item, report) {
  const instrument = item.type === 'INSTRUMENT';
  const key = instrument
    ? (item.instrumentId ?? item.id)
    : (item.containerId ?? item.accessoryId ?? item.id);
  const result = instrument ? report?.instrumentResults?.[key] : report?.containerResults?.[key];
  let status = instrument ? result?.conditionStatus : result?.status;
  if (instrument && result?.locationTrace?.enabled && ['wrong_location', 'lost'].includes(status)) {
    if (result.locationTrace.outcome === 'found') {
      status = 'found_elsewhere';
    } else if (result.locationTrace.outcome === 'pending') {
      status = 'trace_pending';
    }
  }
  return {
    status: status || '',
    note: result?.note || '',
    ...(result?.locationTrace ? { locationTrace: result.locationTrace } : {}),
    expected: item.expectedQuantity ?? item.stockQuantity ?? 1,
    actual: instrument
      ? ['lost', 'wrong_location', 'found_elsewhere'].includes(status)
        ? 0
        : ['normal', 'damaged'].includes(status)
          ? 1
          : null
      : result?.actualQuantity === ''
        ? null
        : (result?.actualQuantity ?? null),
  };
}

export function getAuditLocation(item, snapshots = [], masterLocations = []) {
  const matches = (loc) =>
    item.locationId != null
      ? String(loc.locationId) === String(item.locationId)
      : Boolean(item.locationCode && loc.locationCode === item.locationCode);
  const snapshot = snapshots.find(matches) || {};
  const master = masterLocations.find(matches) || {};
  const zone = item.zone || snapshot.zone || master.zone;
  const names = {
    ACOUSTIC: 'Khu vực Đàn cơ',
    ELECTRIC: 'Khu vực Đàn điện',
    NEW: 'Khu vực Đàn Mới',
    USED: 'Khu vực Đàn Cũ',
    LIQUIDATION: 'Khu vực Đàn Thanh Lý',
    ACCESSORY: 'Khu vực Phụ Kiện',
    SPARE_PART: 'Khu vực Linh Kiện',
  };
  const name =
    names[String(zone).toUpperCase()] ||
    zone ||
    snapshot.locationName ||
    master.locationName ||
    'Chưa có tên khu vực';
  if (item.type === 'ACCESSORY') {
    return { name, detail: '' };
  }
  const aisle = item.aisle || snapshot.aisle || master.aisle;
  const rack = item.rack || snapshot.rack || master.rack;
  const rackLabel =
    rack &&
    (/^(ô|kệ)\s/i.test(rack)
      ? rack
      : `${item.type === 'INSTRUMENT' || item.type === 'ACCESSORY' ? 'Ô' : 'Kệ'} ${rack}`);
  return {
    name,
    detail: [aisle, rackLabel || item.locationName || snapshot.locationName || master.locationName]
      .filter(Boolean)
      .join(' · '),
  };
}

export const getReportVersions = (report) =>
  report ? [report, ...(report.previousReports || []).slice().reverse()] : [];

export function getTaskAuditHistory(task, report) {
  if (!task) {
    return [];
  }
  const events = [...(task.history || [])];
  if (!events.some((event) => event.action === 'assigned')) {
    events.push({
      id: 'legacy-assigned',
      action: 'assigned',
      at: task.createdAt,
      actorName: task.createdByName,
      note: task.note,
    });
  }
  for (const version of getReportVersions(report)) {
    if (!events.some((event) => event.action === 'submitted' && event.reportId === version.id)) {
      events.push({
        id: `report-${version.id}`,
        action: 'submitted',
        at: version.submittedAt,
        actorName: version.submittedBy,
        note: version.generalNote,
        reportId: version.id,
      });
    }
  }
  for (const [action, at, actorName, note] of [
    ['rejected', task.rejectedAt, task.rejectedBy, task.rejectionReason],
    ['approved', task.approvedAt, task.approvedBy, task.managerNotes],
  ]) {
    if (
      (at || (task.status === action && note)) &&
      !events.some((event) => event.action === action)
    ) {
      events.push({ id: `legacy-${action}`, action, at, actorName, note });
    }
  }
  return events.sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}

export function getItemAuditHistory(item, tasks, reports) {
  const key = auditItemKey(item);
  return reports
    .flatMap((latest) =>
      getReportVersions(latest).flatMap((report) => {
        const task = tasks.find((entry) => entry.id === report.taskId);
        const snapshot = (report.items || task?.items || []).find(
          (entry) => auditItemKey(entry) === key,
        );
        if (!snapshot) {
          return [];
        }
        return [
          {
            id: report.id,
            at: report.submittedAt,
            actorName: report.submittedBy,
            taskTitle: report.taskTitle || task?.title,
            ...getAuditItemResult(snapshot, report),
            review: report.review,
          },
        ];
      }),
    )
    .sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
}

export const formatAuditTime = (value) =>
  value && !Number.isNaN(Date.parse(value))
    ? new Date(value).toLocaleString('vi-VN')
    : 'Chưa ghi nhận thời gian';
