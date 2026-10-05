import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Music2,
  Mail,
  ArrowRight,
  ArrowLeft,
  Info,
} from "lucide-react";
import "./Login.css";
import "./ForgotPassword.css";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Vui lòng nhập địa chỉ email của bạn.");
      return;
    }

    setLoading(true);

    try {
      // TODO: Kết nối API backend gửi OTP.
      // await authApi.forgotPassword({ email: normalizedEmail });
      // navigate("/verify-reset-code", { state: { email: normalizedEmail } });

      setError(
        "Chức năng gửi mã chưa được kết nối với backend. Vui lòng tích hợp API trước khi sử dụng.",
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Không thể gửi mã xác thực. Vui lòng thử lại.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page forgot-page">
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

        <section className="login-card forgot-card">
          <div className="forgot-heading-icon">
            <Mail size={25} />
          </div>

          <div className="login-heading">
            <h2>QUÊN MẬT KHẨU?</h2>
            <p>
              Nhập email đã đăng ký tài khoản. Chúng tôi sẽ gửi mã xác thực để
              bạn có thể đặt lại mật khẩu.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="forgot-email">ĐỊA CHỈ EMAIL</label>
              <div className="input-wrapper">
                <Mail size={19} aria-hidden="true" />
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  placeholder="admin@pianobeauty.vn"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  autoFocus
                  required
                />
              </div>
            </div>

            {error && (
              <div className="login-error forgot-error" role="alert">
                <Info size={17} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="login-button"
              disabled={loading}
            >
              <span>{loading ? "ĐANG GỬI..." : "GỬI MÃ XÁC THỰC"}</span>
              <ArrowRight size={20} />
            </button>
          </form>

          <Link to="/login" className="back-home forgot-back">
            <ArrowLeft size={17} />
            <span>QUAY LẠI ĐĂNG NHẬP</span>
          </Link>
        </section>
      </section>
    </main>
  );
}
