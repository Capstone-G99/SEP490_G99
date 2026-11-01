import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  FileText,
  Filter,
  Info,
  MapPin,
  Music,
  PackageOpen,
  Phone,
  Search,
  Send,
  Sparkles,
  Store,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { businessGet } from '../../api/businessService';
import { brandService, instrumentModelService, warehouseLocationService } from '../../api/masterDataService';
import orderHandoverService from '../../api/orderHandoverService';
import outboundOrderService from '../../api/outboundOrderService';
import accessoryService from '../../api/accessoryService';
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authService';
import { notificationService } from '../../services/notificationService';
import { normalizeVietnamPhone } from '../../services/phoneValidation';
import './CreateHandoverModal.css';

const PICKER_PAGE_SIZE = 10;
const localToday = () => {
  const value = new Date();
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const parseAccessoryAvailableQuantity = (notes, fallback) => {
  const match = String(notes || '').match(/^\[OUTBOUND_PICKING:status=missing;available=(\d+)\]/i);
  return match ? Number(match[1]) : Number(fallback || 0);
};

export default function CreateHandoverModal({ isOpen, onClose, onSuccess, initialHandover = null }) {
  const isEditing = Boolean(initialHandover?.orderHandoverId);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [salesChannel, setSalesChannel] = useState('Retail');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const [notes, setNotes] = useState('');

  const [stockInstruments, setStockInstruments] = useState([]);
  const [models, setModels] = useState([]);
  const [brands, setBrands] = useState([]);
  const [locations, setLocations] = useState([]);
  const [accessories, setAccessories] = useState([]);
  const [pickerType, setPickerType] = useState('INSTRUMENT');

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [pickerPage, setPickerPage] = useState(1);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Map of instrumentId -> { instrument, salePrice, notes }
  const [selectedItems, setSelectedItems] = useState(new Map());
  const [selectedAccessories, setSelectedAccessories] = useState(new Map());
  const phoneValidationError = customerPhone.length > 0 && !normalizeVietnamPhone(customerPhone)
    ? 'Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.'
    : '';

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError('');
    setSelectedItems(new Map());
    setSelectedAccessories(new Map());
    setPickerType('INSTRUMENT');
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setSalesChannel('Retail');
    setExpectedDeliveryDate('');
    setNotes('');
    setSearch('');
    setConditionFilter('all');
    setBrandFilter('all');
    setPickerPage(1);

    Promise.all([
      businessGet('business-inventory/instrument-groups')
        .then((groups) =>
          (groups || []).flatMap((g) =>
            (g.instruments || []).map((i) => ({
              ...i,
              condition: g.condition,
              modelId: g.modelId,
              receivedDate: i.receivedAt,
              sellingPrice: g.sellingPrice || i.sellingPrice || 0,
            }))
          )
        )
        .catch(() => []),
      instrumentModelService.getAll().catch(() => []),
      brandService.getAll().catch(() => []),
      warehouseLocationService.getAll().catch(() => []),
      accessoryService.getAll().catch(() => []),
      isEditing
        ? orderHandoverService.getById(initialHandover.orderHandoverId)
        : Promise.resolve(null),
    ])
      .then(async ([insts, modelList, brandList, locList, accessoryList, handoverDetail]) => {
        if (!active) return;
        const modelsArr = Array.isArray(modelList) ? modelList : modelList?.items || [];
        const brandsArr = Array.isArray(brandList) ? brandList : brandList?.items || [];
        const locsArr = Array.isArray(locList) ? locList : locList?.items || [];

        setModels(modelsArr);
        setBrands(brandsArr);
        setLocations(locsArr);
        const allAccessories = Array.isArray(accessoryList) ? accessoryList : accessoryList?.items || [];

        // Filter available stock instruments
        const available = (insts || []).filter((item) => {
          const st = String(item.status || '').trim().toLowerCase();
          const excluded = [
            'sold', 'đã bán',
            'scrapped', 'đã thanh lý',
            'reserved', 'chờ xuất',
            'dispatching', 'đang xuất',
            'under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'
          ];
          return !excluded.includes(st);
        });

        // Deduplicate by instrumentId
        const seen = new Set();
        const deduped = available.filter((item) => {
          const instrumentId = Number(item?.instrumentId);
          if (!Number.isInteger(instrumentId) || instrumentId <= 0 || seen.has(instrumentId)) return false;
          const st = String(item.status || '').trim().toLowerCase();
          if (['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(st)) return false;
          seen.add(instrumentId);
          return true;
        });

        if (handoverDetail) {
          const outboundDetail = handoverDetail.outboundOrderId
            ? await outboundOrderService.getById(handoverDetail.outboundOrderId).catch(() => null)
            : null;
          const outboundByInstrument = new Map((outboundDetail?.items || [])
            .map((item) => [Number(item.instrumentId), String(item.status || '').toLowerCase()]));
          const activeHandoverItems = (handoverDetail.items || [])
            .filter((item) => !item.removedFromHandover
              && !String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]'))
            .filter((item) => !item.instrumentId
              || !['missing', 'lost'].includes(outboundByInstrument.get(Number(item.instrumentId))))
            .map((item) => item.accessoryId && /^\[OUTBOUND_PICKING:status=missing;/i.test(String(item.notes || ''))
              ? { ...item, quantity: parseAccessoryAvailableQuantity(item.notes, item.quantity) }
              : item)
            .filter((item) => !item.accessoryId || Number(item.quantity) > 0);
          setCustomerName(handoverDetail.customerName || '');
          setCustomerPhone(handoverDetail.customerPhone || '');
          setDeliveryAddress(handoverDetail.deliveryAddress || '');
          setSalesChannel(handoverDetail.salesChannel || 'Retail');
          setExpectedDeliveryDate(handoverDetail.expectedDeliveryDate?.slice(0, 10) || '');
          setNotes(handoverDetail.notes || '');

          const instrumentSelections = new Map();
          const currentInstruments = [];
          activeHandoverItems.filter(item => item.instrumentId).forEach(item => {
            const fromInventory = (insts || []).find(inst => Number(inst.instrumentId) === Number(item.instrumentId));
            const instrument = fromInventory || {
              instrumentId: item.instrumentId,
              inventoryNumber: item.inventoryNumber,
              serialNumber: item.serialNumber,
              condition: item.condition,
              status: item.instrumentStatus,
              locationName: item.locationName,
              modelName: item.modelName,
              brandName: item.brandName,
            };
            currentInstruments.push(instrument);
            instrumentSelections.set(Number(item.instrumentId), {
              instrument,
              salePrice: Number(item.salePrice) || 0,
              notes: item.notes || '',
            });
          });
          setStockInstruments([...currentInstruments, ...deduped].filter((item, index, list) =>
            list.findIndex(candidate => Number(candidate.instrumentId) === Number(item.instrumentId)) === index));
          setSelectedItems(instrumentSelections);

          const quantities = new Map();
          activeHandoverItems.filter(item => item.accessoryId).forEach(item =>
            quantities.set(Number(item.accessoryId), Number(item.quantity)));
          const editableAccessories = allAccessories.map(accessory => ({
            ...accessory,
            stockQuantity: Number(accessory.stockQuantity || 0) + Number(quantities.get(Number(accessory.accessoryId)) || 0),
          }));
          const accessorySelections = new Map();
          activeHandoverItems.filter(item => item.accessoryId).forEach(item => {
            const accessory = editableAccessories.find(entry => Number(entry.accessoryId) === Number(item.accessoryId)) || {
              accessoryId: item.accessoryId,
              accessoryCode: item.accessoryCode,
              accessoryName: item.accessoryName,
              unit: item.unit,
              stockQuantity: Number(item.quantity),
            };
            accessorySelections.set(Number(item.accessoryId), {
              accessory,
              quantity: Number(item.quantity),
              salePrice: Number(item.salePrice) || 0,
              notes: item.notes || '',
            });
          });
          setAccessories(editableAccessories.filter(item => Number(item.stockQuantity) > 0));
          setSelectedAccessories(accessorySelections);
        } else {
          setStockInstruments(deduped);
          setAccessories(allAccessories.filter(item => Number(item.stockQuantity) > 0));
        }
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, 'Không thể tải danh sách đàn trong kho.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, isEditing, initialHandover?.orderHandoverId]);

  const conditionTag = (condition) => {
    const normalized = String(condition || '').trim().toLowerCase();
    if (normalized === 'unrepairable' || normalized === 'không thể sửa chữa') {
      return { label: 'Không thể sửa chữa', className: 'unrepairable' };
    }
    if (['repaired', 'đã sửa chữa'].includes(normalized)) {
      return { label: 'Đã sửa chữa', className: 'repaired' };
    }
    const isUsed = ['used', 'old', 'đàn cũ', 'cũ'].includes(normalized);
    return { label: isUsed ? 'Đàn cũ' : 'Đàn mới', className: isUsed ? 'used' : 'new' };
  };

  const isLostInstrument = (instrument) => {
    const status = String(instrument?.status || instrument?.instrumentStatus || '').trim().toLowerCase();
    return status === 'lost' || status === 'bị mất';
  };

  const getLocationDisplay = (item) => {
    const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
    const locCode = loc?.locationCode || item.locationCode;
    const locName = loc?.locationName || item.locationName;
    if (!locCode && !locName) return 'Chưa xếp ô kệ';
    return locCode ? `${locCode}${locName ? ` - ${locName}` : ''}` : locName;
  };

  const getBrandName = (modelId) => {
    const model = models.find((m) => Number(m.modelId) === Number(modelId));
    if (model?.brandName) return model.brandName;
    const brand = brands.find((b) => Number(b.brandId) === Number(model?.brandId));
    return brand?.brandName || '';
  };

  // Filter counters
  const counts = useMemo(() => {
    let countNew = 0;
    let countRepaired = 0;
    let countUsed = 0;
    let countUnrepairable = 0;

    stockInstruments.forEach((i) => {
      const cond = isLostInstrument(i) ? 'unrepairable' : conditionTag(i.condition).className;
      if (cond === 'new') countNew += 1;
      else if (cond === 'repaired') countRepaired += 1;
      else if (cond === 'unrepairable') countUnrepairable += 1;
      else countUsed += 1;
    });

    return {
      all: stockInstruments.length,
      new: countNew,
      repaired: countRepaired,
      used: countUsed,
      unrepairable: countUnrepairable,
    };
  }, [stockInstruments]);

  const filteredInstruments = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return stockInstruments.filter((item) => {
      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
      const brand = getBrandName(item.modelId);
      const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
      const cond = conditionTag(item.condition);
      const filterCondition = isLostInstrument(item) ? 'unrepairable' : cond.className;

      // Filter by condition
      if (conditionFilter !== 'all' && filterCondition !== conditionFilter) {
        return false;
      }

      // Filter by brand
      if (brandFilter !== 'all' && String(brand || '').toLowerCase() !== brandFilter.toLowerCase()) {
        return false;
      }

      // Filter by keyword search
      if (!kw) return true;
      return [
        item.serialNumber,
        item.inventoryNumber,
        item.condition,
        cond.label,
        model?.modelName,
        brand,
        loc?.locationCode,
        loc?.locationName,
      ].some((val) => String(val || '').toLowerCase().includes(kw));
    });
  }, [stockInstruments, models, brands, locations, search, conditionFilter, brandFilter]);

  const toggleSelect = (instrument) => {
    if (isLostInstrument(instrument)) return;
    setSelectedItems((prev) => {
      const next = new Map(prev);
      if (next.has(instrument.instrumentId)) {
        next.delete(instrument.instrumentId);
      } else {
        next.set(instrument.instrumentId, {
          instrument,
          salePrice: Number(instrument.sellingPrice) || 0,
          notes: '',
        });
      }
      return next;
    });
  };

  const selectedList = useMemo(() => Array.from(selectedItems.values()), [selectedItems]);
  const selectedAccessoryList = useMemo(() => Array.from(selectedAccessories.values()), [selectedAccessories]);
  const invalidAccessorySelections = useMemo(() => selectedAccessoryList.filter((item) => {
    const quantity = Number(item.quantity);
    const stockQuantity = Number(item.accessory.stockQuantity || 0);
    return !Number.isInteger(quantity) || quantity <= 0 || quantity > stockQuantity;
  }), [selectedAccessoryList]);
  const hasInvalidAccessoryQuantity = invalidAccessorySelections.length > 0;
  const filteredAccessories = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    if (!keyword) return accessories;
    return accessories.filter(item => [item.accessoryName, item.accessoryCode, item.category, item.brand]
      .some(value => String(value || '').toLocaleLowerCase('vi').includes(keyword)));
  }, [accessories, search]);
  const pickerTotalItems = pickerType === 'ACCESSORY' ? filteredAccessories.length : filteredInstruments.length;
  const pickerTotalPages = Math.max(1, Math.ceil(pickerTotalItems / PICKER_PAGE_SIZE));
  const pagedInstruments = useMemo(() => filteredInstruments.slice((pickerPage - 1) * PICKER_PAGE_SIZE, pickerPage * PICKER_PAGE_SIZE), [filteredInstruments, pickerPage]);
  const pagedAccessories = useMemo(() => filteredAccessories.slice((pickerPage - 1) * PICKER_PAGE_SIZE, pickerPage * PICKER_PAGE_SIZE), [filteredAccessories, pickerPage]);
  useEffect(() => { setPickerPage(1); }, [pickerType, search, conditionFilter, brandFilter]);
  useEffect(() => { if (pickerPage > pickerTotalPages) setPickerPage(pickerTotalPages); }, [pickerPage, pickerTotalPages]);
  const toggleAccessory = (accessory) => setSelectedAccessories(previous => {
    const next = new Map(previous);
    if (next.has(accessory.accessoryId)) next.delete(accessory.accessoryId);
    else next.set(accessory.accessoryId, { accessory, quantity: 1, salePrice: Number(accessory.unitPrice || accessory.purchasePrice || 0), notes: '' });
    return next;
  });
  const updateAccessorySelection = (accessoryId, patch) => setSelectedAccessories(previous => {
    const next = new Map(previous);
    const current = next.get(accessoryId);
    if (current) next.set(accessoryId, { ...current, ...patch });
    return next;
  });
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!customerName.trim()) {
      return setError('Vui lòng nhập họ và tên khách hàng.');
    }
    if (!customerPhone.trim()) {
      return setError('Vui lòng nhập số điện thoại khách hàng.');
    }
    const normalizedCustomerPhone = normalizeVietnamPhone(customerPhone);
    if (!normalizedCustomerPhone) {
      return setError('Số điện thoại không hợp lệ. Vui lòng nhập 10 chữ số, bắt đầu bằng 0 (ví dụ: 0912345678).');
    }
    if (!deliveryAddress.trim()) {
      return setError('Vui lòng nhập địa chỉ giao hàng.');
    }
    if (expectedDeliveryDate && expectedDeliveryDate < localToday()) {
      return setError('Ngày hẹn giao dự kiến không được là ngày trong quá khứ.');
    }
    if (selectedList.length === 0 && selectedAccessoryList.length === 0) {
      return setError('Đơn xuất hàng phải có ít nhất 1 sản phẩm.');
    }
    if (selectedList.some(item => !Number.isInteger(Number(item.instrument?.instrumentId)) || Number(item.instrument.instrumentId) <= 0)) {
      return setError('Dữ liệu đàn không hợp lệ. Vui lòng đóng biểu mẫu, mở lại và chọn đàn lần nữa.');
    }
    if (hasInvalidAccessoryQuantity)
      return setError('Số lượng phụ kiện phải là số nguyên lớn hơn 0 và không vượt quá tồn kho đang có.');

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: normalizedCustomerPhone,
        deliveryAddress: deliveryAddress.trim() || null,
        salesChannel: salesChannel.trim() || 'Retail',
        expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate).toISOString() : null,
        notes: notes.trim() || null,
        items: [...selectedList.map((item) => ({
          instrumentId: Number(item.instrument.instrumentId),
          quantity: 1,
          salePrice: item.salePrice ? Number(item.salePrice) : null,
          notes: item.notes || null,
        })), ...selectedAccessoryList.map(item => ({ accessoryId: item.accessory.accessoryId,
          quantity: Number(item.quantity), salePrice: Number(item.salePrice) || 0, notes: item.notes || null }))],
      };

      const result = isEditing
        ? await orderHandoverService.update(initialHandover.orderHandoverId, payload)
        : await orderHandoverService.create(payload);

      // Gửi thông báo đến Owner
      try {
        const staffUser = getCurrentUser();
        const staffDisplayName = staffUser?.fullName || staffUser?.username || "Sale Staff";
        const itemCount = selectedList.length + selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity), 0);
        const codeText = result?.handoverCode ? ` #${result.handoverCode}` : "";
        const pxkText = result?.outboundOrderCode ? ` (Phiếu xuất: #${result.outboundOrderCode})` : "";
        const customerInfo = `${customerName.trim()} - ${normalizedCustomerPhone}`;

        notificationService.add({
          dedupKey: result?.orderHandoverId
            ? `${isEditing ? 'order_handover_updated' : 'order_handover_submitted'}_${result.orderHandoverId}_${result.updatedAt || Date.now()}`
            : undefined,
          type: isEditing ? "ORDER_HANDOVER_UPDATED" : "ORDER_HANDOVER_SUBMITTED",
          role: "OWNER",
          title: isEditing ? "Sale Staff đã cập nhật đơn xuất hàng" : "Đơn xuất hàng mới từ Sale",
          desc: isEditing
            ? `Nhân viên ${staffDisplayName} vừa cập nhật đơn xuất hàng${codeText} cho khách hàng ${customerInfo}${pxkText}. Các nhiệm vụ kiểm định đã giao vẫn tiếp tục.`
            : `Nhân viên ${staffDisplayName} vừa gửi đơn xuất hàng${codeText} gồm ${itemCount} sản phẩm cho khách hàng ${customerInfo}${pxkText}. Vui lòng xem xét và duyệt xuất kho.`,
          time: "Vừa xong",
          data: {
            orderHandoverId: result?.orderHandoverId,
            handoverCode: result?.handoverCode,
            customerName: customerName.trim(),
            customerPhone: normalizedCustomerPhone,
            itemCount,
            outboundOrderId: result?.outboundOrderId,
            outboundOrderCode: result?.outboundOrderCode,
            saleStaffName: staffDisplayName,
          },
        });
      } catch (notifErr) {
        console.warn("Lỗi khi gửi thông báo đơn xuất hàng cho Owner:", notifErr);
      }

      onSuccess?.();
    } catch (err) {
      setError(apiErrorMessage(err, isEditing
        ? 'Không thể cập nhật đơn xuất hàng. Vui lòng kiểm tra lại.'
        : 'Không thể tạo đơn xuất hàng. Vui lòng kiểm tra lại.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="handover-modal-backdrop" onMouseDown={onClose}>
      <section
        className="handover-modal-window"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <header className="handover-modal-header">
          <div className="handover-header-title-wrap">
            <h2 className="handover-header-title">
              <PackageOpen size={22} style={{ color: '#7c3aed' }} />
              {isEditing ? 'Cập nhật đơn xuất hàng' : 'Tạo đơn xuất hàng'}
            </h2>
          </div>
          <button type="button" className="handover-close-btn" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {error && (
          <div className="handover-error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <form className="handover-form" onSubmit={handleSubmit}>
          {/* Main 2-Column Split Body */}
          <div className="handover-modal-body">
            {/* Left Column: Customer & Delivery Info */}
            <div className="handover-col-left">
              {/* Customer Information Card */}
              <div className="handover-section-card">
                <div className="handover-section-header">
                  <User size={16} />
                  <span>Thông tin khách hàng & Giao hàng</span>
                </div>
                <div className="handover-input-grid">
                  <label className="handover-field-label">
                    <span>Họ và tên khách hàng <b>*</b></span>
                    <div className="handover-input-wrapper">
                      <User size={15} className="handover-input-icon" />
                      <input
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Văn A"
                        required
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Số điện thoại liên hệ <b>*</b></span>
                    <div className="handover-input-wrapper">
                      <Phone size={15} className="handover-input-icon" />
                      <input
                        type="tel"
                        inputMode="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ví dụ: 0912 345 678"
                        maxLength={20}
                        autoComplete="tel"
                        aria-invalid={phoneValidationError ? 'true' : undefined}
                        aria-describedby={phoneValidationError ? 'handover-phone-error' : undefined}
                        required
                      />
                    </div>
                    {phoneValidationError && <small id="handover-phone-error" className="handover-field-error" role="alert">{phoneValidationError}</small>}
                  </label>

                  <label className="handover-field-label">
                    <span>Kênh bán hàng</span>
                    <div className="handover-input-wrapper">
                      <Store size={15} className="handover-input-icon" />
                      <input
                        type="text"
                        value={salesChannel}
                        onChange={(e) => setSalesChannel(e.target.value)}
                        maxLength={100}
                        placeholder="Ví dụ: Showroom, Website, Fanpage, Đại lý..."
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Ngày hẹn giao dự kiến</span>
                    <div className="handover-input-wrapper">
                      <Calendar size={15} className="handover-input-icon" />
                      <input
                        type="date"
                        min={localToday()}
                        value={expectedDeliveryDate}
                        onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Địa chỉ giao hàng <b>*</b></span>
                    <div className="handover-input-wrapper">
                      <MapPin size={15} className="handover-input-icon" style={{ top: '12px' }} />
                      <textarea
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Số nhà, tên đường, phường/xã, quận/huyện, tỉnh/thành..."
                        rows={2}
                        required
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Ghi chú từ Sale Staff gửi Owner & Kho</span>
                    <div className="handover-input-wrapper">
                      <FileText size={15} className="handover-input-icon" style={{ top: '12px' }} />
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Yêu cầu kiểm tra phím, tặng kèm khăn phủ/ống sấy, hẹn giao giờ hành chính..."
                        rows={2}
                      />
                    </div>
                  </label>
                </div>
              </div>

              {/* Live Summary Card */}
              <div className="handover-summary-box">
                <div className="handover-summary-top">
                  <span className="handover-summary-badge">
                    <CheckCircle2 size={13} /> Tóm tắt đơn xuất hàng
                  </span>
                </div>

                <div className="handover-summary-stats-grid">
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Số lượng đàn:</span>
                    <span className="handover-stat-value" style={{ color: '#7c3aed' }}>
                      {selectedList.length} đàn · {selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity), 0)} phụ kiện
                    </span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Khách nhận:</span>
                    <span className="handover-stat-value" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {customerName.trim() || '—'}
                    </span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Kênh bán:</span>
                    <span className="handover-stat-value">{salesChannel}</span>
                  </div>
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Trạng thái gửi:</span>
                    <span className="handover-stat-value" style={{ color: '#2563eb' }}>
                      Chờ soạn hàng
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* Right Column: Instrument Picker & Selected List */}
            <div className="handover-col-right">
              {/* Filter Toolbar */}
              <div className="handover-filter-toolbar">
                <div className="handover-pills-row">
                  <button type="button" className={`handover-pill-btn ${pickerType === 'INSTRUMENT' ? 'active' : ''}`} onClick={() => setPickerType('INSTRUMENT')}>Đàn piano ({stockInstruments.length})</button>
                  <button type="button" className={`handover-pill-btn ${pickerType === 'ACCESSORY' ? 'active' : ''}`} onClick={() => setPickerType('ACCESSORY')}>Phụ kiện ({accessories.length})</button>
                </div>
                <div className="handover-search-row">
                  <div className="handover-search-input-wrap">
                    <Search size={16} className="search-icon" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder={pickerType === 'ACCESSORY' ? 'Tìm tên, mã hoặc phân loại phụ kiện...' : 'Tìm theo số serial, model đàn, thương hiệu, vị trí kho...'}
                    />
                    {search && (
                      <button
                        type="button"
                        className="handover-search-clear"
                        onClick={() => setSearch('')}
                        title="Xóa tìm kiếm"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Condition Pills */}
                {pickerType === 'INSTRUMENT' && <div className="handover-pills-row">
                  <button
                    type="button"
                    className={`handover-pill-btn ${conditionFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('all')}
                  >
                    Tất cả đàn ({counts.all})
                  </button>
                  <button
                    type="button"
                    className={`handover-pill-btn ${conditionFilter === 'new' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('new')}
                  >
                    Đàn mới ({counts.new})
                  </button>
                  <button
                    type="button"
                    className={`handover-pill-btn ${conditionFilter === 'repaired' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('repaired')}
                  >
                    Đã sửa chữa ({counts.repaired})
                  </button>
                  <button
                    type="button"
                    className={`handover-pill-btn ${conditionFilter === 'used' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('used')}
                  >
                    Đàn cũ ({counts.used})
                  </button>
                  <button
                    type="button"
                    className={`handover-pill-btn ${conditionFilter === 'unrepairable' ? 'active' : ''}`}
                    onClick={() => setConditionFilter('unrepairable')}
                  >
                    Không thể sửa chữa ({counts.unrepairable})
                  </button>
                </div>}
              </div>

              {/* Scrollable Stock Grid */}
              <div className="handover-grid-container">
                {loading ? (
                  <div className="handover-empty-state">
                    <div className="handover-empty-icon">
                      <Music size={26} />
                    </div>
                    <p>Đang tải danh sách đàn trong kho...</p>
                    <span>Vui lòng chờ trong giây lát</span>
                  </div>
                ) : pickerType === 'ACCESSORY' ? (filteredAccessories.length === 0 ? <div className="handover-empty-state"><PackageOpen size={26} /><p>Không có phụ kiện còn tồn phù hợp</p></div> :
                  <div className="handover-grid">{pagedAccessories.map(item => {
                    const selected = selectedAccessories.has(item.accessoryId);
                    return <div key={`accessory-${item.accessoryId}`} className={`handover-inst-card ${selected ? 'selected' : ''}`} onClick={() => toggleAccessory(item)}>
                      <span className="handover-checkbox">{selected && <Check size={14} />}</span>
                      <div className="handover-inst-content"><div className="handover-inst-top"><span className="handover-inst-model">{item.accessoryName}</span><span className="handover-condition-badge new">Phụ kiện</span></div>
                        <span className="handover-serial-pill">Mã: {item.accessoryCode}</span>
                        <div className="handover-location-tag"><PackageOpen size={11} /><span>Tồn {item.stockQuantity} {item.unit}</span></div>
                      </div>
                    </div>;
                  })}</div>
                ) : filteredInstruments.length === 0 ? (
                  <div className="handover-empty-state">
                    <div className="handover-empty-icon">
                      <PackageOpen size={26} />
                    </div>
                    <p>Không tìm thấy cây đàn nào phù hợp</p>
                    <span>Hãy thử thay đổi từ khóa tìm kiếm hoặc điều chỉnh bộ lọc tình trạng đàn.</span>
                  </div>
                ) : (
                  <div className="handover-grid">
                    {pagedInstruments.map((item) => {
                      const isSelected = selectedItems.has(item.instrumentId);
                      const isLost = isLostInstrument(item);
                      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
                      const cond = conditionTag(item.condition);

                      return (
                        <div
                          key={item.instrumentId}
                          className={`handover-inst-card ${isSelected ? 'selected' : ''} ${isLost ? 'disabled lost' : ''}`}
                          onClick={() => toggleSelect(item)}
                          aria-disabled={isLost}
                          title={isLost ? 'Đàn đã được báo mất, không thể chọn để xuất kho' : undefined}
                        >
                          <span className="handover-checkbox">
                            {isSelected && <Check size={14} />}
                          </span>

                          <div className="handover-inst-content">
                            <div className="handover-inst-top">
                              <span className="handover-inst-model">
                                {model?.modelName || `Model #${item.modelId}`}
                              </span>
                              <span className={`handover-condition-badge ${cond.className}`}>
                                {isLost ? 'Bị mất' : cond.label}
                              </span>
                            </div>

                            <span className="handover-serial-pill">
                              SN: {item.serialNumber || 'Chưa có Serial'}
                            </span>

                            <div className="handover-location-tag">
                              <MapPin size={11} />
                              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {getLocationDisplay(item)}
                              </span>
                            </div>

                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {pickerTotalItems > PICKER_PAGE_SIZE && <div className="handover-picker-pagination">
                <span>Hiển thị {(pickerPage - 1) * PICKER_PAGE_SIZE + 1}–{Math.min(pickerPage * PICKER_PAGE_SIZE, pickerTotalItems)} / {pickerTotalItems}</span>
                <div>
                  <button type="button" disabled={pickerPage === 1} onClick={() => setPickerPage(page => page - 1)}>Trang trước</button>
                  <strong>{pickerPage} / {pickerTotalPages}</strong>
                  <button type="button" disabled={pickerPage === pickerTotalPages} onClick={() => setPickerPage(page => page + 1)}>Trang sau</button>
                </div>
              </div>}

              {/* Selected Pianos Bottom Drawer */}
              {(selectedList.length > 0 || selectedAccessoryList.length > 0) && (
                <div className="handover-selected-drawer">
                  <div className="handover-selected-drawer-head">
                    <div className="handover-selected-title">
                      <CheckCircle2 size={16} />
                      <span>Danh sách xuất hàng ({selectedList.length} đàn, {selectedAccessoryList.length} loại phụ kiện)</span>
                    </div>
                  </div>

                  <div className="handover-selected-list">
                    {selectedList.map((entry, idx) => {
                      const m = models.find((model) => Number(model.modelId) === Number(entry.instrument.modelId));
                      return (
                        <div key={entry.instrument.instrumentId} className="handover-selected-pill-item">
                          <span>#{idx + 1}</span>
                          <strong>{m?.modelName || `Model #${entry.instrument.modelId}`}</strong>
                          <span style={{ color: '#475467', fontWeight: 500, fontSize: '11px' }}>
                            ({entry.instrument.serialNumber || '—'})
                          </span>
                          <button
                            type="button"
                            className="handover-pill-delete-btn"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelect(entry.instrument);
                            }}
                            title="Bỏ chọn cây đàn này"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      );
                    })}
                    {selectedAccessoryList.map((entry, idx) => {
                      const quantity = Number(entry.quantity);
                      const stockQuantity = Number(entry.accessory.stockQuantity || 0);
                      const invalidQuantity = !Number.isInteger(quantity) || quantity <= 0 || quantity > stockQuantity;
                      return <div key={`selected-accessory-${entry.accessory.accessoryId}`} className={`handover-selected-pill-item ${invalidQuantity ? 'invalid' : ''}`}>
                        <span>PK{idx + 1}</span><strong>{entry.accessory.accessoryName}</strong>
                        <input type="number" min="1" max={stockQuantity} step="1" value={entry.quantity} aria-label={`Số lượng ${entry.accessory.accessoryName}`}
                          aria-invalid={invalidQuantity}
                          onChange={event => updateAccessorySelection(entry.accessory.accessoryId, { quantity: Number(event.target.value) })} style={{ width: 64 }} />
                        <span>{entry.accessory.unit}</span>
                        {invalidQuantity && <small className="handover-quantity-error">Nhập từ 1 đến {stockQuantity}</small>}
                        <button type="button" className="handover-pill-delete-btn" onClick={() => toggleAccessory(entry.accessory)} title="Bỏ phụ kiện"><Trash2 size={13} /></button>
                      </div>;
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <footer className="handover-modal-footer">
            <div className="handover-footer-summary">
              <span>Đã chọn: <strong>{selectedList.length} đàn · {selectedAccessoryList.reduce((sum, item) => sum + Number(item.quantity || 0), 0)} phụ kiện</strong></span>
            </div>

            <div className="handover-footer-actions">
              <button
                type="button"
                className="handover-btn-secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Hủy bỏ
              </button>
              <button
                type="submit"
                className={`handover-btn-primary ${selectedList.length === 0 && selectedAccessoryList.length === 0 ? 'missing-instrument' : ''}`}
                disabled={submitting || !deliveryAddress.trim() || Boolean(phoneValidationError) || hasInvalidAccessoryQuantity || (selectedList.length === 0 && selectedAccessoryList.length === 0)}
              >
                <Send size={15} />
                <span>
                  {selectedList.length === 0 && selectedAccessoryList.length === 0
                    ? 'Đơn xuất hàng cần ít nhất 1 sản phẩm'
                    : (submitting
                      ? (isEditing ? 'Đang lưu thay đổi...' : 'Đang gửi đơn xuất hàng...')
                      : (isEditing ? 'Lưu thay đổi và báo Owner' : 'Gửi danh sách sản phẩm cho Owner'))}
                </span>
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
