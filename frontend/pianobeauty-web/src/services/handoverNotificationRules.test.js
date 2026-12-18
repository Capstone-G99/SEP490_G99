import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHandoverApprovedNotification,
  buildHandoverCancelledForOwnerNotification,
  buildHandoverCancelledNotification,
  buildHandoverSubmittedForOwnerNotification,
  buildHandoverUpdatedForOwnerNotification,
  buildOutboundReadyForDispatchNotification,
} from './handoverNotificationRules.js';

test('owner receives a stable notification after an order is ready for dispatch', () => {
  const order = {
    outboundOrderId: 21,
    orderCode: 'OUT-21',
    status: 'PendingDispatch',
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const notification = buildOutboundReadyForDispatchNotification(order);
  assert.equal(notification.role, 'OWNER');
  assert.equal(notification.type, 'OUTBOUND_ORDER_READY_FOR_DISPATCH');
  assert.match(notification.desc, /OUT-21.*chờ giao/);
  assert.equal(
    notification.dedupKey,
    buildOutboundReadyForDispatchNotification({ ...order, status: 'Dispatched' }).dedupKey,
  );
  assert.equal(buildOutboundReadyForDispatchNotification({ ...order, status: 'Inspected' }), null);
});

test('cancelled handover notifies its sale staff with reason and detail link', () => {
  const handover = {
    orderHandoverId: 7,
    saleStaffId: 12,
    status: 'CANCELLED',
    handoverCode: 'BG-7',
    customerName: 'Khách A',
    outboundOrderId: 9,
    notes: 'Giao buổi sáng\nLý do hủy: Hết hàng',
    updatedAt: '2026-10-30T01:00:00Z',
  };
  const notification = buildHandoverCancelledNotification(handover);
  assert.equal(notification.targetUserId, 12);
  assert.equal(notification.role, 'SALE_STAFF');
  assert.match(notification.desc, /BG-7.*Khách A.*Hết hàng/);
  assert.equal(notification.createdAt, handover.updatedAt);
  assert.deepEqual(notification.data, { orderHandoverId: 7, outboundOrderId: 9 });
  assert.equal(
    buildHandoverCancelledNotification({ ...handover, updatedAt: 'later' }).dedupKey,
    notification.dedupKey,
  );
});

test('active orders and missing recipients do not produce cancellation notifications', () => {
  for (const status of ['PENDING', 'WAITING_PICKING', 'COMPLETED', 'RETURNED']) {
    assert.equal(
      buildHandoverCancelledNotification({ orderHandoverId: 1, saleStaffId: 2, status }),
      null,
    );
  }
  assert.equal(
    buildHandoverCancelledNotification({ orderHandoverId: 1, status: 'CANCELLED' }),
    null,
  );
});

test('sale staff does not receive a notification for their own cancellation', () => {
  const handover = {
    orderHandoverId: 7,
    saleStaffId: 12,
    cancelledByUserId: 12,
    status: 'CANCELLED',
    notes: '[CANCELLED_BY_USER_ID:12]\nLý do hủy: Hủy',
  };
  assert.equal(buildHandoverCancelledNotification(handover), null);
  assert.ok(buildHandoverCancelledNotification({ ...handover, cancelledByUserId: 99 }));
});

test('sale cancellation notifies owner with reason', () => {
  const handover = {
    orderHandoverId: 8,
    status: 'CANCELLED',
    handoverCode: 'BG-8',
    customerName: 'Khách B',
    outboundOrderId: 10,
    notes: 'Lý do hủy: Khách đổi ý',
    updatedAt: '2026-10-31T01:00:00Z',
  };
  const notification = buildHandoverCancelledForOwnerNotification(handover, 'Nguyễn Văn Sale');
  assert.equal(notification.role, 'OWNER');
  assert.equal(notification.dedupKey, 'order_handover_cancelled_owner_8');
  assert.match(notification.desc, /Nguyễn Văn Sale.*BG-8.*Khách B.*Khách đổi ý/);
});

test('sale update notifies owner from server timestamps', () => {
  const notification = buildHandoverUpdatedForOwnerNotification({
    orderHandoverId: 10,
    status: 'WAITING_PICKING',
    handoverCode: 'BG-10',
    customerName: 'Khách A',
    saleStaffName: 'Sale One',
    outboundOrderId: 20,
    createdAt: '2026-10-31T01:00:00Z',
    updatedAt: '2026-10-31T01:05:00Z',
  });
  assert.equal(notification.role, 'OWNER');
  assert.equal(notification.type, 'ORDER_HANDOVER_UPDATED');
  assert.match(notification.desc, /Sale One.*BG-10.*Khách A/);
  assert.equal(
    buildHandoverUpdatedForOwnerNotification({
      orderHandoverId: 10,
      status: 'WAITING_PICKING',
      createdAt: '2026-10-31T01:00:00Z',
      updatedAt: '2026-10-31T01:00:00Z',
    }),
    null,
  );
});

test('new WAITING_PICKING handover notifies owner as a submission', () => {
  const handover = {
    orderHandoverId: 11,
    status: 'WAITING_PICKING',
    handoverCode: 'BG-11',
    saleStaffName: 'Sale One',
    customerName: 'Khách C',
    itemCount: 2,
    outboundOrderId: 21,
    createdAt: '2026-10-31T01:00:00.000Z',
    updatedAt: '2026-10-31T01:00:00.000Z',
  };
  const notification = buildHandoverSubmittedForOwnerNotification(handover);
  assert.equal(notification.role, 'OWNER');
  assert.equal(notification.type, 'ORDER_HANDOVER_SUBMITTED');
  assert.equal(notification.dedupKey, 'order_handover_submitted_11');
  assert.match(notification.desc, /Sale One.*BG-11.*2 sản phẩm.*Khách C/);
  assert.equal(buildHandoverUpdatedForOwnerNotification(handover), null);
});

test('an edited WAITING_PICKING handover is not reported as a new submission', () => {
  assert.equal(
    buildHandoverSubmittedForOwnerNotification({
      orderHandoverId: 11,
      status: 'WAITING_PICKING',
      createdAt: '2026-10-31T01:00:00Z',
      updatedAt: '2026-10-31T01:05:00Z',
    }),
    null,
  );
});

test('approved handover notifies the sale staff once the owner assigns it', () => {
  const handover = {
    orderHandoverId: 7,
    outboundOrderId: 9,
    saleStaffId: 12,
    status: 'WAITING_PICKING',
    handoverCode: 'BG-7',
    outboundOrderCode: 'PXK-BG-7',
    customerName: 'Khách A',
    updatedAt: '2026-10-30T02:00:00Z',
  };
  const notification = buildHandoverApprovedNotification(handover);
  assert.equal(notification.targetUserId, 12);
  assert.equal(notification.type, 'OUTBOUND_ORDER_APPROVED');
  assert.equal(notification.dedupKey, 'order_handover_approved_9');
  assert.match(notification.desc, /BG-7.*Khách A.*duyệt.*phân công/);
  assert.deepEqual(notification.data, {
    orderHandoverId: 7,
    handoverCode: 'BG-7',
    outboundOrderId: 9,
    orderCode: 'PXK-BG-7',
  });
});

test('unapproved handovers do not produce approval notifications', () => {
  for (const status of ['PENDING', 'CANCELLED', 'DISPATCHED', 'COMPLETED']) {
    assert.equal(
      buildHandoverApprovedNotification({ orderHandoverId: 1, saleStaffId: 2, status }),
      null,
    );
  }
});
