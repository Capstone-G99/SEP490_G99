import React, { useState, useEffect, useMemo, useRef } from "react";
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
  MapPin,
  Layers,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  TrendingDown,
  DollarSign,
  SlidersHorizontal,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authStorage";
import { Header } from "../../components/header/Header";
import Sidebar from "../../components/sidebar/Sidebar";
import MobileSelect from "../../components/common/MobileSelect";
import accessoryService from "../../api/accessoryService";
import { warehouseLocationService } from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { floorCategory, openFloorZoneName } from "../../utils/warehouseFloorPlan";
import "./PersonnelManagement.css";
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
  brand: "",
  unit: "Cái",
  stockQuantity: 1,
  purchasePrice: 0,
  locationId: "",
  notes: "",
};

const PAGE_SIZE = 12;
const MOBILE_FORM_QUERY = "(max-width: 768px)";
const accessoryZoneName = location => openFloorZoneName(location, "ACCESSORY");

function AccessoryFormSelect({ id, label, value, options, onChange, isMobile }) {
  const choices = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <div className="am-form-group">
      <label className="am-label" htmlFor={id}>{label}</label>
      {isMobile ? (
        <MobileSelect
          id={id}
          label={label}
          value={value}
          onChange={onChange}
          options={choices.map((choice) => ({ value: choice, label: choice }))}
        />
      ) : (
        <select id={id} className="am-input" value={value} onChange={(event) => onChange(event.target.value)}>
          {choices.map((choice) => <option key={choice} value={choice}>{choice}</option>)}
        </select>
      )}
    </div>
  );
}

