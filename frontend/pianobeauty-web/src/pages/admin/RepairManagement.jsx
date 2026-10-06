import React, { useState } from 'react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { Footer } from '../../components/footer/Footer';
import { Wrench, PlusCircle, Search, Edit, Trash2, CheckCircle } from 'lucide-react';
import './RepairManagement.css';

export default function RepairManagement() {
  const [repairs, setRepairs] = useState([
    { id: 1, code: 'REP-1001', instrument: 'Yamaha U3H (Serial: 2278357)', issue: 'Kẹt phím, đứt dây', status: 'Đang sửa', cost: 1500000, date: '2026-10-01' },
    { id: 2, code: 'REP-1002', instrument: 'Kawai K300 (Serial: 3345123)', issue: 'Trầy sơn', status: 'Hoàn thành', cost: 500000, date: '2026-10-03' },
  ]);

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        <div className="repair-container">
          <div className="repair-header">
            <h1 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Wrench size={28} color="#8f55d9" /> Quản Lý Sửa Chữa (Repairs)
            </h1>
            <button className="repair-btn-primary"><PlusCircle size={18} /> Tạo Đơn Sửa Chữa</button>
          </div>
          
          <div className="repair-table-wrapper">
            <table className="repair-table">
              <thead>
                <tr>
                  <th>Mã Đơn</th>
                  <th>Nhạc Cụ</th>
                  <th>Vấn Đề</th>
                  <th>Ngày Nhận</th>
                  <th>Chi Phí (Dự Kiến)</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {repairs.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 'bold' }}>{r.code}</td>
                    <td>{r.instrument}</td>
                    <td>{r.issue}</td>
                    <td>{r.date}</td>
                    <td>{r.cost.toLocaleString('vi-VN')} đ</td>
                    <td>
                      <span className={`repair-badge ${r.status === 'Hoàn thành' ? 'repair-badge-green' : 'repair-badge-orange'}`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <button className="repair-icon-btn"><Edit size={18} /></button>
                      <button className="repair-icon-btn"><Trash2 size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

