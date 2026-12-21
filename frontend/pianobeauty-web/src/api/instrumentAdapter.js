import warehouseTransferService from '../services/warehouseTransferService';
import { REPAIR_WORKSPACE_NAMES } from '../utils/storageLocations';
const statusLabels = {
  PendingDisposal: 'CHỜ THANH LÝ',
  PendingDisposalTransfer: 'CHỜ ĐIỀU CHUYỂN THANH LÝ',
  'Chờ điều chuyển thanh lý': 'CHỜ ĐIỀU CHUYỂN THANH LÝ',
  'CHỜ ĐIỀU CHUYỂN THANH LÝ': 'CHỜ ĐIỀU CHUYỂN THANH LÝ',
  PendingInspection: 'CHỜ KIỂM ĐỊNH',
  PendingStorage: 'CHỜ STAFF CẤT HÀNG',
  AwaitingRestock: 'CHỜ XẾP LẠI KHO',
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
  Sold: 'ĐÃ XUẤT',
  Scrapped: 'ĐÃ THANH LÝ',
  Lost: 'KHÔNG TÌM THẤY',
  'Bị mất': 'KHÔNG TÌM THẤY',
};

const normalizedStatusLabels = Object.fromEntries(
  Object.entries(statusLabels).map(([status, label]) => [status.toLowerCase(), label]),
);

export function getInstrumentStatusLabel(status, { sentenceCase = false } = {}) {
  const label =
    normalizedStatusLabels[
      String(status || '')
        .trim()
        .toLowerCase()
    ];
  if (!label) {
    return status;
  }
  return sentenceCase ? label.charAt(0) + label.slice(1).toLocaleLowerCase('vi-VN') : label;
}

export function toInstrumentView(item, catalogs) {
  const model = catalogs.models.find((entry) => entry.modelId === item.modelId);
  const brand = catalogs.brands.find((entry) => entry.brandId === model?.brandId);
  const location = catalogs.locations.find((entry) => entry.locationId === item.locationId);
  const locationCode = location?.locationCode || item.locationCode || '';
  const workspaceName = REPAIR_WORKSPACE_NAMES[locationCode];
  const locationName = location?.locationName || item.locationName || workspaceName || '';

  const statusStr = String(item.status || '')
    .trim()
    .toLowerCase();
  const condStr = String(item.condition || '')
    .trim()
    .toLowerCase();
  const isUsed = ['used', 'cũ', 'đã qua sử dụng', 'đàn cũ', 'repaired', 'đã sửa chữa'].includes(
    condStr,
  );
  const isAvailable = ['available', 'có sẵn', ''].includes(statusStr);
  const isRepaired =
    ['repaired', 'đã sửa chữa'].includes(statusStr) ||
    (isAvailable && ['repaired', 'đã sửa chữa'].includes(condStr));
  const isUnderRepair = ['under-repair', 'in-repair', 'đang sửa chữa'].includes(statusStr);

  const isUnrepairable = condStr === 'unrepairable' || condStr === 'không thể sửa chữa';

  let displayStatus = getInstrumentStatusLabel(item.status);
  if (isRepaired) {
    displayStatus = 'ĐÃ SỬA CHỮA';
  } else if (isUnderRepair) {
    displayStatus = 'ĐANG SỬA CHỮA';
  } else if (isUsed && (statusStr === 'available' || statusStr === 'có sẵn' || !statusStr)) {
    displayStatus = 'CHỜ SỬA CHỮA';
  }

  const isAlreadyAtLiquidation =
    Number(item.locationId) === 21 ||
    String(location?.locationCode || '').startsWith('TL') ||
    String(location?.locationName || '')
      .toLowerCase()
      .includes('thanh lý') ||
    String(location?.zone || '')
      .toLowerCase()
      .includes('thanh lý');

  const pendingTransfer =
    !isAlreadyAtLiquidation &&
    (warehouseTransferService.getPendingTaskForInstrument?.(item.instrumentId) ||
      warehouseTransferService.getPendingTaskForInstrument?.(item.id) ||
      warehouseTransferService.getPendingTaskForInstrument?.(item.inventoryNumber) ||
      warehouseTransferService.getPendingTaskForInstrument?.(item.serialNumber));

  if (pendingTransfer) {
    displayStatus = 'CHỜ ĐIỀU CHUYỂN THANH LÝ';
  } else if (isUnrepairable) {
    if (
      isAvailable ||
      !statusStr ||
      statusStr === 'pendingdisposal' ||
      statusStr === 'chờ thanh lý' ||
      isAlreadyAtLiquidation
    ) {
      displayStatus = 'CHỜ THANH LÝ';
    }
  }

  let displayCondition = item.condition;
  if (isUnrepairable || pendingTransfer) {
    displayCondition = 'Không thể sửa chữa';
  } else if (item.condition === 'New' || condStr === 'mới') {
    displayCondition = 'Tốt';
  } else if (isUsed) {
    displayCondition = 'Trung bình';
  }

  const notes = String(item.notes || '');
  const contractMatch =
    notes.match(/(?:contract|hợp đồng|hd)[\s:#_-]+([A-Za-z0-9_-]+)/i) ||
    notes.match(/Invoice:\s*([A-Za-z0-9_-]+)/i) ||
    notes.match(/REC-([A-Za-z0-9_-]+)/i);
  const contractNo = contractMatch ? contractMatch[1] : item.contractNo || item.contract_no || '';

  return {
    id: item.inventoryNumber,
    contractNo: contractNo || '',
    instrumentId: item.instrumentId,
    name: [brand?.brandName, model?.modelName].filter(Boolean).join(' ') || item.inventoryNumber,
    brand: brand?.brandName || '',
    brandId: brand?.brandId,
    model: model?.modelName || '',
    modelId: item.modelId,
    instrumentTypeId: item.instrumentTypeId,
    serial: item.serialNumber || '',
    condition: displayCondition,
    status: item.locationUnconfirmedByAudit ? statusLabels.Lost : displayStatus,
    sellingPrice: item.sellingPrice,
    location: location?.rack
      ? String(location.rack).startsWith('Ô')
        ? location.rack
        : 'Ô ' + location.rack
      : locationName || locationCode,
    locationCode,
    locationName,
    isRepairWorkspace: Boolean(workspaceName),
    locationObj: location || null,
    locationId: item.locationId,
    warehouseId: item.warehouseId,
    updatedAt: new Date(item.updatedAt).toLocaleString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
    raw: {
      ...item,
      status: pendingTransfer ? 'PendingDisposalTransfer' : item.status,
    },
  };
}
