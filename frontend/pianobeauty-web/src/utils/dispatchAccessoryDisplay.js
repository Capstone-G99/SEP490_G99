export const attachedInstrumentIdFromAccessory = (accessory) => {
  if (accessory?.attachedInstrumentId != null) {
    return Number(accessory.attachedInstrumentId);
  }
  const match = String(accessory?.notes || '').match(/\[ATTACHED_TO_INSTRUMENT:(\d+)\]/i);
  return match ? Number(match[1]) : null;
};

export function groupAccessoryInspectionSources(items) {
  const groups = new Map();
  items.forEach((item, index) => {
    const removed = String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]');
    const identity = item.accessoryId != null ? `id:${item.accessoryId}` : `row:${index}`;
    const key = removed ? `removed:${index}` : `${identity}:${item.unit || ''}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  });
  return [...groups.values()];
}

// Aggregate for display only; return workflows continue to use the original rows.
export function groupDispatchAccessories(accessories) {
  const groups = new Map();
  accessories.forEach((item, index) => {
    const identity =
      item.accessoryId != null
        ? `id:${item.accessoryId}`
        : item.accessoryCode
          ? `code:${item.accessoryCode}`
          : `row:${index}`;
    const key = `${identity}:${item.unit || ''}`;
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const returned = item.returnedToStock
      ? quantity
      : Math.min(quantity, Math.max(0, Number(item.returnedQuantity) || 0));
    if (!groups.has(key)) {
      groups.set(key, {
        ...item,
        displayKey: key,
        quantity: 0,
        returnedQuantity: 0,
        sourceRows: [],
      });
    }
    const group = groups.get(key);
    group.quantity += quantity;
    group.returnedQuantity += returned;
    group.sourceRows.push(item);
  });
  return [...groups.values()];
}
