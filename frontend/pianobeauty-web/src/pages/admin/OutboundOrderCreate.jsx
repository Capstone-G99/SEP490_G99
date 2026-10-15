import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, PackageOpen, Search, Send, MapPin } from 'lucide-react';
import { businessGet } from '../../api/businessService';
import instrumentService from '../../api/instrumentService';
import outboundOrderService from '../../api/outboundOrderService';
import userService from '../../api/userService';
import { instrumentModelService, warehouseLocationService, warehouseService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { isOwner } from '../business/businessHooks';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const getReceivedTimestamp = (item) => {
  const dateStr = item?.receivedAt || item?.receivedDate || item?.createdAt;
  if (!dateStr) return Number.POSITIVE_INFINITY;
  const time = new Date(dateStr).getTime();
  return isNaN(time) ? Number.POSITIVE_INFINITY : time;
};

const compareFifo = (a, b) => (getReceivedTimestamp(a) - getReceivedTimestamp(b))
  || Number(a.instrumentId) - Number(b.instrumentId);

const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch {
    return '—';
  }
};

export default function OutboundOrderCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const editOrder = location.state?.editOrder;
  const isEditMode = !!editOrder;

  const [salesChannel, setSalesChannel] = useState(isEditMode ? editOrder.salesChannel : 'Retail');
  const [instruments, setInstruments] = useState([]);
  const [models, setModels] = useState([]);
  const [locations, setLocations] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [selectedIds, setSelectedIds] = useState(isEditMode ? editOrder.items.map(i => i.instrumentId) : []);
  const [referenceDocument, setReferenceDocument] = useState(isEditMode ? editOrder.orderCode : '');
  const [remarks, setRemarks] = useState(isEditMode ? (editOrder.remarks || '') : '');
  const [staffId, setStaffId] = useState(isEditMode ? (editOrder.assignedTo || '') : '');
  const [staffMembers, setStaffMembers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadInstruments = async () => {
      try {
        const [data, userData, modelData, locationData, warehouseData] = await Promise.all([
          businessGet('business-inventory/instrument-groups').then(groups => ({ items: groups.flatMap(g => g.instruments.map(i => ({ ...i, condition: g.condition, modelId: g.modelId, receivedDate: i.receivedAt }))) })),
          userService.getEveryUser(),
          instrumentModelService.getAll(),
          warehouseLocationService.getAll().catch(() => []),
          warehouseService.getAll().catch(() => []),
        ]);
        const isAllowedExportStatus = (item) => {
          const status = String(item?.status || '').trim().toLowerCase();
          const cond = String(item?.condition || '').trim().toLowerCase();

          // 1. Đàn Chờ thanh lý (Condition: Không thể sửa chữa hoặc Status: Chờ thanh lý)
          const isPendingDisposal = (cond === 'unrepairable' || cond === 'không thể sửa chữa') || ['pendingdisposal', 'chờ thanh lý', 'chờ thanh lí'].includes(status);
          if (isPendingDisposal) {
            const excludedFromDisposal = ['reserved', 'chờ xuất', 'dispatching', 'đang xuất', 'sold', 'đã bán', 'scrapped', 'đã thanh lý', 'lost', 'bị mất'];
            return !excludedFromDisposal.includes(status);
          }

          // 2. Loại trừ các trạng thái không thể xuất
          const excludedStatuses = [
            'reserved', 'chờ xuất',
            'dispatching', 'đang xuất',
            'sold', 'đã bán',
            'scrapped', 'đã thanh lý',
            'lost', 'bị mất',
            'out-for-repair', 'chờ sửa chữa', 'chưa sửa chữa',
            'under-repair', 'in-repair', 'đang sửa chữa'
          ];
          if (excludedStatuses.includes(status)) {
            return false;
          }

          // 3. Đã sửa chữa (theo condition hoặc status) -> Cho phép xuất
          const isRepaired = ['repaired', 'đã sửa chữa'].includes(cond) || ['repaired', 'đã sửa chữa'].includes(status);
          if (isRepaired) {
            return true;
          }

          // 4. Loại trừ đàn cũ chưa sửa chữa (bản chất là chờ sửa chữa)
          const isUsedUnrepaired = ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond);
          if (isUsedUnrepaired) {
            return false;
          }

          // 5. Có sẵn (đàn mới có status Available hoặc chưa gán status)
          const isAvailable = status === 'available' || status === 'có sẵn' || !status;
          if (isAvailable) {
            return true;
          }

          return false;
        };

        let exportableInstruments = (data.items || []).filter(isAllowedExportStatus);

        if (isEditMode && editOrder?.items?.length > 0) {
            const currentItemIds = editOrder.items.map(i => i.instrumentId);
            const currentInstruments = await Promise.all(
                currentItemIds.map(id => instrumentService.getById(id).catch(() => null))
            );
            const validCurrentInstruments = currentInstruments.filter(i => i !== null);
            exportableInstruments = [...exportableInstruments, ...validCurrentInstruments];
        }

        // Sắp xếp danh sách nhạc cụ theo thứ tự nhập kho lâu nhất đến mới nhất (FIFO)
        exportableInstruments.sort(compareFifo);

        setInstruments(exportableInstruments);
        setModels(Array.isArray(modelData) ? modelData : (modelData?.items || []));
        setLocations(Array.isArray(locationData) ? locationData : (locationData?.items || []));
        setWarehouses(Array.isArray(warehouseData) ? warehouseData : (warehouseData?.items || []));
        setStaffMembers((userData.items || []).filter((user) => user.isActive !== false
          && ['WAREHOUSE_STAFF', 'STAFF'].includes(user.roleCode)));
      } catch (cause) {
        setError(apiErrorMessage(cause, 'Không thể tải danh sách nhạc cụ có thể xuất.'));
      } finally {
        setLoading(false);
      }
    };
    loadInstruments();
  }, [isEditMode, editOrder]);

  const getLocationDisplay = (item) => {
    const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId));
    const locCode = loc?.locationCode || item.locationCode;
    const locName = loc?.locationName || item.locationName;
    if (!locCode && !locName) {
      return 'Chưa xếp vị trí';
    }
    const whId = loc?.warehouseId || item.warehouseId;
    const wh = warehouses.find((w) => Number(w.warehouseId) === Number(whId));
    const whName = wh?.warehouseName || wh?.warehouseCode;

    const locText = locCode ? `${locCode}${locName ? ` - ${locName}` : ''}` : locName;
    return whName ? `${whName} · ${locText}` : locText;
  };

  const statusTag = (item) => {
    const cond = String(item?.condition || '').trim().toLowerCase();
    const status = String(item?.status || '').trim().toLowerCase();
    if (['dispatching', 'đang xuất'].includes(status)) {
      return { label: 'Đang xuất', className: 'reserved' };
    }
    if (['reserved', 'chờ xuất'].includes(status)) {
      return { label: 'Chờ xuất', className: 'reserved' };
    }
    if (status === 'pendingdisposal' || status === 'chờ thanh lý' || status === 'chờ thanh lí' || cond === 'unrepairable' || cond === 'không thể sửa chữa') {
      return { label: 'Chờ thanh lý', className: 'disposal' };
    }
    const isRepaired = ['repaired', 'đã sửa chữa'].includes(cond) || ['repaired', 'đã sửa chữa'].includes(status);
    if (isRepaired) {
      return { label: 'Đã sửa chữa', className: 'repaired' };
    }
    return { label: 'Có sẵn', className: 'new' };
  };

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

  const visibleInstruments = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return instruments.filter((item) => {
      if (!keyword) return true;
      const model = models.find((entry) => Number(entry.modelId) === Number(item.modelId));
      const loc = locations.find((entry) => Number(entry.locationId) === Number(item.locationId));
      const tag = conditionTag(item.condition);
      const st = statusTag(item);
      return [
        item.serialNumber,
        item.condition,
        tag.label,
        st.label,
        model?.modelName,
        loc?.locationCode,
        loc?.locationName,
        item.locationCode,
        item.locationName
      ].some((value) => String(value || '').toLowerCase().includes(keyword));
    });
  }, [instruments, models, locations, search]);

  const instrumentsByStatus = useMemo(() => {
    const groups = new Map();
    visibleInstruments.forEach((instrument) => {
      const status = statusTag(instrument);
      if (!groups.has(status.className)) {
        groups.set(status.className, { ...status, instruments: [], models: new Map() });
      }
      const statusGroup = groups.get(status.className);
      statusGroup.instruments.push(instrument);
      const model = models.find((item) => Number(item.modelId) === Number(instrument.modelId));
      const key = String(instrument.modelId || 'unknown');
      if (!statusGroup.models.has(key)) {
        statusGroup.models.set(key, {
          modelId: key,
          modelName: model?.modelName || `Model #${instrument.modelId || 'chưa xác định'}`,
          instruments: []
        });
      }
      statusGroup.models.get(key).instruments.push(instrument);
    });

    return [...groups.values()].map((group) => ({
      ...group,
      instruments: group.instruments.sort(compareFifo),
      models: [...group.models.values()].map((model) => ({
        ...model,
        instruments: model.instruments.sort(compareFifo),
      })).sort((a, b) => compareFifo(a.instruments[0], b.instruments[0])),
    })).sort((a, b) => compareFifo(a.instruments[0], b.instruments[0]));
  }, [visibleInstruments, models]);

  const toggleInstrument = (instrumentId) => {
    setSelectedIds((current) => current.includes(instrumentId)
      ? current.filter((id) => id !== instrumentId)
      : [...current, instrumentId]);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!staffId) return setError('Vui lòng chọn nhân viên phụ trách nhặt hàng.');
    if (!referenceDocument.trim()) return setError('Vui lòng nhập số chứng từ xuất kho.');
    if (selectedIds.length === 0) return setError('Vui lòng chọn ít nhất một nhạc cụ.');
    setSubmitting(true);
    setError('');
    try {
      const selectedInstruments = instruments.filter(i => selectedIds.includes(i.instrumentId));
      const isLiquidation = selectedInstruments.length > 0 && selectedInstruments.every(i => {
        const cond = String(i.condition || '').toLowerCase();
        const status = String(i.status || '').toLowerCase();
        return cond === 'unrepairable' || cond === 'không thể sửa chữa' || ['pendingdisposal', 'chờ thanh lý', 'chờ thanh lí'].includes(status);
      });

      if (isEditMode) {
        await outboundOrderService.update(editOrder.outboundOrderId, {
          orderCode: referenceDocument.trim(),
          outboundDate: editOrder.outboundDate,
          status: editOrder.status,
          remarks: remarks.trim() || null,
          instrumentIds: selectedIds
        });
      } else {
        const payload = { salesChannel, isLiquidation, instrumentIds: selectedIds, referenceDocument: referenceDocument.trim(), remarks: remarks.trim() || null, assignedTo: Number(staffId) };
        try {
          await outboundOrderService.create(payload);
        } catch (cause) {
          if (cause?.response?.data?.error?.code !== 'FIFO_CONFIRMATION_REQUIRED' || !isOwner()) throw cause;
          const warning = apiErrorMessage(cause);
          if (!window.confirm(`${warning}.\n\nBạn có xác nhận tiếp tục tạo phiếu xuất với các nhạc cụ đã chọn không?`)) return;
          await outboundOrderService.create({ ...payload, confirmFifoOverride: true });
        }
      }
      navigate('/outbound-orders');
    } catch (cause) {
      setError(apiErrorMessage(cause, isEditMode ? 'Không thể cập nhật phiếu xuất kho.' : 'Không thể tạo phiếu xuất kho.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <form className="outbound-content" onSubmit={submit}>
          <button type="button" className="outbound-back" onClick={() => navigate('/outbound-orders')}><ArrowLeft size={17} /> Quay lại danh sách</button>
          <header className="outbound-heading">
            <div><span className="outbound-eyebrow"><PackageOpen size={16} /> {isEditMode ? 'Chỉnh sửa phiếu xuất' : 'Phiếu xuất mới'}</span><h1>{isEditMode ? 'Chỉnh sửa phiếu xuất hàng' : 'Tạo phiếu xuất hàng'}</h1><p>Chọn các nhạc cụ đang có sẵn trong kho.</p></div>
            <button type="submit" className="outbound-button primary" disabled={submitting || loading}><Send size={17} /> {submitting ? 'Đang gửi yêu cầu...' : (isEditMode ? 'Lưu thay đổi' : 'Gửi yêu cầu đến nhân viên')}</button>
          </header>
          {error && <div className="outbound-alert" role="alert">{error}</div>}
          <section className="outbound-form-card">
            <div className="outbound-fields">
              <label><span>Số chứng từ <b>*</b></span><input value={referenceDocument} onChange={(event) => setReferenceDocument(event.target.value)} maxLength="100" placeholder="Ví dụ: PXK-2026-001" disabled={isEditMode} /></label>
              <label><span>Nhân viên nhặt hàng <b>*</b></span><select value={staffId} onChange={(event) => setStaffId(event.target.value)} disabled={isEditMode}><option value="">-- Chọn nhân viên kho --</option>{staffMembers.map((staff) => <option key={staff.userId} value={staff.userId}>{staff.fullName || staff.username}</option>)}</select></label>
              <label><span>Mô hình bán</span><select value={salesChannel} disabled={isEditMode} onChange={e => setSalesChannel(e.target.value)}><option value="Retail">Bán lẻ</option><option value="Wholesale">Bán sỉ</option></select></label>
              <label><span>Ghi chú</span><textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} rows="3" placeholder="Thông tin giao nhận hoặc ghi chú khác" /></label>
            </div>
            <div className="outbound-picker-heading"><div><h2>Nhạc cụ xuất kho</h2><span>Đã chọn {selectedIds.length} nhạc cụ</span></div><label><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm serial, model hoặc vị trí..." /></label></div>
            <div className="outbound-model-groups">
              {loading && <p className="outbound-grid-empty">Đang tải nhạc cụ...</p>}
              {!loading && visibleInstruments.length === 0 && <p className="outbound-grid-empty">Không có nhạc cụ phù hợp để xuất kho.</p>}
              {instrumentsByStatus.map((statusGroup) => {
                const statusSelectedCount = statusGroup.instruments.filter((item) => selectedIds.includes(item.instrumentId)).length;
                return <section className="outbound-status-group" key={statusGroup.className} aria-label={`Nhạc cụ ${statusGroup.label}`}>
                  <header className="outbound-status-group-heading">
                    <h3><span className={`outbound-condition-tag ${statusGroup.className}`}>{statusGroup.label}</span><small>{statusGroup.instruments.length} nhạc cụ</small></h3>
                    {statusSelectedCount > 0 && <strong>{statusSelectedCount} đã chọn</strong>}
                  </header>
                  {statusGroup.models.map((group) => {
                    const selectedCount = group.instruments.filter((item) => selectedIds.includes(item.instrumentId)).length;
                    return <details className="outbound-model-group" key={group.modelId} open={Boolean(search.trim())}>
                      <summary><span><strong>{group.modelName}</strong><small>{group.instruments.length} nhạc cụ</small></span>{selectedCount > 0 && <b>{selectedCount} đã chọn</b>}</summary>
                      <div className="outbound-instrument-grid">{group.instruments.map((item) => {
                        const selected = selectedIds.includes(item.instrumentId);
                        const st = statusTag(item);
                        return (
                          <button
                            type="button"
                            key={item.instrumentId}
                            className={`outbound-instrument ${selected ? 'selected' : ''}`}
                            onClick={() => toggleInstrument(item.instrumentId)}
                          >
                            <span className="outbound-check">{selected && <Check size={15} />}</span>
                            <div>
                              <span className="outbound-instrument-name">
                                <strong style={{ fontSize: '13px' }}>
                                  {item.serialNumber ? `Serial: ${item.serialNumber}` : 'Chưa có serial'}
                                </strong>
                                <b className={`outbound-condition-tag ${st.className}`}>{st.label}</b>
                              </span>
                              <small title={getLocationDisplay(item)} style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '1px' }}>
                                <MapPin size={12} style={{ flexShrink: 0, color: '#7c3aed' }} />
                                <span>Vị trí: {getLocationDisplay(item)}</span>
                              </small>
                              <small style={{ color: '#6366f1', fontWeight: 600, marginTop: '1px', display: 'block' }}>
                                Nhập kho: {formatDate(item.receivedAt || item.receivedDate || item.createdAt)}
                              </small>
                            </div>
                          </button>
                        );
                      })}</div>
                    </details>;
                  })}
                </section>;
              })}
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
