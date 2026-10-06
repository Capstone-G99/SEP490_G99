import React, { useState } from 'react';
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { useEffect } from "react";
import instrumentService from "../../api/instrumentService";
import { warehouseLocationService, warehouseService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import { 
  Download, ArrowRightLeft, Plus, Warehouse, AlertTriangle, 
  Clock, Verified, ZoomIn, ZoomOut, ArrowUp, CheckCircle, 
  LibraryBig, QrCode, X
} from "lucide-react";
import "./WarehouseLocation.css";

// Helper components for the Grid Map
const Bin = ({ label, status, isSelected, onClick }) => {
  return (
    <div 
      className={`wl-bin ${status} ${isSelected ? 'selected' : ''}`}
      title={`${label}: ${status === 'empty' ? 'Còn trống' : 'Có đàn'}`}
      onClick={onClick}
    >
      {label}
    </div>
  );
};

export default function WarehouseLocation() {
  const [warehouses, setWarehouses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [instruments, setInstruments] = useState([]);
  const [selectedBin, setSelectedBin] = useState(null);
  const [warehouseFilter, setWarehouseFilter] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [locationForm, setLocationForm] = useState({ warehouseId: "", locationCode: "", locationName: "" });
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [error, setError] = useState("");

  const loadData = async () => {
    setError("");
    try {
      const [warehouseResult, locationResult, instrumentResult] = await Promise.all([
        warehouseService.getAll(),
        warehouseLocationService.getAll(),
        instrumentService.getEveryItem(),
      ]);
      setWarehouses(warehouseResult);
      setLocations(locationResult);
      setInstruments(instrumentResult);
      setSelectedBin((current) => current || locationResult[0]?.locationId || null);
    } catch (cause) {
      setError(apiErrorMessage(cause));
    }
  };
  useEffect(() => { loadData(); }, []);

  const getCount = (locationId) => instruments.filter((item) => item.locationId === locationId).length;
  const selectedLocation = locations.find((item) => item.locationId === selectedBin);
  const quantity = selectedLocation ? getCount(selectedLocation.locationId) : 0;
  const occupiedLocations = locations.filter((item) => getCount(item.locationId) > 0).length;
  const binData = {
    id: selectedLocation?.locationCode || "-",
    status: quantity > 0 ? "full" : "empty",
    statusColor: quantity > 0 ? "var(--text-secondary)" : "var(--green)",
    statusBg: quantity > 0 ? "var(--border-light)" : "var(--green-light)",
    coord: selectedLocation?.locationCode || "-",
    zone: warehouses.find((item) => item.warehouseId === selectedLocation?.warehouseId)?.warehouseName || "-",
    itemName: instruments.filter((item) => item.locationId === selectedBin).map((item) => item.inventoryNumber).join(", ") || "Khong co nhac cu",
    quantity,
    statusText: quantity > 0 ? "Dang luu tru" : "Con trong",
  };

  const handleBinClick = (locationId) => {
    setSelectedBin(locationId);
    setIsModalOpen(true);
  };
  const createLocation = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await warehouseLocationService.create({
        warehouseId: Number(locationForm.warehouseId),
        locationCode: locationForm.locationCode.trim(),
        locationName: locationForm.locationName.trim() || null,
      });
      setIsCreateOpen(false);
      setLocationForm({ warehouseId: "", locationCode: "", locationName: "" });
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tạo vị trí."));
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="personnel-content">
          {error && <p className="login-error" role="alert">{error}</p>}
          {/* Header Section */}
          <div className="wl-header">
            <div className="wl-title-wrapper">
              <div className="wl-title-mark" />
              <div className="wl-title-content">
                <h1>Sơ Đồ Kho Trung Tâm & Quản Lý Vị Trí Lưu Kho</h1>
                <p>Danh sách kho và vị trí lưu trữ được cập nhật từ backend.</p>
              </div>
            </div>
            <div className="wl-actions">
              <button className="wl-btn wl-btn-outline">
                <Download size={18} />
                Xuất Báo Cáo Mặt Bằng PDF/Excel
              </button>
              <button className="wl-btn wl-btn-primary">
                <ArrowRightLeft size={18} />
                Điều Chuyển Vị Trí Lưu Kho
              </button>
              <button className="wl-btn wl-btn-accent" onClick={() => setIsCreateOpen(true)}>
                <Plus size={18} />
                Thiết Lập Vị Trí Mới
              </button>
            </div>
          </div>

          {/* Top KPI Summary Cards */}
          <div className="wl-kpi-grid">
            <div className="wl-kpi-card">
              <div className="wl-kpi-header">
                <span className="wl-kpi-title">Vị trí đang sử dụng</span>
                <div className="wl-kpi-icon wl-kpi-icon-1"><Warehouse size={20} /></div>
              </div>
              <div className="wl-kpi-value-row">
                <span className="wl-kpi-value">{occupiedLocations}</span>
                <span className="wl-kpi-unit">/ {locations.length} vị trí</span>
              </div>
              <div className="wl-progress-bg">
                <div className="wl-progress-fill" style={{ width: locations.length ? `${occupiedLocations / locations.length * 100}%` : '0%', background: '#904d00' }}></div>
              </div>
              <div className="wl-kpi-footer">
                <span>Tỷ lệ vị trí có đàn</span>
                <span style={{ color: '#904d00', fontWeight: '600' }}>{locations.length ? Math.round(occupiedLocations / locations.length * 100) : 0}%</span>
              </div>
            </div>

            <div className="wl-kpi-card">
              <div className="wl-kpi-header">
                <span className="wl-kpi-title">Sức chứa tối đa</span>
                <div className="wl-kpi-icon wl-kpi-icon-2"><AlertTriangle size={20} /></div>
              </div>
              <div className="wl-kpi-value-row">
                <span className="wl-kpi-value warning">—</span>
                <span className="wl-kpi-unit">Ô lưu trữ</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div className="wl-kpi-badge" style={{ alignSelf: 'flex-start' }}>
                  <ArrowUp size={14} /> Chưa có dữ liệu sức chứa
                </div>
                <div className="wl-kpi-text-info" style={{ fontSize: '10px' }}>
                  <span style={{ color: 'var(--orange)', fontWeight: '700' }}>Hiện có {locations.length} vị trí từ backend</span>
                </div>
              </div>
            </div>
          </div>

          {/* Map Container */}
          <div className="wl-map-container">
            <div className="wl-map-header">
              <div className="wl-map-title-wrapper">
                <div>
                  <div className="wl-map-title-inner">
                    <div className="wl-map-title-dot" />
                    Bản Đồ Mặt Bằng Tổng Thể Kho Hàng (Warehouse Grid Layout)
                  </div>
                  <div className="wl-map-desc">Các vị trí hiện có trong từng kho.</div>
                </div>
                <div className="wl-legend">
                  <div className="wl-legend-item"><div className="wl-legend-color" style={{ background: '#6fc276' }}/> Còn trống</div>
                  <div className="wl-legend-item"><div className="wl-legend-color" style={{ background: '#d1d5db' }}/> Có đàn</div>
                </div>
              </div>
              <div className="wl-map-controls">
                <span>Hiển thị:</span>
                <button className={`wl-map-filter ${warehouseFilter === null ? "active" : ""}`} onClick={() => setWarehouseFilter(null)}>Tất cả dãy</button>
                {warehouses.slice(0, 2).map((warehouse, index) => <button key={warehouse.warehouseId} className={`wl-map-filter ${warehouseFilter === warehouse.warehouseId ? "active" : ""}`} onClick={() => setWarehouseFilter(warehouse.warehouseId)}>Kho {index + 1}</button>)}
                <div className="wl-map-divider" />
                <button className="wl-map-zoom" title="Phóng to"><ZoomIn size={18} /></button>
                <button className="wl-map-zoom" title="Thu nhỏ"><ZoomOut size={18} /></button>
              </div>
            </div>

            <div className="wl-main-grid">
              {/* Canvas Area */}
              <div className="wl-canvas">
                <div className="wl-canvas-inner">
                  
                  {warehouses.filter((warehouse) => warehouseFilter === null || warehouse.warehouseId === warehouseFilter).map((warehouse, index) => (
                    <div className="wl-block" key={warehouse.warehouseId}>
                      <div className="wl-block-header">
                        <div className="wl-block-title">
                          <span className={`wl-block-badge wl-block-badge-${index % 2 + 1}`}>Kho {index + 1}</span>
                          <span className="wl-block-name">{warehouse.warehouseName}</span>
                        </div>
                        <span className="wl-block-meta">{locations.filter((item) => item.warehouseId === warehouse.warehouseId).length} vi tri</span>
                      </div>
                      <div className="wl-row-group">
                        <div className="wl-row">
                          <div className="wl-row-content">
                            {locations.filter((item) => item.warehouseId === warehouse.warehouseId).map((location) => (
                              <div className="wl-bin-single" key={location.locationId}>
                                <Bin label={location.locationCode} status={getCount(location.locationId) > 0 ? "full" : "empty"} isSelected={selectedBin === location.locationId} onClick={() => handleBinClick(location.locationId)} />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                </div>
              </div>

              {/* Inspector Panel */}
              <div className="wl-sidebar">
                <div className={`wl-inspector-wrapper ${isModalOpen ? 'open' : ''}`}>
                  <div className="wl-inspector-modal-overlay" onClick={() => setIsModalOpen(false)}></div>
                  <div className="wl-inspector-card">
                    <button className="wl-inspector-close-btn" onClick={() => setIsModalOpen(false)}>
                      <X size={16} />
                    </button>
                    <div className="wl-inspector-header">
                      <div className="wl-inspector-title">
                        <LibraryBig size={18} /> Chi Tiết Ô Kệ Đang Chọn
                      </div>
                      <span className="wl-inspector-status" style={{ color: binData.statusColor, backgroundColor: binData.statusBg, borderColor: binData.statusColor }}>
                        {binData.status === "empty" ? "Còn Trống" : "Có Đàn"}
                      </span>
                    </div>
                    <div className="wl-detail-list">
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Mã vị trí (Bin ID):</span>
                        <span className="wl-detail-value">{binData.id}</span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Hệ tọa độ giao:</span>
                        <span className="wl-detail-value">
                          {binData.coord}
                          <span className="wl-detail-sub">Mã vị trí trong hệ thống</span>
                        </span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Khu vực kho:</span>
                        <span className="wl-detail-value">{binData.zone}</span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Mặt hàng đang lưu:</span>
                        <span className="wl-detail-value" style={{ color: binData.quantity > 0 ? "var(--primary)" : "var(--text)" }}>
                          {binData.itemName}
                        </span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Sức chứa tối đa:</span>
                        <span className="wl-detail-value">Chưa cấu hình</span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Số lượng hiện tại:</span>
                        <span className="wl-detail-value">
                          {binData.quantity} <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>đàn</span>
                        </span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Trạng thái lấp đầy:</span>
                        <span className="wl-detail-value" style={{ color: binData.statusColor }}>
                          {binData.statusText}
                        </span>
                      </div>
                    </div>
                    <div className="wl-inspector-actions">
                      <button className="wl-btn wl-btn-primary wl-btn-full">
                        <ArrowRightLeft size={16} /> Điều chuyển đàn vào ô này
                      </button>
                      <button className="wl-btn wl-btn-outline wl-btn-full">
                        <QrCode size={16} /> In Tem Mã Vạch Tọa Độ
                      </button>
                    </div>
                  </div>
                </div>

                <div className="wl-stats-card">
                  <div className="wl-stats-header">
                    Tổng Hợp 2 Khối Kệ
                    <span className="wl-stats-meta">{locations.length} vị trí</span>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">{warehouses[0]?.warehouseName || "Kho 1"}</span>
                      <span className="wl-stat-val">{warehouses[0] ? locations.filter((item) => item.warehouseId === warehouses[0].warehouseId && getCount(item.locationId) > 0).length : 0} / {warehouses[0] ? locations.filter((item) => item.warehouseId === warehouses[0].warehouseId).length : 0}</span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div className="wl-stat-bar-fill-1" style={{ width: warehouses[0] ? `${100 * locations.filter((item) => item.warehouseId === warehouses[0].warehouseId && getCount(item.locationId) > 0).length / Math.max(1, locations.filter((item) => item.warehouseId === warehouses[0].warehouseId).length)}%` : '0%' }}></div>
                    </div>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">{warehouses[1]?.warehouseName || "Kho 2"}</span>
                      <span className="wl-stat-val">{warehouses[1] ? locations.filter((item) => item.warehouseId === warehouses[1].warehouseId && getCount(item.locationId) > 0).length : 0} / {warehouses[1] ? locations.filter((item) => item.warehouseId === warehouses[1].warehouseId).length : 0}</span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div className="wl-stat-bar-fill-2" style={{ width: warehouses[1] ? `${100 * locations.filter((item) => item.warehouseId === warehouses[1].warehouseId && getCount(item.locationId) > 0).length / Math.max(1, locations.filter((item) => item.warehouseId === warehouses[1].warehouseId).length)}%` : '0%' }}></div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        <Footer />
      </main>
      {isCreateOpen && (
        <div className="im-modal-overlay">
          <form className="im-modal" onSubmit={createLocation}>
            <div className="im-modal-header"><h3 className="im-modal-title">Thiết lập vị trí mới</h3><button type="button" className="im-close-btn" onClick={() => setIsCreateOpen(false)}><X size={20} /></button></div>
            <div className="im-modal-body">
              <div className="im-form-group"><label>Kho</label><select required className="im-select" value={locationForm.warehouseId} onChange={(event) => setLocationForm({ ...locationForm, warehouseId: event.target.value })}><option value="">Chọn kho</option>{warehouses.map((warehouse) => <option key={warehouse.warehouseId} value={warehouse.warehouseId}>{warehouse.warehouseName}</option>)}</select></div>
              <div className="im-form-group"><label>Mã vị trí</label><input required className="im-input" value={locationForm.locationCode} onChange={(event) => setLocationForm({ ...locationForm, locationCode: event.target.value })} /></div>
              <div className="im-form-group"><label>Tên vị trí</label><input className="im-input" value={locationForm.locationName} onChange={(event) => setLocationForm({ ...locationForm, locationName: event.target.value })} /></div>
            </div>
            <div className="im-modal-footer"><button type="button" className="im-btn im-btn-outline" onClick={() => setIsCreateOpen(false)}>Hủy</button><button type="submit" className="im-btn im-btn-primary">Lưu</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
