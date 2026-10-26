import { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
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
  Warehouse,
  Truck,
  Building2,
} from "lucide-react";

import "./Sidebar.css";

const supplierBatchChildren = [
  { label: "Hợp đồng thương mại", path: "/supplier-batch-management?tab=contracts" },
  { label: "Hóa đơn thương mại", path: "/supplier-batch-management?tab=invoices" },
  { label: "Danh sách Phiếu nhập kho", path: "/supplier-batch-management?tab=receiving" },
  { label: "Nhập lại hàng hoàn", path: "/customer-returns" },
];

const warehouseManagementChildren = [
  { label: "Quản lý đàn", path: "/warehouse-management/instruments" },
  { label: "Quản lý phụ kiện", path: "/warehouse-management/accessories" },
  { label: "Quản lý linh kiện", path: "/warehouse-management/parts" },
];

const outboundOrderChildren = [
  { label: "Danh sách đơn xuất kho", path: "/outbound-orders?tab=orders" },
  { label: "Xuất linh kiện sửa chữa", path: "/outbound-orders?tab=parts" },
  { label: "Danh sách nhiệm vụ", path: "/outbound-orders?tab=tasks" },
];

const repairChildren = [
  { label: "Quản lý đơn sửa chữa", path: "/repair" },
  { label: "Nhiệm vụ sửa chữa", path: "/staff/repair-tasks" },
];

const inventoryAuditChildren = [
  { label: "Phân công kiểm kho", path: "/manager/inventory-task-assignment" },
  { label: "Thực hiện kiểm kho", path: "/staff/inventory-stocktake" },
];

const userManagementChildren = [
  { label: "Danh sách người dùng", path: "/personnel-management" },
  { label: "Yêu cầu đặt lại mật khẩu", path: "/password-reset-requests" },
];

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
      label: "Quản lý nhà cung cấp",
      path: "/supplier-management",
      icon: Building2,
    },
    {
      label: "Quản lý nhập hàng",
      path: "/supplier-batch-management",
      defaultPath: "/supplier-batch-management?tab=contracts",
      icon: Package,
      children: supplierBatchChildren,
    },
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      icon: Truck,
      children: outboundOrderChildren,
    },
    { 
      label: "Quản lý kho", 
      path: "/warehouse-management", 
      defaultPath: "/warehouse-management/instruments",
      icon: Warehouse,
      children: warehouseManagementChildren,
    },
    { label: "Vị trí lưu kho", path: "/warehouse-location", icon: MapPin },
    {
      label: "Quản lý người dùng",
      path: "/user-management",
      defaultPath: "/personnel-management",
      icon: Users,
      children: userManagementChildren,
    },
    {
      label: "Kiểm kê kho hàng",
      path: "/manager/inventory-task-assignment",
      defaultPath: "/manager/inventory-task-assignment",
      icon: ClipboardList,
      children: inventoryAuditChildren,
    },
    {
      label: "Quản lý sửa chữa",
      path: "/repair",
      defaultPath: "/repair",
      icon: Wrench,
      children: repairChildren,
    },
    { label: "Báo cáo", path: "/report", icon: ChartNoAxesColumn },
  ],

  MANAGER: [
    {
      label: "Quản lý nhập hàng",
      path: "/supplier-batch-management",
      defaultPath: "/supplier-batch-management?tab=contracts",
      icon: Package,
      children: supplierBatchChildren,
    },
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      icon: Truck,
      children: outboundOrderChildren,
    },
    {
      label: "Quản lý sửa chữa",
      path: "/repair",
      defaultPath: "/repair",
      icon: Wrench,
      children: repairChildren,
    },
    { label: "Thống kê", path: "/manager-dashboard", icon: LayoutDashboard },
    {
      label: "Kiểm kê kho hàng",
      path: "/manager/inventory-task-assignment",
      defaultPath: "/manager/inventory-task-assignment",
      icon: ClipboardList,
      children: inventoryAuditChildren,
    },
  ],

  STAFF: [
    { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      icon: Truck,
      children: outboundOrderChildren,
    },
    {
      label: "Kiểm kê kho hàng",
      path: "/staff/inventory-stocktake",
      defaultPath: "/staff/inventory-stocktake",
      icon: ClipboardList,
      children: inventoryAuditChildren,
    },
  ],

  REPAIR_TECHNICIAN: [
    { label: "Nhiệm vụ sửa chữa", path: "/staff/repair-tasks", icon: Wrench },
  ],
};

