import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCustomerReceivedNotification } from './dispatchNotificationRules.js';
import { visibleNotificationsFor } from './notificationRules.js';

test('owner receives one stable notification for a persisted customer receipt', () => {
  const order = {
    dispatchOrderId: 42,
    outboundOrderId: 10,
    orderCode: 'PXK-0130',
    customerReceivedAt: '2026-12-11T10:00:00Z',
  };
  const notification = buildCustomerReceivedNotification(order);
  assert.equal(notification.type, 'DISPATCH_CUSTOMER_RECEIVED');
  assert.match(notification.desc, /PXK-0130/);
  assert.equal(
    notification.dedupKey,
    buildCustomerReceivedNotification({ ...order, customerReceivedAt: '2026-12-11T17:00:00+07:00' })
      .dedupKey,
  );
  assert.equal(
    visibleNotificationsFor(
      [
        { ...notification, id: 'a' },
        { ...notification, id: 'b' },
      ],
      { role: 'OWNER' },
    ).length,
    1,
  );
  assert.equal(visibleNotificationsFor([notification], { role: 'SALE_STAFF' }).length, 0);
});

test('does not notify before a valid receipt is saved', () => {
  assert.equal(buildCustomerReceivedNotification({ dispatchOrderId: 42 }), null);
  assert.equal(
    buildCustomerReceivedNotification({ dispatchOrderId: 42, customerReceivedAt: 'invalid' }),
    null,
  );
  assert.equal(
    buildCustomerReceivedNotification({ customerReceivedAt: '2026-12-11T10:00:00Z' }),
    null,
  );
});
