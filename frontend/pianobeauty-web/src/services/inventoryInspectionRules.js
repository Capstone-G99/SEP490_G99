export const hasInspectionQuantity = (value) =>
  value !== null &&
  value !== undefined &&
  String(value).trim() !== '' &&
  Number.isFinite(Number(value)) &&
  Number(value) >= 0;

export const getExpectedQuantity = (item) => item.expectedQuantity ?? item.stockQuantity ?? 1;

export function isInspectionResultValid(result, expectedQuantity, accessory = false) {
  if (!hasInspectionQuantity(result?.actualQuantity) || !hasInspectionQuantity(expectedQuantity)) {
    return false;
  }
  if (accessory && !['good', 'shortage', 'surplus'].includes(result.status)) {
    return false;
  }
  const actual = Number(result.actualQuantity),
    expected = Number(expectedQuantity);
  switch (result.status) {
    case 'good':
      return actual === expected;
    case 'lost':
      return actual === 0;
    case 'shortage':
      return (accessory || actual > 0) && actual < expected;
    case 'surplus':
      return actual > expected;
    case 'damaged':
    case 'damaged_box':
      return actual > 0;
    default:
      return false;
  }
}

export function changeInspectionStatus(current, status, expectedQuantity, accessory = false) {
  if (accessory && !['', 'good', 'shortage', 'surplus'].includes(status)) {
    return current;
  }
  const next = { ...current, status, actualQuantity: current.actualQuantity ?? '' };
  if (status === 'lost') {
    next.actualQuantity = 0;
  } else if (status === 'good') {
    next.actualQuantity = hasInspectionQuantity(expectedQuantity) ? Number(expectedQuantity) : '';
  } else if (status === 'shortage' || status === 'surplus') {
    // Request a measured count instead of inventing the size of the discrepancy.
    if (!isInspectionResultValid(next, expectedQuantity, accessory)) {
      next.actualQuantity = '';
    }
  } else if (status === 'damaged' || status === 'damaged_box') {
    if (!hasInspectionQuantity(next.actualQuantity) || Number(next.actualQuantity) === 0) {
      next.actualQuantity =
        hasInspectionQuantity(expectedQuantity) && Number(expectedQuantity) > 0
          ? Number(expectedQuantity)
          : '';
    }
  }
  return next;
}

export function changeInspectionQuantity(current, quantity, expectedQuantity, accessory = false) {
  const actualQuantity = quantity === '' ? '' : Number(quantity);
  let status = '';
  if (hasInspectionQuantity(actualQuantity) && hasInspectionQuantity(expectedQuantity)) {
    const expected = Number(expectedQuantity);
    status =
      actualQuantity === expected
        ? 'good'
        : actualQuantity === 0 && !accessory
          ? 'lost'
          : actualQuantity < expected
            ? 'shortage'
            : 'surplus';
  }
  return { ...current, actualQuantity, status };
}

export function getInspectionUnit(item, catalog = []) {
  const master = catalog.find(
    (entry) => item.sparePartId != null && String(entry.sparePartId) === String(item.sparePartId),
  );
  return item.unit || item.rawItem?.unit || master?.unit || 'Chưa có đơn vị';
}

export function getInspectionInstrumentDetails(item) {
  const raw = item.rawItem || {};
  return {
    model:
      item.modelName ||
      item.model?.modelName ||
      raw.modelName ||
      raw.model?.modelName ||
      (typeof item.model === 'string' ? item.model : '') ||
      (typeof raw.model === 'string' ? raw.model : '') ||
      item.name?.split(' - ')[0] ||
      'Chưa có model',
    serial: item.serialNumber || raw.serialNumber || item.inventoryNumber || '—',
    maker:
      item.makerName ||
      item.brandName ||
      item.brand?.brandName ||
      (typeof item.brand === 'string' ? item.brand : '') ||
      raw.makerName ||
      raw.brandName ||
      raw.model?.brandName ||
      raw.model?.brand?.brandName ||
      (typeof raw.brand === 'string' ? raw.brand : raw.brand?.brandName) ||
      'Chưa có Maker',
  };
}

export function groupInspectionLocations(locations, masterLocations = []) {
  const zones = new Map();
  for (const loc of locations) {
    const master =
      masterLocations.find((entry) => String(entry.locationId) === String(loc.locationId)) || {};
    const firstItem = [
      ...(loc.instrumentItems || []),
      ...(loc.accessoryItems || []),
      ...(loc.containerItems || []),
    ][0];
    const zone = loc.zone || master.zone || firstItem?.zone || 'Chưa có khu vực';
    const aisle = loc.aisle || firstItem?.aisle || master.aisle || 'Dãy chưa xác định';
    if (!zones.has(zone)) {
      zones.set(zone, new Map());
    }
    if (!zones.get(zone).has(aisle)) {
      zones.get(zone).set(aisle, []);
    }
    const rack = loc.rack || master.rack;
    const prefix = loc.locationType === 'SPARE_PART' ? 'Kệ' : 'Ô';
    const name = loc.locationName || master.locationName;
    const label = rack
      ? /^(ô|kệ)\s/i.test(rack)
        ? rack
        : `${prefix} ${rack}`
      : name && name !== loc.locationCode
        ? name
        : `${prefix} chưa có tên`;
    zones
      .get(zone)
      .get(aisle)
      .push({ ...loc, positionLabel: label });
  }
  const compare = (a, b) => a.localeCompare(b, 'vi', { numeric: true });
  return [...zones]
    .sort(([a], [b]) => compare(a, b))
    .map(([zone, aisles]) => ({
      zone,
      aisles: [...aisles]
        .sort(([a], [b]) => compare(a, b))
        .map(([aisle, items]) => ({
          aisle,
          locations: items.sort((a, b) => compare(a.positionLabel, b.positionLabel)),
        })),
    }));
}
