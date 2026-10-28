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
import modal from "../../services/modalService";
import { warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import "./PersonnelManagement.css";
import "./InstrumentManagement.css";
import "./SparePartManagement.css";

const PAGE_SIZE = 20;

const CATEGORY_OPTIONS = [
  "Dây đàn",
  "Phím",
  "Bộ phím",
  "Vỏ đàn",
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


export const groupSpareParts = (rawItems, customThresholds = {}) => {
  if (!Array.isArray(rawItems)) return [];
  const groupsMap = new Map();

  for (const item of rawItems) {
    // 1. Identify base code
    const descMatch = (item.description || item.Description)?.match(/Mã linh kiện gốc:\s*([^|\n\r]+)/i);
    let baseCode = descMatch ? descMatch[1].trim() : "";
    if (!baseCode) {
      baseCode = (item.partCode || item.PartCode || "").replace(/-\d+$/, '').trim();
    }
    if (!baseCode) baseCode = item.partCode || item.PartCode || "SP";

    // 2. Identify base name (remove trailing box suffix like " (DB-01)")
    const rawName = item.partName || item.PartName || "";
    const baseName = rawName.replace(/\s*\([^)]*-\d+\)$/, '').trim() || rawName;

    // 3. Category
    const category = item.category || item.Category || "Khác";

    // Group key
    const groupKey = `${category}:::${baseCode}:::${baseName}`;

    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        groupId: `group-${baseCode}-${category}`,
        partCode: baseCode,
        partName: baseName,
        category: category,
        unit: item.unit || item.Unit || "Cái",
        items: [],
      });
    }

    groupsMap.get(groupKey).items.push(item);
  }

  return Array.from(groupsMap.values()).map((g) => {
    const totalBoxes = g.items.length;
    const totalStock = g.items.reduce((s, it) => s + (Number(it.stockQuantity ?? it.StockQuantity) || 0), 0);
    const firstItem = g.items[0];

    // Group threshold: Check customThresholds (localStorage) first, then firstItem's threshold, default to 5
    const storedThreshold = customThresholds[g.groupId];
    const threshold = storedThreshold != null
      ? Number(storedThreshold)
      : Number(firstItem.minStockThreshold ?? firstItem.MinStockThreshold ?? 5);

    const isBelow = totalStock < threshold;
    const isOut = totalStock === 0;

    return {
      groupId: g.groupId,
      sparePartId: firstItem.sparePartId || firstItem.SparePartId,
      partCode: g.partCode,
      partName: g.partName,
      category: g.category,
      unit: g.unit,
      totalBoxes,
      stockQuantity: totalStock,
      minStockThreshold: threshold,
      isBelowThreshold: isBelow,
      isOutOfStock: isOut,
      unitPrice: Number(firstItem.unitPrice ?? firstItem.UnitPrice ?? 0),
      rawItems: g.items,
      boxes: g.items.map((it, idx) => ({
        boxIndex: idx + 1,
        boxCode: it.partCode || it.PartCode,
        boxName: it.partName || it.PartName,
        stockQuantity: Number(it.stockQuantity ?? it.StockQuantity) || 0,
        locationId: it.locationId || it.LocationId,
        locationCode: it.locationCode || it.LocationCode,
        locationName: it.locationName || it.LocationName,
        description: it.description || it.Description,
        sparePartId: it.sparePartId || it.SparePartId,
        unitPrice: Number(it.unitPrice ?? it.UnitPrice ?? 0),
      })),
      priceBranches: firstItem.priceBranches || [],
    };
  });
};

