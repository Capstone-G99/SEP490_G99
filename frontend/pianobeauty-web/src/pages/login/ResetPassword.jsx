import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Info,
  LockKeyhole,
  Music2,
  ShieldCheck,
} from "lucide-react";
import "./ResetPassword.css";

export default function ResetPassword() {
  const location = useLocation();
  const email = location.state?.email;
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");

    if (!password || !confirmPassword) {
      setError("Vui lòng nhập đầy đủ mật khẩu mới và xác nhận mật khẩu.");
      return;
    }

    if (password.length < 8) {
      setError("Mật khẩu mới cần có ít nhất 8 ký tự.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setError(
      "Chức năng đặt lại mật khẩu chưa được kết nối với backend. Vui lòng tích hợp API trước khi sử dụng.",
    );
  };

  return (
    <main className="login-page reset-password-page">
      <div className="login-overlay" />
      <div className="login-decoration login-decoration-top" />
      <div className="login-decoration login-decoration-bottom" />

      <section className="login-content">
        <header className="brand">
          <div className="brand-icon">
            <Music2 size={31} strokeWidth={2} />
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
            <p>
              Tạo mật khẩu mới
              {email ? (
                <>
                  {" "}
                  cho tài khoản <strong>{email}</strong>
                </>
              ) : (
                " cho tài khoản của bạn"
              )}
              .
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="new-password">MẬT KHẨU MỚI</label>
              <div className="input-wrapper">
                <LockKeyhole size={19} aria-hidden="true" />
                <input
                  id="new-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Nhập mật khẩu mới"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    setError("");
                  }}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              <p className="reset-password-help">Mật khẩu cần có ít nhất 8 ký tự.</p>
            </div>

            <div className="form-group">
              <label htmlFor="confirm-password">XÁC NHẬN MẬT KHẨU</label>
              <div className="input-wrapper">
                <LockKeyhole size={19} aria-hidden="true" />
                <input
                  id="confirm-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={(event) => {
                    setConfirmPassword(event.target.value);
                    setError("");
                  }}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() =>
                    setShowConfirmPassword((visible) => !visible)
                  }
                  aria-label={
                    showConfirmPassword
                      ? "Ẩn mật khẩu xác nhận"
                      : "Hiện mật khẩu xác nhận"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff size={19} />
                  ) : (
                    <Eye size={19} />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="login-error reset-password-error" role="alert">
                <Info size={17} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="login-button">
              <span>ĐẶT LẠI MẬT KHẨU</span>
              <ArrowRight size={20} />
            </button>
          </form>

          <Link to="/verify-otp" state={{ email }} className="back-home reset-password-back">
            <ArrowLeft size={17} />
            <span>QUAY LẠI XÁC THỰC OTP</span>
          </Link>
        </section>
      </section>
    </main>
  );
}
