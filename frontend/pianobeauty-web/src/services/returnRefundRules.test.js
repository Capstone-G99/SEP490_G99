import test from 'node:test';
import assert from 'node:assert/strict';
import { getReturnRefundState } from './returnRefundRules.js';
const returned = (condition = 'New', paymentStatus = 'Paid') => ({
  status: 'Returned',
  paymentStatus,
  items: [{ instrumentId: 1, instrumentStatus: 'Available', condition, returnedToWarehouse: true }],
});

for (const condition of ['New', 'Repaired', 'Used']) {
  for (const payment of ['Paid', 'Deposit']) {
    test(`${condition} with ${payment} supports item refund`, () => {
      assert.equal(
        getReturnRefundState(returned(condition, payment), { status: 'Completed' }).rows[0]
          .canConfirm,
        true,
      );
    });
  }
}
test('two sequential refunds in a three-piano order show partial refund and retain the third piano', () => {
  const order = {
    status: 'Returned',
    paymentStatus: 'Paid',
    items: [
      { instrumentId: 1, returnedToWarehouse: true, instrumentStatus: 'Available' },
      { instrumentId: 2, returnedToWarehouse: true, instrumentStatus: 'Available' },
      { instrumentId: 3, returnedToWarehouse: false },
    ],
    refundConfirmation: JSON.stringify({ items: [{ instrumentId: 1, refundConfirmedBy: 'Sale' }] }),
  };
  const state = getReturnRefundState(order, { status: 'Completed' });
  assert.equal(state.label, 'Đã hoàn tiền một phần');
  assert.equal(state.rows[0].canConfirm, false);
  assert.equal(state.rows[0].audit.refundConfirmedBy, 'Sale');
  assert.equal(state.rows[1].canConfirm, true);
  assert.equal(state.rows[2].canConfirm, false);
  assert.equal(state.rows[2].refundLabel, 'Khách đang giữ đàn');
});
test('a later pending return does not block a previously inspected piano', () => {
  const state = getReturnRefundState(returned('Used'), {
    status: 'InspectionAssigned',
    inspectionItemIds: [2],
  });
  assert.equal(state.canConfirm, true);
});
test('new piano still pending inspection cannot be refunded', () => {
  const order = returned();
  order.items[0].instrumentStatus = 'PendingInspection';
  assert.equal(
    getReturnRefundState(order, { status: 'InspectionAssigned', inspectionItemIds: [1] })
      .canConfirm,
    false,
  );
});
test('onsite failure can refund the received piano without direct return data', () => {
  assert.equal(
    getReturnRefundState(returned('Used'), null, {
      status: 'Approved',
      repairResult: 'Unrepairable',
    }).canConfirm,
    true,
  );
});
test('original liquidation, unpaid and already refunded pianos have no confirmation button', () => {
  for (const order of [
    returned('Unrepairable'),
    returned('New', 'Unpaid'),
    returned('Used', 'Refunded'),
  ]) {
    assert.equal(getReturnRefundState(order, { status: 'Completed' }).canConfirm, false);
  }
});
test('completed refunds show full refund and remain visible during another return stage', () => {
  const order = {
    ...returned('Used'),
    status: 'Returning',
    refundConfirmation: { items: [{ instrumentId: 1 }] },
  };
  const state = getReturnRefundState(order, null);
  assert.equal(state.visible, true);
  assert.equal(state.canConfirm, false);
  assert.equal(state.label, 'Đã hoàn tiền');
});
