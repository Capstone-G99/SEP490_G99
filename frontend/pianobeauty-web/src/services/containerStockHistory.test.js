import test from 'node:test';
import assert from 'node:assert/strict';
import { containerStockHistory } from './containerStockHistory.js';

const base = { receivedQuantity: 77, quantity: 0, unit: 'cái' };
test('on-site issues count as held until reported and only actual returns restore stock', () => {
  const issue = { onSiteSlipCode: 'XK-LK-DSP-10', quantity: 2, issuedAt: '2026-12-21T14:54:04Z' };
  const history = (quantity, usage) => containerStockHistory({
    receivedQuantity: 100, quantity,
    withdrawals: [{ quantity: 23, returnedQuantity: 15, usedQuantity: 8 }, { ...issue, ...usage }],
  });
  const pending = history(90, {});
  assert.equal(pending.totalPicked, 25);
  assert.equal(pending.pendingQty, 2);
  assert.equal(pending.consumedQty, 8);
  assert.equal(pending.unexplainedDelta, 0);
  assert.ok(pending.events.some(e => e.description.includes(issue.onSiteSlipCode)));
  const results = h => h.events.filter(e => e.kind === 'return' && e.description.includes(issue.onSiteSlipCode));
  const reported = history(90, { usedQuantity: 1, status: 'Issued' });
  assert.equal(results(reported).length, 0);
  assert.equal(results(history(90, { usedQuantity: 2, status: 'Issued' })).length, 0);
  assert.equal(results(history(90, { usedQuantity: 2, status: 'Closed' })).length, 1);
  assert.equal(reported.pendingQty, 0);
  assert.equal(reported.totalReturned, 15);
  const returnedAt = '2026-12-21T15:04:00Z';
  const returned = history(91, { usedQuantity: 1, returnedQuantity: 1, status: 'Closed', returnedAt });
  assert.deepEqual(results(returned).map(e => e.date), [returnedAt]);
  assert.equal(returned.totalReturned, 16);
  assert.equal(returned.unexplainedDelta, 0);
});
test('warranty report accounts for two parts in the issuing box exactly once', () => {
  const issuedAt = '2026-12-21T16:10:00Z';
  const history = containerStockHistory({
    receivedQuantity: 100, quantity: 90,
    withdrawals: [
      { quantity: 17, returnedQuantity: 9, usedQuantity: 8 },
      { warrantySlipCode: 'XK-BH-123', quantity: 2, usedQuantity: 2, issuedAt },
    ],
  });
  assert.equal(history.totalPicked, 19);
  assert.equal(history.totalReturned, 9);
  assert.equal(history.consumedQty, 10);
  assert.equal(history.pendingQty, 0);
  assert.equal(history.unexplainedDelta, 0);
  const events = history.events.filter(e => e.description.includes('XK-BH-123'));
  assert.equal(events.length, 1);
  assert.equal(events[0].date, issuedAt);
  assert.equal(events[0].delta, -2);
});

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
