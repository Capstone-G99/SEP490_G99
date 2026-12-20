import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWarrantyAssignmentNotifications } from './warrantyNotificationRules.js';

test('creates a distinct notification only for each assigned warranty belonging to the technician', () => {
  const order = {
    dispatchOrderId: 5, orderCode: 'PX-5',
    items: [{ instrumentId: 7, modelName: 'Piano', serialNumber: 'S7' }],
    warrantyRequests: [
      { id: 'BH-1', technicianId: 3, instrumentId: 7, status: 'Assigned', requestedAt: '2026-12-20T10:00:00Z' },
      { id: 'BH-2', technicianId: 3, instrumentId: 8, status: 'Assigned' },
      { id: 'BH-3', technicianId: 4, instrumentId: 7, status: 'Assigned' },
      { id: 'BH-4', technicianId: 3, instrumentId: 7, status: 'Completed' },
    ],
  };
  const notifications = buildWarrantyAssignmentNotifications(order, '3');
  assert.equal(notifications.length, 2);
  assert.equal(notifications[0].dedupKey, 'warranty_assigned_BH-1_3');
  assert.match(notifications[0].desc, /Piano · S7/);
  assert.equal(notifications[0].data.url, '/staff/repair-tasks?type=warranty');
  assert.equal(notifications[0].createdAt, '2026-12-20T10:00:00Z');
  assert.deepEqual(buildWarrantyAssignmentNotifications(order, null), []);
});

test('groups tickets from the same assignment and preserves the group when one is completed', () => {
  const first = { id: 'BH-1', technicianId: 3, instrumentId: 7, status: 'Assigned', requestedByUserId: 2, requestedAt: '2026-12-20T10:00:00Z' };
  const second = { ...first, id: 'BH-2', instrumentId: 8 };
  const later = { ...first, id: 'BH-3', instrumentId: 9, requestedAt: '2026-12-20T11:00:00Z' };
  const order = { dispatchOrderId: 5, orderCode: 'PX-5', items: [{ instrumentId: 7, modelName: 'Piano', serialNumber: 'S7' }], warrantyRequests: [first, second, later] };
  const notifications = buildWarrantyAssignmentNotifications(order, 3);
  assert.equal(notifications.length, 2);
  assert.match(notifications[0].desc, /Piano · S7, Đàn #8/);
  assert.deepEqual(notifications[0].data.warrantyRequestIds, ['BH-1', 'BH-2']);
  first.status = 'Completed';
  assert.equal(buildWarrantyAssignmentNotifications(order, 3)[0].dedupKey, notifications[0].dedupKey);
  second.status = 'Completed';
  assert.equal(buildWarrantyAssignmentNotifications(order, 3).length, 1);
});
