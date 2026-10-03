
import { Link, NavLink } from "react-router";
import {
  Brain,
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
  LogOut
} from "lucide-react";

import "./Sidebar.css";

const menuItems = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "Page Layouts", path: "/layouts", icon: PanelsTopLeft },
  { label: "Inventory", path: "/inventory", icon: Package },
  { label: "Repairs", path: "/repairs", icon: Wrench },
  { label: "Reports", path: "/reports", icon: ChartNoAxesColumn },
  { label: "Quản lý nhân sự", path: "/personnel-management", icon: Users },
  { label: "Phân công công việc", path: "/assignments", icon: ClipboardList },
  { label: "Thông báo", path: "/notifications", icon: Bell },
];

export default function Sidebar() {
  return (
    <aside className="app-sidebar">
      <NavLink to="/dashboard" className="sidebar-logo">
        <span className="sidebar-logo-icon">
          <Music size={22} />
        </span>
        <span>PianoBeauty</span>
      </NavLink>

      <div className="sidebar-user">
        <div className="sidebar-user-avatar">
          <UserRound size={24} />
        </div>

        <div className="sidebar-user-detail">
          <strong>Admin Piano</strong>
          <span>Quản trị viên</span>
        </div>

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
            <ChevronDown
              size={14}
              className="sidebar-link-chevron"
            />
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="sidebar-bottom-icon">
          <LogOut size={17} />
        </div>
        <Link to="/login" className="sidebar-bottom-link">
          Đăng xuất
        </Link>
      </div>
    </aside>
  );
}
