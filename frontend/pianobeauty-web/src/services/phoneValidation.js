export function normalizeVietnamPhone(value) {
  const raw = String(value || '').trim();
  if (!raw || !/^\+?[\d\s.-]+$/.test(raw)) {
    return null;
  }
  let phone = raw.replace(/[\s.-]/g, '');
  if (phone.startsWith('+84')) {
    phone = `0${phone.slice(3)}`;
  } else if (phone.startsWith('84') && phone.length === 11) {
    phone = `0${phone.slice(2)}`;
  }
  return /^0\d{9}$/.test(phone) ? phone : null;
}
