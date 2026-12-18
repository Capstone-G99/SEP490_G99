// Warranty end dates are calendar dates; the end date itself remains valid.
export function currentWarrantyDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function isWarrantyEligible(item, today = currentWarrantyDate()) {
  const expiration =
    typeof item?.warrantyExpirationDate === 'string'
      ? item.warrantyExpirationDate.slice(0, 10)
      : '';
  return (
    !item?.returnedToWarehouse && /^\d{4}-\d{2}-\d{2}$/.test(expiration) && expiration >= today
  );
}
