/**
 * Utility for parsing and formatting UTC dates from the API to Vietnam local time (UTC+7 / Asia/Ho_Chi_Minh).
 */

export const parseApiDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string') {
    let s = value.trim();
    if (!s) return null;
    // Replace space between date and time with T
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s)) {
      s = s.replace(' ', 'T');
    }
    // If it is a full datetime string without timezone offset or Z, append Z so JS knows it is UTC
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s) && !s.endsWith('Z') && !/[+-]\d{2}(:\d{2})?$/.test(s)) {
      s = s + 'Z';
    }
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
};

/**
 * Formats every business timestamp consistently as "HH:mm:ss dd/MM/yyyy".
 */
export const formatDateTime = (value, fallback = '—') => {
  const d = parseApiDate(value);
  if (!d) return fallback;
  try {
    const date = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
    const time = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
    return `${time} ${date}`;
  } catch {
    return fallback;
  }
};

/**
 * Business screens require full time even where the old helper was date-only.
 */
export const formatDate = (value, fallback = '—') => {
  const d = parseApiDate(value);
  if (!d) return fallback;
  try {
    return formatDateTime(d, fallback);
  } catch {
    return fallback;
  }
};

/** Formats calendar dates such as a contract signing date as dd/MM/yyyy. */
export const formatCalendarDate = (value, fallback = '—') => {
  const date = parseApiDate(value);
  if (!date) return fallback;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
};

/**
 * Formats time only (e.g. "11:45").
 */
export const formatTime = (value, fallback = '—') => {
  const d = parseApiDate(value);
  if (!d) return fallback;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(d);
  } catch {
    return fallback;
  }
};

