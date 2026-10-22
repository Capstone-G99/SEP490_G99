import React, { useState, useEffect, useMemo } from "react";
import {
  Package,
  PackageOpen,
  Boxes,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  X,
  AlertTriangle,
  CheckCircle2,
  Tag,
  Filter,
  MapPin,
  Layers,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  DollarSign,
} from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import accessoryService from "../../api/accessoryService";
import { warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import "./AccessoryManagement.css";

const CATEGORY_OPTIONS = [
  "Ghế & Phụ kiện",
  "Khăn phủ & Vải bọc",
  "Thiết bị chống ẩm / Ống sấy",
  "Máy đếm nhịp (Metronome)",
  "Bộ chăm sóc & Vệ sinh",
  "Pedal & Phụ kiện ngoài",
  "Tai nghe & Dây cáp",
  "Phụ kiện khác",
];

const UNIT_OPTIONS = ["Cái", "Bộ", "Chiếc", "Hộp", "Cặp", "Cuộn"];

const BRAND_OPTIONS = ["YAMAHA", "KAWAI", "ROLAND", "CASIO", "STEINWAY & SONS", "KORG", "Khác"];

const EMPTY_FORM = {
  accessoryCode: "",
  accessoryName: "",
  category: "Ghế & Phụ kiện",
  brand: "YAMAHA",
  unit: "Cái",
  stockQuantity: 1,
  purchasePrice: 0,
  unitPrice: 0,
  locationId: "",
  notes: "",
};

const PAGE_SIZE = 12;

export default function AccessoryManagement() {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [stockStatusFilter, setStockStatusFilter] = useState("all"); // 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'
  const [page, setPage] = useState(1);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [viewingItem, setViewingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Load locations and accessories
  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [accData, locData] = await Promise.all([
        accessoryService.getAll(),
        warehouseLocationService.getAll({ isActive: true }).catch(() => []),
      ]);
      setItems(Array.isArray(accData) ? accData : []);
      setLocations(Array.isArray(locData) ? locData : []);
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tải danh sách phụ kiện kho."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered Items
  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      // Search
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const code = (it.accessoryCode || "").toLowerCase();
        const name = (it.accessoryName || "").toLowerCase();
        const brand = (it.brand || "").toLowerCase();
        const notes = (it.notes || "").toLowerCase();
        if (!code.includes(q) && !name.includes(q) && !brand.includes(q) && !notes.includes(q)) {
          return false;
        }
      }

      // Category filter
      if (categoryFilter && it.category !== categoryFilter) {
        return false;
      }

      // Location filter
      if (locationFilter) {
        if (Number(it.locationId) !== Number(locationFilter)) {
          return false;
        }
      }

      // Stock status filter
      if (stockStatusFilter === "in_stock" && it.stockQuantity <= 5) return false;
      if (stockStatusFilter === "low_stock" && (it.stockQuantity <= 0 || it.stockQuantity > 5)) return false;
      if (stockStatusFilter === "out_of_stock" && it.stockQuantity > 0) return false;

      return true;
    });
  }, [items, search, categoryFilter, locationFilter, stockStatusFilter]);

  // KPI Metrics
  const kpis = useMemo(() => {
    const totalKinds = items.length;
    const totalStock = items.reduce((sum, it) => sum + (Number(it.stockQuantity) || 0), 0);
    const totalValue = items.reduce((sum, it) => {
      const price = Number(it.unitPrice || it.purchasePrice || 0);
      return sum + (Number(it.stockQuantity) || 0) * price;
    }, 0);
    const lowOrOutStock = items.filter((it) => (Number(it.stockQuantity) || 0) <= 5).length;

    return { totalKinds, totalStock, totalValue, lowOrOutStock };
  }, [items]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);

  // Reset page when filter changes
  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, locationFilter, stockStatusFilter]);

  // Toast auto-hide
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => setSuccessMessage(""), 4000);
      return () => clearTimeout(timer);
    }
  }, [successMessage]);

  // Handle Form Open
  const handleOpenCreate = () => {
    const dateCode = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randSeq = Math.floor(1000 + Math.random() * 9000);
    // Find default accessory location
    const accLoc = locations.find((l) => l.locationType === "ACCESSORY");

    setEditingItem(null);
    setFormData({
      ...EMPTY_FORM,
      accessoryCode: `ACC-${dateCode}-${randSeq}`,
      locationId: accLoc ? accLoc.locationId : (locations[0]?.locationId || ""),
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormData({
      accessoryCode: item.accessoryCode || "",
      accessoryName: item.accessoryName || "",
      category: item.category || "Ghế & Phụ kiện",
      brand: item.brand || "YAMAHA",
      unit: item.unit || "Cái",
      stockQuantity: item.stockQuantity ?? 1,
      purchasePrice: item.purchasePrice || 0,
      unitPrice: item.unitPrice || 0,
      locationId: item.locationId || "",
      notes: item.notes || "",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  // Submit Form
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.accessoryName.trim()) {
      setFormError("Vui lòng nhập tên phụ kiện.");
      return;
    }

    if (Number(formData.stockQuantity) < 0) {
      setFormError("Số lượng tồn kho không được âm.");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        accessoryCode: formData.accessoryCode.trim() || undefined,
        accessoryName: formData.accessoryName.trim(),
        category: formData.category,
        brand: formData.brand.trim() || null,
        unit: formData.unit || "Cái",
        stockQuantity: Number(formData.stockQuantity) || 0,
        purchasePrice: Math.max(0, Number(formData.purchasePrice) || 0),
        unitPrice: Math.max(0, Number(formData.unitPrice) || 0),
        locationId: formData.locationId ? Number(formData.locationId) : null,
        notes: formData.notes?.trim() || null,
      };

      if (editingItem) {
        await accessoryService.update(editingItem.accessoryId, payload);
        setSuccessMessage(`Đã cập nhật phụ kiện "${payload.accessoryName}" thành công!`);
      } else {
        await accessoryService.create(payload);
        setSuccessMessage(`Đã thêm mới phụ kiện "${payload.accessoryName}" vào kho!`);
      }

      setIsFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(apiErrorMessage(err, "Có lỗi xảy ra khi lưu phụ kiện."));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Confirm Delete
  const handleDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await accessoryService.remove(deletingItem.accessoryId);
      setSuccessMessage(`Đã xóa phụ kiện "${deletingItem.accessoryName}".`);
      setDeletingItem(null);
      await loadData();
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể xóa phụ kiện này."));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="am-layout">
      <Sidebar />
      <div className="am-main">
        <Header />

        <div className="am-container">
          {/* Header */}
          <div className="am-page-header">
            <div className="am-header-left">
              <div className="am-header-icon">
                <Package size={24} />
              </div>
              <div>
                <h1 className="am-page-title">Quản lý Phụ kiện Kho</h1>
                <p className="am-page-subtitle">
                  Theo dõi danh mục phụ kiện piano, tồn kho, vị trí kệ lưu trữ và đơn giá
                </p>
              </div>
            </div>

            <div className="am-header-actions">
              <button
                type="button"
                className="am-btn am-btn-outline"
                onClick={loadData}
                disabled={loading}
                title="Tải lại dữ liệu"
              >
                <RefreshCw size={15} className={loading ? "spm-spin" : ""} />
                Làm mới
              </button>
              <button
                type="button"
                className="am-btn am-btn-primary"
                onClick={handleOpenCreate}
              >
                <Plus size={16} />
                Thêm phụ kiện mới
              </button>
            </div>
          </div>

          {/* Alerts */}
          {error && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "12px 16px", borderRadius: "10px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px", fontSize: "13px" }}>
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div style={{ background: "#f0fdf4", border: "1px solid #bbf7d0", color: "#15803d", padding: "12px 16px", borderRadius: "10px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", fontWeight: 600 }}>
              <CheckCircle2 size={18} />
              <span>{successMessage}</span>
            </div>
          )}

          {/* KPI Cards */}
          <div className="am-kpi-grid">
            <div className="am-kpi-card">
              <div className="am-kpi-icon blue">
                <Layers size={22} />
              </div>
              <div className="am-kpi-info">
                <div className="am-kpi-label">Loại phụ kiện</div>
                <div className="am-kpi-val">{kpis.totalKinds}</div>
                <div className="am-kpi-sub">Danh mục mặt hàng</div>
              </div>
            </div>

            <div className="am-kpi-card">
              <div className="am-kpi-icon green">
                <Boxes size={22} />
              </div>
              <div className="am-kpi-info">
                <div className="am-kpi-label">Tổng tồn kho</div>
                <div className="am-kpi-val">{kpis.totalStock.toLocaleString()}</div>
                <div className="am-kpi-sub">Chiếc / Bộ phụ kiện</div>
              </div>
            </div>

            <div className="am-kpi-card">
              <div className="am-kpi-icon purple">
                <Tag size={22} />
              </div>
              <div className="am-kpi-info">
                <div className="am-kpi-label">Tổng giá trị tồn</div>
                <div className="am-kpi-val">
                  {kpis.totalValue > 0 ? `${Math.round(kpis.totalValue).toLocaleString()} đ` : "0 đ"}
                </div>
                <div className="am-kpi-sub">Theo giá niêm yết</div>
              </div>
            </div>

            <div className="am-kpi-card">
              <div className="am-kpi-icon amber">
                <TrendingDown size={22} />
              </div>
              <div className="am-kpi-info">
                <div className="am-kpi-label">Sắp hết / Hết hàng</div>
                <div className="am-kpi-val" style={{ color: kpis.lowOrOutStock > 0 ? "#d97706" : "#16a34a" }}>
                  {kpis.lowOrOutStock}
                </div>
                <div className="am-kpi-sub">Cần nhập thêm kho</div>
              </div>
            </div>
          </div>

          {/* Main Card */}
          <div className="am-card">
            {/* Toolbar */}
            <div className="am-toolbar">
              <div className="am-filter-group">
                {/* Search */}
                <div className="am-search-wrap">
                  <Search size={16} className="am-search-icon" />
                  <input
                    type="text"
                    className="am-search-input"
                    placeholder="Tìm theo mã, tên phụ kiện, vị trí..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      className="am-search-clear"
                      onClick={() => setSearch("")}
                      title="Xóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                {/* Category Filter */}
                <select
                  className="am-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="">Tất cả phân loại</option>
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                {/* Location Filter */}
                <select
                  className="am-select"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                >
                  <option value="">Tất cả vị trí kệ</option>
                  {locations.map((loc) => (
                    <option key={loc.locationId} value={loc.locationId}>
                      {loc.locationCode} - {loc.locationName}
                    </option>
                  ))}
                </select>

                {/* Stock Status Filter */}
                <select
                  className="am-select"
                  value={stockStatusFilter}
                  onChange={(e) => setStockStatusFilter(e.target.value)}
                >
                  <option value="all">Tất cả tình trạng</option>
                  <option value="in_stock">Còn hàng dồi dào (&gt; 5)</option>
                  <option value="low_stock">Sắp hết hàng (1 - 5)</option>
                  <option value="out_of_stock">Hết hàng (0)</option>
                </select>

                {(search || categoryFilter || locationFilter || stockStatusFilter !== "all") && (
                  <button
                    type="button"
                    className="am-btn am-btn-ghost"
                    onClick={() => {
                      setSearch("");
                      setCategoryFilter("");
                      setLocationFilter("");
                      setStockStatusFilter("all");
                    }}
                  >
                    <X size={14} /> Xóa bộ lọc
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="am-table-container">
              <table className="am-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px", textAlign: "center" }}>STT</th>
                    <th style={{ width: "160px" }}>Mã Phụ Kiện</th>
                    <th>Tên Phụ Kiện</th>
                    <th style={{ width: "180px" }}>Phân Loại</th>
                    <th style={{ width: "180px" }}>Vị Trí Lưu Kho</th>
                    <th style={{ width: "130px", textAlign: "center" }}>Tồn Kho</th>
                    <th style={{ width: "130px", textAlign: "right" }}>Giá Nhập (đ)</th>
                    <th style={{ width: "130px", textAlign: "right" }}>Giá Bán (đ)</th>
                    <th style={{ width: "110px", textAlign: "center" }}>Thao Tác</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="9" className="am-empty-state">
                        <RefreshCw size={24} className="spm-spin am-empty-icon" />
                        <div>Đang tải dữ liệu phụ kiện kho...</div>
                      </td>
                    </tr>
                  ) : pagedItems.length === 0 ? (
                    <tr>
                      <td colSpan="9" className="am-empty-state">
                        <PackageOpen size={36} className="am-empty-icon" />
                        <div style={{ fontWeight: 600, color: "#475569" }}>
                          Không tìm thấy phụ kiện nào
                        </div>
                        <div style={{ fontSize: "12px", marginTop: "4px" }}>
                          Thử thay đổi từ khóa tìm kiếm hoặc bấm "Thêm phụ kiện mới".
                        </div>
                      </td>
                    </tr>
                  ) : (
                    pagedItems.map((item, idx) => {
                      const stt = (page - 1) * PAGE_SIZE + idx + 1;
                      const loc = locations.find((l) => Number(l.locationId) === Number(item.locationId)) || item.location;
                      const qty = Number(item.stockQuantity) || 0;
                      const stockClass = qty === 0 ? "empty" : qty <= 5 ? "low" : "ok";

                      return (
                        <tr key={item.accessoryId}>
                          <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                            {stt}
                          </td>
                          <td>
                            <span className="am-code-badge">{item.accessoryCode}</span>
                          </td>
                          <td>
                            <div className="am-item-name">{item.accessoryName}</div>
                            {item.notes && (
                              <div className="am-item-notes" title={item.notes}>
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td>
                            <span style={{ fontSize: "12px", color: "#334155" }}>
                              {item.category || "—"}
                            </span>
                          </td>
                          <td>
                            {loc ? (
                              <span className="am-loc-badge" title={loc.locationName || loc.locationCode}>
                                <MapPin size={12} />
                                {loc.locationCode}
                              </span>
                            ) : (
                              <span className="am-loc-empty">Chưa xếp kệ</span>
                            )}
                          </td>
                          <td style={{ textAlign: "center" }}>
                            <span className={`am-stock-badge ${stockClass}`}>
                              {qty} {item.unit || "Cái"}
                            </span>
                          </td>
                          <td style={{ textAlign: "right" }} className="am-price">
                            {Number(item.purchasePrice || 0) > 0
                              ? `${Math.round(item.purchasePrice).toLocaleString()} đ`
                              : "—"}
                          </td>
                          <td style={{ textAlign: "right" }} className="am-price">
                            {Number(item.unitPrice || 0) > 0
                              ? `${Math.round(item.unitPrice).toLocaleString()} đ`
                              : "—"}
                          </td>
                          <td>
                            <div className="am-actions-col" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="am-icon-btn"
                                title="Xem chi tiết"
                                onClick={() => setViewingItem(item)}
                              >
                                <Eye size={15} />
                              </button>
                              <button
                                type="button"
                                className="am-icon-btn"
                                title="Chỉnh sửa"
                                onClick={() => handleOpenEdit(item)}
                              >
                                <Pencil size={15} />
                              </button>
                              <button
                                type="button"
                                className="am-icon-btn danger"
                                title="Xóa phụ kiện"
                                onClick={() => setDeletingItem(item)}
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
            {filteredItems.length > 0 && (
              <div className="am-pagination">
                <div>
                  Hiển thị{" "}
                  <strong>
                    {(page - 1) * PAGE_SIZE + 1} -{" "}
                    {Math.min(page * PAGE_SIZE, filteredItems.length)}
                  </strong>{" "}
                  trong <strong>{filteredItems.length}</strong> phụ kiện
                </div>

                <div className="am-page-nav">
                  <button
                    type="button"
                    className="am-page-btn"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
                    if (
                      totalPages > 7 &&
                      p !== 1 &&
                      p !== totalPages &&
                      Math.abs(p - page) > 2
                    ) {
                      if (p === 2 || p === totalPages - 1) {
                        return (
                          <span key={p} style={{ padding: "0 4px", color: "#94a3b8" }}>
                            ...
                          </span>
                        );
                      }
                      return null;
                    }
                    return (
                      <button
                        key={p}
                        type="button"
                        className={`am-page-btn ${page === p ? "active" : ""}`}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="am-page-btn"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL: Thêm / Sửa Phụ Kiện */}
      {isFormOpen && (
        <div className="am-modal-overlay" onClick={() => !isSubmitting && setIsFormOpen(false)}>
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header">
              <h3 className="am-modal-title">
                {editingItem ? "Chỉnh sửa phụ kiện" : "Thêm mới phụ kiện vào kho"}
              </h3>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitForm}>
              <div className="am-modal-body">
                {formError && (
                  <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", padding: "10px 14px", borderRadius: "8px", marginBottom: "16px", fontSize: "12px", display: "flex", alignItems: "center", gap: "8px" }}>
                    <AlertTriangle size={15} />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="am-form-grid">
                  {/* Mã phụ kiện */}
                  <div className="am-form-group">
                    <label className="am-label">Mã định danh phụ kiện</label>
                    <input
                      type="text"
                      className="am-input"
                      placeholder="ACC-20261022-001 (hoặc để trống tự sinh)"
                      value={formData.accessoryCode}
                      onChange={(e) => setFormData({ ...formData, accessoryCode: e.target.value })}
                    />
                  </div>

                  {/* Phân loại danh mục */}
                  <div className="am-form-group">
                    <label className="am-label">Phân loại phụ kiện</label>
                    <select
                      className="am-input"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tên phụ kiện */}
                  <div className="am-form-group am-form-col-full">
                    <label className="am-label">
                      Tên phụ kiện <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="am-input"
                      placeholder="Ví dụ: Ghế đàn Piano tăng đơ, Khăn phủ phím đàn..."
                      value={formData.accessoryName}
                      onChange={(e) => setFormData({ ...formData, accessoryName: e.target.value })}
                    />
                  </div>

                  {/* Đơn vị tính */}
                  <div className="am-form-group">
                    <label className="am-label">Đơn vị tính</label>
                    <select
                      className="am-input"
                      value={formData.unit}
                      onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    >
                      {UNIT_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Số lượng tồn kho */}
                  <div className="am-form-group">
                    <label className="am-label">
                      Số lượng tồn kho <span className="req">*</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      className="am-input"
                      value={formData.stockQuantity}
                      onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    />
                  </div>

                  {/* Vị trí kệ lưu kho */}
                  <div className="am-form-group">
                    <label className="am-label">Vị trí kệ lưu trữ</label>
                    <select
                      className="am-input"
                      value={formData.locationId}
                      onChange={(e) => setFormData({ ...formData, locationId: e.target.value })}
                    >
                      <option value="">— Chưa xếp vị trí kho —</option>
                      {locations.map((l) => (
                        <option key={l.locationId} value={l.locationId}>
                          {l.locationCode} - {l.locationName} ({l.zone || l.locationType})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Giá nhập */}
                  <div className="am-form-group">
                    <label className="am-label">Đơn giá nhập (VNĐ)</label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      className="am-input"
                      value={formData.purchasePrice}
                      onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
                    />
                  </div>

                  {/* Giá bán niêm yết */}
                  <div className="am-form-group">
                    <label className="am-label">Đơn giá bán niêm yết (VNĐ)</label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      className="am-input"
                      value={formData.unitPrice}
                      onChange={(e) => setFormData({ ...formData, unitPrice: e.target.value })}
                    />
                  </div>

                  {/* Ghi chú */}
                  <div className="am-form-group am-form-col-full">
                    <label className="am-label">Ghi chú & Nguồn gốc nhập</label>
                    <textarea
                      rows={2}
                      className="am-textarea"
                      placeholder="Ghi chú về xuất xứ, tình trạng, quy cách đóng gói..."
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>
                </div>
              </div>

              <div className="am-modal-footer">
                <button
                  type="button"
                  className="am-btn am-btn-outline"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="am-btn am-btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw size={14} className="spm-spin" /> Đang lưu...
                    </>
                  ) : editingItem ? (
                    "✓ Cập nhật thay đổi"
                  ) : (
                    "✓ Lưu phụ kiện vào kho"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Xem Chi Tiết Phụ Kiện */}
      {viewingItem && (
        <div className="am-modal-overlay" onClick={() => setViewingItem(null)}>
          <div className="am-modal" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "#e0f2fe", color: "#0284c7", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Package size={20} />
                </div>
                <div>
                  <h3 className="am-modal-title">{viewingItem.accessoryName}</h3>
                  <span className="am-code-badge" style={{ marginTop: "4px" }}>
                    {viewingItem.accessoryCode}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                onClick={() => setViewingItem(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="am-modal-body">
              <div className="am-detail-grid">
                <div className="am-detail-item">
                  <div className="am-detail-lbl">Danh mục / Phân loại</div>
                  <div className="am-detail-val">{viewingItem.category || "—"}</div>
                </div>

                {viewingItem.brand && (
                  <div className="am-detail-item">
                    <div className="am-detail-lbl">Thương hiệu</div>
                    <div className="am-detail-val">{viewingItem.brand}</div>
                  </div>
                )}

                <div className="am-detail-item">
                  <div className="am-detail-lbl">Số lượng tồn kho</div>
                  <div className="am-detail-val" style={{ color: viewingItem.stockQuantity <= 5 ? "#d97706" : "#16a34a" }}>
                    {viewingItem.stockQuantity} {viewingItem.unit || "Cái"}
                  </div>
                </div>

                <div className="am-detail-item">
                  <div className="am-detail-lbl">Vị trí lưu kho</div>
                  <div className="am-detail-val">
                    {(() => {
                      const l = locations.find((loc) => Number(loc.locationId) === Number(viewingItem.locationId)) || viewingItem.location;
                      return l ? `${l.locationCode} - ${l.locationName}` : "Chưa có vị trí";
                    })()}
                  </div>
                </div>

                <div className="am-detail-item">
                  <div className="am-detail-lbl">Đơn giá nhập</div>
                  <div className="am-detail-val">
                    {Number(viewingItem.purchasePrice || 0) > 0
                      ? `${Math.round(viewingItem.purchasePrice).toLocaleString()} đ`
                      : "—"}
                  </div>
                </div>

                <div className="am-detail-item">
                  <div className="am-detail-lbl">Đơn giá bán niêm yết</div>
                  <div className="am-detail-val">
                    {Number(viewingItem.unitPrice || 0) > 0
                      ? `${Math.round(viewingItem.unitPrice).toLocaleString()} đ`
                      : "—"}
                  </div>
                </div>

                <div className="am-detail-item" style={{ gridColumn: "1 / -1" }}>
                  <div className="am-detail-lbl">Ghi chú & Lịch sử</div>
                  <div style={{ fontSize: "13px", color: "#334155", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                    {viewingItem.notes || "Không có ghi chú thêm."}
                  </div>
                </div>

                {viewingItem.createdAt && (
                  <div className="am-detail-item">
                    <div className="am-detail-lbl">Thời gian tạo</div>
                    <div style={{ fontSize: "12px", color: "#64748b" }}>
                      {new Date(viewingItem.createdAt).toLocaleString("vi-VN")}
                    </div>
                  </div>
                )}

                {viewingItem.updatedAt && (
                  <div className="am-detail-item">
                    <div className="am-detail-lbl">Cập nhật lần cuối</div>
                    <div style={{ fontSize: "12px", color: "#64748b" }}>
                      {new Date(viewingItem.updatedAt).toLocaleString("vi-VN")}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="am-modal-footer">
              <button
                type="button"
                className="am-btn am-btn-outline"
                onClick={() => setViewingItem(null)}
              >
                Đóng
              </button>
              <button
                type="button"
                className="am-btn am-btn-primary"
                onClick={() => {
                  const it = viewingItem;
                  setViewingItem(null);
                  handleOpenEdit(it);
                }}
              >
                <Pencil size={15} /> Chỉnh sửa phụ kiện
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Xác nhận xóa */}
      {deletingItem && (
        <div className="am-modal-overlay" onClick={() => !isDeleting && setDeletingItem(null)}>
          <div className="am-modal" style={{ maxWidth: "440px" }} onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header" style={{ background: "#fef2f2" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#b91c1c", fontWeight: 700 }}>
                <AlertTriangle size={20} />
                <span>Xác nhận xóa phụ kiện</span>
              </div>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                onClick={() => setDeletingItem(null)}
                disabled={isDeleting}
              >
                <X size={18} />
              </button>
            </div>

            <div className="am-modal-body" style={{ fontSize: "13px", color: "#475569", lineHeight: 1.6 }}>
              Bạn có chắc chắn muốn xóa phụ kiện{" "}
              <strong style={{ color: "#0f172a" }}>"{deletingItem.accessoryName}"</strong> (Mã:{" "}
              <code>{deletingItem.accessoryCode}</code>)?
              <br />
              <span style={{ fontSize: "12px", color: "#ef4444", marginTop: "8px", display: "inline-block" }}>
                Hành động này sẽ xóa vĩnh viễn phụ kiện khỏi cơ sở dữ liệu kho.
              </span>
            </div>

            <div className="am-modal-footer">
              <button
                type="button"
                className="am-btn am-btn-outline"
                onClick={() => setDeletingItem(null)}
                disabled={isDeleting}
              >
                Hủy
              </button>
              <button
                type="button"
                className="am-btn"
                style={{ background: "#dc2626", color: "#fff" }}
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Đang xóa..." : "Xác nhận Xóa"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

