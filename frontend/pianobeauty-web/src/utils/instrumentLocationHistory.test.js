import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInstrumentLocationTimeline } from './instrumentLocationHistory.js';

const slot = 'Khu vực Đàn cơ › Dãy Model 11 › Ô 3';
const item = { locationId: 47, model: '132SW', raw: { receivedDate: '2026-11-09T17:00:00Z' } };
const receipt = {
  inventoryTransactionId: 60,
  transactionDate: '2026-11-09T17:13:45Z',
  transactionType: 'Receipt',
  performedByUsername: 'manager',
  performedByFullName: 'Local Warehouse Manager',
  toLocationId: 47,
  toLocationLabel: slot,
};
const order = {
  repairOrderId: 33,
  status: 'COMPLETED',
  technicianName: 'Local Repair Technician',
  startDate: '2026-11-10T08:26:38Z',
  completionDate: '2026-11-10T09:00:46Z',
};
const build = (transactions, orders, instrument = item) =>
  buildInstrumentLocationTimeline(
    instrument,
    { apiTransactions: transactions, repairOrders: orders },
    [],
    'EP-260707',
  );

test('approved stocktake location correction keeps both positions and the approving account', () => {
  const movement = {
    inventoryTransactionId: 80,
    transactionType: 'AuditLocationCorrection',
    transactionDate: '2026-11-11T17:00:00Z',
    fromLocationId: 47,
    fromLocationLabel: slot,
    toLocationId: 48,
    toLocationLabel: 'Khu vực Đàn cơ › Dãy Model 2 › Ô 2',
    performedByFullName: 'Local Owner',
    notes: 'Đối chiếu vị trí theo nhiệm vụ KK-TEST',
  };
  const result = build([receipt, movement], [], { ...item, locationId: 48 });
  assert.equal(result[0].typeLabel, 'Đối chiếu vị trí sau kiểm kê');
  assert.equal(result[0].from, slot);
  assert.equal(result[0].to, movement.toLocationLabel);
  assert.equal(result[0].performedBy, 'Local Owner');
  assert.equal(result[0].isCurrent, true);
  assert.equal(result[0].notes, 'Cập nhật vị trí thực tế sau kiểm kê.');
  const unconfirmed = build(
    [
      {
        ...movement,
        transactionType: 'AuditLocationUnconfirmed',
        toLocationId: null,
        toLocationLabel: null,
      },
    ],
    [],
    { ...item, locationId: null },
  );
  assert.equal(unconfirmed[0].to, 'Không xác định');
  assert.equal(unconfirmed[0].notes, 'Chưa tìm thấy đàn sau đối chiếu kiểm kê.');
  const custom = build(
    [{ ...movement, notes: 'Kiểm tra lại tem Serial trước khi chuyển vị trí.' }],
    [],
  );
  assert.equal(custom[0].notes, 'Kiểm tra lại tem Serial trước khi chuyển vị trí.');
});

test('a real receipt supplies the initial location and timestamp without an extra receipt card', () => {
  const events = build([receipt], []);
  assert.equal(events.length, 1);
  assert.equal(events[0].typeLabel, 'Nhập kho ban đầu');
  assert.equal(events[0].from, 'Container nhập khẩu (HĐ: EP-260707)');
  assert.equal(events[0].to, slot);
  assert.equal(events[0].performedBy, 'Local Warehouse Manager');
  assert.equal(+events[0].date, +new Date(receipt.transactionDate));
});

test('inferred repair location uses digital instrument type when the model is only a code', () => {
  const events = build([receipt], [order], {
    ...item,
    raw: { ...item.raw, instrumentTypeName: 'DIGITAL PIANO' },
  });
  assert.equal(events[1].to, 'Khu vực sửa đàn điện');
});

