import React, { useState } from 'react';
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";
import {
  History, ShieldCheck, AlertCircle, Warehouse,
  ArrowRightLeft, FileSearch, ArrowRight, Download,
  Filter, Calendar, X, User, Lock, Search
} from "lucide-react";
import "./InventoryHistory.css";

const transactions = [
  {
    id: "TXN-261007-001",
    timestamp: "07/10/2026 14:30",
    type: "Receipt",
    typeLabel: "Nhập Kho",
    typeClass: "receipt",
    instrument: "YAMAHA U3H",
    serial: "2278357",
    from: "Supplier Epco",
    to: "ZONE-A-R02",
    staff: "Nguyen Van A",
    ref: "PO-2026-089"
  },
  {
    id: "TXN-261007-002",
    timestamp: "07/10/2026 10:15",
    type: "Transfer",
    typeLabel: "Điều Chuyển",
    typeClass: "transfer",
    instrument: "KORG LP380",
    serial: "018442",
    from: "ZONE-B-R01",
    to: "Showroom",
    staff: "Tran Thi B",
    ref: "REQ-045"
  },
  {
    id: "TXN-261006-088",
    timestamp: "06/10/2026 16:45",
    type: "Outbound",
    typeLabel: "Xuất Kho",
    typeClass: "outbound",
    instrument: "KAWAI CA18C",
    serial: "910506",
    from: "ZONE-A-R01",
    to: "Customer (Delivery)",
    staff: "Le Van C",
    ref: "SO-2026-112"
  },
  {
    id: "TXN-261005-032",
    timestamp: "05/10/2026 09:20",
    type: "Adjustment",
    typeLabel: "Điều Chỉnh",
    typeClass: "adjustment",
    instrument: "YAMAHA UX",
    serial: "3388129",
    from: "ZONE-B-R03",
    to: "ZONE-B-R03",
    staff: "Nguyen Van A",
    ref: "AUDIT-OCT-01"
  },
  {
    id: "TXN-261004-019",
    timestamp: "04/10/2026 11:10",
    type: "Return",
    typeLabel: "Khách Trả",
    typeClass: "return",
    instrument: "CASIO AP200",
    serial: "441908",
    from: "Customer",
    to: "REC-BAY-01",
    staff: "Tran Thi B",
    ref: "RET-2026-003"
  }
];

