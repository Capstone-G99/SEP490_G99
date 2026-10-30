import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHandoverApprovedNotification, buildHandoverCancelledNotification } from './handoverNotificationRules.js';

test('cancelled handover notifies its sale staff with reason and detail link', () => {
  const handover = { orderHandoverId: 7, saleStaffId: 12, status: 'CANCELLED', handoverCode: 'BG-7',
    customerName: 'Khách A', outboundOrderId: 9, notes: 'Giao buổi sáng\nLý do hủy: Hết hàng', updatedAt: '2026-10-30T01:00:00Z' };
  const notification = buildHandoverCancelledNotification(handover);
  assert.equal(notification.targetUserId, 12);
  assert.equal(notification.role, 'SALE_STAFF');
  assert.match(notification.desc, /BG-7.*Khách A.*Hết hàng/);
  assert.equal(notification.createdAt, handover.updatedAt);
  assert.deepEqual(notification.data, { orderHandoverId: 7, outboundOrderId: 9 });
  assert.equal(buildHandoverCancelledNotification({ ...handover, updatedAt: 'later' }).dedupKey, notification.dedupKey);
});

test('active orders and missing recipients do not produce cancellation notifications', () => {
  for (const status of ['PENDING', 'WAITING_PICKING', 'COMPLETED', 'RETURNED']) {
    assert.equal(buildHandoverCancelledNotification({ orderHandoverId: 1, saleStaffId: 2, status }), null);
  }
  assert.equal(buildHandoverCancelledNotification({ orderHandoverId: 1, status: 'CANCELLED' }), null);
});

test('approved handover notifies the sale staff once the owner assigns it', () => {
  const handover = { orderHandoverId: 7, outboundOrderId: 9, saleStaffId: 12, status: 'WAITING_PICKING',
    handoverCode: 'BG-7', outboundOrderCode: 'PXK-BG-7', customerName: 'Khách A', updatedAt: '2026-10-30T02:00:00Z' };
  const notification = buildHandoverApprovedNotification(handover);
  assert.equal(notification.targetUserId, 12);
  assert.equal(notification.type, 'OUTBOUND_ORDER_APPROVED');
  assert.equal(notification.dedupKey, 'order_handover_approved_9');
  assert.match(notification.desc, /BG-7.*Khách A.*duyệt.*phân công/);
  assert.deepEqual(notification.data, {
    orderHandoverId: 7, handoverCode: 'BG-7', outboundOrderId: 9, orderCode: 'PXK-BG-7',
  });
});

test('unapproved handovers do not produce approval notifications', () => {
  for (const status of ['PENDING', 'CANCELLED', 'DISPATCHED', 'COMPLETED']) {
    assert.equal(buildHandoverApprovedNotification({ orderHandoverId: 1, saleStaffId: 2, status }), null);
  }
});
