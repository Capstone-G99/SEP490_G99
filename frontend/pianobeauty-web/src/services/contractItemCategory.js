export const detectItemCategory = (item) => {
  if (!item) {
    return 'PIANO';
  }
  const explicitCategory = String(item.category || item.itemCategory || item.itemType || '')
    .trim()
    .toUpperCase();
  if (
    item.isSparePart === true ||
    item.sparePartId != null ||
    explicitCategory === 'SPARE_PART' ||
    explicitCategory === 'LINH_KIEN' ||
    explicitCategory === 'COMPONENT' ||
    item.isAccessory === true ||
    item.accessoryId != null ||
    explicitCategory === 'ACCESSORY' ||
    explicitCategory === 'PHU_KIEN'
  ) {
    return 'ACCESSORY';
  }
  if (explicitCategory === 'PIANO' || explicitCategory === 'INSTRUMENT') {
    return 'PIANO';
  }

  const name = [
    item.usedInstrument,
    item.name,
    item.itemDescription,
    item.partName,
    item.partCategory,
    item.category,
  ]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();
  const maker = String(item.maker || item.brand || '').trim();
  const model = String(item.modelNo || item.model || '').trim();
  const serial = String(item.serialNo || item.serial || '').trim();
  const qty = Number(item.quantity || item.qty || 1);

  const isAccessoryKeyword =
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|METRONOME|MÁY ĐẬP NHỊP|CASTER|CHÉN KÊ|PEDAL|PHỤ KIỆN|ACCESSORY|STOOL|CHAIR|STAND|HEADPHONE|ADAPTER/i.test(
      name,
    ) ||
    /BENCH|GHẾ|COVER|KHĂN PHỦ|HEATER|ỐNG SẤY|PHỤ KIỆN/i.test(model) ||
    /BENCH|GHẾ/i.test(maker);

  const isSparePartKeyword =
    /HAMMER|BÚA|STRING|DÂY ĐÀN|ACTION|TUNING PIN|CHỐT PIN|TRỤC PIN|DAMPER|FELT|NỈ|KEYTOP|PHÍM ĐÀN|FLANGE|SPRING|LÒ XO|LINH KIỆN|SPARE PART|PHỤ TÙNG|COMPONENT/i.test(
      name,
    ) || /HAMMER|STRING|ACTION|TUNING PIN|DAMPER|FELT|LINH KIỆN|PHỤ TÙNG/i.test(model);

  const hasNoMaker = !maker || maker === '—' || maker === '-' || maker.toUpperCase() === 'UNKNOWN';
  const hasNoModel = !model || model === '—' || model === '-' || model.toUpperCase() === 'STANDARD';
  const hasNoSerial = !serial || serial === '—' || serial === '-';
  const isGenericBulk = hasNoMaker && hasNoModel && hasNoSerial && qty > 1;

  if (isSparePartKeyword || isAccessoryKeyword || isGenericBulk) {
    return 'ACCESSORY';
  }
  return 'PIANO';
};
