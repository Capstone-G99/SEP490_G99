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
 * Formats a date value with both date and time (e.g. "11:45 27/10/2026").
 */
export const formatDateTime = (value, fallback = '—') => {
  const d = parseApiDate(value);
  if (!d) return fallback;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(d);
  } catch {
    return fallback;
  }
};

/**
 * Formats a date value with date only (e.g. "27/10/2026").
 */
export const formatDate = (value, fallback = '—') => {
  const d = parseApiDate(value);
  if (!d) return fallback;
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(d);
  } catch {
    return fallback;
  }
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
    }).format(d);
  } catch {
    return fallback;
  }
};

