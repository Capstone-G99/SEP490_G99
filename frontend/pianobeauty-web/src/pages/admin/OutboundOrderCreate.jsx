import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, PackageOpen, Search, Send } from 'lucide-react';
import instrumentService from '../../api/instrumentService';
import outboundOrderService from '../../api/outboundOrderService';
import userService from '../../api/userService';
import { instrumentModelService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const EXPORTABLE_CONDITIONS = new Set([
  'new', 'mới', 'đàn mới',
  'used', 'old', 'cũ', 'đàn cũ',
  'repaired', 'đã sửa chữa', 'refurbished', 'phục hồi',
]);

const warehouseReceivedTime = (instrument) => {
  const value = instrument.receivedAt || instrument.receivedDate || instrument.createdAt;
  if (!value) return Number.MAX_SAFE_INTEGER;

  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
};

const compareByWarehouseReceivedTime = (left, right) => {
  const difference = warehouseReceivedTime(left) - warehouseReceivedTime(right);
  return difference || Number(left.instrumentId) - Number(right.instrumentId);
};

const formatWarehouseReceivedAt = (instrument) => {
  const value = instrument.receivedAt || instrument.receivedDate || instrument.createdAt;
  if (!value || Number.isNaN(new Date(value).getTime())) return '—';

  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour12: false,
  }).format(new Date(value));
};

