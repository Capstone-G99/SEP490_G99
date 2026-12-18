import Pagination, { PaginationSummary } from '../../components/common/Pagination';
import UnifiedLoading from '../../components/common/UnifiedLoading';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authStorage.js';
import userService from '../../api/userService.js';
import { apiErrorMessage } from '../../api/apiError.js';
import modal from '../../services/modalService.js';

import {
  Users,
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
  DollarSign,
  Eye,
  UserRoundX,
  UserRoundCheck,
} from 'lucide-react';

import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header.jsx';
import MobileSelect from '../../components/common/MobileSelect';

import './PersonnelManagement.css';

const roleLabels = {
  ADMIN: 'Quản trị viên',
  BUSINESS_OWNER: 'Chủ doanh nghiệp',
  ACCOUNTANT: 'Kế toán',
  WAREHOUSE_STAFF: 'Nhân viên kho',
  REPAIR_TECHNICIAN: 'Kỹ thuật viên',
  SALE_STAFF: 'Nhân viên bán hàng',
  STAFF: 'Nhân viên',
};

const NEW_USER_ROLES = [
  { code: 'WAREHOUSE_STAFF', label: 'Nhân viên kho' },
  { code: 'BUSINESS_OWNER', label: 'Chủ doanh nghiệp' },
  { code: 'REPAIR_TECHNICIAN', label: 'Kỹ thuật viên' },
  { code: 'SALE_STAFF', label: 'Nhân viên bán hàng' },
  { code: 'ADMIN', label: 'Quản trị viên' },
];

