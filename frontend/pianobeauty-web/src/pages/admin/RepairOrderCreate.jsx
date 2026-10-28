import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Save,
  Wrench,
  Music,
  Search,
  Check,
  UserCheck,
  AlertCircle,
  MapPin,
  FileText,
  X,
  RotateCcw,
  Sparkles
} from "lucide-react";
import { getCurrentUser } from "../../api/authStorage";
import repairService from "../../api/repairService";
import instrumentService from "../../api/instrumentService";
import userService from "../../api/userService";
import {
  instrumentTypeService,
  instrumentModelService,
  brandService,
  warehouseLocationService
} from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { notificationService } from "../../services/notificationService";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import "./RepairManagement.css";

const formatCurrency = (value) => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} đ`;

export const formatDetailedLocation = (location, fallbackCode) => {
  if (!location) {
    return fallbackCode || 'Chưa xếp vị trí cụ thể';
  }
  
  const parts = [];
  if (location.zone) {
    parts.push(location.zone.trim());
  }
  if (location.aisle) {
    const cleanAisle = String(location.aisle).trim();
    parts.push(cleanAisle.toLowerCase().startsWith('dãy') ? cleanAisle : `Dãy ${cleanAisle}`);
  }
  if (location.rack) {
    const cleanRack = String(location.rack).trim();
    parts.push(cleanRack.toLowerCase().startsWith('ô') || cleanRack.toLowerCase().startsWith('kệ') ? cleanRack : `Ô ${cleanRack}`);
  } else if (location.locationName && !parts.some(p => location.locationName.includes(p))) {
    parts.push(location.locationName.trim());
  }

  const prefix = parts.join(' - ');
  const code = location.locationCode || fallbackCode;

  if (prefix && code) {
    if (prefix.includes(code)) return prefix;
    return `${prefix} (${code})`;
  }

  return prefix || code || 'Chưa xếp vị trí cụ thể';
};

export default function RepairOrderCreate() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  const [instruments, setInstruments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [instrumentSearch, setInstrumentSearch] = useState("");

  const [formData, setFormData] = useState({
    instrumentId: "",
    technicianId: "",
    notes: ""
  });

  useEffect(() => {
    const fetchData = async () => {
      setLoadingData(true);
      setError("");
      try {
        const [instRes, userRes, typesRes, modelsRes, brandsRes, locationsRes] = await Promise.all([
          instrumentService.getEveryItem(),
          userService.getEveryUser(),
          instrumentTypeService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          instrumentModelService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          brandService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          warehouseLocationService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] }))
        ]);
        
        const types = Array.isArray(typesRes) ? typesRes : (typesRes?.items || []);
        const models = Array.isArray(modelsRes) ? modelsRes : (modelsRes?.items || []);
        const brands = Array.isArray(brandsRes) ? brandsRes : (brandsRes?.items || []);
        const locations = Array.isArray(locationsRes) ? locationsRes : (locationsRes?.items || []);

        const formattedInstruments = instRes.map(inst => {
          const type = types.find(t => t.instrumentTypeId === inst.instrumentTypeId);
          const model = models.find(m => m.modelId === inst.modelId);
          const brand = brands.find(b => b.brandId === model?.brandId);
          const location = locations.find(l => l.locationId === inst.locationId);
          
          const typeName = type ? type.typeName : 'Nhạc cụ';
          const modelName = model ? model.modelName : (inst.modelName || 'Chưa rõ model');
          const brandName = brand ? brand.brandName : (model?.brandName || '');
          const serialNumber = inst.serialNumber || 'Chưa có serial';
          const locationCode = location?.locationCode || inst.locationCode || 'Chưa xếp vị trí';
          const detailedLocation = formatDetailedLocation(location, inst.locationCode);
          
          return {
            ...inst,
            typeName,
            modelName,
            brandName,
            serialNumber,
            locationCode,
            detailedLocation,
            location,
            fullName: [brandName, modelName].filter(Boolean).join(' ') || typeName,
            formattedName: `${typeName} - ${brandName ? `${brandName} ` : ''}${modelName} - ${serialNumber}`
          };
        });

        // Chỉ lọc các nhạc cụ có trạng thái là Chờ sửa chữa (Out-for-repair)
        const isWaitingForRepair = (inst) => {
          const status = String(inst.status || '').trim().toLowerCase();
          if (['repaired', 'đã sửa chữa', 'under-repair', 'in-repair', 'đang sửa chữa', 'reserved', 'lost', 'bị mất'].includes(status)) {
            return false;
          }
          const waitingStatuses = [
            'out-for-repair',
            'chờ sửa chữa',
            'chưa sửa chữa',
            'waiting for repair'
          ];
          if (waitingStatuses.includes(status)) {
            return true;
          }

          // Đàn cũ chưa sửa chữa (trạng thái hiển thị là Chờ sửa chữa)
          const cond = String(inst.condition || '').trim().toLowerCase();
          const isUsed = ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond);
          const isAvailableOrUnset = !status || status === 'available' || status === 'có sẵn';
          if (isUsed && isAvailableOrUnset) {
            return true;
          }

          return false;
        };

        const repairable = formattedInstruments.filter(isWaitingForRepair);
        setInstruments(repairable);
        
        // Lọc kỹ thuật viên sửa chữa (Role ID 5 hoặc mã role kỹ thuật viên)
        const allUsers = Array.isArray(userRes) ? userRes : (userRes?.items || []);
        const techList = allUsers.filter(u => 
          u.roleId === 5 || 
          ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(String(u.roleCode || '').toUpperCase()) ||
          String(u.roleName || '').toLowerCase().includes('kỹ thuật')
        );
        setTechnicians(techList.length > 0 ? techList : allUsers);
      } catch (err) {
        setError(apiErrorMessage(err, "Không thể tải dữ liệu ban đầu."));
      } finally {
        setLoadingData(false);
      }
    };
    fetchData();
  }, []);

  const filteredInstruments = useMemo(() => {
    if (!instrumentSearch.trim()) return instruments;
    const term = instrumentSearch.trim().toLowerCase();
    return instruments.filter(item => 
      (item.serialNumber && item.serialNumber.toLowerCase().includes(term)) ||
      (item.inventoryNumber && item.inventoryNumber.toLowerCase().includes(term)) ||
      (item.fullName && item.fullName.toLowerCase().includes(term)) ||
      (item.modelName && item.modelName.toLowerCase().includes(term)) ||
      (item.brandName && item.brandName.toLowerCase().includes(term)) ||
      (item.locationCode && item.locationCode.toLowerCase().includes(term)) ||
      (item.detailedLocation && item.detailedLocation.toLowerCase().includes(term)) ||
      (item.formattedName && item.formattedName.toLowerCase().includes(term))
    );
  }, [instruments, instrumentSearch]);

  const selectedInstrument = useMemo(() => {
    return instruments.find(i => String(i.instrumentId) === String(formData.instrumentId));
  }, [instruments, formData.instrumentId]);

  const selectedTechnician = useMemo(() => {
    return technicians.find(t => String(t.userId) === String(formData.technicianId));
  }, [technicians, formData.technicianId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.instrumentId) return setError("Vui lòng chọn nhạc cụ cần kiểm định / sửa chữa.");
    if (!formData.technicianId) return setError("Vui lòng chỉ định kỹ thuật viên phụ trách.");

    setLoading(true);
    setError("");
    try {
      const createdOrder = await repairService.createOrder({
        instrumentId: Number(formData.instrumentId),
        technicianId: Number(formData.technicianId),
        notes: formData.notes?.trim() || null
      });

      // Cập nhật trạng thái nhạc cụ sang 'Under-repair' (Đang sửa chữa)
      try {
        await instrumentService.updateStatus(Number(formData.instrumentId), "Under-repair");
      } catch (statusErr) {
        console.warn("Lỗi khi cập nhật trạng thái nhạc cụ sang Under-repair:", statusErr);
      }

      // Gửi thông báo đến tài khoản của Repair Technician được giao task
      try {
        const instSerial = selectedInstrument?.serialNumber || "Chưa có serial";
        const instName = [selectedInstrument?.brandName, selectedInstrument?.modelName].filter(Boolean).join(" ") || "Đàn piano";
        const locText = selectedInstrument?.detailedLocation || selectedInstrument?.locationCode || "Kho";
        const orderId = createdOrder?.repairOrderId || createdOrder?.id;
        const orderCodeText = orderId ? ` (Mã đơn: #${orderId})` : "";

        notificationService.add({
          type: "REPAIR_ORDER_ASSIGNED",
          role: "REPAIR_TECHNICIAN",
          targetUserId: selectedTechnician?.userId || selectedTechnician?.id || formData.technicianId,
          targetUsername: selectedTechnician?.username || null,
          title: "Phân công kiểm định đàn mới",
          desc: `Bạn được giao kiểm định đàn: ${instName} - Serial: ${instSerial} tại ${locText}.${orderCodeText}`,
          time: "Vừa xong",
          data: {
            repairOrderId: orderId,
            instrumentId: formData.instrumentId,
            technicianId: formData.technicianId,
            serialNumber: instSerial,
          },
        });
      } catch (notifErr) {
        console.warn("Lỗi khi gửi thông báo phân công kỹ thuật viên:", notifErr);
      }

      navigate("/repair");
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tạo đơn kiểm định/sửa chữa."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="repair-create-container">
          {/* Nút quay lại */}
          <button type="button" className="repair-back-button" onClick={() => navigate("/repair")}>
            <ArrowLeft size={17} /> Quay lại danh sách sửa chữa
          </button>
          
          {/* Tiêu đề & Thao tác */}
          <header className="repair-create-header">
            <div>
              <span className="repair-create-eyebrow">
                <Wrench size={15} /> QUẢN LÝ SỬA CHỮA · TẠO ĐƠN MỚI
              </span>
              <h1>Tạo Đơn Kiểm Định / Sửa Chữa</h1>
              <p>Chọn đàn có trạng thái Chờ sửa chữa để giao kỹ thuật viên kiểm định tình trạng và lập kế hoạch sửa chữa.</p>
            </div>
            <div className="repair-create-actions">
              <button 
                type="button" 
                className="repair-btn-secondary" 
                onClick={() => navigate("/repair")} 
                disabled={loading}
              >
                <X size={16} /> Hủy bỏ
              </button>
              <button 
                type="submit" 
                form="repair-create-form" 
                className="repair-btn-primary" 
                disabled={loading || loadingData || !formData.instrumentId || !formData.technicianId}
              >
                <Save size={18} /> {loading ? "Đang tạo phiếu..." : "Tạo phiếu kiểm định"}
              </button>
            </div>
          </header>

          {/* Cảnh báo lỗi */}
          {error && (
            <div className="repair-alert-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loadingData ? (
            <div className="repair-detail-state">
              <div className="repair-table-message">
                <RotateCcw size={24} className="outbound-spin" style={{ margin: "0 auto 8px" }} />
                Đang tải danh sách nhạc cụ và kỹ thuật viên...
              </div>
            </div>
          ) : (
            <form id="repair-create-form" onSubmit={handleSubmit} className="repair-create-layout">
              {/* Cột trái: Chọn nhạc cụ */}
              <div className="repair-create-main-col">
                <div className="repair-form-card">
                  <div className="repair-card-header">
                    <div className="repair-card-header-left">
                      <div className="repair-card-icon-wrap">
                        <Music size={20} />
                      </div>
                      <div>
                        <h3>Nhạc cụ cần kiểm định / sửa chữa <span style={{ color: '#ef4444' }}>*</span></h3>
                        <p>Danh sách chỉ gồm các nhạc cụ có trạng thái Chờ sửa chữa</p>
                      </div>
                    </div>
                    <span className="repair-card-badge">
                      {instruments.length} nhạc cụ khả dụng
                    </span>
                  </div>

                  <div className="repair-card-body">
                    {/* Thẻ đàn đã chọn nếu có */}
                    {selectedInstrument ? (
                      <div className="repair-selected-instrument-card">
                        <div className="repair-selected-instrument-header">
                          <div>
                            <span className="repair-selected-badge">
                              <Check size={13} /> Đã chọn để sửa chữa
                            </span>
                            <h4 className="repair-selected-title">
                              {selectedInstrument.serialNumber ? `Serial: ${selectedInstrument.serialNumber}` : "Chưa có serial"}
                            </h4>
                            <p className="repair-selected-subtitle">
                              {selectedInstrument.brandName ? `${selectedInstrument.brandName} • ` : ''}{selectedInstrument.modelName} • {selectedInstrument.typeName}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="repair-btn-change-instrument"
                            onClick={() => setFormData({ ...formData, instrumentId: "" })}
                          >
                            Đổi đàn khác
                          </button>
                        </div>

                        <div className="repair-selected-grid">
                          <div className="repair-selected-item">
                            <span>Giá nhập</span>
                            <strong style={{ color: '#047857' }}>{formatCurrency(selectedInstrument.purchasePrice)}</strong>
                          </div>
                          <div className="repair-selected-item">
                            <span>Trạng thái</span>
                            <span className="repair-status-pill">Chờ sửa chữa</span>
                          </div>
                          <div className="repair-selected-item">
                            <span>Vị trí cụ thể</span>
                            <strong>
                              <MapPin size={13} style={{ verticalAlign: 'middle', marginRight: 4, color: '#7c3aed' }} />
                              {selectedInstrument.detailedLocation || selectedInstrument.locationCode}
                            </strong>
                          </div>
                          <div className="repair-selected-item">
                            <span>Thương hiệu</span>
                            <strong>{selectedInstrument.brandName || "—"}</strong>
                          </div>
                          <div className="repair-selected-item">
                            <span>Model</span>
                            <strong>{selectedInstrument.modelName || "—"}</strong>
                          </div>
                          <div className="repair-selected-item">
                            <span>Phân loại</span>
                            <strong>{selectedInstrument.condition === "New" ? "Mới" : "Đàn cũ"}</strong>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Thanh tìm kiếm nhạc cụ */}
                        <div className="repair-search-wrap">
                          <Search size={18} className="repair-search-icon" />
                          <input
                            type="text"
                            className="repair-search-input"
                            placeholder="Tìm nhanh theo số Serial, tên Model, Thương hiệu hoặc Vị trí cụ thể..."
                            value={instrumentSearch}
                            onChange={(e) => setInstrumentSearch(e.target.value)}
                          />
                        </div>

                        {/* Danh sách nhạc cụ có thể chọn */}
                        {filteredInstruments.length === 0 ? (
                          <div className="repair-empty-list">
                            <Music size={32} style={{ margin: "0 auto 8px", opacity: 0.4 }} />
                            <p>Không tìm thấy nhạc cụ nào phù hợp với từ khóa.</p>
                          </div>
                        ) : (
                          <div className="repair-instruments-list">
                            {filteredInstruments.map((inst) => {
                              const isSelected = String(formData.instrumentId) === String(inst.instrumentId);
                              return (
                                <div
                                  key={inst.instrumentId}
                                  className={`repair-instrument-card-item ${isSelected ? "selected" : ""}`}
                                  onClick={() => setFormData({ ...formData, instrumentId: inst.instrumentId })}
                                >
                                  <div className="repair-instrument-card-info">
                                    <div className="repair-instrument-avatar">
                                      <Music size={20} />
                                    </div>
                                    <div>
                                      <div className="repair-instrument-title-row">
                                        <strong>{inst.serialNumber ? `Serial: ${inst.serialNumber}` : "Chưa có serial"}</strong>
                                        <span className="repair-status-pill">Chờ sửa chữa</span>
                                      </div>
                                      <div className="repair-instrument-meta-row">
                                        <span>
                                          {inst.brandName ? `${inst.brandName} · ` : ''}{inst.modelName}
                                        </span>
                                        <span style={{ color: '#047857', fontWeight: 600 }}>
                                          Giá nhập: {formatCurrency(inst.purchasePrice)}
                                        </span>
                                        <span>
                                          <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 2 }} />
                                          {inst.detailedLocation || inst.locationCode}
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="repair-instrument-select-radio">
                                    {isSelected && <Check size={14} />}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Cột phải: Phân công & Ghi chú */}
              <div className="repair-create-side-col">
                <div className="repair-form-card">
                  <div className="repair-card-header">
                    <div className="repair-card-header-left">
                      <div className="repair-card-icon-wrap">
                        <UserCheck size={20} />
                      </div>
                      <div>
                        <h3>Phân công & Ghi chú</h3>
                        <p>Chỉ định kỹ thuật viên kiểm định</p>
                      </div>
                    </div>
                  </div>

                  <div className="repair-card-body">
                    {/* Chọn Kỹ thuật viên */}
                    <div className="repair-form-group">
                      <label className="repair-form-label">
                        Kỹ thuật viên phụ trách <span className="required">*</span>
                      </label>
                      <select
                        className="repair-form-select"
                        value={formData.technicianId}
                        onChange={(e) => setFormData({ ...formData, technicianId: e.target.value })}
                        required
                      >
                        <option value="">-- Chọn kỹ thuật viên --</option>
                        {technicians.map((tech) => (
                          <option key={tech.userId} value={tech.userId}>
                            {tech.fullName ? `${tech.fullName} (${tech.username})` : tech.username}
                          </option>
                        ))}
                      </select>
                      <span className="repair-form-hint">
                        Kỹ thuật viên sẽ nhận thông báo và tiến hành lập biên bản kiểm định.
                      </span>
                    </div>

                    {/* Ghi chú / Yêu cầu kiểm định */}
                    <div className="repair-form-group">
                      <label className="repair-form-label">
                        <span>Yêu cầu kiểm định / Ghi chú</span>
                        <small style={{ color: '#94a3b8', fontWeight: 500 }}>
                          {(formData.notes || '').length}/1000
                        </small>
                      </label>
                      <textarea
                        className="repair-form-textarea"
                        rows="4"
                        maxLength="1000"
                        placeholder="Mô tả tình trạng ghi nhận lúc nhập kho hoặc các hạng mục cần kỹ thuật viên chú ý kiểm tra..."
                        value={formData.notes}
                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                {/* Card tóm tắt & Quy trình */}
                <div className="repair-form-card">
                  <div className="repair-card-header">
                    <div className="repair-card-header-left">
                      <div className="repair-card-icon-wrap" style={{ background: '#ede9fe', color: '#6d28d9' }}>
                        <FileText size={20} />
                      </div>
                      <div>
                        <h3>Quy trình sửa chữa</h3>
                        <p>Luồng làm việc chuẩn hóa</p>
                      </div>
                    </div>
                  </div>

                  <div className="repair-card-body">
                    <div className="repair-summary-box">
                      <div className="repair-summary-row">
                        <span>Serial:</span>
                        <strong>{selectedInstrument?.serialNumber || "Chưa chọn"}</strong>
                      </div>
                      <div className="repair-summary-row">
                        <span>Giá nhập:</span>
                        <strong style={{ color: '#047857' }}>
                          {selectedInstrument ? formatCurrency(selectedInstrument.purchasePrice) : "—"}
                        </strong>
                      </div>
                      <div className="repair-summary-row">
                        <span>Kỹ thuật viên:</span>
                        <strong>
                          {selectedTechnician ? (selectedTechnician.fullName || selectedTechnician.username) : "Chưa chỉ định"}
                        </strong>
                      </div>
                      <div className="repair-summary-row">
                        <span>Trạng thái đơn:</span>
                        <strong style={{ color: '#d97706' }}>PENDING (Chờ kiểm định)</strong>
                      </div>
                    </div>

                    <div className="repair-workflow-steps">
                      <div className="repair-step-item active">
                        <div className="repair-step-number">1</div>
                        <div className="repair-step-content">
                          <strong>Tạo đơn kiểm định</strong>
                          <span>Chọn nhạc cụ và bàn giao cho kỹ thuật viên.</span>
                        </div>
                      </div>

                      <div className="repair-step-item">
                        <div className="repair-step-number">2</div>
                        <div className="repair-step-content">
                          <strong>Kiểm định & Báo cáo</strong>
                          <span>Kỹ thuật viên đánh giá và đề xuất danh mục sửa chữa/linh kiện.</span>
                        </div>
                      </div>

                      <div className="repair-step-item">
                        <div className="repair-step-number">3</div>
                        <div className="repair-step-content">
                          <strong>Duyệt & Tiến hành sửa chữa</strong>
                          <span>Quản lý duyệt dự toán linh kiện, kỹ thuật viên thay thế và cân chỉnh.</span>
                        </div>
                      </div>

                      <div className="repair-step-item">
                        <div className="repair-step-number">4</div>
                        <div className="repair-step-content">
                          <strong>Nghiệm thu & Sẵn sàng bán</strong>
                          <span>Kiểm tra chất lượng (QC) và đưa đàn vào trạng thái Có sẵn.</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
