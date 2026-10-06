import React from 'react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { Footer } from '../../components/footer/Footer';
import { ChartNoAxesColumn, Download, TrendingUp } from 'lucide-react';
import './ReportManagement.css';

export default function ReportManagement() {
  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="report-container">
          <div className="report-header">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ChartNoAxesColumn size={28} color="#8f55d9" /> Báo Cáo Thống Kê (Reports)
            </h1>
            <button className="report-btn-outline"><Download size={18} /> Xuất Báo Cáo</button>
          </div>
          
          <div className="report-grid">
            <div className="report-card">
              <h3>Tổng Giá Trị Kho</h3>
              <div className="report-value">2,450,000,000 đ</div>
              <div className="report-trend positive"><TrendingUp size={16} /> +5.2% so với tháng trước</div>
            </div>
            <div className="report-card">
              <h3>Nhạc Cụ Cần Sửa Chữa</h3>
              <div className="report-value">12 Đàn</div>
              <div className="report-trend negative"><TrendingUp size={16} /> +2 so với tuần trước</div>
            </div>
            <div className="report-card">
              <h3>Lô Hàng Đã Nhập (Tháng)</h3>
              <div className="report-value">5 Lô</div>
              <div className="report-trend positive"><TrendingUp size={16} /> +1 so với tháng trước</div>
            </div>
          </div>
          
          <div className="report-chart-placeholder">
            <h2>Biểu Đồ Nhập Kho Theo Tháng</h2>
            <div className="chart-area">
              <p>Biểu đồ đang được cập nhật...</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

