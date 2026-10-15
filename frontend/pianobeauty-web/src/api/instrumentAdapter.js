const statusLabels = {
  PendingDisposal: 'CHỜ THANH LÝ',
  PendingInspection: 'CHỜ KIỂM ĐỊNH',
  Available: 'CÓ SẴN',
  'Có sẵn': 'CÓ SẴN',
  Reserved: 'CHỜ XUẤT',
  'Chờ xuất': 'CHỜ XUẤT',
  Dispatching: 'ĐANG XUẤT',
  'Đang xuất': 'ĐANG XUẤT',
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

const normalizedStatusLabels = Object.fromEntries(
  Object.entries(statusLabels).map(([status, label]) => [status.toLowerCase(), label]),
);

export function toInstrumentView(item, catalogs) {
  const model = catalogs.models.find((entry) => entry.modelId === item.modelId);
  const brand = catalogs.brands.find((entry) => entry.brandId === model?.brandId);
  const location = catalogs.locations.find((entry) => entry.locationId === item.locationId);

  const statusStr = String(item.status || '').trim().toLowerCase();
  const condStr = String(item.condition || '').trim().toLowerCase();
  const isUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired', 'đã sửa chữa'].includes(condStr);
  const isAvailable = ['available', 'có sẵn', ''].includes(statusStr);
  const isRepaired = ['repaired', 'đã sửa chữa'].includes(statusStr)
    || (isAvailable && ['repaired', 'đã sửa chữa'].includes(condStr));
  const isUnderRepair = ['under-repair', 'in-repair', 'đang sửa chữa'].includes(statusStr);

  const isUnrepairable = condStr === 'unrepairable' || condStr === 'không thể sửa chữa';

  let displayStatus = normalizedStatusLabels[statusStr] || item.status;
  if (isRepaired) {
    displayStatus = 'ĐÃ SỬA CHỮA';
  } else if (isUnderRepair) {
    displayStatus = 'ĐANG SỬA CHỮA';
  } else if (isUsed && (statusStr === 'available' || statusStr === 'có sẵn' || !statusStr)) {
    displayStatus = 'CHỜ SỬA CHỮA';
  }

  let displayCondition = item.condition;
  if (isUnrepairable) {
    displayCondition = 'Không thể sửa chữa';
  } else if (item.condition === 'New' || condStr === 'mới') {
    displayCondition = 'Tốt';
  } else if (isUsed) {
    displayCondition = 'Trung bình';
  }

  return {
    id: item.inventoryNumber,
    instrumentId: item.instrumentId,
    name: [brand?.brandName, model?.modelName].filter(Boolean).join(' ') || item.inventoryNumber,
    brand: brand?.brandName || '',
    brandId: brand?.brandId,
    model: model?.modelName || '',
    modelId: item.modelId,
    instrumentTypeId: item.instrumentTypeId,
    serial: item.serialNumber || '',
    condition: displayCondition,
    status: displayStatus,
    sellingPrice: item.sellingPrice,
    location: location?.locationCode || '',
    locationId: item.locationId,
    warehouseId: item.warehouseId,
    updatedAt: new Date(item.updatedAt).toLocaleDateString('vi-VN'),
    raw: item,
  };
}