export default function InventoryHistory() {
  const [selectedTxn, setSelectedTxn] = useState(null);

  const openDrawer = (txn) => {
    setSelectedTxn(txn);
  };

  const closeDrawer = () => {
    setSelectedTxn(null);
  };

  return (
    <div className="ih-layout">
      <Sidebar />
      <main className="ih-main">
        <Header />

        <div className="ih-container">
          <div className="ih-header">
            <div>
              <h1 className="ih-title"><History size={28} color="var(--primary)" /> Lịch Sử Giao Dịch & Biến Động Kho</h1>
              <p className="ih-subtitle">
                Nhật ký sổ kho bất biến (Append-Only). Mọi luân chuyển, nhập xuất và điều chỉnh đều được ghi nhận tự động nhằm đảm bảo minh bạch, tuân thủ kiểm toán (BR-14).
              </p>
            </div>
            <div className="ih-actions">
              <button className="wl-btn wl-btn-outline">
                <Download size={16} /> Xuất Sổ Kho (Excel)
              </button>
            </div>
          </div>

          <div className="ih-dashboard">
            <div className="ih-widget danger">
              <AlertCircle className="ih-widget-icon" size={80} color="#dc2626" />
              <div className="ih-widget-title"><AlertCircle size={16} /> Cảnh báo tuổi hàng (FIFO)</div>
              <div className="ih-widget-value">42</div>
              <div className="ih-widget-sub">Nhạc cụ lưu kho <strong>&gt; 180 ngày</strong></div>
              <div style={{ marginTop: '12px', fontSize: '11px', color: '#b91c1c', fontWeight: 600, display: 'flex', gap: '6px', alignItems: 'center' }}>
                <ArrowRight size={14} /> Ưu tiên đẩy hàng để xoay vòng vốn
              </div>
            </div>

            <div className="ih-widget info">
              <Warehouse className="ih-widget-icon" size={80} color="#2563eb" />
              <div className="ih-widget-title"><Warehouse size={16} /> Tỷ lệ lấp đầy kho</div>
              <div className="ih-widget-value">84.0%</div>
              <div className="ih-widget-sub">Sức chứa tổng: 252 / 300 Bins</div>
              <div className="ih-progress-bg">
                <div className="ih-progress-fill" style={{ width: '84.0%' }}></div>
              </div>
            </div>

            <div className="ih-widget">
              <ArrowRightLeft className="ih-widget-icon" size={80} color="var(--text-muted)" />
              <div className="ih-widget-title"><ArrowRightLeft size={16} /> Biến động trong ngày</div>
              <div className="ih-widget-value">18</div>
              <div className="ih-widget-sub">Giao dịch đã được ghi nhận</div>
              <div style={{ marginTop: '12px', display: 'flex', gap: '8px' }}>
                <span className="ih-badge receipt">8 Nhập</span>
                <span className="ih-badge outbound">5 Xuất</span>
                <span className="ih-badge transfer">5 Luân chuyển</span>
              </div>
            </div>
          </div>

          <div className="ih-filter-bar">
            <div className="ih-filter-group">
              <span className="ih-filter-label">Thời gian</span>
              <div className="ih-input-wrapper">
                <Calendar className="ih-input-icon" size={16} />
                <select>
                  <option>7 Ngày qua</option>
                  <option>Hôm nay</option>
                  <option>Tháng này</option>
                  <option>Tùy chỉnh...</option>
                </select>
              </div>
            </div>
            <div className="ih-filter-group">
              <span className="ih-filter-label">Loại giao dịch</span>
              <div className="ih-input-wrapper">
                <Filter className="ih-input-icon" size={16} />
                <select>
                  <option>Tất cả loại hình</option>
                  <option>Nhập Kho (Receipt)</option>
                  <option>Xuất Kho (Outbound)</option>
                  <option>Điều Chuyển (Transfer)</option>
                  <option>Điều Chỉnh (Adjustment)</option>
                  <option>Khách Trả (Return)</option>
                </select>
              </div>
            </div>
            <div className="ih-filter-group" style={{ flex: 1.5 }}>
              <span className="ih-filter-label">Tìm theo Serial / Mã tham chiếu</span>
              <div className="ih-input-wrapper">
                <FileSearch className="ih-input-icon" size={16} />
                <input type="text" placeholder="Nhập số Serial hoặc Txn ID..." />
              </div>
            </div>
          </div>

          <div className="ih-ledger-card">
            <div className="ih-ledger-header">
              <div className="ih-ledger-title">
                Sổ Nhật Ký Luân Chuyển
              </div>
              <div className="ih-audit-badge">
                <ShieldCheck size={16} />
                Read-only / Audit Verified
              </div>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="ih-table">
                <thead>
                  <tr>
                    <th>Mã Giao Dịch</th>
                    <th>Ngày Giờ</th>
                    <th>Loại Giao Dịch</th>
                    <th>Sản Phẩm & Serial</th>
                    <th>Luân Chuyển (Từ ➔ Đến)</th>
                    <th>Người Thực Hiện</th>
                    <th>Chứng Từ</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map(txn => (
                    <tr key={txn.id}>
                      <td>
                        <span className="ih-txn-link" onClick={() => openDrawer(txn)}>
                          <Search size={14} /> {txn.id}
                        </span>
                      </td>
                      <td style={{ color: "var(--text-secondary)", fontWeight: 500 }}>{txn.timestamp}</td>
                      <td>
                        <span className={`ih-badge ${txn.typeClass}`}>{txn.typeLabel}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span style={{ fontWeight: 700, fontSize: '13px' }}>{txn.instrument}</span>
                          <span className="ih-serial-link" title="Click để xem Hồ sơ Nhạc Cụ (IN_SCR_003)">
                            #{txn.serial} <ArrowRight size={10} style={{ opacity: 0.5 }} />
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="ih-location-path">
                          <span className="ih-loc-node">{txn.from}</span>
                          <ArrowRight size={14} color="var(--border)" />
                          <span className="ih-loc-node">{txn.to}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 600 }}>
                          <div style={{ width: '20px', height: '20px', borderRadius: '50%', background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <User size={12} />
                          </div>
                          {txn.staff}
                        </div>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '12px' }}>{txn.ref}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="ih-pagination">
              <span className="ih-page-info">Hiển thị 1 - 5 của 128 giao dịch</span>
              <div className="ih-page-controls">
                <button className="ih-page-btn" disabled>Trước</button>
                <button className="ih-page-btn active">1</button>
                <button className="ih-page-btn">2</button>
                <button className="ih-page-btn">3</button>
                <span className="ih-page-dots">...</span>
                <button className="ih-page-btn">26</button>
                <button className="ih-page-btn">Sau</button>
              </div>
            </div>
          </div>

        </div>

        <Footer />
      </main>

      <div className={`ih-drawer-overlay ${selectedTxn ? 'open' : ''}`} onClick={closeDrawer}></div>
      <div className={`ih-drawer ${selectedTxn ? 'open' : ''}`}>
        <div className="ih-drawer-header">
          <div className="ih-drawer-title">
            Chi Tiết Giao Dịch
            <span className={`ih-badge ${selectedTxn?.typeClass}`} style={{ marginLeft: '8px' }}>
              {selectedTxn?.typeLabel}
            </span>
          </div>
          <button className="wl-modal-close" onClick={closeDrawer}><X size={20} /></button>
        </div>

        {selectedTxn && (
          <div className="ih-drawer-body">

            <div className="ih-info-block">
              <div className="ih-info-title">Thông Tin Cơ Bản</div>
              <div className="ih-info-row">
                <span className="ih-info-label">Mã giao dịch (Txn ID)</span>
                <span className="ih-info-value" style={{ fontFamily: 'monospace', color: 'var(--primary)' }}>{selectedTxn.id}</span>
              </div>
              <div className="ih-info-row">
                <span className="ih-info-label">Thời gian thực hiện</span>
                <span className="ih-info-value">{selectedTxn.timestamp}</span>
              </div>
              <div className="ih-info-row">
                <span className="ih-info-label">Chứng từ tham chiếu</span>
                <span className="ih-info-value" style={{ fontFamily: 'monospace' }}>{selectedTxn.ref}</span>
              </div>
            </div>

            <div className="ih-info-block">
              <div className="ih-info-title">Nhạc Cụ & Luân Chuyển</div>
              <div className="ih-info-row">
                <span className="ih-info-label">Sản phẩm</span>
                <span className="ih-info-value">{selectedTxn.instrument}</span>
              </div>
              <div className="ih-info-row">
                <span className="ih-info-label">Số Serial</span>
                <span className="ih-serial-link" style={{ fontSize: '13px' }} title="Click để đi đến IN_SCR_003">
                  #{selectedTxn.serial} <ArrowRight size={12} />
                </span>
              </div>
              <div className="ih-info-row" style={{ marginTop: '8px' }}>
                <span className="ih-info-label">Hành trình</span>
                <div className="ih-location-path">
                  <span className="ih-loc-node">{selectedTxn.from}</span>
                  <ArrowRight size={14} color="var(--border)" />
                  <span className="ih-loc-node">{selectedTxn.to}</span>
                </div>
              </div>
            </div>

            <div className="ih-info-block">
              <div className="ih-info-title">Bảo Mật & Kiểm Toán</div>
              <div className="ih-info-row">
                <span className="ih-info-label">Người thực hiện</span>
                <span className="ih-info-value">{selectedTxn.staff}</span>
              </div>
              <div className="ih-info-row">
                <span className="ih-info-label">Tình trạng ghi nhận</span>
                <span className="ih-audit-badge" style={{ padding: '2px 8px' }}><Lock size={12} /> Đã chốt (Immutable)</span>
              </div>
            </div>

            <div className="ih-info-block">
              <div className="ih-info-title">Ghi chú / Lý do (Nếu có)</div>
              <div className="ih-info-box">
                {selectedTxn.type === 'Adjustment'
                  ? "Phát hiện vết xước nhỏ ở góc trái đàn trong quá trình kiểm kê định kỳ tháng 10. (Yêu cầu đánh bóng lại)"
                  : selectedTxn.type === 'Transfer'
                    ? "Luân chuyển ra Showroom theo yêu cầu trưng bày của quản lý cửa hàng (SO-2026-110)."
                    : "Hoàn tất nhập kho theo đơn hàng PO-2026-089."}
              </div>
            </div>

          </div>
        )}

        <div style={{ padding: '20px 24px', borderTop: '1px solid var(--border-light)', display: 'flex', justifyContent: 'flex-end' }}>
          <button className="wl-btn wl-btn-outline" onClick={closeDrawer}>Đóng Drawer</button>
        </div>
      </div>

    </div>
  );
}
