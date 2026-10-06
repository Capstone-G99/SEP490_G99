import { useEffect, useState, useRef } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { getCurrentUser, logout } from "../../api/authService";
import {
  LayoutDashboard,
  PanelsTopLeft,
  Package,
  Users,
  ClipboardList,
  ChevronDown,
  Music,
  LogOut,
  MapPin,
  ChevronsLeft,
  ChevronsRight,
  Wrench,
  ChartNoAxesColumn,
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
    { label: "Quản lý nhân sự", path: "/personnel-management", icon: Users },
    { label: "Phân công kiểm kho", path: "/manager/inventory-task-assignment", icon: ClipboardList },
    { label: "Thực hiện kiểm kho", path: "/staff/inventory-stocktake", icon: ClipboardList },
    { label: "Sửa chữa", path: "/repair", icon: Wrench },
    { label: "Báo cáo", path: "/report", icon: ChartNoAxesColumn },
  ],

  MANAGER: [
    { label: "Thống kê", path: "/manager-dashboard", icon: LayoutDashboard },
    {
      label: "Phân công kiểm kho",
      path: "/manager/inventory-task-assignment",
      icon: ClipboardList,
    },
  ],

  STAFF: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    { label: "Công việc được giao", path: "/staff/inventory-stocktake", icon: ClipboardList },
  ],
};

menuByRole.BUSINESS_OWNER = [
  { label: "Thống kê", path: "/owner/dashboard", icon: LayoutDashboard },
];
menuByRole.WAREHOUSE_MANAGER = menuByRole.MANAGER;
menuByRole.WAREHOUSE_STAFF = menuByRole.STAFF;
menuByRole.REPAIR_TECHNICIAN = menuByRole.STAFF;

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
  const user = getCurrentUser();
  const role = user?.role?.trim().toUpperCase();

  // Nếu role không hợp lệ thì không hiển thị menu
  const menuItems = menuByRole[role] || [];

  const handleLogout = () => {
    logout();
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
