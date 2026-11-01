import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  brandService,
  instrumentModelService,
  instrumentTypeService,
} from "../../api/masterDataService";
import { apiErrorMessage } from "../../api/apiError";
import { getCurrentUser } from "../../api/authStorage";
import instrumentService from "../../api/instrumentService";
import modal from "../../services/modalService";
import Sidebar from "../../components/sidebar/Sidebar";
import { Header } from "../../components/header/Header";
import {
  Database,
  Plus,
  Music,
  CheckCircle2,
  TableProperties,
  Shapes,
  Building2,
  Ruler,
  Search,
  X,
  RefreshCw,
  Check,
  Save,
  Trash2,
  Edit3,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  Package,
  Layers,
  ChevronRight,
  ChevronLeft,
  Boxes,
  Info
} from "lucide-react";
import "./PersonnelManagement.css"; 
import "./InstrumentManagement.css"; 
import "./MasterData.css"; 

export default function MasterData() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = user?.role?.trim().toUpperCase();

  // Role validation
  useEffect(() => {
    if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) {
      if (role === "ADMIN") {
        navigate("/personnel-management", { replace: true });
      } else if (["STAFF", "WAREHOUSE_STAFF"].includes(role)) {
        navigate("/staff/inventory-stocktake", { replace: true });
      } else if (role === "REPAIR_TECHNICIAN") {
        navigate("/staff/repair-tasks", { replace: true });
      } else if (["SALE_STAFF", "SALE"].includes(role)) {
        navigate("/outbound-orders?tab=handovers", { replace: true });
      } else if (role === "ACCOUNTANT") {
        navigate("/accounting", { replace: true });
      } else {
        navigate("/login", { replace: true });
      }
    }
  }, [role, navigate]);

  // Master data states
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [instruments, setInstruments] = useState([]);
  
  // Filter & Search states
  const [activeTab, setActiveTab] = useState("types"); // 'types' | 'brands' | 'models'
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  
  // UI states
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState("type"); // 'type' | 'brand' | 'model'
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({ name: "", description: "", brandId: "", instrumentTypeId: "" });
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [duplicateError, setDuplicateError] = useState("");
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message, type = "success", title = "") => {
    setToast({
      message,
      type,
      title: title || (type === "success" ? "Thành công" : "Thông báo"),
      id: Date.now(),
    });
  };

  // Fetch Master Data
  const loadData = async () => {
    setIsLoading(true);
    setError("");
    try {
      const [typeResult, brandResult, modelResult, instrumentResult] = await Promise.all([
        instrumentTypeService.getAll(),
        brandService.getAll(),
        instrumentModelService.getAll(),
        instrumentService.getEveryItem(),
      ]);
      setTypes(typeResult || []);
      setBrands(brandResult || []);
      setModels(modelResult || []);
      setInstruments(instrumentResult || []);
    } catch (cause) {
      setError(apiErrorMessage(cause));
      showToast(apiErrorMessage(cause), "error", "Lỗi tải dữ liệu");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) return;
    loadData();
  }, [role]);

  // Reset pagination when switching tabs or changing filters
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, brandFilter, typeFilter, activeTab]);

  const resetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setBrandFilter("");
    setTypeFilter("");
  };

  const hasActiveFilters = Boolean(search || statusFilter || brandFilter || typeFilter);

  // Modal open / close
  const openModalWith = (type, item = null) => {
    setError("");
    setDuplicateError("");
    setModalType(type);
    setEditingItem(item);
    setForm({
      name: item?.typeName || item?.brandName || item?.modelName || "",
      description: item?.description || "",
      brandId: item?.brandId || "",
      instrumentTypeId: item?.instrumentTypeId || "",
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setError("");
    setDuplicateError("");
  };

  // Check the latest database state while the user is editing.
  useEffect(() => {
    if (!isModalOpen) return undefined;

    const inputName = form.name.trim();
    if (!inputName || (modalType === "model" && !form.brandId)) {
      setDuplicateError("");
      setIsCheckingDuplicate(false);
      return undefined;
    }

    let cancelled = false;
    setIsCheckingDuplicate(true);
    const timer = setTimeout(async () => {
      try {
        const service = modalType === "type"
          ? instrumentTypeService
          : modalType === "brand"
          ? brandService
          : instrumentModelService;
        const latestItems = (await service.getAll()) || [];
        if (cancelled) return;

        const normalizedName = inputName.toLocaleLowerCase("vi-VN");
        const duplicate = latestItems.some((item) => {
          const itemName = item.typeName || item.brandName || item.modelName || "";
          const isSameItem = modalType === "type"
            ? item.instrumentTypeId === editingItem?.instrumentTypeId
            : modalType === "brand"
            ? item.brandId === editingItem?.brandId
            : item.modelId === editingItem?.modelId;
          const isSameBrand = modalType !== "model" || Number(item.brandId) === Number(form.brandId);
          return !isSameItem && isSameBrand && itemName.trim().toLocaleLowerCase("vi-VN") === normalizedName;
        });

        setDuplicateError(
          duplicate
            ? modalType === "type"
              ? "Tên loại nhạc cụ đã tồn tại trong hệ thống."
              : modalType === "brand"
              ? "Tên thương hiệu đã tồn tại trong hệ thống."
              : "Tên model đã tồn tại trong thương hiệu đã chọn."
            : ""
        );
      } catch {
        if (!cancelled) setDuplicateError("");
      } finally {
        if (!cancelled) setIsCheckingDuplicate(false);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isModalOpen, modalType, form.name, form.brandId, editingItem]);

  // Helper check for linked inventory
  const checkLinkedInventory = (type, item) => {
    if (!item) return false;
    if (type === "type") {
      return instruments.some((i) => i.instrumentTypeId === item.instrumentTypeId);
    } else if (type === "brand") {
      return instruments.some((i) => models.find((m) => m.modelId === i.modelId)?.brandId === item.brandId);
    } else if (type === "model") {
      return instruments.some((i) => i.modelId === item.modelId);
    }
    return false;
  };

  const getLinkedInventoryCount = (type, item) => {
    if (!item) return 0;
    if (type === "type") {
      return instruments.filter((i) => i.instrumentTypeId === item.instrumentTypeId).length;
    } else if (type === "brand") {
      return instruments.filter((i) => models.find((m) => m.modelId === i.modelId)?.brandId === item.brandId).length;
    } else if (type === "model") {
      return instruments.filter((i) => i.modelId === item.modelId).length;
    }
    return 0;
  };

  // Toggle active status (activate / deactivate)
  const handleToggleActive = async (itemToToggle = editingItem, targetType = modalType) => {
    if (!itemToToggle) return;
    const isCurrentlyActive = itemToToggle.isActive !== false;
    const actionText = isCurrentlyActive ? "NGỪNG HOẠT ĐỘNG" : "KÍCH HOẠT";
    const typeLabel = targetType === "type" ? "phân loại nhạc cụ" : targetType === "brand" ? "thương hiệu" : "dòng model";

    if (isCurrentlyActive && checkLinkedInventory(targetType, itemToToggle)) {
      await modal.alert(
        `Không thể xóa hoặc ngừng hoạt động ${typeLabel} này vì đang có ${getLinkedInventoryCount(targetType, itemToToggle)} đàn tồn kho liên kết.`,
        "Cảnh báo ràng buộc tồn kho",
        { variant: "warning" }
      );
      return;
    }

    const confirmed = await modal.confirm({
      title: "Xác nhận thay đổi trạng thái",
      message: `Bạn có chắc chắn muốn chuyển ${typeLabel} "${itemToToggle.typeName || itemToToggle.brandName || itemToToggle.modelName}" sang trạng thái ${actionText}?`,
      variant: isCurrentlyActive ? "danger" : "primary",
      confirmText: `Xác nhận ${actionText}`,
      cancelText: "Hủy bỏ"
    });
    if (!confirmed) return;

    setIsSaving(true);
    setError("");
    try {
      if (targetType === "type") {
        if (isCurrentlyActive) {
          await instrumentTypeService.remove(itemToToggle.instrumentTypeId);
        } else {
          await instrumentTypeService.update(itemToToggle.instrumentTypeId, {
            typeName: itemToToggle.typeName,
            description: itemToToggle.description,
            isActive: true,
          });
        }
      } else if (targetType === "brand") {
        if (isCurrentlyActive) {
          await brandService.remove(itemToToggle.brandId);
        } else {
          await brandService.update(itemToToggle.brandId, {
            brandName: itemToToggle.brandName,
            description: itemToToggle.description,
            isActive: true,
          });
        }
      } else {
        if (isCurrentlyActive) {
          await instrumentModelService.remove(itemToToggle.modelId);
        } else {
          await instrumentModelService.update(itemToToggle.modelId, {
            modelName: itemToToggle.modelName,
            brandId: itemToToggle.brandId,
            instrumentTypeId: itemToToggle.instrumentTypeId,
            description: itemToToggle.description,
            isActive: true,
          });
        }
      }

      await loadData();
      setIsSaving(false);
      if (isModalOpen) closeModal();
      showToast(`Đã chuyển trạng thái ${typeLabel} thành công!`, "success");
    } catch (cause) {
      const msg = apiErrorMessage(cause, "Không thể chuyển trạng thái dữ liệu.");
      setError(msg);
      showToast(msg, "error");
      setIsSaving(false);
    }
  };

  // Save Master Data (Create or Update)
  const saveMasterData = async () => {
    if (isCheckingDuplicate || duplicateError) return;
    setIsSaving(true);
    setError("");
    try {
      const inputName = form.name.trim();
      if (!inputName) throw new Error("Vui lòng nhập tên dữ liệu.");

      if (modalType === "type") {
        const nameExists = types.find(
          (t) => t.typeName.toLowerCase() === inputName.toLowerCase() && t.instrumentTypeId !== editingItem?.instrumentTypeId
        );
        if (nameExists) throw new Error("Tên phân loại đã tồn tại.");

        const payload = { typeName: inputName, description: form.description };
        if (editingItem) {
          await instrumentTypeService.update(editingItem.instrumentTypeId, { ...payload, isActive: editingItem.isActive });
        } else {
          await instrumentTypeService.create(payload);
        }
      } else if (modalType === "brand") {
        const nameExists = brands.find(
          (b) => b.brandName.toLowerCase() === inputName.toLowerCase() && b.brandId !== editingItem?.brandId
        );
        if (nameExists) throw new Error("Tên thương hiệu đã tồn tại.");

        const payload = { brandName: inputName, description: form.description };
        if (editingItem) {
          await brandService.update(editingItem.brandId, { ...payload, isActive: editingItem.isActive });
        } else {
          await brandService.create(payload);
        }
      } else {
        const nameExists = models.find(
          (m) => m.modelName.toLowerCase() === inputName.toLowerCase()
            && Number(m.brandId) === Number(form.brandId)
            && m.modelId !== editingItem?.modelId
        );
        if (nameExists) throw new Error("Tên dòng model đã tồn tại.");

        if (!form.brandId || !form.instrumentTypeId) {
          throw new Error("Vui lòng chọn đầy đủ Thương hiệu và Phân loại nhạc cụ.");
        }
        const payload = {
          modelName: inputName,
          brandId: Number(form.brandId),
          instrumentTypeId: Number(form.instrumentTypeId),
          description: form.description,
        };
        if (editingItem) {
          await instrumentModelService.update(editingItem.modelId, { ...payload, isActive: editingItem.isActive });
        } else {
          await instrumentModelService.create(payload);
        }
      }

      await loadData();
      setIsSaving(false);
      setIsSaved(true);
      showToast(
        editingItem ? "Cập nhật danh mục thành công!" : "Tạo mới danh mục thành công!",
        "success"
      );
      setTimeout(() => {
        setIsSaved(false);
        closeModal();
      }, 500);
    } catch (cause) {
      const msg = apiErrorMessage(cause, "Không thể lưu dữ liệu.");
      setError(msg);
      setIsSaving(false);
    }
  };

  // KPI Metrics Calculation
  const activeTypesCount = useMemo(() => types.filter((t) => t.isActive !== false).length, [types]);
  const activeBrandsCount = useMemo(() => brands.filter((b) => b.isActive !== false).length, [brands]);
  const activeModelsCount = useMemo(() => models.filter((m) => m.isActive !== false).length, [models]);

  // Filtered Lists
  const filteredTypes = useMemo(() => {
    return types.filter((t) => {
      const matchesStatus = !statusFilter || (statusFilter === "active" ? t.isActive !== false : t.isActive === false);
      const matchesSearch = !search || [t.typeName, t.description].some((v) => v?.toLowerCase().includes(search.toLowerCase().trim()));
      return matchesStatus && matchesSearch;
    });
  }, [types, statusFilter, search]);

  const filteredBrands = useMemo(() => {
    return brands.filter((b) => {
      const matchesStatus = !statusFilter || (statusFilter === "active" ? b.isActive !== false : b.isActive === false);
      const matchesSearch = !search || [b.brandName, b.description].some((v) => v?.toLowerCase().includes(search.toLowerCase().trim()));
      return matchesStatus && matchesSearch;
    });
  }, [brands, statusFilter, search]);

  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      const matchesStatus = !statusFilter || (statusFilter === "active" ? m.isActive !== false : m.isActive === false);
      const matchesBrand = !brandFilter || m.brandId === Number(brandFilter);
      const matchesType = !typeFilter || m.instrumentTypeId === Number(typeFilter);
      const matchesSearch = !search || [m.modelName, m.description].some((v) => v?.toLowerCase().includes(search.toLowerCase().trim()));
      return matchesStatus && matchesBrand && matchesType && matchesSearch;
    });
  }, [models, statusFilter, brandFilter, typeFilter, search]);

  // Pagination Slice
  const currentTotal = activeTab === "types" ? filteredTypes.length : activeTab === "brands" ? filteredBrands.length : filteredModels.length;
  const paginatedTypes = useMemo(() => filteredTypes.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage), [filteredTypes, currentPage]);
  const paginatedBrands = useMemo(() => filteredBrands.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage), [filteredBrands, currentPage]);
  const paginatedModels = useMemo(() => filteredModels.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage), [filteredModels, currentPage]);

  const totalPages = Math.ceil(currentTotal / itemsPerPage) || 1;
  const startItem = currentTotal === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, currentTotal);

  if (role && !["BUSINESS_OWNER", "OWNER"].includes(role)) {
    return null;
  }

  return (
    <div className="personnel-layout master-data-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="md-content">
          {/* TOAST FEEDBACK NOTIFICATION */}
          {toast && (
            <div className={`md-alert md-alert-${toast.type === "success" ? "warning" : "danger"}`} style={{ 
              backgroundColor: toast.type === "success" ? "#ecfdf5" : "#fef2f2",
              borderColor: toast.type === "success" ? "#a7f3d0" : "#fecaca",
              color: toast.type === "success" ? "#065f46" : "#991b1b",
              boxShadow: "0 4px 12px rgba(0,0,0,0.06)"
            }}>
              {toast.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <div style={{ flex: 1 }}>
                <strong>{toast.title}: </strong>
                <span>{toast.message}</span>
              </div>
              <button 
                type="button" 
                onClick={() => setToast(null)} 
                style={{ background: "transparent", border: "none", cursor: "pointer", color: "inherit", padding: 0 }}
              >
                <X size={16} />
              </button>
            </div>
          )}

          {/* 1. PAGE TITLE & ACTION HEADER GROUP */}
          <div className="md-header">
            <div className="md-title-wrapper">
              <div className="md-title-mark" />
              <div className="md-title-content">
                <h1>Quản Lý Danh Mục Nhạc Cụ & Model</h1>
              </div>
            </div>

            <div className="md-header-actions">
              <button
                type="button"
                className="md-btn md-btn-primary"
                onClick={() => openModalWith(activeTab === "types" ? "type" : activeTab === "brands" ? "brand" : "model")}
              >
                <Plus size={16} />
                <span>
                  {activeTab === "types" ? "Thêm Loại Nhạc Cụ" : activeTab === "brands" ? "Thêm Thương Hiệu" : "Thêm Dòng Model"}
                </span>
              </button>
            </div>
          </div>

          {/* 2. TOP METRIC SUMMARY CARDS */}
          <div className="md-kpi-grid">
            <div 
              className={`md-kpi-card md-kpi-purple ${activeTab === "types" ? "is-active" : ""}`}
              onClick={() => { setActiveTab("types"); resetFilters(); }}
              title="Nhấn để xem danh sách Phân loại nhạc cụ"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">PHÂN LOẠI NHẠC CỤ</span>
                <div className="md-kpi-value">{types.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: "#10b981", fontWeight: 600 }}>{activeTypesCount} hoạt động</span>
                  <span>•</span>
                  <span>{types.length - activeTypesCount} tạm ngưng</span>
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Music size={22} />
              </div>
            </div>

            <div 
              className={`md-kpi-card md-kpi-blue ${activeTab === "brands" ? "is-active" : ""}`}
              onClick={() => { setActiveTab("brands"); resetFilters(); }}
              title="Nhấn để xem danh sách Thương hiệu"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">THƯƠNG HIỆU</span>
                <div className="md-kpi-value">{brands.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: "#10b981", fontWeight: 600 }}>{activeBrandsCount} hoạt động</span>
                  <span>•</span>
                  <span>{brands.length - activeBrandsCount} tạm ngưng</span>
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Building2 size={22} />
              </div>
            </div>

            <div 
              className={`md-kpi-card md-kpi-amber ${activeTab === "models" ? "is-active" : ""}`}
              onClick={() => { setActiveTab("models"); resetFilters(); }}
              title="Nhấn để xem danh sách Dòng Model"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">DÒNG MODEL</span>
                <div className="md-kpi-value">{models.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: "#10b981", fontWeight: 600 }}>{activeModelsCount} hoạt động</span>
                  <span>•</span>
                  <span>{models.length - activeModelsCount} tạm ngưng</span>
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Layers size={22} />
              </div>
            </div>

            <div 
              className="md-kpi-card md-kpi-emerald"
              onClick={() => navigate("/warehouse-management/instruments")}
              title="Nhấn để chuyển đến trang Quản lý tồn kho Nhạc cụ"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">TỒN KHO LIÊN KẾT</span>
                <div className="md-kpi-value">{instruments.length} <small style={{ fontSize: "14px", fontWeight: 500, color: "#64748b" }}>cây</small></div>
                <div className="md-kpi-subtext">
                  <span>Xem chi tiết danh sách kho</span>
                  <ExternalLink size={12} />
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Boxes size={22} />
              </div>
            </div>
          </div>

          {/* 3. CATEGORY SEGMENTED TABS */}
          <div className="md-tabs-container">
            <button
              type="button"
              onClick={() => { setActiveTab("types"); resetFilters(); }}
              className={`md-tab-button ${activeTab === "types" ? "active" : ""}`}
            >
              <Shapes size={16} />
              <span>Phân Loại Nhạc Cụ</span>
              <span className="md-tab-badge">{types.length}</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab("brands"); resetFilters(); }}
              className={`md-tab-button ${activeTab === "brands" ? "active" : ""}`}
            >
              <Building2 size={16} />
              <span>Thương Hiệu</span>
              <span className="md-tab-badge">{brands.length}</span>
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab("models"); resetFilters(); }}
              className={`md-tab-button ${activeTab === "models" ? "active" : ""}`}
            >
              <Ruler size={16} />
              <span>Dòng Model</span>
              <span className="md-tab-badge">{models.length}</span>
            </button>
          </div>

          {/* 4. MAIN DATA TABLE CARD */}
          <div className="md-table-card">
            {/* TOOLBAR & SEARCH SECTION */}
            <div className="md-toolbar">
              <div className="md-toolbar-row">
                <div className="md-search-box">
                  <Search className="md-search-icon" size={16} />
                  <input
                    type="text"
                    className="md-search-input"
                    placeholder={
                      activeTab === "types"
                        ? "Tìm kiếm tên loại nhạc cụ, mô tả..."
                        : activeTab === "brands"
                        ? "Tìm kiếm tên thương hiệu, xuất xứ..."
                        : "Tìm kiếm tên dòng model (U3H, LP380, Grand...)..."
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button type="button" className="md-search-clear" onClick={() => setSearch("")} title="Xóa tìm kiếm">
                      <X size={14} />
                    </button>
                  )}
                </div>

                <select
                  className="md-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="active">Đang hoạt động</option>
                  <option value="inactive">Tạm ngưng</option>
                </select>

                {activeTab === "models" && (
                  <>
                    <select
                      className="md-select"
                      value={brandFilter}
                      onChange={(e) => setBrandFilter(e.target.value)}
                    >
                      <option value="">Tất cả Thương hiệu</option>
                      {brands.map((b) => (
                        <option key={b.brandId} value={b.brandId}>
                          {b.brandName}
                        </option>
                      ))}
                    </select>

                    <select
                      className="md-select"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                    >
                      <option value="">Tất cả Phân loại</option>
                      {types.map((t) => (
                        <option key={t.instrumentTypeId} value={t.instrumentTypeId}>
                          {t.typeName}
                        </option>
                      ))}
                    </select>
                  </>
                )}

                {hasActiveFilters && (
                  <button type="button" className="md-btn-reset" onClick={resetFilters} title="Khôi phục bộ lọc">
                    <RotateCcw size={13} />
                    <span>Xóa bộ lọc</span>
                  </button>
                )}
              </div>

              <div className="md-filter-summary">
                <span>
                  Tìm thấy <strong>{currentTotal}</strong> bản ghi {hasActiveFilters && "(đã áp dụng bộ lọc)"}
                </span>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  Trang {currentPage} / {totalPages}
                </span>
              </div>
            </div>

            {/* TAB CONTENT: PHÂN LOẠI NHẠC CỤ */}
            {activeTab === "types" && (
              <div className="md-table-responsive">
                <table className="md-table">
                  <thead>
                    <tr>
                      <th className="text-center" style={{ width: "80px" }}>STT / ID</th>
                      <th>TÊN LOẠI NHẠC CỤ</th>
                      <th>MÔ TẢ / GHI CHÚ</th>
                      <th className="text-center" style={{ width: "160px" }}>TỒN KHO LIÊN KẾT</th>
                      <th className="text-center" style={{ width: "160px" }}>TRẠNG THÁI</th>
                      <th className="text-center" style={{ width: "120px" }}>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTypes.length === 0 ? (
                      <tr>
                        <td colSpan="6">
                          <div className="md-empty-state">
                            <div className="md-empty-icon">
                              <Music size={28} />
                            </div>
                            <h4 className="md-empty-title">Không tìm thấy phân loại nhạc cụ</h4>
                            <p className="md-empty-desc">
                              {hasActiveFilters
                                ? "Không có phân loại nào phù hợp với điều kiện tìm kiếm hoặc bộ lọc hiện tại."
                                : "Chưa có phân loại nhạc cụ nào trong cơ sở dữ liệu. Nhấn nút bên dưới để tạo mới."}
                            </p>
                            {hasActiveFilters ? (
                              <button type="button" className="md-btn md-btn-outline" onClick={resetFilters}>
                                <RotateCcw size={14} /> Xóa bộ lọc
                              </button>
                            ) : (
                              <button type="button" className="md-btn md-btn-primary" onClick={() => openModalWith("type")}>
                                <Plus size={14} /> Thêm Phân Loại Ngay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedTypes.map((type, idx) => {
                        const linkedCount = instruments.filter((item) => item.instrumentTypeId === type.instrumentTypeId).length;
                        const isActive = type.isActive !== false;
                        return (
                          <tr key={type.instrumentTypeId}>
                            <td className="text-center">
                              <span className="md-id-pill">#{type.instrumentTypeId}</span>
                            </td>
                            <td>
                              <div className="md-title-cell">
                                <div className="md-cell-icon purple">
                                  <Music size={16} />
                                </div>
                                <div className="md-title-cell-text">
                                  <strong>{type.typeName}</strong>
                                  <span>Mã phân loại: T-{type.instrumentTypeId}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ color: type.description ? "#334155" : "#94a3b8" }}>
                                {type.description || "Chưa có mô tả"}
                              </span>
                            </td>
                            <td className="text-center">
                              {linkedCount > 0 ? (
                                <button
                                  type="button"
                                  className="md-inventory-pill has-items"
                                  onClick={() => navigate("/warehouse-management/instruments", { state: { filterTypeId: type.instrumentTypeId } })}
                                  title={`Xem ${linkedCount} cây đàn thuộc phân loại này trong kho`}
                                >
                                  <Package size={13} />
                                  <span>{linkedCount} cây đàn</span>
                                  <ExternalLink size={11} />
                                </button>
                              ) : (
                                <span className="md-inventory-pill is-empty">0 cây</span>
                              )}
                            </td>
                            <td className="text-center">
                              <span className={`md-status-badge ${isActive ? "md-status-active" : "md-status-inactive"}`}>
                                <span className="md-status-dot" />
                                {isActive ? "Đang hoạt động" : "Tạm ngưng"}
                              </span>
                            </td>
                            <td className="text-center">
                              <div className="md-actions-group">
                                <button
                                  type="button"
                                  className="md-action-btn edit"
                                  onClick={() => openModalWith("type", type)}
                                  title="Chỉnh sửa thông tin phân loại"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={`md-action-btn ${isActive ? "toggle-inactive" : "toggle-active"}`}
                                  onClick={() => handleToggleActive(type, "type")}
                                  title={isActive ? "Ngừng hoạt động / Xóa" : "Kích hoạt lại"}
                                >
                                  {isActive ? <Trash2 size={15} /> : <Check size={15} />}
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
            )}

            {/* TAB CONTENT: THƯƠNG HIỆU */}
            {activeTab === "brands" && (
              <div className="md-table-responsive">
                <table className="md-table">
                  <thead>
                    <tr>
                      <th className="text-center" style={{ width: "80px" }}>STT / ID</th>
                      <th>TÊN THƯƠNG HIỆU</th>
                      <th>MÔ TẢ / GHI CHÚ</th>
                      <th className="text-center" style={{ width: "150px" }}>MODEL ĐÃ CÓ</th>
                      <th className="text-center" style={{ width: "160px" }}>TỒN KHO LIÊN KẾT</th>
                      <th className="text-center" style={{ width: "160px" }}>TRẠNG THÁI</th>
                      <th className="text-center" style={{ width: "120px" }}>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedBrands.length === 0 ? (
                      <tr>
                        <td colSpan="7">
                          <div className="md-empty-state">
                            <div className="md-empty-icon">
                              <Building2 size={28} />
                            </div>
                            <h4 className="md-empty-title">Không tìm thấy thương hiệu</h4>
                            <p className="md-empty-desc">
                              {hasActiveFilters
                                ? "Không có thương hiệu nào khớp với từ khóa tìm kiếm hoặc bộ lọc trạng thái."
                                : "Chưa có thương hiệu nào trong hệ thống. Nhấn nút bên dưới để tạo mới."}
                            </p>
                            {hasActiveFilters ? (
                              <button type="button" className="md-btn md-btn-outline" onClick={resetFilters}>
                                <RotateCcw size={14} /> Xóa bộ lọc
                              </button>
                            ) : (
                              <button type="button" className="md-btn md-btn-primary" onClick={() => openModalWith("brand")}>
                                <Plus size={14} /> Thêm Thương Hiệu Ngay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedBrands.map((brand) => {
                        const brandModels = models.filter((m) => m.brandId === brand.brandId);
                        const linkedCount = instruments.filter((item) => brandModels.some((m) => m.modelId === item.modelId)).length;
                        const isActive = brand.isActive !== false;
                        return (
                          <tr key={brand.brandId}>
                            <td className="text-center">
                              <span className="md-id-pill">#{brand.brandId}</span>
                            </td>
                            <td>
                              <div className="md-title-cell">
                                <div className="md-cell-icon blue">
                                  <Building2 size={16} />
                                </div>
                                <div className="md-title-cell-text">
                                  <strong>{brand.brandName}</strong>
                                  <span>Mã hãng: B-{brand.brandId}</span>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ color: brand.description ? "#334155" : "#94a3b8" }}>
                                {brand.description || "Chưa có thông tin mô tả"}
                              </span>
                            </td>
                            <td className="text-center">
                              <span className="md-tag md-tag-brand" style={{ cursor: "default" }}>
                                {brandModels.length} models
                              </span>
                            </td>
                            <td className="text-center">
                              {linkedCount > 0 ? (
                                <button
                                  type="button"
                                  className="md-inventory-pill has-items"
                                  onClick={() => navigate("/warehouse-management/instruments", { state: { filterBrandId: brand.brandId } })}
                                  title={`Xem ${linkedCount} cây đàn của hãng ${brand.brandName} trong kho`}
                                >
                                  <Package size={13} />
                                  <span>{linkedCount} cây đàn</span>
                                  <ExternalLink size={11} />
                                </button>
                              ) : (
                                <span className="md-inventory-pill is-empty">0 cây</span>
                              )}
                            </td>
                            <td className="text-center">
                              <span className={`md-status-badge ${isActive ? "md-status-active" : "md-status-inactive"}`}>
                                <span className="md-status-dot" />
                                {isActive ? "Đang hoạt động" : "Tạm ngưng"}
                              </span>
                            </td>
                            <td className="text-center">
                              <div className="md-actions-group">
                                <button
                                  type="button"
                                  className="md-action-btn edit"
                                  onClick={() => openModalWith("brand", brand)}
                                  title="Chỉnh sửa thông tin thương hiệu"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={`md-action-btn ${isActive ? "toggle-inactive" : "toggle-active"}`}
                                  onClick={() => handleToggleActive(brand, "brand")}
                                  title={isActive ? "Ngừng hoạt động / Xóa" : "Kích hoạt lại"}
                                >
                                  {isActive ? <Trash2 size={15} /> : <Check size={15} />}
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
            )}

            {/* TAB CONTENT: DÒNG MODEL */}
            {activeTab === "models" && (
              <div className="md-table-responsive">
                <table className="md-table">
                  <thead>
                    <tr>
                      <th className="text-center" style={{ width: "80px" }}>STT / ID</th>
                      <th>TÊN MODEL</th>
                      <th>HÃNG SẢN XUẤT</th>
                      <th>PHÂN LOẠI NHẠC CỤ</th>
                      <th>MÔ TẢ / THÔNG SỐ</th>
                      <th className="text-center" style={{ width: "160px" }}>TỒN KHO LIÊN KẾT</th>
                      <th className="text-center" style={{ width: "160px" }}>TRẠNG THÁI</th>
                      <th className="text-center" style={{ width: "120px" }}>THAO TÁC</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedModels.length === 0 ? (
                      <tr>
                        <td colSpan="8">
                          <div className="md-empty-state">
                            <div className="md-empty-icon">
                              <Layers size={28} />
                            </div>
                            <h4 className="md-empty-title">Không tìm thấy dòng model</h4>
                            <p className="md-empty-desc">
                              {hasActiveFilters
                                ? "Không có dòng model nào thỏa mãn bộ lọc hiện tại. Thử xóa bớt điều kiện lọc."
                                : "Chưa có dòng model nào được đăng ký trong hệ thống. Nhấn nút bên dưới để tạo mới."}
                            </p>
                            {hasActiveFilters ? (
                              <button type="button" className="md-btn md-btn-outline" onClick={resetFilters}>
                                <RotateCcw size={14} /> Xóa bộ lọc
                              </button>
                            ) : (
                              <button type="button" className="md-btn md-btn-primary" onClick={() => openModalWith("model")}>
                                <Plus size={14} /> Thêm Dòng Model Ngay
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedModels.map((model) => {
                        const brandObj = brands.find((b) => b.brandId === model.brandId);
                        const typeObj = types.find((t) => t.instrumentTypeId === model.instrumentTypeId);
                        const linkedCount = instruments.filter((item) => item.modelId === model.modelId).length;
                        const isActive = model.isActive !== false;
                        return (
                          <tr key={model.modelId}>
                            <td className="text-center">
                              <span className="md-id-pill">#{model.modelId}</span>
                            </td>
                            <td>
                              <div className="md-title-cell">
                                <div className="md-cell-icon amber">
                                  <Layers size={16} />
                                </div>
                                <div className="md-title-cell-text">
                                  <strong>{model.modelName}</strong>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="md-tag md-tag-brand">
                                <Building2 size={12} />
                                {brandObj?.brandName || "Chưa gán"}
                              </span>
                            </td>
                            <td>
                              <span className="md-tag md-tag-type">
                                <Music size={12} />
                                {typeObj?.typeName || "Chưa gán"}
                              </span>
                            </td>
                            <td>
                              <span style={{ color: model.description ? "#334155" : "#94a3b8" }}>
                                {model.description || "—"}
                              </span>
                            </td>
                            <td className="text-center">
                              {linkedCount > 0 ? (
                                <button
                                  type="button"
                                  className="md-inventory-pill has-items"
                                  onClick={() => navigate("/warehouse-management/instruments", { state: { filterModelId: model.modelId } })}
                                  title={`Xem ${linkedCount} cây đàn model ${model.modelName} trong kho`}
                                >
                                  <Package size={13} />
                                  <span>{linkedCount} cây đàn</span>
                                  <ExternalLink size={11} />
                                </button>
                              ) : (
                                <span className="md-inventory-pill is-empty">0 cây</span>
                              )}
                            </td>
                            <td className="text-center">
                              <span className={`md-status-badge ${isActive ? "md-status-active" : "md-status-inactive"}`}>
                                <span className="md-status-dot" />
                                {isActive ? "Đang hoạt động" : "Tạm ngưng"}
                              </span>
                            </td>
                            <td className="text-center">
                              <div className="md-actions-group">
                                <button
                                  type="button"
                                  className="md-action-btn edit"
                                  onClick={() => openModalWith("model", model)}
                                  title="Chỉnh sửa thông tin model"
                                >
                                  <Edit3 size={15} />
                                </button>
                                <button
                                  type="button"
                                  className={`md-action-btn ${isActive ? "toggle-inactive" : "toggle-active"}`}
                                  onClick={() => handleToggleActive(model, "model")}
                                  title={isActive ? "Ngừng hoạt động / Xóa" : "Kích hoạt lại"}
                                >
                                  {isActive ? <Trash2 size={15} /> : <Check size={15} />}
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
            )}

            {/* 5. PAGINATION SECTION */}
            {currentTotal > 0 && (
              <div className="md-pagination">
                <div className="md-pagination-info">
                  Đang hiển thị <strong>{startItem}</strong> - <strong>{endItem}</strong> trên tổng số <strong>{currentTotal}</strong> danh mục
                </div>
                <div className="md-pagination-controls">
                  <button
                    type="button"
                    className="md-page-btn"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    title="Trang trước"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  {Array.from({ length: totalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === totalPages || Math.abs(p - currentPage) <= 1)
                    .map((p, idx, arr) => {
                      const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                      return (
                        <span key={p} style={{ display: "inline-flex", alignItems: "center" }}>
                          {showEllipsis && <span style={{ padding: "0 4px", color: "#94a3b8" }}>...</span>}
                          <button
                            type="button"
                            className={`md-page-btn ${currentPage === p ? "active" : ""}`}
                            onClick={() => setCurrentPage(p)}
                          >
                            {p}
                          </button>
                        </span>
                      );
                    })}

                  <button
                    type="button"
                    className="md-page-btn"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    title="Trang kế tiếp"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 6. CREATE / EDIT MODAL DIALOG */}
      {isModalOpen && (
        <div className="md-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) closeModal(); }}>
          <div className="md-modal-container" role="dialog" aria-modal="true">
            {/* MODAL HEADER */}
            <div className="md-modal-header">
              <div className="md-modal-title-wrapper">
                <div className={`md-modal-icon-badge ${modalType === "type" ? "purple" : modalType === "brand" ? "blue" : "amber"}`}>
                  {modalType === "type" ? <Shapes size={20} /> : modalType === "brand" ? <Building2 size={20} /> : <Layers size={20} />}
                </div>
                <div className="md-modal-title-text">
                  <h3>
                    {editingItem
                      ? `Chỉnh Sửa ${modalType === "type" ? "Phân Loại" : modalType === "brand" ? "Thương Hiệu" : "Dòng Model"}`
                      : `Thêm Mới ${modalType === "type" ? "Phân Loại Nhạc Cụ" : modalType === "brand" ? "Thương Hiệu" : "Dòng Model"}`}
                  </h3>
                  <p>
                    {editingItem
                      ? "Cập nhật thông tin chi tiết của danh mục trong hệ thống"
                      : "Điền các trường thông tin cần thiết để đăng ký danh mục mới"}
                  </p>
                </div>
              </div>
              <button type="button" onClick={closeModal} className="md-modal-close" title="Đóng cửa sổ">
                <X size={18} />
              </button>
            </div>

            {/* MODAL BODY */}
            <div className="md-modal-body">
              {error && (
                <div className="md-alert md-alert-danger">
                  <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Lỗi thao tác:</strong> {error}
                  </div>
                </div>
              )}

              {/* Inventory constraint note when editing */}
              {editingItem && checkLinkedInventory(modalType, editingItem) && (
                <div className="md-alert md-alert-warning">
                  <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Ràng buộc tồn kho:</strong> Danh mục này hiện đang có{" "}
                    <strong>{getLinkedInventoryCount(modalType, editingItem)} cây đàn</strong> liên kết. Bạn không thể ngừng hoạt động hoặc xóa cho đến khi chuyển đàn sang danh mục khác.
                  </div>
                </div>
              )}

              {/* Title / Name Field */}
              <div className="md-form-field">
                <label>
                  {modalType === "brand"
                    ? "Tên Thương Hiệu"
                    : modalType === "type"
                    ? "Tên Loại Nhạc Cụ"
                    : "Tên Dòng Model"}
                  <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`md-form-input ${duplicateError ? "md-form-input-invalid" : ""}`}
                  placeholder={
                    modalType === "brand"
                      ? "Ví dụ: Yamaha, Kawai, Roland, Casio..."
                      : modalType === "type"
                      ? "Ví dụ: Grand Piano, Upright Piano, Piano Điện..."
                      : "Ví dụ: U3H, U1H, YDP-144, CLP-735..."
                  }
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  autoFocus
                  aria-invalid={Boolean(duplicateError)}
                  aria-describedby={duplicateError ? "master-data-name-error" : undefined}
                />
                {isCheckingDuplicate && (
                  <div className="md-field-status">
                    <RefreshCw size={14} className="animate-spin" /> Đang kiểm tra dữ liệu...
                  </div>
                )}
                {!isCheckingDuplicate && duplicateError && (
                  <div id="master-data-name-error" className="md-field-error" role="alert">
                    <AlertCircle size={14} /> {duplicateError}
                  </div>
                )}
              </div>

              {/* Model specific selects: Brand & Instrument Type */}
              {modalType === "model" && (
                <div className="md-form-grid-2">
                  <div className="md-form-field">
                    <label>
                      Thương Hiệu Sản Xuất <span className="required">*</span>
                    </label>
                    <select
                      className="md-form-select"
                      value={form.brandId}
                      onChange={(e) => setForm({ ...form, brandId: e.target.value })}
                    >
                      <option value="">-- Chọn hãng --</option>
                      {brands.map((b) => (
                        <option key={b.brandId} value={b.brandId}>
                          {b.brandName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md-form-field">
                    <label>
                      Phân Loại Nhạc Cụ <span className="required">*</span>
                    </label>
                    <select
                      className="md-form-select"
                      value={form.instrumentTypeId}
                      onChange={(e) => setForm({ ...form, instrumentTypeId: e.target.value })}
                    >
                      <option value="">-- Chọn phân loại --</option>
                      {types.map((t) => (
                        <option key={t.instrumentTypeId} value={t.instrumentTypeId}>
                          {t.typeName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Description / Notes Field */}
              <div className="md-form-field">
                <label>Mô Tả / Ghi Chú Kỹ Thuật</label>
                <textarea
                  className="md-form-textarea"
                  rows="3"
                  placeholder="Ghi chú về xuất xứ, thông số kỹ thuật tiêu chuẩn hoặc hướng dẫn phân loại..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="md-modal-footer">
              {editingItem ? (
                (() => {
                  const hasInventory = checkLinkedInventory(modalType, editingItem);
                  const isCurrentlyActive = editingItem.isActive !== false;
                  return (
                    <button
                      type="button"
                      onClick={() => handleToggleActive(editingItem, modalType)}
                      disabled={isSaving || (isCurrentlyActive && hasInventory)}
                      className={`md-btn ${isCurrentlyActive ? "md-btn-danger-outline" : "md-btn-success-outline"}`}
                      title={
                        isCurrentlyActive && hasInventory
                          ? "Không thể xóa / ngừng hoạt động vì đang có đàn liên kết"
                          : ""
                      }
                    >
                      {isCurrentlyActive ? <Trash2 size={15} /> : <Check size={15} />}
                      <span>{isCurrentlyActive ? "Ngừng hoạt động" : "Kích hoạt lại"}</span>
                    </button>
                  );
                })()
              ) : (
                <div />
              )}

              <div className="md-modal-footer-actions">
                <button type="button" onClick={closeModal} className="md-btn md-btn-outline" disabled={isSaving}>
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={saveMasterData}
                  disabled={isSaving || isSaved || isCheckingDuplicate || Boolean(duplicateError)}
                  className="md-btn md-btn-primary"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang lưu...</span>
                    </>
                  ) : isSaved ? (
                    <>
                      <Check size={15} />
                      <span>Đã Lưu!</span>
                    </>
                  ) : (
                    <>
                      <Save size={15} />
                      <span>{editingItem ? "Lưu thay đổi" : "Tạo mới"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
