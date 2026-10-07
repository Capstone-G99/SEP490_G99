import React, { useState } from 'react';
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import { 
  Download, ArrowRightLeft, Plus, Warehouse, AlertTriangle, 
  Clock, Verified, ZoomIn, ZoomOut, ArrowUp, CheckCircle, 
  LibraryBig, QrCode, X, ChevronDown
} from "lucide-react";
import "./WarehouseLocation.css";

const Bin = ({ label, status, isSelected, onClick }) => {
  return (
    <div 
      className={`wl-bin ${status} ${isSelected ? 'selected' : ''}`}
      title={`${label}: ${status === 'empty' ? 'Còn trống' : status === 'almost' ? 'Sắp đầy' : 'Đã đầy'}`}
      onClick={onClick}
    >
      {label}
    </div>
  );
};

const getBinStatus = (binId) => {
  if (binId === "B2-3") return "empty";
  if (binId.endsWith("-1") || binId.endsWith("-6")) return (binId.includes("A2") || binId.includes("B6") || binId.includes("B8") || binId.includes("A6") || binId.includes("A1-4")) ? "empty" : "full";
  if (binId.endsWith("-5")) return (binId.includes("A2") || binId.includes("A3") || binId.includes("A8") || binId.includes("B2")) ? "empty" : (binId.includes("A7") || binId.includes("B5") || binId.includes("B7") || binId.includes("B8") || binId.includes("A1") || binId.includes("B1")) ? "almost" : "full";
  if (binId.endsWith("-4")) return (binId.includes("A1") || binId.includes("A4") || binId.includes("A7") || binId.includes("A8") || binId.includes("B4") || binId.includes("B6") || binId.includes("B7")) ? "empty" : (binId.includes("A3") || binId.includes("A5") || binId.includes("A6") || binId.includes("B2") || binId.includes("B5")) ? "almost" : "full";
  if (binId.endsWith("-3")) return (binId.includes("A2") || binId.includes("A5") || binId.includes("A6") || binId.includes("A7") || binId.includes("A8") || binId.includes("B1") || binId.includes("B5")) ? "empty" : (binId.includes("A1") || binId.includes("A3") || binId.includes("B3") || binId.includes("B7") || binId.includes("B8")) ? "almost" : "full";
  if (binId.endsWith("-2")) return (binId.includes("A1") || binId.includes("A3") || binId.includes("A4") || binId.includes("A5") || binId.includes("A6") || binId.includes("B1") || binId.includes("B6") || binId.includes("B8")) ? "empty" : (binId.includes("A8") || binId.includes("B4") || binId.includes("B5")) ? "almost" : "full";
  return (binId.includes("A2") || binId.includes("A7") || binId.includes("A8") || binId.includes("B1") || binId.includes("B2") || binId.includes("B4") || binId.includes("B7") || binId.includes("B8")) ? "empty" : (binId.includes("A4") || binId.includes("B5")) ? "almost" : "full";
};

const generateBinData = (binId) => {
  const isBlock1 = binId.startsWith('A');
  const type = isBlock1 ? 'Piano Điện / Electone' : 'Piano Cơ (Upright/Grand)';
  const status = getBinStatus(binId);
  let itemName = "Không có đàn";
  let quantity = 0;
  let capacity = isBlock1 ? "8 Đàn" : "4 Đàn";
  let maxQuantity = isBlock1 ? 8 : 4; 
  
  const hash = binId.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const block1Items = ["KORG C660C", "YAMAHA CVP202", "KAWAI CA18C", "CASIO AP200", "ELECTONE ELS 01U"];
  const block2Items = ["YAMAHA U2H (Upright)", "ATLAS NA305 (Upright)", "YAMAHA U3H (Upright)", "YAMAHA UX", "STEINMEYER TS100"];

  if (status === "full") {
    itemName = isBlock1 ? block1Items[hash % block1Items.length] : block2Items[hash % block2Items.length];
    quantity = maxQuantity;
  } else if (status === "almost") {
    itemName = isBlock1 ? block1Items[(hash + 1) % block1Items.length] : block2Items[(hash + 1) % block2Items.length];
    quantity = Math.floor(maxQuantity * 0.7) + (hash % 2);
  }

  const [, row] = binId.split('-');
  const coord = `Dãy ${binId.substring(0, 2)} • Hàng ${row} • Tầng ${row}`;
  
  let statusText = "Trống 100% (Khả dụng ngay)";
  let statusColor = "var(--green)";
  let statusBg = "var(--green-light)";
  
  if (status === "full") {
    statusText = "Đã Đầy (100%)";
    statusColor = "var(--text-secondary)";
    statusBg = "var(--border-light)";
  } else if (status === "almost") {
    statusText = `Sắp đầy (${Math.round((quantity/maxQuantity)*100)}%)`;
    statusColor = "var(--orange)";
    statusBg = "var(--orange-light)";
  }

  return {
    id: binId,
    status,
    statusText,
    statusColor,
    statusBg,
    zone: isBlock1 ? "Block 1 (Phía Bắc) • Zone 1" : "Block 2 (Phía Nam) • Zone 2",
    type,
    itemName,
    quantity,
    maxQuantity,
    capacity,
    unit: "Đàn",
    coord
  };
};

