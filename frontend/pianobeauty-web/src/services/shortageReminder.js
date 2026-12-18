const STORAGE_KEY = 'pb_acknowledged_shortage_reminders';

export function shortageReminderKey(info, userId) {
  if (!info) {
    return '';
  }
  const items = (info.missingItems || [])
    .map((item) =>
      JSON.stringify([
        item.serialNo || '',
        item.maker || '',
        item.modelNo || '',
        item.quantity ?? 1,
      ]),
    )
    .sort();
  return JSON.stringify([
    String(userId || 'local'),
    info.supplierName?.trim().toLowerCase() || '',
    [
      ...(info.relatedContractNos?.length
        ? info.relatedContractNos
        : [info.contractNo || info.sourceLabel || '']),
    ].sort(),
    info.totalMissingCount,
    items,
  ]);
}

export function readAcknowledgedShortages(storage = localStorage) {
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter((key) => typeof key === 'string') : []);
  } catch {
    return new Set();
  }
}

export function acknowledgeShortage(key, storage = localStorage) {
  try {
    const keys = readAcknowledgedShortages(storage);
    keys.add(key);
    storage.setItem(STORAGE_KEY, JSON.stringify([...keys]));
    return true;
  } catch {
    return false;
  }
}
