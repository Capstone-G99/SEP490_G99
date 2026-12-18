// Older PDF imports appended the row's own serial and quantity to MODEL NO.
// Match both fields literally; never derive or replace a model from a contract.
export function removeImportedSerialQuantitySuffix(item) {
  const model = String(item.modelNo || '')
    .trim()
    .replace(/\s+/g, ' ');
  const serial = String(item.serialNo || '')
    .trim()
    .replace(/\s+/g, ' ');
  const quantity = Number(item.quantity ?? 1);
  if (
    !serial ||
    /^(?:—|-|N\/A|NULL)$/i.test(serial) ||
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    return model;
  }
  const suffix = ` ${serial} ${quantity}`;
  if (!model.endsWith(suffix)) {
    return model;
  }
  return model.slice(0, -suffix.length).trim() || model;
}
