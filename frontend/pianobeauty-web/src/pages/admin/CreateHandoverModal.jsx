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
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authService';
import { notificationService } from '../../services/notificationService';
import './CreateHandoverModal.css';

const formatCurrency = (val) => {
  if (val == null || val === '' || isNaN(val)) return '—';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
};

export default function CreateHandoverModal({ isOpen, onClose, onSuccess }) {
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

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [conditionFilter, setConditionFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Map of instrumentId -> { instrument, salePrice, notes }
  const [selectedItems, setSelectedItems] = useState(new Map());

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setLoading(true);
    setError('');
    setSelectedItems(new Map());
    setCustomerName('');
    setCustomerPhone('');
    setDeliveryAddress('');
    setSalesChannel('Retail');
    setExpectedDeliveryDate('');
    setNotes('');
    setSearch('');
    setConditionFilter('all');
    setBrandFilter('all');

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
    ])
      .then(([insts, modelList, brandList, locList]) => {
        if (!active) return;
        const modelsArr = Array.isArray(modelList) ? modelList : modelList?.items || [];
        const brandsArr = Array.isArray(brandList) ? brandList : brandList?.items || [];
        const locsArr = Array.isArray(locList) ? locList : locList?.items || [];

        setModels(modelsArr);
        setBrands(brandsArr);
        setLocations(locsArr);

        // Filter available stock instruments
        const available = (insts || []).filter((item) => {
          const st = String(item.status || '').trim().toLowerCase();
          const excluded = [
            'sold', 'đã bán',
            'scrapped', 'đã thanh lý',
            'lost', 'bị mất',
            'reserved', 'chờ xuất',
            'dispatching', 'đang xuất',
            'under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'
          ];
          return !excluded.includes(st);
        });

        // Deduplicate by instrumentId
        const seen = new Set();
        const deduped = available.filter((item) => {
          if (!item?.instrumentId || seen.has(item.instrumentId)) return false;
          const st = String(item.status || '').trim().toLowerCase();
          if (['under-repair', 'under_repair', 'đang sửa chữa', 'in-repair', 'in_repair'].includes(st)) return false;
          seen.add(item.instrumentId);
          return true;
        });

        setStockInstruments(deduped);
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
  }, [isOpen]);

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

    stockInstruments.forEach((i) => {
      const cond = conditionTag(i.condition).className;
      if (cond === 'new') countNew += 1;
      else if (cond === 'repaired') countRepaired += 1;
      else countUsed += 1;
    });

    return {
      all: stockInstruments.length,
      new: countNew,
      repaired: countRepaired,
      used: countUsed,
    };
  }, [stockInstruments]);

  const filteredInstruments = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return stockInstruments.filter((item) => {
      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
      const brand = getBrandName(item.modelId);
      const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
      const cond = conditionTag(item.condition);

      // Filter by condition
      if (conditionFilter !== 'all' && cond.className !== conditionFilter) {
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
  const totalAmount = useMemo(() => {
    return selectedList.reduce((sum, item) => sum + (Number(item.salePrice) || 0), 0);
  }, [selectedList]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    if (!customerName.trim()) {
      return setError('Vui lòng nhập họ và tên khách hàng.');
    }
    if (!customerPhone.trim()) {
      return setError('Vui lòng nhập số điện thoại khách hàng.');
    }
    if (!deliveryAddress.trim()) {
      return setError('Vui lòng nhập địa chỉ giao hàng.');
    }
    if (selectedList.length === 0) {
      return setError('Vui lòng chọn ít nhất 1 cây đàn trong kho để bàn giao.');
    }

    setSubmitting(true);
    setError('');

    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryAddress: deliveryAddress.trim() || null,
        salesChannel: salesChannel || 'Retail',
        expectedDeliveryDate: expectedDeliveryDate ? new Date(expectedDeliveryDate).toISOString() : null,
        notes: notes.trim() || null,
        items: selectedList.map((item) => ({
          instrumentId: item.instrument.instrumentId,
          salePrice: item.salePrice ? Number(item.salePrice) : null,
          notes: item.notes || null,
        })),
      };

      const result = await orderHandoverService.create(payload);

      // Gửi thông báo đến Owner
      try {
        const staffUser = getCurrentUser();
        const staffDisplayName = staffUser?.fullName || staffUser?.username || "Sale Staff";
        const itemCount = selectedList.length;
        const codeText = result?.handoverCode ? ` #${result.handoverCode}` : "";
        const pxkText = result?.outboundOrderCode ? ` (Phiếu xuất: #${result.outboundOrderCode})` : "";
        const customerInfo = `${customerName.trim()}${customerPhone.trim() ? ` - ${customerPhone.trim()}` : ""}`;

        notificationService.add({
          type: "ORDER_HANDOVER_SUBMITTED",
          role: "OWNER",
          title: "Đơn bàn giao đàn mới từ Sale",
          desc: `Nhân viên ${staffDisplayName} vừa gửi đơn bàn giao${codeText} gồm ${itemCount} cây đàn cho khách hàng ${customerInfo}${pxkText}. Vui lòng xem xét và duyệt xuất kho.`,
          time: "Vừa xong",
          data: {
            orderHandoverId: result?.orderHandoverId,
            handoverCode: result?.handoverCode,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            itemCount,
            outboundOrderId: result?.outboundOrderId,
            outboundOrderCode: result?.outboundOrderCode,
            saleStaffName: staffDisplayName,
          },
        });
      } catch (notifErr) {
        console.warn("Lỗi khi gửi thông báo bàn giao cho Owner:", notifErr);
      }

      onSuccess?.();
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tạo đơn bàn giao. Vui lòng kiểm tra lại.'));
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
              Bàn giao danh sách sản phẩm
            </h2>
          </div>
          <button type="button" className="handover-close-btn" aria-label="Đóng" onClick={onClose}>
            <X size={18} />
          </button>
        </header>

        {/* Stepper Progress Bar */}
        <div className="handover-stepper-bar">
          <div className="handover-step-item completed">
            <span className="handover-step-circle">✓</span>
            <span>1. Khách chốt đàn & cọc</span>
          </div>
          <span className="handover-step-arrow">→</span>
          <div className="handover-step-item active">
            <span className="handover-step-circle">2</span>
            <span>2. Bàn giao cho Owner (Hiện tại)</span>
          </div>
          <span className="handover-step-arrow">→</span>
          <div className="handover-step-item">
            <span className="handover-step-circle">3</span>
            <span>3. Owner duyệt & tạo phiếu xuất</span>
          </div>
          <span className="handover-step-arrow">→</span>
          <div className="handover-step-item">
            <span className="handover-step-circle">4</span>
            <span>4. Nhân viên kho xuất đàn</span>
          </div>
        </div>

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
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="Ví dụ: 0912 345 678"
                        required
                      />
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Kênh bán hàng</span>
                    <div className="handover-input-wrapper">
                      <Store size={15} className="handover-input-icon" />
                      <select value={salesChannel} onChange={(e) => setSalesChannel(e.target.value)}>
                        <option value="Retail">Bán lẻ trực tiếp Showroom</option>
                        <option value="Online">Bán qua Website / Fanpage</option>
                        <option value="Showroom">Khách xem tại Showroom</option>
                        <option value="Wholesale">Bán buôn / Đại lý</option>
                      </select>
                    </div>
                  </label>

                  <label className="handover-field-label">
                    <span>Ngày hẹn giao dự kiến</span>
                    <div className="handover-input-wrapper">
                      <Calendar size={15} className="handover-input-icon" />
                      <input
                        type="date"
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
                    <CheckCircle2 size={13} /> Tóm tắt đơn bàn giao
                  </span>
                  <span className="handover-summary-total-label">Tổng giá trị đàn:</span>
                </div>
                <div className="handover-summary-total-value">
                  {formatCurrency(totalAmount)}
                </div>

                <div className="handover-summary-stats-grid">
                  <div className="handover-stat-item">
                    <span className="handover-stat-label">Số lượng đàn:</span>
                    <span className="handover-stat-value" style={{ color: '#7c3aed' }}>
                      {selectedList.length} cây đàn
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
                    <span className="handover-stat-value" style={{ color: '#d97706' }}>
                      Chờ Owner duyệt
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* Right Column: Instrument Picker & Selected List */}
            <div className="handover-col-right">
              {/* Filter Toolbar */}
              <div className="handover-filter-toolbar">
                <div className="handover-search-row">
                  <div className="handover-search-input-wrap">
                    <Search size={16} className="search-icon" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Tìm theo số serial, model đàn, thương hiệu, vị trí kho..."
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
                <div className="handover-pills-row">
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
                </div>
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
                    {filteredInstruments.map((item) => {
                      const isSelected = selectedItems.has(item.instrumentId);
                      const model = models.find((m) => Number(m.modelId) === Number(item.modelId));
                      const brand = getBrandName(item.modelId);
                      const cond = conditionTag(item.condition);

                      return (
                        <div
                          key={item.instrumentId}
                          className={`handover-inst-card ${isSelected ? 'selected' : ''}`}
                          onClick={() => toggleSelect(item)}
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
                                {cond.label}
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

                            <div className="handover-price-tag">
                              Giá: {item.sellingPrice ? formatCurrency(item.sellingPrice) : 'Chưa niêm yết'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Selected Pianos Bottom Drawer */}
              {selectedList.length > 0 && (
                <div className="handover-selected-drawer">
                  <div className="handover-selected-drawer-head">
                    <div className="handover-selected-title">
                      <CheckCircle2 size={16} />
                      <span>Danh sách bàn giao ({selectedList.length} cây đàn)</span>
                    </div>
                    <span style={{ fontSize: '11px', color: '#6b21a8' }}>
                      (Giá bán áp dụng tự động theo thiết lập của Owner)
                    </span>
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
                          <span>{entry.salePrice > 0 ? formatCurrency(entry.salePrice) : 'Chưa giá'}</span>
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
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Modal Footer */}
          <footer className="handover-modal-footer">
            <div className="handover-footer-summary">
              <span>Đã chọn: <strong>{selectedList.length} cây đàn</strong></span>
              <span>•</span>
              <span>Tổng giá trị: <strong>{formatCurrency(totalAmount)}</strong></span>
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
                className="handover-btn-primary"
                disabled={submitting || selectedList.length === 0}
              >
                <Send size={15} />
                <span>{submitting ? 'Đang gửi bàn giao...' : 'Gửi danh sách đàn cho Owner'}</span>
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