const MOBILE_PERSONNEL_VIEWPORT = '(max-width: 700px)';
const STATUS_OPTIONS = ['Đang hoạt động', 'Ngừng hoạt động'].map((value) => ({
  value,
  label: value,
}));
const FILTER_STATUS_OPTIONS = [
  ...STATUS_OPTIONS,
  { value: 'Tạm khóa đăng nhập', label: 'Tạm khóa đăng nhập' },
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const normalizePhone = (value) => String(value || '').replace(/[\s().-]/g, '');
const VIETNAM_PHONE_PATTERN = /^(?:\+84|84|0)\d{9}$/;

const formatUserDate = (value) => {
  if (!value) {
    return '-';
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) || date.getFullYear() <= 1
    ? '-'
    : date.toLocaleDateString('vi-VN');
};

const statsConfig = [
  {
    title: 'Tổng người dùng',

    icon: Users,

    color: 'purple',

    getValue: (staff) => staff.length,
  },

  {
    title: 'Đang hoạt động',

    icon: Check,

    color: 'green',

    getValue: (staff) => staff.filter((p) => p.status === 'Đang hoạt động').length,
  },

  {
    title: 'Ngừng hoạt động',

    icon: Clock3,

    color: 'orange',

    getValue: (staff) => staff.filter((p) => p.status === 'Ngừng hoạt động').length,
  },
];

export default function PersonnelPage() {
  const navigate = useNavigate();
  const user = getCurrentUser();
  const currentUserRole = (user?.role || user?.roleCode || '').trim().toUpperCase();
  const isAdmin = currentUserRole === 'ADMIN';

  useEffect(() => {
    if (currentUserRole && !isAdmin) {
      if (['BUSINESS_OWNER', 'OWNER'].includes(currentUserRole)) {
        navigate('/admin-dashboard', { replace: true });
      } else if (['STAFF', 'WAREHOUSE_STAFF'].includes(currentUserRole)) {
        navigate('/staff/inventory-stocktake', { replace: true });
      } else if (currentUserRole === 'REPAIR_TECHNICIAN' || currentUserRole === 'TECHNICIAN') {
        navigate('/staff/repair-tasks', { replace: true });
      } else if (['SALE_STAFF', 'SALE'].includes(currentUserRole)) {
        navigate('/outbound-orders?tab=handovers', { replace: true });
      } else if (currentUserRole === 'ACCOUNTANT') {
        navigate('/accounting', { replace: true });
      } else if (['MANAGER', 'WAREHOUSE_MANAGER'].includes(currentUserRole)) {
        navigate('/manager/inventory-task-assignment', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }
  }, [currentUserRole, isAdmin, navigate]);

  const [keyword, setKeyword] = useState('');

  const [role, setRole] = useState('all');

  const [status, setStatus] = useState('all');
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [modalMode, setModalMode] = useState(null); // "add" | "view" | "edit"
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [formData, setFormData] = useState({});
  const [formError, setFormError] = useState('');
  const [roles, setRoles] = useState([]);
  const [isMobile, setIsMobile] = useState(
    () => window.matchMedia(MOBILE_PERSONNEL_VIEWPORT).matches,
  );
  const [statusActionUser, setStatusActionUser] = useState(null);
  const [changingStatus, setChangingStatus] = useState(false);
  const newUserRoles = NEW_USER_ROLES.flatMap(({ code, label }) => {
    const item = roles.find((role) => role.roleCode === code);
    return item ? [{ ...item, optionLabel: label }] : [];
  });
  const formRoles = modalMode === 'add' ? newUserRoles : roles;

  useEffect(() => {
    const media = window.matchMedia(MOBILE_PERSONNEL_VIEWPORT);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const loadStaff = async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setLoadError('');
    try {
      const [result, roleResult] = await Promise.all([
        userService.getEveryUser(),
        userService.getRoles(),
      ]);
      setRoles(
        roleResult.map((item) => ({
          ...item,
          displayName: roleLabels[item.roleCode] || item.roleName,
        })),
      );
      setStaff(
        result.items.map((item) => {
          const isLoginLocked = item.lockedUntil && new Date(item.lockedUntil) > new Date();
          return {
            id: item.userId,
            account: item.username,
            name: item.fullName,
            role: roleLabels[item.roleCode] || item.roleName,
            roleCode: item.roleCode,
            roleId: item.roleId,
            skill: '',
            status: !item.isActive
              ? 'Ngừng hoạt động'
              : isLoginLocked
                ? 'Tạm khóa đăng nhập'
                : 'Đang hoạt động',
            isLoginLocked,
            lockedUntil: item.lockedUntil,
            jobs: 0,
            email: item.email || '',
            phone: item.phone || '',
            location: '',
            date: formatUserDate(item.createdAt),
            updatedDate: formatUserDate(item.updatedAt),
          };
        }),
      );
    } catch (error) {
      setLoadError(apiErrorMessage(error));
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (currentUserRole && !isAdmin) {
      return;
    }
    loadStaff();
  }, [currentUserRole, isAdmin]);

  const filteredStaff = useMemo(() => {
    const q = keyword.trim().toLocaleLowerCase('vi');

    return staff.filter((person) => {
      const searchableText = [person.name, person.id, person.phone, person.email]

        .join(' ')

        .toLocaleLowerCase('vi');

      const matchesKeyword = searchableText.includes(q);

      const matchesRole = role === 'all' || person.role === role;

      const matchesStatus = status === 'all' || person.status === status;

      return matchesKeyword && matchesRole && matchesStatus;
    });
  }, [staff, keyword, role, status]);

  const totalPages = Math.max(1, Math.ceil(filteredStaff.length / pageSize));
  const pageStart = (currentPage - 1) * pageSize;
  const pagedStaff = filteredStaff.slice(pageStart, pageStart + pageSize);

  useEffect(() => {
    setCurrentPage(1);
  }, [keyword, role, status, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const exportCSV = () => {
    const headers = [
      'STT',
      'Họ và tên',
      'Tên người dùng',
      'Vai trò',
      'Trạng thái',
      'Ngày tạo',
      'Ngày cập nhật',
    ];

    const rows = filteredStaff.map((person, index) => [
      index + 1,
      person.name,
      person.account,
      person.role,
      person.status,
      person.date,
      person.updatedDate,
    ]);

    const escapeCSV = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

    const csvContent = [
      headers.map(escapeCSV).join(','),

      ...rows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\r\n');

    const blob = new Blob(['\uFEFF' + csvContent], {
      type: 'text/csv;charset=utf-8;',
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');

    link.href = url;

    link.download = 'danh-sach-nhan-su.csv';

    link.click();

    URL.revokeObjectURL(url);
  };

  const handleResetPassword = async (userId) => {
    try {
      const confirmed = await modal.confirm({
        title: 'Cấp lại mật khẩu',
        message: 'Bạn có chắc chắn muốn cấp lại mật khẩu cho người dùng này?',
        variant: 'warning',
        confirmText: 'Cấp lại mật khẩu',
      });
      if (confirmed) {
        const result = await userService.resetPassword(userId);
        await modal.alert(
          `Mật khẩu mới đã được tạo:\n\n${result.newPassword}\n\nVui lòng cung cấp mật khẩu này cho người dùng.`,
          'Cấp lại mật khẩu thành công',
          { variant: 'success' },
        );
        loadStaff();
      }
    } catch (error) {
      await modal.alert('Lỗi khi cấp lại mật khẩu: ' + apiErrorMessage(error), 'Lỗi', {
        variant: 'danger',
      });
    }
  };

  const openAddModal = () => {
    setSelectedStaff(null);
    setFormData({
      id: '',
      name: '',
      role: newUserRoles[0]?.displayName || '',
      roleId: newUserRoles[0]?.roleId || 0,
      skill: '',
      status: 'Đang hoạt động',
      jobs: 0,
      account: '',
      password: '',
      email: '',
      phone: '',
      location: '',
      date: new Date().toLocaleDateString('vi-VN'),
    });
    setFormError('');
    setModalMode('add');
  };

  const openStaffModal = (person, mode) => {
    setSelectedStaff(person);
    setFormData(
      mode === 'edit'
        ? {
            ...person,
            status: person.isLoginLocked ? 'Đang hoạt động' : person.status,
            password: '',
          }
        : { ...person },
    );
    setFormError('');
    setModalMode(mode);
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedStaff(null);
    setFormError('');
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({
      ...current,
      [name]: value,
      ...(name === 'role'
        ? { roleId: roles.find((item) => item.displayName === value)?.roleId || 0 }
        : {}),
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
      setFormError('Vui lòng nhập họ tên, tài khoản, email và số điện thoại.');
      return;
    }

    if (modalMode === 'add' && !formData.password?.trim()) {
      setFormError('Vui lòng nhập mật khẩu cho tài khoản mới.');
      return;
    }

    const normalizedEmail = formData.email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setFormError('Email không hợp lệ. Vui lòng nhập đúng định dạng, ví dụ: name@pianobeauty.vn.');
      return;
    }

    const normalizedPhone = normalizePhone(formData.phone);
    if (!VIETNAM_PHONE_PATTERN.test(normalizedPhone)) {
      setFormError(
        'Số điện thoại không hợp lệ. Vui lòng nhập 0xxxxxxxxx, 84xxxxxxxxx hoặc +84xxxxxxxxx.',
      );
      return;
    }

    if (modalMode === 'add' && !newUserRoles.some((item) => item.roleId === formData.roleId)) {
      setFormError('Vui lòng chọn vai trò hợp lệ cho người dùng mới.');
      return;
    }

    const normalizedAccount = formData.account.trim();
    const accountExists = staff.some(
      (person) =>
        person.account?.toLocaleLowerCase('vi') === normalizedAccount.toLocaleLowerCase('vi') &&
        person.id !== selectedStaff?.id,
    );

    if (accountExists) {
      setFormError('Tài khoản này đã được sử dụng. Vui lòng chọn tài khoản khác.');
      return;
    }

    try {
      if (modalMode === 'add') {
        await userService.create({
          username: normalizedAccount,
          email: normalizedEmail,
          password: formData.password,
          fullName: formData.name.trim(),
          phone: normalizedPhone,
          roleId: formData.roleId,
        });
      } else if (modalMode === 'edit' && selectedStaff) {
        await userService.update(selectedStaff.id, {
          username: normalizedAccount,
          email: normalizedEmail,
          fullName: formData.name.trim(),
          phone: normalizedPhone,
          isActive: formData.status === 'Đang hoạt động',
        });
        if (selectedStaff.roleId !== formData.roleId) {
          await userService.assignRole(selectedStaff.id, formData.roleId);
        }
      }

      closeModal();
      await loadStaff({ silent: true });
    } catch (error) {
      setFormError(apiErrorMessage(error, 'Không thể lưu người dùng.'));
    }
  };

  const handleToggleAccountStatus = async (person) => {
    if (person.isLoginLocked) {
      setLoadError('');
      setChangingStatus(true);
      try {
        await userService.unlock(person.id);
        await loadStaff({ silent: true });
      } catch (error) {
        setLoadError(apiErrorMessage(error, 'Không thể mở khóa đăng nhập cho tài khoản.'));
      } finally {
        setChangingStatus(false);
      }
      return;
    }

    const isActive = person.status === 'Đang hoạt động';
    const actionLabel = isActive ? 'vô hiệu hóa' : 'kích hoạt';

    setLoadError('');
    setChangingStatus(true);
    try {
      if (isActive) {
        await userService.deactivate(person.id);
      } else {
        await userService.update(person.id, {
          username: person.account,
          email: person.email,
          fullName: person.name,
          phone: person.phone,
          isActive: true,
        });
      }
      await loadStaff({ silent: true });
      setStatusActionUser(null);
    } catch (error) {
      setLoadError(apiErrorMessage(error, `Không thể ${actionLabel} tài khoản.`));
    } finally {
      setChangingStatus(false);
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
                <h1>Danh sách người dùng</h1>

                <p>Hệ thống PianoBeauty / Quản lý người dùng / Danh sách người dùng</p>
              </div>
            </div>

            <button
              type="button"
              className="personnel-primary-button"
              onClick={openAddModal}
              aria-label="Thêm người dùng mới"
            >
              <Plus size={17} />

              <span className="personnel-add-full">Thêm người dùng mới</span>
              <span className="personnel-add-short">Thêm</span>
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

                    <strong>{String(item.getValue(staff)).padStart(2, '0')}</strong>
                  </div>

                  <div className="personnel-stat-icon">
                    <Icon
                      size={21}
                      strokeWidth={2.1}
                    />
                  </div>
                </article>
              );
            })}
          </section>
          {loadError && (
            <p
              className="personnel-form-error"
              role="alert"
            >
              {loadError}
            </p>
          )}
          {loading && <UnifiedLoading message="Đang tải danh sách người dùng..." />}

          <section className="personnel-filters">
            <div className="personnel-filter-row personnel-filter-top">
              <label className="personnel-field">
                <span>Tìm kiếm người dùng</span>

                <div className="personnel-input-wrapper">
                  <Search size={17} />

                  <input
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    placeholder="Tìm theo họ tên, tên người dùng, số điện thoại..."
                  />
                </div>
              </label>

              <div className="personnel-field personnel-filter-select-field">
                <label htmlFor="personnel-filter-role">Vai trò / Chức vụ</label>

                {isMobile ? (
                  <MobileSelect
                    id="personnel-filter-role"
                    label="Vai trò / Chức vụ"
                    value={role}
                    onChange={setRole}
                    options={[
                      { value: 'all', label: 'Tất cả vai trò' },
                      ...roles.map((item) => ({
                        value: item.displayName,
                        label: item.displayName,
                      })),
                    ]}
                  />
                ) : (
                  <select
                    id="personnel-filter-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="all">Tất cả vai trò</option>
                    {roles.map((item) => (
                      <option
                        key={item.roleId}
                        value={item.displayName}
                      >
                        {item.displayName}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="personnel-filter-row personnel-filter-bottom">
              <div className="personnel-field personnel-filter-select-field">
                <label htmlFor="personnel-filter-status">Trạng thái tài khoản</label>

                {isMobile ? (
                  <MobileSelect
                    id="personnel-filter-status"
                    label="Trạng thái tài khoản"
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: 'all', label: 'Tất cả trạng thái' },
                      ...FILTER_STATUS_OPTIONS,
                    ]}
                  />
                ) : (
                  <select
                    id="personnel-filter-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="all">Tất cả trạng thái</option>

                    <option value="Đang hoạt động">Đang hoạt động</option>

                    <option value="Ngừng hoạt động">Ngừng hoạt động</option>

                    <option value="Tạm khóa đăng nhập">Tạm khóa đăng nhập</option>
                  </select>
                )}
              </div>
              <button
                type="button"
                className="personnel-clear-filters"
                onClick={() => {
                  setKeyword('');
                  setRole('all');
                  setStatus('all');
                  setCurrentPage(1);
                }}
                disabled={!keyword && role === 'all' && status === 'all'}
              >
                <X size={16} />
                Xóa bộ lọc
              </button>
            </div>
          </section>

          <section className="personnel-table-card">
            <div className="personnel-table-heading">
              <div className="personnel-table-title">
                <div className="personnel-table-title-icon">
                  <Users size={19} />
                </div>

                <div>
                  <h2>Danh sách người dùng</h2>

                  <p>Thông tin tài khoản và quyền truy cập hệ thống</p>
                </div>
              </div>
              <div className="personnel-table-bottom">
                <button
                  type="button"
                  className="personnel-export-button export-file-button export-file-green"
                  onClick={exportCSV}
                >
                  <Download size={15} />
                  Xuất danh sách (CSV)
                </button>
              </div>
            </div>

            <div className="personnel-table-scroll">
              <table className="personnel-table">
                <colgroup>
                  <col className="personnel-col-index" />
                  <col className="personnel-col-name" />
                  <col className="personnel-col-role" />
                  <col className="personnel-col-status" />
                  <col className="personnel-col-date" />
                  <col className="personnel-col-date" />
                  <col className="personnel-col-action" />
                </colgroup>
                <thead>
                  <tr>
                    <th className="personnel-index-column">STT</th>

                    <th>Họ và tên</th>

                    <th>Vai trò</th>

                    <th>Trạng thái</th>

                    <th>Ngày tạo</th>

                    <th>Ngày cập nhật</th>

                    <th>Thao tác</th>
                  </tr>
                </thead>

                <tbody>
                  {pagedStaff.map((person, index) => (
                    <tr key={person.id}>
                      <td className="personnel-index-column">{pageStart + index + 1}</td>

                      <td>
                        <strong className="personnel-name">{person.name}</strong>
                        <span className="personnel-username">{person.account}</span>
                      </td>

                      <td>
                        <strong className="personnel-role">{person.role}</strong>
                      </td>

                      <td>
                        <span
                          className={`personnel-status ${
                            person.status !== 'Đang hoạt động'
                              ? 'personnel-status-leave'
                              : 'personnel-status-working'
                          }`}
                        >
                          <span className="personnel-status-dot" />

                          {person.status}
                        </span>
                      </td>

                      <td className="personnel-date-cell">{person.date}</td>

                      <td className="personnel-date-cell">{person.updatedDate}</td>

                      <td>
                        <div className="personnel-row-actions">
                          <button
                            type="button"
                            className="personnel-action-button"
                            onClick={() => openStaffModal(person, 'view')}
                            aria-label={`Xem hồ sơ ${person.name}`}
                            title="Xem hồ sơ"
                            data-tooltip="Xem hồ sơ"
                          >
                            <Eye
                              size={17}
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            className="personnel-action-button personnel-action-edit"
                            onClick={() => openStaffModal(person, 'edit')}
                            aria-label={`Chỉnh sửa ${person.name}`}
                            title="Chỉnh sửa"
                            data-tooltip="Chỉnh sửa"
                          >
                            <Pencil
                              size={17}
                              aria-hidden="true"
                            />
                          </button>
                          {(person.roleCode !== 'ADMIN' || person.isLoginLocked) && (
                            <button
                              type="button"
                              className={`personnel-action-button ${person.status === 'Đang hoạt động' ? 'personnel-action-disable' : 'personnel-action-enable'}`}
                              aria-label={`${person.isLoginLocked ? 'Mở khóa' : person.status === 'Đang hoạt động' ? 'Vô hiệu hóa' : 'Kích hoạt'} ${person.name}`}
                              title={
                                person.isLoginLocked
                                  ? 'Mở khóa đăng nhập'
                                  : person.status === 'Đang hoạt động'
                                    ? 'Vô hiệu hóa'
                                    : 'Kích hoạt'
                              }
                              data-tooltip={
                                person.isLoginLocked
                                  ? 'Mở khóa đăng nhập'
                                  : person.status === 'Đang hoạt động'
                                    ? 'Vô hiệu hóa tài khoản'
                                    : 'Kích hoạt tài khoản'
                              }
                              onClick={() => {
                                if (person.status === 'Đang hoạt động') {
                                  setStatusActionUser(person);
                                } else {
                                  handleToggleAccountStatus(person);
                                }
                              }}
                            >
                              {person.status === 'Đang hoạt động' ? (
                                <UserRoundX
                                  size={17}
                                  aria-hidden="true"
                                />
                              ) : (
                                <UserRoundCheck
                                  size={17}
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}

                  {filteredStaff.length === 0 && (
                    <tr className="personnel-empty-row">
                      <td
                        colSpan={7}
                        className="personnel-empty"
                      >
                        Không tìm thấy người dùng phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredStaff.length > 0 && (
              <div className="personnel-pagination">
                <PaginationSummary
                  count={pagedStaff.length}
                  total={filteredStaff.length}
                  label="người dùng"
                />
                <Pagination
                  page={currentPage}
                  totalPages={totalPages}
                  onChange={setCurrentPage}
                />
              </div>
            )}
          </section>
        </div>

        {modalMode && (
          <div
            className="personnel-modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeModal();
              }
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
                  <span className="personnel-modal-eyebrow">PIANOBEAUTY · NGƯỜI DÙNG</span>
                  <h2 id="personnel-modal-title">
                    {modalMode === 'add'
                      ? 'Thêm người dùng mới'
                      : modalMode === 'edit'
                        ? 'Chỉnh sửa hồ sơ'
                        : 'Thông tin người dùng'}
                  </h2>
                  <p>
                    {modalMode === 'view'
                      ? 'Thông tin chi tiết của người dùng.'
                      : 'Vui lòng điền đầy đủ thông tin bên dưới.'}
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
              {modalMode === 'view' ? (
                <div className="personnel-profile-content">
                  <div className="personnel-profile-hero">
                    <div className="personnel-profile-avatar">
                      {formData.name?.split(' ').pop()?.charAt(0)}
                    </div>
                    <div>
                      <h3>{formData.name}</h3>
                      <div className="personnel-profile-tags">
                        <span>{formData.role}</span>
                        <span>{formData.status}</span>
                      </div>
                    </div>
                  </div>
                  <div className="personnel-profile-grid">
                    <div>
                      <span>Tài khoản đăng nhập</span>
                      <strong>{formData.account || 'Chưa tạo tài khoản'}</strong>
                    </div>
                    <div>
                      <span>Email</span>
                      <strong>{formData.email || 'Chưa cập nhật'}</strong>
                    </div>
                    <div>
                      <span>Số điện thoại</span>
                      <strong>{formData.phone || 'Chưa cập nhật'}</strong>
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
                          password: '',
                        }));
                        setFormError('');
                        setModalMode('edit');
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
                      <span>
                        Họ và tên <b>*</b>
                      </span>
                      <input
                        name="name"
                        value={formData.name || ''}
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
                        value={formData.account || ''}
                        onChange={handleFormChange}
                        placeholder="Ví dụ: nguyen.van.an"
                        autoComplete="username"
                        required
                      />
                    </label>
                    {modalMode === 'add' && (
                      <label className="personnel-modal-field">
                        <span>
                          Mật khẩu <b>*</b>
                        </span>
                        <input
                          type="password"
                          name="password"
                          value={formData.password || ''}
                          onChange={handleFormChange}
                          placeholder="Nhập mật khẩu"
                          autoComplete="new-password"
                          required
                        />
                      </label>
                    )}
                    <div
                      className="personnel-modal-field personnel-modal-select-field"
                      title={
                        modalMode === 'edit' && formData.roleCode === 'ADMIN'
                          ? 'Không thể thay đổi vai trò Quản trị viên'
                          : undefined
                      }
                    >
                      <label htmlFor="personnel-form-role">Vai trò / Chức vụ</label>
                      {isMobile ? (
                        <MobileSelect
                          id="personnel-form-role"
                          label="Vai trò / Chức vụ"
                          value={formData.role || ''}
                          options={formRoles.map((item) => ({
                            value: item.displayName,
                            label: item.optionLabel || item.displayName,
                          }))}
                          onChange={(value) =>
                            handleFormChange({ target: { name: 'role', value } })
                          }
                          disabled={
                            !formRoles.length ||
                            (modalMode === 'edit' && formData.roleCode === 'ADMIN')
                          }
                        />
                      ) : (
                        <select
                          id="personnel-form-role"
                          name="role"
                          value={formData.role || ''}
                          onChange={handleFormChange}
                          disabled={
                            !formRoles.length ||
                            (modalMode === 'edit' && formData.roleCode === 'ADMIN')
                          }
                        >
                          {formRoles.map((item) => (
                            <option
                              key={item.roleId}
                              value={item.displayName}
                            >
                              {item.optionLabel || item.displayName}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <div className="personnel-modal-field personnel-modal-select-field">
                      <label htmlFor="personnel-form-status">Trạng thái</label>
                      {modalMode === 'add' ? (
                        <input
                          id="personnel-form-status"
                          value="Đang hoạt động"
                          readOnly
                        />
                      ) : isMobile ? (
                        <MobileSelect
                          id="personnel-form-status"
                          label="Trạng thái"
                          value={formData.status || 'Đang hoạt động'}
                          options={STATUS_OPTIONS}
                          onChange={(value) =>
                            handleFormChange({ target: { name: 'status', value } })
                          }
                        />
                      ) : (
                        <select
                          id="personnel-form-status"
                          name="status"
                          value={formData.status || 'Đang hoạt động'}
                          onChange={handleFormChange}
                        >
                          {STATUS_OPTIONS.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <label className="personnel-modal-field">
                      <span>
                        Email <b>*</b>
                      </span>
                      <input
                        type="email"
                        name="email"
                        value={formData.email || ''}
                        onChange={handleFormChange}
                        placeholder="name@pianobeauty.vn"
                        autoComplete="email"
                        maxLength={255}
                        required
                      />
                    </label>
                    <label className="personnel-modal-field">
                      <span>
                        Số điện thoại <b>*</b>
                      </span>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone || ''}
                        onChange={handleFormChange}
                        placeholder="Nhập số điện thoại"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={16}
                        title="Nhập số điện thoại dạng 0xxxxxxxxx, 84xxxxxxxxx hoặc +84xxxxxxxxx"
                        required
                      />
                    </label>
                  </div>
                  {formError && <p className="personnel-form-error">{formError}</p>}
                  <div className="personnel-modal-footer">
                    <button
                      type="button"
                      className="personnel-secondary-button"
                      onClick={closeModal}
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="personnel-primary-button"
                    >
                      <Save size={15} /> {modalMode === 'add' ? 'Thêm người dùng' : 'Lưu thay đổi'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </div>
        )}

        {statusActionUser && (
          <div
            className="personnel-confirm-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !changingStatus) {
                setStatusActionUser(null);
              }
            }}
          >
            <section
              className="personnel-confirm-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="status-confirm-title"
            >
              <div className="personnel-confirm-icon danger">!</div>
              <h2 id="status-confirm-title">Vô hiệu hóa tài khoản?</h2>
              <p>
                Bạn có chắc muốn vô hiệu hóa tài khoản của <strong>{statusActionUser.name}</strong>?
              </p>
              <div className="personnel-confirm-actions">
                <button
                  type="button"
                  className="personnel-secondary-button"
                  onClick={() => setStatusActionUser(null)}
                  disabled={changingStatus}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="personnel-confirm-danger"
                  onClick={() => handleToggleAccountStatus(statusActionUser)}
                  disabled={changingStatus}
                >
                  {changingStatus ? 'Đang xử lý...' : 'Xác nhận'}
                </button>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
