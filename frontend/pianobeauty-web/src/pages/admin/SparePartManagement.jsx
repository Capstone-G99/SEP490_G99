import React, { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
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
  ChevronRight,
  Layers,
  Boxes,
  ShoppingCart, FileText, MapPin,
} from "lucide-react";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import sparePartService from "../../api/sparePartService";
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

const UNIT_OPTIONS = ["Cái", "Bộ", "Sợi", "Mét", "Tấm", "Kg", "Quả", "Chiếc", "Hộp", "Cuộn"];

const EMPTY_FORM = {
  partCode: "",
  partName: "",
  description: "",
  category: "Khác",
  unit: "Cái",
  stockQuantity: 0,
  minStockThreshold: 5,
};

export default function SparePartManagement() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterBelowThreshold, setFilterBelowThreshold] = useState(false);

  // Pagination & tree expansion
  const [page, setPage] = useState(1);
  const [expandedRows, setExpandedRows] = useState({});
  const [allExpanded, setAllExpanded] = useState(true);

  const toggleRow = (id) => {
    setExpandedRows((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? true),
    }));
  };

  const toggleAllRows = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    const updated = {};
    items.forEach((it) => {
      updated[it.sparePartId] = next;
    });
    setExpandedRows(updated);
  };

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

  const navigate = useNavigate();

  // Note cần mua (persisted in localStorage: 'spare_parts_purchase_note')
  const [isRestockOpen, setIsRestockOpen] = useState(false);
  const [noteItems, setNoteItems] = useState(() => {
    try {
      const saved = localStorage.getItem("spare_parts_purchase_note");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("spare_parts_purchase_note", JSON.stringify(noteItems));
    } catch (e) {
      console.error("Lỗi lưu Note cần mua:", e);
    }
  }, [noteItems]);

  // Sync on window storage/focus (e.g. after returning from PO creation)
  useEffect(() => {
    const syncNote = () => {
      try {
        const saved = localStorage.getItem("spare_parts_purchase_note");
        setNoteItems(saved ? JSON.parse(saved) : []);
      } catch {}
    };
    window.addEventListener("storage", syncNote);
    window.addEventListener("focus", syncNote);
    return () => {
      window.removeEventListener("storage", syncNote);
      window.removeEventListener("focus", syncNote);
    };
  }, []);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCategory]);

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
    if (Number(formData.minStockThreshold) < 0) return "Ngưỡng tồn kho phải ≥ 0.";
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
          partCode: formData.partCode.trim(),
          partName: formData.partName.trim(),
          description: formData.description?.trim() || null,
          category: formData.category,
          unit: formData.unit,
          minStockThreshold: Number(formData.minStockThreshold) || 0,
        };
        await sparePartService.update(editingItem.sparePartId, payload);
      } else {
        const payload = {
          partCode: formData.partCode.trim(),
          partName: formData.partName.trim(),
          description: formData.description?.trim() || null,
          category: formData.category,
          unit: formData.unit,
          stockQuantity: Number(formData.stockQuantity) || 0,
          minStockThreshold: Number(formData.minStockThreshold) || 0,
          unitPrice: 0,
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
    () =>
      items.reduce((sum, i) => {
        if (Array.isArray(i.priceBranches) && i.priceBranches.length > 0) {
          return (
            sum +
            i.priceBranches.reduce(
              (bSum, b) => bSum + (Number(b.unitCost) || 0) * (Number(b.totalQuantity) || 0),
              0
            )
          );
        }
        return sum + (Number(i.unitPrice) || 0) * (Number(i.stockQuantity) || 0);
      }, 0),
    [items]
  );

  const handleAddToNote = (item) => {
    setNoteItems((prev) => {
      if (prev.some((n) => n.sparePartId === item.sparePartId)) return prev;
      const threshold = item.minStockThreshold ?? 0;
      const stock = item.stockQuantity ?? 0;
      const suggested = Math.max(1, threshold * 2 - stock);
      return [
        ...prev,
        {
          sparePartId: item.sparePartId,
          partCode: item.partCode || "",
          partName: item.partName || "",
          category: item.category || "",
          unit: item.unit || "Cái",
          stockQuantity: stock,
          minStockThreshold: threshold,
          suggestedQty: suggested,
          customQty: suggested,
          purchasePrice: Number(item.unitPrice) || 0,
          addedAt: new Date().toISOString(),
        },
      ];
    });
  };

  const handleRemoveFromNote = (sparePartId) => {
    setNoteItems((prev) => prev.filter((it) => it.sparePartId !== sparePartId));
  };

  const handleUpdateNoteQty = (sparePartId, qty) => {
    const val = Math.max(1, Number(qty) || 1);
    setNoteItems((prev) =>
      prev.map((it) => (it.sparePartId === sparePartId ? { ...it, customQty: val } : it))
    );
  };

  const handleClearNote = () => {
    if (window.confirm("Bạn có chắc chắn muốn xóa toàn bộ linh kiện trong Note cần mua?")) {
      setNoteItems([]);
    }
  };

  const handleCreatePurchaseOrderFromNote = () => {
    if (noteItems.length === 0) return;
    setIsRestockOpen(false);
    navigate("/supplier-batch-management/create", {
      state: { noteSpareParts: noteItems },
    });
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
    <div className="personnel-layout spm-page">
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
                  type="button"
                  className={`spm-btn spm-btn-note ${noteItems.length > 0 ? "has-items" : ""}`}
                  onClick={() => setIsRestockOpen(true)}
                  title="Xem danh sách linh kiện trong Note cần mua"
                >
                  <ShoppingCart size={15} />
                  <span>Note cần mua</span>
                  <span className="spm-note-count-pill">{noteItems.length}</span>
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
            <div className="spm-filter-bar">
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
                {search && (
                  <button
                    type="button"
                    className="spm-search-clear"
                    onClick={() => {
                      setSearch("");
                      const params = {};
                      if (filterCategory) params.category = filterCategory;
                      sparePartService.getAll(params).then((data) => {
                        setItems(Array.isArray(data) ? data : []);
                        setPage(1);
                      });
                    }}
                    title="Xóa tìm kiếm"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="spm-filter-controls">
                <div className="spm-select-wrapper spm-category-filter">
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

                <button
                  type="button"
                  className="spm-btn spm-btn-primary"
                  onClick={loadData}
                >
                  <Filter size={14} /> Lọc dữ liệu
                </button>

                {(search || filterCategory) && (
                  <button
                    type="button"
                    className="spm-btn spm-btn-ghost"
                    onClick={() => {
                      setSearch("");
                      setFilterCategory("");
                      sparePartService.getAll({}).then((data) => {
                        setItems(Array.isArray(data) ? data : []);
                        setPage(1);
                      });
                    }}
                    title="Đặt lại bộ lọc"
                  >
                    Đặt lại
                  </button>
                )}
              </div>
            </div>

            {/* Table */}
            <div className="spm-table-card">
              {error && <div className="spm-error">{error}</div>}

              <div className="spm-table-responsive">
                <table className="spm-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44, textAlign: "center" }}>
                        <button
                          type="button"
                          className="spm-toggle-btn"
                          onClick={toggleAllRows}
                          title={allExpanded ? "Thu gọn tất cả nhánh giá" : "Mở rộng tất cả nhánh giá"}
                        >
                          <ChevronRight
                            size={16}
                            style={{
                              transform: allExpanded ? "rotate(90deg)" : "none",
                              transition: "transform 0.2s ease",
                            }}
                          />
                        </button>
                      </th>
                      <th className="text-center">MÃ LK</th>
                      <th>TÊN LINH KIỆN</th>
                      <th>DANH MỤC</th>
                      <th className="text-center">TỔNG SỐ THÙNG</th>
                      <th className="text-center">ĐV</th>
                      <th className="text-center">TỒN / NGƯỠNG</th>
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
                        const isExpanded = expandedRows[item.sparePartId] ?? true;
                        const branches =
                          Array.isArray(item.priceBranches) && item.priceBranches.length > 0
                            ? item.priceBranches
                            : (item.stockQuantity > 0 || (item.totalBoxes ?? 0) > 0)
                            ? [
                                {
                                  unitCost: item.unitPrice ?? 0,
                                  totalBoxes: item.totalBoxes ?? 1,
                                  totalQuantity: item.stockQuantity ?? 0,
                                },
                              ]
                            : [];

                        return (
                          <Fragment key={item.sparePartId}>
                            <tr className={`spm-parent-row ${isExpanded ? "expanded" : ""}`}>
                              <td className="text-center">
                                <button
                                  type="button"
                                  className={`spm-toggle-btn ${isExpanded ? "expanded" : ""}`}
                                  onClick={() => toggleRow(item.sparePartId)}
                                  title={isExpanded ? "Thu gọn nhánh giá" : "Mở rộng nhánh giá"}
                                >
                                  <ChevronRight
                                    size={16}
                                    style={{
                                      transform: isExpanded ? "rotate(90deg)" : "none",
                                      transition: "transform 0.2s ease",
                                    }}
                                  />
                                </button>
                              </td>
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
                                <span className="spm-category-tag" style={{ fontWeight: 600 }}>
                                  <Package size={12} style={{ marginRight: 4, color: "#0e7c66" }} />
                                  {item.totalBoxes != null ? `${item.totalBoxes} thùng` : "0 thùng"}
                                </span>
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
                              <td className="text-center">
                                {isOut && threshold > 0 ? (
                                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                                    <span className="spm-badge spm-badge-danger">
                                      <span className="spm-badge-dot spm-bg-danger"></span>
                                      Hết hàng
                                    </span>
                                    {noteItems.some((n) => n.sparePartId === item.sparePartId) ? (
                                      <button
                                        type="button"
                                        className="spm-note-btn in-note"
                                        onClick={() => setIsRestockOpen(true)}
                                        title="Đã thêm vào Note cần mua. Nhấn để mở Note."
                                      >
                                        ✓ Đã thêm Note
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="spm-note-btn add"
                                        onClick={() => handleAddToNote(item)}
                                        title="Thêm linh kiện này vào Note cần mua"
                                      >
                                        + Thêm vào Note
                                      </button>
                                    )}
                                  </div>
                                ) : isOut ? (
                                  <span className="spm-badge spm-badge-neutral">
                                    <span className="spm-badge-dot spm-bg-success"></span>
                                    Chưa setup
                                  </span>
                                ) : showBelow ? (
                                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                                    <span className="spm-badge spm-badge-danger">
                                      <span className="spm-badge-dot spm-bg-danger"></span>
                                      Dưới ngưỡng
                                    </span>
                                    {noteItems.some((n) => n.sparePartId === item.sparePartId) ? (
                                      <button
                                        type="button"
                                        className="spm-note-btn in-note"
                                        onClick={() => setIsRestockOpen(true)}
                                        title="Đã thêm vào Note cần mua. Nhấn để mở Note."
                                      >
                                        ✓ Đã thêm Note
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        className="spm-note-btn add"
                                        onClick={() => handleAddToNote(item)}
                                        title="Thêm linh kiện này vào Note cần mua"
                                      >
                                        + Thêm vào Note
                                      </button>
                                    )}
                                  </div>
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
                            {isExpanded && (
                              <tr className="spm-branch-expansion-row">
                                <td colSpan="9" className="spm-branch-expansion-cell">
                                  <div className="spm-branches-container">
                                    <div className="spm-branches-title">
                                      <Layers size={14} className="spm-branches-title-icon" />
                                      <span>Nhánh giá nhập từ lô hàng ({branches.length} mức giá)</span>
                                    </div>
                                    {branches.length === 0 ? (
                                      <div className="spm-branches-empty">
                                        Chưa có lô hàng nhập kho nào ghi nhận giá cho linh kiện này.
                                      </div>
                                    ) : (
                                      <div className="spm-branches-table-wrapper">
                                        <table className="spm-branches-subtable">
                                          <thead>
                                            <tr>
                                              <th style={{ width: 80 }} className="text-center">NHÁNH</th>
                                              <th>GIÁ</th>
                                              <th className="text-center">TỔNG SỐ THÙNG CÓ GIÁ ĐẤY</th>
                                              <th className="text-center">TỔNG SỐ LƯỢNG</th>
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {branches.map((b, bIdx) => (
                                              <tr key={bIdx}>
                                                <td className="text-center">
                                                  <span className="spm-branch-num-badge">Nhánh {bIdx + 1}</span>
                                                </td>
                                                <td>
                                                  <span className="spm-branch-price-text">
                                                    {formatCurrency(b.unitCost)}
                                                  </span>
                                                  <span className="spm-branch-unit-text"> / {item.unit}</span>
                                                  {Number(b.unitCost) === 0 && (
                                                    <span
                                                      style={{
                                                        marginLeft: 8,
                                                        fontSize: 11,
                                                        padding: "2px 6px",
                                                        background: "#fef3c7",
                                                        color: "#92400e",
                                                        borderRadius: 4,
                                                        border: "1px solid #fde68a",
                                                        fontWeight: 600,
                                                      }}
                                                    >
                                                      Ngoài PO (Dư)
                                                    </span>
                                                  )}
                                                </td>
                                                <td className="text-center">
                                                  <span className="spm-branch-box-badge">
                                                    <Package size={13} style={{ marginRight: 5 }} />
                                                    <b>{b.totalBoxes}</b>&nbsp;thùng
                                                  </span>
                                                </td>
                                                <td className="text-center">
                                                  <span className="spm-branch-qty-text">
                                                    {Number(b.totalQuantity).toLocaleString("vi-VN")}
                                                  </span>
                                                  <span className="spm-branch-unit-text"> {item.unit}</span>
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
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
                      {Array.from(new Set([...CATEGORY_OPTIONS, ...(formData.category ? [formData.category] : [])])).map((c) => (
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
                      {Array.from(new Set([...UNIT_OPTIONS, ...(formData.unit ? [formData.unit] : [])])).map((u) => (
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
                <div className="spm-form-group full-width">
                  <label>Mô tả</label>
                  <textarea
                    className="spm-textarea"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Mô tả chi tiết về linh kiện (tùy chọn)"
                    maxLength={2000}
                    rows={3}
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
                <span>Tổng số thùng</span>
                <strong>
                  <Package size={14} style={{ marginRight: 6, verticalAlign: "-2px", color: "#0e7c66" }} />
                  {viewingItem.totalBoxes != null ? `${viewingItem.totalBoxes} thùng` : "0 thùng"}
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
              <div className="spm-detail-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                <span style={{ fontWeight: 600 }}>Nhánh giá nhập từ lô hàng:</span>
                {Array.isArray(viewingItem.priceBranches) && viewingItem.priceBranches.length > 0 ? (
                  <div style={{ width: "100%", overflowX: "auto" }}>
                    <table className="spm-branches-subtable" style={{ width: "100%", marginTop: 4 }}>
                      <thead>
                        <tr>
                          <th>GIÁ</th>
                          <th className="text-center">TỔNG SỐ THÙNG CÓ GIÁ ĐẤY</th>
                          <th className="text-center">TỔNG SỐ LƯỢNG</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewingItem.priceBranches.map((b, idx) => (
                          <tr key={idx}>
                            <td>
                              <span className="spm-branch-price-text">{formatCurrency(b.unitCost)}</span>
                              <span className="spm-branch-unit-text"> / {viewingItem.unit}</span>
                              {Number(b.unitCost) === 0 && (
                                <span
                                  style={{
                                    marginLeft: 8,
                                    fontSize: 11,
                                    padding: "2px 6px",
                                    background: "#fef3c7",
                                    color: "#92400e",
                                    borderRadius: 4,
                                    border: "1px solid #fde68a",
                                    fontWeight: 600,
                                  }}
                                >
                                  Ngoài PO (Dư)
                                </span>
                              )}
                            </td>
                            <td className="text-center">
                              <span className="spm-branch-box-badge">
                                <Package size={13} style={{ marginRight: 5 }} />
                                <b>{b.totalBoxes}</b>&nbsp;thùng
                              </span>
                            </td>
                            <td className="text-center">
                              <span className="spm-branch-qty-text">{Number(b.totalQuantity).toLocaleString("vi-VN")}</span>
                              <span className="spm-branch-unit-text"> {viewingItem.unit}</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <span style={{ color: "#94a3b8", fontStyle: "italic", fontSize: 13 }}>
                    Chưa có lô hàng nhập kho nào ghi nhận giá cho linh kiện này.
                  </span>
                )}
              </div>
              <div className="spm-detail-row">
                <span>Tổng giá trị tồn</span>
                <strong>
                  {formatCurrency(
                    Array.isArray(viewingItem.priceBranches) && viewingItem.priceBranches.length > 0
                      ? viewingItem.priceBranches.reduce(
                          (sum, b) => sum + (Number(b.unitCost) || 0) * (Number(b.totalQuantity) || 0),
                          0
                        )
                      : (Number(viewingItem.unitPrice) || 0) * (Number(viewingItem.stockQuantity) || 0)
                  )}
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

      {/* Modal Note Cần Mua */}
      {isRestockOpen && (
        <div
          className="spm-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && setIsRestockOpen(false)}
        >
          <div className="spm-modal" style={{ maxWidth: 960 }}>
            <div className="spm-modal-header">
              <h3 className="spm-modal-title">
                <ShoppingCart size={18} />
                Note Cần Mua ({noteItems.length})
              </h3>
              <button
                className="spm-close-btn"
                onClick={() => setIsRestockOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="spm-modal-body">
              <p
                style={{
                  color: "var(--spm-text-muted, #64748b)",
                  marginBottom: 16,
                  fontSize: 13,
                }}
              >
                Danh sách các linh kiện cần mua bổ sung. Bạn có thể điều chỉnh số lượng cần mua hoặc xóa bớt linh kiện trước khi chuyển sang tạo đơn đặt hàng (PO).
              </p>

              {noteItems.length === 0 ? (
                <div
                  style={{
                    padding: "48px 24px",
                    textAlign: "center",
                    border: "1px dashed #cbd5e1",
                    borderRadius: 8,
                    background: "#f8fafc",
                    color: "#64748b",
                  }}
                >
                  <ShoppingCart size={36} style={{ margin: "0 auto 12px", opacity: 0.4 }} />
                  <p style={{ fontWeight: 600, fontSize: 15, marginBottom: 4 }}>
                    Note cần mua hiện đang trống
                  </p>
                  <p style={{ fontSize: 13 }}>
                    Hãy nhấn nút <strong>"+ Thêm vào Note"</strong> tại các linh kiện dưới ngưỡng hoặc hết hàng trong danh sách.
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    maxHeight: 440,
                    overflowY: "auto",
                    border: "1px solid var(--spm-border, #e5e7eb)",
                    borderRadius: 8,
                  }}
                >
                  <table className="spm-table" style={{ marginBottom: 0 }}>
                    <thead>
                      <tr>
                        <th style={{ width: 40, textAlign: "center" }}>#</th>
                        <th>MÃ LK</th>
                        <th>TÊN LINH KIỆN</th>
                        <th>DANH MỤC</th>
                        <th style={{ textAlign: "center" }}>ĐV</th>
                        <th style={{ textAlign: "center" }}>TỒN / NGƯỠNG</th>
                        <th style={{ textAlign: "center", width: 120 }}>SL CẦN MUA</th>
                        <th style={{ textAlign: "right" }}>ĐƠN GIÁ (VND)</th>
                        <th style={{ textAlign: "right" }}>THÀNH TIỀN (VND)</th>
                        <th style={{ width: 44, textAlign: "center" }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {noteItems.map((it, idx) => {
                        const lineTotal =
                          (Number(it.customQty) || 0) * (Number(it.purchasePrice) || 0);
                        return (
                          <tr key={it.sparePartId}>
                            <td style={{ textAlign: "center", color: "#94a3b8" }}>
                              {idx + 1}
                            </td>
                            <td>
                              <span className="spm-id-badge">{it.partCode}</span>
                            </td>
                            <td style={{ fontWeight: 500 }}>{it.partName}</td>
                            <td>
                              {it.category ? (
                                <span className="spm-category-tag">{it.category}</span>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td style={{ textAlign: "center" }}>{it.unit}</td>
                            <td style={{ textAlign: "center", fontSize: 12 }}>
                              <strong
                                style={{
                                  color:
                                    it.stockQuantity === 0
                                      ? "var(--spm-danger, #dc3545)"
                                      : "var(--spm-warning, #f59e0b)",
                                }}
                              >
                                {it.stockQuantity}
                              </strong>
                              <span style={{ color: "var(--spm-text-muted, #64748b)" }}>
                                {" "}
                                / {it.minStockThreshold}
                              </span>
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <input
                                type="number"
                                min="1"
                                className="spm-input"
                                value={it.customQty}
                                onChange={(e) =>
                                  handleUpdateNoteQty(it.sparePartId, e.target.value)
                                }
                                style={{
                                  width: 80,
                                  textAlign: "center",
                                  padding: "4px 8px",
                                  fontWeight: 600,
                                }}
                              />
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {formatCurrency(it.purchasePrice)}
                            </td>
                            <td style={{ textAlign: "right", fontWeight: 600 }}>
                              {formatCurrency(lineTotal)}
                            </td>
                            <td style={{ textAlign: "center" }}>
                              <button
                                type="button"
                                className="spm-icon-btn danger"
                                onClick={() => handleRemoveFromNote(it.sparePartId)}
                                title="Xóa khỏi Note"
                              >
                                <Trash2 size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: "var(--spm-bg-soft, #f9fafb)" }}>
                        <td
                          colSpan="8"
                          style={{ textAlign: "right", fontWeight: 600 }}
                        >
                          Tổng tiền dự kiến ({noteItems.length} linh kiện):
                        </td>
                        <td
                          style={{
                            textAlign: "right",
                            fontWeight: 700,
                            color: "var(--spm-primary, #2563eb)",
                          }}
                        >
                          {formatCurrency(
                            noteItems.reduce(
                              (sum, it) =>
                                sum +
                                (Number(it.customQty) || 0) *
                                  (Number(it.purchasePrice) || 0),
                              0
                            )
                          )}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
            <div
              className="spm-modal-footer"
              style={{ justifyContent: "space-between" }}
            >
              <div>
                {noteItems.length > 0 && (
                  <button
                    type="button"
                    className="spm-btn spm-btn-outline"
                    onClick={handleClearNote}
                    style={{ color: "#dc2626", borderColor: "#fca5a5" }}
                  >
                    <Trash2 size={14} /> Xóa toàn bộ Note
                  </button>
                )}
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  className="spm-btn spm-btn-outline"
                  onClick={() => setIsRestockOpen(false)}
                >
                  Đóng
                </button>
                <button
                  type="button"
                  className="spm-btn spm-btn-primary"
                  disabled={noteItems.length === 0}
                  onClick={handleCreatePurchaseOrderFromNote}
                  style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
                >
                  <ShoppingCart size={15} /> Tạo đơn đặt hàng ({noteItems.length})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
