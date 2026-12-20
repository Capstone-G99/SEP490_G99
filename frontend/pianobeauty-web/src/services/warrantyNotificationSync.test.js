import test from 'node:test';
import assert from 'node:assert/strict';
import { createWarrantyNotificationSync } from './warrantyNotificationSync.js';

const order = {
  dispatchOrderId: 12,
  orderCode: 'PX-12',
  items: [{ instrumentId: 5, modelName: 'Piano' }],
  warrantyRequests: [{ id: 24, instrumentId: 5, technicianId: 7, status: 'Assigned' }],
};

test('realtime changes received during a read trigger a fresh read for the assigned technician', async () => {
  let finishFirst;
  let calls = 0;
  const notifications = [];
  const sync = createWarrantyNotificationSync({
    userId: 7,
    getOrders: () => ++calls === 1 ? new Promise((resolve) => { finishFirst = resolve; }) : Promise.resolve([order]),
    addNotification: (notification) => notifications.push(notification),
  });
  const initial = sync.refresh();
  sync.refresh(); // The server reports the assignment while the first GET is in flight.
  finishFirst([]);
  await initial;
  assert.equal(calls, 2);
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0].targetUserId, 7);
  assert.equal(notifications[0].dedupKey, 'warranty_assigned_24_7');
  sync.dispose();
});

test('a disposed session does not deliver an in-flight result to the next account', async () => {
  let finish;
  const notifications = [];
  const sync = createWarrantyNotificationSync({
    userId: 7,
    getOrders: () => new Promise((resolve) => { finish = resolve; }),
    addNotification: (notification) => notifications.push(notification),
  });
  const pending = sync.refresh();
  sync.dispose();
  finish([order]);
  await pending;
  assert.deepEqual(notifications, []);
});
