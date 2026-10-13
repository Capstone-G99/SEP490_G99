const statusLabels = {
  Available: 'CÓ SẴN',
  'Có sẵn': 'CÓ SẴN',
  Reserved: 'CHỜ XUẤT',
  'Chờ xuất': 'CHỜ XUẤT',
  'Out-for-repair': 'CHỜ SỬA CHỮA',
  'Chờ sửa chữa': 'CHỜ SỬA CHỮA',
  'Chưa sửa chữa': 'CHỜ SỬA CHỮA',
  'CHƯA SỬA CHỮA': 'CHỜ SỬA CHỮA',
  'Under-repair': 'ĐANG SỬA CHỮA',
  'In-repair': 'ĐANG SỬA CHỮA',
  'Đang sửa chữa': 'ĐANG SỬA CHỮA',
  'ĐANG SỬA CHỮA': 'ĐANG SỬA CHỮA',
  Repaired: 'ĐÃ SỬA CHỮA',
  'Đã sửa chữa': 'ĐÃ SỬA CHỮA',
  'ĐÃ SỬA CHỮA': 'ĐÃ SỬA CHỮA',
  Sold: 'ĐÃ BÁN',
  Scrapped: 'ĐÃ THANH LÝ',
  Lost: 'BỊ MẤT',
  'Bị mất': 'BỊ MẤT',
};

export function toInstrumentView(item, catalogs) {
  const model = catalogs.models.find((entry) => entry.modelId === item.modelId);
  const brand = catalogs.brands.find((entry) => entry.brandId === model?.brandId);
  const location = catalogs.locations.find((entry) => entry.locationId === item.locationId);

  const statusStr = String(item.status || '').trim().toLowerCase();
  const condStr = String(item.condition || '').trim().toLowerCase();
  const isUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired'].includes(condStr);
  const isRepaired = statusStr === 'repaired' || statusStr === 'đã sửa chữa' || condStr === 'repaired';
  const isUnderRepair = ['under-repair', 'in-repair', 'đang sửa chữa'].includes(statusStr);

  let displayStatus = statusLabels[item.status] || item.status;
  if (isRepaired) {
    displayStatus = 'ĐÃ SỬA CHỮA';
  } else if (isUnderRepair) {
    displayStatus = 'ĐANG SỬA CHỮA';
  } else if (isUsed && (statusStr === 'available' || statusStr === 'có sẵn' || !statusStr)) {
    displayStatus = 'CHỜ SỬA CHỮA';
  }

  return {
    id: item.inventoryNumber,
    instrumentId: item.instrumentId,
    name: [brand?.brandName, model?.modelName].filter(Boolean).join(' ') || item.inventoryNumber,
    brand: brand?.brandName || '',
    model: model?.modelName || '',
    modelId: item.modelId,
    instrumentTypeId: item.instrumentTypeId,
    serial: item.serialNumber || '',
    condition: item.condition === 'New' ? 'Tốt' : (isUsed ? 'Trung bình' : item.condition),
    status: displayStatus,
    location: location?.locationCode || '',
    locationId: item.locationId,
    warehouseId: item.warehouseId,
    updatedAt: new Date(item.updatedAt).toLocaleDateString('vi-VN'),
    raw: item,
  };
}
