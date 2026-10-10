import { useCallback, useEffect, useState } from 'react';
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
} from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
import { apiErrorMessage } from '../../api/apiError';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import './OutboundOrderManagement.css';

const STATUS_MAP = {
  Draft: { label: 'Bản nháp', class: 'draft' },
  Assigned: { label: 'Đã phân công', class: 'assigned' },
  Picking: { label: 'Đang soạn hàng', class: 'picking' },
  Inspected: { label: 'Đã kiểm hàng (Chờ duyệt)', class: 'inspected' },
  Completed: { label: 'Đã xuất kho', class: 'completed' },
  Cancelled: { label: 'Đã hủy', class: 'cancelled' },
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

      let combinedRemarks = detail.remarks || '';
      if (itemIssueSummaries.length > 0) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + `Kết quả kiểm hàng: ${itemIssueSummaries.join('; ')}`;
      }
      if (extraRemarks) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + extraRemarks;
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
          ? 'Quản lý đã duyệt đơn xuất hàng và trừ nhạc cụ khỏi kho thành công!'
          : newStatus === 'Inspected'
            ? 'Đã hoàn tất kiểm hàng! Phiếu xuất đã chuyển sang trạng thái Chờ Quản lý duyệt xuất.'
            : newStatus === 'Picking'
              ? 'Đã chuyển trạng thái sang Đang soạn hàng.'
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

      let baseRemarks = detail.remarks || '';
      const filteredRemarksLines = baseRemarks.split('\n').filter(line => !line.startsWith('Kết quả kiểm hàng:'));
      let combinedRemarks = filteredRemarksLines.join('\n').trim();

      if (itemIssueSummaries.length > 0) {
        combinedRemarks += (combinedRemarks ? '\n' : '') + `Kết quả kiểm hàng: ${itemIssueSummaries.join('; ')}`;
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
      if (!window.confirm(`Còn ${uninspectedCount} nhạc cụ chưa chọn trạng thái kiểm hàng. Bạn có chắc chắn muốn hoàn tất kiểm hàng?`)) {
        return;
      }
    } else if (!window.confirm(`Xác nhận hoàn tất kiểm hàng cho phiếu ${detail?.orderCode}?`)) {
      return;
    }
    updateOrderStatus('Inspected');
  };

  const handleApproveOutbound = () => {
    if (!window.confirm(`Quản lý xác nhận duyệt đơn xuất hàng ${detail?.orderCode}? Nhạc cụ sẽ được trừ khỏi kho.`)) {
      return;
    }
    updateOrderStatus('Completed');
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
      const reportHeader = `[BÁO CÁO SAI LỆCH LOẠI: ${reportType.toUpperCase()}]`;
      const reportBody = `Lý do / Nội dung: ${reportContent.trim()}`;
      const updatedRemarks = (detail?.remarks || '') + `\n${reportHeader}\n${reportBody}`;

      await outboundOrderService.update(detail.outboundOrderId, {
        orderCode: detail.orderCode,
        outboundDate: detail.outboundDate,
        status: detail.status, // keep current status while report is logged
        remarks: updatedRemarks,
      });

      setSuccessMsg('Đã gửi báo cáo sai lệch đến Quản lý thành công!');
      setShowReportModal(false);
      await load();
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể gửi báo cáo sai lệch.'));
    } finally {
      setUpdating(false);
    }
  };

  const formatDate = (value) =>
    value
      ? new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
      : '—';

  const formatStatus = (status) => {
    const config = STATUS_MAP[status] || { label: status, class: 'default' };
    return <span className={`outbound-status ${config.class}`}>{config.label}</span>;
  };

  const hasIssues = Object.values(itemInspections).some(
    (item) => item.status === 'damaged' || item.status === 'missing'
  );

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
                  <button
                    type="button"
                    className="outbound-button secondary"
                    onClick={handleSaveInspections}
                    disabled={updating}
                  >
                    <Save size={18} /> Lưu kiểm hàng
                  </button>
                  <button
                    type="button"
                    className="outbound-button secondary outbound-btn-warning"
                    onClick={handleOpenReportModal}
                    disabled={updating}
                  >
                    <AlertTriangle size={18} /> Lập báo cáo sai lệch
                  </button>
                  <button
                    type="button"
                    className="outbound-button primary outbound-btn-success"
                    onClick={handleCompleteInspection}
                    disabled={updating}
                  >
                    <CheckCircle2 size={18} /> Hoàn tất kiểm hàng
                  </button>
                </>
              )}

              {detail && detail.status === 'Inspected' && (
                <>
                  <button
                    type="button"
                    className="outbound-button secondary"
                    onClick={handleSaveInspections}
                    disabled={updating}
                  >
                    <Save size={18} /> Lưu kiểm hàng
                  </button>
                  <button
                    type="button"
                    className="outbound-button secondary outbound-btn-warning"
                    onClick={handleOpenReportModal}
                    disabled={updating}
                  >
                    <AlertTriangle size={18} /> Lập báo cáo sai lệch
                  </button>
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
                        className="outbound-button secondary"
                        onClick={() => navigate('/outbound-orders/create', { state: { editOrder: detail } })}
                        disabled={updating}
                      >
                        <Pencil size={18} /> Chỉnh sửa danh sách
                      </button>
                      <button
                        type="button"
                        className="outbound-button secondary"
                        onClick={() => updateOrderStatus('Picking')}
                        disabled={updating}
                      >
                        <RefreshCw size={18} /> Kiểm kê lại
                      </button>
                      <button
                        type="button"
                        className="outbound-button primary"
                        onClick={() => {
                          if (window.confirm('Bạn có chắc chắn muốn hủy bỏ đơn xuất hàng này? Các sản phẩm sẽ được hoàn lại.')) {
                            updateOrderStatus('Cancelled');
                          }
                        }}
                        style={{ backgroundColor: '#dc2626', color: 'white', borderColor: '#dc2626' }}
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
                    <p style={{ whiteSpace: 'pre-line' }}>{detail.remarks}</p>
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
                            <tr key={item.outboundOrderItemId || index}>
                              <td><strong>{index + 1}</strong></td>
                              <td><strong className="outbound-inventory">{item.inventoryNumber}</strong></td>
                              <td>{item.serialNumber || '—'}</td>
                              <td>
                                <span className={`sbm-badge ${item.condition?.toLowerCase() === 'used' ? 'sbm-badge-orange' : 'sbm-badge-green'}`} style={{ padding: '2px 8px', fontSize: '11px' }}>
                                  {item.condition === 'Used' || item.condition === 'Cũ' ? 'Cũ (Used)' : 'Mới (New)'}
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
                              </td>
                            </tr>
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
        </div>
      </main>
    </div>
  );
}
