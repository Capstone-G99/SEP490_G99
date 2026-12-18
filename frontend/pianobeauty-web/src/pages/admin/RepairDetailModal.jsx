import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import {
  X,
  Wrench,
  CheckCircle2,
  Clock,
  User,
  Package,
  Calendar,
  AlertCircle,
  ExternalLink,
  FileText,
} from 'lucide-react';
import repairService from '../../api/repairService';
import { businessGet } from '../../api/businessService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime } from '../../utils/dateUtils';

const REPAIR_STATUS_CONFIG = {
  NOT_FOUND: { label: 'Không tìm thấy', className: 'cancelled' },
  PENDING: { label: 'Chờ kiểm định', className: 'pending_review' },
  INSPECTING: { label: 'Đang kiểm định', className: 'picking' },
  PENDING_REVIEW: { label: 'Chờ xem xét', className: 'pending_review' },
  REJECTED: { label: 'Từ chối', className: 'cancelled' },
  APPROVED: { label: 'Đã duyệt (Chờ LK)', className: 'assigned' },
  IN_PROGRESS: { label: 'Đang sửa chữa', className: 'picking' },
  PENDING_QA: { label: 'Chờ QC', className: 'pending_review' },
  COMPLETED: { label: 'Hoàn thành', className: 'completed' },
  CANCELLED: { label: 'Đã hủy', className: 'cancelled' },
};

