import test from 'node:test';
import assert from 'node:assert/strict';
import {
  notificationBelongsToUser,
  notificationTimeLabel,
  visibleNotificationsFor,
} from './notificationRules.js';

test('targeted notifications stay private even when their role is ALL', () => {
  const message = { role: 'ALL', targetUserId: 7 };
  assert.equal(notificationBelongsToUser(message, { userId: 8, role: 'ADMIN' }), false);
  assert.equal(notificationBelongsToUser(message, { userId: 7, role: 'SALE_STAFF' }), true);
  assert.equal(notificationBelongsToUser(message, null), false);
});

test('owner notifications include aliases; other accounts do not see them', () => {
  assert.equal(notificationBelongsToUser({ role: 'OWNER' }, { role: 'BUSINESS_OWNER' }), true);
  assert.equal(notificationBelongsToUser({ role: 'OWNER' }, { role: 'ADMIN' }), true);
  assert.equal(notificationBelongsToUser({ role: 'OWNER' }, { role: 'SALE_STAFF' }), false);
});

test('local creation and server reconstruction count once and retain read state', () => {
  const events = [
    {
      id: 'local',
      type: 'ORDER_HANDOVER_SUBMITTED',
      role: 'OWNER',
      isRead: true,
      dedupKey: 'submitted_11_timestamp',
      data: { orderHandoverId: 11 },
    },
    {
      id: 'server',
      type: 'ORDER_HANDOVER_SUBMITTED',
      role: 'OWNER',
      isRead: false,
      dedupKey: 'submitted_11',
      data: { orderHandoverId: 11 },
    },
    { id: 'other', role: 'SALE', isRead: false },
  ];
  const visible = visibleNotificationsFor(events, { role: 'BUSINESS_OWNER' });
  assert.equal(visible.length, 1);
  assert.equal(visible[0].isRead, true);
});

test('real timestamps replace stale "just now" labels and sort newest first', () => {
  const old = { id: 'old', createdAt: '2026-11-11T03:00:00', time: 'Vừa xong' };
  assert.equal(notificationTimeLabel(old, Date.parse('2026-11-11T03:15:00Z')), '15 phút trước');
  const recent = { id: 'new', createdAt: '2026-11-11T03:14:40Z' };
  assert.equal(notificationTimeLabel(recent, Date.parse('2026-11-11T03:15:00Z')), 'Vừa xong');
  assert.deepEqual(
    visibleNotificationsFor([old, recent], { id: 7 }).map((n) => n.id),
    ['new', 'old'],
  );
});

test('picking notifications for the same order and sale recipient are shown once', () => {
  const make = (id, targetUserId, updatedAt) => ({
    id,
    type: 'OUTBOUND_ORDER_INSPECTED',
    role: 'SALE_STAFF',
    targetUserId,
    dedupKey: `outbound_picked_sale_42_${updatedAt}`,
    data: { outboundOrderId: 42 },
  });
  const events = [make('one', 7, 'first'), make('two', 7, 'second'), make('other', 8, 'first')];
  assert.equal(visibleNotificationsFor(events, { userId: 7 }).length, 1);
  assert.equal(visibleNotificationsFor(events, { userId: 8 }).length, 1);
});
