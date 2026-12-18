import {
  isLiquidationStorageLocation,
  liquidationZoneLabel,
  pianoMechanism,
  REPAIR_WORKSPACE_NAMES as WORKSPACE_NAMES,
} from './storageLocations.js';
import { formatInventoryMovementNote } from './inventoryMovementNotes.js';

const eventLabels = {
  RECEIPT: 'Nhập kho',
  TRANSFER: 'Điều chuyển vị trí',
  REPAIRWORKSPACEIN: 'Chuyển vào khu sửa chữa',
  REPAIRWORKSPACEOUT: 'Rời khu sửa chữa',
  REPAIRLIQUIDATIONTRANSFER: 'Chuyển vào khu thanh lý',
  PICKINGCOMPLETED: 'Đã soạn hàng',
  OUTBOUND: 'Đã xuất kho',
  RESTOCKED: 'Đã xếp lại vào kho',
  ADJUSTMENT: 'Điều chỉnh tồn kho',
  AUDITLOCATIONCORRECTION: 'Đối chiếu vị trí sau kiểm kê',
  AUDITLOCATIONUNCONFIRMED: 'Không xác định vị trí sau kiểm kê',
};

const dateOf = (value) => (value ? new Date(value) : new Date(NaN));
const sameId = (a, b) => a != null && b != null && String(a) === String(b);
const transactionType = (transaction) => String(transaction.transactionType || '').toUpperCase();
const normalized = (value) =>
  String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
const isShowroomLocation = (location) =>
  normalized(
    [location?.zone, location?.locationCode, location?.locationName, location?.description].join(
      ' ',
    ),
  ).includes('showroom') ||
  normalized(
    [location?.zone, location?.locationCode, location?.locationName, location?.description].join(
      ' ',
    ),
  ).includes('trung bay');
const transferKey = (transaction) =>
  JSON.stringify([
    transaction.transactionDate,
    transaction.referenceType,
    transaction.referenceId,
    transaction.performedBy,
  ]);

function workspaceFor(item) {
  for (const value of [item.raw?.modelName || item.model, item.raw?.instrumentTypeName]) {
    const mechanism = pianoMechanism(value);
    if (mechanism) {
      return WORKSPACE_NAMES['WORK_' + mechanism];
    }
  }
  return WORKSPACE_NAMES.WORK_ACOUSTIC;
}

