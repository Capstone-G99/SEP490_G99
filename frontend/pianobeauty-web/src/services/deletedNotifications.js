import { notificationKey } from './notificationRules.js';

export const deletedNotificationStorageKey = (userId) => `pb_deleted_notifications:${userId}`;

export function readDeletedNotificationKeys(storage, userId) {
  if (!userId) {
    return new Set();
  }
  try {
    const value = JSON.parse(storage.getItem(deletedNotificationStorageKey(userId)) || '[]');
    return new Set(Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);
  } catch {
    return new Set();
  }
}

export function deleteReadNotifications(storage, userId, notifications) {
  if (!userId) {
    return false;
  }
  const deleted = readDeletedNotificationKeys(storage, userId);
  for (const notification of notifications) {
    if (notification.isRead) {
      deleted.add(notificationKey(notification));
    }
  }
  try {
    storage.setItem(deletedNotificationStorageKey(userId), JSON.stringify([...deleted]));
    return true;
  } catch {
    return false;
  }
}
