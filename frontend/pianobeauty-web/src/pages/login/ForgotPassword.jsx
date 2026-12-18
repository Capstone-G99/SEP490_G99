import { useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../../api/authService';
import { Music2, Mail, ArrowRight, ArrowLeft, CheckCircle } from 'lucide-react';
import './login.css';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError('Vui lòng nhập địa chỉ email của bạn.');
      return;
    }

    setLoading(true);

    try {
      const result = await requestPasswordReset(normalizedEmail);
      setSuccess(result?.message || 'Yêu cầu đã được tiếp nhận.');
    } catch (err) {
      setError(err.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.');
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
            <Music2
              size={31}
              strokeWidth={2}
            />
          </div>

          <h1 className="brand-name">PIANOBEAUTY</h1>

          <div className="brand-subtitle">MANAGEMENT SYSTEM</div>
        </header>

        <section className="login-card">
          <div className="login-heading">
            <h2>YÊU CẦU CẤP LẠI MẬT KHẨU</h2>
            <p>Nhập email liên kết với tài khoản để nhận hướng dẫn khôi phục mật khẩu.</p>
          </div>

          {success ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '16px',
                padding: '16px 0 0 0',
              }}
            >
              <CheckCircle
                size={64}
                color="#10b981"
              />
              <h3 style={{ fontSize: '20px', fontWeight: 'bold', color: '#0f172a', margin: 0 }}>
                Yêu cầu đã được gửi!
              </h3>
              <p
                style={{
                  textAlign: 'center',
                  color: '#64748b',
                  fontSize: '14px',
                  lineHeight: '1.6',
                }}
              >
                {success} Link khôi phục sau khi được gửi chỉ có hiệu lực trong 10 phút và dùng được
                một lần.
              </p>
              <Link
                to="/login"
                className="login-button back-action-button"
                style={{
                  marginTop: '16px',
                  textDecoration: 'none',
                  display: 'flex',
                  justifyContent: 'center',
                  width: '100%',
                }}
              >
                <ArrowLeft
                  size={20}
                  style={{ marginRight: '8px' }}
                />
                <span>Quay lại</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="email">EMAIL</label>
                <div className="input-wrapper">
                  <Mail size={19} />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    placeholder="VD: nv.khoa@pianobeauty.vn"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>

              {error && (
                <div
                  className="login-error"
                  role="alert"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
                style={{ marginTop: '24px' }}
              >
                <span>{loading ? 'ĐANG GỬI YÊU CẦU...' : 'GỬI YÊU CẦU'}</span>
                {!loading && <ArrowRight size={20} />}
              </button>
            </form>
          )}

          {!success && (
            <div style={{ marginTop: '20px', textAlign: 'center' }}>
              <Link
                to="/login"
                className="forgot-link back-action-button"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
              >
                <ArrowLeft size={16} />
                Quay lại
              </Link>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
