import './Footer.css';

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-top">
        <div className="footer-grid">
          <div className="footer-brand-section">
            <div className="footer-brand-header">
              <div className="footer-logo">🎵</div>
              <span className="footer-brand-name">PIANOBEAUTY</span>
            </div>
            <p className="footer-brand-desc">
              Trung tâm kỹ thuật piano hàng đầu, chuyên cung cấp các giải pháp phục hồi, tân trang
              và bảo dưỡng nhạc cụ chuyên nghiệp với tiêu chuẩn quốc tế.
            </p>
            <div className="footer-brand-system">
              <span className="footer-system-dot" />
              <span>PMIMS Enterprise — Hệ thống quản lý kỹ thuật</span>
            </div>
          </div>

          <div className="footer-contact-section">
            <h4 className="footer-heading">LIÊN HỆ HỖ TRỢ</h4>
            <ul className="footer-list">
              <li>
                <a
                  href="tel:+84123456789"
                  className="footer-link-group"
                >
                  <span className="footer-icon-box">📞</span>
                  <span className="footer-link-text">+84 123 456 789</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:support@pianobeauty.vn"
                  className="footer-link-group"
                >
                  <span className="footer-icon-box">✉️</span>
                  <span className="footer-link-text">support@pianobeauty.vn</span>
                </a>
              </li>
              <li className="footer-work-hours-item">
                <span className="footer-work-hours">
                  Thời gian làm việc kỹ thuật: 08:00 - 18:00 (Thứ 2 - Thứ 7)
                </span>
              </li>
            </ul>
          </div>

          <div className="footer-nav-section">
            <h4 className="footer-heading">HỆ THỐNG</h4>
            <ul className="footer-list">
              <li>
                <a
                  href="#"
                  className="footer-nav-link"
                >
                  <svg
                    className="footer-nav-icon footer-nav-icon-server"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span className="footer-nav-text">Trạng thái máy chủ</span>
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="footer-nav-link"
                >
                  <svg
                    className="footer-nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
                    />
                  </svg>
                  <span className="footer-nav-text">Điều khoản sử dụng</span>
                </a>
              </li>
              <li>
                <a
                  href="#"
                  className="footer-nav-link"
                >
                  <svg
                    className="footer-nav-icon"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z"
                    />
                  </svg>
                  <span className="footer-nav-text">Chính sách bảo mật</span>
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="footer-divider" />

      <div className="footer-bottom">
        <div className="footer-bottom-container">
          <span className="footer-copyright">
            © 2026 PIANOBEAUTY MANAGEMENT SYSTEM. ALL RIGHTS RESERVED.
          </span>
          <div className="footer-version">
            <span className="footer-version-badge">
              <span className="footer-version-dot" />
              v1.0.0
            </span>
            <span className="footer-separator">|</span>
            <span>PMIMS Enterprise</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
