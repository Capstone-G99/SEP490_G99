import { useMemo, useState } from "react";
import {
  Check,
  Package,
  Save,
  AlertTriangle,
  TrendingUp,
  Boxes,
  Truck,
  MapPin,
} from "lucide-react";
import { receivingService } from "../../api/supplyService";
import { warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";

/**
 * SparePartReceivingView — Chế độ nhận hàng cho phiếu nhập chỉ chứa SparePart items.
 *
 * Khác với Instrument receiving:
 *   - Không yêu cầu SerialNumber
 *   - Chỉ cần nhập Số lượng thực nhận cho mỗi loại linh kiện
 *   - Khi bấm "Hoàn tất nhập kho" → gọi API confirm-spare-parts
 *     → backend cộng thẳng vào SparePart.StockQuantity
 *
 * Props:
 *  - receivingId: ID phiếu nhập
 *  - detail: ReceivingRecordDto (đã load từ API)
 *  - onCompleted(): callback sau khi hoàn tất thành công
 *  - onError(msg): callback khi có lỗi
 */
export default function SparePartReceivingView({ receivingId, detail, onCompleted, onError }) {
  // Lấy các BatchItem thuộc SparePart
  // Ưu tiên cờ IsSparePart (rõ ràng). Fallback cho data cũ: có SparePartId.
  const sparePartItems = useMemo(() => {
    const batch = detail?.batch;
    if (!batch?.batchItems) return [];
    return batch.batchItems
      .filter((it) => it.isSparePart === true || it.sparePartId != null)
      .map((it) => ({
        batchItemId: it.batchItemId,
        partName: it.instrumentName || "Linh kiện",
        orderedQuantity: it.quantity,
        proposedPrice: it.proposedPurchasePrice,
        sparePartId: it.sparePartId,
      }));
  }, [detail]);

  // Tính số lượng thực nhận dựa trên QuantityEntries
  const actualByBatchItem = useMemo(() => {
    const map = {};
    (detail?.quantityEntries || []).forEach((entry) => {
      if (entry.batchItemId) {
        map[entry.batchItemId] = (map[entry.batchItemId] || 0) + (entry.quantity || 0);
      }
    });
    return map;
  }, [detail]);

  // Form state: draft số lượng thực nhận cho mỗi BatchItem
  const [drafts, setDrafts] = useState({});
  const [containerName, setContainerName] = useState("");
  const [locations, setLocations] = useState([]);
  const [selectedLocationId, setSelectedLocationId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState("");

  const handleQuantityChange = (batchItemId, value) => {
    setDrafts((prev) => ({ ...prev, [batchItemId]: value }));
  };

  useMemo(() => {
    if (detail?.warehouseId) {
      warehouseLocationService.getOptions(detail.warehouseId).then((locs) => {
        setLocations(Array.isArray(locs) ? locs : []);
      }).catch(() => {});
    }
  }, [detail?.warehouseId]);

  const allFullyReceived = sparePartItems.every(
    (it) => (actualByBatchItem[it.batchItemId] || 0) >= it.orderedQuantity
  );

  const totalOrdered = sparePartItems.reduce((s, it) => s + it.orderedQuantity, 0);
  const totalActual = sparePartItems.reduce(
    (s, it) => s + (actualByBatchItem[it.batchItemId] || 0),
    0
  );

  const handleAddEntry = async (batchItem) => {
    if (!containerName.trim()) {
      onError?.("Vui lòng nhập tên container/kiện hàng.");
      return;
    }
    const qty = Number(drafts[batchItem.batchItemId]);
    if (!qty || qty <= 0) {
      onError?.(`Vui lòng nhập số lượng thực nhận > 0 cho "${batchItem.partName}".`);
      return;
    }

    setSubmitting(true);
    try {
      await receivingService.addQuantityEntry(receivingId, {
        batchItemId: batchItem.batchItemId,
        // Với SparePart items, không cần InstrumentTypeId/ModelId thật
        // Backend vẫn nhận nhưng sẽ dùng batchItemId để match với BatchItem.IsSparePart=true
        instrumentTypeId: 1,
        modelId: 1,
        instrumentName: batchItem.partName,
        containerName: containerName.trim(),
        quantity: qty,
        locationId: selectedLocationId ? Number(selectedLocationId) : null,
        notes: null,
      });
      setDrafts((prev) => ({ ...prev, [batchItem.batchItemId]: "" }));
      setContainerName("");
      setSuccess(`Đã ghi nhận ${qty} ${batchItem.partName} từ "${containerName}".`);
      if (onCompleted) onCompleted();
    } catch (cause) {
      onError?.(apiErrorMessage(cause, "Không thể ghi nhận số lượng."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async () => {
    if (!allFullyReceived) {
      onError?.("Vui lò� nhận đủ số lượng linh kiện trước khi hoàn tất.");
      return;
    }
    if (!window.confirm("Xác nhận hoàn tất nhập kho cho tất cả linh kiện? Tồn kho sẽ được cộng ngay.")) return;

    setSubmitting(true);
    try {
      const result = await receivingService.confirmSpareParts(receivingId);
      setSuccess(`✅ Đã hoàn tất nhập kho: cộng ${result.updatedParts.length} loại linh kiện vào tồn.`);
      if (onCompleted) onCompleted(true);
    } catch (cause) {
      onError?.(apiErrorMessage(cause, "Không thể hoàn tất nhập kho."));
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (v) =>
    `${new Intl.NumberFormat("vi-VN").format(Number(v) || 0)} đ`;

  if (sparePartItems.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: "center", color: "#64748b" }}>
        Phiếu nhập này không chứa linh kiện.
      </div>
    );
  }

  return (
    <div style={{ padding: 20 }}>
      {/* Header info */}
      <div
        style={{
          background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
          padding: 16,
          borderRadius: 10,
          marginBottom: 16,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Boxes size={28} color="#1d4ed8" />
          <div>
            <h3 style={{ margin: 0, fontSize: 16, color: "#1e3a8a" }}>
              Nhập kho linh kiện (không yêu cầu Serial)
            </h3>
            <p style={{ margin: "4px 0 0", fontSize: 12, color: "#3b82f6" }}>
              Phiếu {detail?.receivingCode} • PO {detail?.batchCode}
            </p>
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div style={{ fontSize: 11, color: "#64748b", fontWeight: 600 }}>TIẾN ĐỘ NHẬN</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "#1d4ed8" }}>
            {totalActual} / {totalOrdered}
            <span style={{ fontSize: 12, color: "#64748b", marginLeft: 6, fontWeight: 500 }}>
              ({totalOrdered > 0 ? Math.round((totalActual / totalOrdered) * 100) : 0}%)
            </span>
          </div>
        </div>
      </div>

      {success && (
        <div
          style={{
            background: "#d1fae5",
            color: "#065f46",
            padding: "10px 14px",
            borderRadius: 8,
            marginBottom: 12,
            fontSize: 13,
          }}
        >
          {success}
        </div>
      )}

      {/* Container name and Location input (shared) */}
      <div
        style={{
          background: "#f8fafc",
          padding: 12,
          borderRadius: 8,
          marginBottom: 12,
          display: "flex",
          gap: 12,
          alignItems: "center",
          flexWrap: "wrap",
          border: "1px solid #e2e8f0",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 240 }}>
          <Truck size={18} color="#2563eb" />
          <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
            Container / Kiện hàng:
          </label>
          <input
            type="text"
            value={containerName}
            onChange={(e) => setContainerName(e.target.value)}
            placeholder="VD: Thùng 1, Pallet A, Container XYZ-123..."
            style={{
              flex: 1,
              padding: "6px 10px",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              fontSize: 13,
              outline: "none",
            }}
          />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, minWidth: 240 }}>
          <MapPin size={18} color="#2563eb" />
          <label style={{ fontSize: 12, fontWeight: 600, color: "#475569" }}>
            Vị trí lưu kho:
          </label>
          <select
            value={selectedLocationId}
            onChange={(e) => setSelectedLocationId(e.target.value)}
            style={{
              flex: 1,
              padding: "6px 10px",
              border: "1px solid #cbd5e1",
              borderRadius: 6,
              fontSize: 13,
              outline: "none",
              background: "#ffffff",
            }}
          >
            <option value="">-- Chọn vị trí lưu kho --</option>
            {locations.map((loc) => (
              <option key={loc.locationId} value={loc.locationId}>
                {loc.locationCode}{loc.locationName ? ` (${loc.locationName})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Items table */}
      <div className="sbm-table-wrapper">
        <table className="sbm-table">
          <thead>
            <tr>
              <th>Tên linh kiện</th>
              <th style={{ textAlign: "center" }}>SL PO</th>
              <th style={{ textAlign: "center" }}>SL Thực nhận</th>
              <th style={{ textAlign: "center" }}>Còn thiếu</th>
              <th style={{ textAlign: "right" }}>Đơn giá</th>
              <th style={{ textAlign: "center" }}>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {sparePartItems.map((it) => {
              const actual = actualByBatchItem[it.batchItemId] || 0;
              const remaining = Math.max(0, it.orderedQuantity - actual);
              const isDone = actual >= it.orderedQuantity;
              return (
                <tr key={it.batchItemId}>
                  <td>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Package size={16} color="#2563eb" />
                      <b>{it.partName}</b>
                    </div>
                  </td>
                  <td style={{ textAlign: "center", fontWeight: 600 }}>
                    {it.orderedQuantity}
                  </td>
                  <td style={{ textAlign: "center" }}>
                    <span
                      style={{
                        fontWeight: 700,
                        color: isDone ? "#059669" : "#dc2626",
                      }}
                    >
                      {actual}
                    </span>
                  </td>
                  <td style={{ textAlign: "center" }}>
                    {remaining > 0 ? (
                      <span className="sbm-badge sbm-badge-red">{remaining}</span>
                    ) : (
                      <Check size={16} color="#059669" />
                    )}
                  </td>
                  <td style={{ textAlign: "right" }}>{formatCurrency(it.proposedPrice)}</td>
                  <td style={{ textAlign: "center" }}>
                    {!isDone && (
                      <div style={{ display: "flex", gap: 4, justifyContent: "center" }}>
                        <input
                          type="number"
                          min="1"
                          max={remaining}
                          value={drafts[it.batchItemId] || ""}
                          onChange={(e) => handleQuantityChange(it.batchItemId, e.target.value)}
                          placeholder="SL"
                          style={{
                            width: 60,
                            padding: "4px 8px",
                            border: "1px solid #cbd5e1",
                            borderRadius: 4,
                            fontSize: 12,
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => handleAddEntry(it)}
                          disabled={submitting}
                          className="sbm-btn sbm-btn-primary sbm-btn-sm"
                        >
                          <Save size={12} /> Ghi
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Confirm button */}
      <div
        style={{
          marginTop: 16,
          padding: 14,
          background: allFullyReceived ? "#d1fae5" : "#fef3c7",
          borderRadius: 8,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {allFullyReceived ? (
            <>
              <Check size={18} color="#059669" />
              <span style={{ color: "#065f46", fontSize: 13, fontWeight: 600 }}>
                Đã nhận đủ tất cả linh kiện. Sẵn sàng hoàn tất.
              </span>
            </>
          ) : (
            <>
              <AlertTriangle size={18} color="#d97706" />
              <span style={{ color: "#92400e", fontSize: 13, fontWeight: 600 }}>
                Còn thiếu một số linh kiện. Hãy nhập thêm trước khi hoàn tất.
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
            opacity: !allFullyReceived || submitting ? 0.5 : 1,
            cursor: !allFullyReceived || submitting ? "not-allowed" : "pointer",
          }}
        >
          <TrendingUp size={14} /> Hoàn tất nhập kho & cộng tồn
        </button>
      </div>
    </div>
  );
}
