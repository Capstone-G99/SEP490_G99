import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authService";
import { AUTH_USER_CHANGED_EVENT } from "../../api/authStorage";
import "./Header.css";

export function Header() {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);
  const [user, setUser] = useState(() => getCurrentUser());

  const [notifications, setNotifications] = useState([
    { id: 1, title: 'Lô hàng mới', desc: 'Lô đàn Piano Yamaha U3H vừa về kho.', time: '5 phút trước', isRead: false },
    { id: 2, title: 'Đơn sửa chữa hoàn tất', desc: 'Đàn Korg LP-380 đã được sửa xong.', time: '2 giờ trước', isRead: false },
    { id: 3, title: 'Phân công kiểm kho', desc: 'Bạn có nhiệm vụ kiểm kho khu vực A1.', time: '1 ngày trước', isRead: true },
  ]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const syncCurrentUser = (event) => {
      setUser(event.type === AUTH_USER_CHANGED_EVENT ? event.detail : getCurrentUser());
    };

    window.addEventListener(AUTH_USER_CHANGED_EVENT, syncCurrentUser);
    window.addEventListener("storage", syncCurrentUser);
    return () => {
      window.removeEventListener(AUTH_USER_CHANGED_EVENT, syncCurrentUser);
      window.removeEventListener("storage", syncCurrentUser);
    };
  }, []);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAllAsRead = () => {
    setNotifications(notifications.map(n => ({ ...n, isRead: true })));
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  return (
    <header className={`header ${isScrolled ? "header-scrolled" : ""}`}>
      <div className="header-container">
        <div className="header-left">
          <button
            type="button"
            className="header-action-button header-sidebar-toggle"
            onClick={() => window.dispatchEvent(new Event("toggle-sidebar"))}
            aria-label="Đóng mở thanh điều hướng"
            title="Đóng / Mở thanh điều hướng"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>
        <div className="header-right">
          
          <div className="header-notification-wrapper" ref={notificationRef} style={{ position: 'relative' }}>
            <button 
              type="button" 
              className="header-action-button" 
              aria-label="Thông báo"
              onClick={() => setShowNotifications(!showNotifications)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              {unreadCount > 0 && <span className="header-notification-dot">{unreadCount}</span>}
            </button>

            {showNotifications && (
              <div className="notification-dropdown">
                <div className="notification-header">
                  <h3>Thông báo</h3>
                  <button onClick={markAllAsRead}>Đánh dấu đã đọc</button>
                </div>
                <div className="notification-list">
                  {notifications.map(n => (
                    <div key={n.id} className={`notification-item ${n.isRead ? '' : 'unread'}`}>
                      <div className="notification-title">{n.title}</div>
                      <div className="notification-desc">{n.desc}</div>
                      <div className="notification-time">{n.time}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="header-divider" />

          <button
            type="button"
            className="header-user-profile"
            onClick={() => navigate("/profile-management")}
            aria-label="Mở trang quản lý hồ sơ"
            title="Quản lý hồ sơ"
          >
            <div className="header-user-info">
              <div className="header-user-name">{user?.username || "Người dùng"}</div>
              <div className="header-user-role">{user?.role || ""}</div>
            </div>
            <div className="header-user-avatar-wrapper">
              <div className="header-user-avatar">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
                </svg>
              </div>
              <span className="header-user-active-dot" title="Đang hoạt động" />
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