if (!menuByRole.ADMIN.some(m => m.path === "/accounting")) {
  menuByRole.ADMIN.push({ label: "Kế toán", path: "/accounting", icon: ChartNoAxesColumn });
}
menuByRole.ADMIN.push({ label: "Quản lý đơn đang xuất", path: "/dispatch-orders", icon: Truck });
menuByRole.STAFF.push({ label: "Quản lý đơn đang xuất", path: "/dispatch-orders", icon: Truck });
menuByRole.BUSINESS_OWNER = menuByRole.ADMIN;
menuByRole.WAREHOUSE_MANAGER = menuByRole.BUSINESS_OWNER;
menuByRole.MANAGER = menuByRole.BUSINESS_OWNER;
menuByRole.WAREHOUSE_STAFF = menuByRole.STAFF;
if (!menuByRole.STAFF.some(m => m.path === "/customer-returns")) {
  menuByRole.STAFF.push({ label: "Nhập lại hàng hoàn", path: "/customer-returns", icon: Package });
}
if (!menuByRole.REPAIR_TECHNICIAN.some(m => m.path === "/customer-returns")) {
  menuByRole.REPAIR_TECHNICIAN.push(
    { label: "Kiểm định hàng hoàn", path: "/customer-returns", icon: Package }
  );
}
menuByRole.ACCOUNTANT = [
  { label: "Quản lý đơn đang xuất", path: "/dispatch-orders", icon: Truck },
  { label: "Kế toán", path: "/accounting", icon: ChartNoAxesColumn },
  { label: "Nhập lại hàng hoàn", path: "/customer-returns", icon: Package },
];

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();

  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem("sidebar-collapsed") === "true",
  );

  const [expandedSubmenus, setExpandedSubmenus] = useState(() => ({
    "/supplier-batch-management": location.pathname.startsWith("/supplier-batch-management"),
    "/warehouse-management": location.pathname.startsWith("/warehouse-management"),
    "/outbound-orders": location.pathname.startsWith("/outbound-orders"),
    "/repair": location.pathname.startsWith("/repair") || location.pathname.startsWith("/staff/repair-tasks"),
    "/manager/inventory-task-assignment": location.pathname.startsWith("/manager/inventory-task-assignment") || location.pathname.startsWith("/staff/inventory-stocktake") || location.pathname.startsWith("/inventory-audit"),
    "/staff/inventory-stocktake": location.pathname.startsWith("/manager/inventory-task-assignment") || location.pathname.startsWith("/staff/inventory-stocktake") || location.pathname.startsWith("/inventory-audit"),
    "/user-management": location.pathname === "/personnel-management" || location.pathname.startsWith("/password-reset-requests"),
  }));

  useEffect(() => {
    if (location.pathname.startsWith("/supplier-batch-management")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/supplier-batch-management": true }));
    }
    if (location.pathname.startsWith("/warehouse-management")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/warehouse-management": true }));
    }
    if (location.pathname.startsWith("/outbound-orders")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/outbound-orders": true }));
    }
    if (location.pathname.startsWith("/repair") || location.pathname.startsWith("/staff/repair-tasks")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/repair": true }));
    }
    if (location.pathname.startsWith("/manager/inventory-task-assignment") || location.pathname.startsWith("/staff/inventory-stocktake") || location.pathname.startsWith("/inventory-audit")) {
      setExpandedSubmenus((prev) => ({ 
        ...prev, 
        "/manager/inventory-task-assignment": true,
        "/staff/inventory-stocktake": true,
      }));
    }
    if (location.pathname === "/personnel-management" || location.pathname.startsWith("/password-reset-requests")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/user-management": true }));
    }
  }, [location.pathname]);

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
            {menuItems.map((item) => {
              const Icon = item.icon;
              const hasChildren = Boolean(item.children?.length);
              const isParentActive = location.pathname.startsWith(item.path) || Boolean(item.children?.some(c => location.pathname.startsWith(c.path.split('?')[0])));
              const isOpen = Boolean(expandedSubmenus[item.path] ?? isParentActive);

              if (hasChildren) {
                return (
                  <div key={item.path} className={`sidebar-menu-group ${isOpen ? "open" : ""}`}>
                    <div
                      className={`sidebar-link sidebar-parent-link ${isParentActive ? "active" : ""}`}
                      onClick={() => {
                        if (item.path === "/supplier-batch-management") {
                          setExpandedSubmenus((prev) => ({
                            ...prev,
                            [item.path]: true,
                          }));
                          navigate(item.defaultPath);
                          return;
                        }

                        setExpandedSubmenus((prev) => ({
                          ...prev,
                          [item.path]: !isOpen,
                        }));
                        if (!isParentActive) {
                          navigate(item.defaultPath || item.path);
                        }
                      }}
                    >
                      <span className="sidebar-link-label">
                        <Icon size={17} strokeWidth={1.8} />
                        <span>{item.label}</span>
                      </span>

                      <ChevronDown
                        size={14}
                        className={`sidebar-link-chevron ${isOpen ? "expanded" : ""}`}
                      />
                    </div>

                    {isOpen && (
                      <div className="sidebar-submenu">
                        {item.children.map((child) => {
                          const requestedTab = new URLSearchParams(location.search).get("tab");
                          const currentTab = !requestedTab || requestedTab === "contract-reconciliation"
                            ? "contracts"
                            : requestedTab;
                          const targetTab = new URLSearchParams(child.path.split("?")[1] || "").get("tab");

                          let isChildActive = false;
                          if (child.path.startsWith("/supplier-batch-management")) {
                            if (location.pathname.includes("/supplier-batch-management/receiving")) {
                              isChildActive = targetTab === "receiving";
                            } else if (location.pathname.includes("/supplier-batch-management/orders")) {
                              isChildActive = targetTab === "orders";
                            } else if (location.pathname === "/supplier-batch-management") {
                              isChildActive = currentTab === targetTab;
                            }
                          } else if (child.path.startsWith("/outbound-orders")) {
                            if (location.pathname === "/outbound-orders") {
                              isChildActive = currentTab === targetTab;
                            } else if (location.pathname.startsWith("/outbound-orders/")) {
                              isChildActive = targetTab === "orders";
                            }
                          } else if (child.path.startsWith("/repair") || child.path.startsWith("/staff/repair-tasks")) {
                            isChildActive = location.pathname.startsWith(child.path);
                          } else if (child.path.startsWith("/warehouse-management")) {
                            isChildActive = location.pathname === child.path;
                          } else {
                            isChildActive = location.pathname === child.path.split('?')[0];
                          }

                          return (
                            <NavLink
                              key={child.path}
                              to={child.path}
                              className={`sidebar-sub-link ${isChildActive ? "active" : ""}`}
                            >
                              <span className="sidebar-sub-dot" />
                              <span>{child.label}</span>
                            </NavLink>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "active" : ""}`
                  }
                >
                  <span className="sidebar-link-label">
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>
                  </span>

                  <ChevronDown size={14} className="sidebar-link-chevron" />
                </NavLink>
              );
            })}
          </nav>
          <div className="sidebar-logout-container">
            <button
              type="button"
              className="sidebar-logout-btn"
              onClick={handleLogout}
              aria-label="Đăng xuất khỏi hệ thống"
            >
              <span className="sidebar-logout-icon" aria-hidden="true">
                <LogOut size={18} strokeWidth={2} />
              </span>
              <span className="sidebar-logout-text">
                <strong>Đăng xuất</strong>
                <small>Thoát khỏi hệ thống</small>
              </span>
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

export { Sidebar };
export default Sidebar;

