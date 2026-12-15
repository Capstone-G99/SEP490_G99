import { useEffect, useState } from 'react';
import { parseApiDate } from './dateUtils.js';

const closedStatuses = ['COMPLETED', 'CANCELLED', 'REJECTED', 'UNREPAIRABLE'];

export function isRepairOverdue(order, now = Date.now()) {
  const deadline = parseApiDate(order?.deadline);
  return Boolean(deadline && +deadline <= now && !closedStatuses.includes(order.status));
}

export function useRepairClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
