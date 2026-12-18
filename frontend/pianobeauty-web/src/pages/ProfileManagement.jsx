import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, UserRound, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Header } from '../components/header/Header';
import Sidebar from '../components/sidebar/Sidebar';
import {
  changeMyPassword,
  getCurrentUser,
  getMyProfile,
  updateMyProfile,
} from '../api/authService';
import { apiErrorMessage } from '../api/apiError';
import './ProfileManagement.css';

export default function ProfileManagement() {
  const navigate = useNavigate();
  const sessionUser = getCurrentUser();
  const [user, setUser] = useState(sessionUser);
  const [profile, setProfile] = useState({
    username: sessionUser?.username || '',
    email: sessionUser?.email || '',
    fullName: sessionUser?.fullName || '',
    phone: sessionUser?.phone || '',
  });
  const [passwords, setPasswords] = useState({ current: '', next: '', confirm: '' });
  const [activeTab, setActiveTab] = useState('profile');
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then((data) => {
        if (!active) {
          return;
        }
        setProfile({
          username: data.username || '',
          email: data.email || '',
          fullName: data.fullName || '',
          phone: data.phone || '',
        });
        setUser((current) => ({
          ...current,
          id: data.userId,
          role: data.roleCode || data.roleName || current?.role,
        }));
      })
      .catch((error) => active && setProfileError(apiErrorMessage(error, 'Không thể tải hồ sơ.')));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!profileMessage && !passwordMessage && !profileError && !passwordError) {
      return undefined;
    }
    const timer = setTimeout(() => {
      setProfileMessage('');
      setPasswordMessage('');
      setProfileError('');
      setPasswordError('');
    }, 5000);
    return () => clearTimeout(timer);
  }, [profileMessage, passwordMessage, profileError, passwordError]);

  const displayName = profile.fullName || profile.username || 'Người dùng';
  const initial = displayName.trim().charAt(0).toLocaleUpperCase('vi') || 'U';

  const submitProfile = async (event) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    setSavingProfile(true);
    try {
      const updated = await updateMyProfile({
        username: profile.username.trim(),
        email: profile.email.trim(),
        fullName: profile.fullName.trim(),
        phone: profile.phone.trim() || null,
      });
      setUser(updated);
      setProfileMessage('Đã cập nhật thông tin tài khoản.');
    } catch (error) {
      setProfileError(apiErrorMessage(error, 'Không thể cập nhật tài khoản.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const submitPassword = async (event) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    if (passwords.next !== passwords.confirm) {
      setPasswordError('Mật khẩu xác nhận không khớp.');
      return;
    }
    if (passwords.next.length < 8) {
      setPasswordError('Mật khẩu mới phải có ít nhất 8 ký tự.');
      return;
    }
    setSavingPassword(true);
    try {
      await changeMyPassword(passwords.current, passwords.next);
      setPasswords({ current: '', next: '', confirm: '' });
      setPasswordMessage('Đổi mật khẩu thành công.');
    } catch (error) {
      setPasswordError(apiErrorMessage(error, 'Không thể đổi mật khẩu.'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="personnel-layout">
      <Sidebar />
      <main className="personnel-main">
        <Header />
        {(profileMessage || passwordMessage || profileError || passwordError) && (
          <div
            className="system-toast-container"
            aria-live="polite"
          >
            {(profileMessage || passwordMessage) && (
              <div
                className="system-toast system-toast-success"
                role="status"
              >
                <CheckCircle2
                  size={20}
                  aria-hidden="true"
                />
                <span>{profileMessage || passwordMessage}</span>
                <button
                  type="button"
                  aria-label="Đóng thông báo"
                  onClick={() => {
                    setProfileMessage('');
                    setPasswordMessage('');
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            )}
            {(profileError || passwordError) && (
              <div
                className="system-toast system-toast-error"
                role="alert"
              >
                <X
                  size={20}
                  aria-hidden="true"
                />
                <span>{profileError || passwordError}</span>
                <button
                  type="button"
                  aria-label="Đóng thông báo lỗi"
                  onClick={() => {
                    setProfileError('');
                    setPasswordError('');
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            )}
          </div>
        )}
        <div className="profile-page">
          <button
            type="button"
            className="profile-back back-action-button"
            onClick={() => navigate(-1)}
          >
            Quay lại
          </button>

          <section
            className="profile-card"
            aria-labelledby="profile-title"
          >
            <div className="profile-hero">
              <div
                className="profile-avatar"
                aria-hidden="true"
              >
                {initial}
              </div>
              <div>
                <p className="profile-eyebrow">Hồ sơ cá nhân</p>
                <h1 id="profile-title">{displayName}</h1>
                <span className="profile-status">Đang hoạt động</span>
              </div>
            </div>

            <div
              className="profile-tabs"
              role="tablist"
              aria-label="Quản lý hồ sơ"
            >
              <button
                type="button"
                role="tab"
                id="profile-tab"
                aria-selected={activeTab === 'profile'}
                aria-controls="profile-panel"
                className={`profile-tab ${activeTab === 'profile' ? 'profile-tab-active' : ''}`}
                onClick={() => setActiveTab('profile')}
              >
                <UserRound size={18} />
                Thông tin cá nhân
              </button>
              <button
                type="button"
                role="tab"
                id="password-tab"
                aria-selected={activeTab === 'password'}
                aria-controls="password-panel"
                className={`profile-tab ${activeTab === 'password' ? 'profile-tab-active' : ''}`}
                onClick={() => setActiveTab('password')}
              >
                <KeyRound size={18} />
                Đổi mật khẩu
              </button>
            </div>

            <div className="profile-sections">
              {activeTab === 'profile' && (
                <form
                  id="profile-panel"
                  role="tabpanel"
                  aria-labelledby="profile-tab"
                  className="profile-form"
                  onSubmit={submitProfile}
                >
                  <div className="profile-section-title">
                    <UserRound size={19} />
                    <h2>Thông tin tài khoản</h2>
                  </div>
                  <div className="profile-form-grid">
                    <label>
                      Họ và tên
                      <input
                        value={profile.fullName}
                        onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                        required
                      />
                    </label>
                    <label>
                      Tên đăng nhập
                      <input
                        value={profile.username}
                        onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                        required
                      />
                    </label>
                    <label>
                      Email
                      <input
                        type="email"
                        value={profile.email}
                        onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                        required
                      />
                    </label>
                    <label>
                      Số điện thoại
                      <input
                        value={profile.phone}
                        onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                        placeholder="Chưa cập nhật"
                      />
                    </label>
                    <label className="profile-role-field">
                      Vai trò
                      <input
                        value={user?.role || 'Chưa xác định'}
                        disabled
                      />
                    </label>
                  </div>
                  <div className="profile-form-actions">
                    <button
                      type="submit"
                      className="profile-primary-button"
                      disabled={savingProfile}
                    >
                      <UserRound size={17} />
                      {savingProfile ? 'Đang lưu...' : 'Lưu thông tin'}
                    </button>
                  </div>
                </form>
              )}

              {activeTab === 'password' && (
                <form
                  id="password-panel"
                  role="tabpanel"
                  aria-labelledby="password-tab"
                  className="profile-form profile-password-form"
                  onSubmit={submitPassword}
                >
                  <div className="profile-section-title">
                    <KeyRound size={19} />
                    <h2>Đổi mật khẩu</h2>
                  </div>
                  <p className="profile-section-help">
                    Mật khẩu mới cần ít nhất 8 ký tự, có chữ hoa, chữ thường và chữ số.
                  </p>
                  <div className="profile-password-grid">
                    <label>
                      Mật khẩu hiện tại
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={passwords.current}
                        onChange={(e) => setPasswords({ ...passwords, current: e.target.value })}
                        autoComplete="current-password"
                        required
                      />
                    </label>
                    <label>
                      Mật khẩu mới
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={passwords.next}
                        onChange={(e) => setPasswords({ ...passwords, next: e.target.value })}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </label>
                    <label>
                      Xác nhận mật khẩu
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={passwords.confirm}
                        onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })}
                        autoComplete="new-password"
                        minLength={8}
                        required
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    className="profile-password-toggle"
                    onClick={() => setShowPasswords((value) => !value)}
                  >
                    {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                    {showPasswords ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  </button>
                  <div className="profile-form-actions">
                    <button
                      type="submit"
                      className="profile-primary-button"
                      disabled={savingPassword}
                    >
                      <KeyRound size={17} />
                      {savingPassword ? 'Đang lưu...' : 'Lưu thay đổi'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
