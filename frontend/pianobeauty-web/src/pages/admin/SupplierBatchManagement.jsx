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
              <h1 className="sbm-title" style={{ display: "flex", alignItems: "center", gap: "8px" }}><Building2 size={28} style={{ color: "#8f55d9" }} />Quản Lý Nhà Cung Cấp &amp; Lô Hàng</h1><p className="sbm-text-muted" style={{ marginTop: "8px", fontSize: "13px", maxWidth: "800px", color: "#64748b" }}>Quản lý danh sách nhà cung cấp, thông tin liên hệ và theo dõi các đợt tiếp nhận nhạc cụ nguyên lô từ đối tác.</p>

            </div>
            <div className="sbm-header-actions">
              <button className="sbm-btn sbm-btn-outline" type="button">
                <Download size={18} color="#475569" />
                <span>Xuáº¥t Dá»¯ Liá»‡u LÃ´ HÃ ng (CSV)</span>
              </button>
              <button
                onClick={() => toggleModal(true)}
                className="sbm-btn sbm-btn-outline" type="button">
                <span className="sbm-animate-ping" style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#d8b4fe' }}></span>
                <Table size={18} color="#9333ea" />
                <span>Nháº­p Dá»¯ Liá»‡u Excel ThÃ´ng Minh</span>
              </button>
              <button
                onClick={() => setIsReceiveModalOpen(true)}
                className="sbm-btn sbm-btn-outline" type="button">
                <Piano size={18} color="#0f172a" />
                <span>Tiáº¿p Nháº­n Nháº¡c Cá»¥ (Má»›i/CÅ©)</span>
              </button>
              <button className="sbm-btn sbm-btn-primary" type="button">
                <PlusCircle size={18} />
                <span>+ Táº¡o LÃ´ HÃ ng Má»›i</span>
              </button>
            </div>
          </div>

          {/* KPI Grid */}
          <div className="sbm-kpi-grid">
            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Äá»‘i TÃ¡c Xuáº¥t XÆ°á»Ÿng</span>
                  <div className="sbm-kpi-value">3 Äá»‘i TÃ¡c ChÃ­nh</div>
                </div>
                <div className="sbm-kpi-icon blue"><Building2 size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">LÃ´ ÄÃ£ Ghi Danh VÃ o Há»‡ Thá»‘ng</span>
                  <div className="sbm-kpi-value">12 LÃ´ HÃ ng</div>
                </div>
                <div className="sbm-kpi-icon blue"><Warehouse size={22} /></div>
              </div>
            </div>

            <div className="sbm-kpi-card">
              <div className="sbm-kpi-top">
                <div>
                  <span className="sbm-kpi-label">Tá»•ng Sá»‘ LÆ°á»£ng Tiáº¿p Nháº­n</span>
                  <div className="sbm-kpi-value">250 ÄÆ¡n Vá»‹ ÄÃ£ Nháº­n</div>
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
                  <span className="sbm-kpi-label" style={{ color: '#9333ea' }}>ChÆ°a Má»Ÿ ThÃ¹ng (NguyÃªn Kiá»‡n)</span>
                  <div className="sbm-kpi-value">18 ÄÆ¡n Vá»‹ NguyÃªn Kiá»‡n</div>
                </div>
                <div className="sbm-kpi-icon green" style={{ color: '#9333ea' }}><Archive size={22} /></div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="sbm-filter-bar">
            <div className="sbm-filter-item">
              <label>NhÃ  Cung Cáº¥p</label>
              <div className="sbm-input-wrapper">
                <select defaultValue="Epco">
                  <option>Táº¥t cáº£ NCC</option>
                  <option value="Epco">Epco (Nháº­t Báº£n)</option>
                  <option>Takato Piano Logistics</option>
                  <option>Hamana Acoustic Works</option>
                  <option>KhÃ¡ch láº» thu mua</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>MÃ£ LÃ´ HÃ ng</label>
              <div className="sbm-input-wrapper">
                <select defaultValue="Ep 18">
                  <option>Táº¥t cáº£ MÃ£ LÃ´</option>
                  <option value="Ep 18">Ep 18 (Äang hoáº¡t Ä‘á»™ng)</option>
                  <option>Ep 17</option>
                  <option>Takato 6</option>
                  <option>Hmn3</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>PhÃ¢n Loáº¡i Nháº¡c Cá»¥</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Táº¥t cáº£ phÃ¢n loáº¡i</option>
                  <option>Piano Upright cÅ©</option>
                  <option>Piano Ä‘iá»‡n cÅ© (Digital)</option>
                  <option>Electone 2 táº§ng</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>ThÆ°Æ¡ng Hiá»‡u</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Táº¥t cáº£ thÆ°Æ¡ng hiá»‡u</option>
                  <option>YAMAHA</option>
                  <option>KAWAI</option>
                  <option>KORG</option>
                  <option>STEINMEYER</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>TÃ¬nh Tráº¡ng</label>
              <div className="sbm-input-wrapper">
                <select>
                  <option>Táº¥t cáº£ tÃ¬nh tráº¡ng</option>
                  <option>NguyÃªn Kiá»‡n</option>
                  <option>ÄÃ£ Kiá»ƒm Äá»‹nh Acoustic</option>
                  <option>Sáºµn SÃ ng Xuáº¥t Showroom</option>
                </select>
                <ChevronDown className="sbm-input-icon right" size={18} />
              </div>
            </div>

            <div className="sbm-filter-item">
              <label>TÃ¬m Kiáº¿m</label>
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
                  <span>Danh SÃ¡ch LÃ´ HÃ ng</span>
                </div>
                <span className="sbm-badge sbm-badge-gray">6 LÃ´ Hiá»ƒn Thá»‹</span>
              </div>
              <div className="sbm-table-wrapper">
                <table className="sbm-table">
                  <thead>
                    <tr>
                      <th>MÃ£ LÃ´</th>
                      <th>NhÃ  Cung Cáº¥p</th>
                      <th>SL</th>
                      <th>TÃ¬nh Tráº¡ng</th>
                      <th style={{ textAlign: 'right' }}>Thao TÃ¡c</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="active-row" style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot active"></div>
                          <div>
                            <div className="sbm-text-bold">Ep 18</div>
                            <div className="sbm-text-muted">LÃ´ 22-Q4</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Epco JP</span></td>
                      <td className="sbm-text-bold">15 CÃ¢y</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className="sbm-badge sbm-badge-green">NguyÃªn Kiá»‡n</span>
                          <span style={{ fontSize: '11px', color: '#9333ea', fontWeight: 'bold' }}>100% ÄÃ£ thu tiá»n</span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>
                          Chi Tiáº¿t <ArrowRight size={14} style={{ marginLeft: '4px' }} />
                        </button>
                      </td>
                    </tr>

                    <tr style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <div className="sbm-status-dot inactive"></div>
                          <div>
                            <div className="sbm-text-bold">Ep 17</div>
                            <div className="sbm-text-muted">LÃ´ 18-Q3</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Epco JP</span></td>
                      <td className="sbm-text-bold">12 CÃ¢y</td>
                      <td><span className="sbm-badge sbm-badge-gray">ÄÃ£ Má»Ÿ Kiá»‡n</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem LÃ´</button></td>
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
                      <td className="sbm-text-bold">22 CÃ¢y</td>
                      <td><span className="sbm-badge sbm-badge-gray">Äang Phá»¥c Cháº¿</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem LÃ´</button></td>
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
                      <td className="sbm-text-bold">8 CÃ¢y</td>
                      <td><span className="sbm-badge sbm-badge-green">NguyÃªn Kiá»‡n</span></td>
                      <td style={{ textAlign: 'right' }}><button className="sbm-badge sbm-badge-gray" style={{ border: 'none', cursor: 'pointer', padding: '4px 8px' }}>Xem LÃ´</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div style={{ padding: '8px', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldCheck size={16} color="#9333ea" />
                  LÃ´ Ä‘ang chá»n: <strong>Ep 18 (Epco)</strong>
                </span>
              </div>
            </div>

            {/* Right Panel - Details */}
            <div className="sbm-panel">
              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div>
                  <div className="sbm-panel-title">
                    <Table color="#9333ea" size={22} />
                    <span>Chi Tiáº¿t LÃ´ HÃ ng & VÃ²ng Äá»i Nháº¡c Cá»¥</span>
                    <span className="sbm-badge sbm-badge-purple" style={{ background: '#8f55d9', color: 'white' }}>Batch: Ep 18</span>
                  </div>
                  <div className="sbm-subtitle" style={{ fontSize: '13px', marginTop: '4px' }}>
                    NCC: Epco (Japan) â€¢ 15 Nháº¡c cá»¥ tá»« Ã¡nh xáº¡ Excel â€¢ Äá»‹nh giÃ¡ lÃ´: <strong>185.000.000 â‚«</strong>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span className="sbm-badge sbm-badge-gray" style={{ padding: '4px 8px', fontSize: '12px', gap: '6px' }}>
                    <CheckCircle size={16} color="#9333ea" />
                    ÄÃ£ kiá»ƒm Ä‘á»‹nh QC: 15/15
                  </span>
                  <button className="sbm-btn-outline" style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
                </div>
              </div>

              <div className="sbm-table-wrapper">
                <table className="sbm-table" style={{ whiteSpace: 'nowrap' }}>
                  <thead>
                    <tr>
                      <th>STT</th>
                      <th>Maker</th>
                      <th>Model</th>
                      <th>Serial</th>
                      <th>Tráº¡ng ThÃ¡i Kho</th>
                      <th style={{ textAlign: 'right' }}>Thao TÃ¡c</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5114</td>
                      <td className="sbm-text-bold">YAMAHA</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>U2H</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          2278357 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td><span className="sbm-badge sbm-badge-green">ÄÃ£ BÃ¡n / NguyÃªn Kiá»‡n</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: '11px' }}>
                          Chi tiáº¿t
                        </button>
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(241, 245, 249, 0.3)' }}>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>4790</td>
                      <td className="sbm-text-bold">STEINMEYER</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>TS100</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          910506 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td><span className="sbm-badge sbm-badge-gray">Äang Sá»­a Chá»¯a</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: '11px' }}>
                          Chi tiáº¿t
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5272</td>
                      <td className="sbm-text-bold">YAMAHA</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>U3H</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          2025624 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ color: '#166534', fontWeight: 600 }}>Sáºµn SÃ ng BÃ¡n</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: '11px' }}>
                          Chi tiáº¿t
                        </button>
                      </td>
                    </tr>
                    <tr style={{ backgroundColor: 'rgba(241, 245, 249, 0.3)' }}>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>4821</td>
                      <td className="sbm-text-bold">VICTOR</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>V-102</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          000237 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td><span className="sbm-badge sbm-badge-green">ÄÃ£ BÃ¡n / NguyÃªn Kiá»‡n</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: '11px' }}>
                          Chi tiáº¿t
                        </button>
                      </td>
                    </tr>
                    <tr>
                      <td className="sbm-text-muted" style={{ fontFamily: 'monospace' }}>5201</td>
                      <td className="sbm-text-bold">KORG</td>
                      <td className="sbm-text-bold" style={{ color: '#9333ea' }}>LP380Red</td>
                      <td>
                        <span className="sbm-badge sbm-badge-gray" style={{ gap: '4px' }}>
                          018442 <ShieldCheck size={14} color="#9333ea" />
                        </span>
                      </td>
                      <td><span className="sbm-badge sbm-badge-gray" style={{ color: '#166534', fontWeight: 600 }}>Sáºµn SÃ ng BÃ¡n</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <button className="sbm-badge sbm-badge-purple" style={{ border: 'none', cursor: 'pointer', padding: '6px 10px', fontSize: '11px' }}>
                          Chi tiáº¿t
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="sbm-panel-header" style={{ padding: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '12px', color: '#475569', fontFamily: 'monospace' }}>Tá»•ng 5 / 15 cÃ¢y hiá»ƒn thá»‹</span>
                </div>
                <button className="sbm-btn sbm-btn-outline" style={{ padding: '6px 12px' }}>
                  <Save size={16} />
                  <span>Xuáº¥t Excel CÃ¢y ÄÃ n NÃ y</span>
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
                Nháº­p Dá»¯ Liá»‡u Excel ThÃ´ng Minh
              </h2>
              <button onClick={() => toggleModal(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}><X size={20} color="#475569" /></button>
            </div>

            <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
                Táº£i lÃªn file Excel Ä‘á»ƒ tá»± Ä‘á»™ng Ã¡nh xáº¡ vÃ  thÃªm dá»¯ liá»‡u vÃ o lÃ´ hÃ ng. Há»‡ thá»‘ng sáº½ kiá»ƒm tra mÃ£ tham chiáº¿u theo chuáº©n tá»« Ä‘iá»ƒn.
              </p>

              <div style={{ border: '2px dashed #cbd5e1', borderRadius: '12px', padding: '32px', display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: '#f1f5f9', cursor: 'pointer', transition: 'background-color 0.2s' }}>
                <Upload size={32} color="#475569" />
                <span style={{ fontSize: '14px', fontWeight: 600, marginTop: '8px' }}>Chá»n file Excel (.xlsx)</span>
                <span style={{ fontSize: '13px', color: '#475569' }}>KÃ©o tháº£ file vÃ o Ä‘Ã¢y hoáº·c click Ä‘á»ƒ duyá»‡t</span>
              </div>
            </div>

            <div style={{ padding: '16px', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '8px', backgroundColor: '#ffffff' }}>
              <button onClick={() => toggleModal(false)} className="sbm-btn sbm-btn-outline" style={{ border: 'none' }}>Há»§y bá»</button>
              <button
                onClick={handleSync}
                disabled={isSyncing || isSynced}
                className="sbm-btn"
                style={{ backgroundColor: '#9333ea', color: 'white', opacity: (isSyncing || isSynced) ? 0.7 : 1 }}>

                {isSyncing ? (
                  <><RefreshCw size={18} className="sbm-animate-spin" /> Äang Äá»“ng Bá»™ 15 CÃ¢y...</>
                ) : isSynced ? (
                  <><Check size={18} /> Äá»“ng Bá»™ ThÃ nh CÃ´ng!</>
                ) : (
                  <><RefreshCw size={18} /> Báº¯t Ä‘áº§u Import</>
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
                  Tiáº¿p Nháº­n Nháº¡c Cá»¥ Má»›i / CÅ©
                </h2>
                <button onClick={() => setIsReceiveModalOpen(false)} className="sbm-modal-close-light"><X size={24} /></button>
              </div>
              <div className="sbm-segmented-switch">
                <label className="sbm-segment active">
                  <input type="radio" name="instrument_type" defaultChecked />
                  <span className="sbm-segment-text">(â€¢) ÄÃ n CÅ© (Thu Mua / TÃ¢n Trang)</span>
                </label>
                <label className="sbm-segment">
                  <input type="radio" name="instrument_type" />
                  <span className="sbm-segment-text">( ) ÄÃ n Má»›i (ChÃ­nh HÃ£ng)</span>
                </label>
              </div>
            </div>

            <div className="sbm-modal-body" style={{ backgroundColor: '#f1f5f9' }}>

              {/* Header Info */}
              <div className="sbm-form-grid-4" style={{ backgroundColor: 'white', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div className="sbm-form-group">
                  <label>MÃ£ ÄÆ¡n Nháº­p (Auto)</label>
                  <input type="text" value="RC-202610-0089" disabled className="sbm-input monospace disabled" />
                </div>
                <div className="sbm-form-group">
                  <label>NhÃ  Cung Cáº¥p</label>
                  <input type="text" value="Epco (Japan)" disabled className="sbm-input disabled" />
                </div>
                <div className="sbm-form-group">
                  <label>LÃ´ HÃ ng Tham Chiáº¿u</label>
                  <input type="text" value="Ep 18" disabled className="sbm-input disabled" style={{ fontWeight: 'bold' }} />
                </div>
                <div className="sbm-form-group">
                  <label>Vá»‹ TrÃ­ LÆ°u Kho (Äá» xuáº¥t)</label>
                  <select className="sbm-input" defaultValue="Block A">
                    <option value="Block A">Khu A (Block A)</option>
                    <option value="Block B">Khu B (Block B)</option>
                    <option value="A1-6">Ká»‡ A1-6 (Khu A)</option>
                    <option value="B2-4">Ká»‡ B2-4 (Khu B)</option>
                  </select>
                </div>
              </div>

              {/* Comparison Section */}
              <div className="sbm-compare-layout">

                {/* Expected Side */}
                <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
                    <Database size={18} /> Dá»¯ Liá»‡u Tá»« ÄÆ¡n HÃ ng (PO)
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div className="sbm-compare-field">
                        <label>Sá»‘ LÆ°á»£ng Khai BÃ¡o (Má»¥c 1)</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold', color: '#166534', backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }}>3 CÃ¢y</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>PhÃ¢n Loáº¡i</label>
                        <div className="sbm-expected-value">Piano Upright cÅ©</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>ThÆ°Æ¡ng Hiá»‡u & Model</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold' }}>YAMAHA - U3H</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Sá»‘ Serial ÄÄƒng KÃ½</label>
                        <div className="sbm-expected-value monospace" style={{ color: '#0f172a', fontWeight: 'bold', fontSize: '13px' }}>2278357, 2278358, 2278359</div>
                      </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '2px solid #e2e8f0', margin: '8px 0' }} />

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                      <div className="sbm-compare-field">
                        <label>Sá»‘ LÆ°á»£ng Khai BÃ¡o (Má»¥c 2)</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold', color: '#166534', backgroundColor: '#dcfce7', borderColor: '#bbf7d0' }}>2 CÃ¢y</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>PhÃ¢n Loáº¡i</label>
                        <div className="sbm-expected-value">Piano Äiá»‡n cÅ©</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>ThÆ°Æ¡ng Hiá»‡u & Model</label>
                        <div className="sbm-expected-value" style={{ fontWeight: 'bold' }}>KORG - LP380</div>
                      </div>
                      <div className="sbm-compare-field">
                        <label>Sá»‘ Serial ÄÄƒng KÃ½</label>
                        <div className="sbm-expected-value monospace" style={{ color: '#0f172a', fontWeight: 'bold', fontSize: '13px' }}>ChÆ°a cáº­p nháº­t...</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Arrow indicator */}
                <div className="sbm-compare-arrow">
                  <ArrowRight size={20} className="sbm-arrow-icon" />
                  <div className="sbm-arrow-text">Äá»I CHIáº¾U</div>
                </div>

                {/* Actual Side */}
                <div style={{ backgroundColor: 'white', padding: '20px', borderRadius: '12px', border: '2px solid #8f55d9', boxShadow: '0 4px 6px -1px rgba(143,85,217,0.1)' }}>
                  <h3 style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px', borderBottom: '2px solid #e2e8f0', paddingBottom: '12px' }}>
                    <Search size={18} color="#8f55d9" /> Thá»±c Táº¿ Kiá»ƒm Tra Nháº­n HÃ ng
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>

                    {/* HÃ ng 1 */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="sbm-form-grid-4">
                        <div className="sbm-form-group">
                          <label>PhÃ¢n Loáº¡i</label>
                          <select className="sbm-input" defaultValue="Piano Upright cÅ©">
                            <option>Piano Upright cÅ©</option>
                            <option>Piano Ä‘iá»‡n cÅ©</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>ThÆ°Æ¡ng Hiá»‡u</label>
                          <select className="sbm-input" defaultValue="YAMAHA">
                            <option>YAMAHA</option>
                            <option>KAWAI</option>
                            <option>KHÃC</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Model</label>
                          <div className="sbm-input-with-badge">
                            <input type="text" defaultValue="U3H" className="sbm-input" style={{ borderColor: '#22c55e' }} />
                          </div>
                        </div>
                        <div className="sbm-form-group">
                          <label>Sá»‘ LÆ°á»£ng</label>
                          <input type="number" defaultValue="1" className="sbm-input align-right" style={{ borderColor: '#22c55e', backgroundColor: '#f0fdf4' }} />
                        </div>
                      </div>

                      <div className="sbm-form-group">
                        <label>QuÃ©t Sá»‘ Serial TrÃªn ÄÃ n (Náº¿u cÃ³)</label>
                        <input type="text" defaultValue="2278357" className="sbm-input monospace bold" />
                      </div>

                      <div className="sbm-form-group">
                        <label>TÃ¬nh Tráº¡ng</label>
                        <div className="sbm-tags-container" style={{ marginTop: '4px' }}>
                          <span className="sbm-tag active">NguyÃªn Kiá»‡n</span>
                          <span className="sbm-tag">XÆ°á»›c SÆ¡n</span>
                          <span className="sbm-tag">Káº¹t PhÃ­m</span>
                        </div>
                      </div>
                    </div>

                    <hr style={{ border: 'none', borderTop: '2px solid #94a3b8', margin: '8px 0' }} />

                    {/* HÃ ng 2 (VÃ­ dá»¥ bá»‹ mÃ³p mÃ©p) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="sbm-form-grid-4">
                        <div className="sbm-form-group">
                          <label>PhÃ¢n Loáº¡i</label>
                          <select className="sbm-input" defaultValue="Piano Upright cÅ©">
                            <option>Piano Upright cÅ©</option>
                            <option>Piano Ä‘iá»‡n cÅ©</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>ThÆ°Æ¡ng Hiá»‡u</label>
                          <select className="sbm-input" defaultValue="YAMAHA">
                            <option>YAMAHA</option>
                            <option>KAWAI</option>
                            <option>KHÃC</option>
                          </select>
                        </div>
                        <div className="sbm-form-group">
                          <label>Model</label>
                          <div className="sbm-input-with-badge">
                            <input type="text" defaultValue="U3H" className="sbm-input" style={{ borderColor: '#f59e0b' }} />
                          </div>
                        </div>
                        <div className="sbm-form-group">
                          <label>Sá»‘ LÆ°á»£ng</label>
                          <input type="number" defaultValue="2" className="sbm-input align-right" style={{ borderColor: '#f59e0b', backgroundColor: '#fffbeb' }} />
                        </div>
                      </div>

                      <div className="sbm-form-group">
                        <label>QuÃ©t Sá»‘ Serial TrÃªn ÄÃ n (Náº¿u cÃ³)</label>
                        <input type="text" placeholder="Nháº­p Serial (náº¿u cÃ³)..." className="sbm-input monospace" />
                      </div>

                      <div className="sbm-form-group">
                        <label>TÃ¬nh Tráº¡ng</label>
                        <div className="sbm-tags-container" style={{ marginTop: '4px' }}>
                          <span className="sbm-tag">NguyÃªn Kiá»‡n</span>
                          <span className="sbm-tag" style={{ backgroundColor: '#fee2e2', color: '#b91c1c' }}>MÃ³p MÃ©p</span>
                          <span className="sbm-tag active" style={{ backgroundColor: '#ffedd5', color: '#c2410c' }}>Káº¹t PhÃ­m</span>
                        </div>
                      </div>
                    </div>

                    {/* NÃºt ThÃªm */}
                    <button className="sbm-btn sbm-btn-outline" style={{ borderStyle: 'dashed', borderColor: '#94a3b8', color: '#475569', justifyContent: 'center' }}>
                      <PlusCircle size={18} />
                      + ThÃªm DÃ²ng PhÃ¢n Loáº¡i Nháº­n HÃ ng
                    </button>

                  </div>
                </div>

              </div>

            </div>

            <div className="sbm-modal-footer">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>

              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button onClick={() => setIsReceiveModalOpen(false)} className="sbm-btn sbm-btn-outline" style={{ border: 'none', color: '#475569' }}>Há»§y Bá»</button>
                <button className="sbm-btn" style={{ backgroundColor: '#1e1b4b', color: 'white', fontWeight: 600 }}>
                  <Save size={18} />
                  LÆ°u Phiáº¿u Nháº­p
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}


