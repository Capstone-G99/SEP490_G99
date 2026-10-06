import { useEffect, useState, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  PanelsTopLeft,
  Package,
  Wrench,
  ChartNoAxesColumn,
  Users,
  ClipboardList,
  Bell,
  Settings,
  UserRound,
  ChevronDown,
  Music,
  LogOut,
  MapPin,
  History,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";

import "./Sidebar.css";

// Menu dành cho từng role
const menuByRole = {
  ADMIN: [
    { label: "Thống kê", path: "/admin-dashboard", icon: LayoutDashboard },
    {
      label: "Dữ Liệu Gốc (Master)",
      path: "/master-data",
      icon: PanelsTopLeft,
    },
    {
      label: "Quản lý lô hàng",
      path: "/supplier-batch-management",
      icon: Package,
    },
    { label: "Quản lý đàn", path: "/instrument-management", icon: Music },
    { label: "Vị trí lưu kho", path: "/warehouse-location", icon: MapPin },
    { label: "Inventory", path: "/inventory", icon: Package },
    { label: "Repairs", path: "/repairs", icon: Wrench },
    { label: "Reports", path: "/reports", icon: ChartNoAxesColumn },
    { label: "Quản lý nhân sự", path: "/personnel-management", icon: Users },
    { label: "Phân công công việc", path: "/assignments", icon: ClipboardList },
    { label: "Thông báo", path: "/notifications", icon: Bell },
    { label: "Cài đặt", path: "/settings", icon: Settings },
  ],

  MANAGER: [
    { label: "Thống kê", path: "/manager-dashboard", icon: LayoutDashboard },
    {
      label: "Phân công kiểm kho",
      path: "/manager/inventory-task-assignment",
      icon: ClipboardList,
    },
    { label: "Báo cáo", path: "/reports", icon: ChartNoAxesColumn },
    { label: "Thông báo", path: "/notifications", icon: Bell },
  ],

  STAFF: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Công việc được giao", path: "/staff/inventory-stocktake", icon: ClipboardList },
  ],
};

export default function Sidebar() {
  const navigate = useNavigate();
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem("sidebar-collapsed") === "true",
  );

  useEffect(() => {
    document.body.classList.toggle("sidebar-collapsed", isCollapsed);
    localStorage.setItem("sidebar-collapsed", String(isCollapsed));

    return () => document.body.classList.remove("sidebar-collapsed");
  }, [isCollapsed]);

  // Lắng nghe sự kiện toggle từ Header hoặc các component khác
  useEffect(() => {
    const handleToggleEvent = () => {
      setIsCollapsed((prev) => !prev);
    };
    window.addEventListener("toggle-sidebar", handleToggleEvent);
    return () => window.removeEventListener("toggle-sidebar", handleToggleEvent);
  }, []);

  // Lấy user đã đăng nhập
  const user = JSON.parse(localStorage.getItem("user") || "null");
  const role = user?.role;

  // Nếu role không hợp lệ thì không hiển thị menu
  const menuItems = menuByRole[role] || [];

  const handleLogout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("accessToken");
    navigate("/login", { replace: true });
  };

  const toggleSidebar = () => {
    setIsCollapsed((collapsed) => !collapsed);
  };

  return (
    <>
      <aside id="app-sidebar" className="app-sidebar">
        <div
          className="sidebar-content"
          aria-hidden={isCollapsed}
          inert={isCollapsed ? "true" : undefined}
        >
          <div className="sidebar-logo">
            <span className="sidebar-logo-icon">
              <Music size={22} />
            </span>
            <span className="sidebar-logo-text">PianoBeauty</span>
          </div>
          <nav className="sidebar-navigation">
            {menuItems.map(({ label, path, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                end
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? "active" : ""}`
                }
              >
                <span className="sidebar-link-label">
                  <Icon size={17} strokeWidth={1.8} />
                  <span>{label}</span>
                </span>

                <ChevronDown size={14} className="sidebar-link-chevron" />
              </NavLink>
            ))}
          </nav>
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: "100%",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: "10px",
              padding: "16px 20px",
              borderTop: "1px solid #e5e7eb",
              backgroundColor: "#fff",
            }}
          >
            <LogOut size={17} color="#dc2626" />

            <button
              type="button"
              onClick={handleLogout}
              style={{
                background: "none",
                border: "none",
                padding: 0,
                color: "#dc2626",
                fontSize: "14px",
                fontWeight: 500,
                cursor: "pointer",
                fontFamily: "inherit",
              }}
            >
              Đăng xuất
            </button>
          </div>
        </div>

        <button
          type="button"
          className={`sidebar-toggle ${isCollapsed ? "is-collapsed" : ""}`}
          onClick={toggleSidebar}
          aria-label={
            isCollapsed ? "Mở thanh điều hướng" : "Thu gọn thanh điều hướng"
          }
          aria-expanded={!isCollapsed}
          aria-controls="app-sidebar"
          title={
            isCollapsed ? "Mở thanh điều hướng" : "Thu gọn thanh điều hướng"
          }
        >
          {isCollapsed ? (
            <ChevronsRight size={18} strokeWidth={2.2} style={{ pointerEvents: 'none' }} />
          ) : (
            <ChevronsLeft size={18} strokeWidth={2.2} style={{ pointerEvents: 'none' }} />
          )}
        </button>
      </aside>
    </>
  );
}