export function buildInstrumentLocationTimeline(item, history, locations, contractNo) {
  if (!item) {
    return [];
  }
  const currentLocationId = item.locationId ?? item.raw?.locationId;
  const locationLabel = (id, code, recordedLabel, isLiquidation = false) => {
    if (WORKSPACE_NAMES[code]) {
      return WORKSPACE_NAMES[code];
    }
    const loc = locations.find(
      (l) => sameId(l.locationId, id) || (code && l.locationCode === code),
    );
    if (isShowroomLocation(loc) || normalized(recordedLabel).includes('showroom')) {
      return 'Showroom';
    }
    if (isLiquidationStorageLocation(loc)) {
      return liquidationZoneLabel(loc);
    }
    const recordedZone = recordedLabel?.split('›')[0].trim();
    if (isLiquidation || isLiquidationStorageLocation({ zone: recordedZone, locationCode: code })) {
      return liquidationZoneLabel({ zone: recordedZone });
    }
    if (recordedLabel) {
      return recordedLabel;
    }
    if (loc) {
      const rack = loc.rack && (/^ô/i.test(loc.rack) ? loc.rack : `Ô ${loc.rack}`);
      return (
        [loc.zone, loc.aisle, rack].filter(Boolean).join(' › ') ||
        loc.locationName ||
        loc.locationCode
      );
    }
    if (sameId(id, currentLocationId) && item.raw?.locationName) {
      return item.raw.locationName;
    }
    return code || (id != null ? `Vị trí #${id}` : 'Chưa xác định');
  };

  const container =
    contractNo && contractNo !== '—'
      ? `Container nhập khẩu (HĐ: ${contractNo})`
      : 'Khu vực tiếp nhận';
  const repairOrders = history.repairOrders ?? [];
  const transactions = history.apiTransactions ?? [];
  const transferOuts = new Map(
    transactions
      .filter((t) => transactionType(t) === 'TRANSFEROUT')
      .map((t) => [transferKey(t), t]),
  );
  const transferIns = new Set(
    transactions.filter((t) => transactionType(t) === 'TRANSFERIN').map(transferKey),
  );
  const recorded = [];
  for (const transaction of transactions) {
    const kind = transactionType(transaction);
    const date = dateOf(transaction.transactionDate);
    if (kind === 'ASSESSMENT' || !Number.isFinite(+date)) {
      continue;
    }
    if (kind === 'TRANSFEROUT' && transferIns.has(transferKey(transaction))) {
      continue;
    }
    const paired = kind === 'TRANSFERIN' ? transferOuts.get(transferKey(transaction)) : null;
    const receipt = kind === 'RECEIPT' || kind === 'RECEIVING';
    const transfer = kind === 'TRANSFERIN' || kind === 'TRANSFEROUT';
    const showroomTransfer = normalized(transaction.notes).includes('showroom');
    const exitRepair =
      kind === 'REPAIRWORKSPACEOUT' && transaction.referenceType === 'RepairOrder'
        ? repairOrders.find((order) => sameId(order.repairOrderId, transaction.referenceId))
        : null;
    const fromId = transaction.fromLocationId ?? paired?.fromLocationId;
    const fromCode = transaction.fromLocationCode || paired?.fromLocationCode;
    const toId = transaction.toLocationId;
    const labelKey = transfer ? 'TRANSFER' : receipt ? 'RECEIPT' : kind;
    recorded.push({
      id: `api-${transaction.inventoryTransactionId}`,
      transactionId: transaction.inventoryTransactionId,
      date,
      type: receipt ? 'RECEIVING' : transfer ? 'TRANSFER' : transaction.transactionType,
      typeLabel: showroomTransfer
        ? 'Chuyển qua trưng bày Showroom'
        : exitRepair?.status === 'COMPLETED'
          ? 'Hoàn thành sửa chữa'
          : eventLabels[labelKey] || transaction.transactionType,
      fromId,
      toId,
      from:
        receipt && fromId == null && !fromCode
          ? container
          : locationLabel(
              fromId,
              fromCode,
              transaction.fromLocationLabel || paired?.fromLocationLabel,
            ),
      to:
        kind === 'AUDITLOCATIONUNCONFIRMED'
          ? 'Không xác định'
          : kind === 'PICKINGCOMPLETED'
            ? 'Soạn hàng'
            : kind === 'OUTBOUND'
              ? 'Đã rời kho'
              : kind === 'REPAIRWORKSPACEOUT' && toId == null
                ? 'Chưa xếp vị trí'
                : showroomTransfer
                  ? 'Showroom'
                  : locationLabel(
                      toId,
                      transaction.toLocationCode,
                      transaction.toLocationLabel,
                      kind === 'REPAIRLIQUIDATIONTRANSFER',
                    ),
      performedBy: showroomTransfer
        ? 'Owner'
        : transaction.auditCheckedBy?.trim() ||
          exitRepair?.technicianName?.trim() ||
          exitRepair?.technicianUsername ||
          transaction.performedByFullName?.trim() ||
          transaction.performedByUsername ||
          '—',
      notes: showroomTransfer ? null : formatInventoryMovementNote(kind, transaction.notes),
    });
  }
  recorded.sort((a, b) => +a.date - +b.date || a.transactionId - b.transactionId);
  const receipt = recorded.find((event) => event.type === 'RECEIVING');
  if (receipt) {
    receipt.typeLabel = 'Nhập kho ban đầu';
  }

  const local = (Array.isArray(history.localHistory) ? history.localHistory : [])
    .map((event, index) => ({
      id: `local-${index}`,
      date: dateOf(event.timestamp),
      type: 'TRANSFER',
      typeLabel: 'Điều chuyển vị trí',
      fromId: event.fromLocationId,
      toId: event.toLocationId,
      from: locationLabel(event.fromLocationId, null, event.fromLocationLabel),
      to: locationLabel(event.toLocationId, null, event.toLocationLabel),
      performedBy: event.performedBy || '—',
      notes: event.reason || event.notes || 'Cập nhật vị trí lưu kho',
    }))
    .filter(
      (event) =>
        Number.isFinite(+event.date) &&
        !recorded.some(
          (move) =>
            +move.date === +event.date &&
            sameId(move.fromId, event.fromId) &&
            sameId(move.toId, event.toId),
        ),
    );
  const events = [...recorded, ...local];
  if (!receipt) {
    const date = dateOf(item.raw?.receivedDate || item.raw?.receivedAt || item.raw?.createdAt);
    if (Number.isFinite(+date)) {
      const firstMove = [...events]
        .sort((a, b) => +a.date - +b.date)
        .find((event) => event.fromId != null);
      const toId = firstMove?.fromId ?? (events.length === 0 ? currentLocationId : null);
      events.push({
        id: 'initial-receiving',
        date,
        type: 'RECEIVING',
        typeLabel: 'Nhập kho ban đầu',
        from: container,
        toId,
        to: firstMove?.from || locationLabel(toId),
        performedBy: '—',
        notes: item.raw?.notes,
      });
    }
  }

  // Older repair orders did not write workspace movements. Only reconstruct a
  // round trip when the recorded positions on both sides match.
  for (const order of repairOrders) {
    const start = dateOf(order.startDate);
    const end = dateOf(order.completionDate);
    if (order.status !== 'COMPLETED' || !(start < end)) {
      continue;
    }
    if (
      transactions.some(
        (t) =>
          t.referenceType === 'RepairOrder' &&
          sameId(t.referenceId, order.repairOrderId) &&
          ['REPAIRWORKSPACEIN', 'REPAIRWORKSPACEOUT'].includes(transactionType(t)),
      )
    ) {
      continue;
    }
    if (
      recorded.some(
        (event) => event.date >= start && event.date <= end && !sameId(event.fromId, event.toId),
      )
    ) {
      continue;
    }
    const before = recorded.filter((event) => event.date < start).at(-1);
    const after = recorded.find((event) => event.date > end);
    if (!before || !sameId(before.toId, after ? after.fromId : currentLocationId)) {
      continue;
    }

    const workspace = workspaceFor(item);
    const technician = order.technicianName || order.technicianUsername || '—';
    const notes = `Mốc đối chiếu từ đơn sửa chữa #${order.repairOrderId}. Khu sửa được suy ra theo loại đàn.`;
    events.push(
      {
        id: `repair-start-${order.repairOrderId}`,
        date: start,
        type: 'TRANSFER',
        typeLabel: 'Bắt đầu sửa chữa',
        from: before.to,
        to: workspace,
        performedBy: technician,
        notes,
      },
      {
        id: `repair-end-${order.repairOrderId}`,
        date: end,
        type: 'TRANSFER',
        typeLabel: 'Hoàn thành sửa chữa',
        from: workspace,
        to: before.to,
        toId: before.toId,
        performedBy: technician,
        notes,
      },
    );
  }

  events.sort((a, b) => +b.date - +a.date || (b.transactionId ?? 0) - (a.transactionId ?? 0));
  if (events.length) {
    events[0].isCurrent = sameId(events[0].toId, currentLocationId);
  }
  return events;
}
