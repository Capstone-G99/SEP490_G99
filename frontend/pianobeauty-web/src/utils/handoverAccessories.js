// Preserve prices and notes already entered while matching quantities to pianos.
export function accessoriesForInstrumentCount(accessories, selected, instrumentCount) {
  if (instrumentCount <= 0) return new Map();
  return new Map(accessories.map(accessory => {
    const id = Number(accessory.accessoryId);
    const existing = selected.get(id) || selected.get(accessory.accessoryId);
    return [id, {
      accessory,
      salePrice: existing?.salePrice ?? Number(accessory.unitPrice || accessory.purchasePrice || 0),
      notes: existing?.notes ?? '',
      quantity: instrumentCount,
    }];
  }));
}