export default function WarehouseLocation() {
  const [selectedBin, setSelectedBin] = useState("B2-3");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const binData = generateBinData(selectedBin);

  const handleBinClick = (binId) => {
    setSelectedBin(binId);
    setIsModalOpen(true);
  };

  const renderRow = (rowNum, blockId, isSelectedRow) => {
    const r = `R0${rowNum}`;
    const p = blockId === 1 ? 'A' : 'B';
    const isSelected = (binId) => selectedBin === binId;
    const getStatus = (binId) => getBinStatus(binId);

    return (
      <div className={`wl-row ${isSelectedRow ? 'selected' : ''}`} key={rowNum}>
        <div className={`wl-row-label ${isSelectedRow ? 'selected' : ''}`}>T.0{rowNum}</div>
        <div className="wl-row-content">
          <div className="wl-bin-single">
            <Bin label={`${p}1-${rowNum}`} status={getStatus(`${p}1-${rowNum}`)} isSelected={isSelected(`${p}1-${rowNum}`)} onClick={() => handleBinClick(`${p}1-${rowNum}`)} />
          </div>
          <div className="wl-path-divider">|</div>
          <div className="wl-bin-double">
            <Bin label={`${p}2-${rowNum}`} status={getStatus(`${p}2-${rowNum}`)} isSelected={isSelected(`${p}2-${rowNum}`)} onClick={() => handleBinClick(`${p}2-${rowNum}`)} />
            <Bin label={`${p}3-${rowNum}`} status={getStatus(`${p}3-${rowNum}`)} isSelected={isSelected(`${p}3-${rowNum}`)} onClick={() => handleBinClick(`${p}3-${rowNum}`)} />
          </div>
          <div className="wl-path-divider">|</div>
          <div className="wl-bin-double">
            <Bin label={`${p}4-${rowNum}`} status={getStatus(`${p}4-${rowNum}`)} isSelected={isSelected(`${p}4-${rowNum}`)} onClick={() => handleBinClick(`${p}4-${rowNum}`)} />
            <Bin label={`${p}5-${rowNum}`} status={getStatus(`${p}5-${rowNum}`)} isSelected={isSelected(`${p}5-${rowNum}`)} onClick={() => handleBinClick(`${p}5-${rowNum}`)} />
          </div>
          <div className="wl-path-divider">|</div>
          <div className="wl-bin-double">
            <Bin label={`${p}6-${rowNum}`} status={getStatus(`${p}6-${rowNum}`)} isSelected={isSelected(`${p}6-${rowNum}`)} onClick={() => handleBinClick(`${p}6-${rowNum}`)} />
            <Bin label={`${p}7-${rowNum}`} status={getStatus(`${p}7-${rowNum}`)} isSelected={isSelected(`${p}7-${rowNum}`)} onClick={() => handleBinClick(`${p}7-${rowNum}`)} />
          </div>
          <div className="wl-path-divider">|</div>
          <div className="wl-bin-single">
            <Bin label={`${p}8-${rowNum}`} status={getStatus(`${p}8-${rowNum}`)} isSelected={isSelected(`${p}8-${rowNum}`)} onClick={() => handleBinClick(`${p}8-${rowNum}`)} />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="personnel-content">
          {/* Header Section */}
          <div className="wl-header">
            <div className="wl-title-wrapper">
              <div className="wl-title-mark" />
              <div className="wl-title-content">
                <h1>Sơ Đồ Kho Trung Tâm & Quản Lý Vị Trí Lưu Kho</h1>
                <p>Bản đồ mặt bằng trực quan theo thời gian thực, giám sát công suất, vị trí lắp đầy, ô lưu trữ và điều chuyển nội bộ trong Tổng Kho Đàn Piano.</p>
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
              <button className="wl-btn wl-btn-accent">
                <Plus size={18} />
                Thiết Lập Vị Trí Mới
              </button>
            </div>
          </div>

          {/* Top KPI Summary Cards */}
          <div className="wl-kpi-grid">
            <div className="wl-kpi-card">
              <div className="wl-kpi-header">
                <span className="wl-kpi-title">Tổng Công Suất Kho</span>
                <div className="wl-kpi-icon wl-kpi-icon-1"><Warehouse size={20} /></div>
              </div>
              <div className="wl-kpi-value-row">
                <span className="wl-kpi-value">252</span>
                <span className="wl-kpi-unit">/ 300 Bins</span>
              </div>
              <div className="wl-progress-bg">
                <div className="wl-progress-fill" style={{ width: '84%', background: '#904d00' }}></div>
              </div>
              <div className="wl-kpi-footer">
                <span>Tỷ lệ lấp đầy tổng thể</span>
                <span style={{ color: '#904d00', fontWeight: '600' }}>84.0%</span>
              </div>
            </div>

            <div className="wl-kpi-card">
              <div className="wl-kpi-header">
                <span className="wl-kpi-title">Khu Vực Quá Tải (&gt;90%)</span>
                <div className="wl-kpi-icon wl-kpi-icon-2"><AlertTriangle size={20} /></div>
              </div>
              <div className="wl-kpi-value-row">
                <span className="wl-kpi-value warning">18</span>
                <span className="wl-kpi-unit">Ô lưu trữ</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div className="wl-kpi-badge" style={{ alignSelf: 'flex-start' }}>
                  <ArrowUp size={14} /> Ưu tiên Dãy A2, B2 (Còn trống)
                </div>
                <div className="wl-kpi-text-info" style={{ fontSize: '10px' }}>
                  <span style={{ color: 'var(--orange)', fontWeight: '700' }}>Không nên chuyển:</span> Dãy A1, A3, B4 (Đã đầy 100%)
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
                  <div className="wl-map-desc">Sơ đồ trực quan các dãy kệ pallet & bins phân chia theo Block 1 và Block 2.</div>
                </div>
                <div className="wl-legend">
                  <div className="wl-legend-item"><div className="wl-legend-color" style={{ background: '#6fc276' }}/> Còn trống</div>
                  <div className="wl-legend-item"><div className="wl-legend-color" style={{ background: '#f7d679' }}/> Sắp đầy</div>
                  <div className="wl-legend-item"><div className="wl-legend-color" style={{ background: '#d1d5db' }}/> Đã đầy</div>
                </div>
              </div>
              <div className="wl-map-controls">
                <span>Hiển thị:</span>
                <button className="wl-map-filter active">Tất cả dãy</button>
                <button className="wl-map-filter">Block 1</button>
                <button className="wl-map-filter">Block 2</button>
                <div className="wl-map-divider" />
                <button className="wl-map-zoom" title="Phóng to"><ZoomIn size={18} /></button>
                <button className="wl-map-zoom" title="Thu nhỏ"><ZoomOut size={18} /></button>
              </div>
            </div>

            <div className="wl-main-grid">
              {/* Canvas Area */}
              <div className="wl-canvas">
                <div className="wl-canvas-inner">
                  
                  {/* Block 1 */}
                  <div className="wl-block">
                    <div className="wl-block-header">
                      <div className="wl-block-title">
                        <span className="wl-block-badge wl-block-badge-1">Block 1</span>
                        <span className="wl-block-name">Khu Vực Phía Bắc (Kho Piano Điện & Electone)</span>
                      </div>
                      <span className="wl-block-meta">6 Hàng (Tầng 1-6) × 7 Dãy Kệ</span>
                    </div>

                    <div className="wl-col-headers">
                      <div className="wl-col-row-label">Hàng</div>
                      <div className="wl-col-aisle-narrow">Dãy A1</div>
                      <div className="wl-col-path">Lối 1</div>
                      <div className="wl-col-aisle-wide">Dãy A2 - A3</div>
                      <div className="wl-col-path">Lối 2</div>
                      <div className="wl-col-aisle-wide">Dãy A4 - A5</div>
                      <div className="wl-col-path">Lối 3</div>
                      <div className="wl-col-aisle-wide">Dãy A6 - A7</div>
                      <div className="wl-col-path">Lối 4</div>
                      <div className="wl-col-aisle-narrow">Dãy A8</div>
                    </div>

                    <div className="wl-row-group">
                      {[6, 5, 4, 3, 2, 1].map(r => renderRow(r, 1, false))}
                    </div>

                    <div className="wl-main-path">
                      LỐI ĐI CHÍNH (MAIN AISLE FOR PIANO MOVING) • PHÂN ĐỊNH ZONE 1 & ZONE 2
                    </div>
                  </div>

                  {/* Block 2 */}
                  <div className="wl-block">
                    <div className="wl-block-header">
                      <div className="wl-block-title">
                        <span className="wl-block-badge wl-block-badge-2">Block 2</span>
                        <span className="wl-block-name">Khu Vực Phía Nam (Kho Piano Cơ Upright & Grand)</span>
                      </div>
                      <span className="wl-block-meta">6 Hàng (Tầng 1-6) × 7 Dãy Kệ</span>
                    </div>

                    <div className="wl-col-headers">
                      <div className="wl-col-row-label">Hàng</div>
                      <div className="wl-col-aisle-narrow">Dãy B1</div>
                      <div className="wl-col-path">Lối 1</div>
                      <div className="wl-col-aisle-wide">Dãy B2 - B3</div>
                      <div className="wl-col-path">Lối 2</div>
                      <div className="wl-col-aisle-wide">Dãy B4 - B5</div>
                      <div className="wl-col-path">Lối 3</div>
                      <div className="wl-col-aisle-wide">Dãy B6 - B7</div>
                      <div className="wl-col-path">Lối 4</div>
                      <div className="wl-col-aisle-narrow">Dãy B8</div>
                    </div>

                    <div className="wl-row-group">
                      {[6, 5, 4, 3, 2, 1].map(r => renderRow(r, 2, r === 3 && selectedBin.includes("B2-3")))}
                    </div>
                  </div>

                </div>
              </div>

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
                        {binData.status === "empty" ? "Còn Trống" : binData.status === "almost" ? "Sắp Đầy" : "Đã Đầy"}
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
                          <span className="wl-detail-sub">Tọa độ chuẩn: {binData.id}-H0{binData.id.split('-')[1]}-T0{binData.id.split('-')[1]}</span>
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
                        <span className="wl-detail-value">{binData.capacity}</span>
                      </div>
                      <div className="wl-detail-row">
                        <span className="wl-detail-label">Số lượng hiện tại:</span>
                        <span className="wl-detail-value">
                          {binData.quantity} / {binData.maxQuantity} <span style={{ fontWeight: 'normal', color: 'var(--text-muted)' }}>{binData.unit}</span>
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
                      <button 
                        className="wl-btn wl-btn-primary wl-btn-full"
                        onClick={() => {
                          setIsModalOpen(false);
                          setIsTransferModalOpen(true);
                        }}
                      >
                        <ArrowRightLeft size={16} /> Điều chuyển đàn từ ô này
                      </button>
                      <button 
                        className="wl-btn wl-btn-outline wl-btn-full"
                        onClick={() => {
                          setIsModalOpen(false);
                          setIsAdjustModalOpen(true);
                        }}
                      >
                        <AlertTriangle size={16} /> Ghi nhận hao hụt / Điều chỉnh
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
                    <span className="wl-stats-meta">120 Ô Bins</span>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Block 1 (Phía Bắc)</span>
                      <span className="wl-stat-val">54 / 60 ô (90%)</span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div className="wl-stat-bar-fill-1" style={{ width: '90%' }}></div>
                    </div>
                  </div>
                  <div className="wl-stat-row">
                    <div className="wl-stat-labels">
                      <span className="wl-stat-label">Block 2 (Phía Nam)</span>
                      <span className="wl-stat-val">46 / 60 ô (76.7%)</span>
                    </div>
                    <div className="wl-stat-bar-bg">
                      <div className="wl-stat-bar-fill-2" style={{ width: '76.7%' }}></div>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          </div>
        </div>

        {isTransferModalOpen && (
          <div className="wl-modal-overlay">
            <div className="wl-modal-container">
              <div className="wl-modal-header">
                <h2 className="wl-modal-title"><ArrowRightLeft size={20} color="var(--primary)" /> Luân Chuyển Tồn Kho</h2>
                <button className="wl-modal-close" onClick={() => setIsTransferModalOpen(false)}><X size={20} /></button>
              </div>
              <div className="wl-modal-body">
                <div className="wl-transfer-info">
                  <div className="wl-transfer-direction">
                    <div className="wl-transfer-bin">
                      <div className="wl-transfer-bin-label">Từ vị trí gốc</div>
                      <div className="wl-transfer-bin-value">{binData.id}</div>
                    </div>
                    <div className="wl-transfer-arrow">
                      <ArrowRightLeft size={20} />
                    </div>
                    <div className="wl-transfer-bin" style={{ background: '#f0fdf4', borderColor: '#bbf7d0' }}>
                      <div className="wl-transfer-bin-label" style={{ color: 'var(--green)' }}>Đến vị trí đích</div>
                      <div className="wl-select-wrapper" style={{ marginTop: '4px' }}>
                        <select className="wl-form-control" style={{ fontWeight: 800, color: 'var(--green)', border: 'none', background: 'transparent', padding: '0', textAlign: 'center' }} defaultValue="Showroom">
                          <option>A1-2 (Tầng 2)</option>
                          <option>B4-1 (Tầng 1)</option>
                          <option>Showroom</option>
                        </select>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="wl-form-group">
                  <label>Chọn mặt hàng cần chuyển ({binData.quantity} sản phẩm khả dụng)</label>
                  <div className="wl-item-picker">
                    {Array.from({ length: Math.min(binData.quantity, 3) }).map((_, idx) => (
                      <label key={idx} className={`wl-item-row ${idx === 0 ? 'selected' : ''}`}>
                        <input type="checkbox" className="wl-checkbox" defaultChecked={idx === 0} />
                        <div className="wl-item-details">
                          <span className="wl-item-name">{binData.itemName}</span>
                          <span className="wl-item-serial">Serial: SR-{Math.floor(Math.random() * 1000000)}</span>
                        </div>
                      </label>
                    ))}
                    {binData.quantity === 0 && (
                      <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>Không có sản phẩm nào để chuyển.</div>
                    )}
                  </div>
                </div>

                <div className="wl-form-group">
                  <label>Ghi chú (Không bắt buộc)</label>
                  <textarea className="wl-form-control wl-note-area" placeholder="Lý do chuyển, người yêu cầu..."></textarea>
                </div>
              </div>
              <div className="wl-modal-footer">
                <button className="wl-btn wl-btn-outline" onClick={() => setIsTransferModalOpen(false)}>Hủy Bỏ</button>
                <button className="wl-btn wl-btn-primary" onClick={() => setIsTransferModalOpen(false)} disabled={binData.quantity === 0}>Xác Nhận Chuyển</button>
              </div>
            </div>
          </div>
        )}

        {isAdjustModalOpen && (
          <div className="wl-modal-overlay">
            <div className="wl-modal-container">
              <div className="wl-modal-header">
                <h2 className="wl-modal-title"><AlertTriangle size={20} color="var(--orange)" /> Ghi Nhận Hao Hụt & Điều Chỉnh</h2>
                <button className="wl-modal-close" onClick={() => setIsAdjustModalOpen(false)}><X size={20} /></button>
              </div>
              <div className="wl-modal-body">
                <div className="wl-form-group">
                  <label>Vị trí kiểm kê</label>
                  <input type="text" className="wl-form-control" value={binData.id} disabled />
                </div>
                
                <div className="wl-form-group">
                  <label>Sản phẩm bị ảnh hưởng</label>
                  <div className="wl-select-wrapper">
                    <select className="wl-form-control">
                      {Array.from({ length: Math.max(1, binData.quantity) }).map((_, idx) => (
                        <option key={`adj-${idx}`}>{binData.itemName} - Serial: SR-{Math.floor(Math.random() * 1000000)}</option>
                      ))}
                    </select>
                    <ChevronDown size={16} className="wl-select-icon" />
                  </div>
                </div>

                <div className="wl-form-group">
                  <label>Loại điều chỉnh</label>
                  <div className="wl-select-wrapper">
                    <select className="wl-form-control" defaultValue="damage">
                      <option value="missing">Mất mát / Thất thoát (-1)</option>
                      <option value="damage">Hư hỏng / Trầy xước (Cập nhật tình trạng)</option>
                      <option value="found">Tìm thấy thừa (+1)</option>
                    </select>
                    <ChevronDown size={16} className="wl-select-icon" />
                  </div>
                </div>

                <div className="wl-form-group">
                  <label>Mô tả chi tiết nguyên nhân</label>
                  <textarea className="wl-form-control wl-note-area" placeholder="Ví dụ: Đàn bị xước sơn góc phải do vận chuyển..."></textarea>
                </div>
              </div>
              <div className="wl-modal-footer">
                <button className="wl-btn wl-btn-outline" onClick={() => setIsAdjustModalOpen(false)}>Hủy Bỏ</button>
                <button className="wl-btn wl-btn-accent" onClick={() => setIsAdjustModalOpen(false)} style={{ background: 'var(--orange)', borderColor: 'var(--orange)' }}>Lưu Biên Bản Điều Chỉnh</button>
              </div>
            </div>
          </div>
        )}

        <Footer />
      </main>
    </div>
  );
}
