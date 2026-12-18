import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, FolderKey, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../../components/sidebar/Sidebar';
import { Header } from '../../components/header/Header';
import permissionService from '../../api/permissionService';
import './PermissionGroupManagement.css';

const inferredGroup = (permission) => permission.groupCode || 'other';

export default function PermissionGroupManagement() {
  const navigate = useNavigate();
  const [permissions, setPermissions] = useState([]);
  const [groups, setGroups] = useState([]);
  const [groupCode, setGroupCode] = useState('inspection');
  const [selected, setSelected] = useState(new Set());
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ groupCode: '', groupName: '', description: '' });

  useEffect(() => {
    Promise.all([permissionService.getPermissions(), permissionService.getPermissionGroups()])
      .then(([permissionData, groupData]) => {
        setPermissions(permissionData);
        setGroups(groupData);
        if (groupData[0]) {
          setGroupCode(groupData[0].groupCode);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setSelected(
      new Set(
        permissions
          .filter((item) => inferredGroup(item) === groupCode)
          .map((item) => item.permissionId),
      ),
    );
    setMessage('');
  }, [groupCode, permissions, groups]);

  const currentGroup = groups.find((group) => group.groupCode === groupCode);
  const submitGroup = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (dialog?.permissionGroupId) {
        await permissionService.updatePermissionGroup(dialog.permissionGroupId, form);
      } else {
        await permissionService.createPermissionGroup(form);
      }
      const next = await permissionService.getPermissionGroups();
      setGroups(next);
      setGroupCode(form.groupCode || groupCode);
      setDialog(null);
    } finally {
      setSaving(false);
    }
  };
  const removeGroup = async (group) => {
    if (
      !window.confirm(
        `Xóa nhóm “${group.groupName}”? Các quyền trong nhóm sẽ trở thành chưa phân loại.`,
      )
    ) {
      return;
    }
    await permissionService.deletePermissionGroup(group.permissionGroupId);
    const next = groups.filter((item) => item.permissionGroupId !== group.permissionGroupId);
    setGroups(next);
    setGroupCode(next[0]?.groupCode || '');
    setPermissions((previous) =>
      previous.map((item) =>
        item.groupCode === group.groupCode ? { ...item, groupCode: null } : item,
      ),
    );
  };

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return permissions.filter(
      (item) =>
        !term ||
        `${item.permissionName} ${item.permissionCode} ${item.description || ''}`
          .toLowerCase()
          .includes(term),
    );
  }, [permissions, search]);

  const toggle = (id) =>
    setSelected((previous) => {
      const next = new Set(previous);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      await permissionService.assignPermissionGroup(groupCode, [...selected]);
      setPermissions((previous) =>
        previous.map((item) =>
          selected.has(item.permissionId)
            ? { ...item, groupCode }
            : item.groupCode === groupCode
              ? { ...item, groupCode: null }
              : item,
        ),
      );
      setMessage('Đã cập nhật quyền trong nhóm.');
    } catch {
      setMessage('Không thể lưu nhóm quyền. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="personnel-layout pgm-page">
      <Sidebar />
      <main className="personnel-main pgm-main">
        <Header />
        <div className="pgm-content">
          <header className="pgm-title">
            <div>
              <span>QUẢN LÝ NHÓM QUYỀN</span>
              <h1>Chuyển quyền vào nhóm</h1>
              <p>Chọn nhóm và đánh dấu các quyền cần hiển thị trong nhóm đó.</p>
            </div>
            <button onClick={() => navigate('/role-permissions')}>
              <ArrowLeft size={17} /> Quay lại phân quyền
            </button>
          </header>
          <div className="pgm-layout">
            <aside className="pgm-groups">
              <div className="pgm-group-title">
                <h2>Nhóm quyền</h2>
                <button
                  title="Thêm nhóm"
                  onClick={() => {
                    setForm({ groupCode: '', groupName: '', description: '' });
                    setDialog({});
                  }}
                >
                  <Plus size={17} />
                </button>
              </div>
              {groups.map((group) => (
                <div
                  className={`pgm-group-row ${group.groupCode === groupCode ? 'active' : ''}`}
                  key={group.groupCode}
                >
                  <button
                    className="pgm-group-select"
                    onClick={() => setGroupCode(group.groupCode)}
                  >
                    <FolderKey size={18} />
                    <span>
                      <strong>{group.groupName}</strong>
                      <small>
                        {
                          permissions.filter((item) => inferredGroup(item) === group.groupCode)
                            .length
                        } quyền</small>
                    </span>
                  </button>
                  <button
                    title="Sửa"
                    onClick={() => {
                      setForm({
                        groupCode: group.groupCode,
                        groupName: group.groupName,
                        description: group.description || '',
                      });
                      setDialog(group);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    title="Xóa"
                    onClick={() => removeGroup(group)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </aside>
            <section className="pgm-permissions">
              <header>
                <div>
                  <h2>{currentGroup?.groupName || 'Nhóm quyền'}</h2>
                  <p>{selected.size} quyền được chọn</p>
                </div>
                <button
                  className="pgm-save"
                  disabled={saving}
                  onClick={save}
                >
                  <Save size={17} /> {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                </button>
              </header>
              <div className="pgm-toolbar">
                <label>
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm tên hoặc mã quyền…"
                  />
                </label>
                <button
                  onClick={() => setSelected(new Set(visible.map((item) => item.permissionId)))}
                >
                  Chọn tất cả
                </button>
                <button onClick={() => setSelected(new Set())}>Bỏ tất cả</button>
              </div>
              {message && <div className="pgm-message">{message}</div>}
              <div className="pgm-list">
                {loading ? (
                  <p>Đang tải…</p>
                ) : (
                  visible.map((item) => (
                    <label
                      key={item.permissionId}
                      className={selected.has(item.permissionId) ? 'selected' : ''}
                    >
                      <input
                        type="checkbox"
                        checked={selected.has(item.permissionId)}
                        onChange={() => toggle(item.permissionId)}
                      />
                      <span className="pgm-check">
                        <Check size={13} />
                      </span>
                      <span>
                        <strong>{item.permissionName}</strong>
                        <code>{item.permissionCode}</code>
                        <small>{item.description}</small>
                      </span>
                      <em>
                        {groups.find((group) => group.groupCode === inferredGroup(item))
                          ?.groupName || 'Chưa phân loại'}
                      </em>
                    </label>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
      {dialog && (
        <div className="pgm-modal-backdrop">
          <form
            className="pgm-modal"
            onSubmit={submitGroup}
          >
            <header>
              <h2>{dialog.permissionGroupId ? 'Sửa nhóm quyền' : 'Thêm nhóm quyền'}</h2>
              <button
                type="button"
                onClick={() => setDialog(null)}
              >
                <X />
              </button>
            </header>
            <label>
              Mã nhóm
              <input
                required
                disabled={Boolean(dialog.permissionGroupId)}
                pattern="[A-Za-z0-9_-]+"
                maxLength="50"
                value={form.groupCode}
                onChange={(e) => setForm({ ...form, groupCode: e.target.value.toLowerCase() })}
              />
            </label>
            <label>
              Tên nhóm
              <input
                required
                maxLength="100"
                value={form.groupName}
                onChange={(e) => setForm({ ...form, groupName: e.target.value })}
              />
            </label>
            <label>
              Mô tả
              <textarea
                rows="3"
                maxLength="300"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <footer>
              <button
                type="button"
                onClick={() => setDialog(null)}
              >
                Hủy
              </button>
              <button
                className="pgm-save"
                disabled={saving}
              >
                <Save size={16} />
                Lưu nhóm
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
