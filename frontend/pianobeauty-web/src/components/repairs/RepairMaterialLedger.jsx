import { useEffect, useState } from 'react';
import WarehouseLocationMapDialog from '../admin/WarehouseLocationMapDialog';
import { Boxes, CheckCircle2, AlertCircle, MapPin, Minus, Plus, Clock } from 'lucide-react';
import { businessGet, businessPost, businessError, money } from '../../api/businessService';
import { getCurrentUser } from '../../api/authService';
import './RepairMaterialLedger.css';

export default function RepairMaterialLedger({
  order,
  onSaved,
  embedded = false,
  selectedRepairDetailId = 'ALL',
}) {
  const [rows, setRows] = useState([]);
  const [mapTarget, setMapTarget] = useState(null);
  const [quantities, setQuantities] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    try {
      const data = await businessGet('business-inventory/repair-materials', {
        repairOrderId: order.repairOrderId,
      });
      setRows(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let active = true;
    businessGet('business-inventory/repair-materials', { repairOrderId: order.repairOrderId })
      .then((data) => {
        if (active) {
          setRows(Array.isArray(data) ? data : []);
          setError('');
        }
      })
      .catch((cause) => {
        if (active) {
          setError(businessError(cause));
        }
      });
    return () => {
      active = false;
    };
  }, [order.repairOrderId, order.updatedAt, order.status]);

  const user = getCurrentUser();
  const role = String(user?.role || user?.roleCode || '').toUpperCase();
  const currentUserId = user?.userId ?? user?.id;
  const isTechnicianRole = [
    'REPAIR_TECHNICIAN',
    'REPAIR TECHNICIAN',
    'TECHNICIAN',
    'KY_THUAT_VIEN',
  ].includes(role);
  const canReport =
    (role === 'ADMIN' ||
      (isTechnicianRole && Number(currentUserId) === Number(order.technicianId))) &&
    ['IN_PROGRESS', 'PENDING_QA'].includes(order.status);

  const saveAll = async () => {
    setBusy(true);
    setError('');
    try {
      const pendingRows = visibleRows.filter((row) => row.usedQuantity == null);
      for (const row of pendingRows) {
        const usedQty = Number(quantities[row.repairMaterialAllocationId]);
        await businessPost(
          `business-inventory/repair-materials/${row.repairMaterialAllocationId}/usage`,
          { usedQuantity: usedQty },
        );
      }
      setQuantities({});
      await load();
      await onSaved?.();
    } catch (cause) {
      setError(businessError(cause));
    } finally {
      setBusy(false);
    }
  };

  if (!rows.length && !error) {
    return null;
  }

  const visibleRows =
    selectedRepairDetailId === 'ALL'
      ? rows
      : rows.filter((row) => Number(row.repairDetailId) === Number(selectedRepairDetailId));
  const pendingVisibleRows = visibleRows.filter((row) => row.usedQuantity == null);
  const allPendingQuantitiesEntered =
    pendingVisibleRows.length > 0 &&
    pendingVisibleRows.every((row) => {
      const value = quantities[row.repairMaterialAllocationId];
      const numberValue = Number(value);
      return (
        value !== undefined &&
        value !== '' &&
        Number.isInteger(numberValue) &&
        numberValue >= 0 &&
        numberValue <= Number(row.quantity)
      );
    });

  return (
    <section className={`repair-material-ledger-card ${embedded ? 'is-embedded' : ''}`}>
      {mapTarget && (
        <WarehouseLocationMapDialog
          target={mapTarget}
          startAtLocation
          onClose={() => setMapTarget(null)}
        />
      )}
      <div className="rml-header">
        <div className="rml-header-left">
          <div className="rml-icon-badge">
            <Boxes size={22} />
          </div>
          <div>
            <h3>Đối chiếu linh kiện</h3>
            <p>Ghi nhận số lượng thực dùng. Phần dư được hoàn về đúng thùng và vị trí kho.</p>
          </div>
        </div>
        <span className={`rml-status-pill ${pendingVisibleRows.length ? 'warning' : 'success'}`}>
          {pendingVisibleRows.length
            ? `${pendingVisibleRows.length} dòng chờ chốt`
            : 'Đã đối chiếu đầy đủ'}
        </span>
      </div>

      <div className="rml-stats-grid">
        <div className="rml-stat-item">
          <span className="rml-stat-label">Đã nhận</span>
          <strong className="rml-stat-val primary">
            {visibleRows.reduce((sum, row) => sum + Number(row.quantity || 0), 0)} <small>cái</small>
          </strong>
        </div>
        <div className="rml-stat-item">
          <span className="rml-stat-label">Thực dùng đã chốt</span>
          <strong className="rml-stat-val info">
            {visibleRows.reduce((sum, row) => sum + Number(row.usedQuantity || 0), 0)} <small>cái</small>
          </strong>
        </div>
        <div className="rml-stat-item">
          <span className="rml-stat-label">Đã hoàn kho</span>
          <strong className="rml-stat-val success">
            {visibleRows.reduce((sum, row) => sum + Number(row.returnedQuantity || 0), 0)} <small>cái</small>
          </strong>
        </div>
      </div>

      {error && (
        <div
          className="rml-alert-error"
          role="alert"
        >
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      <div
        className="rml-table-container"
        role="region"
        aria-label="Chi tiết đối chiếu linh kiện"
        tabIndex={0}
      >
        <table className="rml-table">
          <colgroup>
            <col style={{ width: '4%' }} />
            <col style={{ width: '16%' }} />
            <col style={{ width: '21%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '13%' }} />
            <col style={{ width: '9%' }} />
            <col style={{ width: '12%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>
          <thead>
            <tr>
              <th>STT</th>
              <th>Linh kiện</th>
              <th>Thùng &amp; vị trí kho</th>
              <th style={{ textAlign: 'center' }}>Đã nhận</th>
              <th style={{ textAlign: 'center' }}>
                {canReport && pendingVisibleRows.length ? 'Nhập thực dùng' : 'Thực dùng'}
              </th>
              <th style={{ textAlign: 'center' }}>Hoàn dư</th>
              <th style={{ textAlign: 'right' }}>Thành tiền</th>
              <th style={{ textAlign: 'center' }}>Đối chiếu</th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, idx) => {
              const isReported = row.usedQuantity != null;
              const isOutsidePo = Number(row.unitCost) === 0;
              const currentInput = quantities[row.repairMaterialAllocationId] ?? '';
              const isValidInput =
                currentInput !== '' &&
                Number.isInteger(Number(currentInput)) &&
                Number(currentInput) >= 0 &&
                Number(currentInput) <= Number(row.quantity);
              const calculatedReturned = isValidInput
                ? Number(row.quantity) - Number(currentInput)
                : null;

              return (
                <tr
                  key={row.repairMaterialAllocationId}
                  className={isReported ? 'rml-row-done' : 'rml-row-pending'}
                >
                  <td
                    data-label="STT"
                    className="rml-cell-index"
                  >
                    {idx + 1}
                  </td>
                  <td data-label="Linh kiện">
                    <div className="rml-part-info">
                      <strong className="rml-part-name">{row.partName}</strong>
                      <div className="rml-part-tags">
                        {isOutsidePo ? (
                          <span
                            className="rml-tag-free"
                            title="Linh kiện ngoài PO (0 VNĐ)"
                          >🎁 Ngoài PO (0 ₫)</span>
                        ) : (
                          <span
                            className="rml-tag-po"
                            title={`Lô nhập PO - Đơn giá ${money(row.unitCost)}`}
                          >
                            📦 PO · {money(row.unitCost)}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td data-label="Thùng & vị trí kho">
                    <span className="rml-box-chip">
                      📦 {row.containerName || 'Kệ chung'}</span>
                    <div className="rml-storage-location">
                      {row.locationId ? (
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setMapTarget({
                            id: row.locationId,
                            code: row.locationCode,
                            label: row.locationName || row.locationCode || 'Vị trí linh kiện',
                          })}
                          className="rml-loc-link"
                          title="Xem vị trí trên sơ đồ kho"
                        >
                          <MapPin size={13} /> {row.locationName || row.locationCode || 'Xem vị trí'}
                        </button>
                      ) : (
                        <span className="rml-loc-muted">Chưa gán vị trí</span>
                      )}
                    </div>
                    <small className="rml-stock-caption">Tồn trong thùng: <strong>
                        {row.remainingQuantity != null ? `${row.remainingQuantity} cái` : '—'}
                      </strong>
                    </small>
                  </td>
                  <td
                    data-label="Đã nhận"
                    style={{ textAlign: 'center' }}
                  >
                    <span className="rml-qty-badge received">{row.quantity} cái
                    </span>
                  </td>
                  <td
                    data-label="Thực dùng"
                    style={{ textAlign: 'center' }}
                  >
                    {isReported ? (
                      <span className={`rml-qty-badge ${row.usedQuantity === 0 ? 'zero' : 'used'}`}>
                        {row.usedQuantity === 0 ? '0 cái' : `✓ ${row.usedQuantity} cái`}
                      </span>
                    ) : canReport ? (
                      <div className="rml-usage-field">
                        <div
                          className="rml-quantity-stepper"
                          role="group"
                          aria-label={`Số lượng thực dùng ${row.partName}`}
                        >
                          <button
                            type="button"
                            aria-label={`Giảm thực dùng ${row.partName}`}
                            disabled={busy || currentInput === '' || Number(currentInput) <= 0}
                            onClick={() =>
                              setQuantities((current) => ({
                                ...current,
                                [row.repairMaterialAllocationId]: Math.max(
                                  0,
                                  Number(currentInput) - 1,
                                ),
                              }))
                            }
                          >
                            <Minus size={14} />
                          </button>
                          <input
                            aria-label={`Thực dùng ${row.partName} ${row.containerName}`}
                            aria-invalid={currentInput !== '' && !isValidInput}
                            type="number"
                            inputMode="numeric"
                            min="0"
                            max={row.quantity}
                            step="1"
                            disabled={busy}
                            placeholder="—"
                            value={currentInput}
                            onChange={(e) =>
                              setQuantities((current) => ({
                                ...current,
                                [row.repairMaterialAllocationId]: e.target.value,
                              }))
                            }
                            className="rml-stepper-input"
                          />
                          <button
                            type="button"
                            aria-label={`Tăng thực dùng ${row.partName}`}
                            disabled={busy || Number(currentInput) >= Number(row.quantity)}
                            onClick={() =>
                              setQuantities((current) => ({
                                ...current,
                                [row.repairMaterialAllocationId]: Math.min(
                                  Number(row.quantity),
                                  Math.max(0, Number(currentInput) || 0) + 1,
                                ),
                              }))
                            }
                          >
                            <Plus size={14} />
                          </button>
                        </div>
                        <small
                          className={
                            currentInput !== '' && !isValidInput
                              ? 'rml-input-error'
                              : 'rml-input-hint'
                          }
                        >0–{row.quantity} cái</small>
                      </div>
                    ) : (
                      <span className="rml-qty-badge pending">Chưa chốt</span>
                    )}
                  </td>
                  <td
                    data-label="Hoàn dư"
                    style={{ textAlign: 'center' }}
                  >
                    {isReported ? (
                      row.returnedQuantity > 0 ? (
                        <span
                          className="rml-qty-badge returned"
                          title="Đã hoàn trả về kho"
                        >
                          ↩ {row.returnedQuantity} cái
                        </span>
                      ) : (
                        <span className="rml-qty-muted">0</span>
                      )
                    ) : calculatedReturned != null ? (
                      <span
                        className="rml-return-preview"
                        title="Số lượng dự kiến hoàn sau khi chốt"
                      >
                        {calculatedReturned} cái<small>Dự kiến</small>
                      </span>
                    ) : (
                      <span className="rml-qty-muted">—</span>
                    )}
                  </td>
                  <td
                    data-label="Thành tiền"
                    style={{ textAlign: 'right' }}
                  >
                    <strong
                      className={
                        isReported
                          ? row.usedQuantity === 0 || isOutsidePo
                            ? 'rml-cost-free'
                            : 'rml-cost-active'
                          : 'rml-cost-muted'
                      }
                    >
                      {!isReported
                        ? 'Chưa chốt'
                        : isOutsidePo
                          ? '0 ₫'
                          : money(row.usedQuantity * row.unitCost)}
                    </strong>
                  </td>
                  <td
                    data-label="Đối chiếu"
                    style={{ textAlign: 'center' }}
                  >
                    {canReport && !isReported ? (
                      <div className="rml-action-form">
                        <div className="rml-quick-buttons">
                          <button
                            type="button"
                            className="rml-quick-btn full"
                            disabled={busy}
                            title={`Dùng trọn vẹn ${row.quantity} cái`}
                            onClick={() =>
                              setQuantities((current) => ({
                                ...current,
                                [row.repairMaterialAllocationId]: row.quantity,
                              }))
                            }
                          >
                            Dùng hết
                          </button>
                          <button
                            type="button"
                            className="rml-quick-btn return"
                            disabled={busy}
                            title={`Không dùng, hoàn lại ${row.quantity} cái đã nhận`}
                            onClick={() =>
                              setQuantities((current) => ({
                                ...current,
                                [row.repairMaterialAllocationId]: 0,
                              }))
                            }
                          >
                            Hoàn hết
                          </button>
                        </div>
                      </div>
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
      {canReport && pendingVisibleRows.length > 0 && (
        <div className="rml-bulk-action">
          <div className="rml-bulk-guidance">
            <strong>Nhập thực dùng, sau đó chốt số lượng</strong>
            <span>Đã nhập {
                pendingVisibleRows.filter(
                  (row) =>
                    quantities[row.repairMaterialAllocationId] !== undefined &&
                    quantities[row.repairMaterialAllocationId] !== '',
                ).length
              }/{pendingVisibleRows.length} dòng · Ví dụ nhận 5, dùng 2: nhập 2 để hoàn 3 về kho. Owner xem log tại Lịch sử &amp; truy vết.</span>
          </div>
          <button
            type="button"
            className="rml-btn-submit rml-btn-submit-all"
            disabled={busy || !allPendingQuantitiesEntered}
            onClick={saveAll}
          >
            {busy ? 'Đang chốt...' : 'Chốt số lượng thực tế'}
          </button>
        </div>
      )}
    </section>
  );
}
