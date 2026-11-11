import test from 'node:test';
import assert from 'node:assert/strict';
import { notificationService } from './notificationService.js';

const values = new Map();
globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
globalThis.window = new EventTarget();
globalThis.BroadcastChannel = class { postMessage() {} close() {} };

test('same-tab subscribers receive count changes immediately and semantic duplicates do not notify twice', () => {
  values.clear();
  const counts = [];
  const unsubscribe = notificationService.subscribe(items => counts.push(items.filter(n => !n.isRead).length));
  const event = { role: 'OWNER', type: 'ORDER_HANDOVER_SUBMITTED', data: { orderHandoverId: 52 }, dedupKey: 'local_52_time' };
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
  assert.equal(items.find(n => n.id === 'owner').isRead, true);
  assert.equal(items.find(n => n.id === 'staff').isRead, false);
});

test('cross-tab storage changes notify subscribers without a page reload', () => {
  values.clear();
  let received;
  const unsubscribe = notificationService.subscribe(items => { received = items; });
  localStorage.setItem('pb_notifications', JSON.stringify([{ id: 'incoming', isRead: false }]));
  const event = new Event('storage');
  Object.defineProperty(event, 'key', { value: 'pb_notifications' });
  window.dispatchEvent(event);
  assert.equal(received[0].id, 'incoming');
  unsubscribe();
});
