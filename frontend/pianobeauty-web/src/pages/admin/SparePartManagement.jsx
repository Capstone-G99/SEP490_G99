import { useEffect, useMemo, useState } from "react";
import {
  PackageOpen,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  X,
  AlertTriangle,
  AlertCircle,
  Package,
  TrendingDown,
  CheckCircle2,
  Tag,
  Filter,
  ChevronDown,
  Boxes,
  ShoppingCart, FileText, MapPin,
} from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import sparePartService from "../../api/sparePartService";
import purchaseProposalService from "../../api/purchaseProposalService";
import { warehouseService, warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import "./PersonnelManagement.css";
import "./InstrumentManagement.css";
import "./SparePartManagement.css";

const PAGE_SIZE = 20;

const CATEGORY_OPTIONS = [
  "Dây đàn",
  "Phím",
  "Búa",
  "Bộ máy",
  "Pedal",
  "Felts",
  "Khác",
];

const UNIT_OPTIONS = ["Cái", "Bộ", "Sợi", "Mét", "Tấm", "Kg"];

const EMPTY_FORM = {
  partCode: "",
  partName: "",
  description: "",
  category: "Khác",
  unit: "Cái",
  stockQuantity: 0,
  minStockThreshold: 5,
  unitPrice: 0,
  locationId: "",
};

export default function SparePartManagement() {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterBelowThreshold, setFilterBelowThreshold] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);

  // Form modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");

  // Detail modal
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);

  // Delete modal
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  // F-5: Restock note modal
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [restockItems, setRestockItems] = useState([]); // {sparePartId, partName, partCode, currentStock, threshold, suggestedQty, purchasePrice, customQty, included}
  const [restockTitle, setRestockTitle] = useState(`Đề xuất mua linh kiện ${new Date().toLocaleDateString("vi-VN")}`);
  const [restockWarehouseId, setRestockWarehouseId] = useState("");
  const [warehouses, setWarehouses] = useState([]);
  const [restockSubmitting, setRestockSubmitting] = useState(false);
  const [restockError, setRestockError] = useState("");
  const [restockSuccess, setRestockSuccess] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (filterCategory) params.category = filterCategory;
      if (filterBelowThreshold) params.belowThreshold = true;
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
    warehouseLocationService.getAll().then((locs) => {
      setLocations(Array.isArray(locs) ? locs : []);
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory, filterBelowThreshold]);

  const handleSearchSubmit = (event) => {
    if (event.key === "Enter") {
      loadData();
    }
  };

  const handleAddClick = () => {
    setEditingItem(null);
    setFormData(EMPTY_FORM);
    setFormError("");
    setIsFormOpen(true);
  };

  const handleEditClick = (item) => {
    setEditingItem(item);
    setFormData({
      partCode: item.partCode || "",
      partName: item.partName || "",
      description: item.description || "",
      category: item.category || "Khác",
      unit: item.unit || "Cái",
      stockQuantity: item.stockQuantity ?? 0,
      minStockThreshold: item.minStockThreshold ?? 5,
      unitPrice: item.unitPrice ?? 0,
      locationId: item.locationId ? String(item.locationId) : "",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleViewClick = (item) => {
    setViewingItem(item);
    setIsDetailOpen(true);
  };

  const handleDeleteClick = (item) => {
    setDeletingItem(item);
    setIsDeleteOpen(true);
  };

  const validateForm = () => {
    if (!formData.partCode.trim()) return "Vui lòng nhập mã linh kiện.";
    if (!formData.partName.trim()) return "Vui lòng nhập tên linh kiện.";
    if (!formData.unit.trim()) return "Vui lòng chọn đơn vị tính.";
    if (Number(formData.stockQuantity) < 0) return "Số lượng tồn phải ≥ 0.";
    if (Number(formData.minStockThreshold) < 0) return "Ngưỡng tồn kho phải ≥ 0.";
    if (Number(formData.unitPrice) < 0) return "Đơn giá phải ≥ 0.";
    return null;
  };

  const handleSave = async () => {
    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }
    setFormError("");
    try {
      if (editingItem) {
        const payload = {
          partName: formData.partName.trim(),
          description: formData.description?.trim() || null,
          category: formData.category,
          unit: formData.unit,
          minStockThreshold: Number(formData.minStockThreshold),
          unitPrice: Number(formData.unitPrice),
          locationId: formData.locationId ? Number(formData.locationId) : null,
        };
        await sparePartService.update(editingItem.sparePartId, payload);
      } else {
        const payload = {
          partCode: formData.partCode.trim(),
          partName: formData.partName.trim(),
          description: formData.description?.trim() || null,
          category: formData.category,
          unit: formData.unit,
          stockQuantity: Number(formData.stockQuantity),
          minStockThreshold: Number(formData.minStockThreshold),
          unitPrice: Number(formData.unitPrice),
          locationId: formData.locationId ? Number(formData.locationId) : null,
        };
        await sparePartService.create(payload);
      }
      setIsFormOpen(false);
      await loadData();
    } catch (cause) {
      setFormError(apiErrorMessage(cause, "Không thể lưu linh kiện."));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    try {
      await sparePartService.remove(deletingItem.sparePartId);
      setIsDeleteOpen(false);
      setDeletingItem(null);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa linh kiện."));
    }
  };

  // Derived metrics — chỉ tính LK có threshold > 0 mới "dưới ngưỡng"
  const total = items.length;
  const belowThresholdCount = useMemo(
    () => items.filter((i) =>
      (i.minStockThreshold ?? 0) > 0 &&
      (i.stockQuantity ?? 0) < (i.minStockThreshold ?? 0)
    ).length,
    [items]
  );
  const outOfStockCount = useMemo(
    () => items.filter((i) => (i.stockQuantity ?? 0) === 0).length,
    [items]
  );
  const totalValue = useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.stockQuantity) || 0), 0),
    [items]
  );

  // F-5: Mở modal "Note cần mua" - auto-fill các LK dưới ngưỡng
  const handleOpenRestock = async () => {
    setRestockError("");
    setRestockSuccess("");
    try {
      // Load warehouses nếu chưa có
      let whs = warehouses;
      if (whs.length === 0) {
        whs = await warehouseService.getAll();
        setWarehouses(whs || []);
      }
      // Mặc định chọn kho đầu tiên
      if (!restockWarehouseId && whs.length > 0) {
        setRestockWarehouseId(String(whs[0].warehouseId));
      }

      // Lấy các LK dưới ngưỡng
      const lowStock = items.filter((i) => {
        const threshold = i.minStockThreshold ?? 0;
        const stock = i.stockQuantity ?? 0;
        // Dưới ngưỡng HOẶC hết hàng (threshold > 0)
        return (threshold > 0 && stock < threshold) || (threshold > 0 && stock === 0);
      });

      if (lowStock.length === 0) {
        setRestockError("Không có linh kiện nào dưới ngưỡng tồn kho để thêm vào note.");
        return;
      }

      // Auto-fill số lượng đề xuất = (threshold * 2 - stock) (gợi ý mua thêm để có dư)
      setRestockItems(
        lowStock.map((it) => {
          const threshold = it.minStockThreshold ?? 0;
          const stock = it.stockQuantity ?? 0;
          const suggested = Math.max(1, threshold * 2 - stock);
          return {
            sparePartId: it.sparePartId,
            partCode: it.partCode,
            partName: it.partName,
            unit: it.unit || "Cái",
            currentStock: stock,
            threshold,
            suggestedQty: suggested,
            customQty: suggested,
            purchasePrice: Number(it.unitPrice) || 0,
            included: true,
          };
        })
      );
      setIsRestockOpen(true);
    } catch (cause) {
      setRestockError(apiErrorMessage(cause, "Không thể tải danh sách kho."));
    }
  };

  const handleRestockQtyChange = (sparePartId, value) => {
    setRestockItems((prev) =>
      prev.map((it) => (it.sparePartId === sparePartId ? { ...it, customQty: Math.max(0, Number(value) || 0) } : it))
    );
  };

  const handleRestockToggleInclude = (sparePartId) => {
    setRestockItems((prev) =>
      prev.map((it) => (it.sparePartId === sparePartId ? { ...it, included: !it.included } : it))
    );
  };

  const handleRestockRemove = (sparePartId) => {
    setRestockItems((prev) => prev.filter((it) => it.sparePartId !== sparePartId));
  };

  const handleRestockSubmit = async () => {
    setRestockError("");
    setRestockSuccess("");
    const included = restockItems.filter((it) => it.included && Number(it.customQty) > 0);
    if (included.length === 0) {
      setRestockError("Vui lòng giữ ít nhất 1 linh kiện với số lượng > 0.");
      return;
    }
    if (!restockWarehouseId) {
      setRestockError("Vui lòng chọn kho.");
      return;
    }
    setRestockSubmitting(true);
    try {
      const payload = {
        warehouseId: Number(restockWarehouseId),
        title: restockTitle.trim() || `Đề xuất mua linh kiện ${new Date().toLocaleDateString("vi-VN")}`,
        description: `Tự động tạo từ Note cần mua - ${included.length} linh kiện dưới ngưỡng tồn kho.`,
        items: [],
        sparePartItems: included.map((it) => ({
          sparePartId: it.sparePartId,
          recommendedQuantity: Number(it.customQty),
          purchasePrice: Number(it.purchasePrice) || 0,
          note: `Tồn hiện tại: ${it.currentStock}, ngưỡng: ${it.threshold}`,
        })),
      };
      const created = await purchaseProposalService.create(payload);
      setRestockSuccess(`Đã tạo đơn đề xuất ${created?.proposalCode || ""}. Bạn có thể duyệt để tạo PO.`);
      // Reload data sau 1.5s
      setTimeout(() => {
        setIsRestockOpen(false);
        loadData();
      }, 1500);
    } catch (cause) {
      setRestockError(apiErrorMessage(cause, "Không thể tạo đơn đề xuất."));
    } finally {
      setRestockSubmitting(false);
    }
  };

  // Pagination
  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return items.slice(start, start + PAGE_SIZE);
  }, [items, page]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const formatCurrency = (value) =>
    `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)} đ`;

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="spm-main-content">
          <div className="spm-container">
            {/* Header */}
            <div className="spm-header">
              <div>
                <h1 className="spm-title">Quản Lý Linh Kiện</h1>
                <p className="spm-subtitle">
                  Theo dõi tồn kho, ngưỡng cảnh báo và giá linh kiện piano.
                </p>
              </div>
              <div className="spm-header-actions">
                <button
                  className="spm-btn spm-btn-outline"
                  onClick={handleOpenRestock}
                  disabled={belowThresholdCount === 0}
                  title={belowThresholdCount === 0 ? "Không có linh kiện dưới ngưỡng" : `Có ${belowThresholdCount} linh kiện dưới ngưỡng, tạo đơn đề xuất từ note`}
                  style={belowThresholdCount > 0 ? { borderColor: "var(--spm-warning)", color: "var(--spm-warning)" } : {}}
                >
                  <ShoppingCart size={14} /> Note cần mua ({belowThresholdCount})
                </button>
                <button className="spm-btn spm-btn-outline" onClick={loadData}>
                  <RefreshCw size={14} /> Làm mới
                </button>
                <button className="spm-btn spm-btn-primary" onClick={handleAddClick}>
                  <Plus size={16} /> Thêm Linh Kiện
                </button>
              </div>
            </div>

            {/* KPI */}
            <div className="spm-kpi-grid">
              <div className="spm-kpi-card">
                <div className="spm-kpi-info">
                  <span className="spm-kpi-label">TỔNG LINH KIỆN</span>
                  <div className="spm-kpi-value">{total}</div>
                  <span className="spm-kpi-label">Danh mục trong hệ thống</span>
                </div>
                <div className="spm-kpi-icon-wrap spm-bg-blue-light spm-text-blue">
                  <Boxes size={20} />
                </div>
              </div>
              <div className="spm-kpi-card">
                <div className="spm-kpi-info">
                  <span className="spm-kpi-label">DƯỚI NGƯỠNG</span>
                  <div className="spm-kpi-value spm-text-warning">{belowThresholdCount}</div>
                  <span className="spm-kpi-label">Cần bổ sung sớm</span>
                </div>
                <div className="spm-kpi-icon-wrap spm-bg-warning-light spm-text-warning">
                  <TrendingDown size={20} />
                </div>
              </div>
              <div className="spm-kpi-card">
                <div className="spm-kpi-info">
                  <span className="spm-kpi-label">HẾT HÀNG</span>
                  <div className="spm-kpi-value spm-text-danger">{outOfStockCount}</div>
                  <span className="spm-kpi-label">Tồn kho = 0</span>
                </div>
                <div className="spm-kpi-icon-wrap spm-bg-danger-light spm-text-danger">
                  <AlertCircle size={20} />
                </div>
              </div>
              <div className="spm-kpi-card">
                <div className="spm-kpi-info">
                  <span className="spm-kpi-label">GIÁ TRỊ TỒN</span>
                  <div className="spm-kpi-value spm-text-success">{formatCurrency(totalValue)}</div>
                  <span className="spm-kpi-label">Ước tính theo đơn giá</span>
                </div>
                <div className="spm-kpi-icon-wrap spm-bg-success-light spm-text-success">
                  <Package size={20} />
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="spm-filter-section">
              <div className="spm-search-row">
                <div className="spm-search-box">
                  <Search className="spm-search-icon" size={16} />
                  <input
                    type="text"
                    className="spm-search-input"
                    placeholder="Tìm theo mã hoặc tên linh kiện..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    onKeyDown={handleSearchSubmit}
                  />
                </div>
                <button className="spm-btn spm-btn-outline" onClick={loadData}>
                  <Filter size={14} /> LỌC
                </button>
                <button
                  className={`spm-chip ${filterBelowThreshold ? "active danger" : ""}`}
                  onClick={() => setFilterBelowThreshold(!filterBelowThreshold)}
                  title="Chỉ hiện linh kiện có tồn kho dưới ngưỡng"
                >
                  <AlertTriangle size={12} /> Dưới ngưỡng
                </button>
              </div>

              <div className="spm-filter-grid">
                <div className="spm-filter-item">
                  <label>DANH MỤC</label>
                  <div className="spm-select-wrapper">
                    <select
                      className="spm-select"
                      value={filterCategory}
                      onChange={(e) => setFilterCategory(e.target.value)}
                    >
                      <option value="">Tất cả danh mục</option>
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="spm-select-icon" size={14} />
                  </div>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="spm-table-card">
              {error && <div className="spm-error">{error}</div>}

              <div className="spm-table-responsive">
                <table className="spm-table">
                  <thead>
                    <tr>
                      <th className="text-center">MÃ LK</th>
                      <th>TÊN LINH KIỆN</th>
                      <th>DANH MỤC</th>
                      <th className="text-center">VỊ TRÍ LƯU KHO</th>
                      <th className="text-center">ĐV</th>
                      <th className="text-center">TỒN / NGƯỠNG</th>
                      <th className="text-center">GIÁ</th>
                      <th className="text-center">TRẠNG THÁI</th>
                      <th className="text-center">THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan="9" className="spm-loading-row">
                          <RefreshCw size={16} className="spm-spin" /> Đang tải dữ liệu...
                        </td>
                      </tr>
                    ) : pagedItems.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="spm-empty">
                          <PackageOpen size={36} className="spm-empty-icon" />
                          <div>Không có linh kiện nào phù hợp với bộ lọc.</div>
                        </td>
                      </tr>
                    ) : (
                      pagedItems.map((item) => {
                        const isBelow = (item.stockQuantity ?? 0) < (item.minStockThreshold ?? 0);
                        const isOut = (item.stockQuantity ?? 0) === 0;
                        // Hết hàng có ngưỡng = 0 thì KHÔNG tính là "Dưới ngưỡng"
                        // (chỉ LK có threshold > 0 mà stock < threshold mới là dưới ngưỡng)
                        const threshold = item.minStockThreshold ?? 0;
                        const showBelow = isBelow && threshold > 0;
                        return (
                          <tr key={item.sparePartId}>
                            <td className="text-center">
                              <span className="spm-id-badge">{item.partCode}</span>
                            </td>
                            <td>
                              <div className="spm-part-name">{item.partName}</div>
                              {item.description && (
                                <div className="spm-part-desc">{item.description}</div>
                              )}
                            </td>
                            <td>
                              {item.category ? (
                                <span className="spm-category-tag">
                                  <Tag size={10} style={{ marginRight: 4 }} />
                                  {item.category}
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="text-center">
                              {item.locationCode || item.locationName ? (
                                <span className="spm-category-tag">
                                  <MapPin size={10} style={{ marginRight: 4 }} />
                                  {item.locationCode}{item.locationName ? ` - ${item.locationName}` : ""}
                                </span>
                              ) : (
                                <span style={{ color: "var(--spm-text-muted)", fontSize: 13 }}>—</span>
                              )}
                            </td>
                            <td className="text-center">{item.unit}</td>
                            <td className="text-center">
                              <div className="spm-stock-cell">
                                <span
                                  className={`spm-stock-value ${
                                    isOut ? "danger" : showBelow ? "warning" : "success"
                                  }`}
                                >
                                  {item.stockQuantity}
                                </span>
                                <span className="spm-stock-threshold">
                                  {isOut && threshold === 0
                                    ? "(chưa nhập kho)"
                                    : `/ ngưỡng ${item.minStockThreshold}`}
                                </span>
                              </div>
                            </td>
                            <td className="text-center">{formatCurrency(item.unitPrice)}</td>
                            <td className="text-center">
                              {isOut && threshold > 0 ? (
                                <span className="spm-badge spm-badge-danger">
                                  <span className="spm-badge-dot spm-bg-danger"></span>
                                  Hết hàng
                                </span>
                              ) : isOut ? (
                                <span className="spm-badge spm-badge-neutral">
                                  <span className="spm-badge-dot spm-bg-success"></span>
                                  Chưa setup
                                </span>
                              ) : showBelow ? (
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
                            <td className="text-center">
                              <div className="spm-actions">
                                <button
                                  className="spm-icon-btn"
                                  onClick={() => handleViewClick(item)}
                                  title="Xem chi tiết"
                                >
                                  <Eye size={15} />
                                </button>
                                <button
                                  className="spm-icon-btn"
                                  onClick={() => handleEditClick(item)}
                                  title="Chỉnh sửa"
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  className="spm-icon-btn danger"
                                  onClick={() => handleDeleteClick(item)}
                                  title="Xóa"
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {total > 0 && (
                <div className="spm-pagination-bar">
                  <div className="spm-pagination-info">
                    Hiển thị{" "}
                    <strong>
                      {(page - 1) * PAGE_SIZE + 1} - {Math.min(page * PAGE_SIZE, total)}
                    </strong>{" "}
                    trên tổng số <strong>{total}</strong> linh kiện
                  </div>
                  <div className="spm-pagination-controls">
                    <button
                      className="spm-page-btn"
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                    >
                      ‹
                    </button>
                    <button className="spm-page-btn active">{page}</button>
                    <button
                      className="spm-page-btn"
                      disabled={page >= totalPages}
                      onClick={() => setPage(page + 1)}
                    >
                      ›
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Form Modal (Create / Edit) */}
      {isFormOpen && (
        <div className="spm-modal-overlay" onClick={(e) => e.target === e.currentTarget && setIsFormOpen(false)}>
          <div className="spm-modal">
            <div className="spm-modal-header">
              <h3 className="spm-modal-title">
                <PackageOpen size={18} />
                {editingItem ? "Sửa Thông Tin Linh Kiện" : "Thêm Linh Kiện Mới"}
              </h3>
              <button className="spm-close-btn" onClick={() => setIsFormOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="spm-modal-body">
              {formError && <div className="spm-error">{formError}</div>}
              <div className="spm-form-grid">
                <div className="spm-form-group">
                  <label>
                    Mã linh kiện <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="spm-input"
                    value={formData.partCode}
                    disabled={Boolean(editingItem)}
                    onChange={(e) => setFormData({ ...formData, partCode: e.target.value })}
                    placeholder="VD: LK-001"
                  />
                </div>
                <div className="spm-form-group">
                  <label>
                    Tên linh kiện <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    className="spm-input"
                    value={formData.partName}
                    onChange={(e) => setFormData({ ...formData, partName: e.target.value })}
                    placeholder="VD: Dây đàn Yamaha U1"
                  />
                </div>
                <div className="spm-form-group">
                  <label>Danh mục</label>
                  <div className="spm-select-wrapper">
                    <select
                      className="spm-select"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      {CATEGORY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="spm-select-icon" size={14} />
                  </div>
                </div>
                <div className="spm-form-group">
                  <label>
                    Đơn vị tính <span className="required">*</span>
                  </label>
                  <div className="spm-select-wrapper">
                    <select
                      className="spm-select"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="spm-select-icon" size={14} />
                  </div>
                </div>
                <div className="spm-form-group">
                  <label>Số lượng tồn</label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.stockQuantity}
                    disabled={true}
                    onChange={(e) =>
                      setFormData({ ...formData, stockQuantity: e.target.value })
                    }
                    title="Số lượng tồn được cập nhật qua luồng nhập kho, không thể chỉnh tay tại đây"
                  />
                  <span className="spm-field-hint">
                    ℹ️ Tồn kho được cộng khi hoàn tất nhập hàng (phiếu nhập).
                  </span>
                </div>
                <div className="spm-form-group">
                  <label>Ngưỡng tồn kho</label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.minStockThreshold}
                    onChange={(e) =>
                      setFormData({ ...formData, minStockThreshold: e.target.value })
                    }
                  />
                </div>
                <div className="spm-form-group">
                  <label>Đơn giá (VND)</label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.unitPrice}
                    onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                  />
                </div>
                <div className="spm-form-group">
                  <label>Vị trí lưu kho</label>
                  <div className="spm-select-wrapper">
                    <select
                      className="spm-select"
                      value={formData.locationId}
                      onChange={(e) => setFormData({ ...formData, locationId: e.target.value })}
                    >
                      <option value="">-- Chưa chọn vị trí --</option>
                      {locations.filter((loc) => loc.storageType === "SparePart").map((loc) => (
                        <option key={loc.locationId} value={loc.locationId}>
                          {loc.locationCode}{loc.locationName ? ` (${loc.locationName})` : ""}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="spm-select-icon" size={14} />
                  </div>
                </div>
                <div className="spm-form-group full-width">
                  <label>Mô tả</label>
                  <textarea
                    className="spm-textarea"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Mô tả chi tiết về linh kiện (tùy chọn)"
                    maxLength={2000}
                  />
                </div>
              </div>
            </div>
            <div className="spm-modal-footer">
              <button className="spm-btn spm-btn-outline" onClick={() => setIsFormOpen(false)}>
                Hủy
              </button>
              <button className="spm-btn spm-btn-primary" onClick={handleSave}>
                {editingItem ? "Lưu Thay Đổi" : "Tạo Mới"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {isDetailOpen && viewingItem && (
        <div className="spm-modal-overlay" onClick={(e) => e.target === e.currentTarget && setIsDetailOpen(false)}>
          <div className="spm-modal spm-detail-modal">
            <button className="spm-close-btn" style={{ position: "absolute", right: 12, top: 12, color: "white" }} onClick={() => setIsDetailOpen(false)}>
              <X size={18} />
            </button>
            <div className="spm-detail-header">
              <PackageOpen size={32} style={{ marginBottom: 8 }} />
              <h2 className="spm-detail-name">{viewingItem.partName}</h2>
              <p className="spm-detail-meta">
                {viewingItem.category || "Chưa phân loại"} • Đơn vị: {viewingItem.unit}
              </p>
              <span className="spm-detail-id">{viewingItem.partCode}</span>
            </div>
            <div className="spm-detail-list">
              <div className="spm-detail-row">
                <span>Vị trí lưu kho</span>
                <strong>
                  {viewingItem.locationCode
                    ? `${viewingItem.locationCode}${viewingItem.locationName ? ` - ${viewingItem.locationName}` : ""}`
                    : "Chưa gắn vị trí"}
                </strong>
              </div>
              <div className="spm-detail-row">
                <span>Tồn kho hiện tại</span>
                <strong className={viewingItem.stockQuantity === 0 ? "spm-text-danger" : ""}>
                  {viewingItem.stockQuantity} {viewingItem.unit}
                </strong>
              </div>
              <div className="spm-detail-row">
                <span>Ngưỡng cảnh báo</span>
                <strong>{viewingItem.minStockThreshold} {viewingItem.unit}</strong>
              </div>
              <div className="spm-detail-row">
                <span>Trạng thái</span>
                {viewingItem.stockQuantity === 0 && (viewingItem.minStockThreshold ?? 0) > 0 ? (
                  <span className="spm-badge spm-badge-danger">
                    <span className="spm-badge-dot spm-bg-danger"></span>
                    Hết hàng
                  </span>
                ) : viewingItem.stockQuantity === 0 ? (
                  <span className="spm-badge spm-badge-neutral">
                    <span className="spm-badge-dot spm-bg-success"></span>
                    Chưa setup ngưỡng
                  </span>
                ) : viewingItem.isBelowThreshold && (viewingItem.minStockThreshold ?? 0) > 0 ? (
                  <span className="spm-badge spm-badge-danger">
                    <span className="spm-badge-dot spm-bg-danger"></span>
                    Dưới ngưỡng
                  </span>
                ) : (
                  <span className="spm-badge spm-badge-success">
                    <CheckCircle2 size={11} />
                    Đủ hàng
                  </span>
                )}
              </div>
              <div className="spm-detail-row">
                <span>Đơn giá</span>
                <strong>{formatCurrency(viewingItem.unitPrice)}</strong>
              </div>
              <div className="spm-detail-row">
                <span>Giá trị tồn</span>
                <strong>
                  {formatCurrency((Number(viewingItem.unitPrice) || 0) * (Number(viewingItem.stockQuantity) || 0))}
                </strong>
              </div>
              {viewingItem.description && (
                <div className="spm-detail-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
                  <span>Mô tả</span>
                  <span style={{ color: "var(--spm-text)", textAlign: "left" }}>
                    {viewingItem.description}
                  </span>
                </div>
              )}
              <div className="spm-detail-row border-top">
                <span>Ngày tạo</span>
                <span>
                  {viewingItem.createdAt
                    ? new Date(viewingItem.createdAt).toLocaleString("vi-VN")
                    : "—"}
                </span>
              </div>
              <div className="spm-detail-row">
                <span>Cập nhật cuối</span>
                <span>
                  {viewingItem.updatedAt
                    ? new Date(viewingItem.updatedAt).toLocaleString("vi-VN")
                    : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {isDeleteOpen && deletingItem && (
        <div className="spm-modal-overlay" onClick={(e) => e.target === e.currentTarget && setIsDeleteOpen(false)}>
          <div className="spm-modal spm-modal-sm">
            <div style={{ padding: "24px 24px 0" }}>
              <div className="spm-warning-icon">
                <AlertTriangle size={36} />
              </div>
              <h3 className="spm-modal-title" style={{ justifyContent: "center" }}>
                Xóa linh kiện {deletingItem.partCode}?
              </h3>
              <p className="spm-modal-desc">
                Bạn có chắc chắn muốn xóa <b>{deletingItem.partName}</b> khỏi danh mục?
                Hành động này không thể hoàn tác.
              </p>
            </div>
            <div className="spm-modal-footer">
              <button
                className="spm-btn spm-btn-outline flex-1"
                onClick={() => setIsDeleteOpen(false)}
              >
                Hủy bỏ
              </button>
              <button
                className="spm-btn spm-btn-danger flex-1"
                onClick={handleConfirmDelete}
              >
                Xóa ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* F-5: Modal Note cần mua - Tạo đề xuất từ các LK dưới ngưỡng */}
      {isRestockOpen && (
        <div className="spm-modal-overlay" onClick={(e) => e.target === e.currentTarget && !restockSubmitting && setIsRestockOpen(false)}>
          <div className="spm-modal" style={{ maxWidth: 960 }}>
            <div className="spm-modal-header">
              <h3 className="spm-modal-title">
                <FileText size={18} />
                Note cần mua — Tạo đơn đề xuất
              </h3>
              <button className="spm-close-btn" disabled={restockSubmitting} onClick={() => setIsRestockOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="spm-modal-body">
              {restockError && <div className="spm-error">{restockError}</div>}
              {restockSuccess && <div style={{ padding: 12, background: "var(--spm-success-light, #d4edda)", color: "var(--spm-success, #155724)", borderRadius: 8, marginBottom: 12 }}>{restockSuccess}</div>}

              <p style={{ color: "var(--spm-text-muted)", marginBottom: 12, fontSize: 13 }}>
                Hệ thống đã tự động thêm {restockItems.length} linh kiện dưới ngưỡng tồn kho. Bạn có thể chỉnh số lượng, bỏ chọn hoặc xóa dòng trước khi tạo đề xuất.
              </p>

              <div className="spm-form-grid" style={{ marginBottom: 16 }}>
                <div className="spm-form-group full-width">
                  <label>Tiêu đề đề xuất</label>
                  <input
                    type="text"
                    className="spm-input"
                    value={restockTitle}
                    onChange={(e) => setRestockTitle(e.target.value)}
                    placeholder="VD: Bổ sung linh kiện tháng 10"
                  />
                </div>
                <div className="spm-form-group full-width">
                  <label>Kho nhập <span className="required">*</span></label>
                  <div className="spm-select-wrapper">
                    <select
                      className="spm-select"
                      value={restockWarehouseId}
                      onChange={(e) => setRestockWarehouseId(e.target.value)}
                    >
                      <option value="">-- Chọn kho --</option>
                      {warehouses.map((w) => (
                        <option key={w.warehouseId} value={w.warehouseId}>
                          {w.warehouseName === "Main Piano Warehouse" ? "PianoBeauty" : (w.warehouseName || "PianoBeauty")}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="spm-select-icon" size={14} />
                  </div>
                </div>
              </div>

              <div style={{ maxHeight: 400, overflowY: "auto", border: "1px solid var(--spm-border, #e5e7eb)", borderRadius: 8 }}>
                <table className="spm-table" style={{ marginBottom: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ width: 40, textAlign: "center" }}>✓</th>
                      <th>Mã</th>
                      <th>Tên linh kiện</th>
                      <th style={{ textAlign: "center" }}>Tồn / Ngưỡng</th>
                      <th style={{ textAlign: "center" }}>SL mua</th>
                      <th style={{ textAlign: "right" }}>Đơn giá</th>
                      <th style={{ textAlign: "right" }}>Thành tiền</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {restockItems.length === 0 ? (
                      <tr>
                        <td colSpan="8" style={{ textAlign: "center", padding: 24, color: "var(--spm-text-muted)" }}>
                          Note trống.
                        </td>
                      </tr>
                    ) : (
                      restockItems.map((it) => {
                        const lineTotal = (Number(it.customQty) || 0) * (Number(it.purchasePrice) || 0);
                        return (
                          <tr key={it.sparePartId} style={{ opacity: it.included ? 1 : 0.45 }}>
                            <td style={{ textAlign: "center" }}>
                              <input
                                type="checkbox"
                                checked={it.included}
                                onChange={() => handleRestockToggleInclude(it.sparePartId)}
                                style={{ width: 18, height: 18, cursor: "pointer" }}
                              />
                            </td>
                            <td><span className="spm-id-badge">{it.partCode}</span></td>
                            <td>{it.partName}</td>
                            <td style={{ textAlign: "center", fontSize: 12 }}>
                              <strong style={{ color: it.currentStock === 0 ? "var(--spm-danger, #dc3545)" : "var(--spm-warning, #f59e0b)" }}>
                                {it.currentStock}
                              </strong>
                              <span style={{ color: "var(--spm-text-muted)" }}> / {it.threshold} {it.unit}</span>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <input
                                type="number"
                                min="0"
                                disabled={!it.included}
                                className="spm-input"
                                value={it.customQty}
                                onChange={(e) => handleRestockQtyChange(it.sparePartId, e.target.value)}
                                style={{ width: 80, textAlign: "center" }}
                              />
                            </td>
                            <td style={{ textAlign: "right" }}>{formatCurrency(it.purchasePrice)}</td>
                            <td style={{ textAlign: "right", fontWeight: 600 }}>{formatCurrency(lineTotal)}</td>
                            <td>
                              <button
                                className="spm-icon-btn danger"
                                onClick={() => handleRestockRemove(it.sparePartId)}
                                title="Xóa khỏi note"
                              >
                                <X size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {restockItems.length > 0 && (
                    <tfoot>
                      <tr style={{ background: "var(--spm-bg-soft, #f9fafb)" }}>
                        <td colSpan="6" style={{ textAlign: "right", fontWeight: 600 }}>Tổng cộng:</td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: "var(--spm-primary, #2563eb)" }}>
                          {formatCurrency(
                            restockItems
                              .filter((it) => it.included)
                              .reduce((sum, it) => sum + (Number(it.customQty) || 0) * (Number(it.purchasePrice) || 0), 0)
                          )}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
            <div className="spm-modal-footer">
              <button className="spm-btn spm-btn-outline" disabled={restockSubmitting} onClick={() => setIsRestockOpen(false)}>
                Hủy
              </button>
              <button
                className="spm-btn spm-btn-primary"
                disabled={restockSubmitting || restockItems.filter((it) => it.included && Number(it.customQty) > 0).length === 0}
                onClick={handleRestockSubmit}
              >
                {restockSubmitting ? "Đang tạo..." : `Tạo đơn đề xuất (${restockItems.filter((it) => it.included && Number(it.customQty) > 0).length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