test('an older completed repair shows clearly marked inferred moves if both sides match', () => {
  const events = build([receipt], [order]);
  assert.deepEqual(
    events.map((event) => [event.from, event.to]),
    [
      ['Khu vực sửa đàn cơ', slot],
      [slot, 'Khu vực sửa đàn cơ'],
      ['Container nhập khẩu (HĐ: EP-260707)', slot],
    ],
  );
  assert.match(events[0].notes, /Mốc đối chiếu từ đơn sửa chữa #33/);
  assert.equal(events[0].performedBy, order.technicianName);
  assert.equal(events[0].isCurrent, true);
  assert.equal(build([receipt], [order], { ...item, locationId: 48 }).length, 1);
});

test('recorded repair movements take priority over inferred moves and keep the recorded destination', () => {
  const entry = {
    inventoryTransactionId: 61,
    referenceType: 'RepairOrder',
    referenceId: 33,
    transactionType: 'RepairWorkspaceIn',
    transactionDate: order.startDate,
    performedByUsername: 'technician',
    performedByFullName: 'Local Repair Technician',
    fromLocationId: 47,
    fromLocationLabel: slot,
    toLocationId: 50,
    toLocationCode: 'WORK_ELECTRIC',
  };
  const exit = {
    inventoryTransactionId: 62,
    referenceType: 'RepairOrder',
    referenceId: 33,
    transactionType: 'RepairWorkspaceOut',
    transactionDate: order.completionDate,
    performedByUsername: 'manager',
    performedByFullName: 'Local Warehouse Manager',
    fromLocationId: 50,
    fromLocationCode: 'WORK_ELECTRIC',
    toLocationId: null,
  };
  const events = build([exit, receipt, entry], [order], { ...item, locationId: null });
  assert.deepEqual(
    events.map((event) => event.id),
    ['api-62', 'api-61', 'api-60'],
  );
  assert.equal(events[0].typeLabel, 'Hoàn thành sửa chữa');
  assert.equal(events[0].to, 'Chưa xếp vị trí');
  assert.equal(events[0].from, 'Khu vực sửa đàn điện');
  assert.equal(events[0].isCurrent, false);
  assert.equal(events[0].performedBy, order.technicianName);
  assert.equal(events[1].performedBy, 'Local Repair Technician');
  const [cancelledExit] = build([exit], [{ ...order, status: 'CANCELLED' }]);
  assert.equal(cancelledExit.typeLabel, 'Rời khu sửa chữa');
  assert.equal(cancelledExit.performedBy, order.technicianName);
});

test('paired warehouse transfers show one card with both recorded endpoints', () => {
  const movement = {
    transactionDate: '2026-11-11T08:00:00Z',
    referenceType: 'InventoryTransfer',
    performedBy: 2,
  };
  const from = {
    ...movement,
    inventoryTransactionId: 61,
    transactionType: 'TransferOut',
    fromLocationId: 47,
    fromLocationLabel: slot,
  };
  const to = {
    ...movement,
    inventoryTransactionId: 62,
    transactionType: 'TransferIn',
    toLocationId: 48,
    toLocationLabel: 'Khu vực Đàn cơ › Dãy Model 11 › Ô 4',
  };
  const events = build([to, from, receipt], [], { ...item, locationId: 48 });
  assert.equal(events.length, 2);
  assert.equal(events[0].from, slot);
  assert.equal(events[0].to, to.toLocationLabel);
  assert.equal(events[0].isCurrent, true);
});

test('liquidation after repair shows the assigned technician and only the destination zone', () => {
  const move = {
    inventoryTransactionId: 61,
    transactionType: 'RepairLiquidationTransfer',
    transactionDate: order.completionDate,
    fromLocationId: 50,
    fromLocationCode: 'WORK_ACOUSTIC',
    toLocationId: 79,
    toLocationLabel: 'Khu vực Đàn thanh lý › Dãy Thanh Lý 1',
    performedByUsername: 'technician',
    performedByFullName: 'Local Repair Technician',
  };
  const [event] = build([receipt, move], [], { ...item, locationId: 79 });
  assert.equal(event.typeLabel, 'Chuyển vào khu thanh lý');
  assert.equal(event.from, 'Khu vực sửa đàn cơ');
  assert.equal(event.to, 'Khu vực Đàn thanh lý');
  assert.equal(event.performedBy, 'Local Repair Technician');
});
