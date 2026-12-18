import { useEffect, useState } from 'react';
import { PackageOpen, Truck, X } from 'lucide-react';
import outboundOrderService from '../../api/outboundOrderService';
import accessoryService from '../../api/accessoryService';
import { apiErrorMessage } from '../../api/apiError';
import { formatCalendarDate, formatDateTime as formatDate } from '../../utils/dateUtils';
import modal from '../../services/modalService';
import RemovedOrderInstruments from '../../components/orders/RemovedOrderInstruments';
import AttachedAccessories from '../../components/orders/AttachedAccessories';
import { UnifiedTableLoading } from '../../components/common/UnifiedLoading';
import { getHandoverCancellationReason } from '../../utils/handoverCancellation';
import { handoverDetailAccessories } from '../../utils/handoverDetailItems';
import {
  attachedInstrumentIdFromAccessory,
  groupDispatchAccessories,
} from '../../utils/dispatchAccessoryDisplay';
import { buildOutboundReadyForDispatchNotification } from '../../services/handoverNotificationRules';
import { notificationService } from '../../services/notificationService';

export default function OutboundOrderDetailModal({
  outboundOrderSummary,
  onClose,
  onCreateOutbound,
  onCancel,
  isSaleStaff,
  currentUserId,
  onEdit,
  onUpdated,
}) {
  const [detail, setDetail] = useState(outboundOrderSummary);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submittingOutbound, setSubmittingOutbound] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const saleNotes = detail?.saleNotes || '';
  const cancellationReason = getHandoverCancellationReason(detail);

  useEffect(() => {
    if (!outboundOrderSummary?.orderHandoverId) {
      return;
    }
    let active = true;
    setLoading(true);
    setError('');

    outboundOrderService
      .getById(outboundOrderSummary.outboundOrderId || outboundOrderSummary.orderHandoverId)
      .then(async (outbound) => {
        if (!active || !outbound) {
          return;
        }
        const handovers = await outboundOrderService.getOrders().catch(() => []);
        const linked = (Array.isArray(handovers) ? handovers : []).find(
          (item) => Number(item.outboundOrderId) === Number(outbound.outboundOrderId),
        );
        const handover = linked
          ? await outboundOrderService.getById(linked.outboundOrderId).catch(() => null)
          : null;
        const needsCatalog =
          !handover?.items?.some((item) => item.accessoryId != null) &&
          (outbound.accessories || []).length > 0;
        const catalog = needsCatalog ? await accessoryService.getAll().catch(() => []) : [];
        if (!active) {
          return;
        }
        const statusByOutboundStatus = {
          PendingReview: 'WAITING_PICKING',
          Assigned: 'WAITING_PICKING',
          Picking: 'PICKING',
          Inspected: 'INSPECTED',
          PendingDispatch: 'PENDING_DISPATCH',
          Dispatched: 'DISPATCHED',
          Returning: 'RETURNING',
          Returned: 'RETURNED',
          Completed: 'COMPLETED',
          Cancelled: 'CANCELLED',
        };
        const instrumentItems = (outbound.items || []).map((item) => ({
          ...item,
          orderHandoverItemId: item.outboundOrderItemId,
          orderHandoverId: handover?.orderHandoverId || outbound.outboundOrderId,
          itemType: 'INSTRUMENT',
          quantity: 1,
          brandName: item.makerName,
          locationName: item.fromLocationName,
          inspectionStatus: item.status || '',
        }));
        const accessoryItems = handoverDetailAccessories(
          outbound.accessories || [],
          handover?.items || [],
          Array.isArray(catalog) ? catalog : catalog?.items || [],
        );
        const items = [...instrumentItems, ...accessoryItems];
        setDetail({
          ...outboundOrderSummary,
          orderHandoverId: outbound.outboundOrderId,
          handoverCode: outbound.orderCode,
          outboundOrderId: outbound.outboundOrderId,
          outboundOrderCode: outbound.orderCode,
          customerName: outbound.customerName || outboundOrderSummary.customerName,
          cancellationReason: outbound.cancellationReason,
          notes: outbound.notes || outboundOrderSummary.notes,
          saleNotes: outbound.saleNotes,
          deliveryInfo: outbound.deliveryInfo || {},
          paymentDetails: outbound.paymentDetails || {},
          customerPhone: outbound.customerPhone || outboundOrderSummary.customerPhone,
          deliveryAddress: outbound.deliveryAddress || outboundOrderSummary.deliveryAddress,
          saleStaffId: outbound.createdBy,
          saleStaffName: outbound.createdByName || outboundOrderSummary.saleStaffName,
          salesChannel: outbound.salesChannel,
          expectedDeliveryDate: outbound.expectedDeliveryDate,
          createdAt: outbound.createdAt,
          updatedAt: outbound.updatedAt,
          status: statusByOutboundStatus[outbound.status] || outbound.status,
          assignedStaffName: outbound.assignedStaffName || null,
          repairTechnicianNames: Array.from(
            new Set(
              [
                ...(outbound.repairTechnicianNames || []),
                ...items.map((item) => item.repairTechnicianName),
              ].filter(Boolean),
            ),
          ),
          outboundOrder: outbound,
          removedInstrumentItems: outbound.allItems || instrumentItems,
          instrumentCount: instrumentItems.length,
          accessoryCount: accessoryItems.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
          itemCount: items.length,
          items,
        });
      })
      .catch((err) => {
        if (active) {
          setError(apiErrorMessage(err, 'Không thể tải chi tiết đơn xuất hàng.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [outboundOrderSummary?.orderHandoverId]);

  const conditionTag = (condition) => {
    const normalized = String(condition || '')
      .trim()
      .toLowerCase();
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
        return <span className="outbound-status assigned">Chưa soạn hàng</span>;
      case 'WAITING_PICKING':
      case 'OUTBOUND_CREATED':
        return <span className="outbound-status assigned">Chưa soạn hàng</span>;
      case 'PICKING':
        return <span className="outbound-status picking">Đang soạn hàng</span>;
      case 'INSPECTED':
        return <span className="outbound-status inspected">Đã kiểm hàng</span>;
      case 'PENDING_DISPATCH':
        return <span className="outbound-status assigned">Chờ xuất</span>;
      case 'DISPATCHED':
        return <span className="outbound-status picking">Đã xuất hàng</span>;
      case 'DELIVERING':
        return (
          <span
            className="outbound-status picking"
            style={{ background: '#eff6ff', color: '#1d4ed8', borderColor: '#bfdbfe' }}
          >
            Đang giao hàng
          </span>
        );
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

  const formatInspectionStatus = (item) => {
    const isAccessory = item.itemType === 'ACCESSORY' || item.accessoryId;
    const inspection = isAccessory ? item.accessoryInspection : { status: item.inspectionStatus };
    const status = String(inspection?.status || '')
      .trim()
      .toLowerCase();
    if (status === 'pass') {
      return <span className="sbm-badge sbm-badge-green">✓ Đạt (Đủ hàng)</span>;
    }
    if (status === 'missing' || status === 'lost') {
      const quantity =
        isAccessory && Number.isFinite(inspection.availableQuantity)
          ? ` · đang có ${inspection.availableQuantity}/${Number(item.quantity || 1)}`
          : '';
      return <span className="sbm-badge sbm-badge-red">Còn thiếu / Bị mất{quantity}</span>;
    }
    if (status === 'damaged') {
      return <span className="sbm-badge sbm-badge-red">Hư hỏng / Trầy xước</span>;
    }
    if (status === 'unrepairable') {
      return <span className="sbm-badge sbm-badge-red">Không thể sửa chữa</span>;
    }
    if (String(detail?.status || '').toUpperCase() === 'PICKING') {
      return <span className="sbm-badge sbm-badge-gray">Đang soạn hàng</span>;
    }
    return <span className="sbm-badge sbm-badge-gray">Chưa soạn hàng</span>;
  };

  if (!outboundOrderSummary) {
    return null;
  }
  const activeItems = (detail?.items || []).filter(
    (item) =>
      !item.removedFromHandover && !String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]'),
  );
  const activeInstruments = activeItems.filter(
    (item) => !(item.itemType === 'ACCESSORY' || item.accessoryId),
  );
  const canDeleteMissingOrder =
    !loading &&
    isSaleStaff &&
    Number(currentUserId) > 0 &&
    Number(detail?.saleStaffId) === Number(currentUserId) &&
    ['PICKING', 'INSPECTED'].includes(detail?.status) &&
    activeInstruments.length > 0 &&
    activeInstruments.every((item) =>
      ['missing', 'lost'].includes(
        String(item.inspectionStatus || '')
          .trim()
          .toLowerCase(),
      ),
    );
  const activeAccessories = activeItems.filter(
    (item) => item.itemType === 'ACCESSORY' || item.accessoryId,
  );
  const groupedAccessories = groupDispatchAccessories(activeAccessories).map((group) => {
    const reports = group.sourceRows.map((row) => row.accessoryInspection);
    const allInspected = reports.every((report) => report?.status);
    const availableQuantity = reports.reduce(
      (sum, report, index) =>
        sum +
        (report?.status === 'pass'
          ? Number(group.sourceRows[index].quantity || 1)
          : Number(report?.availableQuantity || 0)),
      0,
    );
    return {
      ...group,
      accessoryInspection: allInspected
        ? {
            status: reports.every((report) => report.status === 'pass') ? 'pass' : 'missing',
            availableQuantity,
          }
        : null,
    };
  });
  const displayItems = [...activeInstruments, ...groupedAccessories];
  const finalInspectionStatuses = [
    'pass',
    'unrepairable',
    'missing',
    'lost',
    'damaged',
    'scratched',
  ];
  const allItemsInspected =
    activeItems.length > 0 &&
    activeItems.every((item) => {
      if (item.itemType === 'ACCESSORY' || item.accessoryId) {
        return Boolean(item.accessoryInspection?.status);
      }
      return finalInspectionStatuses.includes(
        String(item.inspectionStatus || '')
          .trim()
          .toLowerCase(),
      );
    });
  const hasPassedInstrument = activeItems.some(
    (item) =>
      !(item.itemType === 'ACCESSORY' || item.accessoryId) &&
      String(item.inspectionStatus || '')
        .trim()
        .toLowerCase() === 'pass',
  );
  const canExport =
    allItemsInspected &&
    hasPassedInstrument &&
    ['PICKING', 'INSPECTED'].includes(String(detail?.status || '').toUpperCase());

  const handleExport = async () => {
    if (loading || submittingOutbound) {
      return;
    }
    if (!detail?.orderHandoverId || !canExport) {
      const message =
        'Đơn chưa sẵn sàng xuất hàng. Vui lòng tải lại chi tiết và kiểm tra kết quả kiểm hàng.';
      setError(message);
      await modal.alert(message, 'Không thể chốt xuất hàng', { variant: 'danger' });
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Chốt xuất hàng',
      message: `Xác nhận chốt các sản phẩm đạt của đơn ${detail.handoverCode}? Hệ thống sẽ tạo đơn chờ xuất hàng.`,
      confirmText: 'Chốt xuất hàng',
      variant: 'primary',
    });
    if (!confirmed) {
      return;
    }

    setSubmittingOutbound(true);
    setError('');
    try {
      await outboundOrderService.finalize(detail.outboundOrderId || detail.orderHandoverId);
      const notification = buildOutboundReadyForDispatchNotification({
        outboundOrderId: detail.outboundOrderId,
        orderCode: detail.outboundOrderCode || detail.handoverCode,
        status: 'PendingDispatch',
        updatedAt: new Date().toISOString(),
      });
      if (notification) {
        notificationService.add(notification);
      }
      setDetail((previous) => ({ ...previous, status: 'PENDINGDISPATCH' }));
      await onUpdated?.();
      await modal.alert('Đã chốt đơn và tạo đơn chờ xuất hàng.', 'Thành công', {
        variant: 'success',
      });
    } catch (cause) {
      const message = apiErrorMessage(cause, cause?.message || 'Không thể xuất hàng.');
      setError(message);
      await modal.alert(message, 'Không thể chốt xuất hàng', { variant: 'danger' });
    } finally {
      setSubmittingOutbound(false);
    }
  };

  return (
    <div
      className="outbound-modal-backdrop"
      onMouseDown={onClose}
    >
      <section
        className="outbound-modal handover-detail-modal"
        role="dialog"
        aria-modal="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="handover-detail-header">
          <div className="handover-detail-heading">
            <div className="handover-detail-heading-icon">
              <PackageOpen size={22} />
            </div>
            <div>
              <span>CHI TIẾT ĐƠN XUẤT HÀNG</span>
              <div className="handover-detail-code-row">
                <h2>{detail?.handoverCode || outboundOrderSummary.handoverCode}</h2>
                {formatHandoverStatus(detail?.status || outboundOrderSummary.status)}
              </div>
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

        <div className="handover-info-sections">
          {[
            {
              title: 'Thông tin khách hàng',
              fields: [
                ['Họ và tên', detail?.customerName],
                ['Số điện thoại', detail?.customerPhone],
                ['Email', detail?.deliveryInfo?.recipientEmail],
                ['MST / CCCD', detail?.deliveryInfo?.taxOrCccd],
                ['Công ty / Đơn vị mua hàng', detail?.deliveryInfo?.companyName],
                ['Số tài khoản', detail?.paymentDetails?.customerBankAccountNumber],
                ['Ngân hàng', detail?.paymentDetails?.customerBankName],
              ],
            },
            {
              title: 'Thanh toán và giao hàng',
              fields: [
                [
                  'Phương thức thanh toán',
                  { Cash: 'Tiền mặt', BankTransfer: 'Chuyển khoản' }[
                    detail?.paymentDetails?.paymentMethod
                  ] || detail?.paymentDetails?.paymentMethod,
                ],
                [
                  'Thuế suất',
                  detail?.paymentDetails?.taxRate == null
                    ? null
                    : `${detail.paymentDetails.taxRate}%`,
                ],
                [
                  'Tỷ lệ chiết khấu',
                  detail?.paymentDetails?.discountRate == null
                    ? null
                    : `${detail.paymentDetails.discountRate}%`,
                ],
                ['Kênh bán hàng', detail?.salesChannel],
                [
                  'Ngày hẹn giao dự kiến',
                  detail?.expectedDeliveryDate
                    ? formatCalendarDate(detail.expectedDeliveryDate, '__')
                    : null,
                ],
                ['Địa chỉ giao hàng', detail?.deliveryAddress],
                ['Ghi chú giao hàng', detail?.deliveryInfo?.deliveryNotes],
                ['Ghi chú nội bộ', saleNotes],
              ],
            },
            {
              title: 'Thông tin đơn',
              fields: [
                ['Người tạo đơn', detail?.saleStaffName],
                ['Nhân viên kho', detail?.assignedStaffName],
                ['Kỹ thuật viên', detail?.repairTechnicianNames?.join(', ')],
                ['Thời gian gửi đơn', detail?.createdAt ? formatDate(detail.createdAt) : null],
                [
                  'Số lượng sản phẩm',
                  `${activeItems.reduce((sum, item) => sum + Number(item.quantity || 1), 0)} sản phẩm`,
                ],
              ],
            },
          ].map((section) => (
            <section
              className="handover-info-section"
              key={section.title}
            >
              <h3>{section.title}</h3>
              <dl className="handover-info-grid">
                {section.fields.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value == null || String(value).trim() === '' ? '__' : value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        {(detail?.status === 'CANCELLED' || cancellationReason) && (
          <div
            className="outbound-detail-note"
            style={{ margin: '0 24px 16px' }}
          >
            <span>Lý do hủy</span>
            <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {cancellationReason || 'Không có lý do được ghi nhận'}
            </p>
          </div>
        )}

        <div className="outbound-detail-items">
          <h3>
            Danh sách sản phẩm xuất hàng ({activeInstruments.length} đàn · {activeAccessories.reduce((sum, item) => sum + Number(item.quantity || 1), 0)} phụ kiện)
          </h3>
          <div className="outbound-table-wrap">
            <table className="outbound-table">
              <thead>
                <tr>
                  <th style={{ width: '40px' }}>STT</th>
                  <th>Serial</th>
                  <th>Tên sản phẩm</th>
                  <th style={{ width: '90px', textAlign: 'center' }}>Số lượng</th>
                  <th>Tình trạng của đàn</th>
                  <th>Tình trạng kiểm hàng</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <UnifiedTableLoading
                    colSpan={6}
                    message="Đang tải danh sách sản phẩm..."
                  />
                ) : activeItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan="6"
                      className="outbound-empty"
                    >
                      Chưa có sản phẩm xuất hàng.
                    </td>
                  </tr>
                ) : (
                  displayItems.map((item, idx) => {
                    const isAccessory = item.itemType === 'ACCESSORY' || item.accessoryId;
                    const cond = conditionTag(item.condition);
                    const attachedAccessories = isAccessory
                      ? []
                      : groupDispatchAccessories(
                          activeAccessories.filter(
                            (accessory) =>
                              attachedInstrumentIdFromAccessory(accessory) ===
                              Number(item.instrumentId),
                          ),
                        );
                    return (
                      <tr
                        key={`${isAccessory ? 'accessory' : 'instrument'}-${item.orderHandoverItemId || item.accessoryId || idx}-${idx}`}
                      >
                        <td data-label="STT">
                          <strong>{idx + 1}</strong>
                        </td>
                        <td data-label="Serial">
                          <strong>
                            {isAccessory
                              ? item.accessoryCode || `PK-${item.accessoryId}`
                              : item.serialNumber || '—'}
                          </strong>
                        </td>
                        <td data-label="Tên sản phẩm">
                          <strong>
                            {(isAccessory
                              ? item.accessoryName
                              : item.modelName || item.brandName) || '—'}
                          </strong>
                          {!isAccessory && item.brandName && item.modelName && (
                            <div style={{ fontSize: 12, color: '#64748b' }}>{item.brandName}</div>
                          )}
                          {!isAccessory && <AttachedAccessories items={attachedAccessories} />}
                        </td>
                        <td
                          data-label="Số lượng"
                          style={{ textAlign: 'center', fontWeight: 700 }}
                        >
                          {isAccessory ? `${Number(item.quantity || 1)} ${item.unit || ''}` : '1'}
                        </td>
                        <td data-label="Tình trạng của đàn">
                          <span className={`outbound-condition-tag ${cond.className}`}>
                            {isAccessory ? 'Phụ kiện' : cond.label}
                          </span>
                        </td>
                        <td data-label="Tình trạng kiểm hàng">{formatInspectionStatus(item)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        <RemovedOrderInstruments
          items={detail?.removedInstrumentItems || []}
          accessories={(detail?.items || []).filter(
            (item) =>
              (item.itemType === 'ACCESSORY' || item.accessoryId) &&
              (item.removedFromHandover ||
                String(item.notes || '').includes('[REMOVED_FROM_HANDOVER]')),
          )}
        />

        {/* Modal Action Buttons */}
        <div className="handover-detail-footer">
          <div className="handover-detail-footer-actions">
            {canDeleteMissingOrder && (
              <button
                type="button"
                className="outbound-button secondary"
                style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                disabled={deleting}
                onClick={async () => {
                  const confirmed = await modal.confirm({
                    title: 'Hủy đơn xuất hàng',
                    message:
                      'Tất cả đàn trong đơn đã được báo không tìm thấy. Hủy đơn này và hoàn phụ kiện còn lại về kho?',
                    confirmText: 'Hủy đơn',
                    variant: 'danger',
                  });
                  if (!confirmed) {
                    return;
                  }
                  setDeleting(true);
                  setError('');
                  try {
                    await outboundOrderService.cancelMissing(detail.outboundOrderId);
                    onClose();
                    await onUpdated?.();
                  } catch (cause) {
                    setError(apiErrorMessage(cause, 'Không thể hủy đơn xuất hàng.'));
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                <X size={15} /> {deleting ? 'Đang hủy...' : 'Hủy đơn'}
              </button>
            )}
            {isSaleStaff &&
              [
                'PENDING',
                'WAITING_PICKING',
                'OUTBOUND_CREATED',
                'PICKING',
                'INSPECTED',
                'PENDING_DISPATCH',
              ].includes(detail?.status) && (
                <button
                  type="button"
                  className="outbound-button secondary"
                  onClick={() => onEdit?.({ ...detail, items: activeItems })}
                >
                  Chỉnh sửa đơn
                </button>
              )}
            {['PENDING', 'WAITING_PICKING'].includes(detail?.status) && (
              <button
                type="button"
                className="outbound-button secondary"
                style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                onClick={async () => {
                  const reason = await modal.prompt({
                    title: 'Hủy đơn xuất hàng',
                    message: 'Vui lòng nhập lý do hủy đơn xuất hàng:',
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
            {isSaleStaff && canExport && (
              <button
                type="button"
                className="outbound-button primary outbound-btn-success"
                onClick={handleExport}
                disabled={loading || submittingOutbound}
              >
                <Truck size={16} /> {submittingOutbound ? 'Đang chốt...' : 'Chốt xuất hàng'}
              </button>
            )}
            <button
              type="button"
              className="outbound-button secondary"
              onClick={onClose}
            >
              Đóng
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