export default function RepairDetailModal({ repairOrderId, initialData, onClose }) {
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!repairOrderId) {
      return;
    }
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([
      repairService.getOrderById(repairOrderId).catch((err) => {
        throw err;
      }),
      businessGet('business-inventory/repair-materials', { repairOrderId }).catch(() => []),
    ])
      .then(([orderData, materialsData]) => {
        if (!active) {
          return;
        }
        setOrder(orderData);
        setMaterials(Array.isArray(materialsData) ? materialsData : []);
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        setError(apiErrorMessage(err, 'Không thể tải thông tin đơn sửa chữa.'));
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [repairOrderId]);

  if (!repairOrderId) {
    return null;
  }

  const currentStatus = order?.status || initialData?.repairStatus || 'PENDING';
  const statusCfg = REPAIR_STATUS_CONFIG[currentStatus] || {
    label: currentStatus,
    className: 'assigned',
  };

  return (
    <div
      className="outbound-modal-backdrop"
      onMouseDown={onClose}
    >
      <section
        className="outbound-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Chi tiết đơn sửa chữa #${repairOrderId}`}
        style={{ width: 'min(900px, 95vw)', maxHeight: '90vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <span>CHI TIẾT ĐƠN SỬA CHỮA</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench
                  size={20}
                  style={{ color: '#7c3aed' }}
                /> Đơn sửa #{repairOrderId}
              </h2>
              <span className={`outbound-status ${statusCfg.className}`}>{statusCfg.label}</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </header>

        {error && (
          <div
            className="outbound-alert"
            style={{ margin: '16px 24px 0' }}
            role="alert"
          >
            {error}
          </div>
        )}

        {loading ? (
          <UnifiedLoading message="Đang tải dữ liệu đơn sửa chữa..." />
        ) : (
          <>
            {/* Grid thông tin chính */}
            <div className="outbound-detail-grid">
              <div>
                <span>Nhạc cụ (Serial)</span>
                <strong>
                  {order?.serialNumber || initialData?.serialNumber || 'Chưa có serial'}
                </strong>
                {(order?.inventoryNumber || initialData?.inventoryNumber) && (
                  <span style={{ fontSize: '11px', color: '#667085' }}>
                    Mã: {order?.inventoryNumber || initialData?.inventoryNumber}
                  </span>
                )}
              </div>
              <div>
                <span>Kỹ thuật viên phụ trách</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User
                    size={14}
                    style={{ color: '#2563eb' }}
                  />
                  {order?.technicianName?.trim() ||
                    initialData?.repairTechnicianName?.trim() ||
                    order?.technicianUsername ||
                    'Chưa phân công'}
                </strong>
              </div>
              <div>
                <span>Linh kiện sửa chữa</span>
                <div>
                  {order?.isMaterialsIssued ? (
                    <span
                      className="outbound-status completed"
                      style={{ fontSize: '11px' }}
                    >
                      ✓ Đã xuất linh kiện
                    </span>
                  ) : (
                    <span
                      className="outbound-status assigned"
                      style={{ fontSize: '11px' }}
                    >
                      Chưa xuất linh kiện
                    </span>
                  )}
                </div>
              </div>
              <div>
                <span>Ngày tiếp nhận</span>
                <strong>{formatDateTime(order?.createdAt) || '—'}</strong>
              </div>
              <div>
                <span>Ngày hoàn thành</span>
                <strong>
                  {order?.completionDate ? formatDateTime(order.completionDate) : 'Chưa hoàn thành'}
                </strong>
              </div>
              <div>
                <span>Số hạng mục công việc</span>
                <strong>{order?.details?.length || 0} hạng mục</strong>
              </div>
            </div>

            {/* Ghi chú nếu có */}
            {order?.notes && (
              <div
                className="outbound-detail-note"
                style={{ margin: '0 24px 20px' }}
              >
                <span>Ghi chú đơn sửa chữa</span>
                <p>{order.notes}</p>
              </div>
            )}

            {/* Danh sách các hạng mục công việc (Details) */}
            <div className="outbound-detail-items">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FileText
                  size={16}
                  style={{ color: '#7c3aed' }}
                /> Hạng mục kiểm tra & Sửa chữa ({order?.details?.length || 0})
              </h3>
              <div className="outbound-table-wrap">
                <table className="outbound-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>STT</th>
                      <th>Loại sửa chữa</th>
                      <th>Mô tả công việc</th>
                      <th>Trạng thái</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!order?.details || order.details.length === 0 ? (
                      <tr>
                        <td
                          colSpan="5"
                          className="outbound-empty"
                        >
                          Không có hạng mục công việc cụ thể.
                        </td>
                      </tr>
                    ) : (
                      order.details.map((det, idx) => (
                        <tr key={det.repairDetailId || idx}>
                          <td>
                            <strong>{idx + 1}</strong>
                          </td>
                          <td>
                            <strong>{det.repairType || 'Sửa chữa chung'}</strong>
                          </td>
                          <td>{det.description || '—'}</td>
                          <td>
                            <span
                              className="outbound-status assigned"
                              style={{ fontSize: '11px' }}
                            >
                              {det.status || 'Đang thực hiện'}
                            </span>
                          </td>
                          <td style={{ color: '#667085', fontSize: '12px' }}>{det.notes || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Danh sách linh kiện / vật tư sửa chữa */}
            <div
              className="outbound-detail-items"
              style={{ paddingTop: 0 }}
            >
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Package
                  size={16}
                  style={{ color: '#2563eb' }}
                /> Linh kiện & Vật tư sử dụng ({materials.length})
              </h3>
              <div className="outbound-table-wrap">
                <table className="outbound-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>STT</th>
                      <th>Tên linh kiện</th>
                      <th>Vị trí kho / Khay</th>
                      <th style={{ textAlign: 'center' }}>SL yêu cầu</th>
                      <th style={{ textAlign: 'center' }}>SL đã dùng</th>
                      <th style={{ textAlign: 'center' }}>SL hoàn trả</th>
                    </tr>
                  </thead>
                  <tbody>
                    {materials.length === 0 ? (
                      <tr>
                        <td
                          colSpan="6"
                          className="outbound-empty"
                        >
                          Không yêu cầu vật tư linh kiện xuất kho.
                        </td>
                      </tr>
                    ) : (
                      materials.map((m, idx) => (
                        <tr key={m.repairMaterialAllocationId || idx}>
                          <td>
                            <strong>{idx + 1}</strong>
                          </td>
                          <td>
                            <strong>
                              {m.partName ||
                                m.sparePartName ||
                                `Linh kiện #${m.repairPartId || idx + 1}`}
                            </strong>
                          </td>
                          <td>
                            <span style={{ fontSize: '12px', color: '#475467' }}>
                              {m.locationCode || m.containerName || 'Kho chính'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'center', fontWeight: 600 }}>
                            {m.quantity || 0}
                          </td>
                          <td style={{ textAlign: 'center', color: '#059669', fontWeight: 600 }}>
                            {m.usedQuantity || 0}
                          </td>
                          <td style={{ textAlign: 'center', color: '#d97706', fontWeight: 600 }}>
                            {m.returnedQuantity || 0}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Footer buttons */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: '1px solid #e4e7ec',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#f8fafc',
              }}
            >
              <div>
                <button
                  type="button"
                  className="outbound-button secondary"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    fontSize: '13px',
                  }}
                  onClick={() => {
                    onClose?.();
                    navigate(`/repair/${repairOrderId}`);
                  }}
                >
                  <ExternalLink size={14} /> Chuyển sang màn hình Quản lý sửa chữa
                </button>
              </div>
              <div>
                <button
                  type="button"
                  className="outbound-button primary"
                  onClick={onClose}
                >
                  Đóng
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
