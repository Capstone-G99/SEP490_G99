import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  PackageCheck,
  RefreshCw,
  User,
  X,
  Send,
} from 'lucide-react';
import { businessGet } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import { isOwner } from '../business/businessHooks';
import outboundOrderService from '../../api/outboundOrderService';
import { apiErrorMessage } from '../../api/apiError';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  Assigned: { label: 'Đã phân công', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Chờ duyệt xuất kho', class: 'inspected' },
  PendingDispatch: { label: 'Chờ xuất', class: 'assigned' },
  Dispatched: { label: 'Đã xuất', class: 'picking' },
  Completed: { label: 'Hoàn thành', class: 'completed' },
  Failed: { label: 'Thất bại', class: 'cancelled' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
};

const isPendingDisposal = (condition) => ['unrepairable', 'không thể sửa chữa', 'pendingdisposal', 'chờ thanh lý', 'chờ thanh lí']
  .includes(String(condition || '').trim().toLowerCase());

const getReplacementGroup = (instrument, reservedForOrder = false) => {
  const condition = String(instrument?.condition || '').trim().toLowerCase();
  const status = String(instrument?.instrumentStatus ?? instrument?.status ?? '').trim().toLowerCase();
  if (['new', 'mới', 'tốt', 'good'].includes(condition)) return 'New';
  if (['repaired', 'đã sửa chữa'].includes(condition)) return 'Repaired';
  if (isPendingDisposal(condition)) return 'Unrepairable';
  if (['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(condition)
    && (['repaired', 'đã sửa chữa'].includes(status) || (reservedForOrder && ['reserved', 'chờ xuất'].includes(status)))) return 'Repaired';
  return null;
};

const replacementGroupLabels = { New: 'Đàn mới', Repaired: 'Đàn cũ đã sửa chữa', Unrepairable: 'Chờ thanh lý' };

const isRepairedPiano = (instrument) => {
  if (!instrument) return false;
  if (getReplacementGroup(instrument, true) === 'Repaired') return true;
  const cond = String(instrument?.condition || '').trim().toLowerCase();
  const status = String(instrument?.instrumentStatus ?? instrument?.status ?? '').trim().toLowerCase();
  if (['repaired', 'đã sửa chữa'].includes(cond)) return true;
  if (['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond)) return true;
  if (['repaired', 'đã sửa chữa'].includes(status)) return true;
  return false;
};

const isSuitableReplacement = (instrument, target) => {
  const group = getReplacementGroup(instrument);
  if (!group || group !== getReplacementGroup(target, true) || !instrument.locationId) return false;
  const status = String(instrument.status || '').trim().toLowerCase();
  return group === 'Unrepairable'
    ? ['pendingdisposal', 'chờ thanh lý'].includes(status)
    : ['available', 'có sẵn', 'repaired', 'đã sửa chữa'].includes(status);
};

const renderCondition = (condition, instrumentStatus) => {
  const normalized = String(condition || '').trim().toLowerCase();
  const status = String(instrumentStatus || '').trim().toLowerCase();
  let label = condition || 'Chưa xác định';
  let color = 'sbm-badge-gray';
  if (['dispatching', 'đang xuất'].includes(status)) {
    label = 'Đang xuất';
    color = 'sbm-badge-purple';
  } else if (['reserved', 'chờ xuất'].includes(status)) {
    label = 'Chờ xuất';
    color = 'sbm-badge-purple';
  } else if (['out-for-repair', 'chờ sửa chữa', 'chưa sửa chữa'].includes(status)) {
    label = 'Chờ sửa chữa';
    color = 'sbm-badge-orange';
  } else if (['lost', 'bị mất'].includes(status)) {
    label = 'Bị mất';
    color = 'sbm-badge-red';
  } else if (isPendingDisposal(condition)) {
    label = 'Chờ thanh lý';
    color = 'sbm-badge-red';
  } else if (['repaired', 'đã sửa chữa'].includes(normalized)) {
    label = 'Đã sửa chữa (Repaired)';
    color = 'sbm-badge-purple';
  } else if (['used', 'old', 'cũ', 'đàn cũ', 'đã qua sử dụng'].includes(normalized)) {
    label = 'Đàn cũ (Used)';
    color = 'sbm-badge-orange';
  } else if (['new', 'mới', 'tốt', 'good'].includes(normalized)) {
    label = 'Mới (New)';
    color = 'sbm-badge-green';
  }
  return <span className={`sbm-badge ${color}`} style={{ padding: '2px 8px', fontSize: '11px' }}>{label}</span>;
};

const cleanRemarks = (text) => {
  if (!text) return '';
  const lines = text.split('\n');
  const seenLines = new Set();
  const result = [];
  let lastInspectionLine = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (result.length > 0 && result[result.length - 1] !== '') {
        result.push('');
      }
      continue;
    }
    if (trimmed.startsWith('Kết quả kiểm hàng:')) {
      lastInspectionLine = trimmed;
    } else {
      if (!seenLines.has(trimmed)) {
        seenLines.add(trimmed);
        result.push(trimmed);
      }
    }
  }

  if (lastInspectionLine) {
    result.push(lastInspectionLine);
  }

  return result.join('\n').trim();
};

export default function OutboundOrderDetail() {
  const { orderId } = useParams();
  const navigate = useNavigate();

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Item inspection states: key = outboundOrderItemId -> { status: 'pass'|'damaged'|'missing', reason: string }
  const [itemInspections, setItemInspections] = useState({});

  // Swap modal states
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapTargetItem, setSwapTargetItem] = useState(null);
  const [availableInstruments, setAvailableInstruments] = useState([]);
  const [swapError, setSwapError] = useState('');
  const [selectedReplacementId, setSelectedReplacementId] = useState(null);
  const [loadingInstruments, setLoadingInstruments] = useState(false);
  const [locations, setLocations] = useState([]);

  const getLocationName = (locationId) => locations.find((location) => String(location.locationId) === String(locationId))?.locationName?.trim()
    || 'Chưa có tên vị trí';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [data, locationData] = await Promise.all([
        outboundOrderService.getById(orderId),
        warehouseLocationService.getAll({ isActive: '' }),
      ]);
      setDetail(data);
      setLocations(Array.isArray(locationData) ? locationData : (locationData?.items || []));

      // Initialize item inspection status map from DB values
      const initialMap = {};
      (data.items || []).forEach((item) => {
        let st = item.status || '';
        // Đàn cũ đã sửa chữa hoặc chờ thanh lý không có trường hợp bị hỏng
        if (st === 'damaged' && (isPendingDisposal(item.condition) || isRepairedPiano(item))) {
          st = '';
        }
        initialMap[item.outboundOrderItemId] = {
          status: st,
          reason: item.notes || '',
        };
      });
      setItemInspections(initialMap);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn xuất kho.'));
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => { load(); }, [load]);

  const handleInspectionStatusChange = (itemId, newStatus) => {
    const item = detail?.items?.find((i) => i.outboundOrderItemId === itemId);
    if (newStatus === 'damaged' && (isPendingDisposal(item?.condition) || isRepairedPiano(item))) {
      return;
    }
    setItemInspections((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        status: newStatus,
      },
    }));
  };

  const handleReasonChange = (itemId, reason) => {
    setItemInspections((prev) => ({
      ...prev,
      [itemId]: {
        ...prev[itemId],
        reason,
      },
    }));
  };

  const buildItemsPayload = () => {
    return Object.entries(itemInspections).map(([itemId, val]) => ({
      outboundOrderItemId: Number(itemId),
      status: val.status || null,
      notes: val.reason ? val.reason.trim() : null,
    }));
  };

  const missingCount = Object.values(itemInspections).filter((item) => item.status === 'missing').length;
  const damagedCount = Object.values(itemInspections).filter((item) => item.status === 'damaged').length;
  const passCount = Object.values(itemInspections).filter((item) => item.status === 'pass').length;
  const hasIssues = missingCount > 0 || damagedCount > 0;
  const uninspectedCount = (detail?.items || []).filter((item) => !itemInspections[item.outboundOrderItemId]?.status).length;
  const canApprove = passCount > 0 && uninspectedCount === 0;
  const hasReplacementHistory = (detail?.allItems || detail?.items || []).some((item) => item.replacedByItemId != null || item.replacementHistory?.length > 0);
  const canSwapIncidents = isOwner() && (detail?.status === 'Inspected' || (detail?.status === 'Assigned' && hasReplacementHistory));

  const updateOrderStatus = async (newStatus, extraRemarks = '') => {
    if (!detail) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');

    try {
      // Build summary of inspection reasons
      const itemIssueSummaries = Object.entries(itemInspections)
        .filter(([, val]) => val.status || val.reason.trim())
        .map(([itemId, val]) => {
          const matchedItem = detail.items?.find((i) => String(i.outboundOrderItemId) === String(itemId));
          const code = matchedItem?.serialNumber || 'Chưa có serial';
          const statusText = val.status === 'damaged' ? 'Hư hỏng/Trầy xước' : val.status === 'missing' ? 'Thiếu hàng' : val.status === 'pass' ? 'Khớp hàng (Đạt)' : 'Chưa kiểm';
          return `[${code}: ${statusText}${val.reason ? ` - ${val.reason.trim()}` : ''}]`;
        });

      let baseRemarks = cleanRemarks(detail.remarks || '');
      const filteredRemarksLines = baseRemarks.split('\n').filter(line => !line.trim().startsWith('Kết quả kiểm hàng:'));
      let combinedRemarks = filteredRemarksLines.join('\n').trim();

      if (itemIssueSummaries.length > 0) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + `Kết quả kiểm hàng: ${itemIssueSummaries.join('; ')}`;
      }
      if (extraRemarks) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + extraRemarks;
      }
      if (combinedRemarks.length > 3800) {
        combinedRemarks = combinedRemarks.slice(-3800);
      }

      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: newStatus,
        remarks: combinedRemarks,
        items: buildItemsPayload(),
      });

      setSuccessMsg(
        newStatus === 'Completed'
          ? (hasIssues
              ? 'Đã xuất các sản phẩm Đủ. Hàng hỏng chuyển thành Đàn cũ / Chờ sửa chữa và ở lại kho; hàng thiếu chuyển sang Bị mất.'
              : 'Đã duyệt đơn xuất hàng. Các sản phẩm Đủ đã chuyển sang Đang xuất.')
          : newStatus === 'Inspected'
            ? 'Đã gửi kết quả soạn hàng.'
            : newStatus === 'Picking'
              ? 'Đã chuyển trạng thái sang Đang soạn hàng.'
              : newStatus === 'Cancelled'
                ? 'Đơn xuất hàng đã được hủy bỏ. Toàn bộ nhạc cụ đã được hoàn trả lại kho (Available).'
                : 'Cập nhật trạng thái phiếu xuất thành công.'
      );
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể cập nhật phiếu xuất kho.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleStartPicking = () => {
    updateOrderStatus('Picking');
  };

  const handleSendPickingResults = () => {
    if (uninspectedCount > 0) {
      setError(`Vui lòng chọn trạng thái kiểm hàng cho ${uninspectedCount} nhạc cụ còn lại trước khi gửi kết quả.`);
      return;
    } else {
      const summaryMsg = hasIssues
        ? `Phát hiện có sự cố sai lệch thực tế (${missingCount} thiếu/mất, ${damagedCount} hư hỏng). Bạn có chắc chắn muốn gửi kết quả soạn hàng đến Quản lý?`
        : `Xác nhận gửi kết quả soạn hàng cho phiếu ${detail?.orderCode}? Báo cáo kiểm hàng đầy đủ sẽ được gửi đến Quản lý để duyệt xuất kho.`;
      if (!window.confirm(summaryMsg)) {
        return;
      }
    }

    const reportTimestamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
    const reportNote = `\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - ${reportTimestamp}]: Nhân viên kho đã hoàn tất soạn hàng. ${hasIssues ? `Phát hiện sự cố: ${missingCount} thiếu/mất, ${damagedCount} hư hỏng.` : 'Toàn bộ nhạc cụ đều đạt yêu cầu.'}`;

    updateOrderStatus('Inspected', reportNote);
  };

  const handleApproveOutbound = () => {
    if (!canApprove) return setError('Cần kiểm tra đầy đủ và có ít nhất 1 sản phẩm Đủ mới được duyệt xuất hàng.');
    if (!window.confirm(`Xác nhận duyệt đơn ${detail?.orderCode} và xuất ${passCount} sản phẩm Đủ?`)) {
      return;
    }
    updateOrderStatus('Completed');
  };

  const handleApproveWithIssues = () => {
    if (!canApprove) return setError('Cần kiểm tra đầy đủ và có ít nhất 1 sản phẩm Đủ mới được duyệt xuất hàng.');
    const confirmMsg = `Quản lý xác nhận duyệt xuất hàng theo thực tế cho phiếu ${detail?.orderCode}?\n\n` +
      `- ${missingCount} sản phẩm thiếu/mất: sẽ chuyển trạng thái sang "Bị mất" (Lost) và không tính là sản phẩm xuất kho.\n` +
      `- ${damagedCount} sản phẩm hư hỏng: chuyển thành "Đàn cũ / Chờ sửa chữa", giữ lại trong kho và không xuất kho.\n` +
      `- ${passCount} sản phẩm đạt: xuất kho bình thường.\n\n` +
      `Bạn có chắc chắn muốn duyệt xuất hàng theo thực tế này?`;

    if (!window.confirm(confirmMsg)) {
      return;
    }
    updateOrderStatus('Completed');
  };

  const handleCancelOutbound = () => {
    if (!window.confirm(`Bạn có chắc chắn muốn hủy bỏ đơn xuất hàng ${detail?.orderCode}? Toàn bộ nhạc cụ đang giữ (Reserved) sẽ được hoàn trả lại kho (Available).`)) {
      return;
    }
    updateOrderStatus('Cancelled', '\n[QUYẾT ĐỊNH: ĐÃ HỦY BỎ ĐƠN XUẤT HÀNG]');
  };

  const handleOpenSwapModal = async (item) => {
    setSwapTargetItem(item);
    setSelectedReplacementId(null);
    setSwapError('');
    setAvailableInstruments([]);
    setShowSwapModal(true);
    setLoadingInstruments(true);
    try {
      const groups = await businessGet('business-inventory/instrument-groups');
      const data = { items: groups.flatMap(g => g.instruments.map(i => ({ ...i, condition: g.condition, modelId: g.modelId, modelName: g.modelName, receivedDate: i.receivedAt }))) };
      const currentIds = new Set((detail?.allItems || detail?.items || []).map(i => i.instrumentId));
      const availableList = (data.items || []).filter(inst => !currentIds.has(inst.instrumentId) && isSuitableReplacement(inst, item));
      setAvailableInstruments(availableList.sort((a, b) => new Date(a.receivedDate) - new Date(b.receivedDate) || Number(a.instrumentId) - Number(b.instrumentId)));
    } catch (err) {
      setSwapError(apiErrorMessage(err, 'Không thể tải danh sách nhạc cụ phù hợp để đổi.'));
    } finally {
      setLoadingInstruments(false);
    }
  };

  const handleConfirmSwap = async () => {
    if (!selectedReplacementId || !swapTargetItem) return;
    setUpdating(true);
    setSwapError('');
    setError('');
    setSuccessMsg('');
    try {
      const targetInspection = itemInspections[swapTargetItem.outboundOrderItemId];
      const targetReason = targetInspection?.reason || (targetInspection?.status === 'missing' ? 'Sản phẩm còn thiếu / bị mất khi kiểm kho' : 'Sản phẩm bị hư hỏng / trầy xước khi kiểm kho');

      await outboundOrderService.swapItem(detail.outboundOrderId, {
        targetItemId: swapTargetItem.outboundOrderItemId,
        replacementInstrumentId: selectedReplacementId,
        reason: targetReason,
      });

      const newInstrument = availableInstruments.find(i => i.instrumentId === selectedReplacementId);
      const originalOutcome = targetInspection?.status === 'missing' ? 'Bị mất' : 'Chờ sửa chữa';
      setSuccessMsg(`Đã đổi thành công sang nhạc cụ ${newInstrument?.serialNumber || 'Chưa có serial'}! Cây đàn được thay thế đã chuyển sang ${originalOutcome}.`);
      setShowSwapModal(false);
      setSwapTargetItem(null);
      await load();
    } catch (cause) {
      setSwapError(apiErrorMessage(cause, 'Không thể thay thế nhạc cụ.'));
    } finally {
      setUpdating(false);
    }
  };

  const renderSubBranches = (historyList, depth = 1) => {
    if (!historyList || historyList.length === 0) return null;
    return historyList.map((child, cIdx) => (
      <Fragment key={child.outboundOrderItemId || `sub-${depth}-${cIdx}`}>
        <tr className="outbound-branch-row">
          <td className="outbound-branch-cell-indicator" style={{ textAlign: 'right', color: '#7c3aed', fontWeight: 'bold' }}>
            <span style={{ display: 'inline-block', marginLeft: `${(depth - 1) * 16}px` }}>
              └──
            </span>
          </td>
          <td colSpan={5} className="outbound-branch-content-cell">
            <div className="outbound-branch-banner">
              <div className="outbound-branch-header">
                <span className="outbound-branch-tag">
                  Nhánh con {depth} (n{depth > 1 ? `+${depth - 1}` : ''}) · Đã đổi thay thế
                </span>
                <span className="outbound-branch-serial">
                  Serial: <strong className="outbound-serial">{child.serialNumber || 'Chưa có serial'}</strong>
                </span>
                {renderCondition(child.condition, child.instrumentStatus)}
                <span className="outbound-branch-loc">
                  {getLocationName(child.fromLocationId)}
                </span>
              </div>
              <div className="outbound-branch-detail">
                <span className={`outbound-branch-status-badge ${child.status === 'missing' ? 'missing' : 'damaged'}`}>
                  {child.status === 'missing' ? '❌ Bị mất / Còn thiếu' : '⚠ Hư hỏng / Trầy xước'}
                </span>
                <span className="outbound-branch-reason">
                  <strong>Lý do sự cố:</strong> {child.notes || 'Đã ghi nhận sự cố khi kiểm hàng'}
                </span>
              </div>
            </div>
          </td>
        </tr>
        {child.replacementHistory && child.replacementHistory.length > 0 && renderSubBranches(child.replacementHistory, depth + 1)}
      </Fragment>
    ));
  };

  const formatDate = (value) =>
    value
      ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
      : '—';

  const formatStatus = (status) => {
    const config = STATUS_MAP[status] || { label: status, class: 'default' };
    return <span className={`outbound-status ${config.class}`}>{config.label}</span>;
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main outbound-page">
        <Header />
        <div className="outbound-content">
          <button
            type="button"
            className="outbound-back"
            onClick={() => navigate('/outbound-orders?tab=tasks')}
          >
            <ArrowLeft size={17} /> Quay lại danh sách nhiệm vụ
          </button>

          <header className="outbound-heading">
            <div>
              <span className="outbound-eyebrow">
                <ClipboardList size={16} /> Kiểm kê & Soạn hàng xuất
              </span>
              <h1>{detail?.orderCode || 'CHI TIẾT ĐƠN XUẤT'}</h1>
            </div>
            <div className="outbound-heading-actions">
              {detail?.dispatchOrderId && <button type="button" className="outbound-button primary" onClick={() => navigate(`/dispatch-orders?orderId=${detail.outboundOrderId}`)}>Quản lý đơn đang xuất</button>}
              {detail && (detail.status === 'Draft' || detail.status === 'Assigned') && (
                <button
                  type="button"
                  className="outbound-button primary"
                  onClick={handleStartPicking}
                  disabled={updating}
                >
                  <PackageCheck size={18} /> Bắt đầu soạn hàng
                </button>
              )}

              {detail && detail.status === 'Picking' && (
                <button
                  type="button"
                  className="outbound-button primary outbound-btn-success"
                  onClick={handleSendPickingResults}
                  disabled={updating}
                >
                  <Send size={18} /> Gửi kết quả soạn hàng
                </button>
              )}

              {detail && detail.status === 'Inspected' && isOwner() && (
                <>
                  {!hasIssues ? (
                    <button
                      type="button"
                      className="outbound-button primary outbound-btn-success"
                      onClick={handleApproveOutbound}
                      disabled={updating || !canApprove}
                    >
                      <PackageCheck size={18} /> Duyệt đơn xuất hàng
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="outbound-button primary outbound-btn-success"
                        onClick={handleApproveWithIssues}
                        disabled={updating || !canApprove}
                      >
                        <CheckCircle2 size={18} /> Duyệt xuất hàng
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="outbound-button secondary outbound-btn-danger"
                    onClick={handleCancelOutbound}
                    disabled={updating}
                  >
                    <X size={18} /> Hủy bỏ đơn xuất
                  </button>
                </>
              )}
            </div>
          </header>

          {error && <div className="outbound-alert" role="alert">{error}</div>}
          {successMsg && <div className="outbound-alert outbound-alert-success" role="alert">{successMsg}</div>}

          {detail && detail.status === 'Inspected' && isOwner() && (
            <div className={`outbound-inspection-banner ${hasIssues ? 'warning' : 'success'}`}>
              {hasIssues ? (
                <AlertTriangle size={24} style={{ flexShrink: 0, marginTop: '2px', color: '#b54708' }} />
              ) : (
                <CheckCircle2 size={24} style={{ flexShrink: 0, marginTop: '2px', color: '#067647' }} />
              )}
              <div>
                <h4>
                  {hasIssues
                    ? `Báo cáo kiểm hàng từ kho: Phát hiện sự cố sai lệch thực tế (${missingCount} thiếu/mất, ${damagedCount} hư hỏng)`
                    : `Báo cáo kiểm hàng từ kho: Đầy đủ hàng theo yêu cầu (${passCount}/${detail.itemCount} đạt)`}
                </h4>
                {!canApprove && <p>Cần kiểm tra đầy đủ và có ít nhất 1 sản phẩm Đủ mới được duyệt xuất hàng.</p>}
              </div>
            </div>
          )}

          {loading && (
            <section className="outbound-detail-page-card outbound-detail-state">
              Đang tải chi tiết đơn xuất kho...
            </section>
          )}

          {!loading && detail && (
            <>
              <section className="outbound-detail-page-card">
                <div className="outbound-detail-grid">
                  <div>
                    <span>Mã phiếu xuất</span>
                    <strong>{detail.orderCode}</strong>
                  </div>
                  <div>
                    <span>Trạng thái</span>
                    <div>{formatStatus(detail.status)}</div>
                  </div>
                  <div>
                    <span>Nhân viên phụ trách</span>
                    <strong className="outbound-staff-badge">
                      <User size={13} />
                      {detail.assignedStaffName || 'Chưa phân công'}
                    </strong>
                  </div>
                  <div>
                    <span>Ngày xuất dự kiến</span>
                    <strong>{formatDate(detail.outboundDate)}</strong>
                  </div>
                  <div>
                    <span>Ngày tạo đơn</span>
                    <strong>{formatDate(detail.createdAt)}</strong>
                  </div>
                  <div>
                    <span>Cập nhật lần cuối</span>
                    <strong>{formatDate(detail.updatedAt)}</strong>
                  </div>
                </div>

                {detail.remarks && (
                  <div className="outbound-detail-note">
                    <span>Ghi chú & Lịch sử báo cáo</span>
                    <p style={{ whiteSpace: 'pre-line' }}>{cleanRemarks(detail.remarks)}</p>
                  </div>
                )}
              </section>

              <section className="outbound-detail-page-card outbound-detail-items">
                <div className="outbound-detail-title">
                  <div>
                    <h2>Bảng kiểm kê từng mặt hàng ({detail.itemCount} nhạc cụ)</h2>
                    <span style={{ fontSize: '12px', color: '#667085' }}>Kiểm tra thực tế kho</span>
                  </div>
                </div>

                <div className="outbound-table-wrap">
                  <table className="outbound-table">
                    <thead>
                      <tr>
                        <th style={{ width: '50px' }}>STT</th>
                        <th className="outbound-serial-heading">Số Serial</th>
                        <th>Tình trạng</th>
                        <th>Vị trí lấy đàn</th>
                        <th style={{ width: '220px' }}>Trạng thái kiểm hàng</th>
                        <th>Ghi lý do / Ghi chú kiểm hàng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items && detail.items.length > 0 ? (
                        detail.items.map((item, index) => {
                          const inspection = itemInspections[item.outboundOrderItemId] || {
                            status: '',
                            reason: '',
                          };

                          return (
                            <Fragment key={item.outboundOrderItemId || index}>
                              <tr>
                                <td><strong>{index + 1}</strong></td>
                                <td className="outbound-serial-cell">
                                  <strong className="outbound-serial">{item.serialNumber || 'Chưa có serial'}</strong>
                                  {item.replacementHistory && item.replacementHistory.length > 0 && (
                                    <div style={{ marginTop: '4px' }}>
                                      <span className="sbm-badge sbm-badge-purple" style={{ fontSize: '10px', padding: '1px 6px' }}>
                                        Đàn đổi mới ({item.replacementHistory.length} đàn tiền nhiệm)
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td>
                                  {renderCondition(item.condition, item.instrumentStatus)}
                                </td>
                                <td>
                                  {getLocationName(item.fromLocationId)}
                                </td>
                                <td>
                                  <select
                                    aria-label={`Trạng thái kiểm hàng serial ${item.serialNumber || index + 1}`}
                                    className={`outbound-inspection-select ${inspection.status || 'pending'}`}
                                    value={inspection.status}
                                    onChange={(e) => handleInspectionStatusChange(item.outboundOrderItemId, e.target.value)}
                                    disabled={detail.status !== 'Picking' || updating}
                                  >
                                    <option value="">-- Chưa kiểm tra --</option>
                                    <option value="pass">{isPendingDisposal(item.condition) ? '✓ Đạt' : '✓ Đạt (Đủ hàng)'}</option>
                                    {!isPendingDisposal(item.condition) && !isRepairedPiano(item) && (
                                      <option value="damaged">⚠ Hư hỏng / Trầy xước</option>
                                    )}
                                    <option value="missing">{isPendingDisposal(item.condition) ? '❌ Mất' : '❌ Còn thiếu / Bị mất'}</option>
                                  </select>
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="outbound-item-reason-input"
                                    placeholder="Ghi rõ lý do nếu thiếu / hư hỏng / lưu ý..."
                                    value={inspection.reason}
                                    onChange={(e) => handleReasonChange(item.outboundOrderItemId, e.target.value)}
                                    disabled={detail.status !== 'Picking' || updating}
                                  />
                                  {inspection.status === 'missing' && (
                                    <div style={{ fontSize: '11px', color: '#b42318', marginTop: '4px', fontWeight: 500 }}>
                                      * Khi Owner duyệt, đàn thiếu này sẽ được cập nhật cột status sang <strong>"Bị mất" (Lost)</strong> và không tính là sản phẩm xuất kho.
                                    </div>
                                  )}
                                  {inspection.status === 'damaged' && (
                                    <div style={{ fontSize: '11px', color: '#b54708', marginTop: '4px', fontWeight: 500 }}>
                                      * Khi Owner duyệt, đàn hư hỏng sẽ được chuyển thành <strong>Đàn cũ / Chờ sửa chữa</strong>, giữ lại vị trí trong kho và không xuất kho.
                                    </div>
                                  )}
                                  {canSwapIncidents && (inspection.status === 'missing' || inspection.status === 'damaged') && (
                                    <div style={{ marginTop: '6px' }}>
                                      <button
                                        type="button"
                                        className="outbound-button secondary"
                                        style={{ minHeight: '28px', padding: '0 10px', fontSize: '11px', gap: '5px' }}
                                        onClick={() => handleOpenSwapModal(item)}
                                        disabled={updating}
                                      >
                                        <RefreshCw size={12} /> Đổi cây đàn khác
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                              {item.replacementHistory && item.replacementHistory.length > 0 && renderSubBranches(item.replacementHistory, 1)}
                            </Fragment>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan="6" className="outbound-empty">
                            Không có dữ liệu nhạc cụ trong đơn này.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

              </section>
            </>
          )}

          {showSwapModal && swapTargetItem && (
            <div
              className="outbound-modal-backdrop"
              onMouseDown={() => setShowSwapModal(false)}
            >
              <section
                className="outbound-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Đổi nhạc cụ thay thế"
                onMouseDown={(e) => e.stopPropagation()}
                style={{ maxWidth: '650px' }}
              >
                <header>
                  <div>
                    <span>THAY THẾ SẢN PHẨM SỰ CỐ</span>
                    <h2>Đổi cây đàn khác cho serial {swapTargetItem.serialNumber || 'Chưa có serial'}</h2>
                  </div>
                  <button type="button" aria-label="Đóng" onClick={() => setShowSwapModal(false)}>
                    <X size={20} />
                  </button>
                </header>

                <div style={{ padding: '20px 24px' }}>
                  <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #eaecf0', marginBottom: '12px', fontSize: '13px' }}>
                    <div><strong>Đàn hiện tại:</strong> <span className="outbound-serial">{swapTargetItem.serialNumber || 'Chưa có serial'}</span></div>
                    <div style={{ marginTop: '4px', color: '#b54708' }}>
                      <strong>Tình trạng kiểm kho:</strong> {swapTargetItem.status === 'missing' || itemInspections[swapTargetItem.outboundOrderItemId]?.status === 'missing' ? '❌ Còn thiếu / Bị mất' : '⚠ Hư hỏng / Trầy xước'}
                    </div>
                  </div>

                  <div style={{ fontSize: '12px', color: '#027a48', background: '#ecfdf3', border: '1px solid #a6f4c5', borderRadius: '8px', padding: '8px 12px', marginBottom: '14px', lineHeight: 1.5 }}>
                    <strong>Quy định đổi đàn:</strong> Đàn mới chỉ đổi Đàn mới; Đàn cũ đã sửa chữa chỉ đổi Đàn cũ đã sửa chữa; Chờ thanh lý chỉ đổi Chờ thanh lý.
                  </div>

                  <p className="outbound-swap-heading">Danh sách đàn phù hợp: <strong>{replacementGroupLabels[getReplacementGroup(swapTargetItem, true)] || 'Chưa xác định nhóm'}</strong> ({availableInstruments.length} nhạc cụ)</p>
                  {swapError && <div className="outbound-alert" role="alert">{swapError}</div>}

                  <div className="outbound-swap-list">
                    {loadingInstruments ? (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Đang tải danh sách đàn phù hợp...</div>
                    ) : availableInstruments.length > 0 ? (
                      availableInstruments.map((inst) => {
                          const isSelected = selectedReplacementId === inst.instrumentId;
                          return (
                            <div
                              key={inst.instrumentId}
                              className={`outbound-swap-item ${isSelected ? 'selected' : ''}`}
                              onClick={() => setSelectedReplacementId(inst.instrumentId)}
                            >
                              <div>
                                <strong className="outbound-serial">Serial: {inst.serialNumber || 'Chưa có serial'}</strong>
                                {renderCondition(inst.condition, inst.status)}
                                <div style={{ fontSize: '12px', color: '#475467', marginTop: '4px' }}>{inst.modelName || `Model #${inst.modelId}`}</div>
                                <div style={{ fontSize: '11px', color: '#667085', marginTop: '4px' }}>
                                  Vị trí: {getLocationName(inst.locationId)}
                                </div>
                              </div>
                              <input
                                type="radio"
                                name="swapReplacement"
                                aria-label={`Chọn đàn serial ${inst.serialNumber || inst.instrumentId}`}
                                checked={isSelected}
                                onChange={() => setSelectedReplacementId(inst.instrumentId)}
                              />
                            </div>
                          );
                        })
                    ) : (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Không có đàn cùng nhóm sẵn sàng trong kho để thay thế.</div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px' }}>
                    <button
                      type="button"
                      className="outbound-button secondary"
                      onClick={() => setShowSwapModal(false)}
                      disabled={updating}
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      className="outbound-button primary outbound-btn-success"
                      onClick={handleConfirmSwap}
                      disabled={!selectedReplacementId || updating}
                    >
                      <CheckCircle2 size={17} /> Xác nhận đổi đàn
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
