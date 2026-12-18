import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  KeyRound,
  Pencil,
  Plus,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import { getAccessToken, getCurrentUser, saveSession } from '../../api/authStorage';
import permissionService from '../../api/permissionService';
import { apiErrorMessage } from '../../api/apiError';
import modal from '../../services/modalService';
import './PermissionManagement.css';

const SYSTEM_ROLES = new Set([
  'ADMIN',
  'BUSINESS_OWNER',
  'WAREHOUSE_STAFF',
  'REPAIR_TECHNICIAN',
  'SALE_STAFF',
]);
const GROUP_LABELS = {
  masterdata: 'Dữ liệu danh mục',
  inventory: 'Kho và tồn hàng',
  inspection: 'Kiểm định',
  repair: 'Sửa chữa',
  user: 'Người dùng',
  role: 'Vai trò',
  permission: 'Quyền hệ thống',
  sparepart: 'Linh kiện',
  other: 'Khác',
};
const permissionGroup = (code) => {
  const prefix = String(code || '')
    .split('.')[0]
    .toLowerCase();
  return Object.hasOwn(GROUP_LABELS, prefix) ? prefix : 'other';
};

export default function PermissionManagement() {
  const navigate = useNavigate();
  const currentRole = String(
    getCurrentUser()?.roleCode || getCurrentUser()?.role || '',
  ).toUpperCase();
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState(new Set());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [roleDialog, setRoleDialog] = useState(null);
  const [roleForm, setRoleForm] = useState({ roleCode: '', roleName: '', description: '' });
  const [collapsedGroups, setCollapsedGroups] = useState(new Set());

  useEffect(() => {
    if (currentRole && currentRole !== 'ADMIN') {
      navigate('/admin-dashboard', { replace: true });
    }
  }, [currentRole, navigate]);

  const loadData = async (preferredRoleId) => {
    setLoading(true);
    setError('');
    try {
      const [roleData, permissionData] = await Promise.all([
        permissionService.getRoles(),
        permissionService.getPermissions(),
      ]);
      const nextRoles = Array.isArray(roleData) ? roleData : [];
      setRoles(nextRoles);
      setPermissions(Array.isArray(permissionData) ? permissionData : []);
      const nextId =
        preferredRoleId && nextRoles.some((item) => item.roleId === preferredRoleId)
          ? preferredRoleId
          : (nextRoles[0]?.roleId ?? null);
      setSelectedRoleId(nextId);
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể tải dữ liệu phân quyền.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentRole === 'ADMIN') {
      void loadData();
    }
  }, [currentRole]);

  const selectedRole = roles.find((item) => item.roleId === selectedRoleId) || null;
  useEffect(() => {
    setSelectedPermissionIds(
      new Set((selectedRole?.permissions || []).map((item) => item.permissionId)),
    );
  }, [selectedRoleId, roles]);

  const filteredPermissions = useMemo(() => {
    const keyword = search.trim().toLocaleLowerCase('vi');
    return permissions.filter(
      (item) =>
        !keyword ||
        [item.permissionCode, item.permissionName, item.description].some((value) =>
          String(value || '')
            .toLocaleLowerCase('vi')
            .includes(keyword),
        ),
    );
  }, [permissions, search]);

  const permissionGroups = useMemo(() => {
    const groups = new Map();
    filteredPermissions.forEach((permission) => {
      const key = permission.groupCode || permissionGroup(permission.permissionCode);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(permission);
    });
    return [...groups.entries()];
  }, [filteredPermissions]);

  const dirty =
    selectedRole &&
    (() => {
      const original = new Set((selectedRole.permissions || []).map((item) => item.permissionId));
      return (
        original.size !== selectedPermissionIds.size ||
        [...original].some((id) => !selectedPermissionIds.has(id))
      );
    })();

  const toggleCollapsedGroup = (key) =>
    setCollapsedGroups((previous) => {
      const next = new Set(previous);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const togglePermission = (id) =>
    setSelectedPermissionIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  const toggleGroup = (items) =>
    setSelectedPermissionIds((previous) => {
      const next = new Set(previous);
      const allSelected = items.every((item) => next.has(item.permissionId));
      items.forEach((item) =>
        allSelected ? next.delete(item.permissionId) : next.add(item.permissionId),
      );
      return next;
    });

  const savePermissions = async () => {
    if (!selectedRole) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      await permissionService.updateRolePermissions(selectedRole.roleId, [
        ...selectedPermissionIds,
      ]);
      const sessionUser = getCurrentUser();
      const sessionRole = String(sessionUser?.roleCode || sessionUser?.role || '').toUpperCase();
      if (sessionUser && sessionRole === String(selectedRole.roleCode || '').toUpperCase()) {
        const permissionCodes = permissions
          .filter((item) => selectedPermissionIds.has(item.permissionId))
          .map((item) => item.permissionCode);
        saveSession(getAccessToken(), { ...sessionUser, permissions: permissionCodes });
      }
      await loadData(selectedRole.roleId);
      await modal.alert('Đã cập nhật quyền cho vai trò.', 'Thành công', { variant: 'success' });
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể cập nhật quyền.'));
    } finally {
      setSaving(false);
    }
  };

  const openRoleDialog = (role) => {
    setRoleDialog(role ? 'edit' : 'create');
    setRoleForm(
      role
        ? { roleCode: role.roleCode, roleName: role.roleName, description: role.description || '' }
        : { roleCode: '', roleName: '', description: '' },
    );
  };
  const submitRole = async (event) => {
    event.preventDefault();
    const payload = {
      ...roleForm,
      roleCode: roleForm.roleCode.trim().toUpperCase(),
      roleName: roleForm.roleName.trim(),
      description: roleForm.description.trim() || null,
    };
    setSaving(true);
    setError('');
    try {
      const saved =
        roleDialog === 'edit'
          ? await permissionService.updateRole(selectedRole.roleId, payload)
          : await permissionService.createRole(payload);
      setRoleDialog(null);
      await loadData(saved.roleId);
    } catch (err) {
      setError(apiErrorMessage(err, 'Không thể lưu vai trò.'));
    } finally {
      setSaving(false);
    }
  };
  const deleteRole = async () => {
    if (!selectedRole) {
      return;
    }
    const confirmed = await modal.confirm({
      title: 'Xóa vai trò',
      message: `Xóa vai trò “${selectedRole.roleName}”?`,
      variant: 'danger',
      confirmText: 'Xóa vai trò',
    });
    if (!confirmed) {
      return;
    }
    try {
      await permissionService.deleteRole(selectedRole.roleId);
      await loadData();
    } catch (err) {
      setError(
        apiErrorMessage(err, 'Không thể xóa vai trò. Vai trò đang có người dùng sẽ không thể xóa.'),
      );
    }
  };

  return (
    <div className="personnel-layout permission-page">
      <Sidebar />
      <main className="personnel-main permission-main">
        <Header />
        <div className="permission-content">
          <header className="permission-titlebar">
            <div>
              <span className="permission-eyebrow">
                <ShieldCheck size={15} /> PHÂN QUYỀN
              </span>
              <h1>Quản lý phân quyền</h1>
              <p>Quản lý vai trò và phạm vi thao tác của từng nhóm người dùng.</p>
            </div>
            <button
              className="permission-primary"
              onClick={() => openRoleDialog(null)}
            >
              <Plus size={17} /> Tạo vai trò
            </button>
          </header>
          {error && (
            <div
              className="permission-error"
              role="alert"
            >
              {error}
              <button onClick={() => setError('')}>
                <X size={16} />
              </button>
            </div>
          )}
          <section className="permission-stats">
            <div>
              <ShieldCheck />
              <span>
                <strong>{roles.length}</strong> vai trò
              </span>
            </div>
            <div>
              <KeyRound />
              <span>
                <strong>{permissions.length}</strong> quyền hệ thống
              </span>
            </div>
            <div>
              <Users />
              <span>
                <strong>{roles.reduce((sum, item) => sum + Number(item.userCount || 0), 0)}</strong> người dùng đã gán</span>
            </div>
          </section>
          <div className="permission-workspace">
            <aside className="permission-roles">
              <div className="permission-panel-heading">
                <div>
                  <h2>Vai trò</h2>
                  <small>Chọn vai trò để cấu hình</small>
                </div>
              </div>
              {loading ? (
                <p className="permission-placeholder">Đang tải…</p>
              ) : (
                roles.map((role) => (
                  <button
                    key={role.roleId}
                    className={`permission-role-item ${role.roleId === selectedRoleId ? 'active' : ''}`}
                    onClick={() => setSelectedRoleId(role.roleId)}
                  >
                    <span className="permission-role-icon">
                      <ShieldCheck size={18} />
                    </span>
                    <span className="permission-role-copy">
                      <strong>{role.roleName}</strong>
                      <code>{role.roleCode}</code>
                      <small>
                        {role.userCount || 0} người dùng · {role.permissions?.length || 0} quyền
                      </small>
                    </span>
                    <ChevronRight size={17} />
                  </button>
                ))
              )}
            </aside>
            <section className="permission-permissions">
              {!selectedRole ? (
                <p className="permission-placeholder">Chưa có vai trò để cấu hình.</p>
              ) : (
                <>
                  <div className="permission-panel-heading permission-permission-heading">
                    <div>
                      <h2>{selectedRole.roleName}</h2>
                      <p>{selectedRole.description || 'Chưa có mô tả cho vai trò này.'}</p>
                    </div>
                    <div className="permission-role-actions">
                      <button onClick={() => openRoleDialog(selectedRole)}>
                        <Pencil size={16} /> Sửa
                      </button>
                      {selectedRole.roleCode !== 'ADMIN' && (
                        <button
                          className="danger"
                          onClick={deleteRole}
                        >
                          <Trash2 size={16} /> Xóa
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="permission-toolbar">
                    <label>
                      <Search size={16} />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Tìm theo mã hoặc tên quyền…"
                      />
                      {search && (
                        <button
                          type="button"
                          className="permission-search-clear"
                          onClick={() => setSearch('')}
                          aria-label="Xóa nội dung tìm kiếm"
                          title="Xóa tìm kiếm"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </label>
                    <div>
                      <button
                        onClick={() =>
                          setSelectedPermissionIds(
                            new Set(permissions.map((item) => item.permissionId)),
                          )
                        }
                      >
                        Chọn tất cả
                      </button>
                      <button onClick={() => setSelectedPermissionIds(new Set())}>Bỏ tất cả</button>
                    </div>
                  </div>
                  <div className="permission-groups">
                    {permissionGroups.map(([key, items]) => {
                      const selectedCount = items.filter((item) =>
                        selectedPermissionIds.has(item.permissionId),
                      ).length;
                      const collapsed = collapsedGroups.has(key);
                      return (
                        <article
                          className={`permission-group ${collapsed ? 'collapsed' : ''}`}
                          key={key}
                        >
                          <header>
                            <div className="permission-group-heading">
                              <input
                                type="checkbox"
                                checked={selectedCount === items.length && items.length > 0}
                                ref={(input) => {
                                  if (input) {
                                    input.indeterminate =
                                      selectedCount > 0 && selectedCount < items.length;
                                  }
                                }}
                                onChange={() => toggleGroup(items)}
                                aria-label={`Chọn toàn bộ quyền nhóm ${GROUP_LABELS[key] || key}`}
                              />
                              <button
                                type="button"
                                onClick={() => toggleCollapsedGroup(key)}
                                aria-expanded={!collapsed}
                              >
                                {collapsed ? <ChevronRight size={17} /> : <ChevronDown size={17} />}
                                <span>{GROUP_LABELS[key] || key}</span>
                              </button>
                            </div>
                            <small>
                              {selectedCount}/{items.length}
                            </small>
                          </header>
                          {!collapsed && (
                            <div>
                              {items.map((permission) => (
                                <label
                                  className="permission-permission"
                                  key={permission.permissionId}
                                >
                                  <input
                                    type="checkbox"
                                    checked={selectedPermissionIds.has(permission.permissionId)}
                                    onChange={() => togglePermission(permission.permissionId)}
                                  />
                                  <span className="permission-checkbox">
                                    <Check size={13} />
                                  </span>
                                  <span>
                                    <strong>{permission.permissionName}</strong>
                                    <code>{permission.permissionCode}</code>
                                    <small>{permission.description}</small>
                                  </span>
                                </label>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                  <footer className="permission-savebar">
                    <span>
                      {selectedPermissionIds.size} quyền được chọn {dirty && '· Có thay đổi chưa lưu'}
                    </span>
                    <button
                      className="permission-primary"
                      disabled={!dirty || saving}
                      onClick={savePermissions}
                    >
                      <Save size={17} /> {saving ? 'Đang lưu…' : 'Lưu phân quyền'}
                    </button>
                  </footer>
                </>
              )}
            </section>
          </div>
        </div>
      </main>
      {roleDialog && (
        <div
          className="permission-modal-backdrop"
          onMouseDown={() => setRoleDialog(null)}
        >
          <form
            className="permission-modal"
            onSubmit={submitRole}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <div>
                <h2>{roleDialog === 'create' ? 'Tạo vai trò mới' : 'Cập nhật vai trò'}</h2>
                <p>Vai trò dùng để gom các quyền thao tác trong hệ thống.</p>
              </div>
              <button
                type="button"
                onClick={() => setRoleDialog(null)}
              >
                <X />
              </button>
            </header>
            <label>
              Mã vai trò *
              <input
                required
                maxLength={50}
                pattern="[A-Za-z0-9_-]+"
                value={roleForm.roleCode}
                disabled={roleDialog === 'edit' && SYSTEM_ROLES.has(selectedRole?.roleCode)}
                onChange={(event) =>
                  setRoleForm((previous) => ({
                    ...previous,
                    roleCode: event.target.value.toUpperCase(),
                  }))
                }
                placeholder="VD: WAREHOUSE_MANAGER"
              />
            </label>
            <label>
              Tên vai trò *
              <input
                required
                maxLength={100}
                value={roleForm.roleName}
                onChange={(event) =>
                  setRoleForm((previous) => ({ ...previous, roleName: event.target.value }))
                }
              />
            </label>
            <label>
              Mô tả
              <textarea
                rows={3}
                maxLength={500}
                value={roleForm.description}
                onChange={(event) =>
                  setRoleForm((previous) => ({ ...previous, description: event.target.value }))
                }
              />
            </label>
            <footer>
              <button
                type="button"
                onClick={() => setRoleDialog(null)}
              >
                Hủy
              </button>
              <button
                className="permission-primary"
                disabled={saving}
                type="submit"
              >
                <Save size={16} /> Lưu vai trò
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