export default function OutboundOrderCreate() {
  const navigate = useNavigate();
  const location = useLocation();
  const editOrder = location.state?.editOrder;
  const isEditMode = !!editOrder;

  const [instruments, setInstruments] = useState([]);
  const [models, setModels] = useState([]);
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
        const [availableItems, userData, modelData] = await Promise.all([
          instrumentService.getEveryItem({ status: 'Available' }),
          userService.getEveryUser(),
          instrumentModelService.getAll(),
        ]);
        let exportableInstruments = (availableItems || []).filter(item => {
          const cond = String(item.condition || '').trim().toLowerCase();
          return EXPORTABLE_CONDITIONS.has(cond);
        });

        if (isEditMode && editOrder?.items?.length > 0) {
            const currentItemIds = editOrder.items.map(i => i.instrumentId);
            const currentInstruments = await Promise.all(
                currentItemIds.map(id => instrumentService.getById(id).catch(() => null))
            );
            const validCurrentInstruments = currentInstruments.filter(i => i !== null);
            exportableInstruments = [...exportableInstruments, ...validCurrentInstruments];
        }

        // Sắp xếp theo thứ tự thời gian nhập kho từ lâu nhất -> mới nhất (FIFO)
        exportableInstruments.sort(compareByWarehouseReceivedTime);

        setInstruments(exportableInstruments);
        setModels(Array.isArray(modelData) ? modelData : (modelData?.items || []));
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

  const visibleInstruments = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return instruments.filter((item) => !keyword || [item.inventoryNumber, item.serialNumber, item.condition, models.find((model) => Number(model.modelId) === Number(item.modelId))?.modelName]
      .some((value) => String(value || '').toLowerCase().includes(keyword)));
  }, [instruments, models, search]);

  const instrumentsByModel = useMemo(() => {
    const groups = new Map();
    visibleInstruments.forEach((instrument) => {
      const model = models.find((item) => Number(item.modelId) === Number(instrument.modelId));
      const key = String(instrument.modelId || 'unknown');
      if (!groups.has(key)) {
        groups.set(key, {
          modelId: key,
          modelName: model?.modelName || `Model #${instrument.modelId || 'chưa xác định'}`,
          instruments: []
        });
      }
      groups.get(key).instruments.push(instrument);
    });

    return [...groups.values()]
      .map((group) => ({
        ...group,
        // Sắp xếp các đàn trong từng model theo thời gian nhập kho từ lâu nhất -> mới nhất (FIFO)
        instruments: [...group.instruments].sort(compareByWarehouseReceivedTime),
      }))
      .sort((a, b) => {
        const fifoOrder = compareByWarehouseReceivedTime(a.instruments[0], b.instruments[0]);
        return fifoOrder || a.modelName.localeCompare(b.modelName, 'vi');
      });
  }, [visibleInstruments, models]);

  const toggleInstrument = (instrumentId) => {
    setSelectedIds((current) => current.includes(instrumentId)
      ? current.filter((id) => id !== instrumentId)
      : [...current, instrumentId]);
  };

  const conditionTag = (condition) => {
    const normalized = String(condition || '').trim().toLowerCase();
    if (['repaired', 'đã sửa chữa', 'refurbished', 'phục hồi'].includes(normalized)) {
      return { label: 'Đã sửa chữa', className: 'repaired' };
    }
    const isUsed = ['used', 'old', 'đàn cũ', 'cũ'].includes(normalized);
    return { label: isUsed ? 'Đàn cũ' : 'Đàn mới', className: isUsed ? 'used' : 'new' };
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!staffId) return setError('Vui lòng chọn nhân viên phụ trách nhặt hàng.');
    if (!referenceDocument.trim()) return setError('Vui lòng nhập số chứng từ xuất kho.');
    if (selectedIds.length === 0) return setError('Vui lòng chọn ít nhất một nhạc cụ.');
    setSubmitting(true);
    setError('');
    try {
      if (isEditMode) {
        await outboundOrderService.update(editOrder.outboundOrderId, {
          orderCode: referenceDocument.trim(),
          outboundDate: editOrder.outboundDate,
          status: editOrder.status,
          remarks: remarks.trim() || null,
          instrumentIds: selectedIds
        });
      } else {
        await outboundOrderService.create({ instrumentIds: selectedIds, referenceDocument: referenceDocument.trim(), remarks: remarks.trim() || null, assignedTo: Number(staffId) });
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
            <div><span className="outbound-eyebrow"><PackageOpen size={16} /> {isEditMode ? 'Chỉnh sửa phiếu xuất' : 'Phiếu xuất mới'}</span><h1>{isEditMode ? 'Chỉnh sửa phiếu xuất hàng' : 'Tạo phiếu xuất hàng'}</h1><p>Hiển thị tất cả đàn mới, đàn cũ và đàn đã sửa chữa đang có sẵn (sắp xếp theo thời gian nhập kho từ lâu nhất đến mới nhất - FIFO).</p></div>
            <button type="submit" className="outbound-button primary" disabled={submitting || loading}><Send size={17} /> {submitting ? 'Đang gửi yêu cầu...' : (isEditMode ? 'Lưu thay đổi' : 'Gửi yêu cầu đến nhân viên')}</button>
          </header>
          {error && <div className="outbound-alert" role="alert">{error}</div>}
          <section className="outbound-form-card">
            <div className="outbound-fields">
              <label><span>Số chứng từ <b>*</b></span><input value={referenceDocument} onChange={(event) => setReferenceDocument(event.target.value)} maxLength="100" placeholder="Ví dụ: PXK-2026-001" disabled={isEditMode} /></label>
              <label><span>Nhân viên nhặt hàng <b>*</b></span><select value={staffId} onChange={(event) => setStaffId(event.target.value)} disabled={isEditMode}><option value="">-- Chọn nhân viên kho --</option>{staffMembers.map((staff) => <option key={staff.userId} value={staff.userId}>{staff.fullName || staff.username}</option>)}</select></label>
              <label><span>Ghi chú</span><textarea value={remarks} onChange={(event) => setRemarks(event.target.value)} rows="3" placeholder="Thông tin giao nhận hoặc ghi chú khác" /></label>
            </div>
            <div className="outbound-picker-heading"><div><h2>Nhạc cụ xuất kho</h2><span>Đã chọn {selectedIds.length} nhạc cụ</span></div><label><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm mã đàn hoặc serial..." /></label></div>
            <div className="outbound-model-groups">
              {loading && <p className="outbound-grid-empty">Đang tải nhạc cụ...</p>}
              {!loading && visibleInstruments.length === 0 && <p className="outbound-grid-empty">Không có nhạc cụ phù hợp để xuất kho.</p>}
              {instrumentsByModel.map((group) => {
                const selectedCount = group.instruments.filter((item) => selectedIds.includes(item.instrumentId)).length;
                return <details className="outbound-model-group" key={group.modelId} open={Boolean(search.trim())}>
                  <summary><span><strong>{group.modelName}</strong><small>{group.instruments.length} nhạc cụ có sẵn</small></span>{selectedCount > 0 && <b>{selectedCount} đã chọn</b>}</summary>
                  <div className="outbound-instrument-grid">{group.instruments.map((item) => {
                    const selected = selectedIds.includes(item.instrumentId);
                    const tag = conditionTag(item.condition);
                    return <button type="button" key={item.instrumentId} className={`outbound-instrument ${selected ? 'selected' : ''}`} onClick={() => toggleInstrument(item.instrumentId)}><span className="outbound-check">{selected && <Check size={15} />}</span><div><span className="outbound-instrument-name"><strong>{item.inventoryNumber}</strong><b className={`outbound-condition-tag ${tag.className}`}>{tag.label}</b></span><span>Serial: {item.serialNumber || '—'}</span><small>Kho #{item.warehouseId} / Vị trí #{item.locationId}</small><small style={{ color: '#475467', marginTop: '2px', fontWeight: '500' }}>Nhập kho: {formatWarehouseReceivedAt(item)}</small></div></button>;
                  })}</div>
                </details>;
              })}
            </div>
          </section>
        </form>
      </main>
    </div>
  );
}
