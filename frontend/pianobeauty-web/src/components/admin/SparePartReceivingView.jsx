import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Package,
  Save,
  AlertTriangle,
  TrendingUp,
  Boxes,
  Truck,
  MapPin,
  Trash2,
  Layers,
  Plus,
} from 'lucide-react';
import { receivingService } from '../../api/supplyService';
import { warehouseLocationService } from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import modal from '../../services/modalService';

/**
 * SparePartReceivingView — Chế độ nhận hàng cho phiếu nhập linh kiện theo thùng.
 *
 * Tính năng chính:
 *   - Quản lý linh kiện nhập theo Thùng (Box)
 *   - Yêu cầu điền Mã thùng (Box Code), Số lượng trong thùng và Kệ lưu kho (Rack)
 *   - Hiển thị danh sách các thùng đã nhập kho và cho phép xóa/hoàn tác thùng
 *   - Khi nhận đủ số lượng -> Hoàn tất nhập kho & cộng thẳng tồn kho SparePart.StockQuantity
 */
export default function SparePartReceivingView({ receivingId, detail, onCompleted, onError }) {
  const [locations, setLocations] = useState([]);
  const [boxDrafts, setBoxDrafts] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');

  // Lấy các BatchItem thuộc SparePart
  const sparePartItems = useMemo(() => {
    const items = detail?.batchItems || detail?.batch?.batchItems || [];
    return items
      .filter((it) => it.isSparePart === true || it.sparePartId != null)
      .map((it) => ({
        batchItemId: it.batchItemId,
        partName: it.instrumentName || it.partName || 'Linh kiện',
        partCode: it.sparePartCode || it.partCode || '',
        unit: it.partUnit || 'Cái',
        packageQuantity: it.packageQuantity,
        quantityPerPackage: it.quantityPerPackage,
        orderedQuantity: it.quantity,
        proposedPrice: it.proposedPurchasePrice,
        sparePartId: it.sparePartId,
      }));
  }, [detail]);

  // Danh sách các thùng đã nhập (QuantityEntries của linh kiện)
  const sparePartEntries = useMemo(() => {
    const entries = detail?.quantityEntries || [];
    const validBatchItemIds = new Set(sparePartItems.map((it) => it.batchItemId));
    return entries.filter((e) => validBatchItemIds.has(e.batchItemId) || e.isSparePart);
  }, [detail, sparePartItems]);

  // Tính số lượng thực nhận dựa trên QuantityEntries
  const actualByBatchItem = useMemo(() => {
    const map = {};
    sparePartEntries.forEach((entry) => {
      if (entry.batchItemId) {
        map[entry.batchItemId] = (map[entry.batchItemId] || 0) + (entry.quantity || 0);
      }
    });
    return map;
  }, [sparePartEntries]);

  // Đếm số thùng đã nhận cho mỗi BatchItem
  const boxesByBatchItem = useMemo(() => {
    const map = {};
    sparePartEntries.forEach((entry) => {
      if (entry.batchItemId) {
        map[entry.batchItemId] = (map[entry.batchItemId] || 0) + 1;
      }
    });
    return map;
  }, [sparePartEntries]);

  // Tải danh sách vị trí lưu kho dành cho linh kiện (SPARE_PART)
  useEffect(() => {
    warehouseLocationService
      .getOptions({ locationType: 'SPARE_PART' })
      .then((locs) => {
        setLocations(Array.isArray(locs) ? locs : []);
      })
      .catch(() => {});
  }, [detail?.receivingRecordId, detail?.warehouseId]);

  // Tự động khởi tạo giá trị dự thảo (draft) cho từng dòng linh kiện nếu chưa có
  useEffect(() => {
    setBoxDrafts((prev) => {
      const updated = { ...prev };
      sparePartItems.forEach((it) => {
        if (!updated[it.batchItemId]) {
          const actual = actualByBatchItem[it.batchItemId] || 0;
          const remaining = Math.max(0, it.orderedQuantity - actual);
          const defaultBoxQty = it.quantityPerPackage
            ? Math.min(it.quantityPerPackage, remaining || it.quantityPerPackage)
            : remaining || 1;
          const nextBoxIndex = sparePartEntries.length + 1;
          updated[it.batchItemId] = {
            boxCode: `THUNG-${String(nextBoxIndex).padStart(2, '0')}`,
            quantity: defaultBoxQty > 0 ? String(defaultBoxQty) : '1',
            locationId: locations[0]?.locationId ? String(locations[0].locationId) : '',
          };
        }
      });
      return updated;
    });
  }, [sparePartItems, sparePartEntries.length, locations, actualByBatchItem]);

  const allFullyReceived =
    sparePartItems.length > 0 &&
    sparePartItems.every((it) => (actualByBatchItem[it.batchItemId] || 0) >= it.orderedQuantity);

  const totalOrdered = sparePartItems.reduce((s, it) => s + it.orderedQuantity, 0);
  const totalActual = sparePartItems.reduce(
    (s, it) => s + (actualByBatchItem[it.batchItemId] || 0),
    0,
  );
  const totalOrderedBoxes = sparePartItems.reduce(
    (s, it) => s + (Number(it.packageQuantity) || 0),
    0,
  );

  const updateDraft = (batchItemId, field, value) => {
    setBoxDrafts((prev) => ({
      ...prev,
      [batchItemId]: {
        ...(prev[batchItemId] || {}),
        [field]: value,
      },
    }));
  };

  const handleAddBox = async (batchItem) => {
    const draft = boxDrafts[batchItem.batchItemId] || {};
    const boxCode = (draft.boxCode || '').trim();
    if (!boxCode) {
      onError?.('Vui lòng nhập Mã thùng (VD: THUNG-01).');
      return;
    }
    const qty = Number(draft.quantity);
    if (!qty || qty <= 0) {
      onError?.(`Vui lòng nhập số lượng linh kiện trong thùng > 0 cho "${batchItem.partName}".`);
      return;
    }
    if (!draft.locationId) {
      onError?.('Vui lòng chọn kệ lưu trữ tiếp nhận để xếp thùng vào.');
      return;
    }

    setSubmitting(true);
    try {
      await receivingService.addQuantityEntry(receivingId, {
        batchItemId: batchItem.batchItemId,
        instrumentTypeId: 1,
        modelId: 1,
        instrumentName: batchItem.partName,
        containerName: boxCode,
        quantity: qty,
        locationId: Number(draft.locationId),
        notes: null,
      });

      const nextBoxIndex = sparePartEntries.length + 2;
      const actualAfter = (actualByBatchItem[batchItem.batchItemId] || 0) + qty;
      const remainingAfter = Math.max(0, batchItem.orderedQuantity - actualAfter);
      const nextDefaultQty = batchItem.quantityPerPackage
        ? Math.min(batchItem.quantityPerPackage, remainingAfter || batchItem.quantityPerPackage)
        : remainingAfter || 1;

      updateDraft(
        batchItem.batchItemId,
        'boxCode',
        `THUNG-${String(nextBoxIndex).padStart(2, '0')}`,
      );
      updateDraft(
        batchItem.batchItemId,
        'quantity',
        nextDefaultQty > 0 ? String(nextDefaultQty) : '1',
      );

      setSuccess(`✅ Đã ghi nhận thùng "${boxCode}" (${qty} ${batchItem.unit}) xếp vào kệ.`);
      if (onCompleted) {
        onCompleted();
      }
    } catch (cause) {
      onError?.(apiErrorMessage(cause, 'Không thể ghi nhận thùng linh kiện.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBox = async (entry) => {
    const confirmed = await modal.confirm({
      title: 'Xóa thùng linh kiện',
      message: `Bạn có chắc muốn xóa thùng "${entry.containerName}" (${entry.quantity} cái)?`,
      variant: 'danger',
      confirmText: 'Xóa thùng',
    });
    if (!confirmed) {
      return;
    }
    setSubmitting(true);
    try {
      await receivingService.deleteQuantityEntry(receivingId, entry.receivingQuantityEntryId);
      setSuccess(`Đã xóa thùng "${entry.containerName}".`);
      if (onCompleted) {
        onCompleted();
      }
    } catch (cause) {
      onError?.(apiErrorMessage(cause, 'Không thể xóa thùng.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!allFullyReceived) {
      onError?.('Vui lòng nhận đủ số lượng linh kiện trước khi hoàn tất.');
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Xác nhận nhập kho',
      message:
        'Xác nhận hoàn tất nhập kho cho tất cả linh kiện? Tồn kho sẽ được cộng ngay lập tức.',
      variant: 'primary',
      confirmText: 'Hoàn tất nhập kho',
    });
    if (!confirmed) {
      return;
    }

    setSubmitting(true);
    try {
      const result = await receivingService.confirmSpareParts(receivingId);
      setSuccess(
        `✅ Đã hoàn tất nhập kho: cộng ${result?.updatedParts?.length || sparePartItems.length} loại linh kiện vào tồn.`,
      );
      if (onCompleted) {
        onCompleted(true);
      }
    } catch (cause) {
      onError?.(apiErrorMessage(cause, 'Không thể hoàn tất nhập kho.'));
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (v) => `${new Intl.NumberFormat('vi-VN').format(Number(v) || 0)} đ`;

  if (sparePartItems.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
        Phiếu nhập này không chứa linh kiện.
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      {/* Header Info Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)',
          border: '1px solid #a7f3d0',
          padding: 18,
          borderRadius: 12,
          marginBottom: 16,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
            }}
          >
            <Boxes size={24} />
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, color: '#065f46', fontWeight: 700 }}>
              Nhập kho linh kiện theo thùng
            </h3>
            <p style={{ margin: '4px 0 0', fontSize: 13, color: '#047857' }}>
              Phiếu <strong>{detail?.receivingCode}</strong> • PO <strong>{detail?.batchCode}</strong>
              {totalOrderedBoxes > 0 && ` • Tổng đặt: ${totalOrderedBoxes} thùng`}
            </p>
          </div>
        </div>

        <div style={{ textAlign: 'right', display: 'flex', gap: 20, alignItems: 'center' }}>
          <div
            style={{
              textAlign: 'center',
              background: '#ffffff',
              padding: '6px 14px',
              borderRadius: 8,
              border: '1px solid #bbf7d0',
            }}
          >
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>SỐ THÙNG ĐÃ XẾP</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#047857' }}>
              {sparePartEntries.length} {totalOrderedBoxes > 0 ? `/ ${totalOrderedBoxes} thùng` : 'thùng'}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>TỔNG TIẾN ĐỘ LINH KIỆN</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#047857' }}>
              {totalActual} / {totalOrdered}
              <span style={{ fontSize: 13, color: '#64748b', marginLeft: 6, fontWeight: 500 }}>
                ({totalOrdered > 0 ? Math.round((totalActual / totalOrdered) * 100) : 0}%)
              </span>
            </div>
          </div>
        </div>
      </div>

      {success && (
        <div
          style={{
            background: '#d1fae5',
            color: '#065f46',
            padding: '10px 14px',
            borderRadius: 8,
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          {success}
        </div>
      )}

      {/* Danh sách các dòng linh kiện cần nhập */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 24 }}>
        {sparePartItems.map((it) => {
          const actual = actualByBatchItem[it.batchItemId] || 0;
          const boxesCount = boxesByBatchItem[it.batchItemId] || 0;
          const remaining = Math.max(0, it.orderedQuantity - actual);
          const isDone = actual >= it.orderedQuantity;
          const draft = boxDrafts[it.batchItemId] || {};
          const hasPackageSpec = it.packageQuantity && it.quantityPerPackage;

          return (
            <div
              key={it.batchItemId}
              style={{
                background: '#ffffff',
                border: isDone ? '1px solid #86efac' : '1px solid #cbd5e1',
                borderRadius: 12,
                padding: 16,
                boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
              }}
            >
              {/* Header của linh kiện */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                  marginBottom: 12,
                  paddingBottom: 12,
                  borderBottom: '1px solid #f1f5f9',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Package
                    size={20}
                    color="#059669"
                  />
                  <div>
                    <strong style={{ fontSize: 15, color: '#1e293b' }}>{it.partName}</strong>
                    {it.partCode && (
                      <span
                        className="sbm-id-badge"
                        style={{ marginLeft: 8, fontSize: 11 }}
                      >
                        {it.partCode}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                  {hasPackageSpec && (
                    <span
                      style={{
                        background: '#eff6ff',
                        color: '#1d4ed8',
                        border: '1px solid #bfdbfe',
                        padding: '3px 10px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      Quy cách: {it.packageQuantity} thùng × {it.quantityPerPackage} {it.unit}
                    </span>
                  )}

                  <span style={{ fontSize: 13, color: '#475569' }}>
                    Đã nhận: <strong style={{ color: isDone ? '#059669' : '#dc2626' }}>{actual}</strong> / {it.orderedQuantity} {it.unit}
                    {boxesCount > 0 && ` (${boxesCount} thùng)`}
                  </span>

                  {isDone ? (
                    <span
                      className="sbm-badge sbm-badge-green"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Check size={13} /> Đã nhận đủ
                    </span>
                  ) : (
                    <span className="sbm-badge sbm-badge-orange">
                      Còn thiếu {remaining} {it.unit}
                    </span>
                  )}
                </div>
              </div>

              {/* Form nhập mã thùng cho linh kiện này (nếu chưa nhận đủ) */}
              {!isDone ? (
                <div
                  style={{
                    background: '#f8fafc',
                    border: '1px dashed #cbd5e1',
                    borderRadius: 8,
                    padding: '12px 14px',
                    display: 'grid',
                    gridTemplateColumns: '180px 140px 1fr auto',
                    gap: 12,
                    alignItems: 'flex-end',
                  }}
                >
                  <div>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#475569',
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Mã thùng *
                    </label>
                    <input
                      type="text"
                      className="sbm-input"
                      style={{ height: 36, fontSize: 13 }}
                      placeholder="VD: THUNG-01"
                      value={draft.boxCode || ''}
                      onChange={(e) => updateDraft(it.batchItemId, 'boxCode', e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#475569',
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      SL trong thùng ({it.unit}) *
                    </label>
                    <input
                      type="number"
                      className="sbm-input"
                      min="1"
                      max={remaining}
                      style={{ height: 36, fontSize: 13 }}
                      value={draft.quantity || ''}
                      onChange={(e) => updateDraft(it.batchItemId, 'quantity', e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: '#475569',
                        display: 'block',
                        marginBottom: 4,
                      }}
                    >
                      Kệ lưu trữ tiếp nhận *
                    </label>
                    <select
                      className="sbm-input"
                      style={{ height: 36, fontSize: 13, background: '#ffffff' }}
                      value={draft.locationId || ''}
                      onChange={(e) => updateDraft(it.batchItemId, 'locationId', e.target.value)}
                    >
                      <option value="">-- Chọn kệ lưu kho --</option>
                      {locations.map((loc) => (
                        <option
                          key={loc.locationId}
                          value={loc.locationId}
                        >
                          {loc.locationCode} - {loc.locationName || (loc.rack ? `Kệ ${loc.rack}` : 'Kệ')}
                          {loc.aisle ? ` (${loc.aisle})` : ''}
                          {loc.zone ? ` - ${loc.zone}` : ''}
                          {` (${loc.boxCount ?? 0} thùng)`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleAddBox(it)}
                    disabled={submitting}
                    className="sbm-btn sbm-btn-primary"
                    style={{
                      height: 36,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                      fontSize: 13,
                    }}
                  >
                    <Save size={14} /> Xếp thùng vào kệ
                  </button>
                </div>
              ) : (
                <div
                  style={{
                    color: '#059669',
                    fontSize: 13,
                    fontWeight: 500,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Check size={16} /> Dòng linh kiện này đã hoàn thành việc xếp thùng vào kệ.
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Danh sách các thùng đã nhập kho */}
      <div style={{ marginTop: 24 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <h4
            style={{
              margin: 0,
              fontSize: 15,
              color: '#1e293b',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Layers
              size={18}
              color="#059669"
            />
            Danh sách thùng linh kiện đã xếp vào kho ({sparePartEntries.length} thùng)
          </h4>
        </div>

        {sparePartEntries.length === 0 ? (
          <div
            style={{
              padding: 24,
              textAlign: 'center',
              background: '#f8fafc',
              border: '1px dashed #cbd5e1',
              borderRadius: 8,
              color: '#64748b',
              fontSize: 13,
            }}
          >
            Chưa có thùng linh kiện nào được ghi nhận. Vui lòng nhập mã thùng và xếp vào kệ ở trên.
          </div>
        ) : (
          <div className="sbm-table-wrapper">
            <table className="sbm-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Mã thùng</th>
                  <th>Linh kiện</th>
                  <th style={{ textAlign: 'center' }}>Số lượng trong thùng</th>
                  <th>Vị trí kệ lưu kho</th>
                  <th>Thời gian nhận</th>
                  <th style={{ textAlign: 'center' }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {sparePartEntries.map((entry, index) => {
                  const loc = locations.find(
                    (l) => Number(l.locationId) === Number(entry.locationId),
                  );
                  const locDisplay = loc
                    ? `${loc.locationCode} - ${loc.rack ? `Kệ ${loc.rack}` : ''}${loc.aisle ? ` (${loc.aisle})` : ''}${loc.zone ? ` - ${loc.zone}` : ''}`
                    : entry.locationCode || '—';

                  return (
                    <tr key={entry.receivingQuantityEntryId || index}>
                      <td>{index + 1}</td>
                      <td>
                        <span
                          style={{
                            fontWeight: 700,
                            color: '#1d4ed8',
                            background: '#eff6ff',
                            padding: '3px 8px',
                            borderRadius: 6,
                            border: '1px solid #bfdbfe',
                          }}
                        >
                          {entry.containerName}
                        </span>
                      </td>
                      <td className="sbm-text-bold">{entry.instrumentName || 'Linh kiện'}</td>
                      <td style={{ textAlign: 'center', fontWeight: 700, color: '#047857' }}>
                        {entry.quantity} cái
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <MapPin
                            size={14}
                            color="#059669"
                          />
                          <span>{locDisplay}</span>
                        </div>
                      </td>
                      <td style={{ fontSize: 12, color: '#64748b' }}>
                        {entry.receivedAt
                          ? new Intl.DateTimeFormat('vi-VN', {
                              dateStyle: 'short',
                              timeStyle: 'short',
                            }).format(new Date(entry.receivedAt))
                          : '—'}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="sbm-action-btn sbm-btn-danger"
                          title="Xóa thùng này"
                          disabled={submitting}
                          onClick={() => handleDeleteBox(entry)}
                          style={{ padding: '4px 8px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirm button footer */}
      <div
        style={{
          marginTop: 24,
          padding: 16,
          background: allFullyReceived ? '#ecfdf5' : '#fef3c7',
          border: allFullyReceived ? '1px solid #a7f3d0' : '1px solid #fde68a',
          borderRadius: 10,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {allFullyReceived ? (
            <>
              <Check
                size={20}
                color="#059669"
              />
              <span style={{ color: '#065f46', fontSize: 14, fontWeight: 600 }}>
                Đã xếp đủ tất cả các thùng linh kiện vào kệ. Sẵn sàng hoàn tất nhập kho.
              </span>
            </>
          ) : (
            <>
              <AlertTriangle
                size={20}
                color="#d97706"
              />
              <span style={{ color: '#92400e', fontSize: 14, fontWeight: 600 }}>
                Còn thiếu một số linh kiện chưa xếp đủ thùng ({totalOrdered - totalActual} cái). Hãy nhập thêm trước khi hoàn tất.
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleConfirm}
          disabled={!allFullyReceived || submitting}
          className="sbm-btn sbm-btn-primary"
          style={{
            background: allFullyReceived ? '#059669' : '#94a3b8',
            borderColor: allFullyReceived ? '#059669' : '#94a3b8',
            opacity: !allFullyReceived || submitting ? 0.6 : 1,
            cursor: !allFullyReceived || submitting ? 'not-allowed' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 18px',
          }}
        >
          <TrendingUp size={16} /> Hoàn tất nhập kho & cộng tồn
        </button>
      </div>
    </div>
  );
}
