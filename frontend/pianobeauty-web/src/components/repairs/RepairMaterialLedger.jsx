import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Package, 
  Boxes, 
  CheckCircle2, 
  AlertCircle, 
  MapPin, 
  ArrowUpRight, 
  Clock, 
  Sparkles
} from 'lucide-react';
import { businessGet, businessPost, businessError, money } from '../../api/businessService';
import { getCurrentUser } from '../../api/authService';
import './RepairMaterialLedger.css';

export default function RepairMaterialLedger({ order, onSaved }) {
  const [rows, setRows] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await businessGet('business-inventory/repair-materials', { repairOrderId: order.repairOrderId });
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let active = true;
    businessGet('business-inventory/repair-materials', { repairOrderId: order.repairOrderId })
      .then(data => {
        if (active) {
          setRows(Array.isArray(data) ? data : []);
          setError('');
        }
      })
      .catch(cause => {
        if (active) setError(businessError(cause));
      });
    return () => { active = false; };
  }, [order.repairOrderId, order.updatedAt, order.status]);

  const user = getCurrentUser();
  const role = String(user?.role || user?.roleCode || '').toUpperCase();
  const canReport = (role === 'ADMIN' || (role === 'REPAIR_TECHNICIAN' && Number(user?.userId) === Number(order.technicianId)))
    && ['IN_PROGRESS', 'PENDING_QA'].includes(order.status);

  const save = async (event, row) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const val = quantities[row.repairMaterialAllocationId];
      const usedQty = val !== undefined && val !== '' ? Number(val) : 0;
      await businessPost(`business-inventory/repair-materials/${row.repairMaterialAllocationId}/usage`, { usedQuantity: usedQty });
      await load();
      await onSaved?.();
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!rows.length && !error) return null;

  const totalAllocated = rows.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const totalUsed = rows.reduce((s, r) => s + (r.usedQuantity != null ? Number(r.usedQuantity) : 0), 0);
  const totalReturned = rows.reduce((s, r) => s + (Number(r.returnedQuantity) || 0), 0);
  const pendingCount = rows.filter(r => r.usedQuantity == null).length;
  const isFullyReconciled = rows.length > 0 && pendingCount === 0;

  return (
    <section className="repair-material-ledger-card">
      <div className="rml-header">
        <div className="rml-header-left">
          <div className="rml-icon-badge">
            <Boxes size={22} />
          </div>
          <div>
            <h3>Đối chiếu linh kiện và vị trí lấy hàng</h3>
            <p>Kiểm tra số lượng thực nhận, ghi nhận thực dùng và tự động hoàn trả số dư về đúng thùng và vị trí kho.</p>
          </div>
        </div>
        <div className="rml-header-actions">
          <Link to="/warehouse-management/parts" className="rml-header-link" target="_blank" rel="noreferrer">
            <Package size={14} /> Quản lý linh kiện <ArrowUpRight size={13} />
          </Link>
          <Link to="/warehouse-location?tab=SPARE_PART" className="rml-header-link" target="_blank" rel="noreferrer">
            <MapPin size={14} /> Vị trí kho <ArrowUpRight size={13} />
          </Link>
        </div>
      </div>

      {error && (
        <div className="rml-alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Stats Bar */}
      <div className="rml-stats-grid">
        <div className="rml-stat-item">
          <span className="rml-stat-label">Tổng linh kiện đã nhận</span>
          <strong className="rml-stat-val primary">{totalAllocated} <small>cái</small></strong>
        </div>
        <div className="rml-stat-item">
          <span className="rml-stat-label">Đã thực dùng</span>
          <strong className="rml-stat-val info">{totalUsed} <small>cái</small></strong>
        </div>
        <div className="rml-stat-item">
          <span className="rml-stat-label">Hoàn trả kho</span>
          <strong className="rml-stat-val success">
            {totalReturned > 0 ? `↩ ${totalReturned}` : '0'} <small>cái</small>
          </strong>
        </div>
        <div className="rml-stat-item">
          <span className="rml-stat-label">Tiến độ đối chiếu</span>
          <div className="rml-stat-badge-wrap">
            {isFullyReconciled ? (
              <span className="rml-status-pill success">
                <CheckCircle2 size={13} /> Đã đối chiếu 100%
              </span>
            ) : (
              <span className="rml-status-pill warning">
                <Clock size={13} /> Còn {pendingCount} thùng chờ chốt
              </span>
            )}
          </div>
        </div>
      </div>

      {pendingCount > 0 && (
        <div className="rml-instruction-banner">
          <Sparkles size={16} color="#4f46e5" />
          <span>
            <strong>Hướng dẫn:</strong> Nhập số lượng thực tế sử dụng cho từng thùng. Phần dư còn lại (<code>Đã nhận - Thực dùng</code>) sẽ được hệ thống hoàn trả trực tiếp về thùng và vị trí kho ban đầu ngay khi bấm chốt.
          </span>
        </div>
      )}

      <div className="rml-table-container">
        <table className="rml-table">
          <thead>
            <tr>
              <th style={{ width: '40px' }}>STT</th>
              <th>Linh kiện</th>
              <th>Mã thùng</th>
              <th>Vị trí kệ kho</th>
              <th style={{ textAlign: 'center' }}>Đã nhận</th>
              <th style={{ textAlign: 'center' }}>Thực dùng</th>
              <th style={{ textAlign: 'center' }}>Hoàn dư</th>
              <th style={{ textAlign: 'center' }}>Tồn trong thùng</th>
              <th style={{ textAlign: 'right' }}>Chi phí thực dùng</th>
              <th style={{ textAlign: 'center', minWidth: '220px' }}>Thao tác đối chiếu</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => {
              const isReported = row.usedQuantity != null;
              const isOutsidePo = Number(row.unitCost) === 0;
              const currentInput = quantities[row.repairMaterialAllocationId] ?? '';
              const calculatedReturned = currentInput !== '' ? Math.max(0, row.quantity - Number(currentInput)) : null;

              return (
                <tr key={row.repairMaterialAllocationId} className={isReported ? 'rml-row-done' : 'rml-row-pending'}>
                  <td className="rml-cell-index">{idx + 1}</td>
                  <td>
                    <div className="rml-part-info">
                      <strong className="rml-part-name">{row.partName}</strong>
                      <div className="rml-part-tags">
                        {isOutsidePo ? (
                          <span className="rml-tag-free" title="Linh kiện ngoài PO (0 VNĐ)">🎁 Ngoài PO (0 ₫)</span>
                        ) : (
                          <span className="rml-tag-po" title={`Lô nhập PO - Đơn giá ${money(row.unitCost)}`}>
                            📦 PO · {money(row.unitCost)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className="rml-box-chip">
                      📦 {row.containerName || 'Kệ chung'}
                    </span>
                  </td>
                  <td>
                    {row.locationId ? (
                      <Link 
                        to={`/warehouse-location?tab=SPARE_PART&locationId=${row.locationId}`}
                        className="rml-loc-link"
                        title="Xem vị trí trên sơ đồ kho"
                      >
                        <MapPin size={13} /> {row.locationName || row.locationCode || 'Xem vị trí'}
                      </Link>
                    ) : (
                      <span className="rml-loc-muted">Chưa gán vị trí</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="rml-qty-badge received">
                      {row.quantity} cái
                    </span>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {isReported ? (
                      <span className={`rml-qty-badge ${row.usedQuantity === 0 ? 'zero' : 'used'}`}>
                        {row.usedQuantity === 0 ? '0 cái' : `✓ ${row.usedQuantity} cái`}
                      </span>
                    ) : (
                      <span className="rml-qty-badge pending">Chưa chốt</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {isReported ? (
                      row.returnedQuantity > 0 ? (
                        <span className="rml-qty-badge returned" title="Đã hoàn trả về kho">
                          ↩ {row.returnedQuantity} cái
                        </span>
                      ) : (
                        <span className="rml-qty-muted">0</span>
                      )
                    ) : (
                      <span className="rml-qty-muted">—</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <span className="rml-qty-remaining">
                      {row.remainingQuantity != null ? `${row.remainingQuantity} cái` : '—'}
                    </span>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <strong className={isReported ? (row.usedQuantity === 0 || isOutsidePo ? 'rml-cost-free' : 'rml-cost-active') : 'rml-cost-muted'}>
                      {!isReported ? 'Chưa chốt' : isOutsidePo ? '0 ₫' : money(row.usedQuantity * row.unitCost)}
                    </strong>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {canReport && !isReported ? (
                      <form className="rml-action-form" onSubmit={e => save(e, row)}>
                        <div className="rml-quick-buttons">
                          <button
                            type="button"
                            className="rml-quick-btn full"
                            title={`Dùng trọn vẹn ${row.quantity} cái`}
                            onClick={() => setQuantities({ ...quantities, [row.repairMaterialAllocationId]: row.quantity })}
                          >
                            Dùng hết
                          </button>
                          <button
                            type="button"
                            className="rml-quick-btn return"
                            title="Không dùng, hoàn lại cả thùng"
                            onClick={() => setQuantities({ ...quantities, [row.repairMaterialAllocationId]: 0 })}
                          >
                            Hoàn hết
                          </button>
                        </div>
                        <div className="rml-input-row">
                          <input
                            aria-label={`Thực dùng ${row.partName} ${row.containerName}`}
                            type="number"
                            required
                            min="0"
                            max={row.quantity}
                            step="1"
                            disabled={busy}
                            placeholder="SL"
                            value={currentInput}
                            onChange={e => setQuantities({ ...quantities, [row.repairMaterialAllocationId]: e.target.value })}
                            className="rml-input-qty"
                          />
                          <button type="submit" disabled={busy || currentInput === ''} className="rml-btn-submit">
                            {busy ? '...' : 'Chốt'}
                          </button>
                        </div>
                        {calculatedReturned != null && (
                          <div className="rml-preview-tip">
                            {calculatedReturned > 0 ? `↩ Hoàn ${calculatedReturned} về kho` : '✓ Dùng hết 100%'}
                          </div>
                        )}
                      </form>
                    ) : isReported ? (
                      <div className="rml-done-badge">
                        <CheckCircle2 size={14} /> Đã đối chiếu
                      </div>
                    ) : (
                      <div className="rml-waiting-badge">
                        <Clock size={13} /> Chờ kỹ thuật viên
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
