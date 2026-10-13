import { useEffect, useMemo, useState } from "react";
import {
  Truck,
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
} from "lucide-react";
import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { supplierService } from "../../api/supplyService.js";
import { apiErrorMessage } from "../../api/apiError.js";
import "./PersonnelManagement.css";
import "./SupplierManagement.css";

const PAGE_SIZE = 10;

const EMPTY_FORM = {
  supplierCode: "",
  supplierName: "",
  phone: "",
  email: "",
  address: "",
  status: "Active",
};

export default function SupplierManagement() {
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Filters & Search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [page, setPage] = useState(1);

  // Form Modal (Add / Edit)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [modalMode, setModalMode] = useState("add"); // 'add' | 'edit'
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Detail Modal
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  // Load suppliers
  const loadSuppliers = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await supplierService.getAll();
      setSuppliers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể tải danh sách nhà cung cấp."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  // Filtered & Sorted suppliers
  const filteredSuppliers = useMemo(() => {
    return suppliers.filter((s) => {
      // Status filter
      if (statusFilter !== "all" && s.status !== statusFilter) {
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
  }, [filteredSuppliers, page]);

  // Adjust page if current page exceeds total pages
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // KPI Statistics
  const kpis = useMemo(() => {
    const total = suppliers.length;
    const active = suppliers.filter((s) => s.status === "Active").length;
    const inactive = suppliers.filter((s) => s.status === "Inactive").length;
    const hasContact = suppliers.filter((s) => s.phone || s.email).length;
    return { total, active, inactive, hasContact };
  }, [suppliers]);

  // Notification helper
  const showToast = (msg) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(""), 4000);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData(EMPTY_FORM);
    setEditingId(null);
    setModalMode("add");
    setFormError("");
    setIsFormOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setFormData({
      supplierCode: item.supplierCode || "",
      supplierName: item.supplierName || "",
      phone: item.phone || "",
      email: item.email || "",
      address: item.address || "",
      status: item.status || "Active",
    });
    setEditingId(item.supplierId);
    setModalMode("edit");
    setFormError("");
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
    // Clean name into acronym or uppercase prefix
    const clean = formData.supplierName
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9\s]/g, "")
      .trim();
    const words = clean.split(/\s+/).filter(Boolean);
    let codePart = "";
    if (words.length >= 2) {
      codePart = words.map((w) => w[0]).join("").toUpperCase();
    } else if (words.length === 1) {
      codePart = words[0].slice(0, 6).toUpperCase();
    } else {
      codePart = "SUP";
    }
    setFormData((prev) => ({ ...prev, supplierCode: `NCC-${codePart}` }));
  };

  // Submit Add / Edit Form
  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!formData.supplierName.trim()) {
      setFormError("Vui lòng nhập tên nhà cung cấp.");
      return;
    }

    if (formData.email?.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email.trim())) {
        setFormError("Định dạng email không hợp lệ.");
        return;
      }
    }

    const payload = {
      supplierCode: formData.supplierCode.trim() || null,
      supplierName: formData.supplierName.trim(),
      phone: formData.phone.trim() || null,
      email: formData.email.trim() || null,
      address: formData.address.trim() || null,
      status: formData.status || "Active",
    };

    setSubmitting(true);
    try {
      if (modalMode === "add") {
        await supplierService.create(payload);
        showToast(`Đã thêm mới nhà cung cấp "${payload.supplierName}".`);
      } else {
        await supplierService.update(editingId, payload);
        showToast(`Đã cập nhật nhà cung cấp "${payload.supplierName}".`);
      }
      setIsFormOpen(false);
      await loadSuppliers();
    } catch (err) {
      setFormError(apiErrorMessage(err, "Không thể lưu thông tin nhà cung cấp."));
    } finally {
      setSubmitting(false);
    }
  };

  // Delete / Soft-delete
  const handleDelete = async (item) => {
    const isCurrentlyActive = item.status === "Active";
    const promptMsg = isCurrentlyActive
      ? `Bạn có chắc chắn muốn ngừng hợp tác và vô hiệu hóa nhà cung cấp "${item.supplierName}"?`
      : `Bạn có chắc chắn muốn xóa nhà cung cấp "${item.supplierName}"?`;

    if (!window.confirm(promptMsg)) return;

    try {
      await supplierService.remove(item.supplierId);
      showToast(`Đã cập nhật trạng thái nhà cung cấp "${item.supplierName}".`);
      await loadSuppliers();
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể cập nhật nhà cung cấp."));
    }
  };

  // Quick Toggle Status
  const handleToggleStatus = async (item) => {
    const newStatus = item.status === "Active" ? "Inactive" : "Active";
    try {
      await supplierService.update(item.supplierId, {
        supplierCode: item.supplierCode,
        supplierName: item.supplierName,
        phone: item.phone,
        email: item.email,
        address: item.address,
        status: newStatus,
      });
      showToast(`Đã chuyển nhà cung cấp "${item.supplierName}" sang ${newStatus === "Active" ? "Đang hợp tác" : "Tạm ngừng"}.`);
      await loadSuppliers();
    } catch (err) {
      setError(apiErrorMessage(err, "Không thể đổi trạng thái nhà cung cấp."));
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredSuppliers.length === 0) {
      alert("Không có dữ liệu nhà cung cấp để xuất.");
      return;
    }
    const headers = ["STT", "Mã NCC", "Tên nhà cung cấp", "Số điện thoại", "Email", "Địa chỉ", "Trạng thái", "Ngày tạo"];
    const rows = filteredSuppliers.map((s, index) => [
      index + 1,
      `"${s.supplierCode || ""}"`,
      `"${s.supplierName || ""}"`,
      `"${s.phone || ""}"`,
      `"${s.email || ""}"`,
      `"${s.address ? s.address.replace(/"/g, '""') : ""}"`,
      s.status === "Active" ? "Đang hợp tác" : "Ngừng hợp tác",
      s.createdAt ? new Date(s.createdAt).toLocaleDateString("vi-VN") : "",
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Danh_Sach_Nha_Cung_Cap_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />

        <div className="personnel-content">
          {/* Success Toast */}
          {successMessage && (
            <div className="supplier-toast-success">
              <CheckCircle2 size={18} />
              <span>{successMessage}</span>
              <button
                type="button"
                className="personnel-modal-close"
                style={{ marginLeft: "auto", width: 24, height: 24 }}
                onClick={() => setSuccessMessage("")}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Error Alert */}
          {error && (
            <div className="personnel-form-error" style={{ marginBottom: 16 }}>
              <AlertCircle size={18} />
              <span>{error}</span>
              <button
                type="button"
                className="personnel-modal-close"
                style={{ marginLeft: "auto", width: 24, height: 24 }}
                onClick={() => setError("")}
              >
                <X size={14} />
              </button>
            </div>
          )}

          {/* Top Page Header */}
          <section className="personnel-header">
            <div className="personnel-title">
              <span className="personnel-title-mark" />
              <div>
                <h1>Quản Lý Nhà Cung Cấp</h1>
                <p>Hệ thống PianoBeauty / Quản lý nhập hàng / Danh bạ đối tác cung ứng</p>
              </div>
            </div>

            <div style={{ display: "flex", gap: "10px" }}>
              <button
                type="button"
                className="personnel-secondary-button"
                onClick={loadSuppliers}
                disabled={loading}
                title="Làm mới dữ liệu"
              >
                <RefreshCw size={16} className={loading ? "wl-spin" : ""} />
                <span>Làm mới</span>
              </button>

              <button
                type="button"
                className="personnel-secondary-button"
                onClick={handleExportCSV}
                title="Xuất danh sách ra file CSV"
              >
                <Download size={16} />
                <span>Xuất CSV</span>
              </button>

              <button
                type="button"
                className="personnel-primary-button"
                onClick={handleOpenAdd}
              >
                <Plus size={17} />
                <span>Thêm Nhà Cung Cấp</span>
              </button>
            </div>
          </section>

          {/* KPI Stats Cards */}
          <section className="personnel-stats">
            <article className="personnel-stat-card stat-purple">
              <div className="personnel-stat-info">
                <span>Tổng nhà cung cấp</span>
                <strong>{String(kpis.total).padStart(2, "0")}</strong>
              </div>
              <div className="personnel-stat-icon">
                <Building2 size={21} strokeWidth={2.1} />
              </div>
            </article>

            <article className="personnel-stat-card stat-green">
              <div className="personnel-stat-info">
                <span>Đang hợp tác</span>
                <strong>{String(kpis.active).padStart(2, "0")}</strong>
              </div>
              <div className="personnel-stat-icon">
                <CheckCircle2 size={21} strokeWidth={2.1} />
              </div>
            </article>

            <article className="personnel-stat-card stat-orange">
              <div className="personnel-stat-info">
                <span>Tạm ngừng hợp tác</span>
                <strong>{String(kpis.inactive).padStart(2, "0")}</strong>
              </div>
              <div className="personnel-stat-icon">
                <Clock3 size={21} strokeWidth={2.1} />
              </div>
            </article>

            <article className="personnel-stat-card stat-blue">
              <div className="personnel-stat-info">
                <span>Có thông tin liên hệ</span>
                <strong>{String(kpis.hasContact).padStart(2, "0")}</strong>
              </div>
              <div className="personnel-stat-icon">
                <Truck size={21} strokeWidth={2.1} />
              </div>
            </article>
          </section>

          {/* Filter Bar */}
          <section className="personnel-filters">
            <div className="personnel-filter-row personnel-filter-top">
              <label className="personnel-field" style={{ flex: 2 }}>
                <span>Tìm kiếm nhà cung cấp</span>
                <div className="personnel-input-wrapper">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm theo tên, mã NCC, số điện thoại, email, địa chỉ..."
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      style={{ background: "none", border: "none", cursor: "pointer", color: "#94a3b8" }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </label>

              <label className="personnel-field" style={{ flex: 1 }}>
                <span>Trạng thái hoạt động</span>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="Active">Đang hợp tác (Active)</option>
                  <option value="Inactive">Tạm ngừng (Inactive)</option>
                </select>
              </label>
            </div>
          </section>

          {/* Main Data Table Card */}
          <section className="personnel-table-card">
            <div className="personnel-table-heading">
              <div className="personnel-table-title">
                <div className="personnel-table-title-icon">
                  <Truck size={19} />
                </div>
                <div>
                  <h2>Danh sách nhà cung cấp ({filteredSuppliers.length})</h2>
                  <p>Quản lý hồ sơ đối tác nhập đàn, phụ kiện và linh kiện</p>
                </div>
              </div>
            </div>

            <div className="personnel-table-wrapper">
              <table className="personnel-table">
                <thead>
                  <tr>
                    <th style={{ width: 50, textAlign: "center" }}>STT</th>
                    <th style={{ width: 140 }}>Mã NCC</th>
                    <th>Tên Nhà Cung Cấp</th>
                    <th style={{ width: 150 }}>Số Điện Thoại</th>
                    <th style={{ width: 220 }}>Email</th>
                    <th>Địa Chỉ</th>
                    <th style={{ width: 140, textAlign: "center" }}>Trạng Thái</th>
                    <th style={{ width: 120 }}>Ngày Tạo</th>
                    <th style={{ width: 130, textAlign: "center" }}>Thao Tác</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={9} style={{ textAlign: "center", padding: "40px" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: 10, color: "#64748b" }}>
                          <RefreshCw size={20} className="wl-spin" />
                          <span>Đang tải danh sách nhà cung cấp...</span>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedSuppliers.length === 0 ? (
                    <tr>
                      <td colSpan={9}>
                        <div className="supplier-empty-state">
                          <Building2 size={44} className="supplier-empty-icon" />
                          <h3>Không tìm thấy nhà cung cấp nào</h3>
                          <p>
                            {search || statusFilter !== "all"
                              ? "Không có kết quả phù hợp với điều kiện tìm kiếm. Hãy thử bỏ bớt bộ lọc."
                              : "Hệ thống chưa có nhà cung cấp nào. Nhấp vào nút 'Thêm Nhà Cung Cấp' để tạo mới."}
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedSuppliers.map((item, index) => {
                      const rowNumber = (page - 1) * PAGE_SIZE + index + 1;
                      const isActive = item.status === "Active";

                      return (
                        <tr key={item.supplierId}>
                          <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600 }}>
                            {rowNumber}
                          </td>

                          <td>
                            {item.supplierCode ? (
                              <span className="supplier-code-badge">{item.supplierCode}</span>
                            ) : (
                              <span style={{ color: "#94a3b8" }}>—</span>
                            )}
                          </td>

                          <td>
                            <div className="supplier-name-cell">
                              <span className="supplier-name-main">{item.supplierName}</span>
                              <span className="supplier-meta-sub">ID: #{item.supplierId}</span>
                            </div>
                          </td>

                          <td>
                            {item.phone ? (
                              <a href={`tel:${item.phone}`} className="supplier-contact-link">
                                <Phone size={13} />
                                <span>{item.phone}</span>
                              </a>
                            ) : (
                              <span className="supplier-contact-empty">Chưa có</span>
                            )}
                          </td>

                          <td>
                            {item.email ? (
                              <a href={`mailto:${item.email}`} className="supplier-contact-link">
                                <Mail size={13} />
                                <span title={item.email}>{item.email}</span>
                              </a>
                            ) : (
                              <span className="supplier-contact-empty">Chưa có</span>
                            )}
                          </td>

                          <td>
                            {item.address ? (
                              <div className="supplier-address-cell" title={item.address}>
                                <MapPin size={14} className="supplier-address-icon" />
                                <span>{item.address}</span>
                              </div>
                            ) : (
                              <span className="supplier-contact-empty">Chưa có</span>
                            )}
                          </td>

                          <td style={{ textAlign: "center" }}>
                            <span
                              className={`personnel-status-badge ${
                                isActive ? "status-active" : "status-inactive"
                              }`}
                              style={{ cursor: "pointer" }}
                              onClick={() => handleToggleStatus(item)}
                              title="Nhấp để đổi trạng thái"
                            >
                              {isActive ? "Đang hợp tác" : "Ngừng hợp tác"}
                            </span>
                          </td>

                          <td style={{ fontSize: 13, color: "#64748b" }}>
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString("vi-VN")
                              : "—"}
                          </td>

                          <td>
                            <div className="supplier-actions-group" style={{ justifyContent: "center" }}>
                              <button
                                type="button"
                                className="supplier-action-btn btn-view"
                                onClick={() => handleOpenDetail(item)}
                                title="Xem chi tiết"
                              >
                                <Eye size={15} />
                              </button>

                              <button
                                type="button"
                                className="supplier-action-btn btn-edit"
                                onClick={() => handleOpenEdit(item)}
                                title="Chỉnh sửa thông tin"
                              >
                                <Pencil size={15} />
                              </button>

                              {isActive ? (
                                <button
                                  type="button"
                                  className="supplier-action-btn btn-delete"
                                  onClick={() => handleDelete(item)}
                                  title="Ngừng hợp tác / Xóa"
                                >
                                  <Trash2 size={15} />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="supplier-action-btn btn-restore"
                                  onClick={() => handleToggleStatus(item)}
                                  title="Kích hoạt lại"
                                >
                                  <RotateCcw size={15} />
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

            {/* Pagination */}
            {filteredSuppliers.length > 0 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "16px 20px",
                  borderTop: "1px solid #e2e8f0",
                }}
              >
                <div style={{ fontSize: 13, color: "#64748b" }}>
                  Hiển thị {(page - 1) * PAGE_SIZE + 1} -{" "}
                  {Math.min(page * PAGE_SIZE, filteredSuppliers.length)} trong tổng số{" "}
                  <strong>{filteredSuppliers.length}</strong> nhà cung cấp
                </div>

                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="personnel-secondary-button"
                    style={{ padding: "6px 12px", fontSize: 13 }}
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Trang trước
                  </button>

                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "0 10px",
                      fontSize: 13,
                      fontWeight: 600,
                      color: "#334155",
                    }}
                  >
                    {page} / {totalPages}
                  </span>

                  <button
                    type="button"
                    className="personnel-secondary-button"
                    style={{ padding: "6px 12px", fontSize: 13 }}
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Trang sau
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Modal: Thêm Mới / Chỉnh Sửa Nhà Cung Cấp */}
      {isFormOpen && (
        <div className="personnel-modal-backdrop">
          <form className="personnel-modal" onSubmit={handleSubmitForm} style={{ maxWidth: 640 }}>
            <div className="personnel-modal-header">
              <div>
                <span className="personnel-modal-eyebrow">
                  {modalMode === "add" ? "THÊM MỚI ĐỐI TÁC" : "CẬP NHẬT ĐỐI TÁC"}
                </span>
                <h2>{modalMode === "add" ? "Thêm Nhà Cung Cấp Mới" : "Chỉnh Sửa Nhà Cung Cấp"}</h2>
                <p>
                  {modalMode === "add"
                    ? "Nhập các thông tin nhà cung cấp để kết nối hồ sơ lô hàng và nhập kho."
                    : `Cập nhật thông tin cho nhà cung cấp: ${formData.supplierName}`}
                </p>
              </div>

              <button
                type="button"
                className="personnel-modal-close"
                onClick={() => setIsFormOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="personnel-modal-body">
              {formError && (
                <div className="personnel-form-error" style={{ marginBottom: 14 }}>
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="supplier-modal-grid">
                {/* Tên nhà cung cấp */}
                <div className="supplier-modal-grid-full">
                  <label className="personnel-modal-label">
                    Tên nhà cung cấp <span style={{ color: "#dc2626" }}>*</span>
                  </label>
                  <input
                    required
                    className="personnel-modal-input"
                    value={formData.supplierName}
                    onChange={(e) => setFormData({ ...formData, supplierName: e.target.value })}
                    placeholder="VD: Yamaha Corporation, Kawai Musical Instruments..."
                  />
                </div>

                {/* Mã nhà cung cấp */}
                <div>
                  <label className="personnel-modal-label">Mã nhà cung cấp</label>
                  <div className="supplier-code-input-wrapper">
                    <input
                      className="personnel-modal-input"
                      value={formData.supplierCode}
                      onChange={(e) => setFormData({ ...formData, supplierCode: e.target.value })}
                      placeholder="VD: NCC-YAMAHA, NCC-KAWAI..."
                    />
                    <button
                      type="button"
                      className="supplier-btn-autocode"
                      onClick={handleAutoGenerateCode}
                      title="Tự động tạo mã dựa trên tên"
                    >
                      <Sparkles size={14} /> Gợi ý mã
                    </button>
                  </div>
                </div>

                {/* Trạng thái */}
                <div>
                  <label className="personnel-modal-label">Trạng thái hợp tác</label>
                  <div className="supplier-status-toggle">
                    <label
                      className={`supplier-status-option ${formData.status === "Active" ? "selected active" : ""}`}
                    >
                      <input
                        type="radio"
                        name="supplierStatus"
                        value="Active"
                        checked={formData.status === "Active"}
                        onChange={() => setFormData({ ...formData, status: "Active" })}
                        style={{ display: "none" }}
                      />
                      <CheckCircle2 size={16} />
                      <span>Đang hợp tác</span>
                    </label>

                    <label
                      className={`supplier-status-option ${formData.status === "Inactive" ? "selected inactive" : ""}`}
                    >
                      <input
                        type="radio"
                        name="supplierStatus"
                        value="Inactive"
                        checked={formData.status === "Inactive"}
                        onChange={() => setFormData({ ...formData, status: "Inactive" })}
                        style={{ display: "none" }}
                      />
                      <Clock3 size={16} />
                      <span>Tạm ngừng</span>
                    </label>
                  </div>
                </div>

                {/* Số điện thoại */}
                <div>
                  <label className="personnel-modal-label">Số điện thoại</label>
                  <input
                    className="personnel-modal-input"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="VD: +81-53-460-1111, 0901234567..."
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="personnel-modal-label">Email liên hệ</label>
                  <input
                    type="email"
                    className="personnel-modal-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="VD: contact@yamaha.jp, export@kawai.com..."
                  />
                </div>

                {/* Địa chỉ */}
                <div className="supplier-modal-grid-full">
                  <label className="personnel-modal-label">Địa chỉ trụ sở / kho bãi</label>
                  <textarea
                    className="personnel-modal-input"
                    rows={2}
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="VD: Hamamatsu, Shizuoka, Japan..."
                  />
                </div>
              </div>
            </div>

            <div className="personnel-modal-footer">
              <button
                type="button"
                className="personnel-secondary-button"
                onClick={() => setIsFormOpen(false)}
                disabled={submitting}
              >
                Hủy bỏ
              </button>

              <button
                type="submit"
                className="personnel-primary-button"
                disabled={submitting}
              >
                {submitting ? "Đang lưu..." : modalMode === "add" ? "Tạo Nhà Cung Cấp" : "Lưu Thay Đổi"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Xem Chi Tiết Nhà Cung Cấp */}
      {isDetailOpen && detailItem && (
        <div className="personnel-modal-backdrop">
          <div className="personnel-modal" style={{ maxWidth: 600 }}>
            <div className="personnel-modal-header">
              <div>
                <span className="personnel-modal-eyebrow">HỒ SƠ NHÀ CUNG CẤP</span>
                <h2>Chi Tiết Nhà Cung Cấp</h2>
                <p>Thông tin toàn diện và lịch sử cập nhật của đối tác</p>
              </div>

              <button
                type="button"
                className="personnel-modal-close"
                onClick={() => setIsDetailOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="personnel-modal-body">
              {/* Header Hero Box */}
              <div className="supplier-detail-header-card">
                <div className="supplier-detail-avatar">
                  {detailItem.supplierName ? detailItem.supplierName.charAt(0).toUpperCase() : "S"}
                </div>
                <div className="supplier-detail-header-info">
                  <h3 className="supplier-detail-header-title">{detailItem.supplierName}</h3>
                  <div className="supplier-detail-header-meta">
                    {detailItem.supplierCode && (
                      <span className="supplier-code-badge">{detailItem.supplierCode}</span>
                    )}
                    <span
                      className={`personnel-status-badge ${
                        detailItem.status === "Active" ? "status-active" : "status-inactive"
                      }`}
                    >
                      {detailItem.status === "Active" ? "Đang hợp tác" : "Ngừng hợp tác"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Detail Info Grid */}
              <div className="supplier-detail-sections">
                <div className="supplier-detail-card-row">
                  <div className="supplier-detail-box">
                    <span className="supplier-detail-box-label">
                      <Phone size={14} /> Số điện thoại
                    </span>
                    <span className="supplier-detail-box-value">
                      {detailItem.phone ? (
                        <a href={`tel:${detailItem.phone}`} className="supplier-contact-link">
                          {detailItem.phone}
                        </a>
                      ) : (
                        <span className="supplier-contact-empty">Chưa thiết lập</span>
                      )}
                    </span>
                  </div>

                  <div className="supplier-detail-box">
                    <span className="supplier-detail-box-label">
                      <Mail size={14} /> Email
                    </span>
                    <span className="supplier-detail-box-value">
                      {detailItem.email ? (
                        <a href={`mailto:${detailItem.email}`} className="supplier-contact-link">
                          {detailItem.email}
                        </a>
                      ) : (
                        <span className="supplier-contact-empty">Chưa thiết lập</span>
                      )}
                    </span>
                  </div>
                </div>

                <div className="supplier-detail-box supplier-detail-box-full">
                  <span className="supplier-detail-box-label">
                    <MapPin size={14} /> Địa chỉ
                  </span>
                  <span className="supplier-detail-box-value">
                    {detailItem.address || <span className="supplier-contact-empty">Chưa thiết lập địa chỉ</span>}
                  </span>
                </div>

                <div className="supplier-detail-card-row">
                  <div className="supplier-detail-box">
                    <span className="supplier-detail-box-label">
                      <Calendar size={14} /> Ngày tạo
                    </span>
                    <span className="supplier-detail-box-value" style={{ fontWeight: 500, color: "#475569" }}>
                      {detailItem.createdAt
                        ? new Date(detailItem.createdAt).toLocaleString("vi-VN")
                        : "—"}
                    </span>
                  </div>

                  <div className="supplier-detail-box">
                    <span className="supplier-detail-box-label">
                      <Clock3 size={14} /> Cập nhật lần cuối
                    </span>
                    <span className="supplier-detail-box-value" style={{ fontWeight: 500, color: "#475569" }}>
                      {detailItem.updatedAt
                        ? new Date(detailItem.updatedAt).toLocaleString("vi-VN")
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="personnel-modal-footer">
              <button
                type="button"
                className="personnel-secondary-button"
                onClick={() => setIsDetailOpen(false)}
              >
                Đóng
              </button>

              <button
                type="button"
                className="personnel-primary-button"
                onClick={() => {
                  setIsDetailOpen(false);
                  handleOpenEdit(detailItem);
                }}
              >
                <Pencil size={15} />
                <span>Chỉnh Sửa</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

