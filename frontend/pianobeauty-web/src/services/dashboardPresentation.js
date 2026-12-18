export function statisticsInstrumentName(item, model, brand) {
  let modelName = String(model?.modelName || item.modelName || '').trim();
  const serial = String(item.serialNumber || '').trim();
  if (serial) {
    // Imported model names can end in "<serial> <quantity>". Remove only the
    // quantity after this instrument's exact serial, preserving model numbers.
    const escapedSerial = serial.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    modelName = modelName.replace(
      new RegExp(`(^|\\s)(${escapedSerial})\\s+\\d+\\s*$`, 'i'),
      '$1$2',
    );
  }
  return (
    [brand?.brandName || item.brandName, modelName].filter(Boolean).join(' ') ||
    item.serialNumber ||
    'Nhạc cụ chưa có tên'
  );
}
