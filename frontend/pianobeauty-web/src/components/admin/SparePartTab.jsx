import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Plus,
  RefreshCw,
  AlertTriangle,
  AlertCircle,
  Tag,
  Package,
  CheckSquare,
  Square,
  ShoppingCart,
  TrendingDown,
  Boxes,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import sparePartService from "../../api/sparePartService";
import { apiErrorMessage } from "../../api/apiError";
import "../../pages/admin/SparePartManagement.css";

/**
 * SparePartTab - Component Tab "Linh kiện" cho SupplierBatchManagement.
 *
 * Cho phép manager:
 *  - Xem tất cả linh kiện (kế thừa filter chuẩn)
 *  - Check các LK dưới ngưỡng
 *  - "Chọn tất cả dưới ngưỡng" 1 click
 *  - Tạo đề xuất mua hàng từ các LK đã chọn (auto-fill items)
 *
 * Props:
 *  - onCreateProposal(sparePartItems): callback khi user bấm "Tạo đề xuất"
 *    - Nếu không truyền, sẽ navigate tới /admin/purchase-proposals/create với state
 */
export default function SparePartTab({ onCreateProposal }) {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [onlyBelowThreshold, setOnlyBelowThreshold] = useState(false);

  // Selection
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Pagination
  const PAGE_SIZE = 15;
  const [page, setPage] = useState(1);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (filterCategory) params.category = filterCategory;
      if (onlyBelowThreshold) params.belowThreshold = true;
      const data = await sparePartService.getAll(params);
      setItems(Array.isArray(data) ? data : []);
      setPage(1);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải danh sách linh kiện."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, onlyBelowThreshold]);

  const handleSearchKey = (e) => {
    if (e.key === "Enter") loadData();
  };

  const isBelow = (item) =>
    (item.stockQuantity ?? 0) < (item.minStockThreshold ?? 0);

  const belowThresholdCount = useMemo(
    () => items.filter(isBelow).length,
    [items]
  );

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllBelowThreshold = () => {
    const below = items.filter(isBelow).map((i) => i.sparePartId);
    setSelectedIds(new Set(below));
  };

  const clearSelection = () => setSelectedIds(new Set());

  /**
   * Build proposal items từ selected spare parts.
   * quantity gợi ý = max(0, MinStockThreshold * 2 - StockQuantity)
   *   → mua đủ để có buffer gấp đôi ngưỡng
   */
  const buildProposalItems = (selected) => {
    return selected.map((sp) => {
      const suggestQty = Math.max(1, (sp.minStockThreshold || 5) * 2 - (sp.stockQuantity || 0));
      return {
        sparePartId: sp.sparePartId,
        partCode: sp.partCode,
        partName: sp.partName,
        unit: sp.unit,
        recommendedQuantity: suggestQty,
        purchasePrice: sp.unitPrice || 0,
        note: `Tự động tạo từ danh sách linh kiện dưới ngưỡng (tồn: ${sp.stockQuantity}, ngưỡng: ${sp.minStockThreshold})`,
      };
    });
  };

  const handleCreateProposal = () => {
    if (selectedIds.size === 0) return;
    const selected = items.filter((i) => selectedIds.has(i.sparePartId));
    const proposalItems = buildProposalItems(selected);
    if (onCreateProposal) {
      onCreateProposal(proposalItems);
    } else {
      // Mặc định: navigate tới Create Proposal với pre-filled data
      navigate("/admin/purchase-proposals/create", {
        state: { sparePartItems: proposalItems, source: "spare-parts-tab" },
      });
    }
  };

  // Pagination
  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, page]);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  const formatCurrency = (v) =>
    `${new Intl.NumberFormat("vi-VN").format(Number(v) || 0)} đ`;

  return (
    <div className="sbm-panel" style={{ flex: 1 }}>
      <div className="sbm-panel-header">
        <div className="sbm-panel-title">
          <Boxes color="#2563eb" size={20} />
          <span>Linh kiện ({items.length})</span>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          {selectedIds.size > 0 && (
            <>
              <span className="sbm-badge sbm-badge-blue" style={{ fontSize: 12 }}>
                Đã chọn {selectedIds.size}
              </span>
              <button
                type="button"
                className="sbm-btn sbm-btn-primary sbm-btn-sm"
                onClick={handleCreateProposal}
              >
                <ShoppingCart size={14} /> Tạo đề xuất từ {selectedIds.size} LK
              </button>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                onClick={clearSelection}
              >
                Bỏ chọn
              </button>
            </>
          )}
          <button
            type="button"
            className="sbm-btn sbm-btn-outline sbm-btn-sm"
            onClick={loadData}
          >
            <RefreshCw size={14} /> Làm mới
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div style={{ padding: "14px 20px", borderBottom: "1px solid #e2e8f0", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", background: "#f8fafc" }}>
        <div style={{ position: "relative", flex: 1, minWidth: 200 }}>
          <Search size={16} style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            type="text"
            placeholder="Tìm theo mã hoặc tên linh kiện..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKey}
            style={{ width: "100%", padding: "8px 12px 8px 36px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, outline: "none", background: "white" }}
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          style={{ padding: "8px 12px", border: "1px solid #cbd5e1", borderRadius: 6, fontSize: 13, background: "white", cursor: "pointer", minWidth: 140 }}
        >
          <option value="">Tất cả danh mục</option>
          <option value="Dây đàn">Dây đàn</option>
          <option value="Phím">Phím</option>
          <option value="Búa">Búa</option>
          <option value="Bộ máy">Bộ máy</option>
          <option value="Pedal">Pedal</option>
          <option value="Felts">Felts</option>
          <option value="Khác">Khác</option>
        </select>

        <button
          type="button"
          className={`spm-chip ${onlyBelowThreshold ? "active danger" : ""}`}
          onClick={() => setOnlyBelowThreshold(!onlyBelowThreshold)}
          style={{ height: 36 }}
        >
          <AlertTriangle size={12} /> Chỉ hiện dưới ngưỡng
        </button>

        {belowThresholdCount > 0 && (
          <button
            type="button"
            className="spm-btn spm-btn-outline"
            onClick={selectAllBelowThreshold}
            style={{ height: 36 }}
            title="Tự động chọn tất cả linh kiện có tồn kho < ngưỡng"
          >
            <CheckSquare size={14} /> Chọn tất cả dưới ngưỡng ({belowThresholdCount})
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: "12px 20px", color: "#b91c1c", background: "#fee2e2" }}>
          {error}
        </div>
      )}

      {/* Table */}
      <div className="sbm-table-wrapper">
        <table className="sbm-table">
          <thead>
            <tr>
              <th style={{ width: 40, textAlign: "center" }}>
                <input
                  type="checkbox"
                  checked={pagedItems.length > 0 && pagedItems.every((i) => selectedIds.has(i.sparePartId))}
                  onChange={(e) => {
                    if (e.target.checked) {
                      const next = new Set(selectedIds);
                      pagedItems.forEach((i) => next.add(i.sparePartId));
                      setSelectedIds(next);
                    } else {
                      const next = new Set(selectedIds);
                      pagedItems.forEach((i) => next.delete(i.sparePartId));
                      setSelectedIds(next);
                    }
                  }}
                />
              </th>
              <th>Mã LK</th>
              <th>Tên linh kiện</th>
              <th>Danh mục</th>
              <th style={{ textAlign: "center" }}>ĐV</th>
              <th style={{ textAlign: "center" }}>Tồn / Ngưỡng</th>
              <th style={{ textAlign: "right" }}>Đơn giá</th>
              <th style={{ textAlign: "center" }}>Gợi ý mua</th>
              <th style={{ textAlign: "center" }}>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="9" style={{ textAlign: "center", padding: 30, color: "#64748b" }}>
                  <RefreshCw size={16} className="spm-spin" /> Đang tải dữ liệu...
                </td>
              </tr>
            ) : pagedItems.length === 0 ? (
              <tr>
                <td colSpan="9" className="sbm-empty-cell">
                  Không có linh kiện nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              pagedItems.map((item) => {
                const below = isBelow(item);
                const out = (item.stockQuantity ?? 0) === 0;
                const selected = selectedIds.has(item.sparePartId);
                const suggestQty = Math.max(1, (item.minStockThreshold || 5) * 2 - (item.stockQuantity || 0));
                return (
                  <tr key={item.sparePartId} style={{ background: selected ? "#eff6ff" : undefined }}>
                    <td style={{ textAlign: "center" }}>
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.sparePartId)}
                        style={{ background: "none", border: "none", cursor: "pointer", color: selected ? "#2563eb" : "#cbd5e1" }}
                        title={selected ? "Bỏ chọn" : "Chọn"}
                      >
                        {selected ? <CheckSquare size={18} /> : <Square size={18} />}
                      </button>
                    </td>
                    <td><span className="spm-id-badge">{item.partCode}</span></td>
                    <td><b>{item.partName}</b></td>
                    <td>
                      {item.category ? (
                        <span className="spm-category-tag">
                          <Tag size={10} style={{ marginRight: 4 }} />
                          {item.category}
                        </span>
                      ) : "—"}
                    </td>
                    <td style={{ textAlign: "center" }}>{item.unit}</td>
                    <td style={{ textAlign: "center" }}>
                      <div className="spm-stock-cell">
                        <span className={`spm-stock-value ${out ? "danger" : below ? "" : "success"}`}>
                          {item.stockQuantity}
                        </span>
                        <span className="spm-stock-threshold">/ ngưỡng {item.minStockThreshold}</span>
                      </div>
                    </td>
                    <td style={{ textAlign: "right" }}>{formatCurrency(item.unitPrice)}</td>
                    <td style={{ textAlign: "center" }}>
                      {below ? (
                        <span className="sbm-badge sbm-badge-blue" title="Gợi ý = max(1, ngưỡng×2 - tồn)">
                          <TrendingDown size={11} /> +{suggestQty} {item.unit}
                        </span>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: 12 }}>—</span>
                      )}
                    </td>
                    <td style={{ textAlign: "center" }}>
                      {out ? (
                        <span className="spm-badge spm-badge-danger">
                          <span className="spm-badge-dot spm-bg-danger"></span>
                          Hết hàng
                        </span>
                      ) : below ? (
                        <span className="spm-badge spm-badge-danger">
                          <span className="spm-badge-dot spm-bg-danger"></span>
                          Dưới ngưỡng
                        </span>
                      ) : (
                        <span className="spm-badge spm-badge-success">
                          <span className="spm-badge-dot spm-bg-success"></span>
                          Đủ hàng
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {items.length > 0 && (
        <div className="sbm-pagination-bar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 20px", background: "#ffffff", borderTop: "1px solid #e2e8f0", flexWrap: "wrap", gap: "10px" }}>
          <span style={{ color: "#64748b", fontSize: 13, fontWeight: 500 }}>
            Hiển thị {(page - 1) * PAGE_SIZE + 1} - {Math.min(page * PAGE_SIZE, items.length)} trên {items.length} linh kiện
          </span>
          {totalPages > 1 && (
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                ‹ Trước
              </button>
              <span style={{ padding: "0 12px", fontSize: 13, color: "#475569" }}>
                Trang {page}/{totalPages}
              </span>
              <button
                type="button"
                className="sbm-btn sbm-btn-outline sbm-btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Sau ›
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
