import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRepairNotFoundNotification,
  buildRepairReworkNotification,
} from './repairNotificationRules.js';

test('Owner can reconstruct a missing-piano notification using only server data on another browser', () => {
  const notification = buildRepairNotFoundNotification({
    repairOrderId: 62,
    instrumentId: 467,
    serialNumber: 'PIANO-467',
    technicianUsername: 'tech7',
    status: 'NOT_FOUND',
    sourceHandoverCode: 'BG-20261030-2694',
    updatedAt: '2026-10-30T16:00:00Z',
  });
  assert.equal(notification.role, 'OWNER');
  assert.equal(notification.type, 'REPAIR_ORDER_NOT_FOUND');
  assert.equal(notification.data.repairOrderId, 62);
  assert.equal(notification.createdAt, '2026-10-30T16:00:00Z');
  assert.equal(notification.dedupKey, 'repair_order_not_found_62');
  assert.equal(notification.targetUserId, undefined);
  assert.match(notification.desc, /tech7.*PIANO-467.*BG-20261030-2694/);
});

test('missing-piano notifications deduplicate with the technician notification and skip other statuses', () => {
  const order = { repairOrderId: 62, instrumentId: 467, status: 'NOT_FOUND' };
  assert.equal(
    buildRepairNotFoundNotification(order).dedupKey,
    buildRepairNotFoundNotification({ ...order, updatedAt: '2026-10-30T16:01:00Z' }).dedupKey,
  );
  assert.equal(buildRepairNotFoundNotification({ ...order, status: 'PENDING' }), null);
  assert.equal(buildRepairNotFoundNotification({ status: 'NOT_FOUND' }), null);
});

test('assigned technician receives a server-backed rework notification', () => {
  const notification = buildRepairReworkNotification(
    {
      repairOrderId: 27,
      instrumentId: 9,
      technicianId: 7,
      technicianUsername: 'tech7',
      serialNumber: 'SN-01',
      status: 'INSPECTING',
      notes: 'Ghi chú cũ\n[Yêu cầu sửa lại]: Phím La vẫn bị kẹt',
      updatedAt: '2026-10-30T10:00:00Z',
    },
    { userId: 7, username: 'tech7' },
  );

  assert.equal(notification.targetUserId, 7);
  assert.equal(notification.type, 'REPAIR_ORDER_REWORK');
  assert.equal(notification.data.reason, 'Phím La vẫn bị kẹt');
  assert.match(notification.desc, /SN-01/);
  assert.match(notification.dedupKey, /27_2026-10-30/);
});

test('latest rework request is used when an order has multiple rounds', () => {
  const notification = buildRepairReworkNotification(
    {
      repairOrderId: 27,
      technicianId: 7,
      status: 'inspecting',
      notes: '[Yêu cầu sửa lại]: Lần một\nĐã sửa\n[Yêu cầu sửa lại]: Lần hai',
    },
    { userId: 7 },
  );
  assert.equal(notification.data.reason, 'Lần hai');
});

test('unrelated inspection orders do not generate rework notifications', () => {
  assert.equal(
    buildRepairReworkNotification({
      repairOrderId: 1,
      technicianId: 7,
      status: 'INSPECTING',
      notes: 'Kiểm định lần đầu',
    }),
    null,
  );
  assert.equal(
    buildRepairReworkNotification({
      repairOrderId: 1,
      technicianId: 7,
      status: 'PENDING_QA',
      notes: '[Yêu cầu sửa lại]: Chưa đạt',
    }),
    null,
  );
});
