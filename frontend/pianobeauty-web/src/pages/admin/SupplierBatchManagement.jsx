import { useState } from "react";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import { Footer } from "../../components/footer/Footer";
import {
  Download,
  Table,
  PlusCircle,
  Building2,
  Warehouse,
  Music,
  Archive,
  ChevronDown,
  Search,
  Database,
  ArrowRight,
  CheckCircle,
  X,
  ShieldCheck,
  Save,
  Upload,
  RefreshCw,
  Check,
  Piano
} from "lucide-react";
import "./PersonnelManagement.css"; 
import "./SupplierBatchManagement.css";

export default function SupplierBatchManagement() {
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);
  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSynced, setIsSynced] = useState(false);

  const toggleModal = (show) => {
    setIsMappingModalOpen(show);
  };

  const handleSync = () => {
    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
      setIsSynced(true);
      setTimeout(() => {
        setIsSynced(false);
        toggleModal(false);
      }, 1000);
    }, 800);
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        
        <div className="sbm-container" style={{ overflowY: 'auto' }}>
          {/* Header */}
          <div className="sbm-header">
            <div>
              <h1 className="sbm-title">Quản Lý Nhà Cung Cấp & Lô Hàng</h1>
              <p className="sbm-subtitle">
                Quản lý lô đàn piano đã qua sử dụng nhập từ đối tác (Epco, Takato, Hamana), điều phối mã lô (Ep 17, Ep 18, Takato 6) và tự động ánh xạ cấu trúc bảng tính Excel vào cơ sở dữ liệu nhạc cụ chuẩn hóa.
              </p>
            </div>
            <div className="sbm-header-actions">
              <button className="sbm-btn sbm-btn-outline" type="button">
                <Download size={18} color="#475569" />
                <span>Xuất Dữ Liệu Lô Hàng (CSV)</span>
              </button>
              <button
                onClick={() => toggleModal(true)}
                className="sbm-btn sbm-btn-outline" type="button">
                <span className="sbm-animate-ping" style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d8b4fe' }}></span>
                <Table size={18} color="#9333ea" />
                <span>📥 Nhập Dữ Liệu Excel Thông Minh</span>
                <span className="sbm-badge sbm-badge-green">Tự Động</span>
              </button>
              <button
                onClick={() => setIsReceiveModalOpen(true)}
                className="sbm-btn sbm-btn-outline" type="button">
                <Piano size={18} color="#0f172a" />
                <span>Tiếp Nhận Nhạc Cụ (Mới/Cũ)</span>
              </button>
              <button className="sbm-btn sbm-btn-primary" type="button">
                <PlusCircle size={18} />
                <span>+ Tạo Lô Hàng Mới</span>
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="sbm-kpi-grid">
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Đối Tác Xuất Xưởng</span>
                  <div className="sbm-kpi-value">3 Đối Tác Chính</div>
                </div>
                <div className="sbm-kpi-icon blue"><Building2 size={22} /></div>
              </div>
            </div>
            
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Lô Đã Ghi Danh Vào Hệ Thống</span>
                  <div className="sbm-kpi-value">12 Lô Hàng</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>
            
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tổng Số Lượng Tiếp Nhận</span>
                  <div className="sbm-kpi-value">250 Đơn Vị Đã Nhận</div>
                </div>
                <div className="sbm-kpi-icon blue"><Music size={22} /></div>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <span className="sbm-badge sbm-badge-gray">142 Digital</span>
                <span className="sbm-badge sbm-badge-gray">98 Upright</span>
                <span className="sbm-badge sbm-badge-gray">10 Electone</span>
              </div>
            </div>
            
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label" style={{ color: '#9333ea' }}>Chưa Mở Thùng (Nguyên Kiện)</span>
                  <div className="sbm-kpi-value">18 Đơn Vị Nguyên Kiện</div>
                </div>
                <div className="sbm-kpi-icon green" style={{ color: '#9333ea' }}><Archive size={22} /></div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="sbm-filter-bar">
            <div className="sbm-filter-item">
              <label>Nhà Cung Cấp</label>
              <div className="sbm-input-wrapper">
                <select defaultValue="Epco">
                  <option>Tất cả NCC</option>
                  <option value="Epco">Epco (Nhật Bản)</option>
                  <option>Takato Piano Logistics</option>
                  <option>Hamana Acoustic Works</option>
                  <option>Khách lẻ thu mua</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>
            
            <div className="sbm-filter-item">
              <label>Mã Lô Hàng</label>
              <div className="sbm-input-wrapper">
                <select defaultValue="Ep 18">
                  <option>Tất cả Mã Lô</option>
                  <option value="Ep 18">Ep 18 (Đang hoạt động)</option>
                  <option>Ep 17</option>
                  <option>Takato 6</option>
                  <option>Hmn3</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Phân Loại Nhạc Cụ</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Tất cả phân loại</option>
                  <option>Piano Upright cũ</option>
                  <option>Piano điện cũ (Digital)</option>
                  <option>Electone 2 tầng</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Thương Hiệu</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Tất cả thương hiệu</option>
                  <option>YAMAHA</option>
                  <option>KAWAI</option>
                  <option>KORG</option>
                  <option>STEINMEYER</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Tình Trạng</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Tất cả tình trạng</option>
                  <option>Nguyên Kiện</option>
                  <option>Đã Kiểm Định Acoustic</option>
                  <option>Sẵn Sàng Xuất Showroom</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>Tìm Kiếm</label>
              <div className="sbm-input-wrapper">
                <Search className="sbm-input-icon left" size={18} />
                <input type="text" placeholder="Serial 2278357, U2H..." />
              </div>
            </div>
          </div>

          {/* Split View */}
          <div className="sbm-split-view">
            
            {/* Left Panel - Batches */}
            <div className="sbm-panel">
              <div className="sbm-panel-header">
                <div className="sbm-panel-title">
                  <Database color="#8f55d9" size={20} />
                  <span>Danh Sách Lô Hàng</span>
                </div>
                <span className="sbm-badge sbm-badge-gray">6 Lô Hiển Thị</span>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table">
                  <thead>
                    <tr>
                      <th>Mã Lô</th>
                      <th>Nhà Cung Cấp</th>
                      <th>SL</th>
                      <th>Tình Trạng</th>
                      <th style={{ textAlign: 'right' }}>Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="active-row" style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot active"></div>
                          <div>
                            <div className="sbm-text-bold">Ep 18</div>
                            <div className="sbm-text-muted">Lô 22-Q4</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Epco JP</span></td>
                      <td className="sbm-text-bold">15 Cây</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className="sbm-badge sbm-badge-green">Nguyên Kiện</span>
                          <span style={{ fontSize: '11px', color: '#9333ea', fontWeight: 'bold' }}>100% Đã thu tiền</span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>
                          Chi Tiết <ArrowRight size={14} style={{ marginLeft: '4px' }}/>
                        </button>
                      </td>
                    </tr>
                    
                    <tr style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot inactive"></div>
                          <div>
                            <div className="sbm-text-bold">Ep 17</div>
                            <div className="sbm-text-muted">Lô 18-Q3</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Epco JP</span></td>
                      <td className="sbm-text-bold">12 Cây</td>
                      <td><span className="sbm-badge sbm-badge-gray">Đã Mở Kiện</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem Lô</button></td>
                    </tr>
                    
                    <tr style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot inactive"></div>
                          <div>
                            <div className="sbm-text-bold">Takato 6</div>
                            <div className="sbm-text-muted">Container TK-09</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ color: '#8f55d9' }}>Takato</span></td>
                      <td className="sbm-text-bold">22 Cây</td>
                      <td><span className="sbm-badge sbm-badge-gray">Đang Phục Chế</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem Lô</button></td>
                    </tr>
                    
                    <tr style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot inactive"></div>
                          <div>
                            <div className="sbm-text-bold">Hmn3</div>
                            <div className="sbm-text-muted">Acoustic Lot 03</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-yellow" style={{ background: '#ffedd5', color: '#9a3412' }}>Hamana</span></td>
                      <td className="sbm-text-bold">8 Cây</td>
                      <td><span className="sbm-badge sbm-badge-green">Nguyên Kiện</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem Lô</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '8px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={16} color="#9333ea" />
                  Lô đang chọn: <strong>Ep 18 (Epco)</strong>
                </span>
              </div>
            </div>

            {/* Right Panel - Details */}
            <div className="sbm-panel">
              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div>
                  <div className="sbm-panel-title">
                    <Table color="#9333ea" size={22} />
                    <span>Chi Tiết Lô Hàng & Vòng Đời Nhạc Cụ</span>
                    <span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Batch: Ep 18</span>
                  </div>
                  <div className="sbm-subtitle" style={{ fontSize: '13px', marginTop: '4px' }}>
                    NCC: Epco (Japan) • 15 Nhạc cụ từ ánh xạ Excel • Định giá lô: <strong>185.000.000 ₫</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span className="sbm-badge sbm-badge-gray" style={{ padding: '4px 8px', fontSize: '12px', gap: '6px' }}>
                    <CheckCircle size={16} color="#9333ea" />
                    Đã kiểm định QC: 15/15
                  </span>
                  <button className="sbm-btn-outline" style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
                </div>
              </div>
              
              <div className="sbm-table-wrapper">
                <table className="sbm-table" style={{ whiteSpace: 'nowrap' }}>
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Nguồn (ư)</th>
                      <th>Lô</th>
                      <th>Loại Nhạc Cụ</th>
                      <th>Maker</th>
                      <th>Model</th>
                      <th>Serial</th>
                      <th>Màu / Size</th>
                      <th>Giá Vốn</th>
                      <th>Khách Hàng</th>
                      <th>Thu Tiền</th>
                      <th>Trạng Thái Kho</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5114</td>
                      <td style={{ fontWeight: 500 }}>Epco</td>
                      <td><span className="sbm-badge sbm-badge-gray">Ep 18</span></td>
                      <td>Piano Upright cũ</td>
                      <td className="sbm-text-bold">YAMAHA</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>U2H</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          2278357 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td className="sbm-text-muted">BLACK(P) / 127cm</td>
                      <td className="sbm-text-bold" style={{ fontFamily: 'monospace' }}>18.000.000 ₫</td>
                      <td style={{ fontWeight: 500 }}>Kim Phượng</td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ background: '#94a3b8', color: 'white' }}>Đã thu tiền</span></td>
                      <td><span className="sbm-badge sbm-badge-green">Đã Bán / Nguyên Kiện</span></td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(241, 245, 249, 0.3)' }}>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>4790</td>
                      <td style={{ fontWeight: 500 }}>Epco</td>
                      <td><span className="sbm-badge sbm-badge-gray">Ep 18</span></td>
                      <td>Piano Upright cũ</td>
                      <td className="sbm-text-bold">STEINMEYER</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>TS100</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          910506 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td className="sbm-text-muted">BLK / 123cm</td>
                      <td className="sbm-text-bold" style={{ fontFamily: 'monospace' }}>8.000.000 ₫</td>
                      <td style={{ fontWeight: 500 }}>Âm nhạc Đô thăng</td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ background: '#94a3b8', color: 'white' }}>Đã thu tiền</span></td>
                      <td><span className="sbm-badge sbm-badge-gray">Đang Sửa Chữa</span></td>
                    </tr>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5272</td>
                      <td style={{ fontWeight: 500 }}>Epco</td>
                      <td><span className="sbm-badge sbm-badge-gray">Ep 18</span></td>
                      <td>Piano Upright cũ</td>
                      <td className="sbm-text-bold">YAMAHA</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>U3H</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          2025624 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td className="sbm-text-muted">BLACK(P) / 131cm</td>
                      <td className="sbm-text-bold" style={{ fontFamily: 'monospace' }}>24.500.000 ₫</td>
                      <td style={{ fontWeight: 500 }}>Âm nhạc Đô thăng</td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ background: '#94a3b8', color: 'white' }}>Đã thu tiền</span></td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ color: '#166534', fontWeight: 600 }}>Sẵn Sàng Bán</span></td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(241, 245, 249, 0.3)' }}>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>4821</td>
                      <td style={{ fontWeight: 500 }}>Epco</td>
                      <td><span className="sbm-badge sbm-badge-gray">Ep 18</span></td>
                      <td>Piano Upright cũ</td>
                      <td className="sbm-text-bold">VICTOR</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>V-102</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          000237 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td className="sbm-text-muted">WALNUT / 125cm</td>
                      <td className="sbm-text-bold" style={{ fontFamily: 'monospace' }}>14.000.000 ₫</td>
                      <td style={{ fontWeight: 500 }}>A Thành (Hải Phòng)</td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ background: '#94a3b8', color: 'white' }}>Đã thu tiền</span></td>
                      <td><span className="sbm-badge sbm-badge-green">Đã Bán / Nguyên Kiện</span></td>
                    </tr>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5201</td>
                      <td style={{ fontWeight: 500 }}>Epco</td>
                      <td><span className="sbm-badge sbm-badge-gray">Ep 18</span></td>
                      <td>Piano điện cũ</td>
                      <td className="sbm-text-bold">KORG</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>LP380Red</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          018442 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td className="sbm-text-muted">RED / Slim 88</td>
                      <td className="sbm-text-bold" style={{ fontFamily: 'monospace' }}>6.500.000 ₫</td>
                      <td style={{ fontWeight: 500 }}>Đại lý Piano Nam Định</td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ background: '#94a3b8', color: 'white' }}>Đã thu tiền</span></td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ color: '#166534', fontWeight: 600 }}>Sẵn Sàng Bán</span></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              
              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#475569', fontFamily: 'monospace' }}>Tổng 5 / 15 cây hiển thị</span>
                </div>
                <button className="sbm-btn sbm-btn-outline" style={{ padding: '6px 12px' }}>
                  <Save size={16} />
                  <span>Xuất Excel Cây Đàn Này</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      </main>

      {/* Modal - Import Excel */}
      {isMappingModalOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.4)', padding: '16px' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', width: '100%', maxWidth: '32rem', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            
            <div style={{ padding: '16px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '20px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                <Table color="#9333ea" size={24} />
                Nhập Dữ Liệu Excel Thông Minh
              </h2>
              <button onClick={() => toggleModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
            </div>
            
            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
                Tải lên file Excel để tự động ánh xạ và thêm dữ liệu vào lô hàng. Hệ thống sẽ kiểm tra mã tham chiếu theo chuẩn từ điển.
              </p>
              
              <div style={{ border: '2px dashed #cbd5e1', borderRadius: '12px', padding: '32px', display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: '#f1f5f9', cursor: 'pointer', transition: 'background-color 0.2s' }}>
                <Upload size={32} color="#475569" />
                <span style={{ fontSize: '14px', fontWeight: 600, marginTop: '8px' }}>Chọn file Excel (.xlsx)</span>
                <span style={{ fontSize: '13px', color: '#475569' }}>Kéo thả file vào đây hoặc click để duyệt</span>
              </div>
            </div>
            
            <div style={{ padding: '16px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '8px', backgroundColor: '#ffffff' }}>
              <button onClick={() => toggleModal(false)} className="sbm-btn sbm-btn-outline" style={{ border: 'none' }}>Hủy bỏ</button>
              <button 
                onClick={handleSync}
                disabled={isSyncing || isSynced}
                className="sbm-btn"
                style={{ backgroundColor: '#9333ea', color: 'white', opacity: (isSyncing || isSynced) ? 0.7 : 1 }}>
                
                {isSyncing ? (
                  <><RefreshCw size={18} className="sbm-animate-spin" /> Đang Đồng Bộ 15 Cây...</>
                ) : isSynced ? (
                  <><Check size={18} /> Đồng Bộ Thành Công!</>
                ) : (
                  <><RefreshCw size={18} /> Bắt đầu Import</>
                )}
              </button>
            </div>
            
          </div>
        </div>
      )}

      {/* Modal - Receive Instrument (IN_SCR_002) */}
      {isReceiveModalOpen && (
        <div className="sbm-modal-overlay">
          <div className="sbm-modal-container receive-modal">
            
            <div className="sbm-modal-header-dark">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h2 className="sbm-modal-title-light">
                  📥 Tiếp Nhận Nhạc Cụ Mới / Cũ (Receive Instrument Form - IN_SCR_002)
                </h2>
                <button onClick={() => setIsReceiveModalOpen(false)} className="sbm-modal-close-light"><X size={24} /></button>
              </div>
              <div className="sbm-segmented-switch">
                <label className="sbm-segment active">
                  <input type="radio" name="instrument_type" defaultChecked />
                  <span className="sbm-segment-text">(•) Đàn Cũ (Thu Mua / Tân Trang)</span>
                </label>
                <label className="sbm-segment">
                  <input type="radio" name="instrument_type" />
                  <span className="sbm-segment-text">( ) Đàn Mới (Chính Hãng)</span>
                </label>
              </div>
            </div>

            <div className="sbm-modal-body" style={{ backgroundColor: '#f1f5f9' }}>
              
              {/* Header Info */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', backgroundColor: 'white', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div className="sbm-form-group">
                  <label>Mã Đơn Nhập (Auto)</label>
                  <input type="text" value="RC-202610-0089" disabled className="sbm-input monospace disabled" />
                </div>
                <div className="sbm-form-group">
                  <label>Nhà Cung Cấp</label>
                  <input type="text" value="Epco (Japan)" disabled className="sbm-input disabled" />
                </div>
                <div className="sbm-form-group">
                  <label>Lô Hàng Tham Chiếu</label>
                  <input type="text" value="Ep 18" disabled className="sbm-input disabled" style={{ fontWeight: 'bold' }} />
                </div>
                <div className="sbm-form-group">
                  <label>Vị Trí Lưu Kho (Đề xuất)</label>
                  <select className="sbm-input" defaultValue="Block A">
                    <option value="Block A">Khu A (Block A)</option>
                    <option value="Block B">Khu B (Block B)</option>
                    <option value="A1-6">Kệ A1-6 (Khu A)</option>
                    <option value="B2-4">Kệ B2-4 (Khu B)</option>
                  </select>
                </div>
              </div>

              {/* Comparison Section */}
              <div style={{ display: 'flex', gap: '12px', alignItems: 'stretch' }}>
                
                {/* Expected Side */}
                <div style={{ flex: 0.7, backgroundColor: 'white', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
                    <Database size={18} /> Dữ Liệu Từ Đơn Hàng (PO)
                  </h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div className="sbm-compare-field">
                        <label>Số Lượng Khai Báo (Mục 1)</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold', color: '#166534', backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }}>3 Cây</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Phân Loại</label>
                        <div className="sbm-expected-value">Piano Upright cũ</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Thương Hiệu & Model</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold' }}>YAMAHA - U3H</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Số Serial Đăng Ký</label>
                        <div className="sbm-expected-value monospace" style={{ color: '#0f172a', fontWeight: 'bold', fontSize: '13px' }}>2278357, 2278358, 2278359</div>
                      </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '2px solid #e2e8f0', margin: '8px 0' }} />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div className="sbm-compare-field">
                        <label>Số Lượng Khai Báo (Mục 2)</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold', color: '#166534', backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }}>2 Cây</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Phân Loại</label>
                        <div className="sbm-expected-value">Piano Điện cũ</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Thương Hiệu & Model</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold' }}>KORG - LP380</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Số Serial Đăng Ký</label>
                        <div className="sbm-expected-value monospace" style={{ color: '#0f172a', fontWeight: 'bold', fontSize: '13px' }}>Chưa cập nhật...</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Arrow indicator */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', width: '28px' }}>
                  <ArrowRight size={20} color="#94a3b8" />
                  <div style={{ fontSize: '10px', color: '#64748b', fontWeight: 'bold', transform: 'rotate(-90deg)', marginTop: '20px', whiteSpace: 'nowrap' }}>ĐỐI CHIẾU</div>
                </div>

                {/* Actual Side */}
                <div style={{ flex: 1.8, backgroundColor: 'white', padding: '20px', borderRadius: '12px', border: '2px solid #8f55d9', boxShadow: '0 4px 6px -1px rgba(143,85,217,0.1)' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
                    <Search size={18} color="#8f55d9" /> Thực Tế Kiểm Tra Nhận Hàng
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    
                    {/* Hàng 1 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="sbm-form-grid-4">
                        <div className="sbm-form-group">
                          <label>Phân Loại</label>
                          <select className="sbm-input" defaultValue="Piano Upright cũ">
                            <option>Piano Upright cũ</option>
                            <option>Piano điện cũ</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Thương Hiệu</label>
                          <select className="sbm-input" defaultValue="YAMAHA">
                            <option>YAMAHA</option>
                            <option>KAWAI</option>
                            <option>KHÁC</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Model</label>
                          <div className="sbm-input-with-badge">
                            <input type="text" defaultValue="U3H" className="sbm-input" style={{ borderColor: '#22c55e' }} />
                          </div>
                        </div>
                        <div className="sbm-form-group">
                          <label>Số Lượng</label>
                          <input type="number" defaultValue="1" className="sbm-input align-right" style={{ borderColor: '#22c55e', backgroundColor: '#f0fdf4' }} />
                        </div>
                      </div>

                      <div className="sbm-form-group">
                        <label>Quét Số Serial Trên Đàn (Nếu có)</label>
                        <input type="text" defaultValue="2278357" className="sbm-input monospace bold" />
                      </div>

                      <div className="sbm-form-group">
                        <label>Tình Trạng</label>
                        <div className="sbm-tags-container" style={{ marginTop: '4px' }}>
                          <span className="sbm-tag active">Nguyên Kiện</span>
                          <span className="sbm-tag">Xước Sơn</span>
                          <span className="sbm-tag">Kẹt Phím</span>
                        </div>
                      </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '2px solid #94a3b8', margin: '8px 0' }} />

                    {/* Hàng 2 (Ví dụ bị móp mép) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="sbm-form-grid-4">
                        <div className="sbm-form-group">
                          <label>Phân Loại</label>
                          <select className="sbm-input" defaultValue="Piano Upright cũ">
                            <option>Piano Upright cũ</option>
                            <option>Piano điện cũ</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Thương Hiệu</label>
                          <select className="sbm-input" defaultValue="YAMAHA">
                            <option>YAMAHA</option>
                            <option>KAWAI</option>
                            <option>KHÁC</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Model</label>
                          <div className="sbm-input-with-badge">
                            <input type="text" defaultValue="U3H" className="sbm-input" style={{ borderColor: '#f59e0b' }} />
                          </div>
                        </div>
                        <div className="sbm-form-group">
                          <label>Số Lượng</label>
                          <input type="number" defaultValue="2" className="sbm-input align-right" style={{ borderColor: '#f59e0b', backgroundColor: '#fffbeb' }} />
                        </div>
                      </div>

                      <div className="sbm-form-group">
                        <label>Quét Số Serial Trên Đàn (Nếu có)</label>
                        <input type="text" placeholder="Nhập Serial (nếu có)..." className="sbm-input monospace" />
                      </div>

                      <div className="sbm-form-group">
                        <label>Tình Trạng</label>
                        <div className="sbm-tags-container" style={{ marginTop: '4px' }}>
                          <span className="sbm-tag">Nguyên Kiện</span>
                          <span className="sbm-tag" style={{ backgroundColor: '#fee2e2', color: '#b91c1c' }}>Móp Mép</span>
                          <span className="sbm-tag active" style={{ backgroundColor: '#ffedd5', color: '#c2410c' }}>Kẹt Phím</span>
                        </div>
                      </div>
                    </div>

                    {/* Nút Thêm */}
                    <button className="sbm-btn sbm-btn-outline" style={{ borderStyle: 'dashed', borderColor: '#94a3b8', color: '#475569', justifyContent: 'center' }}>
                      <PlusCircle size={18} />
                      + Thêm Dòng Phân Loại Nhận Hàng
                    </button>

                  </div>
                </div>

              </div>

            </div>

            <div className="sbm-modal-footer">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span className="sbm-status-preview" style={{ margin: 0, backgroundColor: '#dcfce7', borderColor: '#bbf7d0', color: '#166534' }}>
                  <Check size={16} style={{ marginRight: '6px' }} /> Xác nhận: Dữ liệu khớp 100%
                </span>
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button onClick={() => setIsReceiveModalOpen(false)} className="sbm-btn sbm-btn-outline" style={{ border: 'none', color: '#475569' }}>Hủy Bỏ</button>
                <button className="sbm-btn" style={{ backgroundColor: '#1e1b4b', color: 'white', fontWeight: 600 }}>
                  <Save size={18}/>
                  Lưu Phiếu Nhập & In Mã Vạch
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
