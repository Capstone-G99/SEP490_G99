import { useEffect, useMemo, useState } from "react";
import userService from "../../api/userService.js";
import { apiErrorMessage } from "../../api/apiError.js";

import {
  Users,
  Wrench,
  ShieldCheck,
  Check,
  Clock3,
  Search,
  X,
  Pencil,
  Save,
  Mail,
  Phone,
  MapPin,
  Download,
  Plus,
} from "lucide-react";

import Sidebar from "../../components/sidebar/Sidebar.jsx";
import { Header } from "../../components/header/Header.jsx";
import { Footer } from "../../components/footer/Footer.jsx";

import "./PersonnelManagement.css";

const roleLabels = {
  ADMIN: "Quản trị viên",
  BUSINESS_OWNER: "Chủ doanh nghiệp",
  WAREHOUSE_MANAGER: "Quản lý kho",
  WAREHOUSE_STAFF: "Nhân viên kho",
  REPAIR_TECHNICIAN: "Kỹ thuật viên",
  STAFF: "Nhân viên",
};



const statsConfig = [
  {
    title: "Tổng nhân sự",

    icon: Users,

    color: "purple",

    getValue: (staff) => staff.length,
  },

  {
    title: "Kỹ thuật viên",

    icon: Wrench,

    color: "blue",

    getValue: (staff) => staff.filter((p) => p.role === "Kỹ thuật viên").length,
  },

  {
    title: "Quản lý",

    icon: ShieldCheck,

    color: "green",

    getValue: (staff) => staff.filter((p) => p.role.includes("Quản lý")).length,
  },

  {
    title: "Đang làm việc",

    icon: Check,

    color: "orange",

    getValue: (staff) =>
      staff.filter((p) => p.status === "Đang làm việc").length,
  },

  {
    title: "Ngừng hoạt động",

    icon: Clock3,

    color: "pink",

    getValue: (staff) => staff.filter((p) => p.status === "Ngừng hoạt động").length,
  },
];

