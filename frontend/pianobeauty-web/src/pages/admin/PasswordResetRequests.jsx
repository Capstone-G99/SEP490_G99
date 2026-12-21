import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authStorage.js';
import { CheckCircle2, Clock, KeyRound, RefreshCw, Search, X } from 'lucide-react';
import userService from '../../api/userService';
import { apiErrorMessage } from '../../api/apiError';
import { Header } from '../../components/header/Header';
import Sidebar from '../../components/sidebar/Sidebar';
import MobileSelect from '../../components/common/MobileSelect';
import './PersonnelManagement.css';
import './PasswordResetRequests.css';

const formatDate = (value) => new Date(value).toLocaleString('vi-VN');
const statusLabels = {
  PENDING: 'Chờ phê duyệt',
  APPROVED: 'Đã phê duyệt',
  REJECTED: 'Đã từ chối',
  COMPLETED: 'Đã đổi mật khẩu',
  EXPIRED: 'Đã hết hạn',
};
const MOBILE_VIEWPORT = '(max-width: 700px)';
const statusOptions = [
  { value: 'all', label: 'Tất cả trạng thái' },
  ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
];

export default function PasswordResetRequests() {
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

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [progress, setProgress] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [isMobile, setIsMobile] = useState(() => window.matchMedia(MOBILE_VIEWPORT).matches);

  useEffect(() => {
    const media = window.matchMedia(MOBILE_VIEWPORT);
    const update = () => setIsMobile(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  const roles = useMemo(
    () => [...new Set(requests.map((item) => item.role).filter(Boolean))],
    [requests],
  );
  const filteredRequests = useMemo(() => {
    const normalizedKeyword = keyword.trim().toLocaleLowerCase('vi-VN');
    return requests.filter((item) => {
      const matchesKeyword =
        !normalizedKeyword ||
        [item.fullName, item.username, item.email].some((value) =>
          value?.toLocaleLowerCase('vi-VN').includes(normalizedKeyword),
        );
      const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
      const matchesRole = roleFilter === 'all' || item.role === roleFilter;
      return matchesKeyword && matchesStatus && matchesRole;
    });
  }, [requests, keyword, statusFilter, roleFilter]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setRequests(await userService.getPasswordResetRequests());
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Không thể tải danh sách yêu cầu.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUserRole && !isAdmin) {
      return;
    }
    loadRequests();
  }, [currentUserRole, isAdmin, loadRequests]);

  const processRequest = async (request, approve) => {
    if (processingId !== null) return;
    setProcessingId(request.requestId);
    setProgress(approve ? 'Đang phê duyệt yêu cầu đặt lại mật khẩu…' : 'Đang từ chối yêu cầu…');
    setError('');
    setMessage('');
    try {
      const result = approve
        ? await userService.approvePasswordResetRequest(request.requestId)
        : await userService.rejectPasswordResetRequest(request.requestId);
      setProgress('');
      setMessage(result.message);
      await loadRequests();
    } catch (cause) {
      setProgress('');
      if (['ECONNABORTED', 'ETIMEDOUT'].includes(cause?.code) || /timeout/i.test(cause?.message)) {
        await loadRequests();
        setError('Phản hồi quá hạn. Vui lòng kiểm tra trạng thái yêu cầu trước khi thử lại.');
      } else {
        setError(apiErrorMessage(cause, 'Không thể xử lý yêu cầu.'));
      }
    } finally {
      setProcessingId(null);
    }
  };

  if (currentUserRole && !isAdmin) {
    return null;
  }

  return (
    <div className="personnel-management-page password-reset-page">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        {(progress || message || error) && (
          <div
            className="system-toast-container"
            aria-live="polite"
          >
            {progress && (
              <div className="system-toast" role="status">
                <Clock size={20} aria-hidden="true" />
                <span>{progress}</span>
                <button type="button" aria-label="Đóng thông báo" onClick={() => setProgress('')}>
                  <X size={18} />
                </button>
              </div>
            )}
            {message && (
              <div
                className="system-toast system-toast-success"
                role="status"
              >
                <CheckCircle2
                  size={20}
                  aria-hidden="true"
                />
                <span>{message}</span>
                <button
                  type="button"
                  aria-label="Đóng thông báo"
                  onClick={() => setMessage('')}
                >
                  <X size={18} />
                </button>
              </div>
            )}
            {error && (
              <div
                className="system-toast system-toast-error"
                role="alert"
              >
                <X
                  size={20}
                  aria-hidden="true"
                />
                <span>{error}</span>
                <button
                  type="button"
                  aria-label="Đóng thông báo lỗi"
                  onClick={() => setError('')}
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>
        )}
        <div className="personnel-content">
          <section className="personnel-heading">
            <div className="personnel-title">
              <span className="personnel-title-mark" />
              <div>
                <h1>Yêu cầu đặt lại mật khẩu</h1>
                <p>Quản lý người dùng / Yêu cầu đặt lại mật khẩu</p>
              </div>
            </div>
          </section>
          <section className="personnel-filters password-request-filters">
            <label className="personnel-field">
              <span>Tìm kiếm yêu cầu</span>
              <div className="personnel-input-wrapper">
                <Search size={17} />
                <input
                  value={keyword}
                  onChange={(event) => setKeyword(event.target.value)}
                  placeholder="Tìm theo họ tên, tên người dùng, email..."
                />
              </div>
            </label>
            <div className="personnel-field personnel-filter-select-field">
              <label htmlFor="password-request-status">Trạng thái</label>
              {isMobile ? (
                <MobileSelect
                  id="password-request-status"
                  label="Trạng thái"
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={statusOptions}
                />
              ) : (
                <select
                  id="password-request-status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="all">Tất cả trạng thái</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option
                      key={value}
                      value={value}
                    >
                      {label}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div className="personnel-field personnel-filter-select-field">
              <label htmlFor="password-request-role">Vai trò</label>
              {isMobile ? (
                <MobileSelect
                  id="password-request-role"
                  label="Vai trò"
                  value={roleFilter}
                  onChange={setRoleFilter}
                  options={[
                    { value: 'all', label: 'Tất cả vai trò' },
                    ...roles.map((role) => ({ value: role, label: role })),
                  ]}
                />
              ) : (
                <select
                  id="password-request-role"
                  value={roleFilter}
                  onChange={(event) => setRoleFilter(event.target.value)}
                >
                  <option value="all">Tất cả vai trò</option>
                  {roles.map((role) => (
                    <option
                      key={role}
                      value={role}
                    >
                      {role}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="button"
              className="personnel-clear-filters"
              disabled={!keyword && statusFilter === 'all' && roleFilter === 'all'}
              onClick={() => {
                setKeyword('');
                setStatusFilter('all');
                setRoleFilter('all');
              }}
            >
              <X size={16} />
              Xóa bộ lọc
            </button>
          </section>
          <section className="personnel-table-card">
            <div className="personnel-table-heading">
              <div>
                <h2>Danh sách yêu cầu đặt lại mật khẩu</h2>
                <p>Lịch sử được sắp xếp theo thời gian yêu cầu mới nhất.</p>
              </div>
              <span>
                {filteredRequests.length}/{requests.length} yêu cầu
              </span>
            </div>
            {loading ? (
              <div className="password-reset-empty-state">
                <RefreshCw className="password-request-spin" />
                <span>Đang tải dữ liệu...</span>
              </div>
            ) : filteredRequests.length === 0 ? (
              <div className="password-reset-empty-state">
                <KeyRound size={36} />
                <strong>
                  {requests.length === 0
                    ? 'Chưa có yêu cầu đặt lại mật khẩu'
                    : 'Không tìm thấy yêu cầu phù hợp'}
                </strong>
              </div>
            ) : (
              <div className="personnel-table-scroll">
                <table
                  className="personnel-table password-request-table"
                  role="table"
                  aria-label="Danh sách yêu cầu đặt lại mật khẩu"
                >
                  <thead role="rowgroup">
                    <tr role="row">
                      <th scope="col">STT</th>
                      <th scope="col">Người dùng</th>
                      <th scope="col">Email</th>
                      <th scope="col">Vai trò</th>
                      <th scope="col">Thời gian yêu cầu</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Người xử lý</th>
                      <th scope="col">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {filteredRequests.map((item, index) => (
                      <tr
                        key={item.requestId}
                        role="row"
                      >
                        <td
                          role="cell"
                          data-label="STT"
                        >
                          {index + 1}
                        </td>
                        <td
                          role="cell"
                          data-label="Người dùng"
                        >
                          <strong>{item.fullName}</strong>
                          <span className="personnel-username">{item.username}</span>
                        </td>
                        <td
                          role="cell"
                          data-label="Email"
                        >
                          {item.email}
                        </td>
                        <td
                          role="cell"
                          data-label="Vai trò"
                        >
                          {item.role}
                        </td>
                        <td
                          role="cell"
                          data-label="Thời gian yêu cầu"
                        >
                          {formatDate(item.requestedAt)}
                        </td>
                        <td
                          role="cell"
                          data-label="Trạng thái"
                        >
                          <span className={`password-request-status ${item.status?.toLowerCase()}`}>
                            {statusLabels[item.status] || item.status}
                          </span>
                        </td>
                        <td
                          role="cell"
                          data-label="Người xử lý"
                        >
                          {item.processedBy || '-'}
                        </td>
                        <td
                          role="cell"
                          data-label="Thao tác"
                        >
                          {item.status === 'PENDING' ? (
                            <div className="password-request-actions">
                              <button
                                type="button"
                                className="approve"
                                disabled={processingId !== null}
                                onClick={() => processRequest(item, true)}
                              >
                                Phê duyệt
                              </button>
                              <button
                                type="button"
                                className="reject"
                                disabled={processingId !== null}
                                onClick={() => processRequest(item, false)}
                              >
                                Từ chối
                              </button>
                            </div>
                          ) : (
                            <span>-</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
