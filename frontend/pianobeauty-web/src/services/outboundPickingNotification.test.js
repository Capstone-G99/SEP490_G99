import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSalePickingCompletedNotification } from './outboundPickingNotification.js';
import { notificationBelongsToUser } from './notificationRules.js';

test('notifies the sale creator when picking is completed', () => {
  const order = {
    outboundOrderId: 17,
    createdBy: 7,
    status: 'Inspected',
    orderCode: 'X17',
    updatedAt: '2026-01-01T01:00:00Z',
  };
  const notification = buildSalePickingCompletedNotification(order);
  assert.equal(notification.targetUserId, 7);
  assert.match(notification.desc, /chờ duyệt xuất kho/);
  assert.equal(notificationBelongsToUser(notification, { userId: 7, role: 'SALE_STAFF' }), true);
  assert.equal(notificationBelongsToUser(notification, { userId: 8, role: 'SALE_STAFF' }), false);
  assert.equal(notification.dedupKey, buildSalePickingCompletedNotification({ ...order }).dedupKey);
});

test('does not notify on partial picking or when the creator is unknown', () => {
  assert.equal(
    buildSalePickingCompletedNotification({ outboundOrderId: 1, createdBy: 2, status: 'Picking' }),
    null,
  );
  assert.equal(
    buildSalePickingCompletedNotification({ outboundOrderId: 1, status: 'Inspected' }),
    null,
  );
});
