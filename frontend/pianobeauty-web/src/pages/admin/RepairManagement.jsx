import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { Wrench, PlusCircle, Eye, X } from 'lucide-react';
import repairService from '../../api/repairService';
import { apiErrorMessage } from '../../api/apiError';
import './RepairManagement.css';

export default function RepairManagement() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedRepairOrderId = searchParams.get('repairOrderId');
  const [linkedOrder, setLinkedOrder] = useState(null);
  const [linkedOrderLoading, setLinkedOrderLoading] = useState(false);
  const [linkedOrderError, setLinkedOrderError] = useState('');
  const [repairs, setRepairs] = useState([]);
  const [repairsLoading, setRepairsLoading] = useState(true);
  const [repairsError, setRepairsError] = useState('');

  useEffect(() => {
    const loadRepairs = async () => {
      setRepairsLoading(true);
      setRepairsError('');
      try {
        setRepairs(await repairService.getOrders());
      } catch (cause) {
        setRepairsError(apiErrorMessage(cause, 'Không thể tải danh sách đơn sửa chữa.'));
      } finally {
        setRepairsLoading(false);
      }
    };

    loadRepairs();
  }, []);

  useEffect(() => {
    if (!linkedRepairOrderId) {
      setLinkedOrder(null);
      setLinkedOrderError('');
      return;
    }

    const loadLinkedOrder = async () => {
      setLinkedOrderLoading(true);
      setLinkedOrderError('');
      try {
        setLinkedOrder(await repairService.getOrderById(linkedRepairOrderId));
      } catch (cause) {
        setLinkedOrderError(apiErrorMessage(cause, 'Không thể tải chi tiết đơn sửa chữa.'));
      } finally {
        setLinkedOrderLoading(false);
      }
    };

    loadLinkedOrder();
  }, [linkedRepairOrderId]);

  const formatDate = (value) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
  const statusLabel = (status) => ({
    PENDING: 'Chờ kiểm định',
    INSPECTING: 'Đang kiểm định',
    PENDING_REVIEW: 'Chờ xem xét',
    REJECTED: 'Từ chối',
    APPROVED: 'Đã duyệt (Chờ LK)',
    IN_PROGRESS: 'Đang sửa chữa',
    PENDING_QA: 'Chờ QC',
    COMPLETED: 'Hoàn thành',
    CANCELLED: 'Đã hủy',
  }[status] || status);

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
            <button className="repair-btn-primary" onClick={() => navigate('/repair/create')}>
              <PlusCircle size={18} /> Tạo Đơn Kiểm Định/Sửa Chữa
            </button>
          </div>

          {linkedRepairOrderId && (
            <section className="repair-linked-card">
              <div className="repair-linked-header">
                <div>
                  <span>Đơn sửa chữa được chọn</span>
                  <h2>#{linkedRepairOrderId}</h2>
                </div>
                <button type="button" aria-label="Đóng chi tiết" onClick={() => navigate('/repair', { replace: true })}><X size={18} /></button>
              </div>

              {linkedOrderLoading && <p className="repair-linked-message">Đang tải chi tiết đơn sửa chữa...</p>}
              {linkedOrderError && <p className="repair-linked-error" role="alert">{linkedOrderError}</p>}
              {linkedOrder && !linkedOrderLoading && (
                <>
                  <div className="repair-linked-grid">
                    <div><span>Mã đàn</span><strong>{linkedOrder.inventoryNumber || `#${linkedOrder.instrumentId}`}</strong></div>
                    <div><span>Kỹ thuật viên</span><strong>{linkedOrder.technicianUsername || 'Chưa phân công'}</strong></div>
                    <div><span>Trạng thái</span><strong>{statusLabel(linkedOrder.status)}</strong></div>
                    <div><span>Ngày bắt đầu</span><strong>{formatDate(linkedOrder.startDate)}</strong></div>
                    <div><span>Ngày hoàn thành</span><strong>{formatDate(linkedOrder.completionDate)}</strong></div>
                    <div><span>Số hạng mục</span><strong>{linkedOrder.details?.length || 0}</strong></div>
                  </div>
                  {linkedOrder.notes && <p className="repair-linked-notes"><strong>Ghi chú:</strong> {linkedOrder.notes}</p>}
                  {!!linkedOrder.details?.length && (
                    <div className="repair-linked-details">
                      {linkedOrder.details.map((detail) => (
                        <div key={detail.repairDetailId}>
                          <strong>{detail.repairType || 'Hạng mục sửa chữa'}</strong>
                          <span>{detail.description}</span>
                          <em>{detail.status}</em>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          )}
          
          <div className="repair-table-wrapper">
            <table className="repair-table">
              <thead>
                <tr>
                  <th>Mã Đơn</th>
                  <th>Nhạc Cụ</th>
                  <th>Ghi Chú</th>
                  <th>Ngày Nhận</th>
                  <th>Kỹ Thuật Viên</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {repairsLoading && <tr><td colSpan="7" className="repair-table-message">Đang tải danh sách sửa chữa...</td></tr>}
                {repairsError && <tr><td colSpan="7" className="repair-table-message repair-table-error">{repairsError}</td></tr>}
                {!repairsLoading && !repairsError && repairs.length === 0 && <tr><td colSpan="7" className="repair-table-message">Chưa có đơn sửa chữa.</td></tr>}
                {repairs.map(r => (
                  <tr key={r.repairOrderId}>
                    <td style={{ fontWeight: 'bold' }}>#{r.repairOrderId}</td>
                    <td>{r.inventoryNumber || `Đàn #${r.instrumentId}`}</td>
                    <td>{r.notes || '—'}</td>
                    <td>{formatDate(r.createdAt)}</td>
                    <td>{r.technicianUsername || 'Chưa phân công'}</td>
                    <td>
                      <span className={`repair-badge ${r.status === 'COMPLETED' ? 'repair-badge-green' : 'repair-badge-orange'}`}>
                        {statusLabel(r.status)}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="repair-icon-btn"
                        aria-label={`Xem chi tiết đơn sửa chữa ${r.repairOrderId}`}
                        onClick={() => navigate(`/repair/${r.repairOrderId}`)}
                      >
                        <Eye size={18} />
                      </button>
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

