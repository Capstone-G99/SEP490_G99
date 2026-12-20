import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import {
  Truck,
  Phone,
  MapPin,
  FileText,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  X,
  Plus,
  Trash2,
  Clock,
  ShieldAlert,
  RotateCcw,
  ClipboardCheck,
  PackageCheck,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  CreditCard,
  Edit3,
  ExternalLink,
  Check,
  Sparkles,
} from 'lucide-react';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import {
  businessGet,
  businessPost,
  businessPut,
  businessError,
  businessDate,
  conditionLabel,
  inventoryStatusLabel,
  money,
} from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import {
  isEmptyInstrumentLocation,
  isLiquidationStorageLocation,
  storageLocationLabel,
} from '../../utils/storageLocations';
import userService from '../../api/userService';
import sparePartService from '../../api/sparePartService';
import repairOutboundService from '../../api/repairOutboundService';
import repairService from '../../api/repairService';
import orderHandoverService from '../../api/orderHandoverService';
import outboundOrderService from '../../api/outboundOrderService';
import { downloadDispatchInvoice } from '../../api/dispatchInvoiceService';
import {
  buildDispatchReceiptWorkbook,
  serializeDispatchReceipt,
} from '../../services/dispatchReceiptExcel';
import { notificationService } from '../../services/notificationService';
import { getCurrentUser } from '../../api/authStorage';
import modal from '../../services/modalService';
import MobileSelect from '../../components/common/MobileSelect';
import { getDeliveryMapUrl } from '../../utils/deliveryAddress';
import {
  attachedInstrumentIdFromAccessory,
  groupDispatchAccessories,
} from '../../utils/dispatchAccessoryDisplay';
import { onSiteRepairRequests, onSiteRepairResultLabel } from '../../utils/onSiteRepairHistory';
import { WarrantyOrderSection } from '../../components/repairs/WarrantyWorkflow';
import './Business.css';
import './DispatchOrders.css';

const deliveryLabels = {
  PendingDispatch: 'Chờ xuất',
  Delivering: 'Đang giao',
  Returning: 'Đang hoàn hàng',
  Delivered: 'Đã giao',
  Returned: 'Hoàn hàng',
};
const MOBILE_FILTER_VIEWPORT = '(max-width: 760px)';
const deliveryFilterOptions = [
  { value: '', label: 'Tất cả' },
  ...Object.entries(deliveryLabels).map(([value, label]) => ({ value, label })),
];
const outboundLabels = {
  PendingDispatch: 'Chờ xuất',
  Dispatched: 'Đã xuất',
  Returning: 'Đang hoàn hàng',
  Completed: 'Hoàn thành',
  Failed: 'Thất bại',
  Returned: 'Đã hoàn hàng',
};

