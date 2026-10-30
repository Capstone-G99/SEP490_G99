import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, ExternalLink, PackageOpen, Truck, User, X } from 'lucide-react';
import orderHandoverService from '../../api/orderHandoverService';
import outboundOrderService from '../../api/outboundOrderService';
import { apiErrorMessage } from '../../api/apiError';
import { formatDateTime as formatDate } from '../../utils/dateUtils';
import modal from '../../services/modalService';

const formatCurrency = (val) => {
  if (val == null || val === '' || isNaN(val)) return '—';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
};

export default function HandoverDetailModal({
  handoverSummary,
  onClose,
  onCreateOutbound,
  onCancel,
  isOwnerOrAdmin,
  isSaleStaff,
}) {
  const navigate = useNavigate();
  const [detail, setDetail] = useState(handoverSummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!handoverSummary?.orderHandoverId) return;
    let active = true;
    setLoading(true);
    setError('');

    orderHandoverService
      .getById(handoverSummary.orderHandoverId)
      .then(async (data) => {
        if (active && data) {
          let normalized = data;
          if (data.outboundOrderId) {
            const outbound = await outboundOrderService.getById(data.outboundOrderId).catch(() => null);
            if (outbound?.status === 'Inspected') normalized = { ...data, status: 'INSPECTED' };
            if (outbound?.status === 'PendingDispatch') normalized = { ...data, status: 'PENDING_DISPATCH' };
          }
          if (active) setDetail(normalized);
        }
      })
      .catch((err) => {
        if (active) setError(apiErrorMessage(err, 'Không thể tải chi tiết đơn bàn giao.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [handoverSummary?.orderHandoverId]);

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

  const formatHandoverStatus = (status) => {
    switch (status) {
      case 'PENDING':
        return <span className="outbound-status pending_review">Chờ xem xét</span>;
      case 'WAITING_PICKING':
      case 'OUTBOUND_CREATED':
        return <span className="outbound-status assigned">Chờ soạn hàng</span>;
      case 'INSPECTED':
        return <span className="outbound-status inspected">Đã kiểm hàng</span>;
      case 'PENDING_DISPATCH':
        return <span className="outbound-status assigned">Chờ xuất</span>;
      case 'DISPATCHED':
        return <span className="outbound-status picking">Đã xuất hàng</span>;
      case 'DELIVERING':
        return <span className="outbound-status picking" style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}>Đang giao hàng</span>;
      case 'COMPLETED':
        return <span className="outbound-status completed">Đã hoàn thành</span>;
      case 'RETURNED':
        return <span className="outbound-status cancelled">Hoàn hàng</span>;
      case 'CANCELLED':
        return <span className="outbound-status cancelled">Đã hủy</span>;
      default:
        return <span className="outbound-status default">{status}</span>;
    }
  };

  if (!handoverSummary) return null;

  return (
    <div className="outbound-modal-backdrop" onMouseDown={onClose}>
      <section
        className="outbound-modal"
        role="dialog"
        aria-modal="true"
        style={{ width: 'min(920px, 95vw)', maxHeight: '90vh' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header>
          <div>
            <span>CHI TIẾT ĐƠN BÀN GIAO ĐƠN HÀNG</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px' }}>
              <h2 style={{ margin: 0 }}>{detail?.handoverCode || handoverSummary.handoverCode}</h2>
              {formatHandoverStatus(detail?.status || handoverSummary.status)}
            </div>
          </div>
          <button type="button" aria-label="Đóng" onClick={onClose}>
            <X size={20} />
          </button>
        </header>

        {error && <div className="outbound-alert" style={{ margin: '16px 24px 0' }} role="alert">{error}</div>}

        {detail?.outboundOrderId && (
          <div
            style={{
              margin: '16px 24px 0',
              padding: '12px 16px',
              borderRadius: '10px',
              background: detail.status === 'COMPLETED' ? '#f0fdf4'
                : (['DISPATCHED', 'DELIVERING'].includes(detail.status) ? '#eff6ff'
                : (['WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED', 'PENDING_DISPATCH'].includes(detail.status) ? '#eff6ff' : '#fffbeb')),
              border: `1px solid ${detail.status === 'COMPLETED' ? '#bbf7d0'
                : (['DISPATCHED', 'DELIVERING', 'WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED', 'PENDING_DISPATCH'].includes(detail.status) ? '#bfdbfe' : '#fde68a')}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              color: detail.status === 'COMPLETED' ? '#166534'
                : (['DISPATCHED', 'DELIVERING', 'WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED', 'PENDING_DISPATCH'].includes(detail.status) ? '#1e40af' : '#92400e'),
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={18} style={{ color: detail.status === 'COMPLETED' ? '#16a34a' : (['DISPATCHED', 'DELIVERING', 'WAITING_PICKING', 'OUTBOUND_CREATED', 'INSPECTED', 'PENDING_DISPATCH'].includes(detail.status) ? '#2563eb' : '#d97706'), flexShrink: 0 }} />
              <span style={{ fontSize: '13px', fontWeight: 600 }}>
                {detail.status === 'COMPLETED'
                  ? `Đơn hàng đã được giao thành công và hoàn tất (Phiếu xuất #${detail.outboundOrderCode || detail.outboundOrderId})`
                  : detail.status === 'DELIVERING'
                  ? `Đơn hàng đang trên đường vận chuyển giao cho khách (Phiếu xuất #${detail.outboundOrderCode || detail.outboundOrderId})`
                  : detail.status === 'DISPATCHED'
                  ? `Đơn xuất kho #${detail.outboundOrderCode || detail.outboundOrderId} đã hoàn tất soạn hàng và đã xuất kho`
                  : detail.status === 'INSPECTED'
                  ? `Đơn xuất kho #${detail.outboundOrderCode || detail.outboundOrderId} đã được kiểm hàng và đang chờ Owner duyệt xuất kho`
                  : detail.status === 'PENDING_DISPATCH'
                  ? `Đơn xuất kho #${detail.outboundOrderCode || detail.outboundOrderId} đã được Owner duyệt và đang chờ xuất hàng`
                  : (detail.status === 'WAITING_PICKING' || detail.status === 'OUTBOUND_CREATED')
                  ? `Đơn bàn giao này đã được Owner phê duyệt và chuyển sang Chờ soạn hàng (Phiếu #${detail.outboundOrderCode || detail.outboundOrderId})`
                  : `Đơn xuất kho tương ứng #${detail.outboundOrderCode || detail.outboundOrderId} đã được tạo tự động và đang chờ Owner xem xét`}
              </span>
            </div>
            {(isOwnerOrAdmin || (isSaleStaff && detail.status === 'PENDING_DISPATCH')) && (
              <button
                type="button"
                className="outbound-button secondary small"
                style={{ fontSize: '12px', padding: '4px 10px', height: 'auto', whiteSpace: 'nowrap' }}
                onClick={() => {
                  onClose();
                  if (['PENDING_DISPATCH', 'DISPATCHED', 'DELIVERING', 'COMPLETED', 'RETURNED'].includes(detail.status)) {
                    navigate(`/outbound-orders?tab=dispatch&orderId=${detail.outboundOrderId}`);
                  } else {
                    navigate(`/outbound-orders?tab=orders&highlight=${detail.outboundOrderId}`);
                  }
                }}
              >
                <ExternalLink size={13} style={{ marginRight: '4px' }} />
                {isSaleStaff && detail.status === 'PENDING_DISPATCH'
                  ? 'Tạo đơn xuất hàng'
                  : (['PENDING_DISPATCH', 'DISPATCHED', 'DELIVERING', 'COMPLETED', 'RETURNED'].includes(detail.status) ? 'Xem đơn đang xuất' : 'Xem đơn xuất kho')}
              </button>
            )}
          </div>
        )}

        <div className="outbound-detail-grid">
          <div>
            <span>Khách hàng</span>
            <strong>{detail?.customerName || '—'}</strong>
          </div>
          <div>
            <span>Số điện thoại</span>
            <strong>{detail?.customerPhone || '—'}</strong>
          </div>
          <div>
            <span>Kênh bán hàng</span>
            <strong>{detail?.salesChannel || 'Retail'}</strong>
          </div>
          <div>
            <span>Địa chỉ giao hàng</span>
            <strong>{detail?.deliveryAddress || '—'}</strong>
          </div>
          <div>
            <span>Ngày giao dự kiến</span>
            <strong>{formatDate(detail?.expectedDeliveryDate)}</strong>
          </div>
          <div>
            <span>Sale phụ trách</span>
            <strong style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <User size={14} style={{ color: '#7c3aed' }} />
              {detail?.saleStaffName || '—'}
            </strong>
          </div>
          <div>
            <span>Thời gian gửi bàn giao</span>
            <strong>{formatDate(detail?.createdAt)}</strong>
          </div>
          <div>
            <span>Số lượng sản phẩm</span>
            <strong>{detail?.items?.reduce((sum, item) => sum + Number(item.quantity || 1), 0) || 0} sản phẩm</strong>
          </div>
          <div>
            <span>Tổng giá trị đơn hàng</span>
            <strong style={{ color: '#059669' }}>{formatCurrency(detail?.totalAmount)}</strong>
          </div>
        </div>

        {detail?.notes && (
          <div className="outbound-detail-note" style={{ margin: '0 24px 16px' }}>
            <span>Ghi chú từ Sale Staff</span>
            <p>{detail.notes}</p>
          </div>
        )}

        <div className="outbound-detail-items">
          <h3>Danh sách sản phẩm bàn giao ({detail?.items?.length || 0})</h3>
          <div className="outbound-table-wrap">
            <table className="outbound-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>STT</th>
                  <th>Mã sản phẩm</th>
                  <th>Tên sản phẩm</th>
                  <th>Serial</th>
                  <th>Tình trạng</th>
                  <th>Vị trí kho</th>
                  <th style={{ textAlign: 'right' }}>Giá bán (Owner thiết lập)</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="7" className="outbound-empty">Đang tải danh sách đàn...</td>
                  </tr>
                ) : !detail?.items || detail.items.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="outbound-empty">Chưa có danh sách đàn bàn giao.</td>
                  </tr>
                ) : (
                  detail.items.map((item, idx) => {
                    const isAccessory = item.itemType === 'ACCESSORY' || item.accessoryId;
                    const cond = conditionTag(item.condition);
                    return (
                      <tr key={item.orderHandoverItemId || idx}>
                        <td><strong>{idx + 1}</strong></td>
                        <td><span className="outbound-inventory">{isAccessory ? item.accessoryCode : item.inventoryNumber}</span></td>
                        <td>
                          <strong>{isAccessory ? item.accessoryName : (item.modelName || item.brandName || `Model #${item.instrumentId}`)}</strong>
                          {isAccessory && <div style={{ fontSize: 12, color: '#64748b' }}>SL: {item.quantity} {item.unit}</div>}
                        </td>
                        <td>{isAccessory ? '—' : (item.serialNumber || '—')}</td>
                        <td>
                          <span className={`outbound-condition-tag ${cond.className}`}>
                            {isAccessory ? 'Phụ kiện' : cond.label}
                          </span>
                        </td>
                        <td>{isAccessory ? 'Kho phụ kiện' : (item.locationName || 'Chưa gán')}</td>
                        <td style={{ textAlign: 'right', fontWeight: 700, color: '#1e293b' }}>
                          {formatCurrency(Number(item.salePrice || 0) * Number(item.quantity || 1))}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal Action Buttons */}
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
            {detail?.status === 'PENDING' && (
              <button
                type="button"
                className="outbound-button secondary"
                style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                onClick={async () => {
                  const reason = await modal.prompt({
                    title: 'Hủy đơn bàn giao',
                    message: 'Vui lòng nhập lý do hủy đơn bàn giao:',
                    placeholder: 'Nhập lý do hủy...',
                    required: true,
                    variant: 'danger',
                    confirmText: 'Xác nhận hủy',
                  });
                  if (reason !== null) {
                    onCancel?.(detail.orderHandoverId, reason);
                    onClose();
                  }
                }}
              >
                <X size={15} /> Hủy đơn
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button type="button" className="outbound-button secondary" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

