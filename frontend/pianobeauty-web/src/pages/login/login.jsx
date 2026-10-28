import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { login, logout } from "../../api/authService";
import {
  Music2,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Info,
} from "lucide-react";
import "./Login.css";

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: "",
    password: "",
    remember: false,
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (event) => {
    const { name, value, checked, type } = event.target;

    setForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.email.trim() || !form.password) {
      setError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    setLoading(true);

    try {
      const user = await login(form.email, form.password, form.remember);
      localStorage.removeItem("sidebar-collapsed");

      // Redirect according to role
      switch (user.role) {
  case "ACCOUNTANT":
    navigate("/accounting");
    break;
  case "ADMIN":
    navigate("/personnel-management");
    break;

  case "BUSINESS_OWNER":
  case "OWNER":
    navigate("/owner/dashboard");
    break;

  case "MANAGER":
  case "WAREHOUSE_MANAGER":
    navigate("/manager/inventory-task-assignment");
    break;

  case "STAFF":
  case "WAREHOUSE_STAFF":
    navigate("/staff/inventory-stocktake");
    break;

  case "REPAIR_TECHNICIAN":
    navigate("/staff/repair-tasks");
    break;

  case "SALE_STAFF":
  case "SALE":
    navigate("/outbound-orders?tab=handovers");
    break;

  default:
    setError("Vai trò tài khoản không hợp lệ.");
    logout();
}
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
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

        <section className="login-card">
          <div className="login-heading">
            <h2>ĐĂNG NHẬP HỆ THỐNG</h2>
            <p>
              Sử dụng tài khoản của bạn để truy cập kho đàn piano, theo dõi sửa
              chữa, phân công và báo cáo linh kiện.
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="email">EMAIL</label>

              <div className="input-wrapper">
                <Mail size={19} />
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="Nhập email"
                  value={form.email}
                  onChange={handleChange}
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            <div className="form-group password-group">
              <label htmlFor="password">MẬT KHẨU</label>

              <div className="input-wrapper">
                <LockKeyhole size={19} />

                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Nhập mật khẩu"
                  value={form.password}
                  onChange={handleChange}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <Link to="/forgot-password" className="forgot-link">
                Yêu cầu cấp lại mật khẩu
              </Link>
            </div>
            <label className="remember-row">
              <input
                type="checkbox"
                name="remember"
                checked={form.remember}
                onChange={handleChange}
              />
              <span>Ghi nhớ đăng nhập</span>
            </label>
            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="login-button" disabled={loading}>
              <span>{loading ? "ĐANG XỬ LÝ..." : "ĐĂNG NHẬP"}</span>
              <ArrowRight size={20} />
            </button>
          </form>
        </section>
      </section>
    </main>
  );
}


