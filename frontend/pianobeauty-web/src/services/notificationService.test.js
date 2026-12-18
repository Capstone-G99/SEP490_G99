import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationService } from './notificationService.js';

const values = new Map();
globalThis.localStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
};
globalThis.window = new EventTarget();
globalThis.BroadcastChannel = class {
  postMessage() {}
  close() {}
};

test('same-tab subscribers receive count changes immediately and semantic duplicates do not notify twice', () => {
  values.clear();
  const counts = [];
  const unsubscribe = notificationService.subscribe((items) =>
    counts.push(items.filter((n) => !n.isRead).length),
  );
  const event = {
    role: 'OWNER',
    type: 'ORDER_HANDOVER_SUBMITTED',
    data: { orderHandoverId: 52 },
    dedupKey: 'local_52_time',
  };
  const first = notificationService.add(event);
  const duplicate = notificationService.add({ ...event, dedupKey: 'server_52' });
  assert.equal(duplicate.id, first.id);
  assert.deepEqual(counts, [1]);
  notificationService.markAsRead(first.id);
  assert.deepEqual(counts, [1, 0]);
  unsubscribe();
  notificationService.add({ id: 'after_unsubscribe', dedupKey: 'other' });
  assert.deepEqual(counts, [1, 0]);
});

test('mark all only reads displayed notifications, leaving other recipients unread', () => {
  values.clear();
  notificationService.add({ id: 'owner', role: 'OWNER' });
  notificationService.add({ id: 'staff', role: 'STAFF', targetUserId: 7 });
  notificationService.markAllAsRead(['owner']);
  const items = notificationService.getAll();
  assert.equal(items.find((n) => n.id === 'owner').isRead, true);
  assert.equal(items.find((n) => n.id === 'staff').isRead, false);
});

test('cross-tab storage changes notify subscribers without a page reload', () => {
  values.clear();
  let received;
  const unsubscribe = notificationService.subscribe((items) => {
    received = items;
  });
  localStorage.setItem('pb_notifications', JSON.stringify([{ id: 'incoming', isRead: false }]));
  const event = new Event('storage');
  Object.defineProperty(event, 'key', { value: 'pb_notifications' });
  window.dispatchEvent(event);
  assert.equal(received[0].id, 'incoming');
  unsubscribe();
});

test('extension requests notify the task owner once and preserve the reason and task link', () => {
  values.clear();
  localStorage.setItem(
    'pb_inventory_audit_tasks_v2',
    JSON.stringify([
      {
        id: 'KK-EXTENSION',
        serverBacked: true,
        staffId: 7,
        createdById: 1,
        staffName: 'Nhân viên A',
        title: 'Kiểm kê A1',
        status: 'in_progress',
        deadline: '2000-01-01T00:00:00Z',
        extensionRequest: {
          id: 'request-1',
          status: 'pending',
          reason: 'Cần đối chiếu lại thùng hàng',
          requestedBy: 'Nhân viên A',
          requestedAt: new Date().toISOString(),
        },
      },
    ]),
  );
  const requested = notificationService
    .getAll()
    .filter((n) => n.type === 'INVENTORY_TASK_EXTENSION_REQUESTED');
  assert.equal(requested.length, 1);
  assert.equal(requested[0].targetUserId, 1);
  assert.equal(requested[0].data.taskId, 'KK-EXTENSION');
  assert.match(requested[0].desc, /Cần đối chiếu lại thùng hàng/);
  notificationService.markAsRead(requested[0].id);
  const repeated = notificationService
    .getAll()
    .filter((n) => n.type === 'INVENTORY_TASK_EXTENSION_REQUESTED');
  assert.equal(repeated.length, 1);
  assert.equal(repeated[0].isRead, true);
});

test('role notifications keep read state separate for each account', async () => {
  values.clear();
  const { visibleNotificationsFor } = await import('./notificationRules.js');
  notificationService.add({ id: 'shared', role: 'OWNER' });
  notificationService.markAsRead('shared', 1);
  let list = notificationService.getAll();
  assert.equal(visibleNotificationsFor(list, { userId: 1, role: 'OWNER' })[0].isRead, true);
  assert.equal(visibleNotificationsFor(list, { userId: 2, role: 'OWNER' })[0].isRead, false);
  notificationService.markAllAsRead(['shared'], 2);
  list = notificationService.getAll();
  assert.equal(visibleNotificationsFor(list, { userId: 2, role: 'OWNER' })[0].isRead, true);
});