function OrderCompletionCountdown({ deadline, blockedReason, completed }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const deadlineTime = new Date(deadline).getTime();
  if (!Number.isFinite(deadlineTime)) {
    return null;
  }
  const seconds = Math.max(0, Math.ceil((deadlineTime - now) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return (
    <div
      className={`dispatch-alert-note ${blockedReason ? 'warning' : 'info'}`}
      style={{ marginTop: '14px', alignItems: 'flex-start' }}
    >
      <Clock
        size={17}
        style={{ flexShrink: 0, marginTop: '2px' }}
      />
      <div>
        <strong>
          {seconds > 0
            ? `Có thể hoàn hàng trong: ${days} ngày ${hours} giờ ${minutes} phút ${seconds % 60} giây`
            : 'Đã hết thời hạn hoàn hàng 7 ngày'}
        </strong>
      </div>
    </div>
  );
}

// 1. Modal thông tin giao nhận hàng trước khi chuyển sang Đang giao
function DeliveryInfoModal({ isOpen, onClose, onSubmit, initialData, exportMode = false }) {
  const [carrierName, setCarrierName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [taxOrCccd, setTaxOrCccd] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCarrierName(initialData?.carrierName || 'Nhân viên giao nhận');
      setRecipientName(initialData?.recipientName || '');
      setRecipientPhone(initialData?.recipientPhone || '');
      setRecipientAddress(initialData?.recipientAddress || '');
      setTaxOrCccd(initialData?.taxOrCccd || '');
      setCompanyName(initialData?.companyName || '');
      setRecipientEmail(initialData?.recipientEmail || '');
      setDeliveryNotes(initialData?.deliveryNotes || '');
      setError('');
    }
  }, [isOpen, initialData]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      setError('Họ tên người mua là bắt buộc.');
      return;
    }
    if (!recipientPhone.trim()) {
      setError('Số điện thoại người mua là bắt buộc.');
      return;
    }
    if (!recipientAddress.trim()) {
      setError('Địa chỉ người mua là bắt buộc.');
      return;
    }
    onSubmit({
      carrierName: carrierName.trim() || 'Nhân viên giao nhận',
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      recipientAddress: recipientAddress.trim(),
      taxOrCccd: taxOrCccd.trim(),
      companyName: companyName.trim(),
      recipientEmail: recipientEmail.trim(),
      deliveryNotes: deliveryNotes.trim(),
      ...(recipientAddress.trim() !== (initialData?.recipientAddress || '').trim()
        ? { latitude: null, longitude: null, geocodedAddress: null, addressDetails: null }
        : {}),
    });
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal dispatch-delivery-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <Truck size={20} /> {exportMode ? 'Xác nhận thông tin xuất hàng' : 'Thông tin giao hàng'}
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            aria-label="Đóng thông tin giao hàng"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Vui lòng kiểm tra thông tin khách hàng và giao hàng trước khi cập nhật đơn sang <strong>Đang giao</strong>.
            </p>
            {error && (
              <div className="dispatch-form-error">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="dispatch-form-group">
              <label>Người giao hàng / Đơn vị giao hàng</label>
              <input
                type="text"
                placeholder="Ví dụ: Giao Hàng Nhanh / Viettel Post / Anh Tài (Kho)..."
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
              />
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Họ tên người mua <span className="req">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Họ và tên người nhận"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Số điện thoại <span className="req">*</span>
                </label>
                <input
                  type="tel"
                  required
                  placeholder="Ví dụ: 0912345678"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="dispatch-form-group">
              <label>Địa chỉ người mua <span className="req">*</span>
              </label>
              <textarea
                required
                rows={2}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
              />
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>MST / CCCD</label>
                <input
                  type="text"
                  placeholder="Mã số thuế hoặc số CCCD"
                  value={taxOrCccd}
                  onChange={(e) => setTaxOrCccd(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Tên Cty / Tên người mua</label>
                <input
                  type="text"
                  placeholder="Tên công ty hoặc doanh nghiệp"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Email</label>
                <input
                  type="email"
                  placeholder="nguoimua@example.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Ghi chú giao hàng</label>
                <input
                  type="text"
                  placeholder="Hẹn giờ giao, hướng dẫn nhận hàng..."
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
            >
              <CheckCircle2 size={16} /> {exportMode ? 'Xác nhận & Xuất hàng' : 'Lưu thông tin'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CustomerReceivedModal({ isOpen, onClose, onSubmit }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit();
      if (!saved) {
        setError('Chưa lưu được xác nhận. Vui lòng kiểm tra trạng thái đơn và thử lại.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <div
        className="dispatch-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <PackageCheck size={20} /> Xác nhận khách đã nhận hàng</h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">Xác nhận khách đã nhận hàng và bắt đầu thời hạn yêu cầu hoàn 7 ngày.</p>
            {error && <p className="dispatch-form-error">{error}</p>}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={saving}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              <CheckCircle2 size={16} /> {saving ? 'Đang lưu...' : 'Lưu & Xác nhận khách đã nhận'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const accessoriesAttachedToInstruments = (order, instrumentIds) => {
  const selectedIds = new Set(instrumentIds.map(Number));
  return (order.accessories || []).filter(
    (accessory) =>
      !accessory.returnedToStock &&
      Number(accessory.remainingReturnQuantity ?? accessory.quantity) > 0 &&
      selectedIds.has(attachedInstrumentIdFromAccessory(accessory)),
  );
};

// 1b. Modal Yêu cầu Hoàn hàng trực tiếp (Bước 1: Sale Staff yêu cầu, chưa chọn vị trí và tình trạng đàn)
function DirectReturnModal({ isOpen, onClose, onSubmit, order }) {
  const [selectedInstrumentIds, setSelectedInstrumentIds] = useState([]);
  const returnableItems = (order.items || []).filter(
    (item) => item.canReturn && !item.returnedToWarehouse,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reason, setReason] = useState(
    'Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp',
  );

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSelectedInstrumentIds([]);
      setReason('Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp');
    }
  }, [isOpen, order.dispatchOrderId]);

  if (!isOpen) {
    return null;
  }
  const selectedReturnItems = returnableItems.filter((item) =>
    selectedInstrumentIds.includes(item.instrumentId),
  );
  const selectedReturnAccessories = accessoriesAttachedToInstruments(order, selectedInstrumentIds);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !reason.trim() || !selectedInstrumentIds.length) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit({
        reason: reason.trim(),
        instrumentIds: selectedInstrumentIds,
      });
      if (saved) {
        onClose();
      } else {
        setError('Chưa lưu được yêu cầu hoàn hàng. Vui lòng thử lại.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };
  const close = () => {
    if (!saving) {
      onClose();
    }
  };

  return (
    <div className="dispatch-modal-backdrop">
      <div
        className="dispatch-modal dispatch-direct-return-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="direct-return-title"
      >
        <div className="dispatch-modal-header">
          <h3 id="direct-return-title">
            <RotateCcw size={20} /> Yêu cầu Hoàn hàng trực tiếp
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            disabled={saving}
            onClick={close}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p
              className="dispatch-modal-hint"
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                color: '#1e40af',
                padding: '10px 14px',
                borderRadius: '8px',
              }}
            >
              Chọn đúng serial khách trả. Kho chỉ nhận đàn đã chọn và đúng phụ kiện đã được gắn với cây đàn đó trong đơn xuất.
            </p>

            <fieldset
              className="dispatch-return-selection"
              disabled={saving}
            >
              <legend>Đàn khách trả <span className="req">*</span> · Đã chọn {selectedInstrumentIds.length}/{returnableItems.length}
              </legend>
              {returnableItems.map((item) => (
                <label
                  key={item.instrumentId}
                  className={`dispatch-return-selection-row ${selectedInstrumentIds.includes(item.instrumentId) ? 'selected' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedInstrumentIds.includes(item.instrumentId)}
                    onChange={(event) =>
                      setSelectedInstrumentIds((previous) =>
                        event.target.checked
                          ? [...previous, item.instrumentId]
                          : previous.filter((id) => id !== item.instrumentId),
                      )
                    }
                  />
                  <span>
                    <strong>{[item.brandName, item.modelName].filter(Boolean).join(' ')}</strong>
                    <small>Serial: {item.serialNumber || item.instrumentId}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {selectedInstrumentIds.length > 0 && (
              <div className="dispatch-return-selection-summary">
                <strong>Nhận về kho: {selectedInstrumentIds.length} đàn</strong>
                {selectedReturnItems.map((instrument) => {
                  const attached = selectedReturnAccessories.filter(
                    (accessory) =>
                      attachedInstrumentIdFromAccessory(accessory) ===
                      Number(instrument.instrumentId),
                  );
                  return (
                    <div
                      key={instrument.instrumentId}
                      className="dispatch-return-selection-product"
                    >
                      <strong>
                        {[instrument.brandName, instrument.modelName].filter(Boolean).join(' ')} · {instrument.serialNumber || instrument.instrumentId}
                      </strong>
                      {attached.length > 0 ? (
                        attached.map((accessory) => (
                          <span
                            key={`${instrument.instrumentId}-${accessory.orderHandoverItemId || accessory.accessoryId}`}
                          >
                      ↳ {accessory.accessoryName}: {Number(accessory.remainingReturnQuantity ?? accessory.quantity)} {accessory.unit || 'cái'}
                          </span>
                        ))
                      ) : (
                        <span>↳ Không có phụ kiện đi kèm</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="dispatch-form-group">
              <label htmlFor={`direct-return-reason-${order.dispatchOrderId}`}>Lý do hoàn hàng <span className="req">*</span>
              </label>
              <textarea
                id={`direct-return-reason-${order.dispatchOrderId}`}
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Nhập chi tiết lý do khách hàng yêu cầu hoàn trả đàn..."
              />
            </div>
          </div>
          {error && (
            <p
              role="alert"
              className="dispatch-form-error"
            >
              {error}
            </p>
          )}
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={close}
            >Hủy bỏ</button>
            <button
              type="submit"
              disabled={saving || !selectedInstrumentIds.length}
              className="dispatch-btn danger"
              style={{ minHeight: '38px', padding: '0 16px' }}
            >
              <RotateCcw size={16} /> {saving ? 'Đang lưu...' : 'Xác nhận Yêu cầu hoàn hàng'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export const isAccessoryReturnLocation = (location) => {
  if (location.isActive === false) {
    return false;
  }
  const type = String(location.locationType || '')
    .trim()
    .toUpperCase();
  if (type === 'ACCESSORY') {
    return true;
  }
  if (type !== 'INSTRUMENT') {
    return false;
  }
  const zone = String(location.zone || '')
    .trim()
    .toUpperCase();
  const description = String(location.description || '')
    .trim()
    .toUpperCase();
  const code = String(location.locationCode || '')
    .trim()
    .toUpperCase();
  const aisle = String(location.aisle || '')
    .trim()
    .toUpperCase();
  if (
    description.includes('[CAT:LIQUIDATION]') ||
    zone.includes('THANH') ||
    zone.includes('LIQUIDATION') ||
    description.includes('THANH LÝ') ||
    code.startsWith('TL-') ||
    (!location.rack && code.startsWith('TL'))
  ) {
    return false;
  }
  return (
    description.includes('[CAT:ACCESSORY]') ||
    zone.includes('PHỤ KIỆN') ||
    zone.includes('PHU KIEN') ||
    zone.includes('ACCESSORY') ||
    description.includes('PHỤ KIỆN') ||
    code.startsWith('PK-') ||
    (!location.rack && code.startsWith('PK')) ||
    aisle.includes('PHỤ KIỆN')
  );
};

const getReturnAccessories = (order, directReturn) => {
  const planned = directReturn?.accessoryItems;
  const received = new Set(
    (directReturn?.receivedAccessories || []).map((item) => Number(item.orderHandoverItemId)),
  );
  return (order.accessories || [])
    .filter(
      (item) =>
        item.quantity > 0 &&
        !item.returnedToStock &&
        (!Array.isArray(planned) ||
          planned.some(
            (row) => Number(row.orderHandoverItemId) === Number(item.orderHandoverItemId),
          )) &&
        (!Array.isArray(planned) || !received.has(Number(item.orderHandoverItemId))),
    )
    .map((item) => ({
      ...item,
      quantity: Array.isArray(planned)
        ? Number(
            planned.find(
              (row) => Number(row.orderHandoverItemId) === Number(item.orderHandoverItemId),
            ).quantity,
          )
        : item.quantity,
    }));
};

function ReceiveReturnIntoLiquidationModal({
  isOpen,
  onClose,
  onSubmit,
  locations = [],
  order,
  directReturn,
  accessoriesOnly = false,
  technicianUsers = [],
}) {
  const [locationId, setLocationId] = useState('');
  const [inspectionLocationId, setInspectionLocationId] = useState('');
  const [inspectionTechnicianId, setInspectionTechnicianId] = useState('');
  const [accessoryLocationIds, setAccessoryLocationIds] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [locationOptions, setLocationOptions] = useState([]);
  const [loadingLocations, setLoadingLocations] = useState(false);
  const accessories = getReturnAccessories(order, directReturn);
  const returnedItems = order.items.filter(
    (item) =>
      item.canReturn &&
      (!Array.isArray(directReturn?.instrumentIds) ||
        directReturn.instrumentIds.some((id) => String(id) === String(item.instrumentId))),
  );
  const accessoryLocations = locations.filter(isAccessoryReturnLocation);
  const emptyInstrumentLocations = useMemo(() => {
    const emptyIds = new Set(
      locationOptions
        .filter(
          (location) =>
            location.isActive !== false &&
            location.locationType === 'INSTRUMENT' &&
            location.instrumentCount != null &&
            Number(location.instrumentCount) === 0,
        )
        .map((location) => String(location.locationId)),
    );
    return locations.filter(
      (location) => location.isActive !== false && emptyIds.has(String(location.locationId)),
    );
  }, [locations, locationOptions]);
  const disposalLocations = useMemo(
    () =>
      emptyInstrumentLocations.filter((location) => {
        const zone = String(location.zone || '').toUpperCase();
        const description = String(location.description || '').toUpperCase();
        const code = String(location.locationCode || '').toUpperCase();
        const aisle = String(location.aisle || '').toUpperCase();
        return (
          location.isActive !== false &&
          location.locationType === 'INSTRUMENT' &&
          (description.includes('[CAT:LIQUIDATION]') ||
            zone.includes('THANH') ||
            zone.includes('LIQUIDATION') ||
            description.includes('THANH LÝ') ||
            code.startsWith('TL-') ||
            (!location.rack && code.startsWith('TL')) ||
            aisle.includes('THANH LÝ'))
        );
      }),
    [emptyInstrumentLocations],
  );
  const newItems = accessoriesOnly ? [] : returnedItems.filter((item) => item.condition === 'New');
  const needsDisposalLocation =
    !accessoriesOnly && returnedItems.some((item) => item.condition !== 'New');
  const inspectionLocations = emptyInstrumentLocations.filter(
    (location) =>
      location.isActive !== false &&
      location.locationType === 'INSTRUMENT' &&
      !disposalLocations.some((disposal) => disposal.locationId === location.locationId),
  );

  useEffect(() => {
    let active = true;
    if (isOpen) {
      setLocationId('');
      setInspectionLocationId('');
      setInspectionTechnicianId('');
      setAccessoryLocationIds({});
      setError('');
      setLocationOptions([]);
      if (!accessoriesOnly) {
        setLoadingLocations(true);
        warehouseLocationService
          .getOptions({ locationType: 'INSTRUMENT' })
          .then((data) => {
            if (active) {
              setLocationOptions(Array.isArray(data) ? data : data?.items || []);
            }
          })
          .catch((cause) => {
            if (active) {
              setError(businessError(cause));
            }
          })
          .finally(() => {
            if (active) {
              setLoadingLocations(false);
            }
          });
      } else {
        setLoadingLocations(false);
      }
    }
    return () => {
      active = false;
    };
  }, [isOpen, accessoriesOnly]);

  if (!isOpen) {
    return null;
  }
  const close = () => {
    if (!saving) {
      onClose();
    }
  };
  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving || loadingLocations) {
      return;
    }
    if (
      needsDisposalLocation &&
      !disposalLocations.some((location) => String(location.locationId) === locationId)
    ) {
      setError('Vui lòng chọn vị trí trong khu vực đàn thanh lý.');
      return;
    }
    if (
      newItems.length > 0 &&
      (!inspectionLocations.some(
        (location) => String(location.locationId) === inspectionLocationId,
      ) ||
        !technicianUsers.some((user) => String(user.userId || user.id) === inspectionTechnicianId))
    ) {
      setError('Chọn vị trí chờ kiểm tra và kỹ thuật viên kiểm tra đàn mới nhận hoàn.');
      return;
    }
    if (
      accessories.some(
        (item) =>
          !accessoryLocations.some(
            (location) =>
              String(location.locationId) === accessoryLocationIds[item.orderHandoverItemId],
          ),
      )
    ) {
      setError('Vui lòng chọn vị trí cất cho từng phụ kiện nhận hoàn.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit(
        accessoriesOnly ? null : Number(locationId),
        accessories.map((item) => ({
          orderHandoverItemId: item.orderHandoverItemId,
          locationId: Number(accessoryLocationIds[item.orderHandoverItemId]),
        })),
        accessoriesOnly,
        newItems.length
          ? {
              inspectionLocationId: Number(inspectionLocationId),
              returnInspectionTechnicianId: Number(inspectionTechnicianId),
            }
          : {},
      );
      if (saved) {
        onClose();
      } else {
        setError('Không thể nhận hàng vào kho. Vui lòng tải lại đơn và thử lại.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={close}
    >
      <div
        className="dispatch-modal dispatch-receive-return-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <PackageCheck size={20} /> {accessoriesOnly ? 'Nhập lại phụ kiện hoàn hàng' : 'Nhận đàn và phụ kiện hoàn hàng'}
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={close}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              {accessoriesOnly ? (
                'Đàn đã được nhận vào kho. Chọn vị trí cất để nhập bổ sung các phụ kiện chưa được cộng lại tồn kho.'
              ) : (
                <>
                  Xác nhận {returnedItems.length} đàn được chọn hoàn của đơn {order.orderCode} đã về
                  kho. Trong danh sách dưới đây, đàn mới chuyển thành đàn cũ, chờ KTV kiểm tra trước
                  khi nhập kho bán lại hoặc thanh lý; đàn cũ và đàn đã sửa chữa chuyển Chờ thanh lý
                  tại vị trí đã chọn.
                </>
              )}
            </p>
            {!accessoriesOnly && (
              <>
                <ul>
                  {returnedItems.map((item) => (
                    <li key={item.outboundOrderItemId}>
                      {item.brandName} {item.modelName} — Serial: {item.serialNumber || 'Chưa có'}
                    </li>
                  ))}
                </ul>
                {needsDisposalLocation && (
                  <div className="dispatch-form-group">
                    <label htmlFor={`return-location-${order.dispatchOrderId}`}>Vị trí xếp đàn trong khu thanh lý <span className="req">*</span>
                    </label>
                    <select
                      id={`return-location-${order.dispatchOrderId}`}
                      required
                      value={locationId}
                      onChange={(event) => setLocationId(event.target.value)}
                      disabled={saving || loadingLocations}
                    >
                      <option value="">
                        {loadingLocations ? 'Đang tải vị trí trống...' : '-- Chọn vị trí --'}
                      </option>
                      {disposalLocations.map((location) => (
                        <option
                          key={location.locationId}
                          value={location.locationId}
                        >
                          {storageLocationLabel(location)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {needsDisposalLocation && !loadingLocations && !disposalLocations.length && (
                  <p className="dispatch-form-error">Không còn vị trí trống trong khu thanh lý.</p>
                )}
                {newItems.length > 0 && (
                  <section>
                    <h4>Đàn mới nhận hoàn — chuyển đàn cũ, chờ kiểm tra</h4>
                    <ul>
                      {newItems.map((item) => (
                        <li key={item.instrumentId}>
                          {item.brandName} {item.modelName} — Serial: {item.serialNumber}
                        </li>
                      ))}
                    </ul>
                    <div className="dispatch-form-group">
                      <label>Vị trí cất đàn chờ kiểm tra <span className="req">*</span>
                      </label>
                      <select
                        required
                        disabled={saving || loadingLocations}
                        value={inspectionLocationId}
                        onChange={(event) => setInspectionLocationId(event.target.value)}
                      >
                        <option value="">
                          {loadingLocations
                            ? 'Đang tải vị trí trống...'
                            : '-- Chọn vị trí ngoài khu thanh lý --'}
                        </option>
                        {inspectionLocations.map((location) => (
                          <option
                            key={location.locationId}
                            value={location.locationId}
                          >
                            {storageLocationLabel(location)}
                          </option>
                        ))}
                      </select>
                      {!loadingLocations && !inspectionLocations.length && (
                        <p className="dispatch-form-error">Không còn vị trí trống ngoài khu thanh lý.</p>
                      )}
                    </div>
                    <div className="dispatch-form-group">
                      <label>Kỹ thuật viên kiểm tra <span className="req">*</span>
                      </label>
                      <select
                        required
                        disabled={saving}
                        value={inspectionTechnicianId}
                        onChange={(event) => setInspectionTechnicianId(event.target.value)}
                      >
                        <option value="">-- Chọn kỹ thuật viên --</option>
                        {technicianUsers.map((user) => (
                          <option
                            key={user.userId || user.id}
                            value={user.userId || user.id}
                          >
                            {user.fullName || user.username}
                          </option>
                        ))}
                      </select>
                    </div>
                  </section>
                )}
              </>
            )}
            {accessories.length > 0 && (
              <section>
                <h4>Phụ kiện nhận lại vào kho</h4>
                <p>Chỉ nhập phụ kiện đi kèm số đàn được chọn hoàn trong lần này.</p>
                {accessories.map((item) => (
                  <div
                    className="dispatch-form-group"
                    key={item.orderHandoverItemId}
                  >
                    <label htmlFor={`return-accessory-${item.orderHandoverItemId}`}>
                      {item.accessoryName} ({item.accessoryCode}) — {item.quantity} {item.unit} <span className="req">*</span>
                    </label>
                    <select
                      id={`return-accessory-${item.orderHandoverItemId}`}
                      required
                      disabled={saving}
                      value={accessoryLocationIds[item.orderHandoverItemId] || ''}
                      onChange={(event) => {
                        const selectedLocation = event.target.value;
                        setAccessoryLocationIds((previous) => ({
                          ...previous,
                          ...Object.fromEntries(
                            accessories
                              .filter((other) => other.accessoryId === item.accessoryId)
                              .map((other) => [other.orderHandoverItemId, selectedLocation]),
                          ),
                        }));
                      }}
                    >
                      <option value="">-- Chọn vị trí cất phụ kiện --</option>
                      {accessoryLocations.map((location) => (
                        <option
                          key={location.locationId}
                          value={location.locationId}
                        >
                          {storageLocationLabel(location)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                {!accessoryLocations.length && (
                  <p className="dispatch-form-error">Chưa có vị trí phụ kiện đang hoạt động trong kho.</p>
                )}
              </section>
            )}
            {error && <p className="dispatch-form-error">{error}</p>}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={close}
              disabled={saving}
            >Hủy</button>
            <button
              type="submit"
              className="dispatch-btn primary"
              disabled={
                saving ||
                loadingLocations ||
                (needsDisposalLocation && (!locationId || !disposalLocations.length)) ||
                (newItems.length > 0 && (!inspectionLocationId || !inspectionTechnicianId)) ||
                (accessoriesOnly && !accessories.length) ||
                accessories.some((item) => !accessoryLocationIds[item.orderHandoverItemId])
              }
            >
              <PackageCheck size={16} /> {saving
                ? 'Đang lưu...'
                : accessoriesOnly
                  ? 'Xác nhận nhập lại phụ kiện'
                  : 'Xác nhận nhận hàng hoàn'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 1d. Modal Kỹ thuật viên kiểm tra sản phẩm hoàn & Gửi báo cáo lên Owner (Bước 4)
export function ReturnInspectionReportModal(props) {
  return props.directReturn?.inspectionItemIds?.length ? (
    <NewReturnInspectionReportModal {...props} />
  ) : (
    <LegacyReturnInspectionReportModal {...props} />
  );
}

function NewReturnInspectionReportModal({
  isOpen,
  onClose,
  onSubmit,
  order,
  locations = [],
  directReturn,
}) {
  const [results, setResults] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen) {
      setResults({});
      setError('');
    }
  }, [isOpen]);
  if (!isOpen) {
    return null;
  }
  const items = order.items.filter((item) =>
    directReturn.inspectionItemIds.includes(item.instrumentId),
  );
  const isDisposal = (location) =>
    /THANH|LIQUIDATION/.test(
      `${location.zone || ''} ${location.description || ''}`.toUpperCase(),
    ) ||
    String(location.locationCode || '')
      .toUpperCase()
      .startsWith('TL');
  const update = (id, patch) =>
    setResults((previous) => ({ ...previous, [id]: { ...previous[id], ...patch } }));
  const submit = async (event) => {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (
      items.some(
        (item) =>
          !results[item.instrumentId]?.decision ||
          !results[item.instrumentId]?.locationId ||
          !results[item.instrumentId]?.notes?.trim(),
      )
    ) {
      setError('Vui lòng ghi đầy đủ kết luận, vị trí và ghi chú cho từng đàn.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit({
        inspectionResults: items.map((item) => ({
          instrumentId: item.instrumentId,
          decision: results[item.instrumentId].decision,
          locationId: Number(results[item.instrumentId].locationId),
          notes: results[item.instrumentId].notes.trim(),
        })),
      });
      if (saved) {
        onClose();
      } else {
        setError('Chưa lưu được kết quả kiểm tra. Vui lòng thử lại.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };
  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={() => !saving && onClose()}
    >
      <div
        className="dispatch-modal dispatch-receive-return-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>Kiểm tra đàn mới nhận hoàn</h3>
          <button
            type="button"
            className="dispatch-modal-close"
            disabled={saving}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="dispatch-modal-body">
            <p>Đàn đã chuyển thành đàn cũ. Kiểm tra từng serial trước khi cho phép bán lại hoặc chuyển thanh lý.</p>
            {items.map((item) => {
              const result = results[item.instrumentId] || {};
              return (
                <fieldset
                  className="dispatch-form-group"
                  key={item.instrumentId}
                >
                  <legend>
                    {item.brandName} {item.modelName} — Serial: {item.serialNumber}
                  </legend>
                  <label>Kết luận kiểm tra *</label>
                  <select
                    required
                    disabled={saving}
                    value={result.decision || ''}
                    onChange={(event) =>
                      update(item.instrumentId, { decision: event.target.value, locationId: '' })
                    }
                  >
                    <option value="">-- Chọn kết luận --</option>
                    <option value="Resale">Đạt — Nhập kho bán lại (Đàn cũ)</option>
                    <option value="Liquidation">Không đạt — Chờ thanh lý</option>
                  </select>
                  <label>Vị trí cất đàn *</label>
                  <select
                    required
                    disabled={saving || !result.decision}
                    value={result.locationId || ''}
                    onChange={(event) =>
                      update(item.instrumentId, { locationId: event.target.value })
                    }
                  >
                    <option value="">-- Chọn vị trí --</option>
                    {locations
                      .filter(
                        (location) =>
                          isEmptyInstrumentLocation(location) &&
                          !items.some(
                            (other) =>
                              other.instrumentId !== item.instrumentId &&
                              String(results[other.instrumentId]?.locationId) ===
                                String(location.locationId),
                          ) &&
                          (result.decision === 'Liquidation'
                            ? isDisposal(location)
                            : !isDisposal(location)),
                      )
                      .map((location) => (
                        <option
                          key={location.locationId}
                          value={location.locationId}
                        >
                          {storageLocationLabel(location)}
                        </option>
                      ))}
                  </select>
                  <label>Ghi chú kiểm tra *</label>
                  <textarea
                    required
                    rows={2}
                    disabled={saving}
                    value={result.notes || ''}
                    onChange={(event) => update(item.instrumentId, { notes: event.target.value })}
                  />
                </fieldset>
              );
            })}
            {error && (
              <p
                className="dispatch-form-error"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              disabled={saving}
              onClick={onClose}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              {saving ? 'Đang lưu...' : 'Xác nhận kết quả kiểm tra'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function LegacyReturnInspectionReportModal({
  isOpen,
  onClose,
  onSubmit,
  order,
  locations = [],
  directReturn,
}) {
  const [isProductMatched, setIsProductMatched] = useState(true);
  const [isRepairable, setIsRepairable] = useState(true);
  const [returnLocation, setReturnLocation] = useState('');
  const [notes, setNotes] = useState('');

  const item = order.items?.[0] || {};
  const purchasePrice = Number(item.purchasePrice || 0);
  const priorRepairCost = Number(item.priorRepairCost || 0);
  const newPurchasePrice = purchasePrice + priorRepairCost;

  const disposalLocations = useMemo(
    () =>
      locations.filter(
        (l) =>
          isEmptyInstrumentLocation(l) &&
          (String(l.zone || '') + String(l.locationName || '')).toLowerCase().includes('thanh lý'),
      ),
    [locations],
  );
  const storageLocations = useMemo(
    () =>
      locations.filter(
        (l) =>
          isEmptyInstrumentLocation(l) &&
          !(String(l.zone || '') + String(l.locationName || '')).toLowerCase().includes('thanh lý'),
      ),
    [locations],
  );

  useEffect(() => {
    if (isOpen) {
      setIsProductMatched(true);
      setIsRepairable(true);
      const defaultLoc = '';
      setReturnLocation(defaultLoc);
      setNotes('');
    }
  }, [isOpen, order]);

  // Tự động chuyển vị trí mặc định theo phương án
  useEffect(() => {
    if (!isProductMatched || !isRepairable) {
      if (disposalLocations.length > 0) {
        setReturnLocation(String(disposalLocations[0].locationId));
      }
    } else {
      if (storageLocations.some((l) => String(l.locationId) === String(item.fromLocationId))) {
        setReturnLocation(String(item.fromLocationId));
      } else if (storageLocations.length > 0) {
        setReturnLocation(String(storageLocations[0].locationId));
      }
    }
  }, [isProductMatched, isRepairable, disposalLocations, storageLocations, item.fromLocationId]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isProductMatched && !notes.trim()) {
      alert('Vui lòng nhập lý do sản phẩm không khớp để gửi báo cáo.');
      return;
    }
    onSubmit({
      isProductMatched,
      isRepairable: isProductMatched ? isRepairable : false,
      returnLocationId: returnLocation ? Number(returnLocation) : null,
      notes: notes.trim(),
      priorRepairCost,
      newPurchasePrice: isRepairable && isProductMatched ? newPurchasePrice : purchasePrice,
    });
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal"
        style={{ maxWidth: '650px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <ClipboardCheck size={20} /> Báo cáo Kiểm tra Sản phẩm hoàn
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {/* Thông tin sản phẩm cần đối soát */}
            <div
              style={{
                background: '#f8fafc',
                padding: '12px 16px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
                marginBottom: '14px',
              }}
            >
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>Thông tin đàn xuất đi ban đầu:</div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: '8px',
                  marginTop: '6px',
                  fontSize: '13px',
                }}
              >
                <div>Số Serial: <strong>{item.serialNumber || 'Chưa có serial'}</strong>
                </div>
                <div>Model: <strong>
                    {item.brandName} · {item.modelName}
                  </strong>
                </div>
                <div>Giá nhập gốc: <strong>{money(purchasePrice)}</strong>
                </div>
                <div>Chi phí sửa trước: <strong>{money(priorRepairCost)}</strong>
                </div>
              </div>
            </div>

            {/* Câu hỏi 1: Có đúng sản phẩm gửi đi không? */}
            <div className="dispatch-form-group">
              <label style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                1. Có đúng sản phẩm gửi đi không? <span className="req">*</span>
              </label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '10px',
                  marginTop: '6px',
                }}
              >
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: isProductMatched ? '2px solid #2563eb' : '1px solid #cbd5e1',
                    background: isProductMatched ? '#eff6ff' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="returnIsMatched"
                    checked={isProductMatched === true}
                    onChange={() => setIsProductMatched(true)}
                  />
                  <div>
                    <strong style={{ fontSize: '13px', color: '#1e40af' }}>Đúng sản phẩm gửi đi</strong>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Trùng khớp số serial và thông tin đàn</div>
                  </div>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: !isProductMatched ? '2px solid #dc2626' : '1px solid #cbd5e1',
                    background: !isProductMatched ? '#fef2f2' : '#fff',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="returnIsMatched"
                    checked={isProductMatched === false}
                    onChange={() => setIsProductMatched(false)}
                  />
                  <div>
                    <strong style={{ fontSize: '13px', color: '#991b1b' }}>KHÔNG đúng sản phẩm</strong>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Sai serial / không đúng đàn gửi đi</div>
                  </div>
                </label>
              </div>
            </div>

            {/* Nếu KHÔNG đúng sản phẩm -> Vứt vào khu vực thanh lý & Từ chối hoàn hàng */}
            {!isProductMatched && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fee2e2',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  margin: '12px 0',
                }}
              >
                <div
                  style={{
                    color: '#991b1b',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                  }}
                >
                  <AlertTriangle size={16} /> 1. Vứt vào khu vực thanh lý và gửi thông báo từ chối hoàn hàng
                </div>
                <div style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '4px' }}>
                  Đàn nhận về sai lệch sẽ được chuyển ngay vào khu vực thanh lý. Hệ thống sẽ thông báo tới Sale Staff để từ chối hoàn hàng cho khách hàng.
                </div>

                <div
                  className="dispatch-form-group"
                  style={{ marginTop: '10px', marginBottom: '0' }}
                >
                  <label>Vị trí khu vực thanh lý lưu giữ đàn:</label>
                  <select
                    value={returnLocation}
                    onChange={(e) => setReturnLocation(e.target.value)}
                  >
                    {locations
                      .filter((l) => l.isActive !== false)
                      .map((l) => (
                        <option
                          key={l.locationId}
                          value={l.locationId}
                        >
                          {storageLocationLabel(l)}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            )}

            {/* Nếu ĐÚNG sản phẩm -> Hỏi tiếp Câu hỏi 2: Có thể sửa hay không? */}
            {isProductMatched && (
              <>
                <div
                  className="dispatch-form-group"
                  style={{ marginTop: '14px' }}
                >
                  <label style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                    2. Đàn có thể sửa chữa hay không? <span className="req">*</span>
                  </label>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr',
                      gap: '10px',
                      marginTop: '6px',
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: isRepairable ? '2px solid #059669' : '1px solid #cbd5e1',
                        background: isRepairable ? '#f0fdf4' : '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="radio"
                        name="returnIsRepairable"
                        checked={isRepairable === true}
                        onChange={() => setIsRepairable(true)}
                      />
                      <div>
                        <strong style={{ fontSize: '13px', color: '#065f46' }}>Có thể sửa chữa</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Cất lại kho & cập nhật giá nhập mới</div>
                      </div>
                    </label>

                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: !isRepairable ? '2px solid #b45309' : '1px solid #cbd5e1',
                        background: !isRepairable ? '#fffbeb' : '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="radio"
                        name="returnIsRepairable"
                        checked={isRepairable === false}
                        onChange={() => setIsRepairable(false)}
                      />
                      <div>
                        <strong style={{ fontSize: '13px', color: '#92400e' }}>Không thể sửa chữa</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Đưa vào khu vực thanh lý</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Trường hợp 2A: Có thể sửa chữa -> Cất lại vào kho, giá nhập = Giá nhập + Giá sửa chữa trước đó */}
                {isRepairable && (
                  <div
                    style={{
                      background: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      margin: '12px 0',
                    }}
                  >
                    <div
                      style={{
                        color: '#166534',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                      }}
                    >
                      <CheckCircle2 size={16} /> 2. Cất lại vào kho và cập nhật giá nhập mới
                    </div>
                    <div style={{ fontSize: '13px', color: '#14532d', marginTop: '6px' }}>
                      Giá nhập mới: <strong>
                        {money(purchasePrice)} (Giá nhập) + {money(priorRepairCost)} (Giá sửa trước) = <span style={{ color: '#059669', fontSize: '14px' }}>
                          {money(newPurchasePrice)}
                        </span>
                      </strong>
                    </div>

                    <div
                      className="dispatch-form-group"
                      style={{ marginTop: '10px', marginBottom: '0' }}
                    >
                      <label>Vị trí cất lại vào kho <span className="req">*</span>
                      </label>
                      <select
                        required
                        value={returnLocation}
                        onChange={(e) => setReturnLocation(e.target.value)}
                      >
                        {locations
                          .filter((l) => l.isActive !== false)
                          .map((l) => (
                            <option
                              key={l.locationId}
                              value={l.locationId}
                            >
                              {storageLocationLabel(l)}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Trường hợp 2B: Không thể sửa chữa -> Cho vào khu vực thanh lý */}
                {!isRepairable && (
                  <div
                    style={{
                      background: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '8px',
                      padding: '12px 14px',
                      margin: '12px 0',
                    }}
                  >
                    <div
                      style={{
                        color: '#92400e',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        fontSize: '13px',
                      }}
                    >
                      <AlertTriangle size={16} /> 3. Cho vào khu vực thanh lý và gửi thông báo xác nhận hoàn hàng
                    </div>
                    <div style={{ fontSize: '12px', color: '#78350f', marginTop: '4px' }}>
                      Đàn không thể sửa chữa sẽ được lưu giữ tại khu vực thanh lý chờ rã xác hoặc xử lý.
                    </div>

                    <div
                      className="dispatch-form-group"
                      style={{ marginTop: '10px', marginBottom: '0' }}
                    >
                      <label>Vị trí khu vực thanh lý:</label>
                      <select
                        value={returnLocation}
                        onChange={(e) => setReturnLocation(e.target.value)}
                      >
                        {locations
                          .filter((l) => l.isActive !== false)
                          .map((l) => (
                            <option
                              key={l.locationId}
                              value={l.locationId}
                            >
                              {storageLocationLabel(l)}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            <div
              className="dispatch-form-group"
              style={{ marginTop: '10px' }}
            >
              <label>Ghi chú kết quả kiểm tra {!isProductMatched && <span className="req">*</span>}
              </label>
              <textarea
                required={!isProductMatched}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nhập ghi chú chi tiết kết quả kiểm tra đối soát đàn..."
              />
            </div>
          </div>

          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy bỏ</button>
            <button
              type="submit"
              className="dispatch-btn primary"
              style={{ minHeight: '38px', padding: '0 16px' }}
            >
              <ClipboardCheck size={16} /> Gửi báo cáo kiểm tra
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 2. Modal phân công Repair Technician đi sửa chữa cho khách
function AssignOnSiteRepairModal({
  isOpen,
  onClose,
  onSubmit,
  technicianUsers = [],
  order,
  request,
}) {
  const [selectedInstrumentIds, setSelectedInstrumentIds] = useState([]);
  const [saving, setSaving] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedStaffId('');
      setSelectedInstrumentIds(request?.instrumentIds || []);
      setIssueDescription(request?.issueDescription || '');
      setDeadline(request?.deadline || '');
      setNotes(request?.notes || '');
      setError('');
    }
  }, [isOpen, technicianUsers, request]);

  if (!isOpen) {
    return null;
  }

  const technicianOptions = [
    { value: '', label: 'Chọn KTV phụ trách' },
    ...technicianUsers.map((user) => ({
      value: String(user.userId || user.id),
      label: `${user.fullName || user.username} (Số lượng đang sửa chữa: ${user.activeRepairCount || 0})`,
    })),
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) {
      return;
    }
    if (!selectedInstrumentIds.length) {
      setError('Vui lòng chọn ít nhất một đàn cần sửa trong đơn xuất.');
      return;
    }
    if (
      !selectedStaffId ||
      !technicianUsers.some((user) => String(user.userId || user.id) === String(selectedStaffId))
    ) {
      setError('Vui lòng chọn kỹ thuật viên phụ trách.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit({
        ...request,
        status: 'Assigned',
        staffId: Number(selectedStaffId),
        instrumentIds: selectedInstrumentIds,
        issueDescription: issueDescription.trim() || 'Khách yêu cầu kiểm tra xử lý sự cố nhạc cụ',
        deadline: deadline || null,
        notes: notes.trim(),
        assignedAt: new Date().toISOString(),
      });
      if (!saved) {
        setError('Chưa giao việc được. Vui lòng kiểm tra thông báo lỗi và thử lại.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal dispatch-receive-return-modal dispatch-assign-repair-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <div>
            <h3>
              <Wrench size={20} /> Yêu cầu sửa chữa tận nơi</h3>
            <p className="assign-repair-order">Đơn xuất {order.orderCode}</p>
          </div>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Sales ghi nhận sự cố và chọn KTV phụ trách để giao sửa chữa tại nhà khách.
            </p>
            {error && (
              <div className="dispatch-form-error">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="dispatch-form-group">
              <label>Mô tả sự cố / Yêu cầu của khách <span className="req">*</span>
              </label>
              <textarea
                required
                rows={3}
                placeholder="Ví dụ: Phím F4 bị kẹt, pedal vang bị kêu rè, nắp bàn phím bị lệch..."
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
              />
            </div>

            <div className="dispatch-form-group">
              <label htmlFor="onsite-technician">KTV phụ trách <span className="req">*</span>
              </label>
              <MobileSelect
                id="onsite-technician"
                label="KTV phụ trách"
                value={String(selectedStaffId)}
                onChange={setSelectedStaffId}
                options={technicianOptions}
                triggerClassName="dispatch-technician-select-trigger"
              />
            </div>
            <fieldset
              className="dispatch-form-group assign-repair-instruments"
              disabled={saving || Boolean(request)}
            >
              <legend>Chọn đàn cần sửa <span className="req">*</span>
                <span className="assign-repair-count">Đã chọn {selectedInstrumentIds.length}/{order.items?.length || 0}
                </span>
              </legend>
              <div className="assign-repair-instrument-list">
                {(order.items || []).map((item) => (
                  <label
                    key={item.instrumentId}
                    className={`assign-repair-instrument ${selectedInstrumentIds.includes(item.instrumentId) ? 'is-selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedInstrumentIds.includes(item.instrumentId)}
                      onChange={(event) =>
                        setSelectedInstrumentIds((previous) =>
                          event.target.checked
                            ? [...previous, item.instrumentId]
                            : previous.filter((id) => id !== item.instrumentId),
                        )
                      }
                    />
                    <span className="assign-repair-instrument-info">
                      <strong>
                        {[item.brandName, item.modelName].filter(Boolean).join(' ') || 'Đàn piano'}
                      </strong>
                      <span>Serial: <b>{item.serialNumber || 'Chưa có'}</b>
                      </span>
                    </span>
                    {selectedInstrumentIds.includes(item.instrumentId) && (
                      <span className="assign-repair-selected">Đã chọn</span>
                    )}
                  </label>
                ))}
                {!order.items?.length && (
                  <p className="assign-repair-empty">Đơn xuất chưa có thông tin đàn.</p>
                )}
              </div>
            </fieldset>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Hạn xử lý</label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Ghi chú phân công</label>
                <input
                  type="text"
                  placeholder="Ghi chú thêm..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              <Wrench size={16} /> {saving ? 'Đang lưu...' : 'Giao KTV sửa chữa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3a. Modal Repair Technician tạo phiếu xuất kho linh kiện mang theo (Mặc định được đồng ý)
export function IssueOnSitePartsModal({
  isOpen,
  onClose,
  onSubmit,
  spareParts = [],
  onSiteRepair,
  order,
}) {
  const [selectedParts, setSelectedParts] = useState([]);
  const [partToAdd, setPartToAdd] = useState('');
  const [partQty, setPartQty] = useState(1);
  const [partNote, setPartNote] = useState('');
  const [noPartsNeeded, setNoPartsNeeded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [error, setError] = useState('');

  // Trích xuất danh mục linh kiện có sẵn
  const categories = useMemo(() => {
    const set = new Set();
    spareParts.forEach((p) => {
      if (p.category) {
        set.add(p.category.trim());
      }
    });
    return ['ALL', ...Array.from(set)];
  }, [spareParts]);

  // Lọc linh kiện theo tìm kiếm và danh mục
  const filteredSpareParts = useMemo(() => {
    return spareParts.filter((p) => {
      const matchCat =
        selectedCategory === 'ALL' || (p.category && p.category.trim() === selectedCategory);
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (p.partName && p.partName.toLowerCase().includes(q)) ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.partCode && p.partCode.toLowerCase().includes(q)) ||
        (p.code && p.code.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [spareParts, selectedCategory, searchQuery]);

  // Thông tin chi tiết linh kiện đang chọn
  const selectedPartObj = useMemo(() => {
    if (!partToAdd) {
      return null;
    }
    return spareParts.find((p) => String(p.sparePartId || p.id) === String(partToAdd)) || null;
  }, [partToAdd, spareParts]);

  useEffect(() => {
    if (isOpen) {
      setSelectedParts(onSiteRepair?.issuedParts || []);
      const firstValidPart = spareParts[0]?.sparePartId || spareParts[0]?.id;
      setPartToAdd(firstValidPart ? String(firstValidPart) : '');
      setPartQty(1);
      setPartNote('');
      setNoPartsNeeded(Boolean(onSiteRepair?.noPartsNeeded));
      setSearchQuery('');
      setSelectedCategory('ALL');
      setError('');
    }
  }, [isOpen, onSiteRepair, spareParts]);

  if (!isOpen) {
    return null;
  }

  const handleAddPart = () => {
    if (!partToAdd || !selectedPartObj) {
      setError('Vui lòng chọn linh kiện từ danh mục kho.');
      return;
    }
    const qty = Math.max(1, Number(partQty) || 1);
    const existingIndex = selectedParts.findIndex(
      (p) => String(p.sparePartId) === String(selectedPartObj.sparePartId || selectedPartObj.id),
    );

    if (existingIndex >= 0) {
      const updated = [...selectedParts];
      updated[existingIndex].quantity += qty;
      if (partNote) {
        updated[existingIndex].note = partNote;
      }
      setSelectedParts(updated);
    } else {
      setSelectedParts([
        ...selectedParts,
        {
          sparePartId: selectedPartObj.sparePartId || selectedPartObj.id,
          partName: selectedPartObj.partName || selectedPartObj.name,
          partCode: selectedPartObj.partCode || selectedPartObj.code || '',
          category: selectedPartObj.category || 'Linh kiện',
          stockQuantity:
            selectedPartObj.stockQuantity != null ? selectedPartObj.stockQuantity : null,
          locationId: selectedPartObj.locationId ?? null,
          locationName:
            selectedPartObj.locationName || selectedPartObj.locationCode || 'Kho phụ tùng',
          locationCode: selectedPartObj.locationCode || '',
          containerName: selectedPartObj.containerName || selectedPartObj.containerCode || '',
          allocations: Array.isArray(selectedPartObj.allocations)
            ? selectedPartObj.allocations
            : undefined,
          quantity: qty,
          unitCost:
            selectedPartObj.purchasePrice ||
            selectedPartObj.unitCost ||
            selectedPartObj.unitPrice ||
            0,
          unit: selectedPartObj.unit || 'cái',
          note: partNote,
        },
      ]);
    }
    setPartQty(1);
    setPartNote('');
    setNoPartsNeeded(false);
    setError('');
  };

  const handleRemovePart = (index) => {
    setSelectedParts(selectedParts.filter((_, i) => i !== index));
  };

  const handleUpdatePartQty = (index, delta) => {
    const updated = [...selectedParts];
    const current = updated[index];
    const nextQty = Math.max(1, (Number(current.quantity) || 1) + delta);
    updated[index] = { ...current, quantity: nextQty };
    setSelectedParts(updated);
  };

  const handleUpdatePartNote = (index, note) => {
    const updated = [...selectedParts];
    updated[index] = { ...updated[index], note };
    setSelectedParts(updated);
  };

  const handleSelectQuickPart = (part) => {
    const id = String(part.sparePartId || part.id);
    setPartToAdd(id);
    setSearchQuery('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!noPartsNeeded && selectedParts.length === 0) {
      setError(
        'Vui lòng chọn ít nhất 1 linh kiện đem theo hoặc tích chọn "Không cần xuất linh kiện" nếu chỉ kiểm tra cơ học.',
      );
      return;
    }
    onSubmit({
      parts: noPartsNeeded ? [] : selectedParts,
      noPartsNeeded,
    });
  };

  const totalQuantity = selectedParts.reduce((s, p) => s + (Number(p.quantity) || 0), 0);

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal modal-lg dispatch-onsite-parts-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '820px' }}
      >
        <div className="dispatch-modal-header">
          <h3>
            <Package size={20} /> Tạo phiếu xuất kho linh kiện mang theo (Mặc định tự động duyệt)
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {/* Banner quy trình tự động duyệt */}
            <div
              style={{
                background: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '10px',
                padding: '12px 16px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: '#1e40af',
                  fontWeight: 700,
                  fontSize: '13.5px',
                }}
              >
                <CheckCircle2
                  size={17}
                  color="#2563eb"
                /> Phiếu xuất kho này được hệ thống MẶC ĐỊNH ĐỒNG Ý ngay sau khi tạo
              </div>
              <p
                style={{
                  margin: '4px 0 0 25px',
                  fontSize: '12.5px',
                  color: '#3b82f6',
                  lineHeight: '1.45',
                }}
              >
                Kỹ thuật viên chuẩn bị các linh kiện cần mang theo đi sửa cho khách. Khi bấm xác nhận, hệ thống lập tức tạo và duyệt phiếu xuất kho để KTV nhanh chóng lên đường.
              </p>
            </div>

            {error && (
              <div
                className="dispatch-form-error"
                style={{ marginBottom: '14px' }}
              >
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            {/* Checkbox: Chỉ kiểm tra & chỉnh cơ, không cần linh kiện */}
            <div
              style={{
                marginBottom: '16px',
                background: noPartsNeeded ? '#f0fdf4' : '#f8fafc',
                padding: '11px 16px',
                borderRadius: '10px',
                border: noPartsNeeded ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
                transition: 'all 0.15s ease',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  cursor: 'pointer',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: noPartsNeeded ? '#166534' : '#334155',
                }}
              >
                <input
                  type="checkbox"
                  checked={noPartsNeeded}
                  onChange={(e) => {
                    setNoPartsNeeded(e.target.checked);
                    if (e.target.checked) {
                      setSelectedParts([]);
                    }
                  }}
                  style={{ width: '16px', height: '16px', accentColor: '#16a34a' }}
                />
                Chỉ kiểm tra & cân chỉnh cơ học — Không cần xuất mang theo linh kiện
              </label>
            </div>

            {!noPartsNeeded && (
              <div className="part-picker-card">
                <div className="part-picker-header">
                  <h5>
                    <Package
                      size={17}
                      color="#2563eb"
                    /> Chọn linh kiện từ kho phụ tùng
                  </h5>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Kho hiện có: <strong>{spareParts.length}</strong> mặt hàng
                  </span>
                </div>

                {/* Thanh tìm kiếm & bộ lọc danh mục */}
                <div className="part-picker-filter-bar">
                  <div className="part-picker-search">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Tìm theo tên linh kiện hoặc mã (VD: Dây, Phím, Pedal, LK...)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="part-picker-clear-search"
                        onClick={() => setSearchQuery('')}
                        title="Xóa tìm kiếm"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Danh mục dạng Pills */}
                {categories.length > 2 && (
                  <div className="part-category-pills">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`part-category-pill ${selectedCategory === cat ? 'active' : ''}`}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        {cat === 'ALL' ? 'Tất cả danh mục' : cat}
                      </button>
                    ))}
                  </div>
                )}

                {/* Gợi ý linh kiện phổ biến thường mang đi */}
                <div style={{ marginBottom: '12px' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#64748b',
                      fontWeight: 600,
                      marginRight: '6px',
                    }}
                  >
                    Gợi ý nhanh:
                  </span>
                  <div
                    style={{
                      display: 'inline-flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      verticalAlign: 'middle',
                    }}
                  >
                    {spareParts.slice(0, 5).map((p) => {
                      const isChosen = String(p.sparePartId || p.id) === String(partToAdd);
                      return (
                        <button
                          key={p.sparePartId || p.id}
                          type="button"
                          className="part-quick-note-chip"
                          style={{
                            background: isChosen ? '#2563eb' : '#fff',
                            color: isChosen ? '#fff' : '#334155',
                            borderColor: isChosen ? '#2563eb' : '#cbd5e1',
                            fontWeight: isChosen ? 700 : 500,
                          }}
                          onClick={() => handleSelectQuickPart(p)}
                        >
                          {p.partName || p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Form chọn linh kiện & số lượng */}
                <div className="part-selection-form">
                  <div
                    className="dispatch-form-group"
                    style={{ margin: 0 }}
                  >
                    <label
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#334155',
                        marginBottom: '4px',
                      }}
                    >
                      Linh kiện cần mang theo <span className="req">*</span>
                    </label>
                    <select
                      value={partToAdd}
                      onChange={(e) => setPartToAdd(e.target.value)}
                      style={{ height: '38px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    >
                      <option value="">-- Chọn linh kiện trong kho ({filteredSpareParts.length}) --</option>
                      {filteredSpareParts.map((p) => {
                        const stock =
                          p.stockQuantity != null
                            ? ` · Tồn: ${p.stockQuantity} ${p.unit || 'cái'}`
                            : '';
                        return (
                          <option
                            key={p.sparePartId || p.id}
                            value={p.sparePartId || p.id}
                          >
                            {p.partName || p.name} {p.partCode ? `(${p.partCode})` : ''}
                            {stock}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Bộ điều chỉnh số lượng Stepper */}
                  <div
                    className="dispatch-form-group"
                    style={{ margin: 0 }}
                  >
                    <label
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#334155',
                        marginBottom: '4px',
                      }}
                    >
                      Số lượng
                    </label>
                    <div className="part-stepper-control">
                      <button
                        type="button"
                        className="part-stepper-btn"
                        onClick={() => setPartQty(Math.max(1, partQty - 1))}
                        disabled={partQty <= 1}
                      >
                        -
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        max={
                          selectedPartObj?.stockQuantity != null &&
                          selectedPartObj.stockQuantity > 0
                            ? selectedPartObj.stockQuantity
                            : undefined
                        }
                        className="part-stepper-input"
                        value={partQty}
                        onChange={(e) => setPartQty(Math.max(1, parseInt(e.target.value) || 1))}
                      />
                      <button
                        type="button"
                        className="part-stepper-btn"
                        onClick={() => setPartQty(partQty + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Ghi chú mang theo */}
                  <div
                    className="dispatch-form-group part-selection-note"
                    style={{ margin: 0 }}
                  >
                    <label
                      style={{
                        fontSize: '12.5px',
                        fontWeight: 600,
                        color: '#334155',
                        marginBottom: '4px',
                      }}
                    >
                      Ghi chú dự phòng
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Thay phím ẩm, dự phòng đứt dây..."
                      value={partNote}
                      onChange={(e) => setPartNote(e.target.value)}
                      style={{ height: '38px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>

                  {/* Nút thêm vào danh sách */}
                  <div>
                    <button
                      type="button"
                      className="dispatch-btn primary"
                      onClick={handleAddPart}
                      disabled={!partToAdd}
                      style={{
                        height: '38px',
                        padding: '0 16px',
                        background: '#2563eb',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Plus size={16} /> Thêm
                    </button>
                  </div>
                </div>

                {/* Thẻ xem trước linh kiện đang chọn */}
                {selectedPartObj && (
                  <div
                    className="part-preview-box"
                    style={{ marginTop: '12px' }}
                  >
                    <div className="part-preview-info">
                      <strong style={{ fontSize: '13.5px', color: '#1e40af' }}>
                        {selectedPartObj.partName || selectedPartObj.name}
                      </strong>
                      {selectedPartObj.partCode && (
                        <span
                          style={{
                            fontFamily: 'monospace',
                            fontSize: '11px',
                            background: '#dbeafe',
                            color: '#1e40af',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontWeight: 600,
                          }}
                        >
                          {selectedPartObj.partCode}
                        </span>
                      )}
                      {selectedPartObj.category && (
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          Nhóm: {selectedPartObj.category}
                        </span>
                      )}
                      {selectedPartObj.stockQuantity != null && (
                        <span
                          className={`part-stock-badge ${selectedPartObj.stockQuantity > 5 ? 'in-stock' : selectedPartObj.stockQuantity > 0 ? 'low-stock' : 'out-stock'}`}
                        >
                          {selectedPartObj.stockQuantity > 0
                            ? `Tồn kho: ${selectedPartObj.stockQuantity} ${selectedPartObj.unit || 'cái'}`
                            : 'Hết hàng trong kho'}
                        </span>
                      )}
                      {(selectedPartObj.locationName || selectedPartObj.locationCode) && (
                        <span
                          style={{
                            fontSize: '11px',
                            color: '#475467',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <MapPin
                            size={12}
                            color="#64748b"
                          /> {selectedPartObj.locationName || selectedPartObj.locationCode}
                        </span>
                      )}
                    </div>

                    {/* Quick note preset chips */}
                    <div className="part-quick-notes">
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Ghi chú nhanh:</span>
                      {[
                        'Dự phòng thay phím ẩm',
                        'Dự phòng đứt dây đàn',
                        'Cân chỉnh pedal',
                        'Thay nỉ đệm mòn',
                      ].map((note) => (
                        <button
                          key={note}
                          type="button"
                          className="part-quick-note-chip"
                          onClick={() => setPartNote(note)}
                        >
                          {note}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* BẢNG DANH SÁCH LINH KIỆN ĐÃ CHỌN MANG THEO */}
                <div className="parts-selected-card">
                  <div className="parts-selected-header">
                    <div className="parts-selected-title">
                      <Package
                        size={16}
                        color="#2563eb"
                      /> Danh sách linh kiện sẽ xuất mang theo
                      <span className="parts-selected-count">
                        {selectedParts.length} loại · {totalQuantity} cái
                      </span>
                    </div>
                    {selectedParts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedParts([])}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ef4444',
                          fontSize: '12px',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>

                  {selectedParts.length === 0 ? (
                    <div
                      style={{
                        padding: '24px',
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontSize: '13px',
                      }}
                    >
                      <Package
                        size={32}
                        style={{ margin: '0 auto 8px', opacity: 0.5 }}
                      />
                      Chưa chọn linh kiện nào mang theo. Hãy tìm và thêm linh kiện từ danh mục bên trên.
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table
                        className="parts-mini-table"
                        style={{ margin: 0 }}
                      >
                        <thead>
                          <tr>
                            <th style={{ width: '40px', textAlign: 'center' }}>STT</th>
                            <th>Tên & Mã linh kiện</th>
                            <th style={{ width: '130px', textAlign: 'center' }}>SL mang theo</th>
                            <th>Ghi chú</th>
                            <th style={{ width: '60px', textAlign: 'center' }}>Xóa</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedParts.map((p, idx) => (
                            <tr key={idx}>
                              <td
                                data-label="STT"
                                style={{ textAlign: 'center', color: '#64748b' }}
                              >
                                {idx + 1}
                              </td>
                              <td data-label="Tên & Mã linh kiện">
                                <strong style={{ color: '#0f172a', fontSize: '13.5px' }}>
                                  {p.partName}
                                </strong>
                                <div
                                  style={{
                                    fontSize: '11px',
                                    color: '#64748b',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    marginTop: '2px',
                                  }}
                                >
                                  <span
                                    style={{
                                      fontFamily: 'monospace',
                                      fontWeight: 600,
                                      color: '#2563eb',
                                    }}
                                  >
                                    {p.partCode || '—'}
                                  </span>
                                  {p.stockQuantity != null && (
                                    <span>· Tồn kho: <strong>{p.stockQuantity}</strong> {p.unit || 'cái'}
                                    </span>
                                  )}
                                  {p.locationName && <span>· Kho: {p.locationName}</span>}
                                </div>
                              </td>
                              <td
                                data-label="SL mang theo"
                                style={{ textAlign: 'center' }}
                              >
                                <div
                                  className="part-stepper-control"
                                  style={{ height: '30px' }}
                                >
                                  <button
                                    type="button"
                                    className="part-stepper-btn"
                                    style={{ width: '26px' }}
                                    onClick={() => handleUpdatePartQty(idx, -1)}
                                    disabled={p.quantity <= 1}
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min="1"
                                    className="part-stepper-input"
                                    style={{ width: '45px', fontSize: '13px' }}
                                    value={p.quantity}
                                    onChange={(e) => {
                                      const val = Math.max(1, parseInt(e.target.value) || 1);
                                      const updated = [...selectedParts];
                                      updated[idx].quantity = val;
                                      setSelectedParts(updated);
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="part-stepper-btn"
                                    style={{ width: '26px' }}
                                    onClick={() => handleUpdatePartQty(idx, 1)}
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td data-label="Ghi chú">
                                <input
                                  type="text"
                                  placeholder="Ghi chú vị trí lắp / mục đích..."
                                  value={p.note || ''}
                                  onChange={(e) => handleUpdatePartNote(idx, e.target.value)}
                                  style={{
                                    width: '100%',
                                    height: '30px',
                                    padding: '0 8px',
                                    fontSize: '12px',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                  }}
                                />
                              </td>
                              <td
                                data-label="Xóa"
                                style={{ textAlign: 'center' }}
                              >
                                <button
                                  type="button"
                                  className="btn-icon-danger"
                                  onClick={() => handleRemovePart(idx)}
                                  title="Xóa linh kiện này"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr
                            style={{
                              background: '#f8fafc',
                              fontWeight: 700,
                              borderTop: '2px solid #e2e8f0',
                            }}
                          >
                            <td
                              colSpan={2}
                              style={{ padding: '10px 12px', color: '#1e293b' }}
                            >
                              Tổng cộng: {selectedParts.length} loại linh kiện mang theo
                            </td>
                            <td
                              data-label="Tổng số lượng"
                              style={{
                                textAlign: 'center',
                                padding: '10px 12px',
                                color: '#2563eb',
                                fontSize: '14px',
                              }}
                            >
                              {totalQuantity} cái
                            </td>
                            <td
                              colSpan={2}
                              style={{
                                padding: '10px 12px',
                                color: '#64748b',
                                fontSize: '12px',
                                fontStyle: 'italic',
                              }}
                            >
                              Sẽ được tạo vào phiếu xuất kho chính thức
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy bỏ</button>
            <button
              type="submit"
              className="btn-primary"
              style={{
                background: '#2563eb',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
              disabled={!noPartsNeeded && selectedParts.length === 0}
            >
              <Package size={16} /> Xác nhận xuất kho mang theo ({selectedParts.length > 0 ? `${totalQuantity} cái` : '0 LK'})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3b. Modal Repair Technician báo cáo kết quả sửa chữa tận nơi (Mặc định được duyệt)
export function StaffReportRepairModal(props) {
  const items = (props.order?.items || []).filter(
    (item) =>
      !Array.isArray(props.onSiteRepair?.instrumentIds) ||
      props.onSiteRepair.instrumentIds.includes(item.instrumentId),
  );
  return items.length > 1 ? (
    <MultiInstrumentRepairReportModal
      {...props}
      items={items}
    />
  ) : (
    <SingleInstrumentRepairReportModal {...props} />
  );
}

export function OnSiteLiquidationStatus({ repair, locations = [] }) {
  const hasUnrepairable = repair?.instrumentReports?.length
    ? repair.instrumentReports.some((report) => report.repairResult === 'Unrepairable')
    : repair?.repairResult === 'Unrepairable';
  if (repair?.status !== 'Approved' || !hasUnrepairable) return null;
  const location = locations.find((item) => Number(item.locationId) === Number(repair.liquidationLocationId));
  return (
    <p className="after-sales-service-meta">
      {repair.liquidationStoredAt
        ? `Đã cất đàn không thể sửa vào khu thanh lý${location ? ` · ${storageLocationLabel(location)}` : ''} · ${businessDate(repair.liquidationStoredAt, true)}`
        : 'Đàn không thể sửa đang chờ KTV cất vào khu thanh lý.'}
    </p>
  );
}

export function OnSiteInstrumentReports({ reports }) {
  const reportList = Array.isArray(reports) ? reports : [];
  if (!reportList.length) {
    return null;
  }
  const repairedCount = reportList.filter((report) => report.repairResult === 'Repaired').length;
  return (
    <section
      className="onsite-instrument-reports"
      aria-label="Kết quả sửa chữa từng đàn"
    >
      <header className="onsite-results-header">
        <div>
          <h3>Kết quả sửa chữa từng đàn</h3>
          <p>Chi tiết công việc và linh kiện thực dùng theo serial.</p>
        </div>
        <div className="onsite-results-counts">
          <span>
            {repairedCount}/{reports.length} đàn đã sửa</span>
          {repairedCount < reports.length && (
            <span className="onsite-results-unrepaired">
              {reports.length - repairedCount} đàn không sửa được</span>
          )}
        </div>
      </header>
      <div className="onsite-results-grid">
        {reportList.map((report, index) => {
          const usedParts = (report.parts || []).filter((part) => Number(part.usedQuantity) > 0);
          const repaired = report.repairResult === 'Repaired';
          return (
            <article
              className={`onsite-result-card ${repaired ? 'is-repaired' : 'is-unrepaired'}`}
              key={report.instrumentId}
            >
              <header className="onsite-result-card-header">
                <div className="onsite-result-identity">
                  <span className="onsite-result-number">{String(index + 1).padStart(2, '0')}</span>
                  <div>
                    <h4>{report.modelName || 'Đàn piano'}</h4>
                    <p>Serial <strong>{report.serialNumber || 'Chưa có'}</strong>
                    </p>
                  </div>
                </div>
                <span className={`onsite-result-status ${repaired ? 'success' : 'failed'}`}>
                  {repaired ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  {repaired ? 'Đã sửa chữa' : 'Không thể sửa'}
                </span>
              </header>
              <div className="onsite-result-card-body">
                <div className="onsite-result-work">
                  <h5>{repaired ? 'Công việc đã thực hiện' : 'Kết quả kiểm tra / Lý do'}</h5>
                  <p className="onsite-report-notes">{report.reportNotes || 'Chưa có ghi chú.'}</p>
                </div>
                <div className="onsite-result-parts">
                  <h5>
                    <Package size={14} /> Linh kiện đã dùng <span>{usedParts.length} loại</span>
                  </h5>
                  {usedParts.length ? (
                    <ul>
                      {usedParts.map((part) => (
                        <li key={part.sparePartId}>
                          <div>
                            <strong>{part.partName}</strong>
                            <span>{[part.partCode, part.note].filter(Boolean).join(' · ')}</span>
                          </div>
                          <span className="onsite-part-quantity">× {part.usedQuantity}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="onsite-no-parts">Không sử dụng linh kiện</p>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function MultiInstrumentRepairReportModal({ isOpen, onClose, onSubmit, onSiteRepair, items }) {
  const [reports, setReports] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const issued = onSiteRepair?.issuedParts || [];
  useEffect(() => {
    if (isOpen) {
      setReports(
        items.map((item) => ({
          instrumentId: item.instrumentId,
          serialNumber: item.serialNumber,
          modelName: [item.brandName, item.modelName].filter(Boolean).join(' '),
          repairResult: '',
          reportNotes: '',
          parts: issued.map((part) => ({
            sparePartId: part.sparePartId,
            partName: part.partName,
            partCode: part.partCode,
            usedQuantity: 0,
            note: '',
          })),
        })),
      );
      setError('');
    }
  }, [isOpen, onSiteRepair]);
  if (!isOpen) {
    return null;
  }
  const updateReport = (id, patch) =>
    setReports((previous) =>
      previous.map((report) => (report.instrumentId === id ? { ...report, ...patch } : report)),
    );
  const updatePart = (id, partId, patch) =>
    setReports((previous) =>
      previous.map((report) =>
        report.instrumentId === id
          ? {
              ...report,
              parts: report.parts.map((part) =>
                part.sparePartId === partId ? { ...part, ...patch } : part,
              ),
            }
          : report,
      ),
    );
  const totals = issued.map((part) => ({
    ...part,
    usedQuantity: reports.reduce(
      (sum, report) =>
        sum +
        Number(report.parts.find((p) => p.sparePartId === part.sparePartId)?.usedQuantity || 0),
      0,
    ),
  }));
  const submit = async (event) => {
    event.preventDefault();
    if (saving) {
      return;
    }
    if (reports.some((report) => !report.repairResult || !report.reportNotes.trim())) {
      setError('Nhập kết quả và nội dung công việc/lý do cho từng đàn.');
      return;
    }
    if (
      reports.some((report) =>
        report.parts.some(
          (part) => !Number.isInteger(Number(part.usedQuantity)) || Number(part.usedQuantity) < 0,
        ),
      ) ||
      totals.some((part) => part.usedQuantity > Number(part.quantity))
    ) {
      setError('Tổng số linh kiện dùng cho các đàn không được vượt số đã mang theo.');
      return;
    }
    const allRepaired = reports.every((report) => report.repairResult === 'Repaired');
    const parts = totals.map((part) => ({
      ...part,
      issuedQuantity: Number(part.quantity),
      surplusQuantity: Number(part.quantity) - part.usedQuantity,
    }));
    setSaving(true);
    setError('');
    try {
      const saved = await onSubmit({
        ...onSiteRepair,
        status: 'Approved',
        instrumentReports: reports.map((report) => ({
          ...report,
          reportNotes: report.reportNotes.trim(),
          parts: report.parts.map((part) => ({ ...part, usedQuantity: Number(part.usedQuantity) })),
        })),
        repairResult: allRepaired ? 'Repaired' : 'Unrepairable',
        parts,
        hasSurplusParts: parts.some((part) => part.surplusQuantity > 0),
        sparePartsReturned: parts.every((part) => part.surplusQuantity === 0),
        returnLocationId: null,
        reportNotes: reports
          .map((report) => `Serial ${report.serialNumber}: ${report.reportNotes.trim()}`)
          .join('\n'),
        reportedAt: new Date().toISOString(),
        approvedAt: new Date().toISOString(),
        approvedBy: 'Hệ thống (Tự động duyệt)',
      });
      if (saved) {
        onClose();
      } else {
        setError('Chưa lưu được báo cáo. Vui lòng kiểm tra thông báo lỗi.');
      }
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setSaving(false);
    }
  };
  const close = () => {
    if (!saving) {
      onClose();
    }
  };
  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={close}
    >
      <div
        className="dispatch-modal modal-lg dispatch-receive-return-modal onsite-multi-report-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <FileText size={20} /> Báo cáo sửa chữa từng đàn</h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={close}
            disabled={saving}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">Báo cáo được tự động duyệt sau khi gửi. Nhập kết quả cho {items.length} đàn; linh kiện mang theo dùng chung và được đối soát theo tổng thực dùng.</p>
            {reports.map((report, index) => (
              <fieldset
                className="onsite-instrument-report"
                key={report.instrumentId}
                disabled={saving}
              >
                <legend>
                  {index + 1}. {report.modelName} — Serial: {report.serialNumber}
                </legend>
                <div className="dispatch-form-group">
                  <label>Kết quả của đàn này <span className="req">*</span>
                  </label>
                  <select
                    required
                    value={report.repairResult}
                    onChange={(event) =>
                      updateReport(report.instrumentId, { repairResult: event.target.value })
                    }
                  >
                    <option value="">-- Chọn kết quả --</option>
                    <option value="Repaired">Đã sửa chữa thành công</option>
                    <option value="Unrepairable">Không thể sửa chữa</option>
                  </select>
                </div>
                {issued.length ? (
                  <div className="selected-parts-table-wrap">
                    <table className="parts-mini-table">
                      <thead>
                        <tr>
                          <th>Linh kiện</th>
                          <th>Dùng cho đàn này</th>
                          <th>Ghi chú vị trí lắp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.parts.map((part) => (
                          <tr key={part.sparePartId}>
                            <td data-label="Linh kiện">
                              <strong>{part.partName}</strong>
                              <br />
                              {part.partCode}
                            </td>
                            <td data-label="Dùng cho đàn này">
                              <input
                                aria-label={`Số ${part.partName} dùng cho serial ${report.serialNumber}`}
                                type="number"
                                inputMode="numeric"
                                min="0"
                                step="1"
                                required
                                max={
                                  issued.find((p) => p.sparePartId === part.sparePartId)?.quantity
                                }
                                value={part.usedQuantity}
                                onChange={(event) =>
                                  updatePart(report.instrumentId, part.sparePartId, {
                                    usedQuantity: event.target.value,
                                  })
                                }
                              />
                            </td>
                            <td data-label="Ghi chú vị trí lắp">
                              <input
                                aria-label={`Ghi chú ${part.partName} cho serial ${report.serialNumber}`}
                                value={part.note}
                                placeholder="Vị trí lắp / thao tác..."
                                onChange={(event) =>
                                  updatePart(report.instrumentId, part.sparePartId, {
                                    note: event.target.value,
                                  })
                                }
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p>Không mang theo linh kiện — chỉ kiểm tra và cân chỉnh.</p>
                )}
                <div className="dispatch-form-group">
                  <label>
                    {report.repairResult === 'Unrepairable'
                      ? 'Lý do không thể sửa và công việc đã thực hiện'
                      : 'Công việc đã thực hiện'} <span className="req">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={report.reportNotes}
                    onChange={(event) =>
                      updateReport(report.instrumentId, { reportNotes: event.target.value })
                    }
                  />
                </div>
              </fieldset>
            ))}
            {totals.length > 0 && (
              <section className="onsite-instrument-report">
                <h4>Đối soát tổng linh kiện</h4>
                <div className="selected-parts-table-wrap">
                  <table className="parts-mini-table">
                    <thead>
                      <tr>
                        <th>Linh kiện</th>
                        <th>Mang theo</th>
                        <th>Tổng đã dùng</th>
                        <th>Cần hoàn kho</th>
                      </tr>
                    </thead>
                    <tbody>
                      {totals.map((part) => (
                        <tr key={part.sparePartId}>
                          <td data-label="Linh kiện">{part.partName}</td>
                          <td data-label="Mang theo">{part.quantity}</td>
                          <td
                            data-label="Tổng đã dùng"
                            className={
                              part.usedQuantity > part.quantity ? 'onsite-result-failed' : ''
                            }
                          >
                            {part.usedQuantity}
                          </td>
                          <td data-label="Cần hoàn kho">
                            {Math.max(0, Number(part.quantity) - part.usedQuantity)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
            {error && (
              <p
                className="dispatch-form-error"
                role="alert"
              >
                {error}
              </p>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={close}
              disabled={saving}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
              disabled={saving}
            >
              {saving ? 'Đang lưu...' : 'Hoàn tất và duyệt báo cáo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function SingleInstrumentRepairReportModal({ isOpen, onClose, onSubmit, onSiteRepair }) {
  const [repairResult, setRepairResult] = useState('Repaired');
  const [partUsages, setPartUsages] = useState([]);
  const [unrepairableReason, setUnrepairableReason] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRepairResult(onSiteRepair?.repairResult || 'Repaired');
      // Lấy danh sách linh kiện đã xuất từ bước 1 (issuedParts)
      const initialParts = (onSiteRepair?.issuedParts || []).map((p) => {
        const existing = (onSiteRepair?.parts || []).find(
          (ep) => String(ep.sparePartId) === String(p.sparePartId),
        );
        return {
          sparePartId: p.sparePartId,
          partName: p.partName,
          partCode: p.partCode || '',
          issuedQuantity: Number(p.quantity || p.issuedQuantity) || 1,
          usedQuantity:
            existing?.usedQuantity != null
              ? Number(existing.usedQuantity)
              : Number(p.quantity || p.issuedQuantity) || 1,
          unitCost: p.unitCost || 0,
          note: existing?.note || p.note || '',
        };
      });
      setPartUsages(initialParts);
      setUnrepairableReason(onSiteRepair?.unrepairableReason || '');
      setReportNotes(onSiteRepair?.reportNotes || '');
      setError('');
    }
  }, [isOpen, onSiteRepair]);

  if (!isOpen) {
    return null;
  }

  const handleUsedQtyChange = (idx, val) => {
    const updated = [...partUsages];
    const item = updated[idx];
    const maxQty = item.issuedQuantity;
    const qty = Math.max(0, Math.min(maxQty, Number(val) || 0));
    updated[idx] = { ...item, usedQuantity: qty };
    setPartUsages(updated);
  };

  const handlePartNoteChange = (idx, text) => {
    const updated = [...partUsages];
    updated[idx] = { ...updated[idx], note: text };
    setPartUsages(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (repairResult === 'Unrepairable' && !unrepairableReason.trim()) {
      setError('Vui lòng nêu rõ lý do không thể sửa chữa tận nơi.');
      return;
    }

    const finalParts = partUsages.map((p) => {
      const used = repairResult === 'Repaired' ? Number(p.usedQuantity) || 0 : 0;
      const surplus = p.issuedQuantity - used;
      return {
        sparePartId: p.sparePartId,
        partName: p.partName,
        partCode: p.partCode,
        issuedQuantity: p.issuedQuantity,
        usedQuantity: used,
        surplusQuantity: surplus,
        unitCost: p.unitCost,
        note: p.note,
      };
    });

    const hasSurplus = finalParts.some((p) => p.surplusQuantity > 0);

    // Báo cáo này MẶC ĐỊNH ĐƯỢC DUYỆT!
    onSubmit({
      ...onSiteRepair,
      status: 'Approved',
      repairResult,
      parts: finalParts,
      hasSurplusParts: hasSurplus,
      sparePartsReturned: hasSurplus ? false : true,
      unrepairableReason: repairResult === 'Unrepairable' ? unrepairableReason.trim() : '',
      returnLocationId: null,
      reportNotes: reportNotes.trim(),
      reportedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      approvedBy: 'Hệ thống (Tự động duyệt)',
    });
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal modal-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <FileText size={20} /> Báo cáo kết quả sửa chữa tận nơi (Mặc định tự động duyệt)
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <div
              style={{
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                padding: '12px 14px',
                marginBottom: '16px',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: '#166534',
                  fontWeight: 600,
                  fontSize: '13px',
                }}
              >
                <CheckCircle2 size={16} /> Báo cáo kết quả sửa chữa này được hệ thống MẶC ĐỊNH PHÊ DUYỆT ngay sau khi gửi
              </div>
              <p style={{ margin: '4px 0 0 24px', fontSize: '12px', color: '#15803d' }}>
                Kỹ thuật viên xác nhận số lượng linh kiện thực tế đã dùng. Nếu có linh kiện mang theo nhưng không dùng hết, hệ thống sẽ yêu cầu hoàn trả lại kho.
              </p>
            </div>

            {error && (
              <div
                className="dispatch-form-error"
                style={{ marginBottom: '12px' }}
              >
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="repair-result-toggle">
              <label
                className={`result-option ${repairResult === 'Repaired' ? 'active success' : ''}`}
              >
                <input
                  type="radio"
                  name="repairResult"
                  value="Repaired"
                  checked={repairResult === 'Repaired'}
                  onChange={() => setRepairResult('Repaired')}
                />
                <div>
                  <strong>Đã sửa chữa thành công</strong>
                  <small>Đã khắc phục hoàn toàn sự cố tại nhà khách hàng, đối soát số linh kiện đã dùng.</small>
                </div>
              </label>
              <label
                className={`result-option ${repairResult === 'Unrepairable' ? 'active danger' : ''}`}
              >
                <input
                  type="radio"
                  name="repairResult"
                  value="Unrepairable"
                  checked={repairResult === 'Unrepairable'}
                  onChange={() => setRepairResult('Unrepairable')}
                />
                <div>
                  <strong>Không thể sửa chữa</strong>
                  <small>Lỗi nghiêm trọng không thể khắc phục tại chỗ (toàn bộ linh kiện mang theo sẽ cần hoàn kho).</small>
                </div>
              </label>
            </div>

            {repairResult === 'Repaired' ? (
              <div className="repair-parts-section">
                <h4>Đối soát linh kiện đã mang theo và thực tế sử dụng</h4>
                {partUsages.length === 0 ? (
                  <p
                    className="no-parts-note"
                    style={{
                      background: '#f8fafc',
                      padding: '10px 14px',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      color: '#64748b',
                    }}
                  >
                    Nhiệm vụ này không xuất linh kiện mang theo (chỉ kiểm tra & cân chỉnh cơ học).
                  </p>
                ) : (
                  <div className="selected-parts-table-wrap">
                    <table className="parts-mini-table">
                      <thead>
                        <tr>
                          <th>Tên linh kiện</th>
                          <th>Mã LK</th>
                          <th style={{ textAlign: 'center' }}>Đã xuất mang theo</th>
                          <th style={{ textAlign: 'center' }}>Thực tế đã dùng</th>
                          <th style={{ textAlign: 'center' }}>Xuất thừa (Hoàn kho)</th>
                          <th>Ghi chú vị trí lắp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {partUsages.map((p, idx) => {
                          const used = Number(p.usedQuantity) || 0;
                          const surplus = p.issuedQuantity - used;
                          return (
                            <tr key={idx}>
                              <td data-label="Tên linh kiện">
                                <strong>{p.partName}</strong>
                              </td>
                              <td data-label="Mã LK">{p.partCode || '—'}</td>
                              <td
                                data-label="Đã xuất mang theo"
                                style={{ textAlign: 'center' }}
                              >
                                <span style={{ fontWeight: 600, color: '#475569' }}>
                                  {p.issuedQuantity}
                                </span>
                              </td>
                              <td
                                data-label="Thực tế đã dùng"
                                style={{ textAlign: 'center' }}
                              >
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min="0"
                                  max={p.issuedQuantity}
                                  value={p.usedQuantity}
                                  onChange={(e) => handleUsedQtyChange(idx, e.target.value)}
                                  style={{
                                    width: '70px',
                                    textAlign: 'center',
                                    padding: '4px 6px',
                                    fontWeight: 700,
                                    borderRadius: '6px',
                                    border: '1px solid #94a3b8',
                                  }}
                                />
                              </td>
                              <td
                                data-label="Xuất thừa (Hoàn kho)"
                                style={{ textAlign: 'center' }}
                              >
                                {surplus > 0 ? (
                                  <span
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      padding: '2px 8px',
                                      borderRadius: '12px',
                                      background: '#fef3c7',
                                      color: '#b45309',
                                      fontWeight: 700,
                                      fontSize: '12px',
                                    }}
                                  >
                                    Thừa {surplus} cái (Cần hoàn kho)
                                  </span>
                                ) : (
                                  <span
                                    style={{
                                      padding: '2px 8px',
                                      borderRadius: '12px',
                                      background: '#ecfdf5',
                                      color: '#047857',
                                      fontWeight: 600,
                                      fontSize: '12px',
                                    }}
                                  >
                                    Dùng hết ({p.issuedQuantity})
                                  </span>
                                )}
                              </td>
                              <td data-label="Ghi chú vị trí lắp">
                                <input
                                  type="text"
                                  placeholder="Vị trí lắp, ghi chú..."
                                  value={p.note}
                                  onChange={(e) => handlePartNoteChange(idx, e.target.value)}
                                  style={{ width: '100%', padding: '4px 8px', fontSize: '12px' }}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div
                  className="dispatch-form-group"
                  style={{ marginTop: '14px' }}
                >
                  <label>Báo cáo chi tiết công việc đã thực hiện</label>
                  <textarea
                    rows={2}
                    placeholder="Mô tả các thao tác cân chỉnh hoặc khắc phục sự cố tại chỗ..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="repair-unrepairable-section">
                {partUsages.length > 0 && (
                  <div
                    style={{
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderRadius: '8px',
                      padding: '10px 14px',
                      marginBottom: '14px',
                      color: '#991b1b',
                      fontSize: '13px',
                    }}
                  >
                    <AlertTriangle
                      size={15}
                      style={{ verticalAlign: 'middle', marginRight: '6px' }}
                    />
                    Do không thể sửa chữa, toàn bộ <strong>
                      {partUsages.reduce((s, p) => s + p.issuedQuantity, 0)} linh kiện</strong> đã xuất mang theo sẽ được chuyển sang danh sách <strong>Linh kiện thừa cần hoàn lại vào kho</strong>.
                  </div>
                )}
                <div className="dispatch-form-group">
                  <label>Lý do không thể sửa chữa tận nơi <span className="req">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Mô tả cụ thể hư hại: nứt khung gang, hỏng soundboard, biến dạng cơ cấu phím..."
                    value={unrepairableReason}
                    onChange={(e) => setUnrepairableReason(e.target.value)}
                  />
                </div>
                <div className="dispatch-form-group">
                  <label>Ghi chú kiểm tra của kỹ thuật viên</label>
                  <textarea
                    rows={2}
                    placeholder="Đề xuất phương án thu hồi hoàn đàn, ý kiến khách hàng..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy</button>
            <button
              type="submit"
              className="btn-primary"
              style={{ background: '#059669' }}
            >
              <CheckCircle2 size={16} /> Hoàn tất & Duyệt kết quả sửa chữa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3c. Modal Repair Technician xác nhận đã hoàn trả linh kiện thừa vào lại kho
export function ConfirmReturnSurplusPartsModal({
  isOpen,
  onClose,
  onSubmit,
  onSiteRepair,
  locations = [],
}) {
  const [returnLocationId, setReturnLocationId] = useState('');
  const [returnNotes, setReturnNotes] = useState(
    'Đã nhập lại kho các linh kiện xuất thừa sau sửa chữa tận nơi',
  );

  const surplusParts = useMemo(() => {
    if (!onSiteRepair?.parts) {
      if (onSiteRepair?.issuedParts && onSiteRepair?.repairResult === 'Unrepairable') {
        return onSiteRepair.issuedParts.map((p) => ({
          ...p,
          surplusQuantity: p.quantity,
        }));
      }
      return [];
    }
    return onSiteRepair.parts.filter((p) => (Number(p.surplusQuantity) || 0) > 0);
  }, [onSiteRepair]);

  useEffect(() => {
    if (isOpen) {
      const defaultLoc = locations.find(
        (l) => l.isActive !== false && l.locationType === 'SPARE_PART',
      );
      setReturnLocationId(defaultLoc?.locationId ? String(defaultLoc.locationId) : '');
      setReturnNotes('Đã nhập lại kho các linh kiện xuất thừa sau sửa chữa tận nơi');
    }
  }, [isOpen, locations]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (e) => {
    e.preventDefault();
    const loc = locations.find((l) => String(l.locationId) === String(returnLocationId));
    onSubmit({
      returnLocationId: returnLocationId ? Number(returnLocationId) : null,
      returnLocationName: loc ? loc.locationName || loc.locationCode : 'Kho phụ tùng',
      returnNotes: returnNotes.trim(),
      surplusParts,
    });
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <RotateCcw size={20} /> Xác nhận hoàn trả linh kiện thừa vào kho
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p
              className="dispatch-modal-hint"
              style={{
                background: '#fef3c7',
                border: '1px solid #fde68a',
                color: '#92400e',
                padding: '10px 14px',
                borderRadius: '8px',
              }}
            >
              Xác nhận Kỹ thuật viên đã mang các linh kiện xuất thừa về kho và nhập trả lại an toàn vào vị trí kho phụ tùng.
            </p>

            <div style={{ margin: '14px 0' }}>
              <label
                style={{
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#334155',
                  display: 'block',
                  marginBottom: '6px',
                }}
              >
                Danh sách linh kiện thừa cần hoàn trả ({surplusParts.length}):
              </label>
              <table className="parts-mini-table">
                <thead>
                  <tr>
                    <th>Tên linh kiện</th>
                    <th>Mã LK</th>
                    <th style={{ textAlign: 'center' }}>SL hoàn kho</th>
                  </tr>
                </thead>
                <tbody>
                  {surplusParts.map((p, idx) => (
                    <tr key={idx}>
                      <td data-label="Tên linh kiện">
                        <strong>{p.partName}</strong>
                      </td>
                      <td data-label="Mã LK">{p.partCode || '—'}</td>
                      <td
                        data-label="SL hoàn kho"
                        style={{ textAlign: 'center' }}
                      >
                        <strong style={{ color: '#dc2626', fontSize: '14px' }}>
                          {p.surplusQuantity} cái</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dispatch-form-group">
              <label>Vị trí nhận hoàn vào kho</label>
              <select
                required
                value={returnLocationId}
                onChange={(e) => setReturnLocationId(e.target.value)}
              >
                <option value="">-- Chọn vị trí kho linh kiện --</option>
                {locations
                  .filter((l) => l.isActive !== false && l.locationType === 'SPARE_PART')
                  .map((l) => (
                    <option
                      key={l.locationId}
                      value={l.locationId}
                    >
                      {storageLocationLabel(l)}
                    </option>
                  ))}
              </select>
            </div>

            <div className="dispatch-form-group">
              <label>Ghi chú hoàn trả</label>
              <input
                type="text"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Ghi chú xác nhận hoàn trả..."
              />
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
            >Hủy</button>
            <button
              type="submit"
              className="dispatch-btn warning"
              style={{ background: '#d97706', minHeight: '38px', padding: '0 16px', color: '#fff' }}
            >
              <RotateCcw size={16} /> Xác nhận đã hoàn trả vào kho
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 4. Modal Owner duyệt báo cáo: chốt linh kiện và tạo phiếu xuất LK, hoặc duyệt hoàn hàng và chuyển Chờ thanh lý
function OwnerReviewRepairModal({
  isOpen,
  onClose,
  onApproveRepaired,
  onApproveUnrepairable,
  onSiteRepair,
  order,
  locations,
}) {
  const [returnLocation, setReturnLocation] = useState('');
  const [editedParts, setEditedParts] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setEditedParts(onSiteRepair?.parts || []);
      setReturnLocation('');
    }
  }, [isOpen, onSiteRepair]);

  if (!isOpen) {
    return null;
  }

  const isRepaired = onSiteRepair?.repairResult === 'Repaired';

  const handlePartQtyChange = (idx, qty) => {
    const updated = [...editedParts];
    updated[idx].quantity = Math.max(1, Number(qty) || 1);
    setEditedParts(updated);
  };

  const handleRemovePart = (idx) => {
    setEditedParts(editedParts.filter((_, i) => i !== idx));
  };

  const handleConfirmRepaired = () => {
    onApproveRepaired(editedParts);
  };

  const handleConfirmUnrepairable = () => {
    onApproveUnrepairable();
  };

  return (
    <div
      className="dispatch-modal-backdrop"
      onClick={onClose}
    >
      <div
        className="dispatch-modal modal-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="dispatch-modal-header">
          <h3>
            <ShieldAlert size={20} /> Owner duyệt báo cáo sửa chữa tận nơi
          </h3>
          <button
            type="button"
            className="dispatch-modal-close"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>
        <div className="dispatch-modal-body">
          <div className="report-summary-box">
            <div className="summary-item">
              <small>Nhân viên báo cáo:</small>
              <strong>{onSiteRepair?.staffName || 'Kỹ thuật viên'}</strong>
            </div>
            <div className="summary-item">
              <small>Thời gian báo cáo:</small>
              <strong>{businessDate(onSiteRepair?.reportedAt, true)}</strong>
            </div>
            <div className="summary-item">
              <small>Kết quả kỹ thuật:</small>
              <span className={`status-badge-pill ${isRepaired ? 'success' : 'danger'}`}>
                {isRepaired ? 'Đã sửa chữa' : 'Không thể sửa chữa'}
              </span>
            </div>
          </div>

          {isRepaired ? (
            <div className="owner-repaired-flow">
              <div className="owner-alert-info">
                <CheckCircle2 size={18} />
                <div>
                  <strong>Xác nhận kết quả: Đã sửa chữa</strong>
                  <p>
                    Owner chốt danh sách linh kiện sử dụng bên dưới. Khi duyệt:
                    <br />
                    1. Hệ thống sẽ <strong>tự động tạo phiếu xuất linh kiện (mã XK-LK-DSP-{order.outboundOrderId})</strong> tương ứng trong Quản lý Xuất Kho.
                    <br />
                    2. Đơn hàng hoàn tất và chuyển sang trạng thái <strong>Đã giao</strong> vì khách hàng tiếp tục sử dụng nhạc cụ.
                  </p>
                </div>
              </div>

              <h4>Chốt danh sách linh kiện xuất kho</h4>
              {editedParts.length === 0 ? (
                <p className="no-parts-note">Không sử dụng linh kiện mới (chỉ cân chỉnh cơ cấu tại chỗ).</p>
              ) : (
                <table className="parts-mini-table">
                  <thead>
                    <tr>
                      <th>Linh kiện</th>
                      <th>Mã LK</th>
                      <th>Số lượng chốt</th>
                      <th>Ghi chú</th>
                      <th>Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editedParts.map((p, idx) => (
                      <tr key={idx}>
                        <td>
                          <strong>{p.partName}</strong>
                        </td>
                        <td>{p.partCode || '—'}</td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            style={{ width: '70px', padding: '4px 8px' }}
                            value={p.quantity}
                            onChange={(e) => handlePartQtyChange(idx, e.target.value)}
                          />
                        </td>
                        <td>{p.note || '—'}</td>
                        <td>
                          <button
                            type="button"
                            className="btn-icon-danger"
                            onClick={() => handleRemovePart(idx)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {onSiteRepair?.reportNotes && (
                <div className="dispatch-form-group">
                  <label>Ghi chú của KTV:</label>
                  <p className="ktv-note-text">{onSiteRepair.reportNotes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="owner-unrepairable-flow">
              <div className="owner-alert-danger">
                <AlertTriangle size={18} />
                <div>
                  <strong>Xác nhận kết quả: Không thể sửa chữa</strong>
                  <p>
                    Kỹ thuật viên xác nhận đàn không thể khắc phục tại chỗ.
                    <br />
                    Lý do: <em>"{onSiteRepair?.unrepairableReason || 'Không thể sửa chữa tận nơi'}"</em>
                  </p>
                  <p>
                    Khi Owner duyệt:
                    <br />
                    1. Sales Staff có thể yêu cầu hoàn hàng. Owner phân công sau khi hàng về kho.
                    <br />
                    2. KTV kiểm tra hàng hoàn; Staff cất hàng sau khi KTV xử lý xong.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="dispatch-modal-footer">
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
          >Đóng</button>
          {isRepaired ? (
            <button
              type="button"
              className="btn-primary"
              onClick={handleConfirmRepaired}
            >
              <CheckCircle2 size={16} /> Duyệt chốt linh kiện & Tạo phiếu xuất (Đã giao)
            </button>
          ) : (
            <button
              type="button"
              className="btn-danger"
              onClick={handleConfirmUnrepairable}
            >
              <AlertTriangle size={16} /> Duyệt báo cáo không thể sửa
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// 5. Card Đơn đang xuất
function DispatchOrderCard({
  order,
  handover,
  locations,
  technicianUsers,
  warehouseStaffUsers,
  spareParts,
  userRole,
  currentUser,
  onUpdate,
  onWarrantyChanged,
}) {
  const isSale = ['SALE_STAFF', 'SALE'].includes(userRole);
  const pendingDispatch = order.status === 'PendingDispatch';
  const effectiveTechnicians = technicianUsers || warehouseStaffUsers || [];
  const [isCollapsed, setIsCollapsed] = useState(false);
  // Modals state
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [deliveryModalMode, setDeliveryModalMode] = useState('edit');
  const [exportingReceipt, setExportingReceipt] = useState(false);
  const [exportingInvoice, setExportingInvoice] = useState(false);
  const [showCustomerReceivedModal, setShowCustomerReceivedModal] = useState(false);
  const [showAssignRepairModal, setShowAssignRepairModal] = useState(false);
  const [showDirectReturnModal, setShowDirectReturnModal] = useState(false);
  const [showReceiveReturnModal, setShowReceiveReturnModal] = useState(false);
  const [showCancelReturnModal, setShowCancelReturnModal] = useState(false);
  const [cancellingReturn, setCancellingReturn] = useState(false);
  const [cancelReturnError, setCancelReturnError] = useState('');
  const [showInspectionReportModal, setShowInspectionReportModal] = useState(false);
  const [showOwnerReviewModal, setShowOwnerReviewModal] = useState(false);

  const canReturn = order.items.some((i) => i.canReturn);
  const partiallyReturned =
    order.items.some((item) => item.returnedToWarehouse) &&
    order.items.some((item) => !item.returnedToWarehouse);
  const accessories = Array.isArray(order.accessories) ? order.accessories : [];
  const groupedAccessories = groupDispatchAccessories(accessories);
  const warrantyItems = order.items.filter((item) => !item.returnedToWarehouse);
  const warrantyDates = [
    ...new Set(warrantyItems.map((item) => item.warrantyExpirationDate).filter(Boolean)),
  ];
  const missingWarrantyCount = warrantyItems.filter((item) => !item.warrantyExpirationDate).length;
  const accessoryQuantity = accessories.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const returnedAccessoryQuantity = accessories.reduce((sum, item) => {
    const quantity = Math.max(0, Number(item.quantity) || 0);
    const returned = item.returnedToStock
      ? quantity
      : Math.max(0, Number(item.returnedQuantity) || 0);
    return sum + Math.min(quantity, returned);
  }, 0);

  // Parse Saved Delivery Info
  const savedDeliveryInfo = useMemo(() => {
    if (!order.deliveryInfo) {
      return null;
    }
    try {
      return typeof order.deliveryInfo === 'string'
        ? JSON.parse(order.deliveryInfo)
        : order.deliveryInfo;
    } catch {
      return null;
    }
  }, [order.deliveryInfo]);

  // Combined Delivery Info: tự động điền từ Biên bản bàn giao nếu chưa nhập hoặc còn trống
  const deliveryInfo = useMemo(() => {
    const fromHandover = handover || order.handoverInfo;
    if (
      savedDeliveryInfo &&
      (savedDeliveryInfo.recipientName || savedDeliveryInfo.recipientAddress)
    ) {
      return {
        ...savedDeliveryInfo,
        handoverCode: savedDeliveryInfo.handoverCode || fromHandover?.handoverCode,
      };
    }
    if (fromHandover) {
      return {
        carrierName: savedDeliveryInfo?.carrierName || 'Nhân viên giao nhận',
        recipientName: fromHandover.customerName || '',
        recipientPhone: fromHandover.customerPhone || '',
        recipientAddress: fromHandover.deliveryAddress || '',
        taxOrCccd: savedDeliveryInfo?.taxOrCccd || '',
        companyName: savedDeliveryInfo?.companyName || '',
        recipientEmail: savedDeliveryInfo?.recipientEmail || '',
        deliveryNotes: fromHandover.notes || savedDeliveryInfo?.deliveryNotes || '',
        isAutoFilledFromHandover: true,
        handoverCode: fromHandover.handoverCode,
      };
    }
    return savedDeliveryInfo;
  }, [savedDeliveryInfo, handover, order.handoverInfo]);
  const deliveryMapUrl = getDeliveryMapUrl(deliveryInfo);
  const customerReceivedAt = order.customerReceivedAt || deliveryInfo?.customerReceivedAt;
  const customerHasReceived = Boolean(customerReceivedAt);
  const autoCompleteAt =
    order.autoCompleteAt ||
    (customerReceivedAt && Number.isFinite(new Date(customerReceivedAt).getTime())
      ? new Date(new Date(customerReceivedAt).getTime() + 7 * 86400000).toISOString()
      : null);
  const returnDeadlineAt = order.returnDeadlineAt || autoCompleteAt;
  const [returnWindowClock, setReturnWindowClock] = useState(Date.now());
  useEffect(() => {
    setReturnWindowClock(Date.now());
    const remaining = new Date(returnDeadlineAt).getTime() - Date.now();
    if (!Number.isFinite(remaining) || remaining <= 0) {
      return;
    }
    const timer = setTimeout(
      () => setReturnWindowClock(Date.now()),
      Math.min(remaining + 50, 2147483647),
    );
    return () => clearTimeout(timer);
  }, [returnDeadlineAt]);
  const isReturnWindowOpen =
    customerHasReceived &&
    returnWindowClock >= new Date(customerReceivedAt).getTime() &&
    returnWindowClock < new Date(returnDeadlineAt).getTime();

  // Parse Direct Return
  const directReturn = useMemo(() => {
    if (!order.directReturn) {
      return null;
    }
    try {
      return typeof order.directReturn === 'string'
        ? JSON.parse(order.directReturn)
        : order.directReturn;
    } catch {
      return null;
    }
  }, [order.directReturn, order.dispatchOrderId]);

  // Parse On-Site Repair
  const onSiteRepair = useMemo(() => {
    if (!order.onSiteRepair) {
      return null;
    }
    try {
      return typeof order.onSiteRepair === 'string'
        ? JSON.parse(order.onSiteRepair)
        : order.onSiteRepair;
    } catch {
      return null;
    }
  }, [order.onSiteRepair, order.dispatchOrderId]);

  // Workflow state comes exclusively from the backend. Remove legacy browser
  // mirrors so reused dispatch IDs cannot inherit another order's history.
  useEffect(() => {
    try {
      localStorage.removeItem(`pb_dispatch_return_${order.dispatchOrderId}`);
      localStorage.removeItem(`pb_dispatch_repair_${order.dispatchOrderId}`);
    } catch {}
  }, [order.dispatchOrderId]);

  // Kiểm tra đơn hàng có đang trong quá trình sửa chữa tận nơi hay không
  const isRepairInProgress = Boolean(
    onSiteRepair &&
    onSiteRepair.status !== 'Cancelled' &&
    (['Requested', 'Assigned', 'MaterialsIssued', 'Reported', 'InProgress'].includes(
      onSiteRepair.status,
    ) ||
      (onSiteRepair.hasSurplusParts && !onSiteRepair.sparePartsReturned)),
  );
  const isAwaitingOnSiteStorage =
    onSiteRepair?.status !== 'Cancelled' &&
    onSiteRepair?.repairResult === 'Unrepairable' &&
    !onSiteRepair?.liquidationStoredAt &&
    directReturn?.status !== 'Cancelled';

  // Kiểm tra đơn hàng có đang trong flow hoàn hàng trực tiếp hay không
  const isReturnInProgress = Boolean(
    directReturn &&
    ['ReturnRequested', 'ArrivedAtWarehouse', 'RepairAssigned', 'InspectionAssigned'].includes(
      directReturn.status,
    ),
  );

  // Quyền hạn
  const canAssignRepair = ['SALE_STAFF', 'SALE'].includes(userRole);
  const canReportRepair = [
    'REPAIR_TECHNICIAN',
    'TECHNICIAN',
    'WAREHOUSE_STAFF',
    'STAFF',
    'BUSINESS_OWNER',
    'OWNER',
    'ADMIN',
    'MANAGER',
    'WAREHOUSE_MANAGER',
  ].includes(userRole);
  const canReviewRepair = [
    'BUSINESS_OWNER',
    'OWNER',
    'ADMIN',
    'MANAGER',
    'WAREHOUSE_MANAGER',
  ].includes(userRole);

  // Handlers
  const handleExportInvoice = async () => {
    if (exportingInvoice) {
      return;
    }
    setExportingInvoice(true);
    try {
      await downloadDispatchInvoice(order.dispatchOrderId, order.orderCode, true);
    } catch (cause) {
      await modal.alert(cause.message, 'Không thể xuất Excel hóa đơn', { variant: 'danger' });
    } finally {
      setExportingInvoice(false);
    }
  };

  const handleExportReceipt = async () => {
    if (exportingReceipt) {
      return;
    }
    setExportingReceipt(true);
    try {
      const [orders, outbound] = await Promise.all([
        businessGet('dispatch-orders'),
        outboundOrderService.getById(order.outboundOrderId),
      ]);
      const latest = (Array.isArray(orders) ? orders : []).find(
        (item) => Number(item.dispatchOrderId) === Number(order.dispatchOrderId),
      );
      if (
        !latest ||
        !['PendingDispatch', 'Delivering', 'Delivered', 'Returning', 'Returned'].includes(
          latest.status,
        )
      ) {
        throw new Error(
          'Đơn không còn ở trạng thái cho phép xuất phiếu kho. Vui lòng tải lại trang.',
        );
      }
      let latestDelivery = {};
      try {
        latestDelivery =
          typeof latest.deliveryInfo === 'string'
            ? JSON.parse(latest.deliveryInfo)
            : latest.deliveryInfo || {};
      } catch {
        /* Use the order's recipient details. */
      }
      const bytes = serializeDispatchReceipt(
        buildDispatchReceiptWorkbook(latest, outbound, [], latestDelivery),
      );
      const blob = new Blob([new Uint8Array(bytes)], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Phieu_xuat_kho_${String(latest.orderCode || latest.dispatchCode).replace(/[^\w.-]/g, '_')}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      await modal.alert(
        businessError(cause) || cause.message || 'Không thể tạo phiếu xuất kho.',
        'Không thể xuất Excel',
        { variant: 'danger' },
      );
    } finally {
      setExportingReceipt(false);
    }
  };

  const handleDeliverySubmit = async (confirmedDeliveryInfo) => {
    const serializedDeliveryInfo = JSON.stringify({ ...deliveryInfo, ...confirmedDeliveryInfo });
    const saved = await onUpdate(order, {
      ...(deliveryModalMode === 'export' ? { status: 'Delivering' } : {}),
      deliveryInfo: serializedDeliveryInfo,
    });
    if (saved) {
      setShowDeliveryModal(false);
    }
    return saved;
  };

  const handleAssignRepairSubmit = async (repairData) => {
    const saved = await onUpdate(order, {
      onSiteRepair: JSON.stringify(repairData),
    });
    if (saved) {
      setShowAssignRepairModal(false);
    }
    return saved;
  };

  const handleDirectReturnSubmit = (data) => {
    const nextDirectReturn = {
      status: 'ReturnRequested',
      reason: data.reason,
      instrumentIds: data.instrumentIds,
      requestedAt: new Date().toISOString(),
      requestedBy: currentUser?.fullName || currentUser?.username || 'Sale Staff',
      requestedByUserId: currentUser?.userId,
      requestedByRole: userRole,
    };
    return onUpdate(order, {
      status: 'Returning',
      directReturn: JSON.stringify(nextDirectReturn),
      ...(onSiteRepair?.status === 'Approved'
        ? {}
        : {
            onSiteRepair: JSON.stringify({
              status: 'Cancelled',
              reason: data.reason,
              notes: `Khách hàng từ chối tiếp nhận sửa chữa — Hoàn hàng trực tiếp (${data.reason})`,
              cancelledAt: new Date().toISOString(),
            }),
          }),
    });
  };

  const handleMarkArrivedAtWarehouse = (
    returnLocationId,
    accessoryReturns,
    accessoriesOnly,
    inspection = {},
  ) =>
    onUpdate(
      order,
      accessoriesOnly
        ? {
            receiveReturnAccessoriesOnly: true,
            accessoryReturns,
          }
        : {
            status: 'Returned',
            returnLocationId: returnLocationId || null,
            receiveIntoLiquidation: true,
            accessoryReturns,
            ...inspection,
          },
    );

  const handleCancelReturn = async () => {
    if (cancellingReturn) {
      return;
    }
    setCancellingReturn(true);
    setCancelReturnError('');
    try {
      const saved = await onUpdate(order, { cancelReturn: true });
      if (saved) {
        setShowCancelReturnModal(false);
      } else {
        setCancelReturnError(
          'Chưa hủy được yêu cầu hoàn. Vui lòng kiểm tra thông báo lỗi và tải lại đơn.',
        );
      }
    } catch (error) {
      setCancelReturnError(error.message || 'Không thể hủy yêu cầu hoàn.');
    } finally {
      setCancellingReturn(false);
    }
  };

  const handleInspectionReportSubmit = async (reportData) => {
    if (reportData.inspectionResults) {
      return onUpdate(order, { returnInspectionResults: reportData.inspectionResults });
    }
    const isMatched = reportData.isProductMatched;
    const isRep = reportData.isRepairable;
    const updated = {
      ...directReturn,
      status: isMatched ? 'Completed' : 'Rejected',
      isProductMatched: isMatched,
      isRepairable: isRep,
      returnLocationId: reportData.returnLocationId,
      notes: reportData.notes,
      priorRepairCost: reportData.priorRepairCost,
      newPurchasePrice: reportData.newPurchasePrice,
      inspectedAt: new Date().toISOString(),
      inspectedBy: currentUser?.fullName || directReturn?.technicianName || 'Kỹ thuật viên',
    };

    onUpdate(order, {
      status: 'Returned',
      returnLocationId: reportData.returnLocationId,
      returnCondition: isMatched && isRep ? 'Used' : 'Unrepairable',
      directReturn: JSON.stringify(updated),
    });
    setShowInspectionReportModal(false);
  };

  const handleOwnerApproveRepaired = (finalParts) => {
    const pickingSlip = repairOutboundService.createDispatchRepairOutbound({
      dispatchOrderId: order.dispatchOrderId,
      outboundOrderId: order.outboundOrderId,
      orderCode: order.orderCode,
      instrument:
        order.items.find((item) => onSiteRepair?.instrumentIds?.includes(item.instrumentId)) ||
        order.items[0],
      staffId: onSiteRepair.staffId,
      staffName: onSiteRepair.staffName,
      approvedBy: currentUser?.fullName || 'Owner',
      parts: finalParts,
      remarks: `Xuất linh kiện sửa chữa tận nơi cho khách (Đơn xuất ${order.orderCode || order.outboundOrderId})`,
    });

    const updatedOnSite = {
      ...onSiteRepair,
      status: 'Approved',
      repairResult: 'Repaired',
      parts: finalParts,
      pickingSlipCode: pickingSlip.orderCode,
      reviewedAt: new Date().toISOString(),
      reviewedBy: currentUser?.fullName || 'Owner',
    };

    onUpdate(order, {
      status: 'Delivered',
      onSiteRepair: JSON.stringify(updatedOnSite),
    });
    setShowOwnerReviewModal(false);
  };

  const handleOwnerApproveUnrepairable = async () => {
    const saved = await onUpdate(order, {
      onSiteRepair: JSON.stringify({
        ...onSiteRepair,
        status: 'Approved',
        reviewedAt: new Date().toISOString(),
        reviewedBy: currentUser?.fullName || 'Owner',
      }),
    });
    if (saved) {
      setShowOwnerReviewModal(false);
    }
  };

  return (
    <article className="dispatch-card dispatch-card-readable">
      <div className="dispatch-card-header">
        <div className="dispatch-card-title-group">
          <div className="dispatch-code-badge">
            <Truck size={16} />
            <span>{order.dispatchCode}</span>
          </div>
          <Link
            to={`/outbound-orders/${order.outboundOrderId}`}
            className="dispatch-outbound-link"
            title="Xem chi tiết phiếu xuất kho"
          >
            <FileText size={14} />
            <span>Phiếu xuất {order.orderCode}</span>
          </Link>
          <span className="dispatch-created-time">
            <Clock size={13} />
            Tạo lúc {businessDate(order.createdAt, true)}
          </span>
        </div>
        <div className="dispatch-status-badges">
          {directReturn && directReturn.status && directReturn.status !== 'Cancelled' ? (
            <span className={`dispatch-badge return-${directReturn.status.toLowerCase()}`}>
              <span className="badge-dot" />
              {directReturn.status === 'ReturnRequested' && 'Đang chuyển hoàn'}
              {directReturn.status === 'ArrivedAtWarehouse' && 'Đơn hoàn đã về đến kho'}
              {directReturn.status === 'InspectionAssigned' && 'Chờ KTV kiểm tra hoàn'}
              {directReturn.status === 'RepairAssigned' && 'Đã phân công sửa và cất hàng'}
              {directReturn.status === 'Completed' &&
                (partiallyReturned ? 'Đã hoàn một phần' : 'Đã hoàn hàng')}
              {directReturn.status === 'Rejected' && 'Từ chối hoàn hàng'}
            </span>
          ) : (
            <span className={`dispatch-badge ${order.status}`}>
              <span className="badge-dot" />
              {deliveryLabels[order.status] || order.status}
            </span>
          )}
          <button
            type="button"
            className="dispatch-card-collapse-btn"
            title={isCollapsed ? 'Mở rộng đơn giao hàng' : 'Thu gọn đơn giao hàng'}
            aria-label={isCollapsed ? 'Mở rộng đơn giao hàng' : 'Thu gọn đơn giao hàng'}
            aria-expanded={!isCollapsed}
            aria-controls={`dispatch-card-body-${order.dispatchOrderId}`}
            onClick={() => setIsCollapsed((value) => !value)}
          >
            {isCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
          </button>
        </div>
      </div>

      <div
        id={`dispatch-card-body-${order.dispatchOrderId}`}
        className={`dispatch-card-collapsible${isCollapsed ? ' is-collapsed' : ''}`}
      >
        <section
          className="dispatch-order-overview"
          aria-label="Thông tin chính của đơn hàng"
        >
          <div className="dispatch-overview-customer">
            <span className="dispatch-overview-label">Khách hàng</span>
            <strong>{deliveryInfo?.recipientName || order.customerName || 'Chưa cập nhật'}</strong>
            <span>
              <Phone size={14} /> {deliveryInfo?.recipientPhone || order.customerPhone || 'Chưa cập nhật số điện thoại'}
            </span>
            <span>
              <MapPin size={14} /> {deliveryInfo?.recipientAddress || 'Chưa cập nhật địa chỉ'}
            </span>
            {deliveryMapUrl && (
              <a
                className="dispatch-delivery-map-link"
                href={deliveryMapUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink size={14} />Mở vị trí giao hàng trên bản đồ
          </a>
            )}
            {deliveryInfo && (
              <details className="dispatch-overview-delivery">
                <summary>
                  <span>
                    <Truck
                      size={16}
                      aria-hidden="true"
                    /> Giao hàng và hóa đơn</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                  />
                </summary>
                <dl className="dispatch-delivery-fields">
                  <div>
                    <dt>Người / Đơn vị giao hàng</dt>
                    <dd>{deliveryInfo.carrierName || 'Nhân viên giao nhận'}</dd>
                  </div>
                  {deliveryInfo.taxOrCccd && (
                    <div>
                      <dt>MST / CCCD</dt>
                      <dd>{deliveryInfo.taxOrCccd}</dd>
                    </div>
                  )}
                  {deliveryInfo.companyName && (
                    <div>
                      <dt>Đơn vị xuất hóa đơn</dt>
                      <dd>{deliveryInfo.companyName}</dd>
                    </div>
                  )}
                  {deliveryInfo.recipientEmail && (
                    <div>
                      <dt>Email</dt>
                      <dd>{deliveryInfo.recipientEmail}</dd>
                    </div>
                  )}
                  {deliveryInfo.deliveryNotes && (
                    <div>
                      <dt>Ghi chú giao hàng</dt>
                      <dd>{deliveryInfo.deliveryNotes}</dd>
                    </div>
                  )}
                </dl>
                <div className="dispatch-delivery-actions">
                  {deliveryInfo.isAutoFilledFromHandover && (
                    <span
                      className="delivery-autofill-pill"
                      title="Thông tin người nhận được tự động điền từ Biên bản bàn giao"
                    >
                      <Sparkles size={12} /> Bàn giao #{deliveryInfo.handoverCode}
                    </span>
                  )}
                  <button
                    type="button"
                    className="delivery-edit-btn"
                    disabled={!pendingDispatch}
                    title={
                      pendingDispatch
                        ? 'Sửa thông tin giao hàng'
                        : 'Thông tin giao hàng đã được chốt khi tạo đơn xuất'
                    }
                    onClick={() => {
                      setDeliveryModalMode('edit');
                      setShowDeliveryModal(true);
                    }}
                  >
                    <Edit3 size={14} /> Sửa thông tin giao hàng
                </button>
                </div>
              </details>
            )}
          </div>
          <div className="dispatch-overview-inventory">
            <div className="dispatch-overview-counts">
              <div>
                <span>Đơn ban đầu</span>
                <strong>{order.items.length} đàn</strong>
                <strong>{accessoryQuantity} phụ kiện</strong>
              </div>
              <div className="received">
                <span>Đã nhận hoàn</span>
                <strong>{order.items.filter((item) => item.returnedToWarehouse).length} đàn</strong>
                <strong>{returnedAccessoryQuantity} phụ kiện</strong>
                <small>Đã nhập lại kho</small>
              </div>
              <div>
                <span>
                  {customerHasReceived && !isReturnInProgress ? 'Khách đang giữ' : 'Chưa nhập hoàn'}
                </span>
                <strong>
                  {order.items.filter((item) => !item.returnedToWarehouse).length} đàn</strong>
                <strong>{accessoryQuantity - returnedAccessoryQuantity} phụ kiện</strong>
                <small>
                  {customerHasReceived ? 'Ngoài kho' : deliveryLabels[order.status] || order.status}
                </small>
              </div>
            </div>
          </div>
          {order.items.some((item) => item.returnedToWarehouse) && (
            <div className="dispatch-overview-returned">
              <div>
                <PackageCheck size={17} />
                <strong>Đã nhận lại vào kho</strong>
              </div>
              <div className="dispatch-overview-instruments">
                {order.items
                  .filter((item) => item.returnedToWarehouse)
                  .map((item) => (
                    <span key={item.instrumentId}>
                      {[item.brandName, item.modelName].filter(Boolean).join(' ')} <b>SN {item.serialNumber || item.instrumentId}</b>
                    </span>
                  ))}
              </div>
              {accessories.some((item) => Number(item.returnedQuantity) > 0) && (
                <small>Phụ kiện đã nhập lại: {accessories
                    .filter((item) => Number(item.returnedQuantity) > 0)
                    .map(
                      (item) =>
                        `${item.accessoryName}: ${item.returnedQuantity} ${item.unit || 'Cái'}`,
                    )
                    .join(' · ')}
                </small>
              )}
              {directReturn?.returnLocationName && (
                <small>
                  <MapPin size={13} /> Vị trí nhận hoàn lần này: {directReturn.returnLocationName}
                </small>
              )}
            </div>
          )}
          {partiallyReturned && (
            <div className="dispatch-overview-remaining">
              <strong>
                {customerHasReceived && !isReturnInProgress
                  ? 'Đàn còn ở khách'
                  : 'Đàn chưa nhập hoàn'}
              </strong>
              <div className="dispatch-overview-instruments">
                {order.items
                  .filter((item) => !item.returnedToWarehouse)
                  .map((item) => (
                    <span key={item.instrumentId}>
                      {[item.brandName, item.modelName].filter(Boolean).join(' ')} <b>SN {item.serialNumber || item.instrumentId}</b>
                    </span>
                  ))}
              </div>
            </div>
          )}
        </section>

        {/* Danh sách sản phẩm trong đơn */}
        <details className="dispatch-items-details">
          <summary>
            <div className="summary-left">
              <span className="summary-title">Danh sách sản phẩm</span>
              <span className="summary-count-chip">
                {order.items.length} đàn · {accessoryQuantity} phụ kiện</span>
            </div>
            <span className="summary-toggle-icon">
              <ChevronDown size={18} />
            </span>
          </summary>
          <div className="dispatch-table-container">
            <table className="dispatch-table">
              <thead>
                <tr>
                  <th>Mã / Serial</th>
                  <th>Sản phẩm</th>
                  <th>Tình trạng khi xuất</th>
                  <th>Trạng thái hiện tại</th>
                  <th>Hoàn hàng</th>
                </tr>
              </thead>
              <tbody>
                {order.items.map((i) => {
                  const attachedAccessories = groupDispatchAccessories(
                    accessories.filter(
                      (accessory) =>
                        attachedInstrumentIdFromAccessory(accessory) === Number(i.instrumentId),
                    ),
                  );
                  return (
                    <tr key={i.outboundOrderItemId}>
                      <td>
                        <span className="serial-badge">{i.serialNumber || 'Chưa có serial'}</span>
                      </td>
                      <td>
                        <span className="brand-model-text">
                          <strong>{i.brandName}</strong> · {i.modelName}
                        </span>
                        {attachedAccessories.length > 0 && (
                          <div className="dispatch-instrument-accessories">
                            <span>Phụ kiện:</span>
                            {attachedAccessories.map((accessory) => (
                              <div key={accessory.displayKey}>
                                {accessory.accessoryName || 'Phụ kiện'} × {accessory.quantity} {accessory.unit || 'Cái'}
                                {accessory.returnedQuantity > 0 &&
                                  ` (đã hoàn ${accessory.returnedQuantity})`}
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="table-condition-pill">{conditionLabel(i.condition)}</span>
                      </td>
                      <td>
                        <span className="table-status-pill">Đã xuất</span>
                      </td>
                      <td>
                        {i.returnedToWarehouse ? (
                          <span className="return-eligible-tag true">Đã nhận lại vào kho</span>
                        ) : i.canReturn && isReturnWindowOpen ? (
                          <span className="return-eligible-tag true">Được nhận hoàn</span>
                        ) : i.canReturn ? (
                          <span className="return-eligible-tag false">
                            {customerHasReceived ? 'Đã hết hạn hoàn' : 'Chưa xác nhận nhận hàng'}
                          </span>
                        ) : (
                          <span className="return-eligible-tag false">Hàng thanh lý — không hoàn</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {groupedAccessories.map((item) => (
                  <tr key={`accessory-${item.displayKey}`}>
                    <td>
                      <span className="serial-badge">
                        {item.accessoryCode || `PK-${item.accessoryId}`}
                      </span>
                    </td>
                    <td>
                      <span className="brand-model-text">
                        <strong>{item.accessoryName || 'Phụ kiện'}</strong> · SL: {item.quantity} {item.unit || 'Cái'}
                      </span>
                    </td>
                    <td>
                      <span className="table-condition-pill">Phụ kiện</span>
                    </td>
                    <td>
                      <span className="table-status-pill">Đã xuất</span>
                    </td>
                    <td>
                      <span className="return-eligible-tag false">
                        {item.returnedQuantity > 0
                          ? `Đã nhận hoàn ${item.returnedQuantity}/${item.quantity}`
                          : 'Theo số đàn nhận hoàn'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        {/* Banner Sửa chữa tận nơi của Repair Technician */}
        {(isSale
          ? onSiteRepairRequests(order)
          : Array.isArray(order.onSiteRepairHistory)
            ? order.onSiteRepairHistory
            : []
        ).length > 0 && (
          <details
            className="dispatch-sale-repair-request"
            aria-label="Yêu cầu sửa chữa của khách"
          >
            <summary className="dispatch-sale-repair-request-header">
              <span className="dispatch-sale-repair-request-icon">
                <Wrench size={18} />
              </span>
              <div>
                <span className="dispatch-sale-repair-request-eyebrow">Sửa chữa tận nơi</span>
                <strong>Yêu cầu sửa chữa của khách</strong>
              </div>
              <span className="dispatch-sale-repair-request-status status-assigned">
                {(isSale ? onSiteRepairRequests(order) : order.onSiteRepairHistory).length} yêu cầu</span>
              <ChevronDown
                size={18}
                className="dispatch-sale-request-chevron"
                aria-hidden="true"
              />
            </summary>
            <div className="warranty-history-list">
              {(isSale ? onSiteRepairRequests(order) : order.onSiteRepairHistory).map(
                (repair, index) => (
                  <section
                    className="warranty-history-item"
                    key={`${repair.requestedAt || index}-${index}`}
                  >
                    <div className="warranty-history-item-header">
                      <strong>
                        {(repair.instrumentIds || [])
                          .map((instrumentId) => {
                            const instrument = (order.items || []).find(
                              (item) => Number(item.instrumentId) === Number(instrumentId),
                            );
                            return instrument
                              ? `${instrument.modelName || 'Đàn'} · ${instrument.serialNumber || `#${instrumentId}`}`
                              : `Đàn #${instrumentId}`;
                          })
                          .join(', ') || 'Đàn cần sửa chữa'}
                      </strong>
                      <span
                        className={`dispatch-sale-repair-request-status status-${String(repair.status || '').toLowerCase()}`}
                      >
                        {repair.status === 'Requested'
                          ? 'Chờ phân công KTV'
                          : repair.status === 'Cancelled'
                            ? 'Đã hủy'
                            : repair.status === 'Approved'
                              ? 'Đã có kết quả'
                              : 'Đang xử lý'}
                      </span>
                    </div>
                    <div className="dispatch-sale-repair-request-body">
                      <span>Mô tả sự cố / yêu cầu</span>
                      <p>{repair.issueDescription || 'Đã ghi nhận yêu cầu sửa chữa.'}</p>
                      <div className="dispatch-sale-repair-request-meta">
                        <Wrench size={14} />
                        <span>
                          {repair.status === 'Requested'
                            ? 'Chưa phân công kỹ thuật viên.'
                            : repair.status === 'Cancelled'
                              ? 'Yêu cầu đã hủy.'
                              : repair.status === 'Approved'
                                ? `KTV phụ trách: ${repair.staffName || 'Đang cập nhật'} · ${onSiteRepairResultLabel(repair)}.`
                                : `KTV phụ trách: ${repair.staffName || 'Đang cập nhật'}.`}
                        </span>
                      </div>
                    </div>
                    <OnSiteLiquidationStatus repair={repair} locations={locations} />
                    {isSale ? (
                      repair.instrumentReports?.length > 0 && (
                        <div className="dispatch-sale-repair-request-meta dispatch-sale-repair-results">
                          {repair.instrumentReports.map((report) => (
                            <span key={report.instrumentId}>
                              {report.modelName || 'Đàn'} · {report.serialNumber || `#${report.instrumentId}`}: {report.repairResult === 'Repaired' ? 'Đã sửa chữa' : report.repairResult === 'Unrepairable' ? 'Không thể sửa chữa' : 'Chưa có kết quả'}
                            </span>
                          ))}
                        </div>
                      )
                    ) : <OnSiteInstrumentReports reports={repair.instrumentReports} />}
                    {isSale &&
                      onSiteRepair &&
                      index === (order.onSiteRepairHistory?.length || 0) &&
                      repair.status === 'Requested' && (
                        <div className="dispatch-sale-repair-request-actions">
                          <button
                            type="button"
                            className="dispatch-action-btn primary"
                            onClick={() => setShowAssignRepairModal(true)}
                          >
                            <Wrench size={16} /> Giao KTV sửa chữa
          </button>
                        </div>
                      )}
                  </section>
                ),
              )}
            </div>
          </details>
        )}
        {!isSale && onSiteRepair && (
          <details
            open={
              !['Approved', 'Cancelled'].includes(onSiteRepair.status) ||
              (onSiteRepair.hasSurplusParts && !onSiteRepair.sparePartsReturned)
            }
            className={`dispatch-repair-banner dispatch-workflow-details repair-status-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'unrepairable' : ''}`}
          >
            <summary className="repair-banner-header">
              <div className="repair-banner-title">
                <div className="repair-title-icon">
                  <Wrench size={18} />
                </div>
                <div className="repair-title-text">
                  <strong>Sửa chữa tận nơi</strong>
                  <span className="repair-staff-sub">
                  Kỹ thuật viên: <b>{onSiteRepair.staffName || 'Kỹ thuật viên'}</b>
                    {onSiteRepair.deadline && (
                      <span> · Hạn xử lý: <b>{onSiteRepair.deadline}</b>
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <span
                className={`repair-status-pill tag-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'tag-unrepairable' : ''}`}
              >
                {onSiteRepair.status === 'Requested' && 'Chờ Sales phân công KTV'}
                {onSiteRepair.status === 'Assigned' && 'Chờ xuất LK mang theo'}
                {onSiteRepair.status === 'MaterialsIssued' && 'Đã xuất LK (Đang sửa tận nơi)'}
                {onSiteRepair.status === 'Reported' && 'Đã có báo cáo'}
                {onSiteRepair.status === 'Approved' &&
                  (onSiteRepair.instrumentReports?.length > 1
                    ? `Đã sửa ${onSiteRepair.instrumentReports.filter((report) => report.repairResult === 'Repaired').length}/${onSiteRepair.instrumentReports.length} đàn (Đã duyệt)`
                    : onSiteRepair.repairResult === 'Repaired'
                      ? 'Đã sửa chữa (Đã duyệt)'
                      : 'Không thể sửa (Đã duyệt)')}
              </span>
              <ChevronDown
                size={17}
                className="dispatch-details-chevron"
              />
            </summary>
            <div className="repair-banner-body">
              {Array.isArray(onSiteRepair.instrumentIds) && (
                <div className="repair-issue-box">
                  <small>Đàn được giao sửa chữa:</small>
                  <ul>
                    {order.items
                      .filter((item) => onSiteRepair.instrumentIds.includes(item.instrumentId))
                      .map((item) => (
                        <li key={item.instrumentId}>
                          {item.brandName} {item.modelName} — Serial: {item.serialNumber}
                        </li>
                      ))}
                  </ul>
                </div>
              )}
              {onSiteRepair.issueDescription && (
                <div className="repair-issue-box">
                  <small>Sự cố / Yêu cầu của khách:</small>
                  <p>"{onSiteRepair.issueDescription}"</p>
                </div>
              )}

              {onSiteRepair.status === 'MaterialsIssued' && (
                <div
                  style={{
                    background: '#eff6ff',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    border: '1px solid #bfdbfe',
                    margin: '8px 0',
                  }}
                >
                  <div style={{ fontSize: '13px', color: '#1e40af', fontWeight: 600 }}>
                  📦 Phiếu xuất linh kiện: <strong>{onSiteRepair.pickingSlipCode}</strong> (Tự động duyệt)
                </div>
                  <div style={{ fontSize: '12px', color: '#3b82f6', marginTop: '4px' }}>
                  Kỹ thuật viên đã xuất {onSiteRepair.issuedParts?.length || 0} loại linh kiện mang theo. Đang tiến hành kiểm tra & sửa chữa tại nhà khách.
                </div>
                </div>
              )}

              {onSiteRepair.status === 'Approved' && (
                <div className="repair-approved-summary">
                  <p>
                  Kết quả sửa chữa: <strong
                      style={{
                        color: onSiteRepair.repairResult === 'Repaired' ? '#059669' : '#dc2626',
                      }}
                    >
                      {onSiteRepair.instrumentReports?.length > 1
                        ? 'Đã duyệt kết quả riêng cho từng đàn'
                        : onSiteRepair.repairResult === 'Repaired'
                          ? 'Đã sửa chữa thành công (Tự động duyệt)'
                          : 'Không thể sửa chữa (Đã duyệt thu hồi)'}
                    </strong>
                    {onSiteRepair.approvedAt && (
                      <span style={{ marginLeft: '8px', fontSize: '12px', color: '#64748b' }}>({businessDate(onSiteRepair.approvedAt, true)})</span>
                    )}
                  </p>

                  <OnSiteLiquidationStatus repair={onSiteRepair} locations={locations} />
                  <OnSiteInstrumentReports reports={onSiteRepair.instrumentReports} />
                  {!onSiteRepair.instrumentReports?.length && onSiteRepair.reportNotes?.trim() && (
                    <div style={{ marginTop: '10px' }}>
                      <strong>Phản hồi của kỹ thuật viên:</strong>
                      <p
                        style={{
                          marginTop: '4px',
                          whiteSpace: 'pre-wrap',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {onSiteRepair.reportNotes}
                      </p>
                    </div>
                  )}

                  {onSiteRepair.parts?.length > 0 && (
                    <div style={{ marginTop: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Linh kiện sử dụng:</span>
                      <div
                        style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}
                      >
                        {onSiteRepair.parts.map((p, idx) => (
                          <span
                            key={idx}
                            className="part-chip"
                          >
                            <b>{p.partName}</b> (Dùng: {p.usedQuantity}/{p.issuedQuantity || p.quantity})
                          {p.surplusQuantity > 0 && (
                              <span style={{ color: '#b45309', fontWeight: 700 }}> · Thừa {p.surplusQuantity}
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {onSiteRepair.hasSurplusParts && (
                    <div
                      style={{
                        marginTop: '10px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        background: onSiteRepair.sparePartsReturned ? '#f0fdf4' : '#fffbeb',
                        border: onSiteRepair.sparePartsReturned
                          ? '1px solid #bbf7d0'
                          : '1px solid #fde68a',
                      }}
                    >
                      {onSiteRepair.sparePartsReturned ? (
                        <span
                          style={{
                            color: '#15803d',
                            fontSize: '12px',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <CheckCircle2 size={14} /> Đã hoàn trả linh kiện thừa vào kho lúc {businessDate(onSiteRepair.partsReturnedAt, true)} bởi {onSiteRepair.partsReturnedBy}
                        </span>
                      ) : (
                        <span
                          style={{
                            color: '#b45309',
                            fontSize: '12px',
                            fontWeight: 600,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <AlertTriangle size={14} /> Có linh kiện thừa chưa hoàn trả lại kho phụ tùng
                      </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action buttons cho On-site repair */}
            {(order.status === 'Delivering' || order.status === 'Returning') && (
              <div className="repair-banner-actions">
                {onSiteRepair.status === 'Assigned' && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      width: '100%',
                      gap: '10px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <span style={{ fontSize: '13px', color: '#1e40af' }}>
                    Kỹ thuật viên <strong>{onSiteRepair.staffName}</strong> đang nhận nhiệm vụ. Báo cáo kết quả kiểm tra/sửa chữa sẽ được thực hiện trong màn hình <strong>Nhiệm vụ sửa chữa</strong>.
                  </span>
                    <Link
                      to={`/staff/repair-tasks?type=onsite&id=${order.dispatchOrderId}`}
                      className="dispatch-action-btn secondary"
                      style={{
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Wrench size={14} /> Đi tới Nhiệm vụ sửa chữa
                  </Link>
                  </div>
                )}
                {onSiteRepair.status === 'Reported' && canReviewRepair && (
                  <button
                    type="button"
                    className="dispatch-action-btn warning"
                    onClick={() => setShowOwnerReviewModal(true)}
                  >
                    <ShieldAlert size={15} /> Owner duyệt báo cáo sửa chữa
                </button>
                )}
              </div>
            )}
          </details>
        )}

        {/* Banner Quy trình Hoàn hàng trực tiếp */}
        {directReturn && (
          <details
            open={
              !['Completed', 'Cancelled'].includes(directReturn.status) ||
              getReturnAccessories(order, directReturn).length > 0
            }
            className={`dispatch-repair-banner dispatch-workflow-details dispatch-return-history return-status-${directReturn.status?.toLowerCase()}`}
          >
            <summary className="repair-banner-header">
              <div className="repair-banner-title">
                <div
                  className="repair-title-icon"
                  style={{
                    background: directReturn.status === 'Rejected' ? '#fef2f2' : '#eff6ff',
                    color: directReturn.status === 'Rejected' ? '#dc2626' : '#2563eb',
                  }}
                >
                  <RotateCcw size={18} />
                </div>
                <div className="repair-title-text">
                  <strong>Hoàn hàng{Array.isArray(directReturn.instrumentIds)
                      ? ` · ${directReturn.instrumentIds.length} đàn trong lần này`
                      : ''}
                  </strong>
                  <span className="repair-staff-sub">
                  Yêu cầu bởi: <b>{directReturn.requestedBy || 'Sale Staff'}</b>
                    {directReturn.requestedAt && (
                      <span> · Lúc: <b>{businessDate(directReturn.requestedAt, true)}</b>
                      </span>
                    )}
                  </span>
                </div>
              </div>
              <span
                className={`repair-status-pill ${
                  directReturn.status === 'Cancelled'
                    ? 'tag-assigned'
                    : directReturn.status === 'ReturnRequested'
                      ? 'tag-assigned'
                      : directReturn.status === 'ArrivedAtWarehouse'
                        ? 'tag-materialsissued'
                        : directReturn.status === 'RepairAssigned'
                          ? 'tag-materialsissued'
                          : directReturn.status === 'InspectionAssigned'
                            ? 'tag-reported'
                            : directReturn.status === 'Completed'
                              ? 'tag-approved'
                              : 'tag-unrepairable'
                }`}
              >
                {directReturn.status === 'ReturnRequested' && 'Đang chuyển hoàn về kho'}
                {directReturn.status === 'Cancelled' && 'Đã hủy yêu cầu hoàn'}
                {directReturn.status === 'ArrivedAtWarehouse' &&
                  'Đơn hoàn đã về đến kho (Chờ Owner phân công)'}
                {directReturn.status === 'RepairAssigned' &&
                  'Đã phân công KTV sửa và Staff cất hàng'}
                {directReturn.status === 'InspectionAssigned' && 'Đã phân công KTV kiểm tra'}
                {directReturn.status === 'Completed' &&
                  (partiallyReturned
                    ? 'Đã hoàn một phần'
                    : directReturn.inspectionResults
                      ? 'Đã hoàn tất kiểm tra nhận hoàn'
                      : directReturn.isRepairable
                        ? 'Đã hoàn hàng (Đàn có thể sửa)'
                        : 'Đã hoàn hàng (Chuyển thanh lý)')}
                {directReturn.status === 'Rejected' && 'Từ chối hoàn hàng (Không đúng sản phẩm)'}
              </span>
              <ChevronDown
                size={17}
                className="dispatch-details-chevron"
              />
            </summary>

            <div className="repair-banner-body">
              {directReturn.status === 'Cancelled' && (
                <p>Khách tiếp tục nhận hàng. Đã hủy bởi <strong>{directReturn.cancelledBy || 'Sale'}</strong>
                  {directReturn.cancelledAt &&
                    ` lúc ${businessDate(directReturn.cancelledAt, true)}`}.
                {' '}Hạn hoàn 7 ngày vẫn tính từ lần xác nhận khách nhận hàng ban đầu.
              </p>
              )}
              {directReturn.reason && (
                <div className="repair-issue-box">
                  <small>Lý do khách hàng yêu cầu hoàn:</small>
                  <p>"{directReturn.reason}"</p>
                </div>
              )}
              {Array.isArray(directReturn.instrumentIds) && (
                <p>Đàn hoàn trong lần này: <strong>
                    {order.items
                      .filter((item) =>
                        directReturn.instrumentIds.some(
                          (id) => String(id) === String(item.instrumentId),
                        ),
                      )
                      .map(
                        (item) =>
                          `${item.modelName || 'Đàn'} · Serial ${item.serialNumber || item.instrumentId}`,
                      )
                      .join('; ')}
                  </strong>
                </p>
              )}

              {directReturn.arrivedAt && (
                <div
                  style={{
                    fontSize: '13px',
                    color: '#166534',
                    background: '#f0fdf4',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #bbf7d0',
                    margin: '8px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <CheckCircle2 size={16} />
                  <span>Đơn hoàn đã về đến kho lúc <strong>{businessDate(directReturn.arrivedAt, true)}</strong> (Xác nhận bởi: <strong>{directReturn.arrivedBy}</strong>)</span>
                </div>
              )}

              {!isSale && directReturn.technicianName && (
                <div
                  style={{
                    fontSize: '13px',
                    color: '#1e40af',
                    background: '#eff6ff',
                    padding: '8px 12px',
                    borderRadius: '6px',
                    border: '1px solid #bfdbfe',
                    margin: '8px 0',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <Wrench size={16} />
                  <span>Kỹ thuật viên phụ trách kiểm tra: <strong>{directReturn.technicianName}</strong>
                  </span>
                </div>
              )}

              {isSale && directReturn.status === 'Completed' && (
                <p>Đã hoàn tất nhập lại hàng vào kho.</p>
              )}
              {!isSale && directReturn.status === 'Completed' && (
                <div className="repair-approved-summary">
                  <p>
                    {directReturn.receivedIntoLiquidation
                      ? 'Kết quả nhận hoàn: '
                      : 'Kết quả kiểm tra: '}
                    <strong style={{ color: directReturn.isRepairable ? '#059669' : '#b45309' }}>
                      {directReturn.inspectionResults
                        ? 'Đã kiểm tra và xếp vị trí theo kết quả từng đàn'
                        : directReturn.receivedIntoLiquidation
                          ? 'Đã nhận vào kho — Chờ thanh lý'
                          : directReturn.isRepairable
                            ? 'Đúng sản phẩm gửi đi & Có thể sửa chữa (Đã cất kho)'
                            : 'Đúng sản phẩm gửi đi & Không thể sửa (Đã chuyển khu vực thanh lý)'}
                    </strong>
                  </p>
                  {directReturn.returnLocationName && (
                    <p>Vị trí xếp đàn: <strong>{directReturn.returnLocationName}</strong>
                    </p>
                  )}
                  {directReturn.inspectionResults?.map((result) => (
                    <p key={result.instrumentId}>
                  Serial {result.serialNumber}: <strong>
                        {result.decision === 'Resale'
                          ? 'Đàn cũ — Có sẵn để bán lại'
                          : 'Chờ thanh lý'}
                      </strong> — {result.locationName}. {result.notes}
                    </p>
                  ))}
                  {directReturn.receivedAccessories?.length > 0 && (
                    <div>
                      <strong>Phụ kiện đã nhập lại kho:</strong>
                      <ul>
                        {directReturn.receivedAccessories.map((item) => (
                          <li key={item.orderHandoverItemId}>
                            {item.accessoryName}: {item.quantity} {item.unit} — {item.locationName}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {directReturn.isRepairable && !directReturn.inspectionResults && (
                    <div
                      style={{
                        marginTop: '8px',
                        padding: '10px 14px',
                        background: '#f8fafc',
                        borderRadius: '8px',
                        border: '1px solid #e2e8f0',
                      }}
                    >
                      <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Giá nhập mới được tính theo quy định:</div>
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                        {money(order.items[0]?.purchasePrice)} (Giá nhập) + {money(directReturn.priorRepairCost)} (Giá sửa trước) = <span style={{ color: '#059669' }}>
                          {money(directReturn.newPurchasePrice)}
                        </span>
                      </div>
                    </div>
                  )}
                  {!isSale && directReturn.notes && (
                    <div style={{ fontSize: '12px', color: '#475569', marginTop: '6px' }}>
                    Ghi chú KTV: <em>{directReturn.notes}</em>
                    </div>
                  )}
                </div>
              )}

              {directReturn.status === 'Rejected' && (
                <div
                  style={{
                    background: '#fef2f2',
                    border: '1px solid #fee2e2',
                    padding: '10px 14px',
                    borderRadius: '8px',
                    color: '#991b1b',
                    margin: '8px 0',
                  }}
                >
                  <div
                    style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <AlertTriangle size={16} /> Từ chối hoàn hàng: Không đúng sản phẩm gửi đi
                </div>
                  <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  Đàn nhận về không khớp thông tin hoặc serial. Sản phẩm đã được chuyển vào khu vực thanh lý.
                </div>
                  {!isSale && directReturn.notes && (
                    <div style={{ fontSize: '12px', marginTop: '4px' }}>
                    Ghi chú: <em>{directReturn.notes}</em>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action buttons */}
            <div className="repair-banner-actions">
              {!isSale && directReturn.status === 'RepairAssigned' && (
                <Link
                  className="dispatch-action-btn primary"
                  to={`/customer-returns?orderId=${order.outboundOrderId}`}
                >Theo dõi sửa chữa và cất hàng</Link>
              )}
              {directReturn.status === 'Completed' &&
                order.status === 'Returned' &&
                canAssignRepair &&
                getReturnAccessories(order, directReturn).length > 0 && (
                  <button
                    type="button"
                    className="dispatch-action-btn primary"
                    onClick={() => setShowReceiveReturnModal(true)}
                  >
                    <PackageCheck size={15} /> Nhập lại phụ kiện vào kho
              </button>
                )}
              {directReturn.status === 'ReturnRequested' &&
                order.status === 'Returning' &&
                !directReturn.arrivedAt &&
                !order.returnReceivingRecordId &&
                canAssignRepair && (
                  <button
                    type="button"
                    className="dispatch-action-btn secondary"
                    onClick={() => {
                      setCancelReturnError('');
                      setShowCancelReturnModal(true);
                    }}
                  >
                    <X size={15} /> Hủy yêu cầu hoàn
              </button>
                )}
              {directReturn.status === 'ReturnRequested' && canAssignRepair && (
                <button
                  type="button"
                  className="dispatch-action-btn primary"
                  onClick={() => onUpdate(order, { confirmReturnArrival: true })}
                >
                  <PackageCheck size={15} /> Đơn hoàn đã về đến kho
              </button>
              )}

              {directReturn.status === 'ArrivedAtWarehouse' && (
                <span
                  style={{
                    fontSize: '13px',
                    color: '#64748b',
                    fontStyle: 'italic',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Clock size={15} /> Chờ Owner phân công KTV sửa và Staff cất hàng
              </span>
              )}

              {!isSale && directReturn.status === 'InspectionAssigned' && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    gap: '10px',
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: '13px', color: '#1e40af' }}>
                  Kỹ thuật viên <strong>{directReturn.technicianName}</strong> đang nhận nhiệm vụ kiểm tra sản phẩm hoàn tại kho. Báo cáo kết quả kiểm tra được thực hiện tại màn hình <strong>Nhiệm vụ tại xưởng</strong>.
                </span>
                  <Link
                    to={`/staff/repair-tasks?type=workshop&tab=return_inspection&id=${order.dispatchOrderId}`}
                    className="dispatch-action-btn secondary"
                    style={{
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Wrench size={14} /> Đi tới Nhiệm vụ tại xưởng
                </Link>
                </div>
              )}
            </div>
          </details>
        )}

        {/* Thao tác trạng thái đơn hàng */}
        {['Delivering', 'Delivered'].includes(order.status) &&
          customerHasReceived &&
          returnDeadlineAt && (
            <OrderCompletionCountdown
              deadline={returnDeadlineAt}
              completed={order.status === 'Delivered'}
              blockedReason={
                isReturnInProgress
                  ? 'Đơn đang hoàn hàng, hệ thống sẽ không tự chốt.'
                  : isRepairInProgress || isAwaitingOnSiteStorage
                    ? 'Đơn đang cần xử lý sửa chữa/hoàn hàng, hệ thống sẽ không tự chốt.'
                    : ''
              }
            />
          )}
        <WarrantyOrderSection
          order={order}
          technicianUsers={technicianUsers || []}
          isSale={isSale}
          onChanged={onWarrantyChanged}
        >
          {warrantyDates.length > 0 && (
            <div className="dispatch-alert-note info dispatch-warranty-summary">
              <ShieldAlert
                size={17}
                aria-hidden="true"
              />
              <div>
                {warrantyDates.length === 1 && missingWarrantyCount === 0 ? (
                  <strong>Thời gian bảo hành đến: {businessDate(warrantyDates[0])}</strong>
                ) : (
                  <>
                    <strong>Hạn bảo hành các đàn trong đơn</strong>
                    {warrantyDates.map((date) => (
                      <div key={date}>
                        {businessDate(date)}: {warrantyItems
                          .filter((item) => item.warrantyExpirationDate === date)
                          .map((item) => item.serialNumber || `Đàn #${item.instrumentId}`)
                          .join(', ')}
                      </div>
                    ))}
                    {missingWarrantyCount > 0 && (
                      <div>Chưa có hạn bảo hành: {warrantyItems
                          .filter((item) => !item.warrantyExpirationDate)
                          .map((item) => item.serialNumber || `Đàn #${item.instrumentId}`)
                          .join(', ')}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </WarrantyOrderSection>
        <div className="dispatch-order-actions">
          {isSale && order.status === 'PendingDispatch' && (
            <button
              type="button"
              className="dispatch-btn primary"
              disabled={Boolean(order.exporting)}
              onClick={() => {
                setDeliveryModalMode('export');
                setShowDeliveryModal(true);
              }}
              title="Xác nhận xuất hàng khỏi kho và bắt đầu giao hàng"
            >
              <Truck size={16} /> Xuất hàng
          </button>
          )}
          {isSale &&
            ['Delivering', 'Delivered', 'Returning', 'Returned'].includes(order.status) &&
            order.dispatchedAt && (
              <button
                type="button"
                className="dispatch-btn secondary export-file-button export-file-blue"
                onClick={handleExportInvoice}
                disabled={exportingInvoice}
              >
                <FileText size={16} /> {exportingInvoice ? 'Đang tạo file Excel…' : 'Xuất file Invoice'}
              </button>
            )}
          {isSale &&
            ['Delivering', 'Delivered', 'Returning', 'Returned'].includes(order.status) && (
              <button
                type="button"
                className="dispatch-btn secondary export-file-button export-file-green"
                onClick={handleExportReceipt}
                disabled={exportingReceipt}
              >
                <FileText size={16} /> {exportingReceipt ? 'Đang tạo Excel…' : 'Xuất phiếu xuất kho'}
              </button>
            )}
          {order.status === 'Delivering' && !customerHasReceived && (
            <button
              type="button"
              className="dispatch-btn success"
              onClick={() => setShowCustomerReceivedModal(true)}
              title="Xác nhận khách hàng đã nhận được hàng"
            >
              <CheckCircle2 size={16} /> Khách đã nhận hàng
          </button>
          )}

          {order.status === 'Delivering' && customerHasReceived && (
            <>
              <button
                type="button"
                className="dispatch-btn success"
                disabled={isRepairInProgress || isAwaitingOnSiteStorage || isReturnInProgress}
                onClick={() => onUpdate(order, { status: 'Delivered' })}
                title={
                  isReturnInProgress
                    ? 'Đang trong quy trình hoàn hàng trực tiếp — Không thể xác nhận giao hàng'
                    : isRepairInProgress
                      ? 'Đang trong quá trình sửa chữa tận nơi — Không thể xác nhận giao hàng'
                      : isAwaitingOnSiteStorage
                        ? 'Chờ kỹ thuật viên cất đàn không thể sửa vào khu thanh lý'
                        : 'Hoàn thành đơn hàng'
                }
              >
                <CheckCircle2 size={16} /> Hoàn thành Đơn hàng
            </button>
            </>
          )}

          {canAssignRepair &&
            ['Delivering', 'Delivered'].includes(order.status) &&
            isReturnWindowOpen && (
              <button
                type="button"
                className="dispatch-btn warning"
                disabled={
                  isReturnInProgress ||
                  isRepairInProgress ||
                  isAwaitingOnSiteStorage ||
                  !order.items.some((item) => !item.returnedToWarehouse)
                }
                onClick={() => setShowAssignRepairModal(true)}
                title={
                  isRepairInProgress
                    ? 'Chờ yêu cầu sửa chữa hiện tại hoàn tất'
                    : isReturnInProgress
                      ? 'Đang xử lý hoàn hàng'
                      : 'Ghi nhận yêu cầu sửa chữa'
                }
              >
                <Wrench size={16} /> Yêu cầu KTV sửa chữa
          </button>
            )}

          {(['Delivering', 'Delivered'].includes(order.status) ||
            (order.status === 'Returned' && partiallyReturned)) &&
            isReturnWindowOpen &&
            canReturn &&
            (!directReturn ||
              directReturn.status === 'Cancelled' ||
              (directReturn.status === 'Completed' && partiallyReturned)) && (
              <button
                type="button"
                className="dispatch-btn danger"
                disabled={isRepairInProgress || isReturnInProgress}
                onClick={() => setShowDirectReturnModal(true)}
                title={
                  isRepairInProgress
                    ? 'Chờ xử lý xong nhiệm vụ sửa chữa'
                    : 'Yêu cầu hoàn trong vòng 7 ngày từ khi khách nhận hàng'
                }
              >
                <RotateCcw size={16} /> Hoàn trực tiếp
          </button>
            )}

          {!isSale && order.returnReceivingRecordId && (
            <Link
              to={`/supplier-batch-management/receiving/${order.returnReceivingRecordId}`}
              className="dispatch-receiving-link"
            >
              <FileText size={15} /> Phiếu nhập hoàn {order.returnReceivingCode}
            </Link>
          )}
        </div>

        {order.status === 'Delivering' && customerHasReceived && isRepairInProgress && (
          <div className="dispatch-alert-note warning">
            <AlertTriangle size={15} /> Đang trong quá trình sửa chữa tận nơi. Nút <strong>Hoàn thành Đơn hàng</strong> và <strong>Hoàn hàng trực tiếp</strong> tạm thời bị vô hiệu hóa cho đến khi kỹ thuật viên hoàn tất nhiệm vụ.
        </div>
        )}

        {(order.status === 'Delivering' || order.status === 'Returning') && isReturnInProgress && (
          <div className="dispatch-alert-note warning">
            <AlertTriangle size={15} /> Đang trong quy trình hoàn hàng trực tiếp ({directReturn.status === 'ReturnRequested'
              ? 'Đang chuyển hoàn về kho'
              : directReturn.status === 'ArrivedAtWarehouse'
                ? 'Hàng đã về kho, chờ Owner phân công'
                : isSale
                  ? 'Đã bàn giao Owner xử lý'
                  : 'Kỹ thuật viên đang kiểm tra sản phẩm hoàn'}). Các nút <strong>Xác nhận Đã giao</strong> và <strong>Giao việc Kỹ thuật viên</strong> tạm thời bị vô hiệu hóa.
        </div>
        )}

        {order.status === 'Delivering' && customerHasReceived && !canReturn && (
          <div className="dispatch-alert-note info">
            <AlertTriangle size={15} /> Đơn chỉ có hàng thanh lý nên không nhận hoàn.
        </div>
        )}
        {(order.deliveredAt || order.returnedAt) && (
          <div className="dispatch-completion-meta">
            <Clock size={13} />
            <span>
              {order.returnedAt
                ? `Hoàn hàng lúc: ${businessDate(order.returnedAt, true)}`
                : `Đã giao lúc: ${businessDate(order.deliveredAt, true)}`}
            </span>
          </div>
        )}
      </div>

      {/* Modals */}
      <DeliveryInfoModal
        isOpen={showDeliveryModal}
        onClose={() => setShowDeliveryModal(false)}
        onSubmit={handleDeliverySubmit}
        initialData={deliveryInfo}
        exportMode={deliveryModalMode === 'export'}
      />

      <CustomerReceivedModal
        isOpen={showCustomerReceivedModal}
        onClose={() => setShowCustomerReceivedModal(false)}
        onSubmit={async () => {
          const saved = await onUpdate(order, {
            ...(order.status === 'PendingDispatch' ? { status: 'Delivering' } : {}),
            deliveryInfo: JSON.stringify({
              ...deliveryInfo,
              customerReceivedAt: new Date().toISOString(),
            }),
          });
          if (saved) {
            setShowCustomerReceivedModal(false);
          }
          return saved;
        }}
      />

      <DirectReturnModal
        isOpen={showDirectReturnModal}
        onClose={() => setShowDirectReturnModal(false)}
        onSubmit={handleDirectReturnSubmit}
        order={order}
      />

      <ReceiveReturnIntoLiquidationModal
        isOpen={showReceiveReturnModal}
        onClose={() => setShowReceiveReturnModal(false)}
        onSubmit={handleMarkArrivedAtWarehouse}
        locations={locations}
        order={order}
        accessoriesOnly={order.status === 'Returned' && directReturn?.status === 'Completed'}
        directReturn={directReturn}
        technicianUsers={technicianUsers}
      />

      {showCancelReturnModal && (
        <div
          className="dispatch-modal-backdrop"
          onClick={() => !cancellingReturn && setShowCancelReturnModal(false)}
        >
          <div
            className="dispatch-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-return-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="dispatch-modal-header">
              <h3 id="cancel-return-title">Hủy yêu cầu hoàn hàng</h3>
              <button
                type="button"
                className="dispatch-modal-close"
                disabled={cancellingReturn}
                onClick={() => setShowCancelReturnModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="dispatch-modal-body">
              <p>Khách đổi ý và tiếp tục giữ hàng? Đơn sẽ trở về trạng thái trước khi yêu cầu hoàn.</p>
              <p>Ngày nhận hàng và hạn hoàn 7 ngày được giữ nguyên. Chỉ hủy được khi hàng chưa nhập lại kho.</p>
              {cancelReturnError && <p role="alert">{cancelReturnError}</p>}
            </div>
            <div className="dispatch-modal-footer">
              <button
                type="button"
                className="dispatch-btn secondary back-action-button"
                disabled={cancellingReturn}
                onClick={() => setShowCancelReturnModal(false)}
              >Quay lại</button>
              <button
                type="button"
                className="dispatch-btn primary"
                disabled={cancellingReturn}
                onClick={handleCancelReturn}
              >
                {cancellingReturn ? 'Đang xử lý...' : 'Xác nhận hủy yêu cầu hoàn'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ReturnInspectionReportModal
        isOpen={showInspectionReportModal}
        onClose={() => setShowInspectionReportModal(false)}
        onSubmit={handleInspectionReportSubmit}
        order={order}
        locations={locations}
        directReturn={directReturn}
      />

      <AssignOnSiteRepairModal
        isOpen={showAssignRepairModal}
        onClose={() => setShowAssignRepairModal(false)}
        onSubmit={handleAssignRepairSubmit}
        technicianUsers={effectiveTechnicians}
        request={onSiteRepair?.status === 'Requested' ? onSiteRepair : null}
        order={{ ...order, items: order.items.filter((item) => !item.returnedToWarehouse) }}
      />

      <OwnerReviewRepairModal
        isOpen={showOwnerReviewModal}
        onClose={() => setShowOwnerReviewModal(false)}
        onApproveRepaired={handleOwnerApproveRepaired}
        onApproveUnrepairable={handleOwnerApproveUnrepairable}
        onSiteRepair={onSiteRepair}
        order={order}
        locations={locations}
      />
    </article>
  );
}

// 6. Trang Quản lý Đơn Đang Xuất
export default function DispatchOrders({ embedded = false }) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [isMobileFilter, setIsMobileFilter] = useState(
    () => window.matchMedia(MOBILE_FILTER_VIEWPORT).matches,
  );

  useEffect(() => {
    const media = window.matchMedia(MOBILE_FILTER_VIEWPORT);
    const update = () => setIsMobileFilter(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const currentUser = getCurrentUser();
  const userRole = currentRole();

  const state = useBusinessLoad(async () => {
    const orders = await businessGet('dispatch-orders');
    const orderList = Array.isArray(orders) ? orders : [];
    return {
      orders: orderList,
      locations: [],
      users: [],
      spareParts: [],
      handovers: [],
      repairOrders: [],
    };
  });

  useEffect(() => {
    if (!state.data?.orders?.length) {
      return undefined;
    }
    let active = true;
    Promise.all([
      warehouseLocationService.getOptions().catch(() => []),
      userService.getEveryUser().catch(() => ({ items: [] })),
      sparePartService.getAll().catch(() => []),
      orderHandoverService.getAll().catch(() => ({ items: [] })),
      repairService.getOrders().catch(() => []),
    ]).then(([locations, users, spareParts, handovers, repairOrders]) => {
      if (!active) {
        return;
      }
      state.setData((current) => ({
        ...current,
        locations: Array.isArray(locations) ? locations : locations?.items || [],
        users: users?.items || (Array.isArray(users) ? users : []),
        spareParts: Array.isArray(spareParts) ? spareParts : spareParts?.items || [],
        handovers: Array.isArray(handovers) ? handovers : handovers?.items || [],
        repairOrders: Array.isArray(repairOrders) ? repairOrders : repairOrders?.items || [],
      }));
    });
    return () => {
      active = false;
    };
  }, [state.data?.orders, state.setData]);

  const activeRepairCountByTechnician = useMemo(() => {
    const terminalStatuses = new Set([
      'COMPLETED',
      'CANCELLED',
      'UNREPAIRABLE',
      'REJECTED',
      'NOT_FOUND',
    ]);
    return (state.data?.repairOrders || []).reduce((counts, repairOrder) => {
      if (
        terminalStatuses.has(
          String(repairOrder.status || '')
            .trim()
            .toUpperCase(),
        )
      ) {
        return counts;
      }
      const technicianId = String(repairOrder.technicianId || '');
      if (technicianId) {
        counts[technicianId] = (counts[technicianId] || 0) + 1;
      }
      return counts;
    }, {});
  }, [state.data?.repairOrders]);

  // Lọc danh sách Kỹ thuật viên sửa chữa (Repair Technician)
  const technicianUsers = useMemo(() => {
    const list = (state.data?.users || []).filter((u) => {
      if (u.isActive === false) {
        return false;
      }
      const roleCode = String(
        u.roleCode || u.role?.roleCode || (typeof u.role === 'string' ? u.role : '') || '',
      )
        .toUpperCase()
        .trim();
      const roleName = String(u.roleName || u.role?.roleName || '')
        .toLowerCase()
        .trim();
      if (roleCode === 'REPAIR_TECHNICIAN' || roleCode === 'TECHNICIAN') {
        return true;
      }
      if (
        roleName.includes('repair') ||
        roleName.includes('sửa chữa') ||
        roleName.includes('kỹ thuật')
      ) {
        return true;
      }
      return false;
    });
    const technicians =
      list.length > 0
        ? list
        : (state.data?.users || []).filter(
            (u) =>
              u.isActive !== false &&
              ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'WAREHOUSE_STAFF', 'STAFF'].includes(
                String(u.roleCode || '').toUpperCase(),
              ),
          );
    return technicians.map((user) => ({
      ...user,
      activeRepairCount: activeRepairCountByTechnician[String(user.userId || user.id)] || 0,
    }));
  }, [state.data?.users, activeRepairCountByTechnician]);

  const orders = state.data?.orders || [];
  const hasPendingAutoCompletion = orders.some(
    (order) => order.status === 'Delivering' && order.customerReceivedAt,
  );
  useEffect(() => {
    if (!hasPendingAutoCompletion) {
      return;
    }
    const refresh = () => {
      if (document.visibilityState !== 'hidden') {
        state.load();
      }
    };
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [hasPendingAutoCompletion, state.load]);
  const keyword = search.trim().toLowerCase();

  const visible = orders.filter(
    (o) =>
      (!params.get('orderId') || String(o.outboundOrderId) === params.get('orderId')) &&
      (!status || o.status === status) &&
      (!keyword ||
        `${o.dispatchCode} ${o.orderCode} ${o.items.map((i) => `${i.serialNumber || ''} ${i.brandName} ${i.modelName}`).join(' ')}`
          .toLowerCase()
          .includes(keyword)),
  );

  const content = (
    <div className="dispatch-embedded-view">
      {/* Modern 4-card metric grid */}
      <div
        className="dispatch-stats-grid"
        style={embedded ? { marginTop: '4px' } : undefined}
      >
        <button
          type="button"
          className={`dispatch-stat-card ${status === 'PendingDispatch' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'PendingDispatch' ? '' : 'PendingDispatch')}
          title="Lọc đơn Chờ xuất"
        >
          <div className="dispatch-stat-icon orange">
            <Clock size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Chờ xuất</span>
            <span className="dispatch-stat-value">
              {orders.filter((o) => o.status === 'PendingDispatch').length}
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Delivering' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Delivering' ? '' : 'Delivering')}
          title="Lọc đơn Đang giao"
        >
          <div className="dispatch-stat-icon blue">
            <Truck size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Đang giao</span>
            <span className="dispatch-stat-value">
              {orders.filter((o) => o.status === 'Delivering').length}
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Delivered' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Delivered' ? '' : 'Delivered')}
          title="Lọc đơn Đã giao"
        >
          <div className="dispatch-stat-icon green">
            <CheckCircle2 size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Đã giao</span>
            <span className="dispatch-stat-value">
              {orders.filter((o) => o.status === 'Delivered').length}
            </span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Returned' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Returned' ? '' : 'Returned')}
          title="Lọc đơn Hoàn hàng"
        >
          <div className="dispatch-stat-icon red">
            <RotateCcw size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Hoàn hàng</span>
            <span className="dispatch-stat-value">
              {orders.filter((o) => o.status === 'Returned').length}
            </span>
          </div>
        </button>
      </div>

      {/* Modern Filter Toolbar */}
      <div className="dispatch-toolbar">
        <div className="dispatch-toolbar-left">
          <div className="dispatch-search-box">
            <Search size={17} />
            <input
              aria-label="Tìm kiếm đơn giao hàng"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, phiếu xuất, serial, model..."
            />
            {search && (
              <button
                type="button"
                className="dispatch-search-clear"
                onClick={() => setSearch('')}
                title="Xóa tìm kiếm"
                aria-label="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="dispatch-select-wrap">
            <label htmlFor="dispatch-delivery-status">Giao hàng:</label>
            {isMobileFilter ? (
              <MobileSelect
                id="dispatch-delivery-status"
                label="Trạng thái giao hàng"
                value={status}
                onChange={setStatus}
                options={deliveryFilterOptions}
              />
            ) : (
              <select
                id="dispatch-delivery-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Tất cả</option>
                {Object.entries(deliveryLabels).map(([key, label]) => (
                  <option
                    key={key}
                    value={key}
                  >
                    {label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {(search || status || params.get('orderId')) && (
            <button
              type="button"
              className="dispatch-clear-filter-btn"
              onClick={() => {
                setSearch('');
                setStatus('');
                if (params.get('orderId')) {
                  const next = new URLSearchParams(params);
                  next.delete('orderId');
                  setParams(next);
                }
              }}
              title="Đặt lại bộ lọc"
            >
              <RotateCcw size={14} /> Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="dispatch-toolbar-right">
          {params.get('orderId') && (
            <span className="dispatch-filter-tag">
              Phiếu xuất #{params.get('orderId')}
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.delete('orderId');
                  setParams(next);
                }}
                title="Bỏ lọc theo phiếu xuất"
              >
                <X size={13} />
              </button>
            </span>
          )}
          <span className="dispatch-count-badge">
            Hiển thị <b>{visible.length}</b> / {orders.length} đơn
          </span>
        </div>
      </div>

      {state.busy && <UnifiedLoading message="Đang tải dữ liệu đơn đang xuất..." />}
      {state.error && (
        <p
          role="alert"
          className="business-error"
        >
          {state.error}
        </p>
      )}

      {!visible.length && !state.busy && (
        <p className="business-empty">Chưa có đơn đang xuất phù hợp.</p>
      )}

      {visible.map((order) => {
        const handover =
          (state.data?.handovers || []).find(
            (h) => Number(h.outboundOrderId) === Number(order.outboundOrderId),
          ) || order.handoverInfo;

        return (
          <DispatchOrderCard
            key={order.dispatchOrderId}
            order={order}
            handover={handover}
            locations={state.data?.locations || []}
            technicianUsers={technicianUsers}
            spareParts={state.data?.spareParts || []}
            userRole={userRole}
            currentUser={currentUser}
            onWarrantyChanged={state.load}
            onUpdate={async (item, changes) => {
              if (changes.confirmReturnArrival) {
                return state.run(async () => {
                  await businessPost(`dispatch-orders/${item.dispatchOrderId}/return-arrived`, {
                    revision: item.revision,
                  });
                  notificationService.add({
                    type: 'RETURN_ARRIVED',
                    role: 'OWNER',
                    title: 'Đơn hoàn đã về đến kho',
                    desc: `Đơn ${item.orderCode} chờ phân công KTV và Staff.`,
                    data: { url: '/customer-returns' },
                  });
                });
              }
              if (changes.cancelReturn) {
                return state.run(async () => {
                  const updated = await businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                    revision: item.revision,
                    cancelReturn: true,
                  });
                  const cancelled =
                    typeof updated.directReturn === 'string'
                      ? JSON.parse(updated.directReturn)
                      : updated.directReturn;
                  if (
                    !['Delivering', 'Delivered'].includes(updated.status) ||
                    cancelled?.status !== 'Cancelled'
                  ) {
                    throw new Error(
                      'Backend chưa xác nhận hủy yêu cầu hoàn. Vui lòng tải lại đơn.',
                    );
                  }
                });
              }
              if (changes.receiveIntoLiquidation || changes.receiveReturnAccessoriesOnly) {
                const saved = await state.run(async () => {
                  const updated = await businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                    revision: item.revision,
                    ...changes,
                  });
                  const receivedReturn =
                    typeof updated.directReturn === 'string'
                      ? JSON.parse(updated.directReturn)
                      : updated.directReturn;
                  if (
                    updated.status !== 'Returned' ||
                    !updated.returnReceivingRecordId ||
                    !['Completed', 'InspectionAssigned'].includes(receivedReturn?.status) ||
                    (!changes.receiveReturnAccessoriesOnly &&
                      !receivedReturn.receivedIntoLiquidation &&
                      !receivedReturn.inspectionItemIds?.length) ||
                    getReturnAccessories(updated, receivedReturn).length > 0
                  ) {
                    throw new Error(
                      'Backend chưa xác nhận nhận hàng hoàn vào kho. Vui lòng cập nhật backend và tải lại đơn.',
                    );
                  }
                });
                if (saved) {
                  if (changes.returnInspectionTechnicianId) {
                    notificationService.add({
                      type: 'DISPATCH_RETURN_INSPECTION_ASSIGNED',
                      role: 'REPAIR_TECHNICIAN',
                      targetUserId: changes.returnInspectionTechnicianId,
                      title: 'Kiểm tra đàn mới nhận hoàn',
                      desc: `Đơn #${item.orderCode} có đàn mới nhận hoàn đã chuyển thành đàn cũ. Vui lòng kiểm tra từng serial trước khi nhập kho bán lại hoặc thanh lý.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
                    role: 'OWNER',
                    title: changes.receiveReturnAccessoriesOnly
                      ? 'Đã nhập lại phụ kiện hoàn hàng'
                      : 'Đã nhận hàng hoàn vào kho',
                    desc: changes.receiveReturnAccessoriesOnly
                      ? `Đơn hàng #${item.orderCode} đã được cộng lại tồn kho phụ kiện tại vị trí được chọn.`
                      : `Đơn hàng #${item.orderCode} đã được nhận vào kho. Đàn mới chuyển đàn cũ chờ kiểm định; các đàn khác chuyển Chờ thanh lý. Phụ kiện được nhập lại tại vị trí đã chọn.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                }
                return saved;
              }
              // Save return requests before announcing success. Do not resend
              // approved per-instrument repair reports while starting a return.
              let returnRequestSaved = false;
              if (changes.status === 'Returning' && changes.directReturn) {
                const updated = await businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                  revision: item.revision,
                  ...changes,
                });
                const returned =
                  typeof updated.directReturn === 'string'
                    ? JSON.parse(updated.directReturn)
                    : updated.directReturn;
                if (updated.status !== 'Returning' || returned?.status !== 'ReturnRequested') {
                  throw new Error(
                    'Backend chưa xác nhận yêu cầu hoàn hàng. Vui lòng tải lại đơn và kiểm tra.',
                  );
                }
                returnRequestSaved = true;
              }
              let completionSaved = false;
              if (changes.status === 'Delivered' || changes.status === 'Delivering') {
                completionSaved = await state.run(() =>
                  businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                    revision: item.revision,
                    ...changes,
                  }),
                );
                if (!completionSaved) {
                  return false;
                }
              }

              // Dispatch cross-role notifications
              try {
                const saleStaffId = handover?.saleStaffId || null;
                const saleStaffName = handover?.saleStaffName || null;
                const customerText = item.customerName ? ` (${item.customerName})` : '';

                if (changes.status === 'Delivering') {
                  if (saleStaffId) {
                    notificationService.add({
                      dedupKey: `dispatch_delivering_${item.dispatchOrderId}_${item.revision}_sale_${saleStaffId}`,
                      type: 'DISPATCH_ORDER_DELIVERING',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title: 'Đơn hàng đang được giao',
                      desc: `Đơn hàng #${item.orderCode}${customerText} đã bắt đầu được vận chuyển đến khách hàng.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    dedupKey: `dispatch_delivering_${item.dispatchOrderId}_${item.revision}_owner`,
                    type: 'DISPATCH_ORDER_DELIVERING',
                    role: 'OWNER',
                    title: 'Đơn hàng đang được giao',
                    desc: `Đơn hàng #${item.orderCode}${customerText} đã bắt đầu được vận chuyển đến khách hàng.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                } else if (changes.status === 'Delivered') {
                  const returnedCount = (item.items || []).filter(
                    (product) => product.returnedToWarehouse,
                  ).length;
                  const title = 'Đơn hàng đã hoàn thành';
                  const desc = returnedCount
                    ? `Đơn hàng #${item.orderCode}${customerText} đã hoàn thành; ${returnedCount} đàn đã được nhận lại vào kho.`
                    : `Đơn hàng #${item.orderCode}${customerText} đã hoàn thành.`;
                  if (saleStaffId) {
                    notificationService.add({
                      type: 'DISPATCH_ORDER_DELIVERED',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title,
                      desc,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_ORDER_DELIVERED',
                    role: 'OWNER',
                    title,
                    desc,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                } else if (changes.status === 'Returned') {
                  if (saleStaffId) {
                    notificationService.add({
                      type: 'DISPATCH_ORDER_RETURNED',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title: 'Đơn hàng bị hoàn trả',
                      desc: `Đơn hàng #${item.orderCode}${customerText} đã bị hoàn trả lại kho.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_ORDER_RETURNED',
                    role: 'OWNER',
                    title: 'Đơn hàng bị hoàn trả',
                    desc: `Đơn hàng #${item.orderCode}${customerText} đã bị hoàn trả lại kho.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                }

                // Kiểm tra sự kiện hoàn hàng trực tiếp
                if (changes.directReturn) {
                  const returnData =
                    typeof changes.directReturn === 'string'
                      ? JSON.parse(changes.directReturn)
                      : changes.directReturn;
                  if (returnData.status === 'ReturnRequested') {
                    // Bước 1: Gửi thông báo đến Owner
                    notificationService.add({
                      type: 'DISPATCH_RETURN_REQUESTED',
                      role: 'OWNER',
                      title: 'Yêu cầu hoàn hàng trực tiếp mới',
                      desc: `Đơn hàng #${item.orderCode}${customerText} có yêu cầu hoàn hàng từ khách hàng (Lý do: ${returnData.reason || 'Khách từ chối'}). Đang chờ hàng vận chuyển về kho.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'ArrivedAtWarehouse') {
                    // Bước 2: Hàng về kho -> Báo Owner phân công KTV
                    notificationService.add({
                      type: 'DISPATCH_RETURN_ARRIVED',
                      role: 'OWNER',
                      title: 'Đơn hoàn đã về đến kho',
                      desc: `Đơn hoàn #${item.orderCode}${customerText} đã về đến kho. Vui lòng phân công Kỹ thuật viên kiểm tra sản phẩm hoàn.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (
                    returnData.status === 'InspectionAssigned' &&
                    returnData.technicianId
                  ) {
                    // Bước 3: Phân công KTV
                    notificationService.add({
                      type: 'DISPATCH_RETURN_INSPECTION_ASSIGNED',
                      role: 'REPAIR_TECHNICIAN',
                      targetUserId: returnData.technicianId,
                      targetUsername: returnData.technicianName,
                      title: 'Nhiệm vụ kiểm tra sản phẩm hoàn mới',
                      desc: `Bạn được phân công kiểm tra sản phẩm hoàn cho đơn hàng #${item.orderCode}${customerText}. Vui lòng kiểm tra đàn tại kho và gửi báo cáo.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'Rejected') {
                    // Bước 4 - Kịch bản 1: Không đúng sản phẩm gửi đi -> Vứt khu vực thanh lý, từ chối hoàn hàng
                    if (saleStaffId) {
                      notificationService.add({
                        type: 'DISPATCH_RETURN_REJECTED',
                        role: 'SALE_STAFF',
                        targetUserId: saleStaffId,
                        targetUsername: saleStaffName,
                        title: `Từ chối hoàn hàng đơn #${item.orderCode}`,
                        desc: `Đơn hàng #${item.orderCode}${customerText} bị từ chối hoàn hàng do sản phẩm nhận về không đúng sản phẩm gửi đi (Sai số serial/thông tin). Sản phẩm đã được chuyển vào khu vực thanh lý.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    }
                    notificationService.add({
                      type: 'DISPATCH_RETURN_REJECTED',
                      role: 'OWNER',
                      title: 'Báo cáo hoàn hàng: Không đúng sản phẩm',
                      desc: `Đơn hàng #${item.orderCode}${customerText} không đúng sản phẩm gửi đi ban đầu. Đã từ chối hoàn hàng và chuyển vào khu vực thanh lý.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'Completed') {
                    if (returnData.isRepairable) {
                      // Bước 4 - Kịch bản 2: Đúng sản phẩm & Có thể sửa -> Cất lại kho, giá nhập = Giá nhập + Giá sửa chữa trước đó
                      const priceFormula = `${money(item.items?.[0]?.purchasePrice || 0)} (Giá nhập) + ${money(returnData.priorRepairCost || 0)} (Giá sửa trước) = ${money(returnData.newPurchasePrice || 0)}`;
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: `Xác nhận hoàn hàng thành công đơn #${item.orderCode}`,
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm và có thể sửa chữa. Đàn đã cất lại kho với giá nhập mới: ${priceFormula}. Vui lòng xác nhận hoàn hàng với khách hàng.`,
                          time: 'Vừa xong',
                          data: {
                            dispatchOrderId: item.dispatchOrderId,
                            orderCode: item.orderCode,
                          },
                        });
                      }
                      notificationService.add({
                        type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
                        role: 'OWNER',
                        title: 'Hoàn hàng thành công: Đàn có thể sửa',
                        desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra và cất kho chờ sửa chữa với giá nhập mới: ${priceFormula}.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    } else {
                      // Bước 4 - Kịch bản 3: Đúng sản phẩm & Không thể sửa -> Cho vào khu vực thanh lý
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: `Xác nhận hoàn hàng đơn #${item.orderCode}`,
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm nhưng không thể sửa chữa. Đàn đã chuyển vào khu vực thanh lý. Vui lòng xác nhận hoàn hàng với khách hàng.`,
                          time: 'Vừa xong',
                          data: {
                            dispatchOrderId: item.dispatchOrderId,
                            orderCode: item.orderCode,
                          },
                        });
                      }
                      notificationService.add({
                        type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
                        role: 'OWNER',
                        title: 'Hoàn hàng: Đàn không thể sửa',
                        desc: `Đơn hàng #${item.orderCode}${customerText} không thể sửa chữa và đã chuyển vào khu vực thanh lý. Đã xác nhận hoàn hàng.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    }
                  }
                }

                // Kiểm tra sự kiện sửa chữa tận nơi
                if (changes.onSiteRepair) {
                  const repairData =
                    typeof changes.onSiteRepair === 'string'
                      ? JSON.parse(changes.onSiteRepair)
                      : changes.onSiteRepair;
                  if (repairData.status === 'Assigned' && repairData.staffId) {
                    notificationService.add({
                      type: 'DISPATCH_ON_SITE_REPAIR',
                      role: 'REPAIR_TECHNICIAN',
                      targetUserId: repairData.staffId,
                      targetUsername: repairData.staffName,
                      title: 'Nhiệm vụ sửa chữa tận nơi mới',
                      desc: `Bạn được phân công sửa chữa đàn tận nơi cho đơn hàng #${item.orderCode}${customerText}.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (repairData.status === 'Reported') {
                    notificationService.add({
                      type: 'DISPATCH_REPAIR_REPORTED',
                      role: 'OWNER',
                      title: 'Báo cáo sửa chữa tận nơi mới',
                      desc: `Kỹ thuật viên ${repairData.staffName || ''} đã gửi báo cáo sửa chữa tận nơi cho đơn hàng #${item.orderCode}. Vui lòng xem xét duyệt.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (repairData.status === 'Approved') {
                    if (repairData.repairResult === 'Repaired') {
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_ORDER_DELIVERED',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: 'Đơn hàng sửa chữa tận nơi thành công',
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV sửa chữa tận nơi thành công và bàn giao cho khách.`,
                          time: 'Vừa xong',
                          data: {
                            dispatchOrderId: item.dispatchOrderId,
                            orderCode: item.orderCode,
                          },
                        });
                      }
                      if (repairData.staffId) {
                        notificationService.add({
                          type: 'DISPATCH_ORDER_DELIVERED',
                          role: 'REPAIR_TECHNICIAN',
                          targetUserId: repairData.staffId,
                          targetUsername: repairData.staffName,
                          title: 'Báo cáo sửa chữa đã được duyệt',
                          desc: `Báo cáo sửa chữa tận nơi cho đơn hàng #${item.orderCode} đã được Owner duyệt hoàn tất.`,
                          time: 'Vừa xong',
                          data: {
                            dispatchOrderId: item.dispatchOrderId,
                            orderCode: item.orderCode,
                          },
                        });
                      }
                    }
                  }
                }
              } catch (e) {
                console.warn('Lỗi gửi thông báo giao vận:', e);
              }

              if (completionSaved) {
                return true;
              }
              if (returnRequestSaved) {
                await state.load();
                return true;
              }
              return state.run(() =>
                businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                  revision: item.revision,
                  ...changes,
                }),
              );
            }}
          />
        );
      })}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <BusinessLayout
      title="Quản lý đơn đang xuất"
      state={state}
    >
      <p>Đơn được tạo tự động khi Owner duyệt phiếu xuất. Theo dõi giao hàng, thông tin vận chuyển, xử lý sửa chữa tận nơi và hoàn hàng tại đây.</p>
      {content}
    </BusinessLayout>
  );
}
