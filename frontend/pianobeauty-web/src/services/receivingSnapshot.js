import {
  floorCategory,
  isOpenFloorStorage,
  openFloorZoneName,
} from '../utils/warehouseFloorPlan.js';

const identity = (value) => {
  const text = String(value ?? '')
    .trim()
    .toUpperCase();
  return ['', '—', '-', 'CHƯA CÓ'].includes(text) ? '' : text;
};

const findReceivedItem = (items, instrument) => {
  const instrumentId = identity(instrument.instrumentId);
  const accessoryId = identity(instrument.accessoryId);
  const inventoryNumber = identity(instrument.inventoryNumber || instrument.accessoryCode);
  const serialNumber = identity(instrument.serialNumber);
  // IDs and inventory numbers remain usable when the receipt had no serial
  // and the warehouse generated one when materialising the instrument.
  return (
    items.find((item) => instrumentId && identity(item.instrumentId) === instrumentId) ||
    items.find((item) => accessoryId && identity(item.accessoryId) === accessoryId) ||
    items.find((item) => inventoryNumber && identity(item.inventoryNumber) === inventoryNumber) ||
    items.find(
      (item) => serialNumber && identity(item.serialNo || item.serialNumber) === serialNumber,
    )
  );
};

export const getReceivingCondition = (instrument, receiptItems = [], invoiceItems = []) => {
  const received = findReceivedItem(receiptItems, instrument);
  const invoiced = findReceivedItem(invoiceItems, instrument);
  // A receiving record describes the goods at completion, not their current
  // lifecycle state after repairs, reclassification or liquidation.
  return received?.condition || invoiced?.condition || 'Chưa ghi nhận';
};

export const getReceivingLocation = (instrument, receiptItems = [], invoiceItems = []) => {
  const received = findReceivedItem(receiptItems, instrument);
  const invoiced = findReceivedItem(invoiceItems, instrument);
  const source = received?.locationId != null ? received : invoiced;
  return {
    locationId: source?.locationId ?? null,
    locationLabelAtReceiving: source?.locationLabelAtReceiving || '',
  };
};

export const formatReceivingLocation = (item, locations = []) => {
  if (item.locationLabelAtReceiving) {
    const zone = item.locationLabelAtReceiving.split('›')[0].trim();
    const category =
      item.category === 'ACCESSORY' || item.accessoryId ? 'ACCESSORY' : floorCategory({ zone });
    return isOpenFloorStorage(category)
      ? openFloorZoneName({ zone }, category)
      : item.locationLabelAtReceiving;
  }
  if (item.locationId == null) {
    return 'Chưa ghi nhận';
  }
  const loc = locations.find((entry) => Number(entry.locationId) === Number(item.locationId));
  if (!loc) {
    return `Vị trí #${item.locationId}`;
  }
  const category =
    item.category === 'ACCESSORY' || item.accessoryId ? 'ACCESSORY' : floorCategory(loc);
  if (isOpenFloorStorage(category)) {
    return openFloorZoneName(loc, category);
  }
  return `${loc.zone || 'Kho'} › ${loc.aisle || 'Dãy chung'} › ${loc.rack ? 'Ô ' + loc.rack : loc.locationName || loc.locationCode || 'Ô 01'}`;
};

export const snapshotReceivingLocation = (item, locations = []) => ({
  ...item,
  locationLabelAtReceiving: formatReceivingLocation(item, locations),
  ...(Array.isArray(item.boxes)
    ? { boxes: item.boxes.map((box) => snapshotReceivingLocation(box, locations)) }
    : {}),
});
