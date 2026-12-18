import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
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
  X,
  RotateCcw,
} from 'lucide-react';
import { getCurrentUser } from '../../api/authStorage';
import repairService from '../../api/repairService';
import instrumentService from '../../api/instrumentService';
import userService from '../../api/userService';
import {
  instrumentTypeService,
  instrumentModelService,
  brandService,
  warehouseLocationService,
} from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import {
  getAuditDateTimeInputValue,
  parseAuditDeadlineInput,
} from '../../utils/inventoryAuditDeadline';
import { formatDateTime } from '../../utils/dateUtils';
import { notificationService } from '../../services/notificationService';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import MobileSelect from '../../components/common/MobileSelect';
import MobileDateTimePicker from '../../components/common/MobileDateTimePicker';
import './RepairManagement.css';

const formatCurrency = (value) => `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;
const MOBILE_QUERY = '(max-width: 768px)';

export const formatDetailedLocation = (location, code) => {
  if (!location) {
    return code || 'Chưa xếp vị trí cụ thể';
  }

  const parts = [];
  const locationName = location.locationName?.trim();
  if (location.zone) {
    parts.push(location.zone.trim());
  }
  if (location.aisle) {
    const cleanAisle = String(location.aisle).trim();
    parts.push(cleanAisle.toLowerCase().startsWith('dãy') ? cleanAisle : `Dãy ${cleanAisle}`);
  }
  if (location.rack) {
    const cleanRack = String(location.rack).trim();
    parts.push(
      cleanRack.toLowerCase().startsWith('ô') || cleanRack.toLowerCase().startsWith('kệ')
        ? cleanRack
        : `Ô ${cleanRack}`,
    );
  } else if (
    locationName &&
    locationName !== location.locationCode &&
    !parts.some((p) => locationName.includes(p))
  ) {
    parts.push(locationName);
  }

  const prefix = parts.join(' - ');

  if (prefix && code) {
    if (prefix.includes(code)) {
      return prefix;
    }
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
  const [error, setError] = useState('');

  const [instruments, setInstruments] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [instrumentSearch, setInstrumentSearch] = useState('');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_QUERY);
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const [formData, setFormData] = useState({
    instrumentIds: [],
    technicianId: '',
    deadline: '',
    notes: '',
  });

  useEffect(() => {
    const fetchData = async () => {
      setLoadingData(true);
      setError('');
      try {
        const [instRes, userRes, typesRes, modelsRes, brandsRes, locationsRes] = await Promise.all([
          instrumentService.getEveryItem(),
          userService.getEveryUser(),
          instrumentTypeService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          instrumentModelService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          brandService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
          warehouseLocationService.getAll({ page: 1, pageSize: 1000 }).catch(() => ({ items: [] })),
        ]);

        const types = Array.isArray(typesRes) ? typesRes : typesRes?.items || [];
        const models = Array.isArray(modelsRes) ? modelsRes : modelsRes?.items || [];
        const brands = Array.isArray(brandsRes) ? brandsRes : brandsRes?.items || [];
        const locations = Array.isArray(locationsRes) ? locationsRes : locationsRes?.items || [];

        const formattedInstruments = instRes.map((inst) => {
          const type = types.find((t) => t.instrumentTypeId === inst.instrumentTypeId);
          const model = models.find((m) => m.modelId === inst.modelId);
          const brand = brands.find((b) => b.brandId === model?.brandId);
          const location = locations.find((l) => l.locationId === inst.locationId);

          const typeName = type ? type.typeName : 'Nhạc cụ';
          const modelName = model ? model.modelName : inst.modelName || 'Chưa rõ model';
          const brandName = brand ? brand.brandName : model?.brandName || '';
          const serialNumber = inst.serialNumber || 'Chưa có serial';
          const locationCode = location?.locationCode || inst.locationCode || 'Chưa xếp vị trí';
          const detailedLocation = formatDetailedLocation(location);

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
            formattedName: `${typeName} - ${brandName ? `${brandName} ` : ''}${modelName} - ${serialNumber}`,
          };
        });

        // Chỉ lọc các nhạc cụ có trạng thái là Chờ sửa chữa (Out-for-repair)
        const isWaitingForRepair = (inst) => {
          const status = String(inst.status || '')
            .trim()
            .toLowerCase();
          if (
            [
              'repaired',
              'đã sửa chữa',
              'under-repair',
              'in-repair',
              'đang sửa chữa',
              'reserved',
              'lost',
              'bị mất',
            ].includes(status)
          ) {
            return false;
          }
          const waitingStatuses = [
            'out-for-repair',
            'chờ sửa chữa',
            'chưa sửa chữa',
            'waiting for repair',
          ];
          if (waitingStatuses.includes(status)) {
            return true;
          }

          // Đàn cũ chưa sửa chữa (trạng thái hiển thị là Chờ sửa chữa)
          const cond = String(inst.condition || '')
            .trim()
            .toLowerCase();
          const isUsed = ['used', 'old', 'cũ', 'đã qua sử dụng', 'đàn cũ'].includes(cond);
          const isAvailableOrUnset = !status || status === 'available' || status === 'có sẵn';
          if (isUsed && isAvailableOrUnset) {
            return true;
          }

          return false;
        };

        const repairable = formattedInstruments.filter(isWaitingForRepair);
        setInstruments(repairable);

        const allUsers = Array.isArray(userRes) ? userRes : userRes?.items || [];
        setTechnicians(
          allUsers.filter((u) => u.isActive !== false && u.roleCode === 'REPAIR_TECHNICIAN'),
        );
      } catch (err) {
        setError(apiErrorMessage(err, 'Không thể tải dữ liệu ban đầu.'));
      } finally {
        setLoadingData(false);
      }
    };
    fetchData();
  }, []);

  const filteredInstruments = useMemo(() => {
    if (!instrumentSearch.trim()) {
      return instruments;
    }
    const term = instrumentSearch.trim().toLowerCase();
    return instruments.filter(
      (item) =>
        (item.serialNumber && item.serialNumber.toLowerCase().includes(term)) ||
        (item.inventoryNumber && item.inventoryNumber.toLowerCase().includes(term)) ||
        (item.fullName && item.fullName.toLowerCase().includes(term)) ||
        (item.modelName && item.modelName.toLowerCase().includes(term)) ||
        (item.brandName && item.brandName.toLowerCase().includes(term)) ||
        (item.locationCode && item.locationCode.toLowerCase().includes(term)) ||
        (item.detailedLocation && item.detailedLocation.toLowerCase().includes(term)) ||
        (item.formattedName && item.formattedName.toLowerCase().includes(term)),
    );
  }, [instruments, instrumentSearch]);

  const selectedInstruments = instruments.filter((item) =>
    formData.instrumentIds.includes(item.instrumentId),
  );
  const toggleInstrument = (instrumentId) =>
    setFormData((current) => ({
      ...current,
      instrumentIds: current.instrumentIds.includes(instrumentId)
        ? current.instrumentIds.filter((id) => id !== instrumentId)
        : [...current.instrumentIds, instrumentId],
    }));

  const selectedTechnician = useMemo(() => {
    return technicians.find((t) => String(t.userId) === String(formData.technicianId));
  }, [technicians, formData.technicianId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.instrumentIds.length) {
      return setError('Vui lòng chọn nhạc cụ cần kiểm định / sửa chữa.');
    }
    if (!formData.technicianId) {
      return setError('Vui lòng chỉ định kỹ thuật viên phụ trách.');
    }
    const deadline = parseAuditDeadlineInput(formData.deadline);
    if (!deadline || deadline <= new Date()) {
      return setError('Hạn hoàn thành phải sau thời điểm hiện tại.');
    }

    setLoading(true);
    setError('');
    try {
      const assignment = await repairService.createAssignment({
        instrumentIds: formData.instrumentIds.map(Number),
        technicianId: Number(formData.technicianId),
        deadline: deadline.toISOString(),
        notes: formData.notes?.trim() || null,
      });

      try {
        notificationService.add({
          dedupKey: `repair_assignment_${assignment.repairAssignmentId}_${formData.technicianId}_${+deadline}`,
          type: 'REPAIR_ORDER_ASSIGNED',
          role: 'REPAIR_TECHNICIAN',
          targetUserId:
            selectedTechnician?.userId || selectedTechnician?.id || formData.technicianId,
          targetUsername: selectedTechnician?.username || null,
          title: 'Phân công đơn kiểm định / sửa chữa',
          desc: `Đơn SC-${assignment.repairAssignmentId} có ${formData.instrumentIds.length} nhạc cụ. Hạn hoàn thành ${formatDateTime(deadline)}.`,
          time: 'Vừa xong',
          data: {
            repairOrderId: assignment.repairOrderIds[0],
          },
        });
      } catch (notifErr) {
        console.warn('Lỗi khi gửi thông báo phân công kỹ thuật viên:', notifErr);
      }

      navigate('/repair');
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tạo đơn kiểm định/sửa chữa.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="personnel-layout repair-create-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="repair-create-container">
          {/* Nút quay lại */}
          <button
            type="button"
            className="repair-back-button back-action-button"
            onClick={() => navigate('/repair')}
          >
            <ArrowLeft size={17} /> Quay lại
          </button>

          {/* Tiêu đề & Thao tác */}
          <header className="repair-create-header">
            <div>
              <span className="repair-create-eyebrow">
                <Wrench size={15} /> QUẢN LÝ SỬA CHỮA · TẠO ĐƠN MỚI
              </span>
              <h1>Tạo Đơn Kiểm Định / Sửa Chữa</h1>
            </div>
            <div className="repair-create-actions">
              <button
                type="button"
                className="repair-btn-secondary"
                onClick={() => navigate('/repair')}
                disabled={loading}
              >
                <X size={16} /> Hủy bỏ
              </button>
              <button
                type="submit"
                form="repair-create-form"
                className="repair-btn-primary"
                disabled={
                  loading ||
                  loadingData ||
                  !formData.instrumentIds.length ||
                  !formData.technicianId ||
                  !formData.deadline
                }
              >
                <Save size={18} /> {loading ? 'Đang tạo phiếu...' : 'Tạo phiếu kiểm định'}
              </button>
            </div>
          </header>

          {/* Cảnh báo lỗi */}
          {error && (
            <div
              className="repair-alert-error"
              role="alert"
            >
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loadingData ? (
            <div className="repair-detail-state">
              <div className="repair-table-message">
                <RotateCcw
                  size={24}
                  className="outbound-spin"
                  style={{ margin: '0 auto 8px' }}
                />
                Đang tải danh sách nhạc cụ và kỹ thuật viên...
              </div>
            </div>
          ) : (
            <form
              id="repair-create-form"
              onSubmit={handleSubmit}
              className="repair-create-layout"
            >
              {/* Cột trái: Chọn nhạc cụ */}
              <div className="repair-create-main-col">
                <div className="repair-form-card">
                  <div className="repair-card-header">
                    <div className="repair-card-header-left">
                      <div className="repair-card-icon-wrap">
                        <Music size={20} />
                      </div>
                      <div>
                        <h3>Nhạc cụ cần kiểm định / sửa chữa <span style={{ color: '#ef4444' }}>*</span>
                        </h3>
                      </div>
                    </div>
                    <span className="repair-card-badge">
                      Đã chọn {selectedInstruments.length} / {instruments.length}
                    </span>
                  </div>

                  <div className="repair-card-body">
                    {selectedInstruments.length > 0 && (
                      <ul
                        className="repair-selected-instruments"
                        aria-label="Nhạc cụ đã chọn"
                      >
                        {selectedInstruments.map((item) => (
                          <li key={item.instrumentId}>
                            <button
                              type="button"
                              onClick={() => toggleInstrument(item.instrumentId)}
                              aria-label={`Bỏ chọn ${item.fullName}, serial ${item.serialNumber}`}
                            >
                              {item.fullName} · {item.serialNumber} <X
                                size={14}
                                aria-hidden="true"
                              />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    {/* Thanh tìm kiếm nhạc cụ */}
                    <div className="repair-search-wrap">
                      <Search
                        size={18}
                        className="repair-search-icon"
                      />
                      <input
                        type="text"
                        className="repair-search-input"
                        aria-label="Tìm nhạc cụ"
                        placeholder={
                          isMobile
                            ? 'Tìm serial, model, vị trí...'
                            : 'Tìm nhanh theo số Serial, tên Model, Thương hiệu hoặc Vị trí cụ thể...'
                        }
                        value={instrumentSearch}
                        onChange={(e) => setInstrumentSearch(e.target.value)}
                      />
                    </div>

                    {/* Danh sách nhạc cụ có thể chọn */}
                    {filteredInstruments.length === 0 ? (
                      <div className="repair-empty-list">
                        <Music
                          size={32}
                          style={{ margin: '0 auto 8px', opacity: 0.4 }}
                        />
                        <p>Không tìm thấy nhạc cụ nào phù hợp với từ khóa.</p>
                      </div>
                    ) : (
                      <div className="repair-instruments-list">
                        {filteredInstruments.map((inst) => {
                          const isSelected = formData.instrumentIds.includes(inst.instrumentId);
                          return (
                            <button
                              type="button"
                              aria-pressed={isSelected}
                              key={inst.instrumentId}
                              className={`repair-instrument-card-item ${isSelected ? 'selected' : ''}`}
                              onClick={() => toggleInstrument(inst.instrumentId)}
                            >
                              <span className="repair-instrument-card-info">
                                <span className="repair-instrument-avatar">
                                  <Music size={20} />
                                </span>
                                <span>
                                  <span className="repair-instrument-title-row">
                                    <strong>
                                      {inst.serialNumber
                                        ? `Serial: ${inst.serialNumber}`
                                        : 'Chưa có serial'}
                                    </strong>
                                    <span className="repair-status-pill">Chờ sửa chữa</span>
                                  </span>
                                  <span className="repair-instrument-meta-row">
                                    <span>
                                      {inst.brandName ? `${inst.brandName} · ` : ''}
                                      {inst.modelName}
                                    </span>
                                    <span style={{ color: '#047857', fontWeight: 600 }}>
                                      Giá nhập: {formatCurrency(inst.purchasePrice)}
                                    </span>
                                    <span>
                                      <MapPin
                                        size={12}
                                        style={{ verticalAlign: 'middle', marginRight: 2 }}
                                      />
                                      {inst.detailedLocation}
                                    </span>
                                  </span>
                                </span>
                              </span>

                              <span
                                className="repair-instrument-select-radio"
                                aria-hidden="true"
                              >
                                {isSelected && <Check size={14} />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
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
                      <label
                        className="repair-form-label"
                        htmlFor="repair-create-technician"
                      >
                        Kỹ thuật viên phụ trách <span className="required">*</span>
                      </label>
                      {isMobile ? (
                        <MobileSelect
                          id="repair-create-technician"
                          label="Kỹ thuật viên phụ trách"
                          value={String(formData.technicianId)}
                          onChange={(technicianId) =>
                            setFormData((current) => ({ ...current, technicianId }))
                          }
                          options={[
                            { value: '', label: '-- Chọn kỹ thuật viên --' },
                            ...technicians.map((tech) => ({
                              value: String(tech.userId),
                              label: tech.fullName
                                ? `${tech.fullName} (${tech.username})`
                                : tech.username,
                            })),
                          ]}
                        />
                      ) : (
                        <select
                          id="repair-create-technician"
                          className="repair-form-select"
                          value={formData.technicianId}
                          onChange={(e) =>
                            setFormData({ ...formData, technicianId: e.target.value })
                          }
                          required
                        >
                          <option value="">-- Chọn kỹ thuật viên --</option>
                          {technicians.map((tech) => (
                            <option
                              key={tech.userId}
                              value={tech.userId}
                            >
                              {tech.fullName
                                ? `${tech.fullName} (${tech.username})`
                                : tech.username}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    <div className="repair-form-group">
                      <label
                        className="repair-form-label"
                        htmlFor="repair-create-deadline"
                      >
                        Hạn hoàn thành (giờ Việt Nam) <span className="required">*</span>
                      </label>
                      {isMobile ? (
                        <MobileDateTimePicker
                          id="repair-create-deadline"
                          label="Hạn hoàn thành"
                          value={formData.deadline}
                          min={getAuditDateTimeInputValue()}
                          onChange={(deadline) =>
                            setFormData((current) => ({ ...current, deadline }))
                          }
                        />
                      ) : (
                        <input
                          id="repair-create-deadline"
                          type="datetime-local"
                          className="repair-form-select"
                          required
                          min={getAuditDateTimeInputValue()}
                          value={formData.deadline}
                          onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                        />
                      )}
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
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
