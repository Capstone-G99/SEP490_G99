import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Truck,
  User,
  Phone,
  MapPin,
  Mail,
  FileText,
  Wrench,
  CheckCircle2,
  AlertTriangle,
  X,
  Plus,
  Trash2,
  Building,
  Clock,
  ShieldAlert,
  RotateCcw,
  UserCheck,
  ClipboardCheck,
  PackageCheck,
  Search,
  ChevronDown,
  Package,
  CreditCard,
  Edit3,
  Check,
  Sparkles
} from 'lucide-react';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessPut, businessDate, conditionLabel, inventoryStatusLabel, money } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import userService from '../../api/userService';
import sparePartService from '../../api/sparePartService';
import repairOutboundService from '../../api/repairOutboundService';
import orderHandoverService from '../../api/orderHandoverService';
import { notificationService } from '../../services/notificationService';
import { getCurrentUser } from '../../api/authStorage';
import './Business.css';
import './DispatchOrders.css';

const deliveryLabels = {
  PendingDispatch: 'Chờ xuất',
  Delivering: 'Đang giao',
  Returning: 'Đang hoàn hàng',
  Delivered: 'Đã giao',
  Returned: 'Hoàn hàng'
};
const paymentLabels = { Unpaid: 'Chưa thanh toán', Deposit: 'Đã cọc', Paid: 'Đã thanh toán', Refunded: 'Đã hoàn tiền' };
const outboundLabels = {
  PendingDispatch: 'Chờ xuất',
  Dispatched: 'Đã xuất',
  Returning: 'Đang hoàn hàng',
  Completed: 'Hoàn thành',
  Failed: 'Thất bại',
  Returned: 'Đã hoàn hàng'
};

