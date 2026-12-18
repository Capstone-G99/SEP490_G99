import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  brandService,
  instrumentModelService,
  instrumentTypeService,
} from '../../api/masterDataService';
import { apiErrorMessage } from '../../api/apiError';
import { getCurrentUser } from '../../api/authStorage';
import instrumentService from '../../api/instrumentService';
import modal from '../../services/modalService';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import CatalogFilterInput from '../../components/common/CatalogFilterInput';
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
  ArrowUpRight,
  Pause,
  SlidersHorizontal,
  Info,
} from 'lucide-react';
import './PersonnelManagement.css';
import './InstrumentManagement.css';
import './MasterData.css';

export default function MasterData() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = user?.role?.trim().toUpperCase();

  // Role validation
  useEffect(() => {
    if (role && !['BUSINESS_OWNER', 'OWNER'].includes(role)) {
      if (role === 'ADMIN') {
        navigate('/personnel-management', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(role)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (role === 'REPAIR_TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(role)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (role === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [role, navigate]);

  // Master data states
  const [types, setTypes] = useState([]);
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [instruments, setInstruments] = useState([]);

  // Filter & Search states
  const [activeTab, setActiveTab] = useState('types'); // 'types' | 'brands' | 'models'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // UI states
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalType, setModalType] = useState('type'); // 'type' | 'brand' | 'model'
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState({
    name: '',
    description: '',
    brandId: '',
    instrumentTypeId: '',
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [duplicateError, setDuplicateError] = useState('');
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) {
      return;
    }
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = (message, type = 'success', title = '') => {
    setToast({
      message,
      type,
      title: title || (type === 'success' ? 'Thành công' : 'Thông báo'),
      id: Date.now(),
    });
  };

  // Fetch Master Data
  const loadData = async () => {
    setIsLoading(true);
    setError('');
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
      showToast(apiErrorMessage(cause), 'error', 'Lỗi tải dữ liệu');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (role && !['BUSINESS_OWNER', 'OWNER'].includes(role)) {
      return;
    }
    loadData();
  }, [role]);

  // Reset pagination when switching tabs or changing filters
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, brandFilter, typeFilter, activeTab]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('');
    setBrandFilter('');
    setTypeFilter('');
    setShowMobileFilters(false);
  };

  const hasActiveFilters = Boolean(search || statusFilter || brandFilter || typeFilter);

  // Modal open / close
  const openModalWith = (type, item = null) => {
    setError('');
    setDuplicateError('');
    setModalType(type);
    setEditingItem(item);
    setForm({
      name: item?.typeName || item?.brandName || item?.modelName || '',
      description: item?.description || '',
      brandId: item?.brandId || '',
      instrumentTypeId: item?.instrumentTypeId || '',
    });
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
    setError('');
    setDuplicateError('');
  };

  // Check the latest database state while the user is editing.
  useEffect(() => {
    if (!isModalOpen) {
      return undefined;
    }

    const inputName = form.name.trim();
    if (!inputName || (modalType === 'model' && !form.brandId)) {
      setDuplicateError('');
      setIsCheckingDuplicate(false);
      return undefined;
    }

    let cancelled = false;
    setIsCheckingDuplicate(true);
    const timer = setTimeout(async () => {
      try {
        const service =
          modalType === 'type'
            ? instrumentTypeService
            : modalType === 'brand'
              ? brandService
              : instrumentModelService;
        const latestItems = (await service.getAll()) || [];
        if (cancelled) {
          return;
        }

        const normalizedName = inputName.toLocaleLowerCase('vi-VN');
        const duplicate = latestItems.some((item) => {
          const itemName = item.typeName || item.brandName || item.modelName || '';
          const isSameItem =
            modalType === 'type'
              ? item.instrumentTypeId === editingItem?.instrumentTypeId
              : modalType === 'brand'
                ? item.brandId === editingItem?.brandId
                : item.modelId === editingItem?.modelId;
          const isSameBrand =
            modalType !== 'model' || Number(item.brandId) === Number(form.brandId);
          return (
            !isSameItem &&
            isSameBrand &&
            itemName.trim().toLocaleLowerCase('vi-VN') === normalizedName
          );
        });

        setDuplicateError(
          duplicate
            ? modalType === 'type'
              ? 'Tên loại nhạc cụ đã tồn tại trong hệ thống.'
              : modalType === 'brand'
                ? 'Tên thương hiệu đã tồn tại trong hệ thống.'
                : 'Tên model đã tồn tại trong thương hiệu đã chọn.'
            : '',
        );
      } catch {
        if (!cancelled) {
          setDuplicateError('');
        }
      } finally {
        if (!cancelled) {
          setIsCheckingDuplicate(false);
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isModalOpen, modalType, form.name, form.brandId, editingItem]);

  // Helper check for linked inventory
  const checkLinkedInventory = (type, item) => {
    if (!item) {
      return false;
    }
    if (type === 'type') {
      return instruments.some((i) => i.instrumentTypeId === item.instrumentTypeId);
    } else if (type === 'brand') {
      return instruments.some(
        (i) => models.find((m) => m.modelId === i.modelId)?.brandId === item.brandId,
      );
    } else if (type === 'model') {
      return instruments.some((i) => i.modelId === item.modelId);
    }
    return false;
  };

  const getLinkedInventoryCount = (type, item) => {
    if (!item) {
      return 0;
    }
    if (type === 'type') {
      return instruments.filter((i) => i.instrumentTypeId === item.instrumentTypeId).length;
    } else if (type === 'brand') {
      return instruments.filter(
        (i) => models.find((m) => m.modelId === i.modelId)?.brandId === item.brandId,
      ).length;
    } else if (type === 'model') {
      return instruments.filter((i) => i.modelId === item.modelId).length;
    }
    return 0;
  };

  // Toggle active status (activate / deactivate)
  const handleToggleActive = async (itemToToggle = editingItem, targetType = modalType) => {
    if (!itemToToggle) {
      return;
    }
    const isCurrentlyActive = itemToToggle.isActive !== false;
    const actionText = isCurrentlyActive ? 'NGỪNG HOẠT ĐỘNG' : 'KÍCH HOẠT';
    const typeLabel =
      targetType === 'type'
        ? 'phân loại nhạc cụ'
        : targetType === 'brand'
          ? 'thương hiệu'
          : 'dòng model';

    if (isCurrentlyActive && checkLinkedInventory(targetType, itemToToggle)) {
      await modal.alert(
        `Không thể xóa hoặc ngừng hoạt động ${typeLabel} này vì đang có ${getLinkedInventoryCount(targetType, itemToToggle)} đàn tồn kho liên kết.`,
        'Cảnh báo ràng buộc tồn kho',
        { variant: 'warning' },
      );
      return;
    }

    const confirmed = await modal.confirm({
      title: 'Xác nhận thay đổi trạng thái',
      message: `Bạn có chắc chắn muốn chuyển ${typeLabel} "${itemToToggle.typeName || itemToToggle.brandName || itemToToggle.modelName}" sang trạng thái ${actionText}?`,
      variant: isCurrentlyActive ? 'danger' : 'primary',
      confirmText: `Xác nhận ${actionText}`,
      cancelText: 'Hủy bỏ',
    });
    if (!confirmed) {
      return;
    }

    setIsSaving(true);
    setError('');
    try {
      if (targetType === 'type') {
        if (isCurrentlyActive) {
          await instrumentTypeService.remove(itemToToggle.instrumentTypeId);
        } else {
          await instrumentTypeService.update(itemToToggle.instrumentTypeId, {
            typeName: itemToToggle.typeName,
            description: itemToToggle.description,
            isActive: true,
          });
        }
      } else if (targetType === 'brand') {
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
      if (isModalOpen) {
        closeModal();
      }
      showToast(`Đã chuyển trạng thái ${typeLabel} thành công!`, 'success');
    } catch (cause) {
      const msg = apiErrorMessage(cause, 'Không thể chuyển trạng thái dữ liệu.');
      setError(msg);
      showToast(msg, 'error');
      setIsSaving(false);
    }
  };

  // Save Master Data (Create or Update)
  const saveMasterData = async () => {
    if (isCheckingDuplicate || duplicateError) {
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      const inputName = form.name.trim();
      if (!inputName) {
        throw new Error('Vui lòng nhập tên dữ liệu.');
      }

      if (modalType === 'type') {
        const nameExists = types.find(
          (t) =>
            t.typeName.toLowerCase() === inputName.toLowerCase() &&
            t.instrumentTypeId !== editingItem?.instrumentTypeId,
        );
        if (nameExists) {
          throw new Error('Tên phân loại đã tồn tại.');
        }

        const payload = { typeName: inputName, description: form.description };
        if (editingItem) {
          await instrumentTypeService.update(editingItem.instrumentTypeId, {
            ...payload,
            isActive: editingItem.isActive,
          });
        } else {
          await instrumentTypeService.create(payload);
        }
      } else if (modalType === 'brand') {
        const nameExists = brands.find(
          (b) =>
            b.brandName.toLowerCase() === inputName.toLowerCase() &&
            b.brandId !== editingItem?.brandId,
        );
        if (nameExists) {
          throw new Error('Tên thương hiệu đã tồn tại.');
        }

        const payload = { brandName: inputName, description: form.description };
        if (editingItem) {
          await brandService.update(editingItem.brandId, {
            ...payload,
            isActive: editingItem.isActive,
          });
        } else {
          await brandService.create(payload);
        }
      } else {
        const selectedBrand = brands.find(
          (brand) => Number(brand.brandId) === Number(form.brandId),
        );
        const selectedType = types.find(
          (type) => Number(type.instrumentTypeId) === Number(form.instrumentTypeId),
        );
        const nameExists = models.find(
          (m) =>
            m.modelName.toLowerCase() === inputName.toLowerCase() &&
            Number(m.brandId) === Number(form.brandId) &&
            m.modelId !== editingItem?.modelId,
        );
        if (nameExists) {
          throw new Error('Tên dòng model đã tồn tại.');
        }

        if (!form.brandId || !form.instrumentTypeId) {
          throw new Error('Vui lòng chọn đầy đủ Thương hiệu và Phân loại nhạc cụ.');
        }
        if (
          !selectedBrand ||
          !selectedType ||
          selectedBrand.isActive === false ||
          selectedType.isActive === false
        ) {
          throw new Error('Không thể chọn Thương hiệu hoặc Phân loại nhạc cụ đã tạm ngưng.');
        }
        const payload = {
          modelName: inputName,
          brandId: Number(form.brandId),
          instrumentTypeId: Number(form.instrumentTypeId),
          description: form.description,
        };
        if (editingItem) {
          await instrumentModelService.update(editingItem.modelId, {
            ...payload,
            isActive: editingItem.isActive,
          });
        } else {
          await instrumentModelService.create(payload);
        }
      }

      await loadData();
      setIsSaving(false);
      setIsSaved(true);
      showToast(
        editingItem ? 'Cập nhật danh mục thành công!' : 'Tạo mới danh mục thành công!',
        'success',
      );
      setTimeout(() => {
        setIsSaved(false);
        closeModal();
      }, 500);
    } catch (cause) {
      const msg = apiErrorMessage(cause, 'Không thể lưu dữ liệu.');
      setError(msg);
      setIsSaving(false);
    }
  };

  // KPI Metrics Calculation
  const activeTypesCount = useMemo(() => types.filter((t) => t.isActive !== false).length, [types]);
  const activeBrandsCount = useMemo(
    () => brands.filter((b) => b.isActive !== false).length,
    [brands],
  );
  const activeModelsCount = useMemo(
    () => models.filter((m) => m.isActive !== false).length,
    [models],
  );

  // Filtered Lists
  const filteredTypes = useMemo(() => {
    return types.filter((t) => {
      const matchesStatus =
        !statusFilter || (statusFilter === 'active' ? t.isActive !== false : t.isActive === false);
      const matchesSearch =
        !search ||
        [t.typeName, t.description].some((v) =>
          v?.toLowerCase().includes(search.toLowerCase().trim()),
        );
      return matchesStatus && matchesSearch;
    });
  }, [types, statusFilter, search]);

  const filteredBrands = useMemo(() => {
    return brands.filter((b) => {
      const matchesStatus =
        !statusFilter || (statusFilter === 'active' ? b.isActive !== false : b.isActive === false);
      const matchesSearch =
        !search ||
        [b.brandName, b.description].some((v) =>
          v?.toLowerCase().includes(search.toLowerCase().trim()),
        );
      return matchesStatus && matchesSearch;
    });
  }, [brands, statusFilter, search]);

  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      const matchesStatus =
        !statusFilter || (statusFilter === 'active' ? m.isActive !== false : m.isActive === false);
      const matchesBrand = !brandFilter || m.brandId === Number(brandFilter);
      const matchesType = !typeFilter || m.instrumentTypeId === Number(typeFilter);
      const matchesSearch =
        !search ||
        [m.modelName, m.description].some((v) =>
          v?.toLowerCase().includes(search.toLowerCase().trim()),
        );
      return matchesStatus && matchesBrand && matchesType && matchesSearch;
    });
  }, [models, statusFilter, brandFilter, typeFilter, search]);

  // Pagination Slice
  const currentTotal =
    activeTab === 'types'
      ? filteredTypes.length
      : activeTab === 'brands'
        ? filteredBrands.length
        : filteredModels.length;
  const paginatedTypes = useMemo(
    () => filteredTypes.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredTypes, currentPage, itemsPerPage],
  );
  const paginatedBrands = useMemo(
    () => filteredBrands.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredBrands, currentPage, itemsPerPage],
  );
  const paginatedModels = useMemo(
    () => filteredModels.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage),
    [filteredModels, currentPage, itemsPerPage],
  );

  const totalPages = Math.ceil(currentTotal / itemsPerPage) || 1;
  const startItem = currentTotal === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const endItem = Math.min(currentPage * itemsPerPage, currentTotal);

  const catalogConfig = {
    types: {
      kind: 'type',
      name: 'typeName',
      id: 'instrumentTypeId',
      label: 'phân loại nhạc cụ',
      icon: Music,
      tone: 'purple',
    },
    brands: {
      kind: 'brand',
      name: 'brandName',
      id: 'brandId',
      label: 'thương hiệu',
      icon: Building2,
      tone: 'blue',
    },
    models: {
      kind: 'model',
      name: 'modelName',
      id: 'modelId',
      label: 'dòng model',
      icon: Layers,
      tone: 'amber',
    },
  }[activeTab];
  const visibleCatalog =
    activeTab === 'types'
      ? paginatedTypes
      : activeTab === 'brands'
        ? paginatedBrands
        : paginatedModels;
  const CatalogIcon = catalogConfig.icon;

  if (role && !['BUSINESS_OWNER', 'OWNER'].includes(role)) {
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
            <div
              className={`md-alert md-alert-${toast.type === 'success' ? 'warning' : 'danger'}`}
              style={{
                backgroundColor: toast.type === 'success' ? '#ecfdf5' : '#fef2f2',
                borderColor: toast.type === 'success' ? '#a7f3d0' : '#fecaca',
                color: toast.type === 'success' ? '#065f46' : '#991b1b',
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
              }}
            >
              {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
              <div style={{ flex: 1 }}>
                <strong>{toast.title}: </strong>
                <span>{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'inherit',
                  padding: 0,
                }}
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
                onClick={() =>
                  openModalWith(
                    activeTab === 'types' ? 'type' : activeTab === 'brands' ? 'brand' : 'model',
                  )
                }
                aria-label={
                  activeTab === 'types'
                    ? 'Thêm loại nhạc cụ'
                    : activeTab === 'brands'
                      ? 'Thêm thương hiệu'
                      : 'Thêm dòng model'
                }
              >
                <Plus size={16} />
                <span className="md-add-full">
                  {activeTab === 'types'
                    ? 'Thêm Loại Nhạc Cụ'
                    : activeTab === 'brands'
                      ? 'Thêm Thương Hiệu'
                      : 'Thêm Dòng Model'}
                </span>
                <span className="md-add-short">Thêm</span>
              </button>
            </div>
          </div>

          {/* 2. TOP METRIC SUMMARY CARDS */}
          <div className="md-kpi-grid">
            <div
              className={`md-kpi-card md-kpi-purple ${activeTab === 'types' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('types');
                resetFilters();
              }}
              title="Nhấn để xem danh sách Phân loại nhạc cụ"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">PHÂN LOẠI NHẠC CỤ</span>
                <div className="md-kpi-value">{types.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: '#10b981', fontWeight: 600 }}>
                    {activeTypesCount} hoạt động</span>
                  <span>•</span>
                  <span>{types.length - activeTypesCount} tạm ngưng</span>
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Music size={22} />
              </div>
            </div>

            <div
              className={`md-kpi-card md-kpi-blue ${activeTab === 'brands' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('brands');
                resetFilters();
              }}
              title="Nhấn để xem danh sách Thương hiệu"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">THƯƠNG HIỆU</span>
                <div className="md-kpi-value">{brands.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: '#10b981', fontWeight: 600 }}>
                    {activeBrandsCount} hoạt động</span>
                  <span>•</span>
                  <span>{brands.length - activeBrandsCount} tạm ngưng</span>
                </div>
              </div>
              <div className="md-kpi-icon-wrap">
                <Building2 size={22} />
              </div>
            </div>

            <div
              className={`md-kpi-card md-kpi-amber ${activeTab === 'models' ? 'is-active' : ''}`}
              onClick={() => {
                setActiveTab('models');
                resetFilters();
              }}
              title="Nhấn để xem danh sách Dòng Model"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">DÒNG MODEL</span>
                <div className="md-kpi-value">{models.length}</div>
                <div className="md-kpi-subtext">
                  <span style={{ color: '#10b981', fontWeight: 600 }}>
                    {activeModelsCount} hoạt động</span>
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
              onClick={() => navigate('/warehouse-management/instruments')}
              title="Nhấn để chuyển đến trang Quản lý tồn kho Nhạc cụ"
            >
              <div className="md-kpi-info">
                <span className="md-kpi-label">TỒN KHO LIÊN KẾT</span>
                <div className="md-kpi-value">
                  {instruments.length} <small style={{ fontSize: '14px', fontWeight: 500, color: '#64748b' }}>cây</small>
                </div>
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
              onClick={() => {
                setActiveTab('types');
                resetFilters();
              }}
              className={`md-tab-button ${activeTab === 'types' ? 'active' : ''}`}
            >
              <Shapes size={16} />
              <span className="md-tab-full">Phân Loại Nhạc Cụ</span>
              <span className="md-tab-short">Phân loại</span>
              <span className="md-tab-badge">{types.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('brands');
                resetFilters();
              }}
              className={`md-tab-button ${activeTab === 'brands' ? 'active' : ''}`}
            >
              <Building2 size={16} />
              <span className="md-tab-full">Thương Hiệu</span>
              <span className="md-tab-short">Thương hiệu</span>
              <span className="md-tab-badge">{brands.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('models');
                resetFilters();
              }}
              className={`md-tab-button ${activeTab === 'models' ? 'active' : ''}`}
            >
              <Ruler size={16} />
              <span className="md-tab-full">Dòng Model</span>
              <span className="md-tab-short">Model</span>
              <span className="md-tab-badge">{models.length}</span>
            </button>
          </div>

          {/* 4. MAIN DATA TABLE CARD */}
          <div className="md-table-card md-catalog-panel">
            {/* TOOLBAR & SEARCH SECTION */}
            <div className="md-toolbar">
              <div className="md-toolbar-row">
                <div className="md-search-box">
                  <Search
                    className="md-search-icon"
                    size={16}
                  />
                  <input
                    type="text"
                    className="md-search-input"
                    placeholder={
                      activeTab === 'types'
                        ? 'Tìm kiếm tên loại nhạc cụ, mô tả...'
                        : activeTab === 'brands'
                          ? 'Tìm kiếm tên thương hiệu, xuất xứ...'
                          : 'Tìm kiếm tên dòng model (U3H, LP380, Grand...)...'
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  {search && (
                    <button
                      type="button"
                      className="md-search-clear"
                      onClick={() => setSearch('')}
                      title="Xóa tìm kiếm"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="md-mobile-filter-toggle"
                  aria-expanded={showMobileFilters}
                  aria-controls="md-catalog-filters"
                  onClick={() => setShowMobileFilters((shown) => !shown)}
                >
                  <SlidersHorizontal
                    size={16}
                    aria-hidden="true"
                  />Bộ lọc
                  {[statusFilter, brandFilter, typeFilter].filter(Boolean).length > 0 && (
                    <span>{[statusFilter, brandFilter, typeFilter].filter(Boolean).length}</span>
                  )}
                </button>
                <div
                  className={`md-extra-filters ${showMobileFilters ? 'is-open' : ''}`}
                  id="md-catalog-filters"
                  role="region"
                  aria-label="Bộ lọc danh mục"
                >
                  <CatalogFilterInput
                    label="Trạng thái"
                    placeholder="Tất cả trạng thái"
                    value={statusFilter}
                    onChange={setStatusFilter}
                    disabled={isLoading}
                    options={[
                      { value: '', label: 'Tất cả trạng thái' },
                      { value: 'active', label: 'Đang hoạt động' },
                      { value: 'inactive', label: 'Tạm ngưng' },
                    ]}
                  />

                  {activeTab === 'models' && (
                    <>
                      <CatalogFilterInput
                        label="Thương hiệu"
                        placeholder="Tất cả Thương hiệu"
                        value={brandFilter}
                        onChange={setBrandFilter}
                        disabled={isLoading}
                        options={[
                          { value: '', label: 'Tất cả Thương hiệu' },
                          ...brands.map((brand) => ({
                            value: brand.brandId,
                            label: brand.brandName,
                          })),
                        ]}
                      />

                      <CatalogFilterInput
                        label="Phân loại"
                        placeholder="Tất cả Phân loại"
                        value={typeFilter}
                        onChange={setTypeFilter}
                        disabled={isLoading}
                        options={[
                          { value: '', label: 'Tất cả Phân loại' },
                          ...types.map((type) => ({
                            value: type.instrumentTypeId,
                            label: type.typeName,
                          })),
                        ]}
                      />
                    </>
                  )}
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    className="md-btn-reset"
                    onClick={resetFilters}
                    title="Khôi phục bộ lọc"
                  >
                    <RotateCcw size={13} />
                    <span>Xóa bộ lọc</span>
                  </button>
                )}
              </div>

              <div className="md-filter-summary">
                <span>
                  Tìm thấy <strong>{currentTotal}</strong> bản ghi {hasActiveFilters && '(đã áp dụng bộ lọc)'}
                </span>
                <span className="md-page-summary">
                  Trang {currentPage} / {totalPages}
                </span>
              </div>
            </div>

            {/* Adaptive Card List — shared structure for all catalog tabs. */}
            <section
              className="md-catalog-area"
              aria-label={`Danh sách ${catalogConfig.label}`}
              aria-busy={isLoading}
            >
              {isLoading ? (
                <>
                  <span
                    className="md-visually-hidden"
                    role="status"
                  >Đang tải danh mục…</span>
                  <div
                    className="md-catalog-grid"
                    aria-hidden="true"
                  >
                    {Array.from({ length: 6 }, (_, index) => (
                      <div
                        className="md-catalog-card md-catalog-skeleton"
                        key={index}
                      >
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                    ))}
                  </div>
                </>
              ) : visibleCatalog.length === 0 ? (
                <div className="md-catalog-empty">
                  <CatalogIcon
                    size={26}
                    aria-hidden="true"
                  />
                  <h2>Không tìm thấy {catalogConfig.label}</h2>
                  <p>
                    {hasActiveFilters
                      ? 'Không có danh mục phù hợp với điều kiện tìm kiếm hoặc bộ lọc hiện tại.'
                      : 'Chưa có dữ liệu trong danh mục này. Bạn có thể thêm mới để bắt đầu.'}
                  </p>
                  <button
                    type="button"
                    className={`md-btn ${hasActiveFilters ? 'md-btn-outline' : 'md-btn-primary'}`}
                    onClick={
                      hasActiveFilters ? resetFilters : () => openModalWith(catalogConfig.kind)
                    }
                  >
                    {hasActiveFilters ? (
                      <RotateCcw
                        size={16}
                        aria-hidden="true"
                      />
                    ) : (
                      <Plus
                        size={16}
                        aria-hidden="true"
                      />
                    )}
                    {hasActiveFilters ? 'Xóa bộ lọc' : 'Thêm mới'}
                  </button>
                </div>
              ) : (
                <ul className="md-catalog-grid">
                  {visibleCatalog.map((item) => {
                    const itemId = item[catalogConfig.id];
                    const itemName = item[catalogConfig.name];
                    const isActive = item.isActive !== false;
                    const linkedCount = getLinkedInventoryCount(catalogConfig.kind, item);
                    const modelBrand =
                      activeTab === 'models'
                        ? brands.find((brand) => brand.brandId === item.brandId)
                        : null;
                    const modelType =
                      activeTab === 'models'
                        ? types.find((type) => type.instrumentTypeId === item.instrumentTypeId)
                        : null;
                    const inventoryFilter =
                      activeTab === 'types'
                        ? { filterTypeId: itemId }
                        : activeTab === 'brands'
                          ? { filterBrandId: itemId }
                          : { filterModelId: itemId };
                    return (
                      <li
                        className="md-catalog-card"
                        key={itemId}
                      >
                        <header className="md-catalog-card-header">
                          <div className="md-catalog-heading">
                            <span className={`md-cell-icon ${catalogConfig.tone}`}>
                              <CatalogIcon
                                size={19}
                                aria-hidden="true"
                              />
                            </span>
                            <h2>{itemName}</h2>
                          </div>
                          <span
                            className={`md-status-badge ${isActive ? 'md-status-active' : 'md-status-inactive'}`}
                          >
                            <span
                              className="md-status-dot"
                              aria-hidden="true"
                            />
                            {isActive ? 'Đang hoạt động' : 'Tạm ngưng'}
                          </span>
                        </header>
                        <p className="md-catalog-description">
                          {item.description || 'Chưa có mô tả.'}
                        </p>
                        {activeTab === 'models' && (
                          <dl className="md-catalog-details">
                            <div>
                              <dt>Thương hiệu</dt>
                              <dd>{modelBrand?.brandName || 'Chưa gán'}</dd>
                            </div>
                            <div>
                              <dt>Phân loại</dt>
                              <dd>{modelType?.typeName || 'Chưa gán'}</dd>
                            </div>
                          </dl>
                        )}
                        {activeTab === 'brands' && (
                          <dl className="md-catalog-details">
                            <div>
                              <dt>Dòng model</dt>
                              <dd>
                                {models.filter((model) => model.brandId === item.brandId).length}
                              </dd>
                            </div>
                          </dl>
                        )}
                        <footer className="md-catalog-card-footer">
                          {linkedCount > 0 ? (
                            <button
                              type="button"
                              className="md-catalog-inventory"
                              onClick={() =>
                                navigate('/warehouse-management/instruments', {
                                  state: inventoryFilter,
                                })
                              }
                              aria-label={`Xem ${linkedCount} cây đàn liên kết với ${itemName}`}
                            >
                              <Package
                                size={16}
                                aria-hidden="true"
                              />
                              <span>{linkedCount} cây đàn liên kết</span>
                              <ArrowUpRight
                                size={15}
                                aria-hidden="true"
                              />
                            </button>
                          ) : (
                            <p className="md-catalog-no-inventory">
                              <Package
                                size={16}
                                aria-hidden="true"
                              />Chưa có đàn liên kết</p>
                          )}
                          <div className="md-catalog-actions">
                            <button
                              type="button"
                              className="md-catalog-action"
                              disabled={isSaving}
                              onClick={() => openModalWith(catalogConfig.kind, item)}
                              aria-label={`Chỉnh sửa ${itemName}`}
                            >
                              <Edit3
                                size={15}
                                aria-hidden="true"
                              />
                              <span>Chỉnh sửa</span>
                            </button>
                            <button
                              type="button"
                              className={`md-catalog-action ${isActive ? 'is-danger' : 'is-activate'}`}
                              disabled={isSaving}
                              onClick={() => handleToggleActive(item, catalogConfig.kind)}
                              aria-label={`${isActive ? 'Tạm ngưng' : 'Kích hoạt lại'} ${itemName}`}
                            >
                              {isActive ? (
                                <Pause
                                  size={15}
                                  aria-hidden="true"
                                />
                              ) : (
                                <Check
                                  size={15}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{isActive ? 'Tạm ngưng' : 'Kích hoạt lại'}</span>
                            </button>
                          </div>
                        </footer>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
            {/* 5. PAGINATION SECTION */}
            {currentTotal > 0 && (
              <div className="md-pagination">
                <PaginationSummary
                  count={endItem - startItem + 1}
                  total={currentTotal}
                  label="danh mục"
                />
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  onChange={setCurrentPage}
                />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* 6. CREATE / EDIT MODAL DIALOG */}
      {isModalOpen && (
        <div
          className="md-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              closeModal();
            }
          }}
        >
          <div
            className="md-modal-container"
            role="dialog"
            aria-modal="true"
          >
            {/* MODAL HEADER */}
            <div className="md-modal-header">
              <div className="md-modal-title-wrapper">
                <div
                  className={`md-modal-icon-badge ${modalType === 'type' ? 'purple' : modalType === 'brand' ? 'blue' : 'amber'}`}
                >
                  {modalType === 'type' ? (
                    <Shapes size={20} />
                  ) : modalType === 'brand' ? (
                    <Building2 size={20} />
                  ) : (
                    <Layers size={20} />
                  )}
                </div>
                <div className="md-modal-title-text">
                  <h3>
                    {editingItem
                      ? `Chỉnh Sửa ${modalType === 'type' ? 'Phân Loại' : modalType === 'brand' ? 'Thương Hiệu' : 'Dòng Model'}`
                      : `Thêm Mới ${modalType === 'type' ? 'Phân Loại Nhạc Cụ' : modalType === 'brand' ? 'Thương Hiệu' : 'Dòng Model'}`}
                  </h3>
                  <p>
                    {editingItem
                      ? 'Cập nhật thông tin chi tiết của danh mục trong hệ thống'
                      : 'Điền các trường thông tin cần thiết để đăng ký danh mục mới'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="md-modal-close"
                title="Đóng cửa sổ"
              >
                <X size={18} />
              </button>
            </div>

            {/* MODAL BODY */}
            <div className="md-modal-body">
              {error && (
                <div className="md-alert md-alert-danger">
                  <AlertCircle
                    size={16}
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <div>
                    <strong>Lỗi thao tác:</strong> {error}
                  </div>
                </div>
              )}

              {/* Inventory constraint note when editing */}
              {editingItem && checkLinkedInventory(modalType, editingItem) && (
                <div className="md-alert md-alert-warning">
                  <Info
                    size={16}
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <div>
                    <strong>Ràng buộc tồn kho:</strong> Danh mục này hiện đang có{" "}
                    <strong>{getLinkedInventoryCount(modalType, editingItem)} cây đàn</strong> liên kết. Bạn không thể ngừng hoạt động hoặc xóa cho đến khi chuyển đàn sang danh mục khác.
                  </div>
                </div>
              )}

              {/* Title / Name Field */}
              <div className="md-form-field">
                <label>
                  {modalType === 'brand'
                    ? 'Tên Thương Hiệu'
                    : modalType === 'type'
                      ? 'Tên Loại Nhạc Cụ'
                      : 'Tên Dòng Model'}
                  <span className="required">*</span>
                </label>
                <input
                  type="text"
                  className={`md-form-input ${duplicateError ? 'md-form-input-invalid' : ''}`}
                  placeholder={
                    modalType === 'brand'
                      ? 'Ví dụ: Yamaha, Kawai, Roland, Casio...'
                      : modalType === 'type'
                        ? 'Ví dụ: Grand Piano, Upright Piano, Piano Điện...'
                        : 'Ví dụ: U3H, U1H, YDP-144, CLP-735...'
                  }
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  autoFocus
                  aria-invalid={Boolean(duplicateError)}
                  aria-describedby={duplicateError ? 'master-data-name-error' : undefined}
                />
                {isCheckingDuplicate && (
                  <div className="md-field-status">
                    <RefreshCw
                      size={14}
                      className="animate-spin"
                    /> Đang kiểm tra dữ liệu...
                  </div>
                )}
                {!isCheckingDuplicate && duplicateError && (
                  <div
                    id="master-data-name-error"
                    className="md-field-error"
                    role="alert"
                  >
                    <AlertCircle size={14} /> {duplicateError}
                  </div>
                )}
              </div>

              {/* Database-backed model choices: Brand & Instrument Type */}
              {modalType === 'model' && (
                <div className="md-form-grid-2">
                  <div className="md-form-field">
                    <label htmlFor="md-model-brand">
                      Thương Hiệu Sản Xuất <span className="required">*</span>
                    </label>
                    <CatalogFilterInput
                      id="md-model-brand"
                      variant="form"
                      required
                      label="Thương Hiệu Sản Xuất"
                      placeholder="Nhập để tìm hãng..."
                      value={form.brandId}
                      onChange={(brandId) => setForm((current) => ({ ...current, brandId }))}
                      disabled={isSaving}
                      options={brands
                        .filter((brand) => brand.isActive !== false)
                        .map((brand) => ({ value: brand.brandId, label: brand.brandName }))}
                    />
                  </div>

                  <div className="md-form-field">
                    <label htmlFor="md-model-type">
                      Phân Loại Nhạc Cụ <span className="required">*</span>
                    </label>
                    <CatalogFilterInput
                      id="md-model-type"
                      variant="form"
                      required
                      label="Phân Loại Nhạc Cụ"
                      placeholder="Nhập để tìm phân loại..."
                      value={form.instrumentTypeId}
                      onChange={(instrumentTypeId) =>
                        setForm((current) => ({ ...current, instrumentTypeId }))
                      }
                      disabled={isSaving}
                      options={types
                        .filter((type) => type.isActive !== false)
                        .map((type) => ({ value: type.instrumentTypeId, label: type.typeName }))}
                    />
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
                      className={`md-btn ${isCurrentlyActive ? 'md-btn-danger-outline' : 'md-btn-success-outline'}`}
                      title={
                        isCurrentlyActive && hasInventory
                          ? 'Không thể xóa / ngừng hoạt động vì đang có đàn liên kết'
                          : ''
                      }
                    >
                      {isCurrentlyActive ? <Trash2 size={15} /> : <Check size={15} />}
                      <span>{isCurrentlyActive ? 'Ngừng hoạt động' : 'Kích hoạt lại'}</span>
                    </button>
                  );
                })()
              ) : (
                <div />
              )}

              <div className="md-modal-footer-actions">
                <button
                  type="button"
                  onClick={closeModal}
                  className="md-btn md-btn-outline"
                  disabled={isSaving}
                >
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
                      <RefreshCw
                        size={15}
                        className="animate-spin"
                      />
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
                      <span>{editingItem ? 'Lưu thay đổi' : 'Tạo mới'}</span>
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
