import { Fragment, useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  PackageCheck,
  RefreshCw,
  Save,
  User,
  X,
  Pencil,
  Send,
} from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
import instrumentService from '../../api/instrumentService';
import { apiErrorMessage } from '../../api/apiError';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  Assigned: { label: 'Đã phân công', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Chờ duyệt xuất kho', class: 'inspected' },
  Completed: { label: 'Đã xuất kho', class: 'completed' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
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

  // Report modal states
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState('Thiếu hàng xuất kho');
  const [reportContent, setReportContent] = useState('');

  // Owner report modal states
  const [showOwnerReportModal, setShowOwnerReportModal] = useState(false);
  const [ownerReportContent, setOwnerReportContent] = useState('');

  // Swap modal states
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [swapTargetItem, setSwapTargetItem] = useState(null);
  const [availableInstruments, setAvailableInstruments] = useState([]);
  const [swapSearch, setSwapSearch] = useState('');
  const [selectedReplacementId, setSelectedReplacementId] = useState(null);
  const [loadingInstruments, setLoadingInstruments] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await outboundOrderService.getById(orderId);
      setDetail(data);

      // Initialize item inspection status map from DB values
      const initialMap = {};
      (data.items || []).forEach((item) => {
        initialMap[item.outboundOrderItemId] = {
          status: item.status || '',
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
          const code = matchedItem ? matchedItem.inventoryNumber : `#${itemId}`;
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
              ? 'Quản lý đã duyệt xuất hàng theo thực tế! Sản phẩm thiếu đã chuyển sang "Bị mất" (Lost), sản phẩm lỗi đã chuyển sang "Đàn cũ" (Used).'
              : 'Quản lý đã duyệt đơn xuất hàng và trừ nhạc cụ khỏi kho thành công!')
          : newStatus === 'Inspected'
            ? 'Đã hoàn tất soạn hàng và gửi báo cáo kiểm hàng đến Quản lý! Phiếu chuyển sang trạng thái Chờ Quản lý duyệt xuất.'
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

  const handleSaveInspections = async () => {
    if (!detail) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');

    try {
      const itemIssueSummaries = Object.entries(itemInspections)
        .filter(([, val]) => val.status || val.reason.trim())
        .map(([itemId, val]) => {
          const matchedItem = detail.items?.find((i) => String(i.outboundOrderItemId) === String(itemId));
          const code = matchedItem ? matchedItem.inventoryNumber : `#${itemId}`;
          const statusText = val.status === 'damaged' ? 'Hư hỏng/Trầy xước' : val.status === 'missing' ? 'Thiếu hàng' : val.status === 'pass' ? 'Khớp hàng (Đạt)' : 'Chưa kiểm';
          return `[${code}: ${statusText}${val.reason ? ` - ${val.reason.trim()}` : ''}]`;
        });

      let baseRemarks = cleanRemarks(detail.remarks || '');
      const filteredRemarksLines = baseRemarks.split('\n').filter(line => !line.trim().startsWith('Kết quả kiểm hàng:'));
      let combinedRemarks = filteredRemarksLines.join('\n').trim();

      if (itemIssueSummaries.length > 0) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + `Kết quả kiểm hàng: ${itemIssueSummaries.join('; ')}`;
      }
      if (combinedRemarks.length > 3800) {
        combinedRemarks = combinedRemarks.slice(-3800);
      }

      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: detail.status,
        remarks: combinedRemarks,
        items: buildItemsPayload(),
      });

      setSuccessMsg('Đã lưu kết quả kiểm hàng thành công!');
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể lưu kết quả kiểm hàng.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleStartPicking = () => {
    updateOrderStatus('Picking');
  };

  const handleCompleteInspection = () => {
    const uninspectedCount = Object.values(itemInspections).filter((item) => !item.status).length;
    if (uninspectedCount > 0) {
      if (!window.confirm(`Còn ${uninspectedCount} nhạc cụ chưa chọn trạng thái kiểm hàng. Bạn có chắc chắn muốn hoàn tất soạn hàng và gửi báo cáo đến Quản lý?`)) {
        return;
      }
    } else {
      const summaryMsg = hasIssues
        ? `Phát hiện có sự cố sai lệch thực tế (${missingCount} thiếu/mất, ${damagedCount} hư hỏng). Bạn có chắc chắn muốn hoàn tất soạn hàng và gửi báo cáo kiểm hàng đến Quản lý?`
        : `Xác nhận hoàn tất soạn hàng cho phiếu ${detail?.orderCode}? Báo cáo kiểm hàng đầy đủ sẽ được gửi đến Quản lý để duyệt xuất kho.`;
      if (!window.confirm(summaryMsg)) {
        return;
      }
    }

    const reportTimestamp = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
    const reportNote = `\n[BÁO CÁO SOẠN HÀNG GỬI QUẢN LÝ - ${reportTimestamp}]: Nhân viên kho đã hoàn tất soạn hàng. ${hasIssues ? `Phát hiện sự cố: ${missingCount} thiếu/mất, ${damagedCount} hư hỏng.` : 'Toàn bộ nhạc cụ đều đạt yêu cầu.'}`;

    updateOrderStatus('Inspected', reportNote);
  };

  const handleApproveOutbound = () => {
    if (!window.confirm(`Quản lý xác nhận duyệt đơn xuất hàng ${detail?.orderCode}? Toàn bộ nhạc cụ sẽ được trừ khỏi kho.`)) {
      return;
    }
    updateOrderStatus('Completed');
  };

  const handleApproveWithIssues = () => {
    const confirmMsg = `Quản lý xác nhận duyệt xuất hàng theo thực tế cho phiếu ${detail?.orderCode}?\n\n` +
      `- ${missingCount} sản phẩm thiếu/mất: sẽ chuyển trạng thái sang "Bị mất" (Lost) và trừ khỏi kho.\n` +
      `- ${damagedCount} sản phẩm hư hỏng: sẽ chuyển tình trạng sang "Đàn cũ" (Used) và trừ khỏi kho.\n` +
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

  const handleOpenReportOwnerModal = () => {
    const missingItems = detail?.items?.filter(i => itemInspections[i.outboundOrderItemId]?.status === 'missing')
      .map(i => `${i.inventoryNumber} (Serial: ${i.serialNumber || '—'})`)
      .join(', ');
    const damagedItems = detail?.items?.filter(i => itemInspections[i.outboundOrderItemId]?.status === 'damaged')
      .map(i => `${i.inventoryNumber} (Serial: ${i.serialNumber || '—'})${itemInspections[i.outboundOrderItemId]?.reason ? ` - ${itemInspections[i.outboundOrderItemId].reason}` : ''}`)
      .join(', ');

    const defaultContent = `Kính gửi Chủ sở hữu (Owner),\n\nĐơn xuất hàng ${detail?.orderCode} sau khi kiểm kho phát hiện sự cố sai lệch thực tế:\n${missingItems ? `- Sản phẩm thiếu / mất: ${missingItems}\n` : ''}${damagedItems ? `- Sản phẩm hư hỏng / trầy xước: ${damagedItems}\n` : ''}\nKính đề nghị Owner xem xét và đưa ra quyết định:\n1. GIỮ ĐƠN: Quản lý sẽ duyệt xuất hàng theo thực tế (sản phẩm thiếu ghi nhận Bị mất, sản phẩm hỏng chuyển sang Đàn cũ).\n2. HỦY BỎ: Hủy bỏ đơn xuất hàng để hoàn trả toàn bộ nhạc cụ về kho và xử lý lại.`;

    setOwnerReportContent(defaultContent);
    setShowOwnerReportModal(true);
  };

  const handleSubmitOwnerReport = async (e) => {
    e.preventDefault();
    if (!ownerReportContent.trim()) {
      alert('Vui lòng nhập nội dung báo cáo gửi Owner.');
      return;
    }
    setUpdating(true);
    try {
      const reportHeader = `[BÁO CÁO GỬI OWNER: XIN Ý KIẾN QUYẾT ĐỊNH XUẤT KHO - ${new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())}]`;
      const baseRemarks = cleanRemarks(detail?.remarks || '');
      let updatedRemarks = `${baseRemarks ? baseRemarks + '\n\n' : ''}${reportHeader}\n${ownerReportContent.trim()}`;
      if (updatedRemarks.length > 3800) {
        updatedRemarks = updatedRemarks.slice(-3800);
      }

      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: detail.status,
        remarks: updatedRemarks,
      });

      setSuccessMsg('Đã gửi báo cáo sự cố lên Chủ sở hữu (Owner) thành công! Chờ Owner xem xét quyết định giữ đơn hoặc hủy bỏ.');
      setShowOwnerReportModal(false);
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể gửi báo cáo lên Owner.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenSwapModal = async (item) => {
    setSwapTargetItem(item);
    setSelectedReplacementId(null);
    setSwapSearch('');
    setShowSwapModal(true);
    setLoadingInstruments(true);
    try {
      const data = await instrumentService.getAll({ status: 'Available', sortOrder: 'asc', page: 1, pageSize: 100 });
      const currentIds = new Set((detail?.allItems || detail?.items || []).map(i => i.instrumentId));
      const validConditions = ['new', 'mới', 'repaired', 'đã sửa chữa'];
      const availableList = (data.items || []).filter(inst => {
        const cond = String(inst.condition || '').trim().toLowerCase();
        return validConditions.includes(cond) && !currentIds.has(inst.instrumentId);
      });
      setAvailableInstruments(availableList);
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tải danh sách nhạc cụ sẵn có để đổi.'));
    } finally {
      setLoadingInstruments(false);
    }
  };

  const handleConfirmSwap = async () => {
    if (!selectedReplacementId || !swapTargetItem) return;
    setUpdating(true);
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
      setSuccessMsg(`Đã đổi thành công sang nhạc cụ ${newInstrument?.inventoryNumber || ''}! Lịch sử thay đổi các đàn trước đó đã được lưu thành nhánh con.`);
      setShowSwapModal(false);
      setSwapTargetItem(null);
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể thay thế nhạc cụ.'));
    } finally {
      setUpdating(false);
    }
  };

  const handleOpenReportModal = () => {
    // Pre-populate report content with item issue reasons if available
    const issueNotes = Object.entries(itemInspections)
      .filter(([, val]) => val.status !== 'pass' || val.reason.trim())
      .map(([itemId, val]) => {
        const item = detail?.items?.find((i) => String(i.outboundOrderItemId) === String(itemId));
        return `- Nhạc cụ ${item?.inventoryNumber || itemId}: ${val.status === 'damaged' ? 'Bị lỗi/hỏng' : val.status === 'missing' ? 'Còn thiếu' : 'Kiểm tra'}${val.reason ? ` (${val.reason})` : ''}`;
      })
      .join('\n');

    setReportContent(issueNotes ? `Các vấn đề ghi nhận khi kiểm hàng:\n${issueNotes}` : '');
    setShowReportModal(true);
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    if (!reportContent.trim()) {
      alert('Vui lòng nhập nội dung chi tiết báo cáo sai lệch.');
      return;
    }

    setUpdating(true);
    try {
      const reportHeader = `[BÁO CÁO SAI LỆCH LOẠI: ${reportType.toUpperCase()} - ${new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())}]`;
      const reportBody = `Lý do / Nội dung: ${reportContent.trim()}`;

      let baseRemarks = cleanRemarks(detail?.remarks || '');
      const filteredRemarksLines = baseRemarks.split('\n').filter(line => !line.trim().startsWith('Kết quả kiểm hàng:'));
      let combinedRemarks = filteredRemarksLines.join('\n').trim();

      const itemIssueSummaries = Object.entries(itemInspections)
        .filter(([, val]) => val.status || val.reason.trim())
        .map(([itemId, val]) => {
          const matchedItem = detail?.items?.find((i) => String(i.outboundOrderItemId) === String(itemId));
          const code = matchedItem ? matchedItem.inventoryNumber : `#${itemId}`;
          const statusText = val.status === 'damaged' ? 'Hư hỏng/Trầy xước' : val.status === 'missing' ? 'Thiếu hàng' : val.status === 'pass' ? 'Khớp hàng (Đạt)' : 'Chưa kiểm';
          return `[${code}: ${statusText}${val.reason ? ` - ${val.reason.trim()}` : ''}]`;
        });
      if (itemIssueSummaries.length > 0) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + `Kết quả kiểm hàng: ${itemIssueSummaries.join('; ')}`;
      }

      let updatedRemarks = `${combinedRemarks ? combinedRemarks + '\n\n' : ''}${reportHeader}\n${reportBody}`;
      if (updatedRemarks.length > 3800) {
        updatedRemarks = updatedRemarks.slice(-3800);
      }

      // Chuyển trạng thái sang 'Inspected' (Chờ duyệt xuất kho) và lưu trạng thái kiểm từng đàn
      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: 'Inspected',
        remarks: updatedRemarks,
        items: buildItemsPayload(),
      });

      setSuccessMsg('Đã gửi báo cáo sai lệch đến Quản lý thành công! Phiếu đã chuyển sang trạng thái Chờ Quản lý duyệt xuất.');
      setShowReportModal(false);
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể gửi báo cáo sai lệch.'));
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
          <td colSpan={6} className="outbound-branch-content-cell">
            <div className="outbound-branch-banner">
              <div className="outbound-branch-header">
                <span className="outbound-branch-tag">
                  Nhánh con {depth} (n{depth > 1 ? `+${depth - 1}` : ''}) · Đã đổi thay thế
                </span>
                <strong className="outbound-inventory">{child.inventoryNumber}</strong>
                <span className="outbound-branch-serial">
                  Serial: <strong>{child.serialNumber || '—'}</strong>
                </span>
                <span className={`sbm-badge ${child.condition?.toLowerCase() === 'used' ? 'sbm-badge-orange' : child.condition?.toLowerCase() === 'repaired' ? 'sbm-badge-purple' : 'sbm-badge-green'}`} style={{ padding: '2px 8px', fontSize: '11px' }}>
                  {child.condition === 'Used' || child.condition === 'Cũ' ? 'Cũ (Used)' : child.condition === 'Repaired' || child.condition === 'Đã sửa chữa' ? 'Đã sửa chữa (Repaired)' : 'Mới (New)'}
                </span>
                <span className="outbound-branch-loc">
                  Kho #{child.fromWarehouseId} · Vị trí #{child.fromLocationId}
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
              <p>Trang kiểm từng hàng, ghi lý do sai lệch và hoàn tất xuất kho cho nhân viên.</p>
            </div>
            <div className="outbound-heading-actions">
              <button
                type="button"
                className="outbound-button secondary"
                onClick={load}
                disabled={loading || updating}
              >
                <RefreshCw size={17} className={loading || updating ? 'outbound-spin' : ''} /> Làm mới
              </button>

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
                <>
                  {hasIssues && (
                    <button
                      type="button"
                      className="outbound-button secondary outbound-btn-warning"
                      onClick={handleOpenReportModal}
                      disabled={updating}
                    >
                      <AlertTriangle size={18} /> Lập báo cáo sai lệch
                    </button>
                  )}
                  <button
                    type="button"
                    className="outbound-button primary outbound-btn-success"
                    onClick={handleCompleteInspection}
                    disabled={updating}
                  >
                    <CheckCircle2 size={18} /> Hoàn tất soạn hàng
                  </button>
                </>
              )}

              {detail && detail.status === 'Inspected' && (
                <>
                  {!hasIssues ? (
                    <button
                      type="button"
                      className="outbound-button primary outbound-btn-success"
                      onClick={handleApproveOutbound}
                      disabled={updating}
                    >
                      <PackageCheck size={18} /> Duyệt đơn xuất hàng
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="outbound-button primary outbound-btn-success"
                        onClick={handleApproveWithIssues}
                        disabled={updating}
                      >
                        <CheckCircle2 size={18} /> Duyệt xuất hàng (Chấp nhận thực tế)
                      </button>
                      <button
                        type="button"
                        className="outbound-button secondary"
                        onClick={() => navigate('/outbound-orders/create', { state: { editOrder: detail } })}
                        disabled={updating}
                      >
                        <Pencil size={18} /> Đổi sản phẩm khác
                      </button>
                      <button
                        type="button"
                        className="outbound-button secondary outbound-btn-warning"
                        onClick={handleOpenReportOwnerModal}
                        disabled={updating}
                      >
                        <AlertTriangle size={18} /> Báo cáo lên Owner
                      </button>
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
                </>
              )}
            </div>
          </header>

          {error && <div className="outbound-alert" role="alert">{error}</div>}
          {successMsg && <div className="outbound-alert outbound-alert-success" role="alert">{successMsg}</div>}

          {detail && detail.status === 'Inspected' && (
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
                <p>
                  {hasIssues
                    ? 'Quản lý có thể: (1) Duyệt xuất hàng theo thực tế kiểm kê (sản phẩm thiếu chuyển sang Bị mất, sản phẩm hỏng chuyển sang Đàn cũ); (2) Đổi sản phẩm mất/hỏng sang cây đàn khác trong kho; (3) Báo cáo lên Owner để quyết định giữ đơn hoặc hủy bỏ.'
                    : 'Toàn bộ nhạc cụ đều khớp và đạt chất lượng kiểm tra. Quản lý có thể bấm "Duyệt đơn xuất hàng" để hoàn tất xuất kho.'}
                </p>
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
                  {detail.status !== 'Completed' && detail.status !== 'Cancelled' && (
                    <button
                      type="button"
                      className="outbound-button secondary"
                      style={{ minHeight: '36px', padding: '0 14px', fontSize: '13px' }}
                      onClick={handleSaveInspections}
                      disabled={updating}
                    >
                      <Save size={16} /> Lưu kết quả kiểm hàng
                    </button>
                  )}
                </div>

                <div className="outbound-table-wrap">
                  <table className="outbound-table">
                    <thead>
                      <tr>
                        <th style={{ width: '50px' }}>STT</th>
                        <th>Mã nhạc cụ</th>
                        <th>Số Serial</th>
                        <th>Tình trạng</th>
                        <th>Kho & Vị trí lấy đàn</th>
                        <th style={{ width: '220px' }}>Trạng thái kiểm hàng</th>
                        <th>Ghi lý do / Ghi chú kiểm hàng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items && detail.items.length > 0 ? (
                        detail.items.map((item, index) => {
                          const inspection = itemInspections[item.outboundOrderItemId] || {
                            status: 'pass',
                            reason: '',
                          };

                          return (
                            <Fragment key={item.outboundOrderItemId || index}>
                              <tr>
                                <td><strong>{index + 1}</strong></td>
                                <td>
                                  <strong className="outbound-inventory">{item.inventoryNumber}</strong>
                                  {item.replacementHistory && item.replacementHistory.length > 0 && (
                                    <div style={{ marginTop: '4px' }}>
                                      <span className="sbm-badge sbm-badge-purple" style={{ fontSize: '10px', padding: '1px 6px' }}>
                                        Đàn đổi mới ({item.replacementHistory.length} đàn tiền nhiệm)
                                      </span>
                                    </div>
                                  )}
                                </td>
                                <td>{item.serialNumber || '—'}</td>
                                <td>
                                  <span className={`sbm-badge ${item.condition?.toLowerCase() === 'used' ? 'sbm-badge-orange' : item.condition?.toLowerCase() === 'repaired' ? 'sbm-badge-purple' : 'sbm-badge-green'}`} style={{ padding: '2px 8px', fontSize: '11px' }}>
                                    {item.condition === 'Used' || item.condition === 'Cũ' ? 'Cũ (Used)' : item.condition === 'Repaired' || item.condition === 'Đã sửa chữa' ? 'Đã sửa chữa (Repaired)' : 'Mới (New)'}
                                  </span>
                                </td>
                                <td>
                                  Kho #{item.fromWarehouseId} · Vị trí #{item.fromLocationId}
                                </td>
                                <td>
                                  <select
                                    className={`outbound-inspection-select ${inspection.status || 'pending'}`}
                                    value={inspection.status}
                                    onChange={(e) => handleInspectionStatusChange(item.outboundOrderItemId, e.target.value)}
                                    disabled={detail.status === 'Completed' || detail.status === 'Cancelled'}
                                  >
                                    <option value="">-- Chưa kiểm tra --</option>
                                    <option value="pass">✓ Đạt (Đủ hàng)</option>
                                    <option value="damaged">⚠ Hư hỏng / Trầy xước</option>
                                    <option value="missing">❌ Còn thiếu / Bị mất</option>
                                  </select>
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="outbound-item-reason-input"
                                    placeholder="Ghi rõ lý do nếu thiếu / hư hỏng / lưu ý..."
                                    value={inspection.reason}
                                    onChange={(e) => handleReasonChange(item.outboundOrderItemId, e.target.value)}
                                    disabled={detail.status === 'Completed' || detail.status === 'Cancelled'}
                                  />
                                  {inspection.status === 'missing' && (
                                    <div style={{ fontSize: '11px', color: '#b42318', marginTop: '4px', fontWeight: 500 }}>
                                      * Khi Manager duyệt, đàn thiếu này sẽ được cập nhật cột status sang <strong>"Bị mất" (Lost)</strong> và trừ khỏi kho.
                                    </div>
                                  )}
                                  {inspection.status === 'damaged' && (
                                    <div style={{ fontSize: '11px', color: '#b54708', marginTop: '4px', fontWeight: 500 }}>
                                      * Khi Manager duyệt, đàn hư hỏng sẽ được cập nhật cột condition từ <strong>Mới sang Cũ (Used)</strong>.
                                    </div>
                                  )}
                                  {detail.status === 'Inspected' && (inspection.status === 'missing' || inspection.status === 'damaged') && (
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
                          <td colSpan="7" className="outbound-empty">
                            Không có dữ liệu nhạc cụ trong đơn này.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {detail.status !== 'Completed' && detail.status !== 'Cancelled' && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #eaecf0' }}>
                    <button
                      type="button"
                      className="outbound-button primary"
                      onClick={handleSaveInspections}
                      disabled={updating}
                    >
                      <Save size={18} /> Lưu kết quả kiểm hàng
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {/* Modal Lập Báo Cáo Sai Lệch */}
          {showReportModal && (
            <div
              className="outbound-modal-backdrop"
              onMouseDown={() => setShowReportModal(false)}
            >
              <section
                className="outbound-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Lập báo cáo sai lệch"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <header>
                  <div>
                    <span>BÁO CÁO NHẬP / XUẤT KHO</span>
                    <h2>Lập báo cáo sai lệch - Phiếu {detail?.orderCode}</h2>
                  </div>
                  <button type="button" aria-label="Đóng" onClick={() => setShowReportModal(false)}>
                    <X size={20} />
                  </button>
                </header>

                <form onSubmit={handleSubmitReport} className="outbound-fields" style={{ display: 'grid', gridTemplateColumns: '1fr' }}>
                  <label>
                    <span>Loại sai lệch phát hiện <b>*</b></span>
                    <select
                      value={reportType}
                      onChange={(e) => setReportType(e.target.value)}
                    >
                      <option value="Thiếu hàng xuất kho">Thiếu sản phẩm / không đủ số lượng</option>
                      <option value="Hàng bị hư hỏng / trầy xước">Sản phẩm bị hư hỏng / trầy xước / lỗi kỹ thuật</option>
                      <option value="Mã serial không khớp">Sai mã nhạc cụ / không khớp serial</option>
                      <option value="Khác">Lý do sai lệch khác</option>
                    </select>
                  </label>

                  <label>
                    <span>Nội dung báo cáo chi tiết gửi Quản lý <b>*</b></span>
                    <textarea
                      rows={5}
                      value={reportContent}
                      onChange={(e) => setReportContent(e.target.value)}
                      placeholder="Mô tả cụ thể danh sách sản phẩm bị sai lệch, thiếu hàng hoặc lý do không thể xuất kho..."
                      required
                    />
                  </label>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                    <button
                      type="button"
                      className="outbound-button secondary"
                      onClick={() => setShowReportModal(false)}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="outbound-button primary outbound-btn-warning"
                      disabled={updating}
                    >
                      <FileText size={17} /> Gửi báo cáo sai lệch
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Modal Báo Cáo Sự Cố Lên Chủ Sở Hữu (Owner) */}
          {showOwnerReportModal && (
            <div
              className="outbound-modal-backdrop"
              onMouseDown={() => setShowOwnerReportModal(false)}
            >
              <section
                className="outbound-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Báo cáo lên Owner"
                onMouseDown={(e) => e.stopPropagation()}
              >
                <header>
                  <div>
                    <span>BÁO CÁO CẤP QUẢN TRỊ</span>
                    <h2>Báo cáo sự cố sai lệch lên Chủ sở hữu (Owner)</h2>
                  </div>
                  <button type="button" aria-label="Đóng" onClick={() => setShowOwnerReportModal(false)}>
                    <X size={20} />
                  </button>
                </header>

                <form onSubmit={handleSubmitOwnerReport} className="outbound-fields" style={{ display: 'grid', gridTemplateColumns: '1fr' }}>
                  <div style={{ padding: '12px 16px', background: '#fffaeb', border: '1px solid #fedf89', borderRadius: '10px', fontSize: '13px', color: '#b54708' }}>
                    <strong>Phiếu xuất: {detail?.orderCode}</strong>
                    <div style={{ marginTop: '4px' }}>
                      Phát hiện sự cố sai lệch thực tế: <strong>{missingCount}</strong> đàn thiếu/mất và <strong>{damagedCount}</strong> đàn hư hỏng/trầy xước.
                    </div>
                  </div>

                  <label>
                    <span>Nội dung báo cáo chi tiết gửi Chủ sở hữu (Owner) <b>*</b></span>
                    <textarea
                      rows={8}
                      value={ownerReportContent}
                      onChange={(e) => setOwnerReportContent(e.target.value)}
                      placeholder="Nhập nội dung đề xuất xin ý kiến Owner để quyết định giữ đơn hoặc hủy bỏ..."
                      required
                    />
                  </label>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                    <button
                      type="button"
                      className="outbound-button secondary"
                      onClick={() => setShowOwnerReportModal(false)}
                      disabled={updating}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="outbound-button primary outbound-btn-warning"
                      disabled={updating}
                    >
                      <Send size={17} /> Gửi báo cáo lên Owner
                    </button>
                  </div>
                </form>
              </section>
            </div>
          )}

          {/* Modal Đổi Cây Đàn Khác */}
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
                    <h2>Đổi cây đàn khác cho {swapTargetItem.inventoryNumber}</h2>
                  </div>
                  <button type="button" aria-label="Đóng" onClick={() => setShowSwapModal(false)}>
                    <X size={20} />
                  </button>
                </header>

                <div style={{ padding: '20px 24px' }}>
                  <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #eaecf0', marginBottom: '12px', fontSize: '13px' }}>
                    <div><strong>Đàn hiện tại:</strong> {swapTargetItem.inventoryNumber} (Serial: {swapTargetItem.serialNumber || '—'})</div>
                    <div style={{ marginTop: '4px', color: '#b54708' }}>
                      <strong>Tình trạng kiểm kho:</strong> {swapTargetItem.status === 'missing' || itemInspections[swapTargetItem.outboundOrderItemId]?.status === 'missing' ? '❌ Còn thiếu / Bị mất' : '⚠ Hư hỏng / Trầy xước'}
                    </div>
                  </div>

                  <div style={{ fontSize: '12px', color: '#027a48', background: '#ecfdf3', border: '1px solid #a6f4c5', borderRadius: '8px', padding: '8px 12px', marginBottom: '14px', lineHeight: 1.5 }}>
                    ✓ <strong>Quy định đổi đàn:</strong> Chỉ được chọn đàn <strong>Mới (New)</strong> hoặc <strong>Đã sửa chữa (Repaired)</strong>. Không được đổi đàn cũ (Used) để đảm bảo chất lượng đơn xuất. Đàn cũ sẽ được lưu lại trong lịch sử nhánh con của đơn.
                  </div>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#344054' }}>
                    <span>Tìm nhạc cụ sẵn có (Available) trong kho để thay thế:</span>
                    <input
                      type="text"
                      className="outbound-item-reason-input"
                      placeholder="Tìm theo mã nhạc cụ, serial..."
                      value={swapSearch}
                      onChange={(e) => setSwapSearch(e.target.value)}
                    />
                  </label>

                  <div className="outbound-swap-list">
                    {loadingInstruments ? (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Đang tải danh sách nhạc cụ sẵn có...</div>
                    ) : availableInstruments.filter(inst => {
                        const q = swapSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (inst.inventoryNumber || '').toLowerCase().includes(q) || (inst.serialNumber || '').toLowerCase().includes(q);
                      }).length > 0 ? (
                      availableInstruments
                        .filter(inst => {
                          const q = swapSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (inst.inventoryNumber || '').toLowerCase().includes(q) || (inst.serialNumber || '').toLowerCase().includes(q);
                        })
                        .map((inst) => {
                          const isSelected = selectedReplacementId === inst.instrumentId;
                          return (
                            <div
                              key={inst.instrumentId}
                              className={`outbound-swap-item ${isSelected ? 'selected' : ''}`}
                              onClick={() => setSelectedReplacementId(inst.instrumentId)}
                            >
                              <div>
                                <strong style={{ color: '#6941c6', fontSize: '13px' }}>{inst.inventoryNumber}</strong>
                                <span style={{ marginLeft: '10px', fontSize: '12px', color: '#475467' }}>Serial: {inst.serialNumber || '—'}</span>
                                <span className={`sbm-badge ${inst.condition?.toLowerCase() === 'repaired' ? 'sbm-badge-purple' : 'sbm-badge-green'}`} style={{ marginLeft: '8px', padding: '1px 6px', fontSize: '11px' }}>
                                  {inst.condition === 'Repaired' || inst.condition === 'Đã sửa chữa' ? 'Đã sửa chữa (Repaired)' : 'Mới (New)'}
                                </span>
                                <div style={{ fontSize: '11px', color: '#667085', marginTop: '4px' }}>
                                  Kho #{inst.warehouseId} · Vị trí #{inst.locationId}
                                </div>
                              </div>
                              <input
                                type="radio"
                                name="swapReplacement"
                                checked={isSelected}
                                onChange={() => setSelectedReplacementId(inst.instrumentId)}
                              />
                            </div>
                          );
                        })
                    ) : (
                      <div style={{ padding: '30px', textAlign: 'center', color: '#667085' }}>Không tìm thấy nhạc cụ Mới / Đã sửa chữa (Available) nào phù hợp trong kho.</div>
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
