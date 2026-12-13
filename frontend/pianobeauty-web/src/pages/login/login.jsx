import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getCurrentUser, hasSession, login, logout } from "../../api/authService";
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
import "./login.css";

const REMEMBERED_EMAIL_KEY = "pb_remembered_login_email";

const homePathForRole = (role, permissions = []) => {
  switch (String(role || "").trim().toUpperCase()) {
    case "ACCOUNTANT": return "/accounting";
    case "ADMIN": return "/personnel-management";
    case "BUSINESS_OWNER":
    case "OWNER": return "/owner/dashboard";
    case "MANAGER":
    case "WAREHOUSE_MANAGER": return "/manager/inventory-task-assignment";
    case "STAFF":
    case "WAREHOUSE_STAFF": return "/outbound-orders?tab=tasks";
    case "REPAIR_TECHNICIAN": return "/staff/repair-tasks";
    case "SALE_STAFF":
    case "SALE": return "/outbound-orders?tab=handovers";
    default:
      if (permissions.includes('inventory.read')) return '/warehouse-management/instruments';
      if (permissions.includes('report.read')) return '/report';
      if (permissions.includes('user.manage')) return '/personnel-management';
      if (permissions.includes('role.manage')) return '/role-permissions';
      if (permissions.includes('permission.manage')) return '/permission-groups';
      return '/profile-management';
  }
};

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState(() => {
    const rememberedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY) || "";
    return {
    email: rememberedEmail,
    password: "",
    remember: Boolean(rememberedEmail),
    };
  });

  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!hasSession()) return;
    const path = homePathForRole(getCurrentUser()?.role, getCurrentUser()?.permissions);
    if (path) navigate(path, { replace: true });
  }, [navigate]);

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
      if (form.remember) localStorage.setItem(REMEMBERED_EMAIL_KEY, form.email.trim());
      else localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      localStorage.removeItem("sidebar-collapsed");

      const path = homePathForRole(user.role, user.permissions);
      if (path) navigate(path, { replace: true });
      else {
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