export default function PersonnelPage() {
  const [keyword, setKeyword] = useState("");

  const [role, setRole] = useState("all");

  const [status, setStatus] = useState("all");
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    pageSize: 10,
    totalPages: 0,
    hasPreviousPage: false,
    hasNextPage: false,
  });
  const [modalMode, setModalMode] = useState(null); // "add" | "view" | "edit"
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [formData, setFormData] = useState({});
  const [formError, setFormError] = useState("");
  const [roles, setRoles] = useState([]);

  const loadStaff = async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [result, roleResult] = await Promise.all([
        userService.getEveryUser(),
        userService.getRoles(),
      ]);
      setRoles(roleResult.map((item) => ({ ...item, displayName: roleLabels[item.roleCode] || item.roleName })));
      setPagination({
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: result.totalPages,
        hasPreviousPage: result.hasPreviousPage,
        hasNextPage: result.hasNextPage,
      });
      setStaff(result.items.map((item) => ({
        id: item.userId,
        account: item.username,
        name: item.fullName,
        role: roleLabels[item.roleCode] || item.roleName,
        roleId: item.roleId,
        skill: "",
        status: item.isActive ? "Đang làm việc" : "Ngừng hoạt động",
        jobs: 0,
        email: item.email || "",
        phone: item.phone || "",
        location: "",
        date: new Date(item.createdAt).toLocaleDateString("vi-VN"),
      })));
    } catch (error) {
      setLoadError(apiErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, []);

  const filteredStaff = useMemo(() => {
    const q = keyword.trim().toLocaleLowerCase("vi");

    return staff.filter((person) => {
      const searchableText = [
        person.name,

        person.id,

        person.phone,

        person.email,
      ]

        .join(" ")

        .toLocaleLowerCase("vi");

      const matchesKeyword = searchableText.includes(q);

      const matchesRole = role === "all" || person.role === role;

      const matchesStatus = status === "all" || person.status === status;

      return matchesKeyword && matchesRole && matchesStatus;
    });
  }, [staff, keyword, role, status]);

  const exportCSV = () => {
    const headers = [
      "Mã nhân viên",

      "Họ tên",

      "Tài khoản",

      "Vai trò",

      "Kỹ năng",

      "Trạng thái",

      "Email",

      "Số điện thoại",

      "Địa điểm",

      "Ngày gia nhập",
    ];

    const rows = filteredStaff.map((person) => [
      person.id,

      person.name,

      person.account,

      person.role,

      person.skill,

      person.status,

      person.email,

      person.phone,

      person.location,

      person.date,
    ]);

    const escapeCSV = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csvContent = [
      headers.map(escapeCSV).join(","),

      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download = "danh-sach-nhan-su.csv";

    link.click();

    URL.revokeObjectURL(url);
  };

  const handleResetPassword = async (userId) => {
    try {
      if (window.confirm("Bạn có chắc chắn muốn cấp lại mật khẩu cho nhân viên này?")) {
        const result = await userService.resetPassword(userId);
        alert(`Mật khẩu mới đã được tạo:\n\n${result.newPassword}\n\nVui lòng cung cấp mật khẩu này cho nhân viên.`);
        loadStaff();
      }
    } catch (error) {
      alert("Lỗi khi cấp lại mật khẩu: " + apiErrorMessage(error));
    }
  };

  const openAddModal = () => {
    setSelectedStaff(null);
    setFormData({
      id: "",
      name: "",
      role: roles[0]?.displayName || "",
      roleId: roles[0]?.roleId || 0,
      skill: "",
      status: "Đang làm việc",
      jobs: 0,
      account: "",
      password: "",
      email: "",
      phone: "",
      location: "",
      date: new Date().toLocaleDateString("vi-VN"),
    });
    setFormError("");
    setModalMode("add");
  };

  const openStaffModal = (person, mode) => {
    setSelectedStaff(person);
    setFormData(mode === "edit" ? { ...person, password: "" } : { ...person });
    setFormError("");
    setModalMode(mode);
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedStaff(null);
    setFormError("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: value,
      ...(name === "role" ? { roleId: roles.find((item) => item.displayName === value)?.roleId || 0 } : {}),
    }));
  };

  const handleSaveStaff = async (event) => {
    event.preventDefault();

    if (
      !formData.name?.trim() ||
      !formData.email?.trim() ||
      !formData.phone?.trim() ||
      !formData.account?.trim()
    ) {
      setFormError("Vui lòng nhập họ tên, tài khoản, email và số điện thoại.");
      return;
    }

    if (modalMode === "add" && !formData.password?.trim()) {
      setFormError("Vui lòng nhập mật khẩu cho tài khoản mới.");
      return;
    }

    const normalizedAccount = formData.account.trim();
    const accountExists = staff.some(
      (person) =>
        person.account?.toLocaleLowerCase("vi") ===
          normalizedAccount.toLocaleLowerCase("vi") &&
        person.id !== selectedStaff?.id,
    );

    if (accountExists) {
      setFormError(
        "Tài khoản này đã được sử dụng. Vui lòng chọn tài khoản khác.",
      );
      return;
    }

    try {
      if (modalMode === "add") {
        await userService.create({
          username: normalizedAccount,
          email: formData.email.trim(),
          password: formData.password,
          fullName: formData.name.trim(),
          phone: formData.phone.trim(),
          roleId: formData.roleId,
        });
      } else if (modalMode === "edit" && selectedStaff) {
        await userService.update(selectedStaff.id, {
          username: normalizedAccount,
          email: formData.email.trim(),
          fullName: formData.name.trim(),
          phone: formData.phone.trim(),
          isActive: formData.status === "Đang làm việc",
        });
        if (selectedStaff.roleId !== formData.roleId) {
          await userService.assignRole(selectedStaff.id, formData.roleId);
        }
      }
      closeModal();
      await loadStaff();
    } catch (error) {
      setFormError(apiErrorMessage(error, "Không thể lưu nhân sự."));
    }
  };

  return (
    <div className="personnel-management-page">
      <Sidebar />

      <main className="personnel-main">
        <Header />
        <div className="personnel-content">
          <section className="personnel-heading">
            <div className="personnel-title">
              <span className="personnel-title-mark" />

              <div>
                <h1>Quản lý nhân sự</h1>

                <p>Hệ thống PianoBeauty / Module nhân sự / Quản trị viên</p>
              </div>
            </div>

            <button
              type="button"
              className="personnel-primary-button"
              onClick={openAddModal}
            >
              <Plus size={17} />

              <span>Thêm nhân sự mới</span>
            </button>
          </section>

          <section className="personnel-stats">
            {statsConfig.map((item) => {
              const Icon = item.icon;

              return (
                <article
                  className={`personnel-stat-card stat-${item.color}`}
                  key={item.title}
                >
                  <div className="personnel-stat-info">
                    <span>{item.title}</span>

                    <strong>
                      {String(item.getValue(staff)).padStart(2, "0")}
                    </strong>
                  </div>

                  <div className="personnel-stat-icon">
                    <Icon size={21} strokeWidth={2.1} />
                  </div>
                </article>
              );
            })}
          </section>
          {loadError && <p className="personnel-form-error" role="alert">{loadError}</p>}
          {loading && <p>Đang tải nhân sự...</p>}

          <section className="personnel-filters">
            <div className="personnel-filter-row personnel-filter-top">
              <label className="personnel-field">
                <span>Tìm kiếm nhân sự</span>

                <div className="personnel-input-wrapper">
                  <Search size={17} />

                  <input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Tìm theo tên, mã nhân viên, số điện thoại..."
                  />
                </div>
              </label>

              <label className="personnel-field">
                <span>Vai trò / Chức vụ</span>

                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="all">Tất cả vai trò</option>
                  {roles.map((item) => (
                    <option key={item.roleId} value={item.displayName}>
                      {item.displayName}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="personnel-filter-row personnel-filter-bottom">
              <label className="personnel-field">
                <span>Trạng thái làm việc</span>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="all">Tất cả trạng thái</option>

                  <option value="Đang làm việc">Đang làm việc</option>

                  <option value="Ngừng hoạt động">Ngừng hoạt động</option>
                </select>
              </label>
            </div>
          </section>

          <section className="personnel-table-card">
            <div className="personnel-table-heading">
              <div className="personnel-table-title">
                <div className="personnel-table-title-icon">
                  <Users size={19} />
                </div>

                <div>
                  <h2>Danh sách nhân sự</h2>

                  <p>Thông tin nhân viên và công việc đang phụ trách</p>
                </div>
              </div>
              <div className="personnel-table-bottom">
                <button
                  type="button"
                  className="personnel-export-button"
                  onClick={exportCSV}
                >
                  <Download size={15} />
                  Xuất danh sách (CSV)
                </button>
              </div>
            </div>

            <div className="personnel-table-scroll">
              <table className="personnel-table">
                <thead>
                  <tr>
                    <th>Ảnh</th>

                    <th>Họ tên & Mã số</th>

                    <th>Vai trò</th>

                    <th>Trạng thái</th>

                    <th>Liên hệ & Địa điểm</th>

                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredStaff.map((person, index) => (
                    <tr key={person.id}>
                      <td>
                        <div className={`personnel-avatar avatar-${index % 5}`}>
                          {person.name.split(" ").pop().charAt(0)}
                        </div>
                      </td>

                      <td>
                        <strong className="personnel-name">
                          {person.name}
                        </strong>

                        <span className="personnel-id">{person.id}</span>

                        <span className="personnel-date">
                          Gia nhập: {person.date}
                        </span>
                      </td>

                      <td>
                        <strong className="personnel-role">
                          {person.role}
                        </strong>

                        <span className="personnel-muted">{person.skill}</span>
                      </td>

                      <td>
                        <span
                          className={`personnel-status ${
                            person.status === "Ngừng hoạt động"
                              ? "personnel-status-leave"
                              : "personnel-status-working"
                          }`}
                        >
                          <span className="personnel-status-dot" />

                          {person.status}
                        </span>
                        {person.resetPasswordRequested && (
                          <span style={{ display: "inline-block", marginLeft: "8px", padding: "2px 6px", fontSize: "11px", backgroundColor: "#ffc107", color: "#000", borderRadius: "4px", fontWeight: "bold" }}>
                            Yêu cầu cấp lại MK
                          </span>
                        )}
                      </td>

                      <td>
                        <div className="personnel-contact-list">
                          <span className="personnel-contact">
                            <Mail size={13} />

                            {person.email}
                          </span>

                          <span className="personnel-contact">
                            <Phone size={13} />

                            {person.phone}
                          </span>

                          <span className="personnel-contact">
                            <MapPin size={13} />

                            {person.location}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            type="button"
                            className="personnel-outline-button"
                            onClick={() => openStaffModal(person, "view")}
                          >
                            Hồ sơ
                          </button>
                          {person.resetPasswordRequested && (
                            <button
                              type="button"
                              className="personnel-primary-button"
                              onClick={() => handleResetPassword(person.id)}
                            >
                              Cấp lại MK
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredStaff.length === 0 && (
                    <tr className="personnel-empty-row">
                      <td colSpan={7} className="personnel-empty">
                        Không tìm thấy nhân sự phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <Footer />

        {modalMode && (
          <div
            className="personnel-modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeModal();
            }}
          >
            <section
              className="personnel-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="personnel-modal-title"
            >
              <div className="personnel-modal-header">
                <div>
                  <span className="personnel-modal-eyebrow">
                    PIANOBEAUTY · NHÂN SỰ
                  </span>
                  <h2 id="personnel-modal-title">
                    {modalMode === "add"
                      ? "Thêm nhân sự mới"
                      : modalMode === "edit"
                        ? "Chỉnh sửa hồ sơ"
                        : "Hồ sơ nhân sự"}
                  </h2>
                  <p>
                    {modalMode === "view"
                      ? "Thông tin chi tiết của nhân viên."
                      : "Vui lòng điền đầy đủ thông tin bên dưới."}
                  </p>
                </div>
                <button
                  type="button"
                  className="personnel-modal-close"
                  onClick={closeModal}
                  aria-label="Đóng modal"
                >
                  <X size={20} />
                </button>
              </div>
              {modalMode === "view" ? (
                <div className="personnel-profile-content">
                  <div className="personnel-profile-hero">
                    <div className="personnel-profile-avatar">
                      {formData.name?.split(" ").pop()?.charAt(0)}
                    </div>
                    <div>
                      <h3>{formData.name}</h3>
                      <span>{formData.id}</span>
                      <div className="personnel-profile-tags">
                        <span>{formData.role}</span>
                        <span>{formData.status}</span>
                      </div>
                    </div>
                  </div>
                  <div className="personnel-profile-grid">
                    <div>
                      <span>Tài khoản đăng nhập</span>
                      <strong>
                        {formData.account || "Chưa tạo tài khoản"}
                      </strong>
                    </div>
                    <div>
                      <span>Email</span>
                      <strong>{formData.email || "Chưa cập nhật"}</strong>
                    </div>
                    <div>
                      <span>Số điện thoại</span>
                      <strong>{formData.phone || "Chưa cập nhật"}</strong>
                    </div>
                    <div>
                      <span>Kỹ năng chuyên môn</span>
                      <strong>{formData.skill || "Chưa cập nhật"}</strong>
                    </div>
                    <div>
                      <span>Địa điểm làm việc</span>
                      <strong>{formData.location || "Chưa cập nhật"}</strong>
                    </div>
                    <div>
                      <span>Ngày gia nhập</span>
                      <strong>{formData.date || "Chưa cập nhật"}</strong>
                    </div>
                    <div>
                      <span>Công việc đang phụ trách</span>
                      <strong>{formData.jobs ?? 0} công việc</strong>
                    </div>
                  </div>
                  <div className="personnel-modal-footer">
                    <button
                      type="button"
                      className="personnel-secondary-button"
                      onClick={closeModal}
                    >
                      Đóng
                    </button>
                    <button
                      type="button"
                      className="personnel-primary-button"
                      onClick={() => {
                        setFormData((current) => ({
                          ...current,
                          password: "",
                        }));
                        setFormError("");
                        setModalMode("edit");
                      }}
                    >
                      <Pencil size={15} /> Chỉnh sửa hồ sơ
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveStaff}>
                  <div className="personnel-form-grid">
                    <label className="personnel-modal-field">
                      <span>Mã nhân viên</span>
                      <input name="id" value={formData.id || ""} readOnly />
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        Họ và tên <b>*</b>
                      </span>
                      <input
                        name="name"
                        value={formData.name || ""}
                        onChange={handleFormChange}
                        placeholder="Nhập họ và tên"
                        required
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        Tài khoản đăng nhập <b>*</b>
                      </span>
                      <input
                        name="account"
                        value={formData.account || ""}
                        onChange={handleFormChange}
                        placeholder="Ví dụ: nguyen.van.an"
                        autoComplete="username"
                        required
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        {modalMode === "add"
                          ? "Mật khẩu"
                          : "Đổi mật khẩu (backend chưa hỗ trợ)"}{" "}
                        {modalMode === "add" && <b>*</b>}
                      </span>
                      <input
                        type="password"
                        name="password"
                        value={formData.password || ""}
                        onChange={handleFormChange}
                        placeholder={
                          modalMode === "add"
                            ? "Nhập mật khẩu"
                            : "Để trống nếu không đổi"
                        }
                        autoComplete="new-password"
                        required={modalMode === "add"}
                        disabled={modalMode !== "add"}
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>Vai trò / Chức vụ</span>
                      <select
                        name="role"
                        value={formData.role || ""}
                        onChange={handleFormChange}
                      >
                        {roles.map((item) => <option key={item.roleId} value={item.displayName}>{item.displayName}</option>)}
                      </select>
                    </label>
                    <label className="personnel-modal-field">
                      <span>Trạng thái</span>
                      <select
                        name="status"
                        value={formData.status || "Đang làm việc"}
                        onChange={handleFormChange}
                      >
                        <option>Đang làm việc</option>
                        <option>Ngừng hoạt động</option>
                      </select>
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        Email <b>*</b>
                      </span>
                      <input
                        type="email"
                        name="email"
                        value={formData.email || ""}
                        onChange={handleFormChange}
                        placeholder="name@pianobeauty.vn"
                        required
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        Số điện thoại <b>*</b>
                      </span>
                      <input
                        name="phone"
                        value={formData.phone || ""}
                        onChange={handleFormChange}
                        placeholder="Nhập số điện thoại"
                        required
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>Kỹ năng chuyên môn</span>
                      <input
                        name="skill"
                        disabled
                        value={formData.skill || ""}
                        onChange={handleFormChange}
                        placeholder="Ví dụ: Chỉnh âm"
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>Địa điểm làm việc</span>
                      <input
                        name="location"
                        disabled
                        value={formData.location || ""}
                        onChange={handleFormChange}
                        placeholder="Ví dụ: Xưởng sửa chữa"
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>Ngày gia nhập</span>
                      <input
                        name="date"
                        disabled
                        value={formData.date || ""}
                        onChange={handleFormChange}
                        placeholder="dd/mm/yyyy"
                      />
                    </label>
                  </div>
                  {formError && (
                    <p className="personnel-form-error">{formError}</p>
                  )}
                  <div className="personnel-modal-footer">
                    <button
                      type="button"
                      className="personnel-secondary-button"
                      onClick={closeModal}
                    >
                      Hủy
                    </button>
                    <button type="submit" className="personnel-primary-button">
                      <Save size={15} />{" "}
                      {modalMode === "add" ? "Thêm nhân sự" : "Lưu thay đổi"}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
