import { getFloorPianoFrame } from './floorPianoCells.js';

export function floorObjectHasStock(selection, item, document, locations, occupancy = {}) {
  if (!item || !['areas', 'rows'].includes(selection)) {
    return false;
  }
  const rows =
    selection === 'rows' ? [item] : document.rows.filter((row) => row.areaId === item.id);
  const ids = new Set(rows.flatMap((row) => row.locationIds).map(String));
  return locations.some(
    (location) =>
      location.isActive !== false &&
      (ids.has(String(location.locationId)) ||
        (selection === 'areas' &&
          String(location.zone || '')
            .trim()
            .localeCompare(item.name.trim(), 'vi', { sensitivity: 'base' }) === 0)) &&
      (Number(occupancy[location.locationId] || 0) > 0 || Boolean(location.instrumentHold)),
  );
}

export function floorLayoutHasStock(document, locations, occupancy = {}) {
  return (
    document.areas.some((area) =>
      floorObjectHasStock('areas', area, document, locations, occupancy),
    ) ||
    document.rows.some(
      (row) => row.areaId && floorObjectHasStock('rows', row, document, locations, occupancy),
    )
  );
}

export function getFloorRowQuantity(row, locations, quantities = {}) {
  const ids = new Set(row.locationIds.map(String));
  return locations
    .filter((loc) => loc.isActive !== false && ids.has(String(loc.locationId)))
    .reduce((total, loc) => total + Math.max(0, Number(quantities[loc.locationId]) || 0), 0);
}

export function layoutFloorRacks(row, locations, occupancy = {}) {
  const ids = new Set(row.locationIds.map(String));
  const count = Number.isInteger(row.count) && row.count > 0 ? row.count : 0;
  const actual = locations
    .filter((loc) => loc.isActive !== false && ids.has(String(loc.locationId)))
    .sort((a, b) => a.locationId - b.locationId)
    .slice(0, count)
    .sort((a, b) =>
      String(a.rack || a.locationName || '').localeCompare(
        String(b.rack || b.locationName || ''),
        'vi',
        { numeric: true },
      ),
    );
  const extraCount =
    actual.length === row.locationIds.length
      ? Math.min(200, Math.max(0, count - actual.length))
      : 0;
  const previews = Array.from({ length: extraCount }, (_, i) => ({
    locationId: `rack-preview-${i}`,
    rack: row.locationIds.length ? `Kệ mới ${i + 1}` : String(i + 1),
  }));
  const racks = [...actual, ...previews];
  if (!racks.length) {
    return [];
  }
  const frame = getFloorPianoFrame(row);
  const horizontal = row.width >= row.height;
  const width = frame.width / (horizontal ? racks.length : 1);
  const height = frame.height / (horizontal ? 1 : racks.length);
  const gapX = Math.min(4, width * 0.1),
    gapY = Math.min(4, height * 0.1);
  return racks.map((loc, i) => ({
    id: loc.locationId,
    label: /^Kệ(?:\s|$)/i.test(loc.rack || '') ? loc.rack : `Kệ ${loc.rack || i + 1}`,
    occupied: Number(occupancy[loc.locationId] || 0) > 0,
    x: frame.left + (horizontal ? i * width : 0) + gapX,
    y: frame.top + (horizontal ? 0 : i * height) + gapY,
    width: width - gapX * 2,
    height: height - gapY * 2,
  }));
}
