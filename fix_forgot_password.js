const fs = require('fs');
const path = require('path');

const jsxPath = path.join(__dirname, 'frontend/pianobeauty-web/src/pages/login/ForgotPassword.jsx');
let content = fs.readFileSync(jsxPath, 'utf8');

const replacement = `import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Music2,
  Mail,
  ArrowRight,
  ArrowLeft,
  Info,
  CheckCircle,
} from "lucide-react";
import "./Login.css";
import "./ForgotPassword.css";
import { requestPasswordReset } from "../../api/authService";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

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
      await requestPasswordReset(normalizedEmail);
      setSuccess(true);
    } catch (err) {
      setError(
        err.message ||
          "Không thể gửi yêu cầu. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-layout">
      <section className="auth-illustration">
        <div className="auth-illustration-content">
          <h1>Khôi phục tài khoản</h1>
          <p>
            Đừng lo lắng, chúng tôi sẽ hỗ trợ bạn thiết lập lại mật khẩu an toàn
            cho tài khoản PianoBeauty của mình.
          </p>
        </div>
      </section>

      <section className="auth-form-container">
        <section className="auth-form-wrapper">
          <header className="auth-header">
            <Link to="/" className="auth-logo">
              <div className="auth-logo-icon">
                <Music2 size={24} />
              </div>
              <span className="auth-logo-text">PianoBeauty</span>
            </Link>

            <h2 className="auth-title">Yêu cầu cấp lại mật khẩu</h2>
            <p className="auth-subtitle">
              Nhập email liên kết với tài khoản. Hệ thống sẽ gửi yêu cầu cấp lại mật khẩu đến Quản trị viên để cấp mới mật khẩu cho bạn.
            </p>
          </header>

          {success ? (
            <div className="auth-success-message">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', padding: '32px 0' }}>
                <CheckCircle size={64} color="#10b981" />
                <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', margin: 0 }}>Yêu cầu đã được gửi!</h3>
                <p style={{ textAlign: 'center', color: '#64748b', fontSize: '15px', lineHeight: '1.6' }}>
                  Quản trị viên đã nhận được yêu cầu cấp lại mật khẩu cho tài khoản <strong>{email}</strong>. 
                  <br/><br/>
                  Một email chứa mật khẩu mới sẽ được tự động gửi đến bạn ngay sau khi yêu cầu được phê duyệt.
                </p>
                <Link to="/login" className="login-submit" style={{ marginTop: '16px', textDecoration: 'none' }}>
                  QUAY LẠI ĐĂNG NHẬP
                </Link>
              </div>
            </div>
          ) : (
            <form className="login-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="email">Địa chỉ Email</label>
                <div className="input-with-icon">
                  <Mail size={18} className="input-icon" />
                  <input
                    type="email"
                    id="email"
                    placeholder="VD: nv.khoa@pianobeauty.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="form-error">
                  <Info size={16} />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className="login-submit"
                disabled={loading}
              >
                <span>{loading ? "ĐANG GỬI YÊU CẦU..." : "GỬI YÊU CẦU CẤP LẠI MẬT KHẨU"}</span>
                {!loading && <ArrowRight size={20} />}
              </button>
            </form>
          )}

          {!success && (
            <Link to="/login" className="back-home">
              <ArrowLeft size={17} />
              <span>QUAY LẠI TRANG ĐĂNG NHẬP</span>
            </Link>
          )}
        </section>
      </section>
    </main>
  );
}
`;

fs.writeFileSync(jsxPath, replacement, 'utf8');
console.log('Fixed ForgotPassword.jsx');