export default function SparePartManagement() {
  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [customThresholds, setCustomThresholds] = useState(() => {
    try {
      const saved = localStorage.getItem("pb_spare_part_group_thresholds");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });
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
    groupedItems.forEach((it) => {
      updated[it.groupId] = next;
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
      const [data, locs] = await Promise.all([
        sparePartService.getAll(params),
        warehouseLocationService.getAll().catch(() => []),
      ]);
      setItems(Array.isArray(data) ? data : []);
      setLocations(Array.isArray(locs) ? locs : []);
      setPage(1);
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể tải danh sách linh kiện."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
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

  const handleEditClick = (group) => {
    setEditingItem(group);
    setFormData({
      partCode: group.partCode || "",
      partName: group.partName || "",
      description: group.rawItems?.[0]?.description || "",
      category: group.category || "Khác",
      unit: group.unit || "Cái",
      stockQuantity: group.stockQuantity ?? 0,
      minStockThreshold: group.minStockThreshold ?? 5,
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleViewClick = (group) => {
    setViewingItem(group);
    setIsDetailOpen(true);
  };

  const handleDeleteClick = (group) => {
    setDeletingItem(group);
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
        const newThreshold = Math.max(0, Number(formData.minStockThreshold) || 0);

        // 1. Lưu ngưỡng theo nhóm vào state và localStorage
        const updatedThresholds = { ...customThresholds, [editingItem.groupId]: newThreshold };
        setCustomThresholds(updatedThresholds);
        try {
          localStorage.setItem("pb_spare_part_group_thresholds", JSON.stringify(updatedThresholds));
        } catch {}

        // 2. Cập nhật tất cả các thùng trong nhóm lên DB
        const targetItems = Array.isArray(editingItem.rawItems) && editingItem.rawItems.length > 0
          ? editingItem.rawItems
          : [editingItem];

        for (const it of targetItems) {
          const payload = {
            partCode: it.partCode,
            partName: it.partName,
            description: it.description,
            category: formData.category || it.category,
            unit: formData.unit || it.unit,
            minStockThreshold: newThreshold,
          };
          try {
            await sparePartService.update(it.sparePartId, payload);
          } catch (e) {
            console.warn("Failed updating sparePart threshold:", it.sparePartId, e);
          }
        }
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
      const targetItems = Array.isArray(deletingItem.rawItems) && deletingItem.rawItems.length > 0
        ? deletingItem.rawItems
        : [deletingItem];
      for (const it of targetItems) {
        await sparePartService.remove(it.sparePartId);
      }
      setIsDeleteOpen(false);
      setDeletingItem(null);
      await loadData();
    } catch (cause) {
      setError(apiErrorMessage(cause, "Không thể xóa linh kiện."));
    }
  };

  // Grouped items by base part
  const groupedItems = useMemo(() => {
    return groupSpareParts(items, customThresholds);
  }, [items, customThresholds]);

  // Client-side filtering on grouped items
  const filteredItems = useMemo(() => {
    let list = groupedItems;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((g) =>
        g.partCode.toLowerCase().includes(q) ||
        g.partName.toLowerCase().includes(q) ||
        (g.category && g.category.toLowerCase().includes(q)) ||
        g.boxes.some((b) => b.boxCode.toLowerCase().includes(q) || (b.boxName && b.boxName.toLowerCase().includes(q)))
      );
    }
    if (filterCategory) {
      list = list.filter((g) => g.category === filterCategory);
    }
    if (filterBelowThreshold) {
      list = list.filter((g) => g.isBelowThreshold && g.minStockThreshold > 0);
    }
    return list;
  }, [groupedItems, search, filterCategory, filterBelowThreshold]);

  const total = filteredItems.length;
  const pagedItems = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, page]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Derived metrics — tính theo nhóm linh kiện
  const belowThresholdCount = useMemo(
    () => groupedItems.filter((g) =>
      (g.minStockThreshold ?? 0) > 0 &&
      (g.stockQuantity ?? 0) < (g.minStockThreshold ?? 0)
    ).length,
    [groupedItems]
  );
  const outOfStockCount = useMemo(
    () => groupedItems.filter((g) => (g.stockQuantity ?? 0) === 0).length,
    [groupedItems]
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

  const handleAddToNote = (groupItem) => {
    setNoteItems((prev) => {
      if (prev.some((n) => n.groupId === groupItem.groupId || n.sparePartId === groupItem.sparePartId)) return prev;
      const threshold = groupItem.minStockThreshold ?? 0;
      const stock = groupItem.stockQuantity ?? 0;
      const suggested = Math.max(1, threshold * 2 - stock);
      return [
        ...prev,
        {
          groupId: groupItem.groupId,
          sparePartId: groupItem.sparePartId,
          partCode: groupItem.partCode || "",
          partName: groupItem.partName || "",
          category: groupItem.category || "",
          unit: groupItem.unit || "Cái",
          stockQuantity: stock,
          minStockThreshold: threshold,
          suggestedQty: suggested,
          customQty: suggested,
          purchasePrice: Number(groupItem.unitPrice) || 0,
          addedAt: new Date().toISOString(),
        },
      ];
    });
  };

  const handleRemoveFromNote = (idOrGroupId) => {
    setNoteItems((prev) => prev.filter((it) => it.sparePartId !== idOrGroupId && it.groupId !== idOrGroupId));
  };

  const handleUpdateNoteQty = (idOrGroupId, qty) => {
    const val = Math.max(1, Number(qty) || 1);
    setNoteItems((prev) =>
      prev.map((it) => (it.sparePartId === idOrGroupId || it.groupId === idOrGroupId ? { ...it, customQty: val } : it))
    );
  };

  const handleClearNote = async () => {
    const confirmed = await modal.confirm({
      title: "Xóa Note cần mua",
      message: "Bạn có chắc chắn muốn xóa toàn bộ linh kiện trong Note cần mua?",
      variant: "danger",
      confirmText: "Xóa toàn bộ"
    });
    if (confirmed) {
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
                      pagedItems.map((group) => {
                        const isBelow = (group.stockQuantity ?? 0) < (group.minStockThreshold ?? 0);
                        const isOut = (group.stockQuantity ?? 0) === 0;
                        const threshold = group.minStockThreshold ?? 0;
                        const showBelow = isBelow && threshold > 0;
                        const isExpanded = expandedRows[group.groupId] ?? true;
                        const branches = Array.isArray(group.priceBranches) ? group.priceBranches : [];

                        return (
                          <Fragment key={group.groupId}>
                            <tr className={`spm-parent-row ${isExpanded ? "expanded" : ""}`}>
                              <td className="text-center">
                                <button
                                  type="button"
                                  className={`spm-toggle-btn ${isExpanded ? "expanded" : ""}`}
                                  onClick={() => toggleRow(group.groupId)}
                                  title={isExpanded ? "Thu gọn danh sách thùng" : "Mở rộng danh sách thùng"}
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
                                <span className="spm-id-badge" style={{ fontWeight: 700, color: "#1e40af", background: "#eff6ff", borderColor: "#bfdbfe" }}>
                                  {group.partCode}
                                </span>
                              </td>
                              <td>
                                <div className="spm-part-name" style={{ fontSize: "14px" }}>{group.partName}</div>
                                <div className="spm-part-desc" style={{ color: "#64748b" }}>
                                  {group.totalBoxes} thùng lưu trữ tại các vị trí kệ kho
                                </div>
                              </td>
                              <td>
                                {group.category ? (
                                  <span className="spm-category-tag">
                                    <Tag size={10} style={{ marginRight: 4 }} />
                                    {group.category}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="text-center">
                                <span className="spm-category-tag" style={{ fontWeight: 700, background: "#ecfdf5", color: "#065f46", border: "1px solid #a7f3d0" }}>
                                  <Package size={12} style={{ marginRight: 4, color: "#0e7c66" }} />
                                  {group.totalBoxes} thùng
                                </span>
                              </td>
                              <td className="text-center" style={{ fontWeight: 600 }}>{group.unit}</td>
                              <td className="text-center">
                                <div className="spm-stock-cell">
                                  <span
                                    className={`spm-stock-value ${
                                      isOut ? "danger" : showBelow ? "warning" : "success"
                                    }`}
                                  >
                                    {group.stockQuantity.toLocaleString()}
                                  </span>
                                  <span className="spm-stock-threshold" title="Ngưỡng cảnh báo áp dụng cho cả nhóm linh kiện">
                                    {isOut && threshold === 0
                                      ? "(chưa nhập kho)"
                                      : `/ ngưỡng nhóm ${group.minStockThreshold}`}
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
                                    {noteItems.some((n) => n.groupId === group.groupId || n.sparePartId === group.sparePartId) ? (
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
                                        onClick={() => handleAddToNote(group)}
                                        title="Thêm nhóm linh kiện này vào Note cần mua"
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
                                    {noteItems.some((n) => n.groupId === group.groupId || n.sparePartId === group.sparePartId) ? (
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
                                        onClick={() => handleAddToNote(group)}
                                        title="Thêm nhóm linh kiện này vào Note cần mua"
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
                                    onClick={() => handleViewClick(group)}
                                    title="Xem chi tiết nhóm linh kiện"
                                  >
                                    <Eye size={15} />
                                  </button>
                                  <button
                                    className="spm-icon-btn"
                                    onClick={() => handleEditClick(group)}
                                    title="Chỉnh sửa thông tin & cài đặt ngưỡng nhóm"
                                  >
                                    <Pencil size={15} />
                                  </button>
                                  <button
                                    className="spm-icon-btn danger"
                                    onClick={() => handleDeleteClick(group)}
                                    title="Xóa nhóm linh kiện này"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr className="spm-branch-expansion-row">
                                <td colSpan="9" className="spm-branch-expansion-cell" style={{ background: "#f8fafc", padding: "14px 18px" }}>
                                  <div className="spm-branches-container">
                                    <div className="spm-branches-title" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                        <Package size={15} color="#0e7c66" />
                                        <span style={{ fontWeight: 700, color: "#0f172a" }}>
                                          Chi tiết các thùng thuộc nhóm ({group.boxes.length} thùng)
                                        </span>
                                      </div>
                                      <span style={{ fontSize: "12px", color: "#64748b" }}>
                                        Tổng tồn: <strong style={{ color: "#0f172a" }}>{group.stockQuantity.toLocaleString()} {group.unit}</strong> • Ngưỡng nhóm: <strong style={{ color: "#2563eb" }}>{group.minStockThreshold} {group.unit}</strong>
                                      </span>
                                    </div>

                                    <div className="spm-branches-table-wrapper" style={{ borderRadius: "8px", border: "1px solid #e2e8f0", background: "#ffffff" }}>
                                      <table className="spm-branches-subtable" style={{ width: "100%", fontSize: "12px" }}>
                                        <thead>
                                          <tr style={{ background: "#f1f5f9" }}>
                                            <th style={{ width: 50 }} className="text-center">STT</th>
                                            <th style={{ width: 140 }}>MÃ THÙNG</th>
                                            <th>TÊN THÙNG / PHÂN LOẠI</th>
                                            <th className="text-center" style={{ width: 220 }}>VỊ TRÍ KHO</th>
                                            <th className="text-center" style={{ width: 140 }}>SỐ LƯỢNG / THÙNG</th>
                                            <th className="text-center" style={{ width: 140 }}>ĐƠN GIÁ</th>
                                          </tr>
                                        </thead>
                                        <tbody>
                                          {group.boxes.map((box, bIdx) => {
                                            const loc = locations.find((l) => Number(l.locationId) === Number(box.locationId));
                                            return (
                                              <tr key={box.sparePartId || bIdx}>
                                                <td className="text-center" style={{ color: "#64748b" }}>{bIdx + 1}</td>
                                                <td>
                                                  <span className="spm-id-badge" style={{ background: "#f0fdf4", color: "#166534", borderColor: "#bbf7d0", fontWeight: 700 }}>
                                                    {box.boxCode}
                                                  </span>
                                                </td>
                                                <td>
                                                  <div style={{ fontWeight: 600, color: "#1e293b" }}>{box.boxName}</div>
                                                  {box.description && (
                                                    <div style={{ fontSize: "11px", color: "#64748b", marginTop: "2px" }}>{box.description}</div>
                                                  )}
                                                </td>
                                                <td className="text-center">
                                                  {loc ? (
                                                    <span className="spm-category-tag" style={{ background: "#eff6ff", color: "#1d4ed8", borderColor: "#bfdbfe" }}>
                                                      <MapPin size={11} style={{ marginRight: 3, verticalAlign: "-1px" }} />
                                                      {loc.locationName || loc.locationCode} ({loc.locationCode})
                                                    </span>
                                                  ) : (
                                                    <span style={{ color: "#94a3b8", fontSize: "12px" }}>Chưa xếp kệ</span>
                                                  )}
                                                </td>
                                                <td className="text-center">
                                                  <strong style={{ color: "#0f172a", fontSize: "13px" }}>{Number(box.stockQuantity).toLocaleString()}</strong> {group.unit}
                                                </td>
                                                <td className="text-center">
                                                  {Number(box.unitPrice) > 0 ? `${formatCurrency(box.unitPrice)} / ${group.unit}` : "—"}
                                                </td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>

                                    {branches.length > 0 && (
                                      <div style={{ marginTop: 12 }}>
                                        <div style={{ fontSize: "12px", fontWeight: 600, color: "#475569", marginBottom: 6 }}>
                                          Mức giá nhập theo lô:
                                        </div>
                                        <div className="spm-branches-table-wrapper" style={{ borderRadius: "8px", border: "1px solid #e2e8f0", background: "#ffffff" }}>
                                          <table className="spm-branches-subtable" style={{ width: "100%", fontSize: "12px" }}>
                                            <thead>
                                              <tr style={{ background: "#f1f5f9" }}>
                                                <th style={{ width: 80 }} className="text-center">NHÁNH</th>
                                                <th>GIÁ NHẬP</th>
                                                <th className="text-center">TỔNG THÙNG</th>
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
                                                    <span className="spm-branch-price-text">{formatCurrency(b.unitCost)}</span>
                                                    <span className="spm-branch-unit-text"> / {group.unit}</span>
                                                  </td>
                                                  <td className="text-center">
                                                    <b>{b.totalBoxes}</b> thùng
                                                  </td>
                                                  <td className="text-center">
                                                    <b>{Number(b.totalQuantity).toLocaleString("vi-VN")}</b> {group.unit}
                                                  </td>
                                                </tr>
                                              ))}
                                            </tbody>
                                          </table>
                                        </div>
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
                  <label>{editingItem ? `Tổng tồn kho nhóm (${editingItem.totalBoxes || 1} thùng)` : "Số lượng tồn"}</label>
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
                  <label>{editingItem ? `Ngưỡng cảnh báo theo nhóm (${formData.unit || "đơn vị"})` : "Ngưỡng tồn kho"}</label>
                  <input
                    type="number"
                    min="0"
                    className="spm-input"
                    value={formData.minStockThreshold}
                    onChange={(e) =>
                      setFormData({ ...formData, minStockThreshold: e.target.value })
                    }
                  />
                  {editingItem && (
                    <span className="spm-field-hint" style={{ color: "#2563eb", fontWeight: 500 }}>
                      💡 Ngưỡng cảnh báo áp dụng cho tổng số lượng của toàn bộ các thùng trong nhóm.
                    </span>
                  )}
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
              {viewingItem.totalBoxes != null && (
                <div style={{ color: "#0e7c66", fontWeight: 600, fontSize: "13px", marginTop: "2px" }}>
                  Gồm {viewingItem.totalBoxes} thùng linh kiện
                </div>
              )}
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
                <span>Ngưỡng cảnh báo theo nhóm</span>
                <strong style={{ color: "#2563eb" }}>{viewingItem.minStockThreshold} {viewingItem.unit}</strong>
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
              {Array.isArray(viewingItem.boxes) && viewingItem.boxes.length > 0 && (
                <div className="spm-detail-row" style={{ flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                  <span style={{ fontWeight: 600, color: "#0f172a" }}>Danh sách {viewingItem.boxes.length} thùng trong nhóm:</span>
                  <div style={{ width: "100%", overflowX: "auto" }}>
                    <table className="spm-branches-subtable" style={{ width: "100%", marginTop: 4, fontSize: "12px" }}>
                      <thead>
                        <tr style={{ background: "#f1f5f9" }}>
                          <th style={{ width: 45 }} className="text-center">STT</th>
                          <th>MÃ THÙNG</th>
                          <th>VỊ TRÍ KHO</th>
                          <th className="text-center">SỐ LƯỢNG</th>
                        </tr>
                      </thead>
                      <tbody>
                        {viewingItem.boxes.map((bx, i) => {
                          const loc = locations.find((l) => Number(l.locationId) === Number(bx.locationId));
                          return (
                            <tr key={bx.sparePartId || i}>
                              <td className="text-center" style={{ color: "#64748b" }}>{i + 1}</td>
                              <td><span className="spm-id-badge" style={{ fontWeight: 700, color: "#166534", background: "#f0fdf4" }}>{bx.boxCode}</span></td>
                              <td>
                                {loc ? (
                                  <span style={{ color: "#1d4ed8", fontWeight: 600 }}>
                                    {loc.locationName || loc.locationCode} ({loc.locationCode})
                                  </span>
                                ) : (
                                  bx.locationName || bx.locationCode || (bx.locationId ? `Kệ vị trí #${bx.locationId}` : "Chưa xếp kệ")
                                )}
                              </td>
                              <td className="text-center">
                                <strong>{bx.stockQuantity}</strong> {viewingItem.unit}
                              </td>
                            </tr>
                          );
                        })}
                                        </tbody>
                    </table>
                  </div>
                </div>
              )}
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
