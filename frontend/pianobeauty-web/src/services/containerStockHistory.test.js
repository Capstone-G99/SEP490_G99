import test from 'node:test';
import assert from 'node:assert/strict';
import { containerStockHistory } from './containerStockHistory.js';

const base = { receivedQuantity: 77, quantity: 0, unit: 'cái' };
const audit = {
  before: 77,
  after: 0,
  status: 'lost',
  appliedAt: '2026-10-30T09:00:00Z',
  reportId: 'RP-1',
  taskId: 'KK-1',
  approvedBy: 'Owner',
};

test('lost box from approved inventory is never counted as technician use', () => {
  const history = containerStockHistory({ ...base, stockAdjustments: [audit] });
  assert.equal(history.consumedQty, 0);
  assert.equal(history.totalPicked, 0);
  assert.equal(history.auditDecrease, 77);
  assert.equal(history.unexplainedDelta, 0);
  assert.match(history.depletionReason, /mất cả thùng qua kiểm kê/);
  assert.equal(history.depletedAt, audit.appliedAt);
  assert.equal(history.events[0].taskId, 'KK-1');
});

test('issuing an entire box is distinct from confirmed technician usage', () => {
  const history = containerStockHistory({
    ...base,
    withdrawals: [
      {
        quantity: 77,
        usedQuantity: null,
        issuedAt: '2026-10-30T08:00:00Z',
        technicianName: 'An',
        repairOrderId: 4,
      },
    ],
  });
  assert.equal(history.totalPicked, 77);
  assert.equal(history.pendingQty, 77);
  assert.equal(history.consumedQty, 0);
  assert.match(history.depletionReason, /xuất cho KTV An/);
});

test('mixed repair, return and shortage keep separate totals and chronological events', () => {
  const history = containerStockHistory({
    receivedQuantity: 100,
    quantity: 0,
    withdrawals: [
      {
        quantity: 40,
        usedQuantity: 30,
        returnedQuantity: 10,
        issuedAt: '2026-10-30T07:00:00Z',
        returnedAt: '2026-10-30T08:00:00Z',
        technicianName: 'An',
        repairOrderId: 4,
      },
    ],
    stockAdjustments: [{ ...audit, before: 70 }],
  });
  assert.equal(history.consumedQty, 30);
  assert.equal(history.totalReturned, 10);
  assert.equal(history.auditDecrease, 70);
  assert.equal(history.pendingQty, 0);
  assert.equal(history.unexplainedDelta, 0);
  assert.deepEqual(
    history.events.map((e) => e.delta),
    [-40, 10, -70],
  );
  assert.match(history.depletionReason, /kiểm kê/);
});

test('surplus can restore a depleted box and a later repair issue is the new depletion cause', () => {
  const history = containerStockHistory({
    receivedQuantity: 5,
    quantity: 0,
    withdrawals: [
      {
        quantity: 3,
        usedQuantity: 3,
        issuedAt: '2026-10-30T10:00:00Z',
        technicianName: 'Bình',
        repairOrderId: 5,
      },
      {
        quantity: 5,
        usedQuantity: 5,
        issuedAt: '2026-10-30T07:00:00Z',
        technicianName: 'An',
        repairOrderId: 4,
      },
    ],
    stockAdjustments: [{ ...audit, before: 0, after: 3, status: 'surplus' }],
  });
  assert.equal(history.auditIncrease, 3);
  assert.equal(history.consumedQty, 8);
  assert.equal(history.unexplainedDelta, 0);
  assert.match(history.depletionReason, /KTV Bình/);
});

test('unexplained losses do not invent technician consumption or a depletion date', () => {
  const history = containerStockHistory(base);
  assert.equal(history.consumedQty, 0);
  assert.equal(history.totalPicked, 0);
  assert.equal(history.unexplainedDelta, -77);
  assert.equal(history.depletedAt, null);
  assert.match(history.depletionReason, /Chưa đủ lịch sử/);
});

test('returning unused parts restores stock without attributing consumption', () => {
  const history = containerStockHistory({
    receivedQuantity: 10,
    quantity: 10,
    withdrawals: [
      {
        quantity: 10,
        usedQuantity: 0,
        returnedQuantity: 10,
        issuedAt: '2026-10-30T07:00:00Z',
        returnedAt: '2026-10-30T08:00:00Z',
      },
    ],
  });
  assert.equal(history.consumedQty, 0);
  assert.equal(history.isDepleted, false);
  assert.equal(history.depletedAt, null);
  assert.equal(history.unexplainedDelta, 0);
});

test('separate repair rounds remain distinct in one order history', () => {
  const history = containerStockHistory({
    receivedQuantity: 20,
    quantity: 7,
    unit: 'Cái',
    withdrawals: [
      {
        quantity: 8,
        usedQuantity: 5,
        returnedQuantity: 3,
        repairOrderId: 2,
        repairRound: 1,
        totalRepairRounds: 2,
        isCurrentRepairRound: false,
        technicianName: 'KTV',
        issuedAt: '2026-10-30T10:00:00Z',
      },
      {
        quantity: 8,
        usedQuantity: null,
        returnedQuantity: 0,
        repairOrderId: 2,
        repairRound: 2,
        totalRepairRounds: 2,
        isCurrentRepairRound: true,
        technicianName: 'KTV',
        issuedAt: '2026-10-30T11:00:00Z',
      },
    ],
  });
  assert.match(history.events[0].title, /Đợt 1\/2 — đã chốt/);
  assert.match(history.events.at(-1).title, /Đợt 2\/2 — hiện tại/);
  assert.match(history.events[0].description, /Đơn sửa chữa #2 · Đợt 1\/2/);
  assert.equal(history.consumedQty, 5);
  assert.equal(history.pendingQty, 8);
});

test('an explicit approved zero count explains final depletion even with older missing movements', () => {
  const history = containerStockHistory({ ...base, stockAdjustments: [{ ...audit, before: 60 }] });
  assert.equal(history.unexplainedDelta, -17);
  assert.equal(history.consumedQty, 0);
  assert.equal(history.auditDecrease, 60);
  assert.match(history.depletionReason, /mất cả thùng qua kiểm kê/);
});