// 1. Modal thông tin giao nhận hàng trước khi chuyển sang Đang giao
function DeliveryInfoModal({ isOpen, onClose, onSubmit, initialData, handoverCode }) {
  const [carrierName, setCarrierName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientAddress, setRecipientAddress] = useState('');
  const [taxOrCccd, setTaxOrCccd] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCarrierName(initialData?.carrierName || 'Nhân viên giao nhận');
      setRecipientName(initialData?.recipientName || '');
      setRecipientPhone(initialData?.recipientPhone || '');
      setRecipientAddress(initialData?.recipientAddress || '');
      setTaxOrCccd(initialData?.taxOrCccd || '');
      setCompanyName(initialData?.companyName || '');
      setRecipientEmail(initialData?.recipientEmail || '');
      setDeliveryNotes(initialData?.deliveryNotes || '');
      setError('');
    }
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!recipientName.trim()) {
      setError('Họ tên người mua là bắt buộc.');
      return;
    }
    if (!recipientPhone.trim()) {
      setError('Số điện thoại người mua là bắt buộc.');
      return;
    }
    if (!recipientAddress.trim()) {
      setError('Địa chỉ người mua là bắt buộc.');
      return;
    }
    onSubmit({
      carrierName: carrierName.trim() || 'Nhân viên giao nhận',
      recipientName: recipientName.trim(),
      recipientPhone: recipientPhone.trim(),
      recipientAddress: recipientAddress.trim(),
      taxOrCccd: taxOrCccd.trim(),
      companyName: companyName.trim(),
      recipientEmail: recipientEmail.trim(),
      deliveryNotes: deliveryNotes.trim()
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <Truck size={20} /> Tạo đơn xuất hàng
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {handoverCode && (
              <div className="dispatch-handover-autofill-banner">
                <Sparkles size={16} />
                <span>
                  Thông tin người mua đã được <strong>tự động điền từ Biên bản bàn giao #{handoverCode}</strong>. Bạn có thể kiểm tra và chỉnh sửa nếu cần.
                </span>
              </div>
            )}
            <p className="dispatch-modal-hint">
              Trạng thái thanh toán đã được xác nhận. Vui lòng kiểm tra thông tin khách hàng và giao hàng trước khi cập nhật đơn sang <strong>Đang giao</strong>.
            </p>
            {error && (
              <div className="dispatch-form-error">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="dispatch-form-group">
              <label>Người giao hàng / Đơn vị giao hàng</label>
              <input
                type="text"
                placeholder="Ví dụ: Giao Hàng Nhanh / Viettel Post / Anh Tài (Kho)..."
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
              />
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Họ tên người mua <span className="req">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="Họ và tên người nhận"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Số điện thoại <span className="req">*</span></label>
                <input
                  type="tel"
                  required
                  placeholder="Ví dụ: 0912345678"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                />
              </div>
            </div>

            <div className="dispatch-form-group">
              <label>Địa chỉ người mua <span className="req">*</span></label>
              <textarea
                required
                rows={2}
                placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành..."
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
              />
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>MST / CCCD</label>
                <input
                  type="text"
                  placeholder="Mã số thuế hoặc số CCCD"
                  value={taxOrCccd}
                  onChange={(e) => setTaxOrCccd(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Tên Cty / Tên người mua</label>
                <input
                  type="text"
                  placeholder="Tên công ty hoặc doanh nghiệp"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Email</label>
                <input
                  type="email"
                  placeholder="nguoimua@example.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Ghi chú giao hàng</label>
                <input
                  type="text"
                  placeholder="Hẹn giờ giao, hướng dẫn nhận hàng..."
                  value={deliveryNotes}
                  onChange={(e) => setDeliveryNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary">
              <CheckCircle2 size={16} /> Tạo đơn & Chuyển Đang giao
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CustomerReceivedModal({ isOpen, onClose, onSubmit, initialPaymentStatus }) {
  const [confirmedPaymentStatus, setConfirmedPaymentStatus] = useState('Unpaid');

  useEffect(() => {
    if (isOpen) {
      setConfirmedPaymentStatus(initialPaymentStatus === 'Paid' ? 'Paid' : 'Unpaid');
    }
  }, [isOpen, initialPaymentStatus]);

  if (!isOpen) return null;

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3><CreditCard size={20} /> Xác nhận khách đã nhận hàng</h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); onSubmit(confirmedPaymentStatus); }}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Vui lòng cập nhật lại trạng thái thanh toán trước khi xác nhận khách đã nhận hàng.
            </p>
            <div className="dispatch-form-group">
              <label>Trạng thái thanh toán <span className="req">*</span></label>
              <select value={confirmedPaymentStatus} onChange={(e) => setConfirmedPaymentStatus(e.target.value)}>
                <option value="Unpaid">Chưa thanh toán</option>
                <option value="Paid">Đã thanh toán</option>
              </select>
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary">
              <CheckCircle2 size={16} /> Lưu & Xác nhận khách đã nhận
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 1b. Modal Yêu cầu Hoàn hàng trực tiếp (Bước 1: Sale Staff yêu cầu, chưa chọn vị trí và tình trạng đàn)
function DirectReturnModal({ isOpen, onClose, onSubmit, order }) {
  const [reason, setReason] = useState('Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp');
  const refundable = ['Deposit', 'Paid'].includes(order.paymentStatus);
  const [refund, setRefund] = useState(refundable);

  useEffect(() => {
    if (isOpen) {
      setReason('Khách hàng từ chối tiếp nhận hàng/sửa chữa, yêu cầu hoàn hàng trực tiếp');
      setRefund(['Deposit', 'Paid'].includes(order.paymentStatus));
    }
  }, [isOpen, order]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!reason.trim()) return;
    onSubmit({
      refund,
      reason: reason.trim()
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <RotateCcw size={20} /> Yêu cầu Hoàn hàng trực tiếp
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint" style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e40af', padding: '10px 14px', borderRadius: '8px' }}>
              Quy trình hoàn hàng sẽ được khởi tạo và gửi thông báo lên <strong>Owner</strong>. Sau khi hàng được vận chuyển về đến kho, Sale Staff sẽ nhấn <strong>"Đơn hoàn đã về đến kho"</strong> để Owner phân công Kỹ thuật viên kiểm tra đối soát sản phẩm.
            </p>

            <div className="dispatch-form-group">
              <label>Lý do hoàn hàng <span className="req">*</span></label>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Nhập chi tiết lý do khách hàng yêu cầu hoàn trả đàn..."
              />
            </div>

            {refundable && (
              <div style={{ marginTop: '14px', background: '#f8fafc', padding: '12px 14px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                  <input
                    type="checkbox"
                    checked={refund}
                    onChange={(e) => setRefund(e.target.checked)}
                  />
                  Ghi nhận hoàn tiền/trả cọc cho khách khi hoàn hàng thành công
                </label>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy bỏ</button>
            <button type="submit" className="dispatch-btn danger" style={{ minHeight: '38px', padding: '0 16px' }}>
              <RotateCcw size={16} /> Xác nhận Yêu cầu hoàn hàng
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 1c. Modal Owner phân công Kỹ thuật viên kiểm tra sản phẩm hoàn (Bước 3)
function AssignReturnInspectionModal({ isOpen, onClose, onSubmit, technicianUsers = [], order }) {
  const [technicianId, setTechnicianId] = useState('');
  const [instructions, setInstructions] = useState('Kiểm tra đối soát xem có đúng sản phẩm gửi đi không và khả năng sửa chữa của đàn.');

  useEffect(() => {
    if (isOpen) {
      setTechnicianId(technicianUsers?.[0]?.userId ? String(technicianUsers[0].userId) : '');
      setInstructions('Kiểm tra đối soát xem có đúng sản phẩm gửi đi không và khả năng sửa chữa của đàn.');
    }
  }, [isOpen, technicianUsers]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!technicianId) return;
    const tech = technicianUsers.find((t) => String(t.userId) === String(technicianId));
    onSubmit({
      technicianId: Number(technicianId),
      technicianName: tech?.fullName || tech?.username || 'Kỹ thuật viên',
      instructions: instructions.trim()
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <UserCheck size={20} /> Phân công Kỹ thuật viên kiểm tra sản phẩm hoàn
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Đơn hoàn đã về đến kho. Vui lòng phân công Kỹ thuật viên kiểm tra đàn (đúng serial/model gửi đi không và có thể sửa chữa không).
            </p>

            <div className="dispatch-form-group">
              <label>Kỹ thuật viên phụ trách <span className="req">*</span></label>
              <select
                required
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
              >
                <option value="">-- Chọn kỹ thuật viên --</option>
                {technicianUsers.map((u) => (
                  <option key={u.userId} value={u.userId}>
                    {u.fullName || u.username} ({u.roleName || (u.roleCode === 'REPAIR_TECHNICIAN' ? 'Kỹ thuật viên sửa chữa' : 'Kỹ thuật viên')})
                  </option>
                ))}
              </select>
            </div>

            <div className="dispatch-form-group">
              <label>Chỉ đạo / Yêu cầu kiểm tra</label>
              <textarea
                rows={2}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Yêu cầu kiểm tra chi tiết..."
              />
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy bỏ</button>
            <button type="submit" className="dispatch-btn primary" style={{ minHeight: '38px', padding: '0 16px' }}>
              <UserCheck size={16} /> Xác nhận Phân công
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 1d. Modal Kỹ thuật viên kiểm tra sản phẩm hoàn & Gửi báo cáo lên Owner (Bước 4)
export function ReturnInspectionReportModal({ isOpen, onClose, onSubmit, order, locations = [], directReturn }) {
  const [isProductMatched, setIsProductMatched] = useState(true);
  const [isRepairable, setIsRepairable] = useState(true);
  const [returnLocation, setReturnLocation] = useState('');
  const [notes, setNotes] = useState('');

  const item = order.items?.[0] || {};
  const purchasePrice = Number(item.purchasePrice || 0);
  const priorRepairCost = Number(item.priorRepairCost || 0);
  const newPurchasePrice = purchasePrice + priorRepairCost;

  const disposalLocations = useMemo(() =>
    locations.filter(l => l.isActive !== false && (String(l.zone || '') + String(l.locationName || '')).toLowerCase().includes('thanh lý')),
    [locations]
  );
  const storageLocations = useMemo(() =>
    locations.filter(l => l.isActive !== false && !(String(l.zone || '') + String(l.locationName || '')).toLowerCase().includes('thanh lý')),
    [locations]
  );

  useEffect(() => {
    if (isOpen) {
      setIsProductMatched(true);
      setIsRepairable(true);
      const defaultLoc = item.fromLocationId ? String(item.fromLocationId) : (storageLocations[0]?.locationId ? String(storageLocations[0].locationId) : '');
      setReturnLocation(defaultLoc);
      setNotes('');
    }
  }, [isOpen, order]);

  // Tự động chuyển vị trí mặc định theo phương án
  useEffect(() => {
    if (!isProductMatched || !isRepairable) {
      if (disposalLocations.length > 0) {
        setReturnLocation(String(disposalLocations[0].locationId));
      }
    } else {
      if (item.fromLocationId) {
        setReturnLocation(String(item.fromLocationId));
      } else if (storageLocations.length > 0) {
        setReturnLocation(String(storageLocations[0].locationId));
      }
    }
  }, [isProductMatched, isRepairable, disposalLocations, storageLocations, item.fromLocationId]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!isProductMatched && !notes.trim()) {
      alert('Vui lòng nhập lý do sản phẩm không khớp để gửi báo cáo.');
      return;
    }
    onSubmit({
      isProductMatched,
      isRepairable: isProductMatched ? isRepairable : false,
      returnLocationId: returnLocation ? Number(returnLocation) : null,
      notes: notes.trim(),
      priorRepairCost,
      newPurchasePrice: isRepairable && isProductMatched ? newPurchasePrice : purchasePrice,
      refund: directReturn?.refund ?? false
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" style={{ maxWidth: '650px' }} onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <ClipboardCheck size={20} /> Báo cáo Kiểm tra Sản phẩm hoàn
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {/* Thông tin sản phẩm cần đối soát */}
            <div style={{ background: '#f8fafc', padding: '12px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
              <div style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>Thông tin đàn xuất đi ban đầu:</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px', marginTop: '6px', fontSize: '13px' }}>
                <div>Số Serial: <strong>{item.serialNumber || 'Chưa có serial'}</strong></div>
                <div>Model: <strong>{item.brandName} · {item.modelName}</strong></div>
                <div>Giá nhập gốc: <strong>{money(purchasePrice)}</strong></div>
                <div>Chi phí sửa trước: <strong>{money(priorRepairCost)}</strong></div>
              </div>
            </div>

            {/* Câu hỏi 1: Có đúng sản phẩm gửi đi không? */}
            <div className="dispatch-form-group">
              <label style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                1. Có đúng sản phẩm gửi đi không? <span className="req">*</span>
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: isProductMatched ? '2px solid #2563eb' : '1px solid #cbd5e1',
                  background: isProductMatched ? '#eff6ff' : '#fff',
                  cursor: 'pointer'
                }}>
                  <input
                    type="radio"
                    name="returnIsMatched"
                    checked={isProductMatched === true}
                    onChange={() => setIsProductMatched(true)}
                  />
                  <div>
                    <strong style={{ fontSize: '13px', color: '#1e40af' }}>Đúng sản phẩm gửi đi</strong>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Trùng khớp số serial và thông tin đàn</div>
                  </div>
                </label>

                <label style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: !isProductMatched ? '2px solid #dc2626' : '1px solid #cbd5e1',
                  background: !isProductMatched ? '#fef2f2' : '#fff',
                  cursor: 'pointer'
                }}>
                  <input
                    type="radio"
                    name="returnIsMatched"
                    checked={isProductMatched === false}
                    onChange={() => setIsProductMatched(false)}
                  />
                  <div>
                    <strong style={{ fontSize: '13px', color: '#991b1b' }}>KHÔNG đúng sản phẩm</strong>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>Sai serial / không đúng đàn gửi đi</div>
                  </div>
                </label>
              </div>
            </div>

            {/* Nếu KHÔNG đúng sản phẩm -> Vứt vào khu vực thanh lý & Từ chối hoàn hàng */}
            {!isProductMatched && (
              <div style={{ background: '#fef2f2', border: '1px solid #fee2e2', borderRadius: '8px', padding: '12px 14px', margin: '12px 0' }}>
                <div style={{ color: '#991b1b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                  <AlertTriangle size={16} /> 1. Vứt vào khu vực thanh lý và gửi thông báo từ chối hoàn hàng
                </div>
                <div style={{ fontSize: '12px', color: '#7f1d1d', marginTop: '4px' }}>
                  Đàn nhận về sai lệch sẽ được chuyển ngay vào khu vực thanh lý. Hệ thống sẽ thông báo tới Sale Staff để từ chối hoàn hàng cho khách hàng và không hoàn tiền.
                </div>

                <div className="dispatch-form-group" style={{ marginTop: '10px', marginBottom: '0' }}>
                  <label>Vị trí khu vực thanh lý lưu giữ đàn:</label>
                  <select
                    value={returnLocation}
                    onChange={(e) => setReturnLocation(e.target.value)}
                  >
                    {locations.filter(l => l.isActive !== false).map((l) => (
                      <option key={l.locationId} value={l.locationId}>
                        {l.locationName || l.locationCode} ({l.zone || 'Kho'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Nếu ĐÚNG sản phẩm -> Hỏi tiếp Câu hỏi 2: Có thể sửa hay không? */}
            {isProductMatched && (
              <>
                <div className="dispatch-form-group" style={{ marginTop: '14px' }}>
                  <label style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                    2. Đàn có thể sửa chữa hay không? <span className="req">*</span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: isRepairable ? '2px solid #059669' : '1px solid #cbd5e1',
                      background: isRepairable ? '#f0fdf4' : '#fff',
                      cursor: 'pointer'
                    }}>
                      <input
                        type="radio"
                        name="returnIsRepairable"
                        checked={isRepairable === true}
                        onChange={() => setIsRepairable(true)}
                      />
                      <div>
                        <strong style={{ fontSize: '13px', color: '#065f46' }}>Có thể sửa chữa</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Cất lại kho & cập nhật giá nhập mới</div>
                      </div>
                    </label>

                    <label style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '8px',
                      border: !isRepairable ? '2px solid #b45309' : '1px solid #cbd5e1',
                      background: !isRepairable ? '#fffbeb' : '#fff',
                      cursor: 'pointer'
                    }}>
                      <input
                        type="radio"
                        name="returnIsRepairable"
                        checked={isRepairable === false}
                        onChange={() => setIsRepairable(false)}
                      />
                      <div>
                        <strong style={{ fontSize: '13px', color: '#92400e' }}>Không thể sửa chữa</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>Đưa vào khu vực thanh lý</div>
                      </div>
                    </label>
                  </div>
                </div>

                {/* Trường hợp 2A: Có thể sửa chữa -> Cất lại vào kho, giá nhập = Giá nhập + Giá sửa chữa trước đó */}
                {isRepairable && (
                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px 14px', margin: '12px 0' }}>
                    <div style={{ color: '#166534', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                      <CheckCircle2 size={16} /> 2. Cất lại vào kho và cập nhật giá nhập mới
                    </div>
                    <div style={{ fontSize: '13px', color: '#14532d', marginTop: '6px' }}>
                      Giá nhập mới: <strong>{money(purchasePrice)} (Giá nhập) + {money(priorRepairCost)} (Giá sửa trước) = <span style={{ color: '#059669', fontSize: '14px' }}>{money(newPurchasePrice)}</span></strong>
                    </div>

                    <div className="dispatch-form-group" style={{ marginTop: '10px', marginBottom: '0' }}>
                      <label>Vị trí cất lại vào kho <span className="req">*</span></label>
                      <select
                        required
                        value={returnLocation}
                        onChange={(e) => setReturnLocation(e.target.value)}
                      >
                        {locations.filter(l => l.isActive !== false).map((l) => (
                          <option key={l.locationId} value={l.locationId}>
                            {l.locationName || l.locationCode} ({l.zone || 'Kho'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Trường hợp 2B: Không thể sửa chữa -> Cho vào khu vực thanh lý */}
                {!isRepairable && (
                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px 14px', margin: '12px 0' }}>
                    <div style={{ color: '#92400e', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' }}>
                      <AlertTriangle size={16} /> 3. Cho vào khu vực thanh lý và gửi thông báo xác nhận hoàn hàng
                    </div>
                    <div style={{ fontSize: '12px', color: '#78350f', marginTop: '4px' }}>
                      Đàn không thể sửa chữa sẽ được lưu giữ tại khu vực thanh lý chờ rã xác hoặc xử lý.
                    </div>

                    <div className="dispatch-form-group" style={{ marginTop: '10px', marginBottom: '0' }}>
                      <label>Vị trí khu vực thanh lý:</label>
                      <select
                        value={returnLocation}
                        onChange={(e) => setReturnLocation(e.target.value)}
                      >
                        {locations.filter(l => l.isActive !== false).map((l) => (
                          <option key={l.locationId} value={l.locationId}>
                            {l.locationName || l.locationCode} ({l.zone || 'Kho'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="dispatch-form-group" style={{ marginTop: '10px' }}>
              <label>Ghi chú kết quả kiểm tra {!isProductMatched && <span className="req">*</span>}</label>
              <textarea
                required={!isProductMatched}
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nhập ghi chú chi tiết kết quả kiểm tra đối soát đàn..."
              />
            </div>
          </div>

          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy bỏ</button>
            <button type="submit" className="dispatch-btn primary" style={{ minHeight: '38px', padding: '0 16px' }}>
              <ClipboardCheck size={16} /> Gửi báo cáo kiểm tra
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 2. Modal phân công Repair Technician đi sửa chữa cho khách
function AssignOnSiteRepairModal({ isOpen, onClose, onSubmit, technicianUsers = [], order }) {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedStaffId(technicianUsers[0]?.userId || technicianUsers[0]?.id || '');
      setIssueDescription('');
      setDeadline('');
      setNotes('');
      setError('');
    }
  }, [isOpen, technicianUsers]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedStaffId) {
      setError('Vui lòng chọn Repair Technician phụ trách.');
      return;
    }
    const staff = technicianUsers.find(u => String(u.userId || u.id) === String(selectedStaffId));
    onSubmit({
      status: 'Assigned',
      staffId: Number(selectedStaffId),
      staffName: staff?.fullName || staff?.username || 'Kỹ thuật viên sửa chữa',
      issueDescription: issueDescription.trim() || 'Khách yêu cầu kiểm tra xử lý sự cố nhạc cụ',
      deadline: deadline || null,
      notes: notes.trim(),
      assignedAt: new Date().toISOString()
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <Wrench size={20} /> Giao việc cho Repair Technician đi sửa cho khách
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Khi khách có yêu cầu hoàn trả hoặc gặp sự cố, phân công Kỹ thuật viên sửa chữa (Repair Technician) đến tận nơi để kiểm tra và khắc phục sự cố cho khách.
            </p>
            {error && (
              <div className="dispatch-form-error">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="dispatch-form-group">
              <label>Kỹ thuật viên sửa chữa (Repair Technician) <span className="req">*</span></label>
              <select
                required
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
              >
                <option value="">-- Chọn Repair Technician --</option>
                {technicianUsers.map((u) => (
                  <option key={u.userId || u.id} value={u.userId || u.id}>
                    {u.fullName || u.username} ({u.roleName || (u.roleCode === 'REPAIR_TECHNICIAN' ? 'Kỹ thuật viên sửa chữa' : 'Kỹ thuật viên')})
                  </option>
                ))}
              </select>
            </div>

            <div className="dispatch-form-group">
              <label>Mô tả sự cố / Yêu cầu của khách <span className="req">*</span></label>
              <textarea
                required
                rows={3}
                placeholder="Ví dụ: Phím F4 bị kẹt, pedal vang bị kêu rè, nắp bàn phím bị lệch..."
                value={issueDescription}
                onChange={(e) => setIssueDescription(e.target.value)}
              />
            </div>

            <div className="dispatch-form-row">
              <div className="dispatch-form-group flex-1">
                <label>Hạn xử lý (Deadline)</label>
                <input
                  type="date"
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                />
              </div>
              <div className="dispatch-form-group flex-1">
                <label>Ghi chú phân công</label>
                <input
                  type="text"
                  placeholder="Ghi chú thêm..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary">
              <Wrench size={16} /> Xác nhận phân công
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3a. Modal Repair Technician tạo phiếu xuất kho linh kiện mang theo (Mặc định được đồng ý)
export function IssueOnSitePartsModal({ isOpen, onClose, onSubmit, spareParts = [], onSiteRepair, order }) {
  const [selectedParts, setSelectedParts] = useState([]);
  const [partToAdd, setPartToAdd] = useState('');
  const [partQty, setPartQty] = useState(1);
  const [partNote, setPartNote] = useState('');
  const [noPartsNeeded, setNoPartsNeeded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [error, setError] = useState('');

  // Trích xuất danh mục linh kiện có sẵn
  const categories = useMemo(() => {
    const set = new Set();
    spareParts.forEach((p) => {
      if (p.category) set.add(p.category.trim());
    });
    return ['ALL', ...Array.from(set)];
  }, [spareParts]);

  // Lọc linh kiện theo tìm kiếm và danh mục
  const filteredSpareParts = useMemo(() => {
    return spareParts.filter((p) => {
      const matchCat = selectedCategory === 'ALL' || (p.category && p.category.trim() === selectedCategory);
      const q = searchQuery.toLowerCase().trim();
      const matchQuery = !q ||
        (p.partName && p.partName.toLowerCase().includes(q)) ||
        (p.name && p.name.toLowerCase().includes(q)) ||
        (p.partCode && p.partCode.toLowerCase().includes(q)) ||
        (p.code && p.code.toLowerCase().includes(q)) ||
        (p.description && p.description.toLowerCase().includes(q));
      return matchCat && matchQuery;
    });
  }, [spareParts, selectedCategory, searchQuery]);

  // Thông tin chi tiết linh kiện đang chọn
  const selectedPartObj = useMemo(() => {
    if (!partToAdd) return null;
    return spareParts.find((p) => String(p.sparePartId || p.id) === String(partToAdd)) || null;
  }, [partToAdd, spareParts]);

  useEffect(() => {
    if (isOpen) {
      setSelectedParts(onSiteRepair?.issuedParts || []);
      const firstValidPart = spareParts[0]?.sparePartId || spareParts[0]?.id;
      setPartToAdd(firstValidPart ? String(firstValidPart) : '');
      setPartQty(1);
      setPartNote('');
      setNoPartsNeeded(Boolean(onSiteRepair?.noPartsNeeded));
      setSearchQuery('');
      setSelectedCategory('ALL');
      setError('');
    }
  }, [isOpen, onSiteRepair, spareParts]);

  if (!isOpen) return null;

  const handleAddPart = () => {
    if (!partToAdd || !selectedPartObj) {
      setError('Vui lòng chọn linh kiện từ danh mục kho.');
      return;
    }
    const qty = Math.max(1, Number(partQty) || 1);
    const existingIndex = selectedParts.findIndex((p) => String(p.sparePartId) === String(selectedPartObj.sparePartId || selectedPartObj.id));

    if (existingIndex >= 0) {
      const updated = [...selectedParts];
      updated[existingIndex].quantity += qty;
      if (partNote) updated[existingIndex].note = partNote;
      setSelectedParts(updated);
    } else {
      setSelectedParts([
        ...selectedParts,
        {
          sparePartId: selectedPartObj.sparePartId || selectedPartObj.id,
          partName: selectedPartObj.partName || selectedPartObj.name,
          partCode: selectedPartObj.partCode || selectedPartObj.code || '',
          category: selectedPartObj.category || 'Linh kiện',
          stockQuantity: selectedPartObj.stockQuantity != null ? selectedPartObj.stockQuantity : null,
          locationName: selectedPartObj.locationName || selectedPartObj.locationCode || 'Kho phụ tùng',
          quantity: qty,
          unitCost: selectedPartObj.purchasePrice || selectedPartObj.unitCost || selectedPartObj.unitPrice || 0,
          unit: selectedPartObj.unit || 'cái',
          note: partNote
        }
      ]);
    }
    setPartQty(1);
    setPartNote('');
    setNoPartsNeeded(false);
    setError('');
  };

  const handleRemovePart = (index) => {
    setSelectedParts(selectedParts.filter((_, i) => i !== index));
  };

  const handleUpdatePartQty = (index, delta) => {
    const updated = [...selectedParts];
    const current = updated[index];
    const nextQty = Math.max(1, (Number(current.quantity) || 1) + delta);
    updated[index] = { ...current, quantity: nextQty };
    setSelectedParts(updated);
  };

  const handleUpdatePartNote = (index, note) => {
    const updated = [...selectedParts];
    updated[index] = { ...updated[index], note };
    setSelectedParts(updated);
  };

  const handleSelectQuickPart = (part) => {
    const id = String(part.sparePartId || part.id);
    setPartToAdd(id);
    setSearchQuery('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!noPartsNeeded && selectedParts.length === 0) {
      setError('Vui lòng chọn ít nhất 1 linh kiện đem theo hoặc tích chọn "Không cần xuất linh kiện" nếu chỉ kiểm tra cơ học.');
      return;
    }
    onSubmit({
      parts: noPartsNeeded ? [] : selectedParts,
      noPartsNeeded
    });
  };

  const totalQuantity = selectedParts.reduce((s, p) => s + (Number(p.quantity) || 0), 0);

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal modal-lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '820px' }}>
        <div className="dispatch-modal-header">
          <h3>
            <Package size={20} /> Tạo phiếu xuất kho linh kiện mang theo (Mặc định tự động duyệt)
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {/* Banner quy trình tự động duyệt */}
            <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px 16px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#1e40af', fontWeight: 700, fontSize: '13.5px' }}>
                <CheckCircle2 size={17} color="#2563eb" /> Phiếu xuất kho này được hệ thống MẶC ĐỊNH ĐỒNG Ý ngay sau khi tạo
              </div>
              <p style={{ margin: '4px 0 0 25px', fontSize: '12.5px', color: '#3b82f6', lineHeight: '1.45' }}>
                Kỹ thuật viên chuẩn bị các linh kiện cần mang theo đi sửa cho khách. Khi bấm xác nhận, hệ thống lập tức tạo và duyệt phiếu xuất kho để KTV nhanh chóng lên đường.
              </p>
            </div>

            {error && (
              <div className="dispatch-form-error" style={{ marginBottom: '14px' }}>
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            {/* Checkbox: Chỉ kiểm tra & chỉnh cơ, không cần linh kiện */}
            <div style={{
              marginBottom: '16px',
              background: noPartsNeeded ? '#f0fdf4' : '#f8fafc',
              padding: '11px 16px',
              borderRadius: '10px',
              border: noPartsNeeded ? '1px solid #a7f3d0' : '1px solid #e2e8f0',
              transition: 'all 0.15s ease'
            }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13px', fontWeight: 600, color: noPartsNeeded ? '#166534' : '#334155' }}>
                <input
                  type="checkbox"
                  checked={noPartsNeeded}
                  onChange={(e) => {
                    setNoPartsNeeded(e.target.checked);
                    if (e.target.checked) setSelectedParts([]);
                  }}
                  style={{ width: '16px', height: '16px', accentColor: '#16a34a' }}
                />
                Chỉ kiểm tra & cân chỉnh cơ học — Không cần xuất mang theo linh kiện
              </label>
            </div>

            {!noPartsNeeded && (
              <div className="part-picker-card">
                <div className="part-picker-header">
                  <h5>
                    <Package size={17} color="#2563eb" /> Chọn linh kiện từ kho phụ tùng
                  </h5>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>
                    Kho hiện có: <strong>{spareParts.length}</strong> mặt hàng
                  </span>
                </div>

                {/* Thanh tìm kiếm & bộ lọc danh mục */}
                <div className="part-picker-filter-bar">
                  <div className="part-picker-search">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Tìm theo tên linh kiện hoặc mã (VD: Dây, Phím, Pedal, LK...)"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        className="part-picker-clear-search"
                        onClick={() => setSearchQuery('')}
                        title="Xóa tìm kiếm"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Danh mục dạng Pills */}
                {categories.length > 2 && (
                  <div className="part-category-pills">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className={`part-category-pill ${selectedCategory === cat ? 'active' : ''}`}
                        onClick={() => setSelectedCategory(cat)}
                      >
                        {cat === 'ALL' ? 'Tất cả danh mục' : cat}
                      </button>
                    ))}
                  </div>
                )}

                {/* Gợi ý linh kiện phổ biến thường mang đi */}
                <div style={{ marginBottom: '12px' }}>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, marginRight: '6px' }}>
                    Gợi ý nhanh:
                  </span>
                  <div style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '6px', verticalAlign: 'middle' }}>
                    {spareParts.slice(0, 5).map((p) => {
                      const isChosen = String(p.sparePartId || p.id) === String(partToAdd);
                      return (
                        <button
                          key={p.sparePartId || p.id}
                          type="button"
                          className="part-quick-note-chip"
                          style={{
                            background: isChosen ? '#2563eb' : '#fff',
                            color: isChosen ? '#fff' : '#334155',
                            borderColor: isChosen ? '#2563eb' : '#cbd5e1',
                            fontWeight: isChosen ? 700 : 500
                          }}
                          onClick={() => handleSelectQuickPart(p)}
                        >
                          {p.partName || p.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Form chọn linh kiện & số lượng */}
                <div className="part-selection-form">
                  <div className="dispatch-form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Linh kiện cần mang theo <span className="req">*</span>
                    </label>
                    <select
                      value={partToAdd}
                      onChange={(e) => setPartToAdd(e.target.value)}
                      style={{ height: '38px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    >
                      <option value="">-- Chọn linh kiện trong kho ({filteredSpareParts.length}) --</option>
                      {filteredSpareParts.map((p) => {
                        const stock = p.stockQuantity != null ? ` · Tồn: ${p.stockQuantity} ${p.unit || 'cái'}` : '';
                        return (
                          <option key={p.sparePartId || p.id} value={p.sparePartId || p.id}>
                            {p.partName || p.name} {p.partCode ? `(${p.partCode})` : ''}{stock}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Bộ điều chỉnh số lượng Stepper */}
                  <div className="dispatch-form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Số lượng
                    </label>
                    <div className="part-stepper-control">
                      <button
                        type="button"
                        className="part-stepper-btn"
                        onClick={() => setPartQty(Math.max(1, partQty - 1))}
                        disabled={partQty <= 1}
                      >
                        -
                      </button>
                      <input
                        type="number"
                        min="1"
                        max={selectedPartObj?.stockQuantity != null && selectedPartObj.stockQuantity > 0 ? selectedPartObj.stockQuantity : undefined}
                        className="part-stepper-input"
                        value={partQty}
                        onChange={(e) => setPartQty(Math.max(1, parseInt(e.target.value) || 1))}
                      />
                      <button
                        type="button"
                        className="part-stepper-btn"
                        onClick={() => setPartQty(partQty + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Ghi chú mang theo */}
                  <div className="dispatch-form-group" style={{ margin: 0 }}>
                    <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '4px' }}>
                      Ghi chú dự phòng
                    </label>
                    <input
                      type="text"
                      placeholder="VD: Thay phím ẩm, dự phòng đứt dây..."
                      value={partNote}
                      onChange={(e) => setPartNote(e.target.value)}
                      style={{ height: '38px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                    />
                  </div>

                  {/* Nút thêm vào danh sách */}
                  <div>
                    <button
                      type="button"
                      className="dispatch-btn primary"
                      onClick={handleAddPart}
                      disabled={!partToAdd}
                      style={{ height: '38px', padding: '0 16px', background: '#2563eb', whiteSpace: 'nowrap' }}
                    >
                      <Plus size={16} /> Thêm
                    </button>
                  </div>
                </div>

                {/* Thẻ xem trước linh kiện đang chọn */}
                {selectedPartObj && (
                  <div className="part-preview-box" style={{ marginTop: '12px' }}>
                    <div className="part-preview-info">
                      <strong style={{ fontSize: '13.5px', color: '#1e40af' }}>{selectedPartObj.partName || selectedPartObj.name}</strong>
                      {selectedPartObj.partCode && (
                        <span style={{ fontFamily: 'monospace', fontSize: '11px', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '4px', fontWeight: 600 }}>
                          {selectedPartObj.partCode}
                        </span>
                      )}
                      {selectedPartObj.category && (
                        <span style={{ fontSize: '11px', color: '#64748b' }}>
                          Nhóm: {selectedPartObj.category}
                        </span>
                      )}
                      {selectedPartObj.stockQuantity != null && (
                        <span className={`part-stock-badge ${selectedPartObj.stockQuantity > 5 ? 'in-stock' : selectedPartObj.stockQuantity > 0 ? 'low-stock' : 'out-stock'}`}>
                          {selectedPartObj.stockQuantity > 0 ? `Tồn kho: ${selectedPartObj.stockQuantity} ${selectedPartObj.unit || 'cái'}` : 'Hết hàng trong kho'}
                        </span>
                      )}
                      {(selectedPartObj.locationName || selectedPartObj.locationCode) && (
                        <span style={{ fontSize: '11px', color: '#475467', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={12} color="#64748b" /> {selectedPartObj.locationName || selectedPartObj.locationCode}
                        </span>
                      )}
                    </div>

                    {/* Quick note preset chips */}
                    <div className="part-quick-notes">
                      <span style={{ fontSize: '11px', color: '#64748b' }}>Ghi chú nhanh:</span>
                      {['Dự phòng thay phím ẩm', 'Dự phòng đứt dây đàn', 'Cân chỉnh pedal', 'Thay nỉ đệm mòn'].map((note) => (
                        <button
                          key={note}
                          type="button"
                          className="part-quick-note-chip"
                          onClick={() => setPartNote(note)}
                        >
                          {note}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* BẢNG DANH SÁCH LINH KIỆN ĐÃ CHỌN MANG THEO */}
                <div className="parts-selected-card">
                  <div className="parts-selected-header">
                    <div className="parts-selected-title">
                      <Package size={16} color="#2563eb" /> Danh sách linh kiện sẽ xuất mang theo
                      <span className="parts-selected-count">
                        {selectedParts.length} loại · {totalQuantity} cái
                      </span>
                    </div>
                    {selectedParts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedParts([])}
                        style={{ background: 'none', border: 'none', color: '#ef4444', fontSize: '12px', cursor: 'pointer', fontWeight: 600 }}
                      >
                        Xóa tất cả
                      </button>
                    )}
                  </div>

                  {selectedParts.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                      <Package size={32} style={{ margin: '0 auto 8px', opacity: 0.5 }} />
                      Chưa chọn linh kiện nào mang theo. Hãy tìm và thêm linh kiện từ danh mục bên trên.
                    </div>
                  ) : (
                    <div style={{ overflowX: 'auto' }}>
                      <table className="parts-mini-table" style={{ margin: 0 }}>
                        <thead>
                          <tr>
                            <th style={{ width: '40px', textAlign: 'center' }}>STT</th>
                            <th>Tên & Mã linh kiện</th>
                            <th style={{ width: '130px', textAlign: 'center' }}>SL mang theo</th>
                            <th>Ghi chú</th>
                            <th style={{ width: '60px', textAlign: 'center' }}>Xóa</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedParts.map((p, idx) => (
                            <tr key={idx}>
                              <td style={{ textAlign: 'center', color: '#64748b' }}>{idx + 1}</td>
                              <td>
                                <strong style={{ color: '#0f172a', fontSize: '13.5px' }}>{p.partName}</strong>
                                <div style={{ fontSize: '11px', color: '#64748b', display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                                  <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#2563eb' }}>{p.partCode || '—'}</span>
                                  {p.stockQuantity != null && (
                                    <span>· Tồn kho: <strong>{p.stockQuantity}</strong> {p.unit || 'cái'}</span>
                                  )}
                                  {p.locationName && (
                                    <span>· Kho: {p.locationName}</span>
                                  )}
                                </div>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <div className="part-stepper-control" style={{ height: '30px' }}>
                                  <button
                                    type="button"
                                    className="part-stepper-btn"
                                    style={{ width: '26px' }}
                                    onClick={() => handleUpdatePartQty(idx, -1)}
                                    disabled={p.quantity <= 1}
                                  >
                                    -
                                  </button>
                                  <input
                                    type="number"
                                    min="1"
                                    className="part-stepper-input"
                                    style={{ width: '45px', fontSize: '13px' }}
                                    value={p.quantity}
                                    onChange={(e) => {
                                      const val = Math.max(1, parseInt(e.target.value) || 1);
                                      const updated = [...selectedParts];
                                      updated[idx].quantity = val;
                                      setSelectedParts(updated);
                                    }}
                                  />
                                  <button
                                    type="button"
                                    className="part-stepper-btn"
                                    style={{ width: '26px' }}
                                    onClick={() => handleUpdatePartQty(idx, 1)}
                                  >
                                    +
                                  </button>
                                </div>
                              </td>
                              <td>
                                <input
                                  type="text"
                                  placeholder="Ghi chú vị trí lắp / mục đích..."
                                  value={p.note || ''}
                                  onChange={(e) => handleUpdatePartNote(idx, e.target.value)}
                                  style={{ width: '100%', height: '30px', padding: '0 8px', fontSize: '12px', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                                />
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn-icon-danger"
                                  onClick={() => handleRemovePart(idx)}
                                  title="Xóa linh kiện này"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: '#f8fafc', fontWeight: 700, borderTop: '2px solid #e2e8f0' }}>
                            <td colSpan={2} style={{ padding: '10px 12px', color: '#1e293b' }}>
                              Tổng cộng: {selectedParts.length} loại linh kiện mang theo
                            </td>
                            <td style={{ textAlign: 'center', padding: '10px 12px', color: '#2563eb', fontSize: '14px' }}>
                              {totalQuantity} cái
                            </td>
                            <td colSpan={2} style={{ padding: '10px 12px', color: '#64748b', fontSize: '12px', fontStyle: 'italic' }}>
                              Sẽ được tạo vào phiếu xuất kho chính thức
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy bỏ</button>
            <button
              type="submit"
              className="btn-primary"
              style={{ background: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              disabled={!noPartsNeeded && selectedParts.length === 0}
            >
              <Package size={16} /> Xác nhận xuất kho mang theo ({selectedParts.length > 0 ? `${totalQuantity} cái` : '0 LK'})
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3b. Modal Repair Technician báo cáo kết quả sửa chữa tận nơi (Mặc định được duyệt)
export function StaffReportRepairModal({ isOpen, onClose, onSubmit, onSiteRepair }) {
  const [repairResult, setRepairResult] = useState('Repaired');
  const [partUsages, setPartUsages] = useState([]);
  const [unrepairableReason, setUnrepairableReason] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRepairResult(onSiteRepair?.repairResult || 'Repaired');
      // Lấy danh sách linh kiện đã xuất từ bước 1 (issuedParts)
      const initialParts = (onSiteRepair?.issuedParts || []).map((p) => {
        const existing = (onSiteRepair?.parts || []).find((ep) => String(ep.sparePartId) === String(p.sparePartId));
        return {
          sparePartId: p.sparePartId,
          partName: p.partName,
          partCode: p.partCode || '',
          issuedQuantity: Number(p.quantity || p.issuedQuantity) || 1,
          usedQuantity: existing?.usedQuantity != null ? Number(existing.usedQuantity) : Number(p.quantity || p.issuedQuantity) || 1,
          unitCost: p.unitCost || 0,
          note: existing?.note || p.note || ''
        };
      });
      setPartUsages(initialParts);
      setUnrepairableReason(onSiteRepair?.unrepairableReason || '');
      setReportNotes(onSiteRepair?.reportNotes || '');
      setError('');
    }
  }, [isOpen, onSiteRepair]);

  if (!isOpen) return null;

  const handleUsedQtyChange = (idx, val) => {
    const updated = [...partUsages];
    const item = updated[idx];
    const maxQty = item.issuedQuantity;
    const qty = Math.max(0, Math.min(maxQty, Number(val) || 0));
    updated[idx] = { ...item, usedQuantity: qty };
    setPartUsages(updated);
  };

  const handlePartNoteChange = (idx, text) => {
    const updated = [...partUsages];
    updated[idx] = { ...updated[idx], note: text };
    setPartUsages(updated);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (repairResult === 'Unrepairable' && !unrepairableReason.trim()) {
      setError('Vui lòng nêu rõ lý do không thể sửa chữa tận nơi.');
      return;
    }

    const finalParts = partUsages.map((p) => {
      const used = repairResult === 'Repaired' ? Number(p.usedQuantity) || 0 : 0;
      const surplus = p.issuedQuantity - used;
      return {
        sparePartId: p.sparePartId,
        partName: p.partName,
        partCode: p.partCode,
        issuedQuantity: p.issuedQuantity,
        usedQuantity: used,
        surplusQuantity: surplus,
        unitCost: p.unitCost,
        note: p.note
      };
    });

    const hasSurplus = finalParts.some((p) => p.surplusQuantity > 0);

    // Báo cáo này MẶC ĐỊNH ĐƯỢC DUYỆT!
    onSubmit({
      ...onSiteRepair,
      status: 'Approved',
      repairResult,
      parts: finalParts,
      hasSurplusParts: hasSurplus,
      sparePartsReturned: hasSurplus ? false : true,
      unrepairableReason: repairResult === 'Unrepairable' ? unrepairableReason.trim() : '',
      reportNotes: reportNotes.trim(),
      reportedAt: new Date().toISOString(),
      approvedAt: new Date().toISOString(),
      approvedBy: 'Hệ thống (Tự động duyệt)'
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <FileText size={20} /> Báo cáo kết quả sửa chữa tận nơi (Mặc định tự động duyệt)
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '12px 14px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#166534', fontWeight: 600, fontSize: '13px' }}>
                <CheckCircle2 size={16} /> Báo cáo kết quả sửa chữa này được hệ thống MẶC ĐỊNH PHÊ DUYỆT ngay sau khi gửi
              </div>
              <p style={{ margin: '4px 0 0 24px', fontSize: '12px', color: '#15803d' }}>
                Kỹ thuật viên xác nhận số lượng linh kiện thực tế đã dùng. Nếu có linh kiện mang theo nhưng không dùng hết, hệ thống sẽ yêu cầu hoàn trả lại kho.
              </p>
            </div>

            {error && (
              <div className="dispatch-form-error" style={{ marginBottom: '12px' }}>
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="repair-result-toggle">
              <label className={`result-option ${repairResult === 'Repaired' ? 'active success' : ''}`}>
                <input
                  type="radio"
                  name="repairResult"
                  value="Repaired"
                  checked={repairResult === 'Repaired'}
                  onChange={() => setRepairResult('Repaired')}
                />
                <div>
                  <strong>Đã sửa chữa thành công</strong>
                  <small>Đã khắc phục hoàn toàn sự cố tại nhà khách hàng, đối soát số linh kiện đã dùng.</small>
                </div>
              </label>
              <label className={`result-option ${repairResult === 'Unrepairable' ? 'active danger' : ''}`}>
                <input
                  type="radio"
                  name="repairResult"
                  value="Unrepairable"
                  checked={repairResult === 'Unrepairable'}
                  onChange={() => setRepairResult('Unrepairable')}
                />
                <div>
                  <strong>Không thể sửa chữa</strong>
                  <small>Lỗi nghiêm trọng không thể khắc phục tại chỗ (toàn bộ linh kiện mang theo sẽ cần hoàn kho).</small>
                </div>
              </label>
            </div>

            {repairResult === 'Repaired' ? (
              <div className="repair-parts-section">
                <h4>Đối soát linh kiện đã mang theo và thực tế sử dụng</h4>
                {partUsages.length === 0 ? (
                  <p className="no-parts-note" style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '6px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                    Nhiệm vụ này không xuất linh kiện mang theo (chỉ kiểm tra & cân chỉnh cơ học).
                  </p>
                ) : (
                  <div className="selected-parts-table-wrap">
                    <table className="parts-mini-table">
                      <thead>
                        <tr>
                          <th>Tên linh kiện</th>
                          <th>Mã LK</th>
                          <th style={{ textAlign: 'center' }}>Đã xuất mang theo</th>
                          <th style={{ textAlign: 'center' }}>Thực tế đã dùng</th>
                          <th style={{ textAlign: 'center' }}>Xuất thừa (Hoàn kho)</th>
                          <th>Ghi chú vị trí lắp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {partUsages.map((p, idx) => {
                          const used = Number(p.usedQuantity) || 0;
                          const surplus = p.issuedQuantity - used;
                          return (
                            <tr key={idx}>
                              <td><strong>{p.partName}</strong></td>
                              <td>{p.partCode || '—'}</td>
                              <td style={{ textAlign: 'center' }}>
                                <span style={{ fontWeight: 600, color: '#475569' }}>{p.issuedQuantity}</span>
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                <input
                                  type="number"
                                  min="0"
                                  max={p.issuedQuantity}
                                  value={p.usedQuantity}
                                  onChange={(e) => handleUsedQtyChange(idx, e.target.value)}
                                  style={{
                                    width: '70px',
                                    textAlign: 'center',
                                    padding: '4px 6px',
                                    fontWeight: 700,
                                    borderRadius: '6px',
                                    border: '1px solid #94a3b8'
                                  }}
                                />
                              </td>
                              <td style={{ textAlign: 'center' }}>
                                {surplus > 0 ? (
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    background: '#fef3c7',
                                    color: '#b45309',
                                    fontWeight: 700,
                                    fontSize: '12px'
                                  }}>
                                    Thừa {surplus} cái (Cần hoàn kho)
                                  </span>
                                ) : (
                                  <span style={{
                                    padding: '2px 8px',
                                    borderRadius: '12px',
                                    background: '#ecfdf5',
                                    color: '#047857',
                                    fontWeight: 600,
                                    fontSize: '12px'
                                  }}>
                                    Dùng hết ({p.issuedQuantity})
                                  </span>
                                )}
                              </td>
                              <td>
                                <input
                                  type="text"
                                  placeholder="Vị trí lắp, ghi chú..."
                                  value={p.note}
                                  onChange={(e) => handlePartNoteChange(idx, e.target.value)}
                                  style={{ width: '100%', padding: '4px 8px', fontSize: '12px' }}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <div className="dispatch-form-group" style={{ marginTop: '14px' }}>
                  <label>Báo cáo chi tiết công việc đã thực hiện</label>
                  <textarea
                    rows={2}
                    placeholder="Mô tả các thao tác cân chỉnh hoặc khắc phục sự cố tại chỗ..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="repair-unrepairable-section">
                {partUsages.length > 0 && (
                  <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px', color: '#991b1b', fontSize: '13px' }}>
                    <AlertTriangle size={15} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                    Do không thể sửa chữa, toàn bộ <strong>{partUsages.reduce((s, p) => s + p.issuedQuantity, 0)} linh kiện</strong> đã xuất mang theo sẽ được chuyển sang danh sách <strong>Linh kiện thừa cần hoàn lại vào kho</strong>.
                  </div>
                )}
                <div className="dispatch-form-group">
                  <label>Lý do không thể sửa chữa tận nơi <span className="req">*</span></label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Mô tả cụ thể hư hại: nứt khung gang, hỏng soundboard, biến dạng cơ cấu phím..."
                    value={unrepairableReason}
                    onChange={(e) => setUnrepairableReason(e.target.value)}
                  />
                </div>
                <div className="dispatch-form-group">
                  <label>Ghi chú kiểm tra của kỹ thuật viên</label>
                  <textarea
                    rows={2}
                    placeholder="Đề xuất phương án thu hồi hoàn đàn, ý kiến khách hàng..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary" style={{ background: '#059669' }}>
              <CheckCircle2 size={16} /> Hoàn tất & Duyệt kết quả sửa chữa
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 3c. Modal Repair Technician xác nhận đã hoàn trả linh kiện thừa vào lại kho
export function ConfirmReturnSurplusPartsModal({ isOpen, onClose, onSubmit, onSiteRepair, locations = [] }) {
  const [returnLocationId, setReturnLocationId] = useState('');
  const [returnNotes, setReturnNotes] = useState('Đã nhập lại kho các linh kiện xuất thừa sau sửa chữa tận nơi');

  const surplusParts = useMemo(() => {
    if (!onSiteRepair?.parts) {
      if (onSiteRepair?.issuedParts && onSiteRepair?.repairResult === 'Unrepairable') {
        return onSiteRepair.issuedParts.map((p) => ({
          ...p,
          surplusQuantity: p.quantity
        }));
      }
      return [];
    }
    return onSiteRepair.parts.filter((p) => (Number(p.surplusQuantity) || 0) > 0);
  }, [onSiteRepair]);

  useEffect(() => {
    if (isOpen) {
      const defaultLoc = locations.find((l) => l.locationType === 'SPARE_PART' || l.locationCode?.includes('LK'));
      setReturnLocationId(defaultLoc?.locationId ? String(defaultLoc.locationId) : '');
      setReturnNotes('Đã nhập lại kho các linh kiện xuất thừa sau sửa chữa tận nơi');
    }
  }, [isOpen, locations]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const loc = locations.find((l) => String(l.locationId) === String(returnLocationId));
    onSubmit({
      returnLocationId: returnLocationId ? Number(returnLocationId) : null,
      returnLocationName: loc ? (loc.locationName || loc.locationCode) : 'Kho phụ tùng',
      returnNotes: returnNotes.trim(),
      surplusParts
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <RotateCcw size={20} /> Xác nhận hoàn trả linh kiện thừa vào kho
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint" style={{ background: '#fef3c7', border: '1px solid #fde68a', color: '#92400e', padding: '10px 14px', borderRadius: '8px' }}>
              Xác nhận Kỹ thuật viên đã mang các linh kiện xuất thừa về kho và nhập trả lại an toàn vào vị trí kho phụ tùng.
            </p>

            <div style={{ margin: '14px 0' }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: '#334155', display: 'block', marginBottom: '6px' }}>
                Danh sách linh kiện thừa cần hoàn trả ({surplusParts.length}):
              </label>
              <table className="parts-mini-table">
                <thead>
                  <tr>
                    <th>Tên linh kiện</th>
                    <th>Mã LK</th>
                    <th style={{ textAlign: 'center' }}>SL hoàn kho</th>
                  </tr>
                </thead>
                <tbody>
                  {surplusParts.map((p, idx) => (
                    <tr key={idx}>
                      <td><strong>{p.partName}</strong></td>
                      <td>{p.partCode || '—'}</td>
                      <td style={{ textAlign: 'center' }}>
                        <strong style={{ color: '#dc2626', fontSize: '14px' }}>{p.surplusQuantity} cái</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="dispatch-form-group">
              <label>Vị trí nhận hoàn vào kho</label>
              <select value={returnLocationId} onChange={(e) => setReturnLocationId(e.target.value)}>
                <option value="">Vị trí kho phụ tùng mặc định</option>
                {locations.filter((l) => l.isActive !== false).map((l) => (
                  <option key={l.locationId} value={l.locationId}>
                    {l.locationName || l.locationCode}
                  </option>
                ))}
              </select>
            </div>

            <div className="dispatch-form-group">
              <label>Ghi chú hoàn trả</label>
              <input
                type="text"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
                placeholder="Ghi chú xác nhận hoàn trả..."
              />
            </div>
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="dispatch-btn warning" style={{ background: '#d97706', minHeight: '38px', padding: '0 16px', color: '#fff' }}>
              <RotateCcw size={16} /> Xác nhận đã hoàn trả vào kho
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 4. Modal Owner duyệt báo cáo: chốt linh kiện và tạo phiếu xuất LK, hoặc duyệt hoàn hàng và chuyển Chờ thanh lý
function OwnerReviewRepairModal({ isOpen, onClose, onApproveRepaired, onApproveUnrepairable, onSiteRepair, order, locations }) {
  const [returnLocation, setReturnLocation] = useState('');
  const [refund, setRefund] = useState(false);
  const [editedParts, setEditedParts] = useState([]);

  useEffect(() => {
    if (isOpen) {
      setEditedParts(onSiteRepair?.parts || []);
      setReturnLocation('');
      setRefund(['Deposit', 'Paid'].includes(order.paymentStatus));
    }
  }, [isOpen, onSiteRepair, order.paymentStatus]);

  if (!isOpen) return null;

  const isRepaired = onSiteRepair?.repairResult === 'Repaired';

  const handlePartQtyChange = (idx, qty) => {
    const updated = [...editedParts];
    updated[idx].quantity = Math.max(1, Number(qty) || 1);
    setEditedParts(updated);
  };

  const handleRemovePart = (idx) => {
    setEditedParts(editedParts.filter((_, i) => i !== idx));
  };

  const handleConfirmRepaired = () => {
    onApproveRepaired(editedParts);
  };

  const handleConfirmUnrepairable = () => {
    onApproveUnrepairable(returnLocation ? Number(returnLocation) : null, refund);
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <ShieldAlert size={20} /> Owner duyệt báo cáo sửa chữa tận nơi
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="dispatch-modal-body">
          <div className="report-summary-box">
            <div className="summary-item">
              <small>Nhân viên báo cáo:</small>
              <strong>{onSiteRepair?.staffName || 'Repair Technician'}</strong>
            </div>
            <div className="summary-item">
              <small>Thời gian báo cáo:</small>
              <strong>{businessDate(onSiteRepair?.reportedAt, true)}</strong>
            </div>
            <div className="summary-item">
              <small>Kết quả kỹ thuật:</small>
              <span className={`status-badge-pill ${isRepaired ? 'success' : 'danger'}`}>
                {isRepaired ? 'Đã sửa chữa' : 'Không thể sửa chữa'}
              </span>
            </div>
          </div>

          {isRepaired ? (
            <div className="owner-repaired-flow">
              <div className="owner-alert-info">
                <CheckCircle2 size={18} />
                <div>
                  <strong>Xác nhận kết quả: Đã sửa chữa</strong>
                  <p>
                    Owner chốt danh sách linh kiện sử dụng bên dưới. Khi duyệt:
                    <br />
                    1. Hệ thống sẽ <strong>tự động tạo phiếu xuất linh kiện (mã XK-LK-DSP-{order.outboundOrderId})</strong> tương ứng trong Quản lý Xuất Kho.
                    <br />
                    2. Đơn hàng hoàn tất và chuyển sang trạng thái <strong>Đã giao</strong> vì khách hàng tiếp tục sử dụng nhạc cụ.
                  </p>
                </div>
              </div>

              <h4>Chốt danh sách linh kiện xuất kho</h4>
              {editedParts.length === 0 ? (
                <p className="no-parts-note">Không sử dụng linh kiện mới (chỉ cân chỉnh cơ cấu tại chỗ).</p>
              ) : (
                <table className="parts-mini-table">
                  <thead>
                    <tr>
                      <th>Linh kiện</th>
                      <th>Mã LK</th>
                      <th>Số lượng chốt</th>
                      <th>Ghi chú</th>
                      <th>Xóa</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editedParts.map((p, idx) => (
                      <tr key={idx}>
                        <td><strong>{p.partName}</strong></td>
                        <td>{p.partCode || '—'}</td>
                        <td>
                          <input
                            type="number"
                            min="1"
                            style={{ width: '70px', padding: '4px 8px' }}
                            value={p.quantity}
                            onChange={(e) => handlePartQtyChange(idx, e.target.value)}
                          />
                        </td>
                        <td>{p.note || '—'}</td>
                        <td>
                          <button type="button" className="btn-icon-danger" onClick={() => handleRemovePart(idx)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {onSiteRepair?.reportNotes && (
                <div className="dispatch-form-group">
                  <label>Ghi chú của KTV:</label>
                  <p className="ktv-note-text">{onSiteRepair.reportNotes}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="owner-unrepairable-flow">
              <div className="owner-alert-danger">
                <AlertTriangle size={18} />
                <div>
                  <strong>Xác nhận kết quả: Không thể sửa chữa</strong>
                  <p>
                    Kỹ thuật viên xác nhận đàn không thể khắc phục tại chỗ.
                    <br />
                    Lý do: <em>"{onSiteRepair?.unrepairableReason || 'Không thể sửa chữa tận nơi'}"</em>
                  </p>
                  <p>
                    Khi Owner duyệt:
                    <br />
                    1. Đơn hàng chuyển sang <strong>Hoàn hàng (Returned)</strong> và tạo phiếu nhập hoàn kho.
                    <br />
                    2. Toàn bộ sản phẩm được chuyển sang <strong>Condition: Không thể sửa chữa (Unrepairable)</strong> và <strong>Status: Chờ thanh lý (PendingDisposal)</strong>.
                  </p>
                </div>
              </div>

              <div className="dispatch-form-group">
                <label>Vị trí nhận hoàn hàng trong kho</label>
                <select value={returnLocation} onChange={(e) => setReturnLocation(e.target.value)}>
                  <option value="">Trả về vị trí kho ban đầu</option>
                  {locations.filter((l) => l.isActive !== false).map((l) => (
                    <option key={l.locationId} value={l.locationId}>
                      {l.locationName || l.locationCode}
                    </option>
                  ))}
                </select>
              </div>

              {['Deposit', 'Paid'].includes(order.paymentStatus) && (
                <label className="dispatch-check">
                  <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
                  Đã hoàn tiền cho khách hàng (chuyển sang Đã hoàn tiền)
                </label>
              )}
            </div>
          )}
        </div>
        <div className="dispatch-modal-footer">
          <button type="button" className="btn-secondary" onClick={onClose}>Đóng</button>
          {isRepaired ? (
            <button type="button" className="btn-primary" onClick={handleConfirmRepaired}>
              <CheckCircle2 size={16} /> Duyệt chốt linh kiện & Tạo phiếu xuất (Đã giao)
            </button>
          ) : (
            <button type="button" className="btn-danger" onClick={handleConfirmUnrepairable}>
              <AlertTriangle size={16} /> Duyệt hoàn hàng & Chuyển Chờ thanh lý
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// 5. Card Đơn đang xuất
function DispatchOrderCard({ order, handover, locations, technicianUsers, warehouseStaffUsers, spareParts, canManagePayment, userRole, currentUser, onUpdate }) {
  const effectiveTechnicians = technicianUsers || warehouseStaffUsers || [];
  const [payment, setPayment] = useState(order.paymentStatus);
  const [deposit, setDeposit] = useState(String(order.depositAmount || ''));
  const [paymentConfirmedLocally, setPaymentConfirmedLocally] = useState(Boolean(order.paymentConfirmed));

  // Modals state
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [showCustomerReceivedModal, setShowCustomerReceivedModal] = useState(false);
  const [showAssignRepairModal, setShowAssignRepairModal] = useState(false);
  const [showDirectReturnModal, setShowDirectReturnModal] = useState(false);
  const [showAssignInspectionModal, setShowAssignInspectionModal] = useState(false);
  const [showInspectionReportModal, setShowInspectionReportModal] = useState(false);
  const [showOwnerReviewModal, setShowOwnerReviewModal] = useState(false);

  useEffect(() => {
    setPayment(order.paymentStatus);
    setDeposit(String(order.depositAmount || ''));
    if (order.paymentConfirmed) setPaymentConfirmedLocally(true);
  }, [order.paymentStatus, order.depositAmount, order.paymentConfirmed]);

  const refundable = ['Deposit', 'Paid'].includes(order.paymentStatus);
  const canReturn = order.items.some((i) => i.canReturn);
  const accessories = Array.isArray(order.accessories) ? order.accessories : [];
  const accessoryQuantity = accessories.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  // Parse Saved Delivery Info
  const savedDeliveryInfo = useMemo(() => {
    if (!order.deliveryInfo) return null;
    try {
      return typeof order.deliveryInfo === 'string' ? JSON.parse(order.deliveryInfo) : order.deliveryInfo;
    } catch {
      return null;
    }
  }, [order.deliveryInfo]);

  // Combined Delivery Info: tự động điền từ Biên bản bàn giao nếu chưa nhập hoặc còn trống
  const deliveryInfo = useMemo(() => {
    const fromHandover = handover || order.handoverInfo;
    if (savedDeliveryInfo && (savedDeliveryInfo.recipientName || savedDeliveryInfo.recipientAddress)) {
      return {
        ...savedDeliveryInfo,
        handoverCode: savedDeliveryInfo.handoverCode || fromHandover?.handoverCode
      };
    }
    if (fromHandover) {
      return {
        carrierName: savedDeliveryInfo?.carrierName || 'Nhân viên giao nhận',
        recipientName: fromHandover.customerName || '',
        recipientPhone: fromHandover.customerPhone || '',
        recipientAddress: fromHandover.deliveryAddress || '',
        taxOrCccd: savedDeliveryInfo?.taxOrCccd || '',
        companyName: savedDeliveryInfo?.companyName || '',
        recipientEmail: savedDeliveryInfo?.recipientEmail || '',
        deliveryNotes: fromHandover.notes || savedDeliveryInfo?.deliveryNotes || '',
        isAutoFilledFromHandover: true,
        handoverCode: fromHandover.handoverCode
      };
    }
    return savedDeliveryInfo;
  }, [savedDeliveryInfo, handover, order.handoverInfo]);
  const customerHasReceived = Boolean(deliveryInfo?.customerReceivedAt);

  // Parse Direct Return
  const directReturn = useMemo(() => {
    let res = null;
    if (order.directReturn) {
      try {
        res = typeof order.directReturn === 'string' ? JSON.parse(order.directReturn) : order.directReturn;
      } catch {
        res = null;
      }
    }
    if (!res) {
      const saved = localStorage.getItem(`pb_dispatch_return_${order.dispatchOrderId}`);
      if (saved) {
        try { res = JSON.parse(saved); } catch {}
      }
    }
    return res;
  }, [order.directReturn, order.dispatchOrderId]);

  useEffect(() => {
    if (directReturn) {
      try {
        localStorage.setItem(`pb_dispatch_return_${order.dispatchOrderId}`, JSON.stringify(directReturn));
      } catch {}
    }
  }, [directReturn, order.dispatchOrderId]);

  // Parse On-Site Repair
  const onSiteRepair = useMemo(() => {
    let res = null;
    if (order.onSiteRepair) {
      try {
        res = typeof order.onSiteRepair === 'string' ? JSON.parse(order.onSiteRepair) : order.onSiteRepair;
      } catch {
        res = null;
      }
    }
    if (!res) {
      const saved = localStorage.getItem(`pb_dispatch_repair_${order.dispatchOrderId}`);
      if (saved) {
        try { res = JSON.parse(saved); } catch {}
      }
    }
    return res;
  }, [order.onSiteRepair, order.dispatchOrderId]);

  // Synchronize local mirror
  useEffect(() => {
    if (onSiteRepair) {
      try {
        localStorage.setItem(`pb_dispatch_repair_${order.dispatchOrderId}`, JSON.stringify(onSiteRepair));
      } catch {}
    }
  }, [onSiteRepair, order.dispatchOrderId]);

  // Kiểm tra đơn hàng có đang trong quá trình sửa chữa tận nơi hay không
  const isRepairInProgress = Boolean(
    onSiteRepair &&
    onSiteRepair.status !== 'Cancelled' &&
    (
      ['Assigned', 'MaterialsIssued', 'Reported', 'InProgress'].includes(onSiteRepair.status) ||
      (onSiteRepair.hasSurplusParts && !onSiteRepair.sparePartsReturned)
    )
  );

  // Kiểm tra đơn hàng có đang trong flow hoàn hàng trực tiếp hay không
  const isReturnInProgress = Boolean(
    directReturn &&
    ['ReturnRequested', 'ArrivedAtWarehouse', 'InspectionAssigned'].includes(directReturn.status)
  );

  // Kiểm tra xem kỹ thuật viên đã báo cáo sửa chữa thành công chưa
  const isRepairedSuccessfully = onSiteRepair?.repairResult === 'Repaired';

  // Quyền hạn
  const canAssignRepair = ['BUSINESS_OWNER', 'OWNER', 'SALE_STAFF', 'SALE', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);
  const canReportRepair = ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'WAREHOUSE_STAFF', 'STAFF', 'BUSINESS_OWNER', 'OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);
  const canReviewRepair = ['BUSINESS_OWNER', 'OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);
  const canAssignReturnInspection = ['BUSINESS_OWNER', 'OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);

  // Handlers
  const handleDeliverySubmit = (confirmedDeliveryInfo) => {
    onUpdate(order, {
      status: 'Delivering',
      deliveryInfo: JSON.stringify(confirmedDeliveryInfo)
    });
    setShowDeliveryModal(false);
  };

  const handleAssignRepairSubmit = (repairData) => {
    onUpdate(order, {
      onSiteRepair: JSON.stringify(repairData)
    });
    setShowAssignRepairModal(false);
  };

  const handleDirectReturnSubmit = (data) => {
    const nextDirectReturn = {
      status: 'ReturnRequested',
      reason: data.reason,
      refund: data.refund,
      requestedAt: new Date().toISOString(),
      requestedBy: currentUser?.fullName || currentUser?.username || 'Sale Staff',
      requestedByUserId: currentUser?.userId,
      requestedByRole: userRole
    };
    onUpdate(order, {
      status: 'Returning',
      directReturn: JSON.stringify(nextDirectReturn),
      onSiteRepair: JSON.stringify({
        status: 'Cancelled',
        reason: data.reason,
        notes: `Khách hàng từ chối tiếp nhận sửa chữa — Hoàn hàng trực tiếp (${data.reason})`,
        cancelledAt: new Date().toISOString()
      })
    });
    setShowDirectReturnModal(false);
  };

  const handleMarkArrivedAtWarehouse = () => {
    const updated = {
      ...directReturn,
      status: 'ArrivedAtWarehouse',
      arrivedAt: new Date().toISOString(),
      arrivedBy: currentUser?.fullName || currentUser?.username || 'Sale Staff',
      arrivedByUserId: currentUser?.userId
    };
    onUpdate(order, {
      directReturn: JSON.stringify(updated)
    });
  };

  const handleAssignInspectionSubmit = (assignData) => {
    const updated = {
      ...directReturn,
      status: 'InspectionAssigned',
      technicianId: assignData.technicianId,
      technicianName: assignData.technicianName,
      instructions: assignData.instructions,
      assignedAt: new Date().toISOString(),
      assignedBy: currentUser?.fullName || 'Owner'
    };
    onUpdate(order, {
      directReturn: JSON.stringify(updated)
    });
    setShowAssignInspectionModal(false);
  };

  const handleInspectionReportSubmit = (reportData) => {
    const isMatched = reportData.isProductMatched;
    const isRep = reportData.isRepairable;
    const updated = {
      ...directReturn,
      status: isMatched ? 'Completed' : 'Rejected',
      isProductMatched: isMatched,
      isRepairable: isRep,
      returnLocationId: reportData.returnLocationId,
      notes: reportData.notes,
      priorRepairCost: reportData.priorRepairCost,
      newPurchasePrice: reportData.newPurchasePrice,
      inspectedAt: new Date().toISOString(),
      inspectedBy: currentUser?.fullName || directReturn?.technicianName || 'Kỹ thuật viên'
    };

    onUpdate(order, {
      status: 'Returned',
      returnLocationId: reportData.returnLocationId,
      returnCondition: isMatched && isRep ? 'Used' : 'Unrepairable',
      paymentStatus: (isMatched && reportData.refund) ? 'Refunded' : order.paymentStatus,
      directReturn: JSON.stringify(updated)
    });
    setShowInspectionReportModal(false);
  };

  const handleStaffReportSubmit = (reportedData) => {
    onUpdate(order, {
      onSiteRepair: JSON.stringify(reportedData)
    });
    setShowStaffReportModal(false);
  };

  const handleOwnerApproveRepaired = (finalParts) => {
    const pickingSlip = repairOutboundService.createDispatchRepairOutbound({
      dispatchOrderId: order.dispatchOrderId,
      outboundOrderId: order.outboundOrderId,
      orderCode: order.orderCode,
      instrument: order.items[0],
      staffId: onSiteRepair.staffId,
      staffName: onSiteRepair.staffName,
      approvedBy: currentUser?.fullName || 'Owner',
      parts: finalParts,
      remarks: `Xuất linh kiện sửa chữa tận nơi cho khách (Đơn xuất ${order.orderCode || order.outboundOrderId})`
    });

    const updatedOnSite = {
      ...onSiteRepair,
      status: 'Approved',
      repairResult: 'Repaired',
      parts: finalParts,
      pickingSlipCode: pickingSlip.orderCode,
      reviewedAt: new Date().toISOString(),
      reviewedBy: currentUser?.fullName || 'Owner'
    };

    onUpdate(order, {
      status: 'Delivered',
      onSiteRepair: JSON.stringify(updatedOnSite)
    });
    setShowOwnerReviewModal(false);
  };

  const handleOwnerApproveUnrepairable = (selectedReturnLocationId, isRefund) => {
    const updatedOnSite = {
      ...onSiteRepair,
      status: 'Approved',
      repairResult: 'Unrepairable',
      reviewedAt: new Date().toISOString(),
      reviewedBy: currentUser?.fullName || 'Owner'
    };

    onUpdate(order, {
      status: 'Returned',
      returnCondition: 'Unrepairable',
      returnStatus: 'PendingDisposal',
      ...(selectedReturnLocationId ? { returnLocationId: selectedReturnLocationId } : {}),
      ...(isRefund ? { paymentStatus: 'Refunded' } : {}),
      onSiteRepair: JSON.stringify(updatedOnSite)
    });
    setShowOwnerReviewModal(false);
  };

  return (
    <article className="dispatch-card">
      <div className="dispatch-card-header">
        <div className="dispatch-card-title-group">
          <div className="dispatch-code-badge">
            <Truck size={16} />
            <span>{order.dispatchCode}</span>
          </div>
          <Link
            to={`/outbound-orders/${order.outboundOrderId}`}
            className="dispatch-outbound-link"
            title="Xem chi tiết phiếu xuất kho"
          >
            <FileText size={14} />
            <span>Phiếu xuất {order.orderCode}</span>
          </Link>
          <span className="dispatch-created-time">
            <Clock size={13} />
            Tạo lúc {businessDate(order.createdAt, true)}
          </span>
        </div>
        <div className="dispatch-status-badges">
          {directReturn && directReturn.status && directReturn.status !== 'Cancelled' ? (
            <span className={`dispatch-badge return-${directReturn.status.toLowerCase()}`}>
              <span className="badge-dot" />
              {directReturn.status === 'ReturnRequested' && 'Đang chuyển hoàn'}
              {directReturn.status === 'ArrivedAtWarehouse' && 'Hàng hoàn đã về kho'}
              {directReturn.status === 'InspectionAssigned' && 'Chờ KTV kiểm tra hoàn'}
              {directReturn.status === 'Completed' && 'Đã hoàn hàng'}
              {directReturn.status === 'Rejected' && 'Từ chối hoàn hàng'}
            </span>
          ) : (
            <span className={`dispatch-badge ${order.status}`}>
              <span className="badge-dot" />
              {deliveryLabels[order.status] || order.status}
            </span>
          )}
          <span className={`dispatch-badge payment-${order.paymentStatus}`}>
            <CreditCard size={13} />
            {paymentLabels[order.paymentStatus]}
          </span>
        </div>
      </div>

      <div className="dispatch-metrics-strip">
        <div className="metric-col">
          <span className="metric-label">Trạng thái phiếu xuất</span>
          <span className="metric-value">
            <Package size={14} />
            <b>{outboundLabels[order.outboundStatus] || order.outboundStatus}</b>
          </span>
        </div>
        <div className="metric-col">
          <span className="metric-label">Số lượng sản phẩm</span>
          <span className="metric-value">
            <b>{order.items.length}</b> đàn · <b>{accessoryQuantity}</b> phụ kiện
          </span>
        </div>
        <div className="metric-col">
          <span className="metric-label">Tiền cọc</span>
          <span className="metric-value deposit">
            <b>{order.depositAmount > 0 ? money(order.depositAmount) : '—'}</b>
          </span>
        </div>
      </div>

      {/* Thông tin người giao hàng & người nhận */}
      {deliveryInfo && (
        <div className="dispatch-delivery-card">
          <div className="delivery-card-header">
            <div className="delivery-carrier-info">
              <div className="carrier-icon-wrap">
                <Truck size={16} />
              </div>
              <div>
                <span className="carrier-label">Người / Đơn vị giao hàng</span>
                <strong className="carrier-name">{deliveryInfo.carrierName || 'Nhân viên giao nhận'}</strong>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {deliveryInfo.isAutoFilledFromHandover && (
                <span className="delivery-autofill-pill" title="Thông tin người nhận được tự động điền từ Biên bản bàn giao">
                  <Sparkles size={12} /> Bàn giao #{deliveryInfo.handoverCode}
                </span>
              )}
              <button
                type="button"
                className="delivery-edit-btn"
                disabled={order.status !== 'PendingDispatch'}
                title={order.status !== 'PendingDispatch' ? 'Thông tin giao hàng đã được chốt khi tạo đơn xuất' : 'Sửa thông tin giao hàng'}
                onClick={() => setShowDeliveryModal(true)}
              >
                <Edit3 size={14} /> Sửa thông tin giao hàng
              </button>
            </div>
          </div>
          <div className="delivery-recipient-grid">
            <div className="recipient-info-item">
              <div className="item-icon-col"><User size={15} /></div>
              <div className="item-text-col">
                <small>Họ tên người mua</small>
                <strong>{deliveryInfo.recipientName || 'Chưa cập nhật'}</strong>
              </div>
            </div>
            <div className="recipient-info-item">
              <div className="item-icon-col"><Phone size={15} /></div>
              <div className="item-text-col">
                <small>Số điện thoại</small>
                <strong>{deliveryInfo.recipientPhone || 'Chưa cập nhật'}</strong>
              </div>
            </div>
            <div className="recipient-info-item full-width">
              <div className="item-icon-col"><MapPin size={15} /></div>
              <div className="item-text-col">
                <small>Địa chỉ giao hàng</small>
                <span>{deliveryInfo.recipientAddress || 'Chưa cập nhật'}</span>
              </div>
            </div>
            {(deliveryInfo.taxOrCccd || deliveryInfo.companyName || deliveryInfo.recipientEmail || deliveryInfo.deliveryNotes) && (
              <div className="delivery-extra-strip">
                {deliveryInfo.taxOrCccd && (
                  <span className="extra-item">
                    <Building size={13} /> MST/CCCD: <b>{deliveryInfo.taxOrCccd}</b>
                  </span>
                )}
                {deliveryInfo.companyName && (
                  <span className="extra-item">
                    <Building size={13} /> Đơn vị: <b>{deliveryInfo.companyName}</b>
                  </span>
                )}
                {deliveryInfo.recipientEmail && (
                  <span className="extra-item">
                    <Mail size={13} /> Email: <b>{deliveryInfo.recipientEmail}</b>
                  </span>
                )}
                {deliveryInfo.deliveryNotes && (
                  <span className="extra-item notes">
                    <FileText size={13} /> Ghi chú: <em>{deliveryInfo.deliveryNotes}</em>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Banner Sửa chữa tận nơi của Repair Technician */}
      {onSiteRepair && (
        <div className={`dispatch-repair-banner repair-status-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'unrepairable' : ''}`}>
          <div className="repair-banner-header">
            <div className="repair-banner-title">
              <div className="repair-title-icon">
                <Wrench size={18} />
              </div>
              <div className="repair-title-text">
                <strong>Sửa chữa tận nơi cho khách</strong>
                <span className="repair-staff-sub">
                  Kỹ thuật viên: <b>{onSiteRepair.staffName || 'Repair Technician'}</b>
                  {onSiteRepair.deadline && <span> · Hạn xử lý: <b>{onSiteRepair.deadline}</b></span>}
                </span>
              </div>
            </div>
            <span className={`repair-status-pill tag-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'tag-unrepairable' : ''}`}>
              {onSiteRepair.status === 'Assigned' && 'Chờ xuất LK mang theo'}
              {onSiteRepair.status === 'MaterialsIssued' && 'Đã xuất LK (Đang sửa tận nơi)'}
              {onSiteRepair.status === 'Reported' && 'Đã có báo cáo'}
              {onSiteRepair.status === 'Approved' && (onSiteRepair.repairResult === 'Repaired' ? 'Đã sửa chữa (Đã duyệt)' : 'Không thể sửa (Đã duyệt)')}
            </span>
          </div>
          <div className="repair-banner-body">
            {onSiteRepair.issueDescription && (
              <div className="repair-issue-box">
                <small>Sự cố / Yêu cầu của khách:</small>
                <p>"{onSiteRepair.issueDescription}"</p>
              </div>
            )}

            {onSiteRepair.status === 'MaterialsIssued' && (
              <div style={{ background: '#eff6ff', padding: '10px 14px', borderRadius: '8px', border: '1px solid #bfdbfe', margin: '8px 0' }}>
                <div style={{ fontSize: '13px', color: '#1e40af', fontWeight: 600 }}>
                  📦 Phiếu xuất linh kiện: <strong>{onSiteRepair.pickingSlipCode}</strong> (Tự động duyệt)
                </div>
                <div style={{ fontSize: '12px', color: '#3b82f6', marginTop: '4px' }}>
                  Kỹ thuật viên đã xuất {onSiteRepair.issuedParts?.length || 0} loại linh kiện mang theo. Đang tiến hành kiểm tra & sửa chữa tại nhà khách.
                </div>
              </div>
            )}

            {onSiteRepair.status === 'Approved' && (
              <div className="repair-approved-summary">
                <p>
                  Kết quả sửa chữa: <strong style={{ color: onSiteRepair.repairResult === 'Repaired' ? '#059669' : '#dc2626' }}>
                    {onSiteRepair.repairResult === 'Repaired' ? 'Đã sửa chữa thành công (Tự động duyệt)' : 'Không thể sửa chữa (Đã duyệt thu hồi)'}
                  </strong>
                  {onSiteRepair.approvedAt && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#64748b' }}>({businessDate(onSiteRepair.approvedAt, true)})</span>}
                </p>

                {onSiteRepair.parts?.length > 0 && (
                  <div style={{ marginTop: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Linh kiện sử dụng:</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                      {onSiteRepair.parts.map((p, idx) => (
                        <span key={idx} className="part-chip">
                          <b>{p.partName}</b> (Dùng: {p.usedQuantity}/{p.issuedQuantity || p.quantity})
                          {p.surplusQuantity > 0 && <span style={{ color: '#b45309', fontWeight: 700 }}> · Thừa {p.surplusQuantity}</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {onSiteRepair.hasSurplusParts && (
                  <div style={{ marginTop: '10px', padding: '8px 12px', borderRadius: '6px', background: onSiteRepair.sparePartsReturned ? '#f0fdf4' : '#fffbeb', border: onSiteRepair.sparePartsReturned ? '1px solid #bbf7d0' : '1px solid #fde68a' }}>
                    {onSiteRepair.sparePartsReturned ? (
                      <span style={{ color: '#15803d', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle2 size={14} /> Đã hoàn trả linh kiện thừa vào kho lúc {businessDate(onSiteRepair.partsReturnedAt, true)} bởi {onSiteRepair.partsReturnedBy}
                      </span>
                    ) : (
                      <span style={{ color: '#b45309', fontSize: '12px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <AlertTriangle size={14} /> Có linh kiện thừa chưa hoàn trả lại kho phụ tùng
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action buttons cho On-site repair */}
          {(order.status === 'Delivering' || order.status === 'Returning') && (
            <div className="repair-banner-actions">
              {onSiteRepair.status === 'Assigned' && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '13px', color: '#1e40af' }}>
                    Kỹ thuật viên <strong>{onSiteRepair.staffName}</strong> đang nhận nhiệm vụ. Báo cáo kết quả kiểm tra/sửa chữa sẽ được thực hiện trong màn hình <strong>Nhiệm vụ sửa chữa</strong>.
                  </span>
                  <Link
                    to={`/staff/repair-tasks?type=onsite&id=${order.dispatchOrderId}`}
                    className="dispatch-action-btn secondary"
                    style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Wrench size={14} /> Đi tới Nhiệm vụ sửa chữa
                  </Link>
                </div>
              )}
              {onSiteRepair.status === 'Reported' && canReviewRepair && (
                <button
                  type="button"
                  className="dispatch-action-btn warning"
                  onClick={() => setShowOwnerReviewModal(true)}
                >
                  <ShieldAlert size={15} /> Owner duyệt báo cáo sửa chữa
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Banner Quy trình Hoàn hàng trực tiếp */}
      {directReturn && (
        <div className={`dispatch-repair-banner return-status-${directReturn.status?.toLowerCase()} ${directReturn.status === 'Rejected' || (!directReturn.isRepairable && directReturn.status === 'Completed') ? 'unrepairable' : ''}`}>
          <div className="repair-banner-header">
            <div className="repair-banner-title">
              <div className="repair-title-icon" style={{ background: directReturn.status === 'Rejected' ? '#fef2f2' : '#eff6ff', color: directReturn.status === 'Rejected' ? '#dc2626' : '#2563eb' }}>
                <RotateCcw size={18} />
              </div>
              <div className="repair-title-text">
                <strong>Quy trình hoàn hàng trực tiếp</strong>
                <span className="repair-staff-sub">
                  Yêu cầu bởi: <b>{directReturn.requestedBy || 'Sale Staff'}</b>
                  {directReturn.requestedAt && <span> · Lúc: <b>{businessDate(directReturn.requestedAt, true)}</b></span>}
                </span>
              </div>
            </div>
            <span className={`repair-status-pill ${
              directReturn.status === 'ReturnRequested' ? 'tag-assigned' :
              directReturn.status === 'ArrivedAtWarehouse' ? 'tag-materialsissued' :
              directReturn.status === 'InspectionAssigned' ? 'tag-reported' :
              directReturn.status === 'Completed' ? (directReturn.isRepairable ? 'tag-approved' : 'tag-unrepairable') :
              'tag-unrepairable'
            }`}>
              {directReturn.status === 'ReturnRequested' && 'Đang chuyển hoàn về kho'}
              {directReturn.status === 'ArrivedAtWarehouse' && 'Hàng đã về kho (Chờ phân công KTV)'}
              {directReturn.status === 'InspectionAssigned' && 'Đã phân công KTV kiểm tra'}
              {directReturn.status === 'Completed' && (directReturn.isRepairable ? 'Đã hoàn hàng (Đàn có thể sửa)' : 'Đã hoàn hàng (Chuyển thanh lý)')}
              {directReturn.status === 'Rejected' && 'Từ chối hoàn hàng (Không đúng sản phẩm)'}
            </span>
          </div>

          <div className="repair-banner-body">
            {directReturn.reason && (
              <div className="repair-issue-box">
                <small>Lý do khách hàng yêu cầu hoàn:</small>
                <p>"{directReturn.reason}"</p>
              </div>
            )}

            {directReturn.arrivedAt && (
              <div style={{ fontSize: '13px', color: '#166534', background: '#f0fdf4', padding: '8px 12px', borderRadius: '6px', border: '1px solid #bbf7d0', margin: '8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} />
                <span>Đơn hoàn đã về đến kho lúc <strong>{businessDate(directReturn.arrivedAt, true)}</strong> (Xác nhận bởi: <strong>{directReturn.arrivedBy}</strong>)</span>
              </div>
            )}

            {directReturn.technicianName && (
              <div style={{ fontSize: '13px', color: '#1e40af', background: '#eff6ff', padding: '8px 12px', borderRadius: '6px', border: '1px solid #bfdbfe', margin: '8px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Wrench size={16} />
                <span>Kỹ thuật viên phụ trách kiểm tra: <strong>{directReturn.technicianName}</strong></span>
              </div>
            )}

            {directReturn.status === 'Completed' && (
              <div className="repair-approved-summary">
                <p>
                  Kết quả kiểm tra: <strong style={{ color: directReturn.isRepairable ? '#059669' : '#b45309' }}>
                    {directReturn.isRepairable ? 'Đúng sản phẩm gửi đi & Có thể sửa chữa (Đã cất kho)' : 'Đúng sản phẩm gửi đi & Không thể sửa (Đã chuyển khu vực thanh lý)'}
                  </strong>
                </p>
                {directReturn.isRepairable && (
                  <div style={{ marginTop: '8px', padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Giá nhập mới được tính theo quy định:</div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                      {money(order.items[0]?.purchasePrice)} (Giá nhập) + {money(directReturn.priorRepairCost)} (Giá sửa trước) = <span style={{ color: '#059669' }}>{money(directReturn.newPurchasePrice)}</span>
                    </div>
                  </div>
                )}
                {directReturn.notes && (
                  <div style={{ fontSize: '12px', color: '#475569', marginTop: '6px' }}>
                    Ghi chú KTV: <em>{directReturn.notes}</em>
                  </div>
                )}
              </div>
            )}

            {directReturn.status === 'Rejected' && (
              <div style={{ background: '#fef2f2', border: '1px solid #fee2e2', padding: '10px 14px', borderRadius: '8px', color: '#991b1b', margin: '8px 0' }}>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <AlertTriangle size={16} /> Từ chối hoàn hàng: Không đúng sản phẩm gửi đi
                </div>
                <div style={{ fontSize: '12px', marginTop: '4px' }}>
                  Đàn nhận về không khớp thông tin hoặc serial. Sản phẩm đã được chuyển vào khu vực thanh lý và không hoàn tiền.
                </div>
                {directReturn.notes && (
                  <div style={{ fontSize: '12px', marginTop: '4px' }}>
                    Ghi chú: <em>{directReturn.notes}</em>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="repair-banner-actions">
            {directReturn.status === 'ReturnRequested' && (
              <button
                type="button"
                className="dispatch-action-btn primary"
                onClick={handleMarkArrivedAtWarehouse}
              >
                <PackageCheck size={15} /> Đơn hoàn đã về đến kho
              </button>
            )}

            {directReturn.status === 'ArrivedAtWarehouse' && canAssignReturnInspection && (
              <button
                type="button"
                className="dispatch-action-btn primary"
                onClick={() => setShowAssignInspectionModal(true)}
              >
                <UserCheck size={15} /> Phân công Kỹ thuật viên kiểm tra
              </button>
            )}

            {directReturn.status === 'ArrivedAtWarehouse' && !canAssignReturnInspection && (
              <span style={{ fontSize: '13px', color: '#64748b', fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Clock size={15} /> Chờ Owner / Quản lý phân công Kỹ thuật viên kiểm tra
              </span>
            )}

            {directReturn.status === 'InspectionAssigned' && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', color: '#1e40af' }}>
                  Kỹ thuật viên <strong>{directReturn.technicianName}</strong> đang nhận nhiệm vụ kiểm tra sản phẩm hoàn tại kho. Báo cáo kết quả kiểm tra được thực hiện tại màn hình <strong>Nhiệm vụ tại xưởng</strong>.
                </span>
                <Link
                  to={`/staff/repair-tasks?type=workshop&tab=return_inspection&id=${order.dispatchOrderId}`}
                  className="dispatch-action-btn secondary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <Wrench size={14} /> Đi tới Nhiệm vụ tại xưởng
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Danh sách sản phẩm trong đơn */}
      <details className="dispatch-items-details">
        <summary>
          <div className="summary-left">
            <span className="summary-title">Danh sách sản phẩm</span>
            <span className="summary-count-chip">{order.items.length} đàn · {accessoryQuantity} phụ kiện</span>
          </div>
          <span className="summary-toggle-icon">
            <ChevronDown size={18} />
          </span>
        </summary>
        <div className="dispatch-table-container">
          <table className="dispatch-table">
            <thead>
              <tr>
                <th>Mã / Serial</th>
                <th>Sản phẩm</th>
                <th>Tình trạng khi xuất</th>
                <th>Trạng thái hiện tại</th>
                <th>Hoàn hàng</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.outboundOrderItemId}>
                  <td><span className="serial-badge">{i.serialNumber || 'Chưa có serial'}</span></td>
                  <td><span className="brand-model-text"><strong>{i.brandName}</strong> · {i.modelName}</span></td>
                  <td><span className="table-condition-pill">{conditionLabel(i.condition)}</span></td>
                  <td><span className="table-status-pill">{inventoryStatusLabel(i.instrumentStatus)}</span></td>
                  <td>
                    {order.status === 'Delivered' ? (
                      <span className="return-eligible-tag false">Không hoàn</span>
                    ) : i.canReturn ? (
                      <span className="return-eligible-tag true">Được nhận hoàn</span>
                    ) : (
                      <span className="return-eligible-tag false">Hàng thanh lý — không hoàn</span>
                    )}
                  </td>
                </tr>
              ))}
              {accessories.map((item) => (
                <tr key={`accessory-${item.orderHandoverItemId || item.accessoryId}`}>
                  <td><span className="serial-badge">{item.accessoryCode || `PK-${item.accessoryId}`}</span></td>
                  <td><span className="brand-model-text"><strong>{item.accessoryName || 'Phụ kiện'}</strong> · SL: {item.quantity} {item.unit || 'Cái'}</span></td>
                  <td><span className="table-condition-pill">Phụ kiện</span></td>
                  <td><span className="table-status-pill">Đã xuất</span></td>
                  <td><span className="return-eligible-tag false">Không hoàn</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Cấu hình thanh toán */}
      {canManagePayment && !(order.status === 'Delivered' && order.paymentStatus === 'Paid') && order.paymentStatus !== 'Refunded' && (
        <form
          className="dispatch-payment-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const saved = await onUpdate(order, {
              paymentStatus: payment,
              ...(payment === 'Deposit' ? { depositAmount: Number(deposit) } : {})
            });
            if (saved) setPaymentConfirmedLocally(true);
          }}
        >
          <div className="payment-form-header">
            <CreditCard size={15} />
            <span>Cập nhật thanh toán đơn hàng</span>
          </div>
          <div className="payment-form-controls">
            <div className="payment-field">
              <label>Trạng thái thanh toán:</label>
              <select
                value={payment}
                disabled={order.status !== 'PendingDispatch'}
                onChange={(e) => setPayment(e.target.value)}
              >
                {(order.status === 'Returned'
                  ? [order.paymentStatus, ...(refundable ? ['Refunded'] : [])]
                  : ['Unpaid', 'Deposit', 'Paid']
                ).map((p) => (
                  <option key={p} value={p}>{paymentLabels[p]}</option>
                ))}
              </select>
            </div>
            {payment === 'Deposit' && order.status !== 'Returned' && (
              <div className="payment-field">
                <label>Số tiền cọc (VNĐ):</label>
                <input
                  type="number"
                  disabled={order.status !== 'PendingDispatch'}
                  required
                  min="0.01"
                  step="0.01"
                  value={deposit}
                  onChange={(e) => setDeposit(e.target.value)}
                  placeholder="Nhập số tiền cọc"
                />
              </div>
            )}
            <button
              type="submit"
              className="payment-save-btn"
              disabled={order.status !== 'PendingDispatch'}
              title={order.status !== 'PendingDispatch' ? 'Thanh toán đã được chốt khi tạo đơn xuất' : 'Lưu trạng thái thanh toán'}
            >
              <Check size={15} /> Lưu thanh toán
            </button>
          </div>
        </form>
      )}

      {/* Thao tác trạng thái đơn hàng */}
      <div className="dispatch-order-actions">
        {order.status === 'PendingDispatch' && (
          <button
            className="dispatch-btn primary"
            disabled={!(order.paymentConfirmed || paymentConfirmedLocally)}
            title={!(order.paymentConfirmed || paymentConfirmedLocally) ? 'Vui lòng cập nhật và lưu trạng thái thanh toán trước' : 'Tạo đơn xuất hàng'}
            onClick={() => setShowDeliveryModal(true)}
          >
            <Truck size={16} /> Tạo đơn xuất hàng
          </button>
        )}

        {order.status === 'Delivering' && !customerHasReceived && (
          <button
            type="button"
            className="dispatch-btn success"
            onClick={() => setShowCustomerReceivedModal(true)}
            title="Xác nhận khách hàng đã nhận được hàng"
          >
            <CheckCircle2 size={16} /> Khách đã nhận hàng
          </button>
        )}

        {order.status === 'Delivering' && customerHasReceived && (
          <>
            <button
              type="button"
              className="dispatch-btn success"
              disabled={isRepairInProgress || onSiteRepair?.repairResult === 'Unrepairable' || isReturnInProgress}
              onClick={() => onUpdate(order, { status: 'Delivered' })}
              title={
                isReturnInProgress
                  ? "Đang trong quy trình hoàn hàng trực tiếp — Không thể xác nhận giao hàng"
                  : isRepairInProgress
                  ? "Đang trong quá trình sửa chữa tận nơi — Không thể xác nhận giao hàng"
                  : onSiteRepair?.repairResult === 'Unrepairable'
                  ? "Nhạc cụ không thể sửa chữa tận nơi — Không thể xác nhận giao hàng"
                  : "Hoàn thành đơn hàng"
              }
            >
              <CheckCircle2 size={16} /> Hoàn thành Đơn hàng
            </button>

            {/* Bước giao việc Repair Technician sửa cho khách khi hoàn hàng */}
            {canAssignRepair && !isRepairInProgress && !isRepairedSuccessfully && (!onSiteRepair || onSiteRepair.status === 'Cancelled' || onSiteRepair?.repairResult === 'Unrepairable') && (
              <button
                type="button"
                className="dispatch-btn warning"
                disabled={isReturnInProgress}
                onClick={() => setShowAssignRepairModal(true)}
                title={
                  isReturnInProgress
                    ? "Đang trong quy trình hoàn hàng trực tiếp — Không thể giao việc sửa chữa tận nơi"
                    : "Giao việc cho Repair Technician đi sửa cho khách"
                }
              >
                <Wrench size={16} /> Giao việc đi sửa chữa
              </button>
            )}

            {/* Nút Hoàn hàng trực tiếp nếu bên phía khách hàng không muốn tiếp nhận sửa chữa */}
            {canReturn && !isRepairedSuccessfully && (!directReturn || directReturn.status === 'Cancelled') && (
              <button
                type="button"
                className="dispatch-btn danger"
                disabled={isRepairInProgress || isReturnInProgress}
                onClick={() => setShowDirectReturnModal(true)}
                title={
                  isRepairInProgress
                    ? "Đang trong quá trình sửa chữa tận nơi — Không thể hoàn hàng trực tiếp"
                    : isReturnInProgress
                    ? "Đang trong quy trình hoàn hàng trực tiếp"
                    : "Khách hàng không muốn tiếp nhận sửa chữa — Hoàn hàng trực tiếp"
                }
              >
                <RotateCcw size={16} /> Hoàn trực tiếp
              </button>
            )}
          </>
        )}

        {order.returnReceivingRecordId && (
          <Link
            to={`/supplier-batch-management/receiving/${order.returnReceivingRecordId}`}
            className="dispatch-receiving-link"
          >
            <FileText size={15} /> Phiếu nhập hoàn {order.returnReceivingCode}
          </Link>
        )}
      </div>

      {order.status === 'Delivering' && customerHasReceived && isRepairInProgress && (
        <div className="dispatch-alert-note warning">
          <AlertTriangle size={15} /> Đang trong quá trình sửa chữa tận nơi. Nút <strong>Hoàn thành Đơn hàng</strong> và <strong>Hoàn hàng trực tiếp</strong> tạm thời bị vô hiệu hóa cho đến khi kỹ thuật viên hoàn tất nhiệm vụ.
        </div>
      )}

      {(order.status === 'Delivering' || order.status === 'Returning') && isReturnInProgress && (
        <div className="dispatch-alert-note warning">
          <AlertTriangle size={15} /> Đang trong quy trình hoàn hàng trực tiếp ({
            directReturn.status === 'ReturnRequested' ? 'Đang chuyển hoàn về kho' :
            directReturn.status === 'ArrivedAtWarehouse' ? 'Hàng đã về kho, chờ phân công KTV kiểm tra' :
            'Kỹ thuật viên đang kiểm tra sản phẩm hoàn'
          }). Các nút <strong>Xác nhận Đã giao</strong> và <strong>Giao việc Repair Technician</strong> tạm thời bị vô hiệu hóa.
        </div>
      )}

      {order.status === 'Delivering' && customerHasReceived && !canReturn && (
        <div className="dispatch-alert-note info">
          <AlertTriangle size={15} /> Đơn chỉ có hàng thanh lý nên không nhận hoàn.
        </div>
      )}
      {order.status === 'Delivered' && order.paymentStatus !== 'Paid' && (
        <div className="dispatch-alert-note warning">
          <AlertTriangle size={15} /> Đã giao hàng. Phiếu xuất sẽ hoàn thành khi xác nhận Đã thanh toán.
        </div>
      )}

      {(order.deliveredAt || order.returnedAt) && (
        <div className="dispatch-completion-meta">
          <Clock size={13} />
          <span>
            {order.returnedAt
              ? `Hoàn hàng lúc: ${businessDate(order.returnedAt, true)}`
              : `Đã giao lúc: ${businessDate(order.deliveredAt, true)}`}
          </span>
        </div>
      )}

      {/* Modals */}
      <DeliveryInfoModal
        isOpen={showDeliveryModal}
        onClose={() => setShowDeliveryModal(false)}
        onSubmit={handleDeliverySubmit}
        initialData={deliveryInfo}
        handoverCode={deliveryInfo?.handoverCode || handover?.handoverCode || order.handoverInfo?.handoverCode}
      />

      <CustomerReceivedModal
        isOpen={showCustomerReceivedModal}
        onClose={() => setShowCustomerReceivedModal(false)}
        initialPaymentStatus={order.paymentStatus}
        onSubmit={async (paymentStatus) => {
          const saved = await onUpdate(order, {
            paymentStatus,
            deliveryInfo: JSON.stringify({
              ...deliveryInfo,
              customerReceivedAt: new Date().toISOString()
            })
          });
          if (saved) setShowCustomerReceivedModal(false);
        }}
      />

      <DirectReturnModal
        isOpen={showDirectReturnModal}
        onClose={() => setShowDirectReturnModal(false)}
        onSubmit={handleDirectReturnSubmit}
        order={order}
      />

      <AssignReturnInspectionModal
        isOpen={showAssignInspectionModal}
        onClose={() => setShowAssignInspectionModal(false)}
        onSubmit={handleAssignInspectionSubmit}
        technicianUsers={effectiveTechnicians}
        order={order}
      />

      <ReturnInspectionReportModal
        isOpen={showInspectionReportModal}
        onClose={() => setShowInspectionReportModal(false)}
        onSubmit={handleInspectionReportSubmit}
        order={order}
        locations={locations}
        directReturn={directReturn}
      />

      <AssignOnSiteRepairModal
        isOpen={showAssignRepairModal}
        onClose={() => setShowAssignRepairModal(false)}
        onSubmit={handleAssignRepairSubmit}
        technicianUsers={effectiveTechnicians}
        order={order}
      />

      <OwnerReviewRepairModal
        isOpen={showOwnerReviewModal}
        onClose={() => setShowOwnerReviewModal(false)}
        onApproveRepaired={handleOwnerApproveRepaired}
        onApproveUnrepairable={handleOwnerApproveUnrepairable}
        onSiteRepair={onSiteRepair}
        order={order}
        locations={locations}
      />
    </article>
  );
}

// 6. Trang Quản lý Đơn Đang Xuất
export default function DispatchOrders({ embedded = false }) {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');

  const currentUser = getCurrentUser();
  const userRole = currentRole();

  const state = useBusinessLoad(async () => {
    const [orders, locations, users, spareParts, handovers] = await Promise.all([
      businessGet('dispatch-orders'),
      warehouseLocationService.getAll().catch(() => []),
      userService.getEveryUser().catch(() => ({ items: [] })),
      sparePartService.getAll().catch(() => []),
      orderHandoverService.getAll().catch(() => ({ items: [] }))
    ]);

    const handoverList = Array.isArray(handovers) ? handovers : (handovers?.items || []);

    return {
      orders: Array.isArray(orders) ? orders : [],
      locations: Array.isArray(locations) ? locations : (locations?.items || []),
      users: users?.items || (Array.isArray(users) ? users : []),
      spareParts: Array.isArray(spareParts) ? spareParts : (spareParts?.items || []),
      handovers: handoverList
    };
  });

  // Lọc danh sách Kỹ thuật viên sửa chữa (Repair Technician)
  const technicianUsers = useMemo(() => {
    const list = (state.data?.users || []).filter((u) => {
      if (u.isActive === false) return false;
      const roleCode = String(u.roleCode || u.role?.roleCode || (typeof u.role === 'string' ? u.role : '') || '').toUpperCase().trim();
      const roleName = String(u.roleName || u.role?.roleName || '').toLowerCase().trim();
      if (roleCode === 'REPAIR_TECHNICIAN' || roleCode === 'TECHNICIAN') return true;
      if (roleName.includes('repair') || roleName.includes('sửa chữa') || roleName.includes('kỹ thuật')) return true;
      return false;
    });
    if (list.length > 0) return list;
    return (state.data?.users || []).filter(u => u.isActive !== false && ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'WAREHOUSE_STAFF', 'STAFF'].includes(String(u.roleCode || '').toUpperCase()));
  }, [state.data?.users]);

  const canManagePayment = ['BUSINESS_OWNER', 'OWNER', 'SALE_STAFF', 'SALE', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT'].includes(userRole);
  const orders = state.data?.orders || [];
  const keyword = search.trim().toLowerCase();

  const visible = orders.filter((o) =>
    (!params.get('orderId') || String(o.outboundOrderId) === params.get('orderId')) &&
    (!status || o.status === status) &&
    (!payment || o.paymentStatus === payment) &&
    (!keyword || `${o.dispatchCode} ${o.orderCode} ${o.items.map((i) => `${i.serialNumber || ''} ${i.brandName} ${i.modelName}`).join(' ')}`.toLowerCase().includes(keyword))
  );

  const content = (
    <div className="dispatch-embedded-view">
      {/* Modern 4-card metric grid */}
      <div className="dispatch-stats-grid" style={embedded ? { marginTop: '4px' } : undefined}>
        <button
          type="button"
          className={`dispatch-stat-card ${status === 'PendingDispatch' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'PendingDispatch' ? '' : 'PendingDispatch')}
          title="Lọc đơn Chờ xuất"
        >
          <div className="dispatch-stat-icon orange">
            <Clock size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Chờ xuất</span>
            <span className="dispatch-stat-value">{orders.filter((o) => o.status === 'PendingDispatch').length}</span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Delivering' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Delivering' ? '' : 'Delivering')}
          title="Lọc đơn Đang giao"
        >
          <div className="dispatch-stat-icon blue">
            <Truck size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Đang giao</span>
            <span className="dispatch-stat-value">{orders.filter((o) => o.status === 'Delivering').length}</span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Delivered' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Delivered' ? '' : 'Delivered')}
          title="Lọc đơn Đã giao"
        >
          <div className="dispatch-stat-icon green">
            <CheckCircle2 size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Đã giao</span>
            <span className="dispatch-stat-value">{orders.filter((o) => o.status === 'Delivered').length}</span>
          </div>
        </button>

        <button
          type="button"
          className={`dispatch-stat-card ${status === 'Returned' ? 'active' : ''}`}
          onClick={() => setStatus(status === 'Returned' ? '' : 'Returned')}
          title="Lọc đơn Hoàn hàng"
        >
          <div className="dispatch-stat-icon red">
            <RotateCcw size={22} />
          </div>
          <div className="dispatch-stat-info">
            <span className="dispatch-stat-label">Hoàn hàng</span>
            <span className="dispatch-stat-value">{orders.filter((o) => o.status === 'Returned').length}</span>
          </div>
        </button>
      </div>

      {/* Modern Filter Toolbar */}
      <div className="dispatch-toolbar">
        <div className="dispatch-toolbar-left">
          <div className="dispatch-search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã đơn, phiếu xuất, serial, model..."
            />
            {search && (
              <button
                type="button"
                className="dispatch-search-clear"
                onClick={() => setSearch('')}
                title="Xóa tìm kiếm"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="dispatch-select-wrap">
            <label>Giao hàng:</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tất cả</option>
              {Object.entries(deliveryLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          <div className="dispatch-select-wrap">
            <label>Thanh toán:</label>
            <select value={payment} onChange={(e) => setPayment(e.target.value)}>
              <option value="">Tất cả</option>
              {Object.entries(paymentLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {(search || status || payment || params.get('orderId')) && (
            <button
              type="button"
              className="dispatch-clear-filter-btn"
              onClick={() => {
                setSearch('');
                setStatus('');
                setPayment('');
                if (params.get('orderId')) {
                  const next = new URLSearchParams(params);
                  next.delete('orderId');
                  setParams(next);
                }
              }}
              title="Đặt lại bộ lọc"
            >
              <RotateCcw size={14} /> Xóa bộ lọc
            </button>
          )}
        </div>

        <div className="dispatch-toolbar-right">
          {params.get('orderId') && (
            <span className="dispatch-filter-tag">
              Phiếu xuất #{params.get('orderId')}
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.delete('orderId');
                  setParams(next);
                }}
                title="Bỏ lọc theo phiếu xuất"
              >
                <X size={13} />
              </button>
            </span>
          )}
          <span className="dispatch-count-badge">
            Hiển thị <b>{visible.length}</b> / {orders.length} đơn
          </span>
        </div>
      </div>

      {state.busy && <p role="status" style={{ padding: '24px 0', textAlign: 'center', color: '#667085' }}>Đang tải dữ liệu đơn đang xuất...</p>}
      {state.error && <p role="alert" className="business-error">{state.error}</p>}

      {!visible.length && !state.busy && (
        <p className="business-empty">Chưa có đơn đang xuất phù hợp.</p>
      )}

      {visible.map((order) => {
        const handover = (state.data?.handovers || []).find(
          (h) => Number(h.outboundOrderId) === Number(order.outboundOrderId)
        ) || order.handoverInfo;

        return (
          <DispatchOrderCard
            key={order.dispatchOrderId}
            order={order}
            handover={handover}
            locations={state.data?.locations || []}
            technicianUsers={technicianUsers}
            spareParts={state.data?.spareParts || []}
            canManagePayment={canManagePayment}
            userRole={userRole}
            currentUser={currentUser}
            onUpdate={(item, changes) => {
              // Dispatch cross-role notifications
              try {
                const saleStaffId = handover?.saleStaffId || null;
                const saleStaffName = handover?.saleStaffName || null;
                const customerText = item.customerName ? ` (${item.customerName})` : '';

                if (changes.status === 'Delivering') {
                  if (saleStaffId) {
                    notificationService.add({
                      type: 'DISPATCH_ORDER_DELIVERING',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title: 'Đơn hàng đang được giao',
                      desc: `Đơn hàng #${item.orderCode}${customerText} đã bắt đầu được vận chuyển đến khách hàng.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_ORDER_DELIVERING',
                    role: 'OWNER',
                    title: 'Đơn hàng đang được giao',
                    desc: `Đơn hàng #${item.orderCode}${customerText} đã bắt đầu được vận chuyển đến khách hàng.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                } else if (changes.status === 'Delivered') {
                  if (saleStaffId) {
                    notificationService.add({
                      type: 'DISPATCH_ORDER_DELIVERED',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title: 'Đơn hàng đã giao thành công',
                      desc: `Đơn hàng #${item.orderCode}${customerText} đã được giao thành công cho khách hàng.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_ORDER_DELIVERED',
                    role: 'OWNER',
                    title: 'Đơn hàng giao thành công',
                    desc: `Đơn hàng #${item.orderCode}${customerText} đã được giao thành công cho khách hàng.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                } else if (changes.status === 'Returned') {
                  if (saleStaffId) {
                    notificationService.add({
                      type: 'DISPATCH_ORDER_RETURNED',
                      role: 'SALE_STAFF',
                      targetUserId: saleStaffId,
                      targetUsername: saleStaffName,
                      title: 'Đơn hàng bị hoàn trả',
                      desc: `Đơn hàng #${item.orderCode}${customerText} đã bị hoàn trả lại kho.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  }
                  notificationService.add({
                    type: 'DISPATCH_ORDER_RETURNED',
                    role: 'OWNER',
                    title: 'Đơn hàng bị hoàn trả',
                    desc: `Đơn hàng #${item.orderCode}${customerText} đã bị hoàn trả lại kho.`,
                    time: 'Vừa xong',
                    data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                  });
                }

                // Kiểm tra sự kiện hoàn hàng trực tiếp
                if (changes.directReturn) {
                  const returnData = typeof changes.directReturn === 'string' ? JSON.parse(changes.directReturn) : changes.directReturn;
                  if (returnData.status === 'ReturnRequested') {
                    // Bước 1: Gửi thông báo đến Owner
                    notificationService.add({
                      type: 'DISPATCH_RETURN_REQUESTED',
                      role: 'OWNER',
                      title: 'Yêu cầu hoàn hàng trực tiếp mới',
                      desc: `Đơn hàng #${item.orderCode}${customerText} có yêu cầu hoàn hàng từ khách hàng (Lý do: ${returnData.reason || 'Khách từ chối'}). Đang chờ hàng vận chuyển về kho.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'ArrivedAtWarehouse') {
                    // Bước 2: Hàng về kho -> Báo Owner phân công KTV
                    notificationService.add({
                      type: 'DISPATCH_RETURN_ARRIVED',
                      role: 'OWNER',
                      title: 'Đơn hoàn đã về đến kho',
                      desc: `Đơn hoàn #${item.orderCode}${customerText} đã về đến kho. Vui lòng phân công Kỹ thuật viên kiểm tra sản phẩm hoàn.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'InspectionAssigned' && returnData.technicianId) {
                    // Bước 3: Phân công KTV
                    notificationService.add({
                      type: 'DISPATCH_RETURN_INSPECTION_ASSIGNED',
                      role: 'REPAIR_TECHNICIAN',
                      targetUserId: returnData.technicianId,
                      targetUsername: returnData.technicianName,
                      title: 'Nhiệm vụ kiểm tra sản phẩm hoàn mới',
                      desc: `Bạn được phân công kiểm tra sản phẩm hoàn cho đơn hàng #${item.orderCode}${customerText}. Vui lòng kiểm tra đàn tại kho và gửi báo cáo.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'Rejected') {
                    // Bước 4 - Kịch bản 1: Không đúng sản phẩm gửi đi -> Vứt khu vực thanh lý, từ chối hoàn hàng
                    if (saleStaffId) {
                      notificationService.add({
                        type: 'DISPATCH_RETURN_REJECTED',
                        role: 'SALE_STAFF',
                        targetUserId: saleStaffId,
                        targetUsername: saleStaffName,
                        title: `Từ chối hoàn hàng đơn #${item.orderCode}`,
                        desc: `Đơn hàng #${item.orderCode}${customerText} bị từ chối hoàn hàng do sản phẩm nhận về không đúng sản phẩm gửi đi (Sai số serial/thông tin). Sản phẩm đã được chuyển vào khu vực thanh lý.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    }
                    notificationService.add({
                      type: 'DISPATCH_RETURN_REJECTED',
                      role: 'OWNER',
                      title: 'Báo cáo hoàn hàng: Không đúng sản phẩm',
                      desc: `Đơn hàng #${item.orderCode}${customerText} không đúng sản phẩm gửi đi ban đầu. Đã từ chối hoàn hàng và chuyển vào khu vực thanh lý.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (returnData.status === 'Completed') {
                    if (returnData.isRepairable) {
                      // Bước 4 - Kịch bản 2: Đúng sản phẩm & Có thể sửa -> Cất lại kho, giá nhập = Giá nhập + Giá sửa chữa trước đó
                      const priceFormula = `${money(item.items?.[0]?.purchasePrice || 0)} (Giá nhập) + ${money(returnData.priorRepairCost || 0)} (Giá sửa trước) = ${money(returnData.newPurchasePrice || 0)}`;
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: `Xác nhận hoàn hàng thành công đơn #${item.orderCode}`,
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm và có thể sửa chữa. Đàn đã cất lại kho với giá nhập mới: ${priceFormula}. Vui lòng xác nhận hoàn hàng với khách hàng.`,
                          time: 'Vừa xong',
                          data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                        });
                      }
                      notificationService.add({
                        type: 'DISPATCH_RETURN_ACCEPTED_REPAIRABLE',
                        role: 'OWNER',
                        title: 'Hoàn hàng thành công: Đàn có thể sửa',
                        desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra và cất kho chờ sửa chữa với giá nhập mới: ${priceFormula}.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    } else {
                      // Bước 4 - Kịch bản 3: Đúng sản phẩm & Không thể sửa -> Cho vào khu vực thanh lý
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: `Xác nhận hoàn hàng đơn #${item.orderCode}`,
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV kiểm tra: Đúng sản phẩm nhưng không thể sửa chữa. Đàn đã chuyển vào khu vực thanh lý. Vui lòng xác nhận hoàn hàng với khách hàng.`,
                          time: 'Vừa xong',
                          data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                        });
                      }
                      notificationService.add({
                        type: 'DISPATCH_RETURN_ACCEPTED_UNREPAIRABLE',
                        role: 'OWNER',
                        title: 'Hoàn hàng: Đàn không thể sửa',
                        desc: `Đơn hàng #${item.orderCode}${customerText} không thể sửa chữa và đã chuyển vào khu vực thanh lý. Đã xác nhận hoàn hàng.`,
                        time: 'Vừa xong',
                        data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                      });
                    }
                  }
                }

                // Kiểm tra sự kiện sửa chữa tận nơi
                if (changes.onSiteRepair) {
                  const repairData = typeof changes.onSiteRepair === 'string' ? JSON.parse(changes.onSiteRepair) : changes.onSiteRepair;
                  if (repairData.status === 'Assigned' && repairData.staffId) {
                    notificationService.add({
                      type: 'DISPATCH_ON_SITE_REPAIR',
                      role: 'REPAIR_TECHNICIAN',
                      targetUserId: repairData.staffId,
                      targetUsername: repairData.staffName,
                      title: 'Nhiệm vụ sửa chữa tận nơi mới',
                      desc: `Bạn được phân công sửa chữa đàn tận nơi cho đơn hàng #${item.orderCode}${customerText}.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (repairData.status === 'Reported') {
                    notificationService.add({
                      type: 'DISPATCH_REPAIR_REPORTED',
                      role: 'OWNER',
                      title: 'Báo cáo sửa chữa tận nơi mới',
                      desc: `Kỹ thuật viên ${repairData.staffName || ''} đã gửi báo cáo sửa chữa tận nơi cho đơn hàng #${item.orderCode}. Vui lòng xem xét duyệt.`,
                      time: 'Vừa xong',
                      data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                    });
                  } else if (repairData.status === 'Approved') {
                    if (repairData.repairResult === 'Repaired') {
                      if (saleStaffId) {
                        notificationService.add({
                          type: 'DISPATCH_ORDER_DELIVERED',
                          role: 'SALE_STAFF',
                          targetUserId: saleStaffId,
                          targetUsername: saleStaffName,
                          title: 'Đơn hàng sửa chữa tận nơi thành công',
                          desc: `Đơn hàng #${item.orderCode}${customerText} đã được KTV sửa chữa tận nơi thành công và bàn giao cho khách.`,
                          time: 'Vừa xong',
                          data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                        });
                      }
                      if (repairData.staffId) {
                        notificationService.add({
                          type: 'DISPATCH_ORDER_DELIVERED',
                          role: 'REPAIR_TECHNICIAN',
                          targetUserId: repairData.staffId,
                          targetUsername: repairData.staffName,
                          title: 'Báo cáo sửa chữa đã được duyệt',
                          desc: `Báo cáo sửa chữa tận nơi cho đơn hàng #${item.orderCode} đã được Owner duyệt hoàn tất.`,
                          time: 'Vừa xong',
                          data: { dispatchOrderId: item.dispatchOrderId, orderCode: item.orderCode },
                        });
                      }
                    }
                  }
                }
              } catch (e) {
                console.warn('Lỗi gửi thông báo giao vận:', e);
              }

              return state.run(() =>
                businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                  revision: item.revision,
                  ...changes
                })
              );
            }}
          />
        );
      })}
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <BusinessLayout title="Quản lý đơn đang xuất" state={state}>
      <p>Đơn được tạo tự động khi Owner duyệt phiếu xuất. Theo dõi giao hàng, thông tin vận chuyển, xử lý sửa chữa tận nơi và hoàn hàng tại đây.</p>
      {content}
    </BusinessLayout>
  );
}
