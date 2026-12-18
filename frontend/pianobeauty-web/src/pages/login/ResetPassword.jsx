import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Music2,
  ShieldCheck,
} from 'lucide-react';
import './ResetPassword.css';
import { resetPasswordWithToken } from '../../api/authService';
import { apiErrorMessage } from '../../api/apiError';

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!password || !confirmPassword) {
      setError('Vui lòng nhập đầy đủ mật khẩu mới và xác nhận mật khẩu.');
      return;
    }

    if (password.length < 8) {
      setError('Mật khẩu mới cần có ít nhất 8 ký tự.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }

    if (!token) {
      setError('Liên kết đặt lại mật khẩu không hợp lệ.');
      return;
    }
    setLoading(true);
    try {
      await resetPasswordWithToken(token, password);
      setSuccess(true);
    } catch (cause) {
      setError(apiErrorMessage(cause, 'Liên kết không hợp lệ, đã hết hạn hoặc đã được sử dụng.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page reset-password-page">
      <div className="login-overlay" />
      <div className="login-decoration login-decoration-top" />
      <div className="login-decoration login-decoration-bottom" />

      <section className="login-content">
        <header className="brand">
          <div className="brand-icon">
            <Music2
              size={31}
              strokeWidth={2}
            />
          </div>
          <h1 className="brand-name">PIANOBEAUTY</h1>
          <div className="brand-subtitle">MANAGEMENT SYSTEM</div>
        </header>

        <section className="login-card reset-password-card">
          <div className="reset-password-heading-icon">
            <ShieldCheck size={26} />
          </div>

          <div className="login-heading">
            <h2>ĐẶT LẠI MẬT KHẨU</h2>
            <p>Link chỉ dùng một lần và có hiệu lực trong 10 phút.</p>
          </div>

          {success ? (
            <div className="login-success">
              <strong>Đặt lại mật khẩu thành công.</strong>
              <p>Bạn có thể đăng nhập bằng mật khẩu mới.</p>
              <Link
                to="/login"
                className="login-button back-action-button"
              >
                Quay lại
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="new-password">MẬT KHẨU MỚI</label>
                <div className="input-wrapper">
                  <LockKeyhole
                    size={19}
                    aria-hidden="true"
                  />
                  <input
                    id="new-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu mới"
                    value={password}
                    onChange={(event) => {
                      setPassword(event.target.value);
                      setError('');
                    }}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
                <p className="reset-password-help">Mật khẩu cần có ít nhất 8 ký tự.</p>
              </div>

              <div className="form-group">
                <label htmlFor="confirm-password">XÁC NHẬN MẬT KHẨU</label>
                <div className="input-wrapper">
                  <LockKeyhole
                    size={19}
                    aria-hidden="true"
                  />
                  <input
                    id="confirm-password"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu mới"
                    value={confirmPassword}
                    onChange={(event) => {
                      setConfirmPassword(event.target.value);
                      setError('');
                    }}
                    autoComplete="new-password"
                    minLength={8}
                    required
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() => setShowConfirmPassword((visible) => !visible)}
                    aria-label={
                      showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'
                    }
                  >
                    {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  className="login-error reset-password-error"
                  role="alert"
                >
                  <Info size={17} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={loading || !token}
              >
                <span>{loading ? 'ĐANG XỬ LÝ...' : 'ĐẶT LẠI MẬT KHẨU'}</span>
                <ArrowRight size={20} />
              </button>
            </form>
          )}

          <Link
            to="/login"
            className="back-home reset-password-back back-action-button"
          >
            <ArrowLeft size={17} />
            <span>Quay lại</span>
          </Link>
        </section>
      </section>
    </main>
  );
}
