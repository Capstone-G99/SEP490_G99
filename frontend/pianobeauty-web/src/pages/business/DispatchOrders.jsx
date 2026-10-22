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
  RotateCcw
} from 'lucide-react';
import BusinessLayout from './BusinessLayout';
import { currentRole, useBusinessLoad } from './businessHooks';
import { businessGet, businessPut, businessDate, conditionLabel, inventoryStatusLabel, money } from '../../api/businessService';
import { warehouseLocationService } from '../../api/masterDataService';
import userService from '../../api/userService';
import sparePartService from '../../api/sparePartService';
import repairOutboundService from '../../api/repairOutboundService';
import { getCurrentUser } from '../../api/authStorage';
import './DispatchOrders.css';

const deliveryLabels = { PendingDispatch: 'Chờ xuất', Delivering: 'Đang giao', Delivered: 'Đã giao', Returned: 'Hoàn hàng' };
const paymentLabels = { Unpaid: 'Chưa thanh toán', Deposit: 'Đã cọc', Paid: 'Đã thanh toán', Refunded: 'Đã hoàn tiền' };
const outboundLabels = { PendingDispatch: 'Chờ xuất', Dispatched: 'Đã xuất', Completed: 'Hoàn thành', Failed: 'Thất bại' };

// 1. Modal thông tin giao nhận hàng trước khi chuyển sang Đang giao
function DeliveryInfoModal({ isOpen, onClose, onSubmit, initialData }) {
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
      setCarrierName(initialData?.carrierName || '');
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
            <Truck size={20} /> Thông tin vận chuyển & Người nhận
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Vui lòng điền thông tin người giao và người mua trước khi chuyển trạng thái đơn sang <strong>Đang giao</strong>.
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
              <CheckCircle2 size={16} /> Xác nhận & Chuyển Đang giao
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// 2. Modal phân công Warehouse Staff đi sửa chữa cho khách
function AssignOnSiteRepairModal({ isOpen, onClose, onSubmit, warehouseStaffUsers, order }) {
  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [issueDescription, setIssueDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedStaffId(warehouseStaffUsers[0]?.userId || warehouseStaffUsers[0]?.id || '');
      setIssueDescription('');
      setDeadline('');
      setNotes('');
      setError('');
    }
  }, [isOpen, warehouseStaffUsers]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedStaffId) {
      setError('Vui lòng chọn Warehouse Staff phụ trách.');
      return;
    }
    const staff = warehouseStaffUsers.find(u => String(u.userId || u.id) === String(selectedStaffId));
    onSubmit({
      status: 'Assigned',
      staffId: Number(selectedStaffId),
      staffName: staff?.fullName || staff?.username || 'Nhân viên kho',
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
            <Wrench size={20} /> Giao việc Warehouse Staff đi sửa cho khách
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            <p className="dispatch-modal-hint">
              Khi khách có yêu cầu hoàn trả hoặc gặp sự cố, phân công Warehouse Staff đến tận nơi để kiểm tra và khắc phục trước khi quyết định thu hồi đàn.
            </p>
            {error && (
              <div className="dispatch-form-error">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <div className="dispatch-form-group">
              <label>Nhân viên Warehouse Staff <span className="req">*</span></label>
              <select
                required
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
              >
                <option value="">-- Chọn Warehouse Staff --</option>
                {warehouseStaffUsers.map((u) => (
                  <option key={u.userId || u.id} value={u.userId || u.id}>
                    {u.fullName || u.username} ({u.roleName || (u.roleCode === 'WAREHOUSE_STAFF' ? 'Nhân viên kho' : 'Nhân viên kho')})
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

// 3. Modal Warehouse Staff báo cáo kết quả sửa chữa tận nơi
function StaffReportRepairModal({ isOpen, onClose, onSubmit, spareParts, onSiteRepair }) {
  const [repairResult, setRepairResult] = useState('Repaired');
  const [selectedParts, setSelectedParts] = useState([]);
  const [partToAdd, setPartToAdd] = useState('');
  const [partQty, setPartQty] = useState(1);
  const [partNote, setPartNote] = useState('');
  const [unrepairableReason, setUnrepairableReason] = useState('');
  const [reportNotes, setReportNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setRepairResult(onSiteRepair?.repairResult || 'Repaired');
      setSelectedParts(onSiteRepair?.parts || []);
      setPartToAdd(spareParts[0]?.sparePartId ? String(spareParts[0].sparePartId) : '');
      setPartQty(1);
      setPartNote('');
      setUnrepairableReason(onSiteRepair?.unrepairableReason || '');
      setReportNotes(onSiteRepair?.reportNotes || '');
      setError('');
    }
  }, [isOpen, onSiteRepair, spareParts]);

  if (!isOpen) return null;

  const handleAddPart = () => {
    if (!partToAdd) return;
    const part = spareParts.find((p) => String(p.sparePartId || p.id) === String(partToAdd));
    if (!part) return;
    const qty = Math.max(1, Number(partQty) || 1);
    const existingIndex = selectedParts.findIndex((p) => String(p.sparePartId) === String(part.sparePartId || part.id));
    if (existingIndex >= 0) {
      const updated = [...selectedParts];
      updated[existingIndex].quantity += qty;
      if (partNote) updated[existingIndex].note = partNote;
      setSelectedParts(updated);
    } else {
      setSelectedParts([
        ...selectedParts,
        {
          sparePartId: part.sparePartId || part.id,
          partName: part.partName || part.name,
          partCode: part.partCode || part.code || '',
          quantity: qty,
          unitCost: part.purchasePrice || part.unitCost || 0,
          note: partNote
        }
      ]);
    }
    setPartQty(1);
    setPartNote('');
  };

  const handleRemovePart = (index) => {
    setSelectedParts(selectedParts.filter((_, i) => i !== index));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (repairResult === 'Unrepairable' && !unrepairableReason.trim()) {
      setError('Vui lòng nêu rõ lý do không thể sửa chữa tận nơi.');
      return;
    }
    onSubmit({
      ...onSiteRepair,
      status: 'Reported',
      repairResult,
      parts: repairResult === 'Repaired' ? selectedParts : [],
      unrepairableReason: repairResult === 'Unrepairable' ? unrepairableReason.trim() : '',
      reportNotes: reportNotes.trim(),
      reportedAt: new Date().toISOString()
    });
  };

  return (
    <div className="dispatch-modal-backdrop" onClick={onClose}>
      <div className="dispatch-modal modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="dispatch-modal-header">
          <h3>
            <FileText size={20} /> Báo cáo kết quả sửa chữa tận nơi (Warehouse Staff)
          </h3>
          <button type="button" className="dispatch-modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="dispatch-modal-body">
            {error && (
              <div className="dispatch-form-error">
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
                  <strong>Đã sửa chữa</strong>
                  <small>Đã khắc phục thành công sự cố cho khách, kèm theo danh sách linh kiện đã thay thế.</small>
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
                  <small>Lỗi nghiêm trọng không thể sửa chữa tận nơi, báo cáo để Owner duyệt thu hồi hoàn hàng.</small>
                </div>
              </label>
            </div>

            {repairResult === 'Repaired' ? (
              <div className="repair-parts-section">
                <h4>Danh sách linh kiện đã sử dụng</h4>
                <div className="add-part-row">
                  <div className="flex-2">
                    <label>Chọn linh kiện</label>
                    <select value={partToAdd} onChange={(e) => setPartToAdd(e.target.value)}>
                      <option value="">-- Chọn linh kiện --</option>
                      {spareParts.map((p) => (
                        <option key={p.sparePartId || p.id} value={p.sparePartId || p.id}>
                          {p.partName || p.name} {p.partCode ? `(${p.partCode})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label>Số lượng</label>
                    <input
                      type="number"
                      min="1"
                      value={partQty}
                      onChange={(e) => setPartQty(Math.max(1, parseInt(e.target.value) || 1))}
                    />
                  </div>
                  <div className="flex-2">
                    <label>Ghi chú vị trí lắp</label>
                    <input
                      type="text"
                      placeholder="Ví dụ: Thay phím F4, đệm pedal..."
                      value={partNote}
                      onChange={(e) => setPartNote(e.target.value)}
                    />
                  </div>
                  <div className="btn-add-part-wrap">
                    <button type="button" className="btn-secondary" onClick={handleAddPart}>
                      <Plus size={15} /> Thêm
                    </button>
                  </div>
                </div>

                <div className="selected-parts-table-wrap">
                  {selectedParts.length === 0 ? (
                    <p className="no-parts-note">Chưa thêm linh kiện nào (nếu chỉ cân chỉnh cơ khí, có thể bỏ qua).</p>
                  ) : (
                    <table className="parts-mini-table">
                      <thead>
                        <tr>
                          <th>Tên linh kiện</th>
                          <th>Mã LK</th>
                          <th>SL</th>
                          <th>Ghi chú</th>
                          <th>Xóa</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedParts.map((p, idx) => (
                          <tr key={idx}>
                            <td><strong>{p.partName}</strong></td>
                            <td>{p.partCode || '—'}</td>
                            <td>{p.quantity}</td>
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
                </div>

                <div className="dispatch-form-group">
                  <label>Báo cáo chi tiết công việc đã thực hiện</label>
                  <textarea
                    rows={2}
                    placeholder="Mô tả các thao tác cân chỉnh hoặc khắc phục..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="repair-unrepairable-section">
                <div className="dispatch-form-group">
                  <label>Lý do không thể sửa chữa <span className="req">*</span></label>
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
                    placeholder="Đề xuất phương án thu hồi, ý kiến khách hàng..."
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
          <div className="dispatch-modal-footer">
            <button type="button" className="btn-secondary" onClick={onClose}>Hủy</button>
            <button type="submit" className="btn-primary">
              <CheckCircle2 size={16} /> Gửi báo cáo cho Owner duyệt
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
              <strong>{onSiteRepair?.staffName || 'Warehouse Staff'}</strong>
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
function DispatchOrderCard({ order, locations, warehouseStaffUsers, spareParts, canManagePayment, userRole, currentUser, onUpdate }) {
  const [payment, setPayment] = useState(order.paymentStatus);
  const [deposit, setDeposit] = useState(String(order.depositAmount || ''));
  const [showReturn, setShowReturn] = useState(false);
  const [returnLocation, setReturnLocation] = useState('');
  const [refund, setRefund] = useState(false);

  // Modals state
  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [showAssignRepairModal, setShowAssignRepairModal] = useState(false);
  const [showStaffReportModal, setShowStaffReportModal] = useState(false);
  const [showOwnerReviewModal, setShowOwnerReviewModal] = useState(false);

  useEffect(() => {
    setPayment(order.paymentStatus);
    setDeposit(String(order.depositAmount || ''));
  }, [order.paymentStatus, order.depositAmount]);

  const refundable = ['Deposit', 'Paid'].includes(order.paymentStatus);
  const canReturn = order.items.some((i) => i.canReturn);
  const priced = order.items.every((i) => i.salePrice != null);

  // Parse Delivery Info
  const deliveryInfo = useMemo(() => {
    if (!order.deliveryInfo) return null;
    try {
      return typeof order.deliveryInfo === 'string' ? JSON.parse(order.deliveryInfo) : order.deliveryInfo;
    } catch {
      return null;
    }
  }, [order.deliveryInfo]);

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

  // Quyền hạn
  const canAssignRepair = ['BUSINESS_OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);
  const canReportRepair = ['WAREHOUSE_STAFF', 'STAFF', 'BUSINESS_OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(userRole);
  const canReviewRepair = ['BUSINESS_OWNER', 'ADMIN', 'MANAGER'].includes(userRole);

  // Handlers
  const handleDeliverySubmit = (deliveryData) => {
    onUpdate(order, {
      status: 'Delivering',
      deliveryInfo: JSON.stringify(deliveryData)
    });
    setShowDeliveryModal(false);
  };

  const handleAssignRepairSubmit = (repairData) => {
    onUpdate(order, {
      onSiteRepair: JSON.stringify(repairData)
    });
    setShowAssignRepairModal(false);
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
      <div className="dispatch-card-heading">
        <div>
          <h2>{order.dispatchCode}</h2>
          <Link to={`/outbound-orders/${order.outboundOrderId}`}>Phiếu xuất {order.orderCode}</Link>
          <small> · Tạo lúc {businessDate(order.createdAt, true)}</small>
        </div>
        <div className="dispatch-badges">
          <span className={`dispatch-badge ${order.status}`}>{deliveryLabels[order.status]}</span>
          <span className={`dispatch-badge ${order.paymentStatus}`}>{paymentLabels[order.paymentStatus]}</span>
        </div>
      </div>

      <div className="dispatch-summary">
        <span>Phiếu xuất: <b>{outboundLabels[order.outboundStatus] || order.outboundStatus}</b></span>
        <span>{order.items.length} nhạc cụ</span>
        <span>Giá trị: <b>{priced ? money(order.items.reduce((sum, i) => sum + Number(i.salePrice), 0)) : 'Chưa cấu hình đủ giá'}</b></span>
        {order.depositAmount > 0 && <span>Tiền cọc: <b>{money(order.depositAmount)}</b></span>}
      </div>

      {/* Thông tin người giao hàng & người nhận */}
      {deliveryInfo && (
        <div className="dispatch-delivery-info">
          <div className="delivery-info-header">
            <div className="delivery-carrier">
              <Truck size={16} />
              <span>Người / Đơn vị giao hàng: <strong>{deliveryInfo.carrierName || 'Nhân viên giao nhận'}</strong></span>
            </div>
            {order.status !== 'Delivered' && order.status !== 'Returned' && (
              <button
                type="button"
                className="btn-text-edit"
                onClick={() => setShowDeliveryModal(true)}
              >
                Sửa thông tin giao hàng
              </button>
            )}
          </div>
          <div className="delivery-recipient-grid">
            <div>
              <small>Họ tên người mua:</small>
              <strong>{deliveryInfo.recipientName || 'Chưa cập nhật'}</strong>
            </div>
            <div>
              <small>Số điện thoại:</small>
              <strong>{deliveryInfo.recipientPhone || 'Chưa cập nhật'}</strong>
            </div>
            <div className="recipient-full-span">
              <small>Địa chỉ giao hàng:</small>
              <span>{deliveryInfo.recipientAddress || 'Chưa cập nhật'}</span>
            </div>
            {(deliveryInfo.taxOrCccd || deliveryInfo.companyName || deliveryInfo.recipientEmail || deliveryInfo.deliveryNotes) && (
              <div className="recipient-extra-info">
                {deliveryInfo.taxOrCccd && <span>MST/CCCD: <b>{deliveryInfo.taxOrCccd}</b></span>}
                {deliveryInfo.companyName && <span>Đơn vị: <b>{deliveryInfo.companyName}</b></span>}
                {deliveryInfo.recipientEmail && <span>Email: <b>{deliveryInfo.recipientEmail}</b></span>}
                {deliveryInfo.deliveryNotes && <span>Ghi chú: <em>{deliveryInfo.deliveryNotes}</em></span>}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Banner Sửa chữa tận nơi của Warehouse Staff */}
      {onSiteRepair && (
        <div className={`dispatch-repair-banner repair-status-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'unrepairable' : ''}`}>
          <div className="repair-banner-header">
            <div className="repair-banner-title">
              <Wrench size={18} />
              <strong>Sửa chữa tận nơi cho khách</strong>
              <span className={`repair-tag tag-${onSiteRepair.status?.toLowerCase()} ${onSiteRepair.repairResult === 'Unrepairable' ? 'tag-unrepairable' : ''}`}>
                {onSiteRepair.status === 'Assigned' && 'Đang phân công sửa chữa'}
                {onSiteRepair.status === 'Reported' && 'Đã có báo cáo (Chờ Owner duyệt)'}
                {onSiteRepair.status === 'Approved' && (onSiteRepair.repairResult === 'Repaired' ? 'Đã duyệt sửa chữa' : 'Đã duyệt không thể sửa chữa')}
              </span>
            </div>
          </div>
          <div className="repair-banner-body">
            <p>
              Nhân viên phụ trách: <strong>{onSiteRepair.staffName || 'Warehouse Staff'}</strong>
              {onSiteRepair.deadline && <span> · Hạn xử lý: <strong>{onSiteRepair.deadline}</strong></span>}
            </p>
            {onSiteRepair.issueDescription && (
              <p>Sự cố: <em>{onSiteRepair.issueDescription}</em></p>
            )}

            {onSiteRepair.status === 'Reported' && (
              <div className="repair-parts-summary">
                <p>
                  Kết quả báo cáo: <strong>{onSiteRepair.repairResult === 'Repaired' ? 'Đã sửa chữa' : 'Không thể sửa chữa'}</strong>
                  {onSiteRepair.reportedAt && <small> ({businessDate(onSiteRepair.reportedAt, true)})</small>}
                </p>
                {onSiteRepair.repairResult === 'Repaired' && onSiteRepair.parts?.length > 0 && (
                  <div>
                    <small>Linh kiện đề xuất xuất kho:</small>
                    <ul>
                      {onSiteRepair.parts.map((p, idx) => (
                        <li key={idx}>
                          {p.partName} {p.partCode ? `(${p.partCode})` : ''}: <b>x{p.quantity}</b> {p.note ? `— ${p.note}` : ''}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {onSiteRepair.repairResult === 'Unrepairable' && (
                  <p style={{ color: '#b91c1c' }}>
                    Lý do không thể sửa: <em>"{onSiteRepair.unrepairableReason}"</em>
                  </p>
                )}
              </div>
            )}

            {onSiteRepair.status === 'Approved' && (
              <div className="repair-parts-summary">
                <p>
                  Owner đã duyệt kết quả: <strong>{onSiteRepair.repairResult === 'Repaired' ? 'Đã sửa chữa thành công' : 'Không thể sửa chữa (Chờ thanh lý)'}</strong>
                  {onSiteRepair.reviewedBy && <span> bởi <strong>{onSiteRepair.reviewedBy}</strong></span>}
                </p>
                {onSiteRepair.pickingSlipCode && (
                  <p>
                    Phiếu xuất linh kiện: <strong>{onSiteRepair.pickingSlipCode}</strong> (Xem trong Quản lý Xuất Kho - Tab Linh kiện).
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Action buttons cho On-site repair */}
          {order.status === 'Delivering' && (
            <div className="repair-banner-actions">
              {onSiteRepair.status === 'Assigned' && canReportRepair && (
                <button
                  type="button"
                  className="dispatch-primary"
                  onClick={() => setShowStaffReportModal(true)}
                >
                  <FileText size={15} /> Báo cáo kết quả sửa chữa (Warehouse Staff)
                </button>
              )}
              {onSiteRepair.status === 'Reported' && canReviewRepair && (
                <button
                  type="button"
                  className="dispatch-warning-btn"
                  onClick={() => setShowOwnerReviewModal(true)}
                >
                  <ShieldAlert size={15} /> Owner duyệt báo cáo sửa chữa
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Danh sách nhạc cụ trong đơn */}
      <details>
        <summary>Danh sách nhạc cụ</summary>
        <div className="business-table">
          <table>
            <thead>
              <tr>
                <th>Số Serial</th>
                <th>Thương hiệu · Model</th>
                <th>Tình trạng khi xuất</th>
                <th>Trạng thái hiện tại</th>
                <th>Giá bán</th>
                <th>Hoàn hàng</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.outboundOrderItemId}>
                  <td><strong>{i.serialNumber || 'Chưa có serial'}</strong></td>
                  <td>{i.brandName} · {i.modelName}</td>
                  <td>{conditionLabel(i.condition)}</td>
                  <td>{inventoryStatusLabel(i.instrumentStatus)}</td>
                  <td>{money(i.salePrice)}</td>
                  <td>{i.canReturn ? 'Được nhận hoàn' : 'Hàng thanh lý — không hoàn'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      {/* Cấu hình thanh toán */}
      {canManagePayment && !(order.status === 'Delivered' && order.paymentStatus === 'Paid') && order.paymentStatus !== 'Refunded' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdate(order, {
              paymentStatus: payment,
              ...(payment === 'Deposit' ? { depositAmount: Number(deposit) } : {})
            });
          }}
        >
          <label>
            Thanh toán
            <select value={payment} onChange={(e) => setPayment(e.target.value)}>
              {(order.status === 'Returned'
                ? [order.paymentStatus, ...(refundable ? ['Refunded'] : [])]
                : ['Unpaid', 'Deposit', 'Paid']
              ).map((p) => (
                <option key={p} value={p}>{paymentLabels[p]}</option>
              ))}
            </select>
          </label>
          {payment === 'Deposit' && order.status !== 'Returned' && (
            <label>
              Số tiền cọc (VNĐ)
              <input
                type="number"
                required
                min="0.01"
                step="0.01"
                value={deposit}
                onChange={(e) => setDeposit(e.target.value)}
              />
            </label>
          )}
          <button type="submit">Lưu thanh toán</button>
        </form>
      )}

      {/* Thao tác trạng thái đơn hàng */}
      <div className="business-actions">
        {order.status === 'PendingDispatch' && (
          <button className="dispatch-primary" onClick={() => setShowDeliveryModal(true)}>
            <Truck size={16} /> Chuyển sang Đang giao
          </button>
        )}

        {order.status === 'Delivering' && (
          <>
            <button className="dispatch-primary" onClick={() => onUpdate(order, { status: 'Delivered' })}>
              <CheckCircle2 size={16} /> Xác nhận Đã giao
            </button>

            {/* Bước giao việc Warehouse Staff sửa cho khách khi hoàn hàng */}
            {canAssignRepair && (!onSiteRepair || onSiteRepair.status === 'Approved') && (
              <button
                type="button"
                className="dispatch-warning-btn"
                onClick={() => setShowAssignRepairModal(true)}
              >
                <Wrench size={16} /> Giao việc Warehouse Staff đi sửa cho khách
              </button>
            )}

            <button disabled={!canReturn} onClick={() => setShowReturn(!showReturn)}>
              <RotateCcw size={16} /> Hoàn hàng trực tiếp
            </button>
          </>
        )}

        {order.returnReceivingRecordId && (
          <Link to={`/supplier-batch-management/receiving/${order.returnReceivingRecordId}`}>
            Phiếu nhập hoàn {order.returnReceivingCode}
          </Link>
        )}
      </div>

      {order.status === 'Delivering' && !canReturn && (
        <p className="dispatch-note">Đơn chỉ có hàng thanh lý nên không nhận hoàn.</p>
      )}
      {order.status === 'Delivered' && order.paymentStatus !== 'Paid' && (
        <p className="business-warning">Đã giao hàng. Phiếu xuất sẽ hoàn thành khi xác nhận Đã thanh toán.</p>
      )}

      {/* Form hoàn hàng trực tiếp */}
      {showReturn && order.status === 'Delivering' && (
        <form
          className="dispatch-return"
          onSubmit={(e) => {
            e.preventDefault();
            onUpdate(order, {
              status: 'Returned',
              ...(returnLocation ? { returnLocationId: Number(returnLocation) } : {}),
              ...(refund ? { paymentStatus: 'Refunded' } : {})
            });
          }}
        >
          <p>
            <strong>Lưu ý:</strong> Khi hoàn hàng trực tiếp, hệ thống tạo phiếu nhập hoàn kho cho các nhạc cụ đủ điều kiện, chuyển thành Đàn cũ / Chờ sửa chữa.
          </p>
          <label>
            Vị trí nhận hoàn
            <select value={returnLocation} onChange={(e) => setReturnLocation(e.target.value)}>
              <option value="">Trả về vị trí kho ban đầu</option>
              {locations.filter((l) => l.isActive !== false).map((l) => (
                <option key={l.locationId} value={l.locationId}>
                  {l.locationName || l.locationCode}
                </option>
              ))}
            </select>
          </label>
          {canManagePayment && refundable && (
            <label className="dispatch-check">
              <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
              Đã hoàn tiền cho khách
            </label>
          )}
          <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
            <button type="submit">Xác nhận hoàn hàng và tạo phiếu nhập</button>
            <button type="button" onClick={() => setShowReturn(false)}>Đóng</button>
          </div>
        </form>
      )}

      {(order.deliveredAt || order.returnedAt) && (
        <small>
          {order.returnedAt ? `Hoàn hàng: ${businessDate(order.returnedAt, true)}` : `Đã giao: ${businessDate(order.deliveredAt, true)}`}
        </small>
      )}

      {/* Modals */}
      <DeliveryInfoModal
        isOpen={showDeliveryModal}
        onClose={() => setShowDeliveryModal(false)}
        onSubmit={handleDeliverySubmit}
        initialData={deliveryInfo}
      />

      <AssignOnSiteRepairModal
        isOpen={showAssignRepairModal}
        onClose={() => setShowAssignRepairModal(false)}
        onSubmit={handleAssignRepairSubmit}
        warehouseStaffUsers={warehouseStaffUsers}
        order={order}
      />

      <StaffReportRepairModal
        isOpen={showStaffReportModal}
        onClose={() => setShowStaffReportModal(false)}
        onSubmit={handleStaffReportSubmit}
        spareParts={spareParts}
        onSiteRepair={onSiteRepair}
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
export default function DispatchOrders() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');

  const currentUser = getCurrentUser();
  const userRole = currentRole();

  const state = useBusinessLoad(async () => {
    const [orders, locations, users, spareParts] = await Promise.all([
      businessGet('dispatch-orders'),
      warehouseLocationService.getAll().catch(() => []),
      userService.getEveryUser().catch(() => ({ items: [] })),
      sparePartService.getAll().catch(() => [])
    ]);

    return {
      orders: Array.isArray(orders) ? orders : [],
      locations: Array.isArray(locations) ? locations : (locations?.items || []),
      users: users?.items || (Array.isArray(users) ? users : []),
      spareParts: Array.isArray(spareParts) ? spareParts : (spareParts?.items || [])
    };
  });

  // Lọc chỉ nhân viên Warehouse Staff (hoặc STAFF)
  const warehouseStaffUsers = useMemo(() => {
    return (state.data?.users || []).filter((u) => {
      if (u.isActive === false) return false;
      const roleCode = String(u.roleCode || u.role?.roleCode || (typeof u.role === 'string' ? u.role : '') || '').toUpperCase().trim();
      const roleName = String(u.roleName || u.role?.roleName || '').toLowerCase().trim();
      if (roleCode === 'WAREHOUSE_STAFF' || roleCode === 'STAFF') return true;
      if (roleName === 'warehouse staff' || roleName === 'nhân viên kho') return true;
      if (roleName.includes('kho') && !roleName.includes('quản lý') && !roleName.includes('manager')) return true;
      return false;
    });
  }, [state.data?.users]);

  const canManagePayment = ['BUSINESS_OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER', 'ACCOUNTANT'].includes(userRole);
  const orders = state.data?.orders || [];
  const keyword = search.trim().toLowerCase();

  const visible = orders.filter((o) =>
    (!params.get('orderId') || String(o.outboundOrderId) === params.get('orderId')) &&
    (!status || o.status === status) &&
    (!payment || o.paymentStatus === payment) &&
    (!keyword || `${o.dispatchCode} ${o.orderCode} ${o.items.map((i) => `${i.serialNumber || ''} ${i.brandName} ${i.modelName}`).join(' ')}`.toLowerCase().includes(keyword))
  );

  return (
    <BusinessLayout title="Quản lý đơn đang xuất" state={state}>
      <p>Đơn được tạo tự động khi Owner duyệt phiếu xuất. Theo dõi giao hàng, thông tin vận chuyển, xử lý sửa chữa tận nơi và hoàn hàng tại đây.</p>
      
      <div className="business-cards">
        {Object.entries(deliveryLabels).map(([key, label]) => (
          <div className="business-card" key={key}>
            {label}
            <b>{orders.filter((o) => o.status === key).length}</b>
          </div>
        ))}
      </div>

      <div className="dispatch-filters">
        <label>
          Tìm đơn hoặc serial
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Mã đơn, phiếu xuất, serial, model…"
          />
        </label>
        <label>
          Giao hàng
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(deliveryLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Thanh toán
          <select value={payment} onChange={(e) => setPayment(e.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(paymentLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </label>
        {params.get('orderId') && (
          <button type="button" onClick={() => setParams({})}>Xem tất cả đơn</button>
        )}
      </div>

      {!visible.length && !state.busy && (
        <p className="business-empty">Chưa có đơn đang xuất phù hợp.</p>
      )}

      {visible.map((order) => (
        <DispatchOrderCard
          key={order.dispatchOrderId}
          order={order}
          locations={state.data.locations}
          warehouseStaffUsers={warehouseStaffUsers}
          spareParts={state.data.spareParts}
          canManagePayment={canManagePayment}
          userRole={userRole}
          currentUser={currentUser}
          onUpdate={(item, changes) =>
            state.run(() =>
              businessPut(`dispatch-orders/${item.dispatchOrderId}`, {
                revision: item.revision,
                ...changes
              })
            )
          }
        />
      ))}
    </BusinessLayout>
  );
}