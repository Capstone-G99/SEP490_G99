import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteReadNotifications, readDeletedNotificationKeys } from './deletedNotifications.js';

function storage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

test('only deletes read notifications and keeps deletions specific to each account', () => {
  const store = storage();
  const items = [
    { id: 'one', dedupKey: 'event-one', isRead: true },
    { id: 'two', dedupKey: 'event-two', isRead: false },
  ];
  assert.equal(deleteReadNotifications(store, '7', items), true);
  assert.deepEqual([...readDeletedNotificationKeys(store, '7')], ['event-one']);
  assert.equal(readDeletedNotificationKeys(store, '8').size, 0);
  assert.deepEqual([...readDeletedNotificationKeys(store, '7')], ['event-one']);
});

test('preserves earlier deletions when adding another read notification', () => {
  const store = storage();
  deleteReadNotifications(store, '7', [{ id: 'a', isRead: true }]);
  deleteReadNotifications(store, '7', [{ id: 'b', isRead: true }]);
  assert.deepEqual([...readDeletedNotificationKeys(store, '7')], ['a', 'b']);
});
