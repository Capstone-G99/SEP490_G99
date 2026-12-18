export function parseAccessoryInspection(notes = '') {
  const match = String(notes).match(
    /^\[OUTBOUND_PICKING:status=(pass|missing);available=(\d+)\](?:\r?\n)?/i,
  );
  return match
    ? {
        status: match[1].toLowerCase(),
        availableQuantity: Number(match[2]),
        reason: String(notes).slice(match[0].length),
      }
    : null;
}

export function handoverDetailAccessories(
  outboundAccessories = [],
  handoverItems = [],
  catalog = [],
) {
  const linked = handoverItems.filter(
    (item) => item.accessoryId != null || String(item.itemType || '').toUpperCase() === 'ACCESSORY',
  );
  const source = linked.length ? linked : outboundAccessories;
  return source.map((item) => {
    const accessory = catalog.find(
      (entry) => Number(entry.accessoryId) === Number(item.accessoryId),
    );
    return {
      ...item,
      itemType: 'ACCESSORY',
      accessoryCode: item.accessoryCode || accessory?.accessoryCode || `PK-${item.accessoryId}`,
      accessoryName:
        item.accessoryName || accessory?.accessoryName || `Phụ kiện #${item.accessoryId}`,
      unit: item.unit || accessory?.unit || 'cái',
      accessoryInspection: parseAccessoryInspection(item.notes),
    };
  });
}
