const statusLabels = {
  Available: 'CÓ SẴN',
  'Có sẵn': 'CÓ SẴN',
  Reserved: 'CHỜ XUẤT',
  'Chờ xuất': 'CHỜ XUẤT',
  'Out-for-repair': 'CHỜ SỬA CHỮA',
  'Chờ sửa chữa': 'CHỜ SỬA CHỮA',
  'Chưa sửa chữa': 'CHỜ SỬA CHỮA',
  'CHƯA SỬA CHỮA': 'CHỜ SỬA CHỮA',
  Sold: 'ĐÃ BÁN',
  Scrapped: 'ĐÃ THANH LÝ',
  Lost: 'BỊ MẤT',
  'Bị mất': 'BỊ MẤT',
};

export function toInstrumentView(item, catalogs) {
  const model = catalogs.models.find((entry) => entry.modelId === item.modelId);
  const brand = catalogs.brands.find((entry) => entry.brandId === model?.brandId);
  const location = catalogs.locations.find((entry) => entry.locationId === item.locationId);
  const isUnrepairedUsed = (item.condition?.toLowerCase() === 'used' || item.condition === 'Cũ' || item.condition === 'Đã qua sử dụng') && (item.status === 'Available' || item.status === 'Có sẵn' || !item.status);
  const displayStatus = isUnrepairedUsed ? 'CHỜ SỬA CHỮA' : (statusLabels[item.status] || item.status);
  return {
    id: item.inventoryNumber,
    instrumentId: item.instrumentId,
    name: [brand?.brandName, model?.modelName].filter(Boolean).join(' ') || item.inventoryNumber,
    brand: brand?.brandName || '',
    model: model?.modelName || '',
    modelId: item.modelId,
    instrumentTypeId: item.instrumentTypeId,
    serial: item.serialNumber || '',
    condition: item.condition === 'New' ? 'Tốt' : item.condition === 'Used' ? 'Trung bình' : item.condition,
    status: displayStatus,
    location: location?.locationCode || '',
    locationId: item.locationId,
    warehouseId: item.warehouseId,
    updatedAt: new Date(item.updatedAt).toLocaleDateString('vi-VN'),
    raw: item,
  };
}