export default function AccessoryManagement() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isOwner = ['BUSINESS_OWNER', 'OWNER'].includes(role);

  useEffect(() => {
    if (role && !isOwner) {
      if (['ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(role)) {
        navigate('/personnel-management', { replace: true });
      } else if (['WAREHOUSE_STAFF', 'STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN' || role === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, isOwner, navigate]);

  const [items, setItems] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [locationZoneFilter, setLocationZoneFilter] = useState("");
  const [isLocationPopoverOpen, setIsLocationPopoverOpen] = useState(false);
  const locationPopoverRef = useRef(null);
  const [page, setPage] = useState(1);

  // Modals
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isMobileForm, setIsMobileForm] = useState(() => window.matchMedia(MOBILE_FORM_QUERY).matches);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [viewingItem, setViewingItem] = useState(null);
  const [deletingItem, setDeletingItem] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_FORM_QUERY);
    const update = () => setIsMobileForm(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);

  const accessoryLocations = useMemo(() => {
    const usedLocationIds = new Set(items.map(item => Number(item.locationId)));
    return locations.filter(location => floorCategory(location) === "ACCESSORY"
      || usedLocationIds.has(Number(location.locationId)));
  }, [items, locations]);
  const locationZones = useMemo(() => {
    const zones = [...accessoryLocations, ...items.map(item => item.location).filter(Boolean)].map(accessoryZoneName);
    return [...new Set(zones)].sort((a, b) => a.localeCompare(b, "vi"));
  }, [accessoryLocations, items]);

  useEffect(() => {
    if (!isLocationPopoverOpen) return undefined;
    const handleOutsideClick = (event) => {
      if (locationPopoverRef.current && !locationPopoverRef.current.contains(event.target)) {
        setIsLocationPopoverOpen(false);
      }
    };
    document.addEventListener("pointerdown", handleOutsideClick);
    return () => document.removeEventListener("pointerdown", handleOutsideClick);
  }, [isLocationPopoverOpen]);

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
    if (role && !isOwner) return;
    loadData();
  }, [role, isOwner]);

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
      if (categoryFilter.trim() && !(it.category || "").toLowerCase().includes(categoryFilter.trim().toLowerCase())) {
        return false;
      }

      // Location filter
      if (locationZoneFilter) {
        const location = locations.find((loc) => Number(loc.locationId) === Number(it.locationId)) || it.location;
        if (!location || accessoryZoneName(location) !== locationZoneFilter) return false;
      }

      return true;
    });
  }, [items, locations, search, categoryFilter, locationZoneFilter]);

  // KPI Metrics
  const kpis = useMemo(() => {
    const totalKinds = items.length;
    const totalStock = items.reduce((sum, it) => sum + (Number(it.stockQuantity) || 0), 0);
    const totalValue = items.reduce((sum, it) => {
      const price = Number(it.purchasePrice || 0);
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
  }, [search, categoryFilter, locationZoneFilter]);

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
    const accLoc = accessoryLocations.find(location => floorCategory(location) === "ACCESSORY");

    setEditingItem(null);
    setFormData({
      ...EMPTY_FORM,
      accessoryCode: `ACC-${dateCode}-${randSeq}`,
      locationId: accLoc?.locationId || "",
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
      brand: item.brand || "",
      unit: item.unit || "Cái",
      stockQuantity: item.stockQuantity ?? 1,
      purchasePrice: item.purchasePrice || 0,
      locationId: item.locationId || "",
      notes: item.notes || "",
    });
    setFormError("");
    setIsFormOpen(true);
  };

  // Submit Form
  const formLocationId = editingItem ? editingItem.locationId : formData.locationId;
  const formLocation = locations.find((location) => Number(location.locationId) === Number(formLocationId)) || editingItem?.location;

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
        // Preserve an existing legacy selling price without exposing it in this inventory form.
        ...(editingItem ? { unitPrice: Math.max(0, Number(editingItem.unitPrice) || 0) } : {}),
        // Updates omit location entirely so an information edit cannot move stock.
        ...(!editingItem ? { locationId: formData.locationId ? Number(formData.locationId) : null } : {}),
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
    if (Number(deletingItem.stockQuantity) > 0) {
      setDeletingItem(null);
      setError("Không thể xóa phụ kiện khi vẫn còn tồn kho.");
      return;
    }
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

  if (role && !isOwner) {
    return null;
  }

  return (
    <div className="personnel-layout am-layout">
      <Sidebar />
      <main className="personnel-main am-main">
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
              </div>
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

          {/* Main Card */}
          <div className="am-card">
            {/* Toolbar */}
            <div className="am-toolbar" role="search" aria-label="Lọc danh sách phụ kiện">
              <div className="am-toolbar-heading">
                <div className="am-toolbar-title">
                  <span className="am-toolbar-title-icon"><SlidersHorizontal size={17} /></span>
                  <div>
                    <strong>Bộ lọc danh sách</strong>
                    <small>{filteredItems.length} phụ kiện phù hợp</small>
                  </div>
                </div>
                {(search || categoryFilter || locationZoneFilter) && (
                  <button
                    type="button"
                    className="am-clear-filters"
                    onClick={() => {
                      setSearch("");
                      setCategoryFilter("");
                      setLocationZoneFilter("");
                    }}
                  >
                    <X size={14} /> Xóa bộ lọc
                  </button>
                )}
              </div>
              <div className="am-filter-group">
                {/* Search */}
                <div className="am-filter-field am-filter-field-search">
                  <label htmlFor="am-search">Tìm kiếm</label>
                  <div className="am-search-wrap">
                  <Search size={16} className="am-search-icon" />
                  <input
                    id="am-search"
                    type="search"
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
                      aria-label="Xóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                  </div>
                </div>

                {/* Category Filter */}
                <div className="am-filter-field">
                  <label htmlFor="am-category-filter">Phân loại</label>
                  <div className="am-category-filter-wrap">
                  <Tag size={15} />
                  <input
                  id="am-category-filter"
                  type="text"
                  className="am-filter-input"
                  placeholder="Nhập phân loại..."
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  />
                  {categoryFilter && <button type="button" onClick={() => setCategoryFilter("")} aria-label="Xóa lọc phân loại"><X size={13} /></button>}
                  </div>
                </div>

                {/* Location Filter */}
                <div className="am-filter-field">
                  <label id="am-location-label" htmlFor="am-location-filter">Vị trí lưu kho</label>
                  <div className="am-location-filter-wrap" ref={locationPopoverRef} onKeyDown={(event) => {
                    if (isLocationPopoverOpen && event.key === "Escape") {
                      setIsLocationPopoverOpen(false);
                      locationPopoverRef.current?.querySelector(".am-location-filter-trigger")?.focus();
                    }
                  }}>
                  <button id="am-location-filter" type="button" className={`am-location-filter-trigger ${locationZoneFilter ? "has-value" : ""}`} aria-labelledby="am-location-label am-location-value" aria-expanded={isLocationPopoverOpen} aria-controls={isLocationPopoverOpen ? "am-location-options" : undefined} onClick={() => setIsLocationPopoverOpen((open) => !open)}>
                    <MapPin size={15} />
                    <span id="am-location-value">{locationZoneFilter || "Tất cả khu vực"}</span>
                    <ChevronDown size={14} className={isLocationPopoverOpen ? "is-open" : ""} />
                  </button>

                  {isLocationPopoverOpen && (
                    <div id="am-location-options" className="am-location-popover">
                      <div className="am-location-popover-header">
                        <div><strong>Lọc theo khu vực</strong><small>Kết quả cập nhật ngay khi chọn</small></div>
                        <button type="button" onClick={() => setIsLocationPopoverOpen(false)} aria-label="Đóng"><X size={15} /></button>
                      </div>
                      <div className="am-location-options">
                        {locationZones.map((zone) => (
                          <button key={zone} type="button" className={locationZoneFilter === zone ? "selected" : ""} onClick={() => {
                            setLocationZoneFilter(zone);
                            setIsLocationPopoverOpen(false);
                          }}>
                            <Layers size={16} /><span>{zone}</span>{locationZoneFilter === zone && <CheckCircle2 size={14} />}
                          </button>
                        ))}
                      </div>
                      <div className="am-location-popover-footer">
                        {locationZoneFilter && <button type="button" className="am-location-clear" onClick={() => setLocationZoneFilter("")}><X size={13} /> Xóa lọc</button>}
                      </div>
                    </div>
                  )}
                  </div>
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="am-table-container">
              <table className="am-table" role="table" aria-label="Danh sách phụ kiện kho" aria-busy={loading}>
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col" className="am-row-number" style={{ width: "50px", textAlign: "center" }}>STT</th>
                    <th role="columnheader" scope="col" style={{ width: "160px" }}>Mã Phụ Kiện</th>
                    <th role="columnheader" scope="col">Tên Phụ Kiện</th>
                    <th role="columnheader" scope="col" style={{ width: "180px" }}>Phân Loại</th>
                    <th role="columnheader" scope="col" style={{ width: "180px" }}>Vị Trí Lưu Kho</th>
                    <th role="columnheader" scope="col" style={{ width: "130px", textAlign: "center" }}>Tồn Kho</th>
                    <th role="columnheader" scope="col" style={{ width: "130px", textAlign: "right" }}>Giá Nhập (đ)</th>
                    <th role="columnheader" scope="col" style={{ width: "110px", textAlign: "center" }}>Thao Tác</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {loading ? (
                    <tr role="row" className="am-state-row">
                      <td role="cell" colSpan={8} className="am-empty-state">
                        <RefreshCw size={24} className="spm-spin am-empty-icon" />
                        <div role="status">Đang tải dữ liệu phụ kiện kho...</div>
                      </td>
                    </tr>
                  ) : pagedItems.length === 0 ? (
                    <tr role="row" className="am-state-row">
                      <td role="cell" colSpan={8} className="am-empty-state">
                        <PackageOpen size={36} className="am-empty-icon" />
                        <div style={{ fontWeight: 600, color: "#475569" }}>
                          Không tìm thấy phụ kiện nào
                        </div>
                        <div style={{ fontSize: "12px", marginTop: "4px" }}>
                          Thử thay đổi từ khóa tìm kiếm.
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
                        <tr role="row" className="am-item-row" key={item.accessoryId}>
                          <td role="cell" className="am-row-number" style={{ textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                            {stt}
                          </td>
                          <td role="cell" className="am-row-code">
                            <span className="am-code-badge">{item.accessoryCode}</span>
                          </td>
                          <td role="cell" className="am-row-name">
                            <div className="am-item-name">{item.accessoryName}</div>
                            {item.notes && (
                              <div className="am-item-notes" title={item.notes}>
                                {item.notes}
                              </div>
                            )}
                          </td>
                          <td role="cell" data-label="Phân loại">
                            <span style={{ fontSize: "12px", color: "#334155" }}>
                              {item.category || "—"}
                            </span>
                          </td>
                          <td role="cell" data-label="Vị trí lưu kho">
                            {loc ? (
                              <span className="am-loc-badge" title={accessoryZoneName(loc)}>
                                <MapPin size={12} />
                                {accessoryZoneName(loc)}
                              </span>
                            ) : (
                              <span className="am-loc-empty">Chưa xếp vị trí</span>
                            )}
                          </td>
                          <td role="cell" className="am-row-stock" data-label="Tồn kho" style={{ textAlign: "center" }}>
                            <span className={`am-stock-badge ${stockClass}`}>
                              {qty} {item.unit || "Cái"}
                            </span>
                          </td>
                          <td role="cell" className="am-price" data-label="Giá nhập" style={{ textAlign: "right" }}>
                            {Number(item.purchasePrice || 0) > 0
                              ? `${Math.round(item.purchasePrice).toLocaleString()} đ`
                              : "—"}
                          </td>
                          <td role="cell" className="am-row-actions">
                            <div className="am-actions-col">
                              <button
                                type="button"
                                className="am-icon-btn"
                                aria-label="Xem chi tiết"
                                title="Xem chi tiết"
                                onClick={() => setViewingItem(item)}
                              >
                                <Eye size={15} />
                                <span className="am-action-label" aria-hidden="true">Chi tiết</span>
                              </button>
                              <button
                                type="button"
                                className="am-icon-btn"
                                aria-label="Chỉnh sửa"
                                title="Chỉnh sửa"
                                onClick={() => handleOpenEdit(item)}
                              >
                                <Pencil size={15} />
                                <span className="am-action-label" aria-hidden="true">Chỉnh sửa</span>
                              </button>
                              <button
                                type="button"
                                className="am-icon-btn danger"
                                aria-label={qty > 0 ? "Không thể xóa phụ kiện còn tồn kho" : "Xóa phụ kiện"}
                                title={qty > 0 ? `Không thể xóa vì còn ${qty} ${item.unit || "cái"} trong kho` : "Xóa phụ kiện"}
                                onClick={() => setDeletingItem(item)}
                                disabled={qty > 0}
                                aria-disabled={qty > 0}
                              >
                                <Trash2 size={15} />
                                <span className="am-action-label" aria-hidden="true">Xóa</span>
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

                <nav className="am-page-nav" aria-label="Phân trang danh sách phụ kiện">
                  <button
                    type="button"
                    className="am-page-btn"
                    aria-label="Trang trước"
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
                        aria-label={`Trang ${p}`}
                        aria-current={page === p ? "page" : undefined}
                        onClick={() => setPage(p)}
                      >
                        {p}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="am-page-btn"
                    aria-label="Trang sau"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    <ChevronRight size={16} />
                  </button>
                </nav>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* MODAL: Thêm / Sửa Phụ Kiện */}
      {isFormOpen && (
        <div className="am-modal-overlay" onClick={() => !isSubmitting && setIsFormOpen(false)}>
          <div className="am-modal am-accessory-form-modal" role="dialog" aria-modal="true" aria-labelledby="am-form-title" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header">
              <div className="am-form-heading">
                <span className="am-form-heading-icon"><Package size={23} /></span>
                <div>
                  <h3 id="am-form-title" className="am-modal-title">
                    {editingItem ? "Chỉnh sửa phụ kiện" : "Thêm phụ kiện vào kho"}
                  </h3>
                  <p>Cập nhật thông tin, số lượng và giá phụ kiện.</p>
                </div>
              </div>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <form className="am-accessory-form" onSubmit={handleSubmitForm}>
              <div className="am-modal-body">
                {formError && (
                  <div className="am-form-error" role="alert">
                    <AlertTriangle size={15} />
                    <span>{formError}</span>
                  </div>
                )}

<section className="am-form-section">
<h4 className="am-form-section-title"><Tag size={16} /> Thông tin phụ kiện</h4>
<div className="am-form-grid ">
{/* Tên phụ kiện */}
                  <div className="am-form-group am-form-col-full">
                    <label className="am-label" htmlFor="am-name">
                      Tên phụ kiện <span className="req">*</span>
                    </label>
                    <input id="am-name"
                      type="text"
                      required
                      className="am-input"
                      placeholder="Ví dụ: Ghế đàn Piano tăng đơ, Khăn phủ phím đàn..."
                      value={formData.accessoryName}
                      onChange={(e) => setFormData({ ...formData, accessoryName: e.target.value })}
                    />
                  </div>
{/* Mã phụ kiện */}
                  <div className="am-form-group">
                    <label className="am-label" htmlFor="am-code">Mã định danh phụ kiện</label>
                    <input id="am-code"
                      type="text"
                      className="am-input"
                      placeholder="ACC-20261022-001 (hoặc để trống tự sinh)"
                      value={formData.accessoryCode}
                      onChange={(e) => setFormData({ ...formData, accessoryCode: e.target.value })}
                    />
                  </div>
{/* Thương hiệu */}
                  <div className="am-form-group">
                    <label className="am-label" htmlFor="am-brand">Thương hiệu</label>
                    <input id="am-brand"
                      type="text"
                      className="am-input"
                      placeholder="VD: YAMAHA, KAWAI, hoặc để trống..."
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                    />
                  </div>
                  <AccessoryFormSelect
                    id="am-category"
                    label="Phân loại phụ kiện"
                    value={formData.category}
                    options={CATEGORY_OPTIONS}
                    isMobile={isMobileForm}
                    onChange={(category) => setFormData((current) => ({ ...current, category }))}
                  />
                  <AccessoryFormSelect
                    id="am-unit"
                    label="Đơn vị tính"
                    value={formData.unit}
                    options={UNIT_OPTIONS}
                    isMobile={isMobileForm}
                    onChange={(unit) => setFormData((current) => ({ ...current, unit }))}
                  />
</div>
</section>
<section className="am-form-section">
<h4 className="am-form-section-title"><Boxes size={16} /> Tồn kho & giá</h4>
<div className="am-form-grid am-form-grid-prices">
{/* Số lượng tồn kho */}
                  <div className="am-form-group">
                    <label className="am-label" htmlFor="am-stock">
                      Số lượng tồn kho <span className="req">*</span>
                    </label>
                    <input id="am-stock"
                      type="number"
                      min="0"
                      required
                      className="am-input"
                      value={formData.stockQuantity}
                      onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                    />
                  </div>
{/* Giá nhập */}
                  <div className="am-form-group">
                    <label className="am-label" htmlFor="am-purchase-price">Đơn giá nhập (VNĐ)</label>
                    <input id="am-purchase-price"
                      type="number"
                      min="0"
                      step="1000"
                      className="am-input"
                      value={formData.purchasePrice}
                      onChange={(e) => setFormData({ ...formData, purchasePrice: e.target.value })}
                    />
                  </div>
</div>
</section>
<section className="am-form-section">
  <div className="am-form-section-heading">
    <h4 className="am-form-section-title" id="am-storage-label"><MapPin size={16} /> Vị trí lưu kho</h4>
    <span className="am-readonly-badge">Chỉ xem</span>
  </div>
  <div className="am-storage-value" role="group" aria-labelledby="am-storage-label">
    <MapPin size={20} aria-hidden="true" />
    <div>
      <strong>{formLocation ? accessoryZoneName(formLocation) : (formLocationId ? `Vị trí #${formLocationId}` : "Chưa xếp vị trí kho")}</strong>
    </div>
  </div>
  <p className="am-field-hint">Vị trí được ghi nhận từ hoạt động nhập kho hoặc điều chuyển.</p>
</section>
<section className="am-form-section">
{/* Ghi chú */}
                  <div className="am-form-group am-form-col-full">
                    <label className="am-label" htmlFor="am-notes">Ghi chú & Nguồn gốc nhập</label>
                    <textarea id="am-notes"
                      rows={2}
                      className="am-textarea"
                      placeholder="Ghi chú về xuất xứ, tình trạng, quy cách đóng gói..."
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    />
                  </div>
</section>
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
                    "Lưu thay đổi"
                  ) : (
                    "Thêm phụ kiện"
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
          <div className="am-modal" role="dialog" aria-modal="true" aria-labelledby="am-detail-title" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "36px", height: "36px", borderRadius: "8px", background: "#e0f2fe", color: "#0284c7", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Package size={20} />
                </div>
                <div>
                  <h3 id="am-detail-title" className="am-modal-title">{viewingItem.accessoryName}</h3>
                  <span className="am-code-badge" style={{ marginTop: "4px" }}>
                    {viewingItem.accessoryCode}
                  </span>
                </div>
              </div>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                aria-label="Đóng chi tiết phụ kiện"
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

                <div className="am-detail-item">
                  <div className="am-detail-lbl">Thương hiệu</div>
                  <div className="am-detail-val">
                    {viewingItem.brand && viewingItem.brand.trim() && viewingItem.brand !== "—"
                      ? viewingItem.brand
                      : "—"}
                  </div>
                </div>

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
                      return l ? accessoryZoneName(l) : "Chưa có vị trí";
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
          <div className="am-modal" style={{ maxWidth: "440px" }} role="dialog" aria-modal="true" aria-labelledby="am-delete-title" onClick={(e) => e.stopPropagation()}>
            <div className="am-modal-header" style={{ background: "#fef2f2" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "#b91c1c", fontWeight: 700 }}>
                <AlertTriangle size={20} />
                <span id="am-delete-title">Xác nhận xóa phụ kiện</span>
              </div>
              <button
                type="button"
                className="am-btn am-btn-ghost"
                aria-label="Đóng xác nhận xóa"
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

