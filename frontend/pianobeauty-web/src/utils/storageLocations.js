// Digital/electric upright pianos use the electric zone despite their cabinet shape.
export function pianoMechanism(name) {
  if (/electric|digital|đàn điện/i.test(name)) {
    return 'ELECTRIC';
  }
  if (/upright|acoustic|đàn cơ/i.test(name)) {
    return 'ACOUSTIC';
  }
  return null;
}

export const REPAIR_WORKSPACE_NAMES = {
  WORK_ACOUSTIC: 'Khu vực sửa đàn cơ',
  WORK_ELECTRIC: 'Khu vực sửa đàn điện',
};

export const storageLocationLabel = (location) => {
  const code = String(location?.locationCode || '')
    .trim()
    .toLowerCase();
  const parts = [location?.zone, location?.aisle, location?.rack, location?.locationName]
    .map((value) => String(value || '').trim())
    .filter((value) => value && value.toLowerCase() !== code);
  return [...new Set(parts)].join(' / ') || 'Vị trí lưu kho';
};

const isLiquidationText = (value) =>
  /thanh ly|liquidation/.test(
    String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase(),
  );

export const isLiquidationStorageLocation = (location) =>
  Boolean(location) &&
  (!location.locationType || location.locationType === 'INSTRUMENT') &&
  (/^TL-/i.test(location.locationCode || '') ||
    (!String(location.rack || '').trim() && /^TL/i.test(location.locationCode || '')) ||
    [location.zone, location.aisle, location.locationName, location.description].some(
      isLiquidationText,
    ));

export const liquidationZoneLabel = (location) => {
  const zone = location?.zone?.trim();
  return zone && !/^(thanh lý|thanh ly|liquidation|tl(?:-.*)?)$/i.test(zone)
    ? zone
    : 'Khu vực Đàn Thanh Lý';
};

// Missing occupancy data must never make an occupied shelf look available.
export const isEmptyInstrumentLocation = (location) =>
  location.isActive !== false &&
  String(location.locationType || '').toUpperCase() === 'INSTRUMENT' &&
  !location.instrumentHold &&
  location.instrumentCount != null &&
  Number(location.instrumentCount) === 0;

// A liquidation area without individual cells can hold multiple instruments.
export const isAvailableLiquidationLocation = (location) =>
  location?.isActive !== false &&
  String(location?.locationType || '').toUpperCase() === 'INSTRUMENT' &&
  isLiquidationStorageLocation(location) &&
  !location.instrumentHold &&
  (!String(location.rack || '').trim() || isEmptyInstrumentLocation(location));

const holdReasons = {
  REPAIR: 'Đang sửa chữa',
  PICKING: 'Đã soạn, chờ xuất',
  RESTOCK: 'Chờ xếp lại kho',
};

export const instrumentHoldLabel = (hold) => {
  const name = hold.instrumentName?.trim() || `đàn #${hold.instrumentId}`;
  return [
    `Giữ chỗ cho ${name}`,
    hold.serialNumber && `Serial ${hold.serialNumber}`,
    holdReasons[hold.reason],
  ]
    .filter(Boolean)
    .join(' · ');
};

export const availableInstrumentLocations = (locations, selectedIds = []) => {
  const selected = new Set(selectedIds.filter(Boolean).map(String));
  return locations.filter(
    (location) => isEmptyInstrumentLocation(location) && !selected.has(String(location.locationId)),
  );
};

// Keep archived cell gaps only while their instrument row still exists.
export const archivedCellsInActiveRows = (active, archived, zoneName) => {
  const key = (loc) =>
    JSON.stringify([
      zoneName(loc).trim().toLocaleLowerCase('vi'),
      String(loc.aisle || '')
        .trim()
        .toLocaleLowerCase('vi'),
    ]);
  const rows = new Set(
    active.filter((loc) => loc.locationType === 'INSTRUMENT' && loc.rack).map(key),
  );
  return archived.filter(
    (loc) => loc.locationType === 'INSTRUMENT' && loc.rack && rows.has(key(loc)),
  );
};
