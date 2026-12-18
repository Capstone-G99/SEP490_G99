import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import { UnifiedTableLoading } from '../../components/common/UnifiedLoading';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authStorage.js';
import {
  Building2,
  CheckCircle2,
  AlertCircle,
  Clock3,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Eye,
  X,
  Mail,
  Phone,
  MapPin,
  Download,
  Calendar,
  Sparkles,
  RotateCcw,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import { supplierService } from '../../api/supplyService.js';
import { apiErrorMessage } from '../../api/apiError.js';
import { salesContractService } from '../../services/salesContractService';
import modal from '../../services/modalService.js';
import { invoiceService } from '../../services/invoiceService';
import './PersonnelManagement.css';
import './SupplierManagement.css';

const EMPTY_FORM = {
  supplierCode: '',
  supplierName: '',
  phone: '',
  email: '',
  address: '',
  status: 'Active',
};

// Hàm lấy 2 chữ cái đầu làm Avatar
const getInitials = (name) => {
  if (!name || typeof name !== 'string') {
    return 'NCC';
  }
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
};

// Gradient màu ngẫu nhiên nhưng ổn định cho Avatar dựa theo tên
const getAvatarGradient = (str) => {
  const gradients = [
    'linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)', // Purple - Indigo
    'linear-gradient(135deg, #0284c7 0%, #2563eb 100%)', // Sky - Blue
    'linear-gradient(135deg, #059669 0%, #10b981 100%)', // Teal - Emerald
    'linear-gradient(135deg, #d97706 0%, #f59e0b 100%)', // Amber
    'linear-gradient(135deg, #db2777 0%, #8b5cf6 100%)', // Pink - Violet
    'linear-gradient(135deg, #4338ca 0%, #3b82f6 100%)', // Indigo - Blue
  ];
  let hash = 0;
  for (let i = 0; i < (str || '').length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % gradients.length;
  return gradients[index];
};

export default function SupplierManagement() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const role = user?.role?.trim().toUpperCase();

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

  const [suppliers, setSuppliers] = useState([]);
  const [contracts, setContracts] = useState(() => salesContractService.getAll() || []);
  const [invoices, setInvoices] = useState(() => invoiceService.getAll() || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Filters & Search
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Pagination
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  // Form Modal (Add / Edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' | 'edit'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  // Load suppliers
  const loadSuppliers = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await supplierService.getAll();
      setSuppliers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tải danh sách nhà cung cấp.'));
    } finally {
      setLoading(false);
    }
  };

  const loadContractsAndInvoices = async () => {
    try {
      const [scList, invList] = await Promise.all([
        salesContractService.fetchAll().catch(() => salesContractService.getAll()),
        invoiceService.fetchAll().catch(() => invoiceService.getAll()),
      ]);
      if (Array.isArray(scList)) {
        setContracts(scList);
      }
      if (Array.isArray(invList)) {
        setInvoices(invList);
      }
    } catch {
      // Fallback already populated
    }
  };

  useEffect(() => {
    if (role && !['BUSINESS_OWNER', 'OWNER'].includes(role)) {
      return;
    }
    loadSuppliers();
    loadContractsAndInvoices();
  }, [role]);

  // Match a supplier against seller name or supplier id
  const isSupplierMatch = (supplier, entitySellerName, entitySupplierId) => {
    if (!supplier) {
      return false;
    }
    if (
      entitySupplierId &&
      (String(supplier.supplierId) === String(entitySupplierId) ||
        String(supplier.id) === String(entitySupplierId))
    ) {
      return true;
    }
    if (!entitySellerName || !supplier.supplierName) {
      return false;
    }

    const sName = supplier.supplierName.trim().toLowerCase();
    const sCode = (supplier.supplierCode || '').trim().toLowerCase();
    const seller = entitySellerName.trim().toLowerCase();

    if (sName === seller) {
      return true;
    }
    if (sCode && (seller === sCode || seller.includes(sCode) || sCode.includes(seller))) {
      return true;
    }
    if (seller.includes(sName) || sName.includes(seller)) {
      return true;
    }

    return false;
  };

  // Check if a supplier has active Sales Contracts or Invoices (in progress / not finished)
  const getActiveSupplierWorkflows = (supplier) => {
    if (!supplier) {
      return { hasActive: false, activeContracts: [], activeInvoices: [] };
    }

    // Contracts in progress (not cancelled and not completed)
    const activeContracts = (contracts || []).filter((c) => {
      const isMatch = isSupplierMatch(supplier, c.sellerName, c.supplierId);
      const isActive = c.status !== 'Cancelled' && c.status !== 'Completed';
      return isMatch && isActive;
    });

    const activeContractNos = new Set(activeContracts.map((c) => c.contractNo).filter(Boolean));

    // Invoices in progress (not cancelled and not completed)
    const activeInvoices = (invoices || []).filter((inv) => {
      const isDirectMatch = isSupplierMatch(supplier, inv.sellerName, inv.supplierId);
      const isContractMatch = inv.contractNo && activeContractNos.has(inv.contractNo);
      const isActive = inv.status !== 'Cancelled' && inv.status !== 'Completed';
      return (isDirectMatch || isContractMatch) && isActive;
    });

    const hasActive = activeContracts.length > 0 || activeInvoices.length > 0;
    return { hasActive, activeContracts, activeInvoices };
  };

  // Filtered & Sorted suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      // Status filter
      if (statusFilter !== 'all' && s.status !== statusFilter) {
        return false;
      }

      // Keyword search
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = s.supplierName?.toLowerCase().includes(q);
        const matchCode = s.supplierCode?.toLowerCase().includes(q);
        const matchPhone = s.phone?.toLowerCase().includes(q);
        const matchEmail = s.email?.toLowerCase().includes(q);
        const matchAddress = s.address?.toLowerCase().includes(q);
        return matchName || matchCode || matchPhone || matchEmail || matchAddress;
      }

      return true;
    });
  }, [suppliers, search, statusFilter]);

  // Pagination calculations
  const totalPages = Math.max(1, Math.ceil(filteredSuppliers.length / PAGE_SIZE));
  const paginatedSuppliers = useMemo(() => {
    const startIndex = (page - 1) * PAGE_SIZE;
    return filteredSuppliers.slice(startIndex, startIndex + PAGE_SIZE);
  }, [filteredSuppliers, page, PAGE_SIZE]);

  // Adjust page if current page exceeds total pages
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // KPI Statistics
  const kpis = useMemo(() => {
    const total = suppliers.length;
    const active = suppliers.filter((s) => s.status === 'Active').length;
    const inactive = suppliers.filter((s) => s.status === 'Inactive').length;
    const hasContact = suppliers.filter((s) => s.phone || s.email).length;
    const contactRate = total > 0 ? Math.round((hasContact / total) * 100) : 0;
    return { total, active, inactive, hasContact, contactRate };
  }, [suppliers]);

  // Notification helper
  const showToast = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData(EMPTY_FORM);
    setEditingId(null);
    setModalMode('add');
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setFormData({
      supplierCode: item.supplierCode || '',
      supplierName: item.supplierName || '',
      phone: item.phone || '',
      email: item.email || '',
      address: item.address || '',
      status: item.status || 'Active',
    });
    setEditingId(item.supplierId);
    setModalMode('edit');
    setFormError('');
    setIsFormOpen(true);
  };

  // Open Detail Modal
  const handleOpenDetail = (item) => {
    setDetailItem(item);
    setIsDetailOpen(true);
  };

  // Generate suggested supplier code
  const handleAutoGenerateCode = () => {
    if (!formData.supplierName.trim()) {
      const randomNum = Math.floor(100 + Math.random() * 900);
      setFormData((prev) => ({ ...prev, supplierCode: `NCC-${randomNum}` }));
      return;
    }
    const clean = formData.supplierName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim();
    const words = clean.split(/\s+/).filter(Boolean);
    let codePart = '';
    if (words.length >= 2) {
      codePart = words
        .map((w) => w[0])
        .join('')
        .toUpperCase();
    } else if (words.length === 1) {
      codePart = words[0].slice(0, 6).toUpperCase();
    } else {
      codePart = 'SUP';
    }
    setFormData((prev) => ({ ...prev, supplierCode: `NCC-${codePart}` }));
  };

  // Submit Add / Edit Form
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.supplierName.trim()) {
      setFormError('Vui lòng nhập tên nhà cung cấp.');
      return;
    }

    if (formData.email?.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setFormError('Định dạng email không hợp lệ.');
        return;
      }
    }

    const payload = {
      supplierCode: formData.supplierCode.trim() || null,
      supplierName: formData.supplierName.trim(),
      phone: formData.phone.trim() || null,
      email: formData.email.trim() || null,
      address: formData.address.trim() || null,
      status: modalMode === 'add' ? 'Active' : formData.status || 'Active',
    };

    setSubmitting(true);
    try {
      if (modalMode === 'add') {
        await supplierService.create(payload);
        showToast(`Đã thêm mới nhà cung cấp "${payload.supplierName}".`);
      } else {
        if (payload.status === 'Inactive') {
          const targetSupplier = suppliers.find((s) => s.supplierId === editingId);
          const { hasActive, activeContracts, activeInvoices } =
            getActiveSupplierWorkflows(targetSupplier);
          if (hasActive) {
            const details = [
              activeContracts.length > 0
                ? `${activeContracts.length} Hợp đồng (${activeContracts.map((c) => c.contractNo).join(', ')})`
                : null,
              activeInvoices.length > 0
                ? `${activeInvoices.length} Invoice (${activeInvoices.map((i) => i.invoiceNo).join(', ')})`
                : null,
            ]
              .filter(Boolean)
              .join(' và ');
            setFormError(
              `Không thể chuyển sang "Tạm ngừng" do nhà cung cấp đang có ${details} đang thực hiện.`,
            );
            setSubmitting(false);
            return;
          }
        }
        await supplierService.update(editingId, payload);
        showToast(`Đã cập nhật nhà cung cấp "${payload.supplierName}".`);
      }
      setIsFormOpen(false);
      await loadSuppliers();
    } catch (err) {
      setFormError(apiErrorMessage(err, 'Không thể lưu thông tin nhà cung cấp.'));
    } finally {
      setSubmitting(false);
    }
  };

  // Delete / Soft-delete
  const handleDelete = async (item) => {
    const isCurrentlyActive = item.status === 'Active';

    if (isCurrentlyActive) {
      const { hasActive, activeContracts, activeInvoices } = getActiveSupplierWorkflows(item);
      if (hasActive) {
        const details = [
          activeContracts.length > 0
            ? `${activeContracts.length} Hợp đồng (${activeContracts.map((c) => c.contractNo).join(', ')})`
            : null,
          activeInvoices.length > 0
            ? `${activeInvoices.length} Invoice (${activeInvoices.map((i) => i.invoiceNo).join(', ')})`
            : null,
        ]
          .filter(Boolean)
          .join(' và ');
        const alertMsg = `Không thể ngừng hợp tác với nhà cung cấp "${item.supplierName}" do đang có ${details} đang thực hiện.`;
        await modal.alert(alertMsg, 'Cảnh báo', { variant: 'warning' });
        setError(alertMsg);
        return;
      }
    }

    const promptMsg = isCurrentlyActive
      ? `Bạn có chắc chắn muốn ngừng hợp tác với nhà cung cấp "${item.supplierName}"?`
      : `Bạn có chắc chắn muốn xóa nhà cung cấp "${item.supplierName}" khỏi hệ thống?`;

    const confirmed = await modal.confirm({
      title: 'Thay đổi trạng thái hợp tác',
      message: promptMsg,
      variant: 'warning',
      confirmText: 'Xác nhận',
    });
    if (!confirmed) {
      return;
    }

    try {
      await supplierService.remove(item.supplierId);
      showToast(`Đã cập nhật trạng thái nhà cung cấp "${item.supplierName}".`);
      await loadSuppliers();
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể cập nhật nhà cung cấp.'));
    }
  };

  // Quick Toggle Status
  const handleToggleStatus = async (item) => {
    if (item.status === 'Active') {
      const { hasActive, activeContracts, activeInvoices } = getActiveSupplierWorkflows(item);
      if (hasActive) {
        const details = [
          activeContracts.length > 0
            ? `${activeContracts.length} Hợp đồng (${activeContracts.map((c) => c.contractNo).join(', ')})`
            : null,
          activeInvoices.length > 0
            ? `${activeInvoices.length} Invoice (${activeInvoices.map((i) => i.invoiceNo).join(', ')})`
            : null,
        ]
          .filter(Boolean)
          .join(' và ');
        const alertMsg = `Không thể ngừng hợp tác với nhà cung cấp "${item.supplierName}" do đang có ${details} đang thực hiện.`;
        await modal.alert(alertMsg, 'Cảnh báo', { variant: 'warning' });
        setError(alertMsg);
        return;
      }
    }

    const newStatus = item.status === 'Active' ? 'Inactive' : 'Active';
    try {
      await supplierService.update(item.supplierId, {
        supplierCode: item.supplierCode,
        supplierName: item.supplierName,
        phone: item.phone,
        email: item.email,
        address: item.address,
        status: newStatus,
      });
      showToast(
        `Đã chuyển "${item.supplierName}" sang ${newStatus === 'Active' ? 'Đang hợp tác' : 'Tạm ngừng'}.`,
      );
      await loadSuppliers();
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể đổi trạng thái nhà cung cấp.'));
    }
  };

  // Export to CSV
  const handleExportCSV = async () => {
    if (filteredSuppliers.length === 0) {
      await modal.alert('Không có dữ liệu nhà cung cấp để xuất.', 'Thông báo', {
        variant: 'warning',
      });
      return;
    }
    const headers = [
      'STT',
      'Mã NCC',
      'Tên nhà cung cấp',
      'Số điện thoại',
      'Email',
      'Địa chỉ',
      'Trạng thái',
      'Ngày tạo',
    ];
    const rows = filteredSuppliers.map((s, index) => [
      index + 1,
      `"${s.supplierCode || ''}"`,
      `"${s.supplierName || ''}"`,
      `"${s.phone || ''}"`,
      `"${s.email || ''}"`,
      `"${s.address ? s.address.replace(/"/g, '""') : ''}"`,
      s.status === 'Active' ? 'Đang hợp tác' : 'Tạm ngừng hợp tác',
      s.createdAt ? new Date(s.createdAt).toLocaleDateString('vi-VN') : '',
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Danh_Sach_Nha_Cung_Cap_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (role && !['BUSINESS_OWNER', 'OWNER'].includes(role)) {
    return null;
  }

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="personnel-content">
          <div className="supplier-page-wrapper">
            {/* Success Toast */}
            {successMessage && (
              <div className="supplier-banner-alert sup-alert-success">
                <CheckCircle2 size={18} />
                <span>{successMessage}</span>
                <button
                  type="button"
                  className="sup-alert-close-btn"
                  onClick={() => setSuccessMessage('')}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Error Alert */}
            {error && (
              <div className="supplier-banner-alert sup-alert-error">
                <AlertCircle size={18} />
                <span>{error}</span>
                <button
                  type="button"
                  className="sup-alert-close-btn"
                  onClick={() => setError('')}
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Top Page Header Banner */}
            <section className="supplier-header-banner">
              <div className="supplier-header-main">
                <div className="supplier-header-icon-box">
                  <Building2
                    size={28}
                    strokeWidth={2.2}
                  />
                </div>
                <div className="supplier-header-text">
                  <h1>Quản Lý Nhà Cung Cấp</h1>
                </div>
              </div>

              <div className="supplier-header-actions">
                <button
                  type="button"
                  className="sup-btn sup-btn-primary"
                  onClick={handleOpenAdd}
                  aria-label="Thêm nhà cung cấp"
                >
                  <Plus size={18} />
                  <span>Thêm</span>
                </button>
              </div>
            </section>

            {/* KPI Metrics Cards */}
            <section className="supplier-kpi-grid">
              <article
                className={`supplier-kpi-card kpi-purple ${statusFilter === 'all' ? 'active-kpi' : ''}`}
                onClick={() => {
                  setStatusFilter('all');
                  setPage(1);
                }}
                title="Nhấp để hiển thị toàn bộ nhà cung cấp"
              >
                <div className="supplier-kpi-content">
                  <span className="supplier-kpi-label">Tổng nhà cung cấp</span>
                  <strong className="supplier-kpi-value">
                    {String(kpis.total).padStart(2, '0')}
                  </strong>
                  <span className="supplier-kpi-badge kpi-badge-purple">
                    Toàn bộ danh bạ
                  </span>
                </div>
                <div className="supplier-kpi-icon">
                  <Building2
                    size={24}
                    strokeWidth={2}
                  />
                </div>
              </article>

              <article
                className={`supplier-kpi-card kpi-green ${statusFilter === 'Active' ? 'active-kpi' : ''}`}
                onClick={() => {
                  setStatusFilter('Active');
                  setPage(1);
                }}
                title="Nhấp để lọc danh sách Đang hợp tác"
              >
                <div className="supplier-kpi-content">
                  <span className="supplier-kpi-label">Đang hợp tác</span>
                  <strong className="supplier-kpi-value">
                    {String(kpis.active).padStart(2, '0')}
                  </strong>
                  <span className="supplier-kpi-badge kpi-badge-green">
                    Sẵn sàng đặt hàng
                  </span>
                </div>
                <div className="supplier-kpi-icon">
                  <CheckCircle2
                    size={24}
                    strokeWidth={2}
                  />
                </div>
              </article>

              <article
                className={`supplier-kpi-card kpi-orange ${statusFilter === 'Inactive' ? 'active-kpi' : ''}`}
                onClick={() => {
                  setStatusFilter('Inactive');
                  setPage(1);
                }}
                title="Nhấp để lọc danh sách Tạm ngừng"
              >
                <div className="supplier-kpi-content">
                  <span className="supplier-kpi-label">Tạm ngừng hợp tác</span>
                  <strong className="supplier-kpi-value">
                    {String(kpis.inactive).padStart(2, '0')}
                  </strong>
                  <span className="supplier-kpi-badge kpi-badge-orange">
                    Đang tạm dừng
                  </span>
                </div>
                <div className="supplier-kpi-icon">
                  <Clock3
                    size={24}
                    strokeWidth={2}
                  />
                </div>
              </article>

              <article className="supplier-kpi-card kpi-blue">
                <div className="supplier-kpi-content">
                  <span className="supplier-kpi-label">Đầy đủ liên hệ</span>
                  <strong className="supplier-kpi-value">
                    {String(kpis.hasContact).padStart(2, '0')}
                  </strong>
                  <span className="supplier-kpi-badge kpi-badge-blue">
                    {kpis.contactRate}% có SĐT/Email
                  </span>
                </div>
                <div className="supplier-kpi-icon">
                  <Phone
                    size={24}
                    strokeWidth={2}
                  />
                </div>
              </article>
            </section>

            {/* Filter and Search Bar */}
            <section className="supplier-filter-container">
              <div className="supplier-search-wrapper">
                <Search
                  size={18}
                  className="supplier-search-icon"
                />
                <input
                  type="text"
                  className="supplier-search-input"
                  aria-label="Tìm nhà cung cấp"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm theo tên nhà cung cấp, mã NCC, số điện thoại, email, địa chỉ..."
                />
                {search && (
                  <button
                    type="button"
                    className="supplier-search-clear"
                    onClick={() => {
                      setSearch('');
                      setPage(1);
                    }}
                    title="Xóa tìm kiếm"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            </section>

            {/* Main Data Table Card */}
            <section className="supplier-table-card">
              <div className="supplier-table-header">
                <div className="supplier-table-title">
                  <h2>Danh sách đối tác cung ứng</h2>
                  <span className="supplier-table-counter">
                    {filteredSuppliers.length} nhà cung cấp
                  </span>
                </div>

                {(search || statusFilter !== 'all') && (
                  <button
                    type="button"
                    className="sup-btn sup-btn-secondary"
                    style={{ height: 32, padding: '0 12px', fontSize: 12.5 }}
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                      setPage(1);
                    }}
                  >
                    <RotateCcw size={13} />
                    <span>Đặt lại bộ lọc</span>
                  </button>
                )}
              </div>

              <div className="supplier-table-responsive">
                <table className="supplier-modern-table">
                  <thead>
                    <tr>
                      <th scope="col">STT</th>
                      <th scope="col">Mã NCC</th>
                      <th scope="col">Nhà Cung Cấp</th>
                      <th scope="col">Số Điện Thoại</th>
                      <th scope="col">Email</th>
                      <th scope="col">Địa Chỉ Trụ Sở</th>
                      <th scope="col">Trạng Thái</th>
                      <th scope="col">Ngày Tạo</th>
                      <th scope="col">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <UnifiedTableLoading
                        colSpan={9}
                        message="Đang nạp dữ liệu nhà cung cấp..."
                      />
                    ) : paginatedSuppliers.length === 0 ? (
                      <tr className="supplier-state-row">
                        <td colSpan={9}>
                          <div className="supplier-state-empty">
                            <div className="supplier-empty-graphic">
                              <Building2 size={36} />
                            </div>
                            <h3>Không tìm thấy nhà cung cấp nào</h3>
                            <p>
                              {search || statusFilter !== 'all'
                                ? 'Không có kết quả nào phù hợp với bộ lọc hiện tại. Vui lòng thử tìm từ khóa khác hoặc bỏ bộ lọc.'
                                : "Hệ thống chưa có hồ sơ nhà cung cấp nào. Nhấp 'Thêm Nhà Cung Cấp' để thiết lập đối tác đầu tiên."}
                            </p>
                            {search || statusFilter !== 'all' ? (
                              <button
                                type="button"
                                className="sup-btn sup-btn-secondary"
                                onClick={() => {
                                  setSearch('');
                                  setStatusFilter('all');
                                  setPage(1);
                                }}
                              >
                                Xóa bộ lọc tìm kiếm
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="sup-btn sup-btn-primary"
                                onClick={handleOpenAdd}
                              >
                                <Plus size={16} /> Thêm nhà cung cấp mới
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      paginatedSuppliers.map((item, index) => {
                        const rowNumber = (page - 1) * PAGE_SIZE + index + 1;
                        const isActive = item.status === 'Active';
                        const { hasActive, activeContracts, activeInvoices } =
                          getActiveSupplierWorkflows(item);
                        const activeDetailsSummary = [
                          activeContracts.length > 0
                            ? `${activeContracts.length} Hợp đồng (${activeContracts.map((c) => c.contractNo).join(', ')})`
                            : null,
                          activeInvoices.length > 0
                            ? `${activeInvoices.length} Invoice (${activeInvoices.map((i) => i.invoiceNo).join(', ')})`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' và ');
                        const initials = getInitials(item.supplierName);
                        const avatarGrad = getAvatarGradient(
                          item.supplierName || String(item.supplierId),
                        );

                        return (
                          <tr key={item.supplierId}>
                            <td className="supplier-cell-stt">{rowNumber}</td>

                            <td
                              className="supplier-code-cell"
                              data-label="Mã NCC"
                            >
                              {item.supplierCode ? (
                                <span className="supplier-cell-code">{item.supplierCode}</span>
                              ) : (
                                <span style={{ color: '#94a3b8' }}>—</span>
                              )}
                            </td>

                            <td className="supplier-name-cell">
                              <div className="supplier-info-cell">
                                <div
                                  className="supplier-avatar-badge"
                                  style={{ background: avatarGrad }}
                                >
                                  {initials}
                                </div>
                                <div className="supplier-name-container">
                                  <span className="supplier-primary-name">{item.supplierName}</span>
                                  <span className="supplier-sub-meta">
                                    ID: #{item.supplierId}</span>
                                </div>
                              </div>
                            </td>

                            <td
                              className="supplier-contact-cell"
                              data-label="Điện thoại"
                            >
                              {item.phone ? (
                                <a
                                  href={`tel:${item.phone}`}
                                  className="supplier-link-contact"
                                  title="Gọi điện"
                                >
                                  <Phone size={13} />
                                  <span>{item.phone}</span>
                                </a>
                              ) : (
                                <span className="supplier-empty-contact">Chưa có</span>
                              )}
                            </td>

                            <td
                              className="supplier-contact-cell"
                              data-label="Email"
                            >
                              {item.email ? (
                                <a
                                  href={`mailto:${item.email}`}
                                  className="supplier-link-contact"
                                  title={`Gửi email đến ${item.email}`}
                                >
                                  <Mail size={13} />
                                  <span>{item.email}</span>
                                </a>
                              ) : (
                                <span className="supplier-empty-contact">Chưa có</span>
                              )}
                            </td>

                            <td
                              className="supplier-address-cell"
                              data-label="Địa chỉ"
                            >
                              {item.address ? (
                                <div
                                  className="supplier-address-box"
                                  title={item.address}
                                >
                                  <MapPin
                                    size={14}
                                    className="supplier-address-icon"
                                  />
                                  <span>{item.address}</span>
                                </div>
                              ) : (
                                <span className="supplier-empty-contact">Chưa có</span>
                              )}
                            </td>

                            <td
                              className="supplier-status-cell"
                              data-label="Trạng thái"
                            >
                              <button
                                type="button"
                                className={`supplier-pill-badge ${isActive ? 'supplier-badge-active' : 'supplier-badge-inactive'}${isActive && hasActive ? ' disabled' : ''}`}
                                onClick={async () => {
                                  if (isActive && hasActive) {
                                    await modal.alert(
                                      `Không thể ngừng hợp tác với "${item.supplierName}" do đang có ${activeDetailsSummary} đang thực hiện.`,
                                      'Không thể ngừng hợp tác',
                                      { variant: 'warning' },
                                    );
                                    return;
                                  }
                                  handleToggleStatus(item);
                                }}
                                style={
                                  isActive && hasActive
                                    ? { opacity: 0.7, cursor: 'not-allowed' }
                                    : { cursor: 'pointer' }
                                }
                                title={
                                  isActive && hasActive
                                    ? `Đang có ${activeDetailsSummary} đang thực hiện, không thể ngừng hợp tác`
                                    : 'Nhấp để chuyển đổi trạng thái hoạt động'
                                }
                              >
                                <span className="supplier-badge-dot" />
                                <span>{isActive ? 'Đang hợp tác' : 'Tạm ngừng'}</span>
                              </button>
                            </td>

                            <td
                              className="supplier-date-cell"
                              data-label="Ngày tạo"
                            >
                              {item.createdAt
                                ? new Date(item.createdAt).toLocaleDateString('vi-VN')
                                : '—'}
                            </td>

                            <td className="supplier-actions-cell">
                              <div className="supplier-actions-cluster">
                                <button
                                  type="button"
                                  className="sup-action-icon-btn sup-action-view"
                                  onClick={() => handleOpenDetail(item)}
                                  title="Xem hồ sơ chi tiết"
                                  aria-label={`Xem hồ sơ ${item.supplierName}`}
                                >
                                  <Eye size={15} />
                                  <span className="sup-action-label">Xem</span>
                                </button>

                                <button
                                  type="button"
                                  className="sup-action-icon-btn sup-action-edit"
                                  onClick={() => handleOpenEdit(item)}
                                  title="Chỉnh sửa thông tin"
                                  aria-label={`Chỉnh sửa ${item.supplierName}`}
                                >
                                  <Pencil size={15} />
                                  <span className="sup-action-label">Sửa</span>
                                </button>

                                {isActive ? (
                                  <button
                                    type="button"
                                    className="sup-action-icon-btn sup-action-delete"
                                    disabled={hasActive}
                                    aria-label={`Ngừng hợp tác với ${item.supplierName}`}
                                    style={
                                      hasActive
                                        ? { opacity: 0.35, cursor: 'not-allowed', color: '#94a3b8' }
                                        : {}
                                    }
                                    onClick={() => !hasActive && handleDelete(item)}
                                    title={
                                      hasActive
                                        ? `Không thể ngừng hợp tác do đang có ${activeDetailsSummary} đang thực hiện`
                                        : 'Ngừng hợp tác / Vô hiệu hóa'
                                    }
                                  >
                                    <Trash2 size={15} />
                                    <span className="sup-action-label">Ngừng</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="sup-action-icon-btn sup-action-restore"
                                    onClick={() => handleToggleStatus(item)}
                                    title="Khôi phục trạng thái hợp tác"
                                    aria-label={`Khôi phục hợp tác với ${item.supplierName}`}
                                  >
                                    <RotateCcw size={15} />
                                    <span className="sup-action-label">Khôi phục</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination controls */}
              {filteredSuppliers.length > 0 && (
                <div className="supplier-pagination-bar">
                  <PaginationSummary
                    count={paginatedSuppliers.length}
                    total={filteredSuppliers.length}
                    label="nhà cung cấp"
                  />

                  <Pagination
                    page={page}
                    totalPages={totalPages}
                    onChange={setPage}
                  />
                </div>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Modal: Thêm Mới / Chỉnh Sửa Nhà Cung Cấp */}
      {isFormOpen && (
        <div className="supplier-modal-backdrop">
          <form
            className="supplier-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-form-title"
            onSubmit={handleSubmitForm}
          >
            <div className="supplier-modal-header">
              <div className="supplier-modal-header-info">
                <div className="supplier-modal-icon-badge">
                  {modalMode === 'add' ? <Plus size={22} /> : <Pencil size={20} />}
                </div>
                <div className="supplier-modal-title-group">
                  <h2 id="supplier-form-title">
                    {modalMode === 'add' ? 'Thêm Nhà Cung Cấp Mới' : 'Cập Nhật Nhà Cung Cấp'}
                  </h2>
                  <p>
                    {modalMode === 'add'
                      ? 'Thiết lập đối tác cung cấp nhạc cụ, linh kiện cho hệ thống PianoBeauty'
                      : `Chỉnh sửa thông tin đối tác: ${formData.supplierName}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="supplier-modal-close-btn"
                aria-label="Đóng form nhà cung cấp"
                onClick={() => setIsFormOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="supplier-modal-body">
              {formError && (
                <div
                  className="supplier-banner-alert sup-alert-error"
                  style={{ marginBottom: 18 }}
                >
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="supplier-form-grid">
                {/* Tên nhà cung cấp */}
                <div className="supplier-form-col-full sup-field-group">
                  <label className="sup-field-label">
                    Tên nhà cung cấp <span className="sup-req">*</span>
                  </label>
                  <div className="sup-input-box">
                    <Building2
                      size={16}
                      className="sup-input-box-icon"
                    />
                    <input
                      required
                      autoFocus
                      value={formData.supplierName}
                      onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                      placeholder="VD: Yamaha Corporation, Kawai Musical Instruments..."
                    />
                  </div>
                </div>

                {/* Mã nhà cung cấp */}
                <div className="sup-field-group">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <label className="sup-field-label">Mã nhà cung cấp</label>
                    <button
                      type="button"
                      className="sup-btn-gen-code"
                      onClick={handleAutoGenerateCode}
                      title="Tự động tạo mã dựa theo tên"
                    >
                      <Sparkles size={12} />
                      <span>Gợi ý mã</span>
                    </button>
                  </div>
                  <div className="sup-input-box">
                    <input
                      value={formData.supplierCode}
                      onChange={(e) => setFormData({ ...formData, supplierCode: e.target.value })}
                      placeholder="VD: NCC-YAMAHA, NCC-KAWAI..."
                    />
                  </div>
                </div>

                {/* Trạng thái hợp tác */}
                <div className="sup-field-group">
                  <label className="sup-field-label">Trạng thái hợp tác</label>
                  <div
                    className={`sup-radio-cards-row${modalMode === 'add' ? ' sup-status-fixed' : ''}`}
                  >
                    <div
                      className={`sup-radio-card ${modalMode === 'add' || formData.status === 'Active' ? 'selected card-active' : ''}`}
                      onClick={
                        modalMode === 'edit'
                          ? () => setFormData({ ...formData, status: 'Active' })
                          : undefined
                      }
                    >
                      <CheckCircle2 size={16} />
                      <span>Đang hợp tác</span>
                    </div>

                    {modalMode === 'edit' &&
                      (() => {
                        const editingSupplier = editingId
                          ? suppliers.find((s) => s.supplierId === editingId)
                          : null;
                        const { hasActive, activeContracts, activeInvoices } =
                          getActiveSupplierWorkflows(editingSupplier);
                        const activeDetails = [
                          activeContracts.length > 0
                            ? `${activeContracts.length} Hợp đồng (${activeContracts.map((c) => c.contractNo).join(', ')})`
                            : null,
                          activeInvoices.length > 0
                            ? `${activeInvoices.length} Invoice (${activeInvoices.map((i) => i.invoiceNo).join(', ')})`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' và ');

                        return (
                          <div
                            className={`sup-radio-card ${formData.status === 'Inactive' ? 'selected card-inactive' : ''}`}
                            style={hasActive ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                            onClick={async () => {
                              if (hasActive) {
                                await modal.alert(
                                  `Không thể chọn Tạm ngừng do nhà cung cấp đang có ${activeDetails} đang thực hiện.`,
                                  'Không thể tạm ngừng',
                                  { variant: 'warning' },
                                );
                                return;
                              }
                              setFormData({ ...formData, status: 'Inactive' });
                            }}
                            title={
                              hasActive
                                ? `Đang có ${activeDetails} đang thực hiện, không thể chọn Tạm ngừng`
                                : ''
                            }
                          >
                            <Clock3 size={16} />
                            <span>Tạm ngừng</span>
                          </div>
                        );
                      })()}
                  </div>

                  {editingId &&
                    (() => {
                      const editingSupplier = suppliers.find((s) => s.supplierId === editingId);
                      const { hasActive, activeContracts, activeInvoices } =
                        getActiveSupplierWorkflows(editingSupplier);
                      if (!hasActive) {
                        return null;
                      }
                      return (
                        <div
                          style={{
                            fontSize: '12px',
                            color: '#b45309',
                            background: '#fef3c7',
                            border: '1px solid #fde68a',
                            padding: '6px 10px',
                            borderRadius: '6px',
                            marginTop: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <AlertCircle
                            size={14}
                            style={{ flexShrink: 0 }}
                          />
                          <span>Đang có {activeContracts.length > 0 ? `${activeContracts.length} Hợp đồng` : ''} {activeInvoices.length > 0 ? `${activeInvoices.length} Invoice` : ''} đang thực hiện — Không thể ngừng hợp tác.</span>
                        </div>
                      );
                    })()}
                </div>

                {/* Số điện thoại */}
                <div className="sup-field-group">
                  <label className="sup-field-label">Số điện thoại liên hệ</label>
                  <div className="sup-input-box">
                    <Phone
                      size={16}
                      className="sup-input-box-icon"
                    />
                    <input
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="VD: +81-53-460-1111, 0901234567..."
                    />
                  </div>
                </div>

                {/* Email */}
                <div className="sup-field-group">
                  <label className="sup-field-label">Email liên hệ</label>
                  <div className="sup-input-box">
                    <Mail
                      size={16}
                      className="sup-input-box-icon"
                    />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="VD: contact@yamaha.jp, partner@kawai.com..."
                    />
                  </div>
                </div>

                {/* Địa chỉ trụ sở */}
                <div className="supplier-form-col-full sup-field-group">
                  <label className="sup-field-label">Địa chỉ trụ sở / kho đối tác</label>
                  <textarea
                    className="sup-textarea"
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="VD: 10-1, Nakazawa-cho, Naka-ku, Hamamatsu, Shizuoka 430-8650, Japan..."
                  />
                </div>
              </div>
            </div>

            <div className="supplier-modal-footer">
              <button
                type="button"
                className="sup-btn sup-btn-secondary"
                onClick={() => setIsFormOpen(false)}
                disabled={submitting}
              >
                Hủy bỏ
              </button>

              <button
                type="submit"
                className="sup-btn sup-btn-primary"
                disabled={submitting}
              >
                {submitting
                  ? 'Đang lưu...'
                  : modalMode === 'add'
                    ? 'Tạo Nhà Cung Cấp'
                    : 'Lưu Thay Đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Xem Chi Tiết Hồ Sơ Nhà Cung Cấp */}
      {isDetailOpen && detailItem && (
        <div className="supplier-modal-backdrop">
          <div
            className="supplier-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="supplier-detail-title"
            style={{ maxWidth: 620 }}
          >
            <div className="supplier-modal-header">
              <div className="supplier-modal-header-info">
                <div className="supplier-modal-icon-badge">
                  <Building2 size={22} />
                </div>
                <div className="supplier-modal-title-group">
                  <h2 id="supplier-detail-title">Hồ Sơ Nhà Cung Cấp</h2>
                  <p>Thông tin định danh và liên hệ chính thức của đối tác</p>
                </div>
              </div>

              <button
                type="button"
                className="supplier-modal-close-btn"
                aria-label="Đóng hồ sơ nhà cung cấp"
                onClick={() => setIsDetailOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="supplier-modal-body">
              {/* Profile Hero Box */}
              <div className="supplier-detail-profile-hero">
                <div
                  className="supplier-detail-large-avatar"
                  style={{
                    background: getAvatarGradient(
                      detailItem.supplierName || String(detailItem.supplierId),
                    ),
                  }}
                >
                  {getInitials(detailItem.supplierName)}
                </div>
                <div className="supplier-detail-main-info">
                  <h3 className="supplier-detail-title-large">{detailItem.supplierName}</h3>
                  <div className="supplier-detail-badges-row">
                    {detailItem.supplierCode && (
                      <span className="supplier-cell-code">{detailItem.supplierCode}</span>
                    )}
                    <span
                      className={`supplier-pill-badge ${
                        detailItem.status === 'Active'
                          ? 'supplier-badge-active'
                          : 'supplier-badge-inactive'
                      }`}
                    >
                      <span className="supplier-badge-dot" />
                      <span>{detailItem.status === 'Active' ? 'Đang hợp tác' : 'Tạm ngừng'}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="supplier-detail-section-title">Thông tin liên lạc</div>
              <div className="supplier-detail-grid-cards">
                <div className="supplier-detail-info-box">
                  <div className="supplier-detail-info-label">
                    <Phone size={14} /> Số điện thoại
                  </div>
                  <div className="supplier-detail-info-val">
                    {detailItem.phone ? (
                      <a
                        href={`tel:${detailItem.phone}`}
                        className="supplier-link-contact"
                        style={{ padding: 0 }}
                      >
                        {detailItem.phone}
                      </a>
                    ) : (
                      <span className="supplier-empty-contact">Chưa cập nhật</span>
                    )}
                  </div>
                </div>

                <div className="supplier-detail-info-box">
                  <div className="supplier-detail-info-label">
                    <Mail size={14} /> Hòm thư điện tử
                  </div>
                  <div className="supplier-detail-info-val">
                    {detailItem.email ? (
                      <a
                        href={`mailto:${detailItem.email}`}
                        className="supplier-link-contact"
                        style={{ padding: 0 }}
                      >
                        {detailItem.email}
                      </a>
                    ) : (
                      <span className="supplier-empty-contact">Chưa cập nhật</span>
                    )}
                  </div>
                </div>

                <div
                  className="supplier-detail-info-box"
                  style={{ gridColumn: '1 / -1' }}
                >
                  <div className="supplier-detail-info-label">
                    <MapPin size={14} /> Địa chỉ trụ sở / kho bãi
                  </div>
                  <div className="supplier-detail-info-val">
                    {detailItem.address || (
                      <span className="supplier-empty-contact">Chưa cập nhật địa chỉ trụ sở</span>
                    )}
                  </div>
                </div>
              </div>

              {/* System Audit Information */}
              <div className="supplier-detail-section-title">Thông tin hệ thống</div>
              <div className="supplier-detail-grid-cards">
                <div className="supplier-detail-info-box">
                  <div className="supplier-detail-info-label">
                    <Calendar size={14} /> Ngày tạo hồ sơ
                  </div>
                  <div
                    className="supplier-detail-info-val"
                    style={{ fontWeight: 500, color: '#334155' }}
                  >
                    {detailItem.createdAt
                      ? new Date(detailItem.createdAt).toLocaleString('vi-VN')
                      : '—'}
                  </div>
                </div>

                <div className="supplier-detail-info-box">
                  <div className="supplier-detail-info-label">
                    <Clock3 size={14} /> Lần cập nhật cuối
                  </div>
                  <div
                    className="supplier-detail-info-val"
                    style={{ fontWeight: 500, color: '#334155' }}
                  >
                    {detailItem.updatedAt
                      ? new Date(detailItem.updatedAt).toLocaleString('vi-VN')
                      : '—'}
                  </div>
                </div>
              </div>
            </div>

            <div className="supplier-modal-footer">
              <button
                type="button"
                className="sup-btn sup-btn-secondary"
                onClick={() => setIsDetailOpen(false)}
              >
                Đóng
              </button>

              <button
                type="button"
                className="sup-btn sup-btn-primary"
                onClick={() => {
                  setIsDetailOpen(false);
                  handleOpenEdit(detailItem);
                }}
              >
                <Pencil size={15} />
                <span>Chỉnh Sửa Hồ Sơ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
