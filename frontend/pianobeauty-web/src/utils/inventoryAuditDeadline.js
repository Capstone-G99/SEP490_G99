import { parseApiDate } from './dateUtils.js';

export const getAuditDateTimeInputValue = (date = new Date()) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

export const parseAuditDeadlineInput = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value || '')) {
    return null;
  }
  const date = new Date(`${value}:00+07:00`);
  return !Number.isNaN(date.getTime()) && getAuditDateTimeInputValue(date) === value ? date : null;
};

export const parseAuditDeadline = (value) => {
  // Legacy day-only deadlines remain valid through the end of that day in Vietnam.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value || '')) {
    return parseApiDate(`${value}T23:59:59.999+07:00`);
  }
  return parseApiDate(value);
};

export const isTaskOverdue = (task, now = new Date()) => {
  const deadline = parseAuditDeadline(task?.deadline);
  return Boolean(
    deadline &&
    deadline < now &&
    !['approved', 'completed', 'cancelled', 'canceled'].includes(task.status),
  );
};
