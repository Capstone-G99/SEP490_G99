import { buildWarrantyAssignmentNotifications } from './warrantyNotificationRules.js';

// A change received during a request must cause another read after it finishes:
// the first response may have been captured before the assignment committed.
export function createWarrantyNotificationSync({ userId, getOrders, addNotification, onError }) {
  let disposed = false;
  let inFlight = false;
  let queued = false;

  const refresh = async () => {
    if (disposed) return;
    if (inFlight) {
      queued = true;
      return;
    }
    inFlight = true;
    try {
      do {
        queued = false;
        try {
          const orders = await getOrders();
          if (disposed) return;
          for (const order of Array.isArray(orders) ? orders : []) {
            for (const notification of buildWarrantyAssignmentNotifications(order, userId)) {
              addNotification(notification);
            }
          }
        } catch (error) {
          if (!disposed) onError?.(error);
        }
      } while (queued && !disposed);
    } finally {
      inFlight = false;
    }
  };

  return { refresh, dispose: () => { disposed = true; } };
}
