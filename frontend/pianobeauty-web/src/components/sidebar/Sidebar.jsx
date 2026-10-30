import { useEffect, useState } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { getCurrentUser, logout } from "../../api/authService";
import inventoryAuditService, { isAuditTaskAssignedToUser } from "../../api/inventoryAuditService";
import repairService from "../../api/repairService";
import { businessGet } from "../../api/businessService";
import outboundOrderService from "../../api/outboundOrderService";
import orderHandoverService from "../../api/orderHandoverService";
import { receivingService } from "../../api/supplyService";
import userService from "../../api/userService";
import warehouseTransferService from "../../services/warehouseTransferService";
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
  ArrowLeftRight,
} from "lucide-react";

import "./Sidebar.css";

const ownerSupplierBatchChildren = [
  { label: "Sales Contract", path: "/supplier-batch-management?tab=contracts" },
  { label: "Commercial Invoice", path: "/supplier-batch-management?tab=invoices" },
  { label: "Phiếu nhập kho", path: "/supplier-batch-management?tab=receiving" },
  { label: "Nhập lại hàng hoàn", path: "/customer-returns" },
];

const warehouseManagementChildren = [
  { label: "Quản lý đàn", path: "/warehouse-management/instruments" },
  { label: "Quản lý phụ kiện", path: "/warehouse-management/accessories" },
  { label: "Quản lý linh kiện", path: "/warehouse-management/parts" },
  { label: "Vị trí lưu kho", path: "/warehouse-management/locations" },
];

const warehouseStaffTransferChildren = [
  { label: "Nhiệm vụ điều chuyển", path: "/staff/transfer-tasks" },
];

const ownerOutboundOrderChildren = [
  { label: "Danh sách đơn xuất kho", path: "/outbound-orders?tab=orders" },
  { label: "Quản lý đơn đang xuất", path: "/outbound-orders?tab=dispatch" },
  { label: "Xuất linh kiện sửa chữa", path: "/outbound-orders?tab=parts" },
];

const saleStaffOutboundOrderChildren = [
  { label: "Bàn giao đơn hàng", path: "/outbound-orders?tab=handovers" },
  { label: "Quản lý đơn đang xuất", path: "/outbound-orders?tab=dispatch" },
];

const taskOutboundOrderChildren = [
  { label: "Danh sách nhiệm vụ", path: "/outbound-orders?tab=tasks" },
];

const ownerRepairChildren = [
  { label: "Quản lý đơn sửa chữa", path: "/repair" },
];

const technicianRepairChildren = [
  { label: "Nhiệm vụ sửa chữa", path: "/staff/repair-tasks" },
];

const ownerInventoryAuditChildren = [
  { label: "Phân công kiểm kho", path: "/manager/inventory-task-assignment" },
];

const staffInventoryAuditChildren = [
  { label: "Nhiệm vụ kiểm kê", path: "/staff/inventory-stocktake" },
];

const userManagementChildren = [
  { label: "Danh sách người dùng", path: "/personnel-management" },
  { label: "Yêu cầu đặt lại mật khẩu", path: "/password-reset-requests" },
];

const ownerReportItem = { label: "Báo cáo", path: "/report", icon: ChartNoAxesColumn };

const adminUserManagementItem = {
  label: "Quản lý người dùng",
  path: "/user-management",
  defaultPath: "/personnel-management",
  icon: Users,
  children: userManagementChildren,
};

const ownerWarehouseManagementItem = { 
  label: "Quản lý kho", 
  path: "/warehouse-management", 
  defaultPath: "/warehouse-management/instruments",
  icon: Warehouse,
  children: warehouseManagementChildren,
};

const ownerInventoryAuditItem = {
  label: "Kiểm kê kho hàng",
  path: "/manager/inventory-task-assignment",
  defaultPath: "/manager/inventory-task-assignment",
  icon: ClipboardList,
  children: ownerInventoryAuditChildren,
};

const ownerRepairItem = {
  label: "Quản lý sửa chữa",
  path: "/repair",
  defaultPath: "/repair",
  icon: Wrench,
  children: ownerRepairChildren,
};

// Menu dành cho từng role
const menuByRole = {
  // Thống kê, Quản lý Danh mục, Quản lý Nhà cung cấp, Hợp đồng/Hóa đơn nhập hàng, Danh sách đơn xuất kho, Quản lý kho, Phân công kiểm kho, Quản lý sửa chữa, Báo cáo CHỈ DÀNH CHO OWNER
  BUSINESS_OWNER: [
    { label: "Thống kê", path: "/admin-dashboard", icon: LayoutDashboard },
    {
      label: "Quản lý Danh mục",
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
      children: ownerSupplierBatchChildren,
    },
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      defaultPath: "/outbound-orders?tab=orders",
      icon: Truck,
      children: ownerOutboundOrderChildren,
    },
    ownerWarehouseManagementItem,
    ownerInventoryAuditItem,
    ownerRepairItem,
    ownerReportItem,
  ],

  // Admin quản trị hệ thống: Quản lý người dùng DÀNH CHO ADMIN
  ADMIN: [
    adminUserManagementItem,
  ],

  // Manager quản lý nghiệp vụ kho: KHÔNG có quyền truy cập các danh mục quản lý của Owner/Admin
  MANAGER: [],

  STAFF: [
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      defaultPath: "/outbound-orders?tab=tasks",
      icon: Truck,
      children: taskOutboundOrderChildren,
    },
    {
      label: "Kiểm kê kho hàng",
      path: "/staff/inventory-stocktake",
      defaultPath: "/staff/inventory-stocktake",
      icon: ClipboardList,
      children: staffInventoryAuditChildren,
    },
    {
      label: "Nhiệm vụ điều chuyển",
      path: "/staff/transfer-tasks",
      defaultPath: "/staff/transfer-tasks",
      icon: ArrowLeftRight,
      children: warehouseStaffTransferChildren,
    },
  ],

  REPAIR_TECHNICIAN: [
    {
      label: "Quản lý xuất hàng",
      path: "/outbound-orders",
      defaultPath: "/outbound-orders?tab=tasks",
      icon: Truck,
      children: taskOutboundOrderChildren,
    },
    {
      label: "Quản lý sửa chữa",
      path: "/staff/repair-tasks",
      defaultPath: "/staff/repair-tasks",
      icon: Wrench,
      children: technicianRepairChildren,
    },
  ],
};

menuByRole.OWNER = menuByRole.BUSINESS_OWNER;
menuByRole.WAREHOUSE_MANAGER = menuByRole.ADMIN;
menuByRole.WAREHOUSE_STAFF = menuByRole.STAFF;
menuByRole.ACCOUNTANT = [
  { label: "Kế toán", path: "/accounting", icon: ChartNoAxesColumn },
];
menuByRole.SALE_STAFF = [
  {
    label: "Quản lý xuất hàng",
    path: "/outbound-orders",
    defaultPath: "/outbound-orders?tab=handovers",
    icon: Truck,
    children: saleStaffOutboundOrderChildren,
  },
];

function Sidebar() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getCurrentUser();
  const role = (user?.roleCode || user?.role || "").trim().toUpperCase();
  const isStaff = ["STAFF", "WAREHOUSE_STAFF"].includes(role);

  const [isCollapsed, setIsCollapsed] = useState(() => {
    const stored = localStorage.getItem("sidebar-collapsed");
    if (stored !== null) return stored === "true";
    return typeof window !== "undefined" && window.innerWidth <= 768;
  });

  const [expandedSubmenus, setExpandedSubmenus] = useState(() => ({
    "/supplier-batch-management": location.pathname.startsWith("/supplier-batch-management"),
    "/warehouse-management": location.pathname.startsWith("/warehouse-management"),
    "/outbound-orders": location.pathname.startsWith("/outbound-orders"),
    "/repair": location.pathname.startsWith("/repair") || location.pathname.startsWith("/staff/repair-tasks"),
    "/manager/inventory-task-assignment": location.pathname.startsWith("/manager/inventory-task-assignment") || location.pathname.startsWith("/staff/inventory-stocktake") || location.pathname.startsWith("/inventory-audit"),
    "/staff/inventory-stocktake": location.pathname.startsWith("/manager/inventory-task-assignment") || location.pathname.startsWith("/staff/inventory-stocktake") || location.pathname.startsWith("/inventory-audit"),
    "/staff/transfer-tasks": location.pathname.startsWith("/staff/transfer-tasks"),
    "/user-management": location.pathname === "/personnel-management" || location.pathname.startsWith("/password-reset-requests"),
  }));

  useEffect(() => {
    if (location.pathname.startsWith("/staff/transfer-tasks")) {
      setExpandedSubmenus((prev) => ({ ...prev, "/staff/transfer-tasks": true }));
    }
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

  // Đếm nhiệm vụ kiểm kho chưa hoàn thành để đánh dấu chấm đỏ
  const [uncompletedTransferCount, setUncompletedTransferCount] = useState(0);
  const [uncompletedAuditCount, setUncompletedAuditCount] = useState(0);

  useEffect(() => {
    const checkUncompletedTasks = () => {
      try {
        const tasks = inventoryAuditService.getTasks();
        const currentUser = getCurrentUser();
        const currentRole = currentUser?.role?.trim().toUpperCase();
        const isStaff = ["STAFF", "WAREHOUSE_STAFF"].includes(currentRole);
        const isManager = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "BUSINESS_OWNER", "OWNER"].includes(currentRole);

        if (isStaff) {
          const myTasks = tasks.filter(task => isAuditTaskAssignedToUser(task, currentUser));
          // Uncompleted: pending, in_progress, rejected, or anything not approved/completed
          const uncompleted = myTasks.filter((t) => t.status !== "approved" && t.status !== "completed");
          setUncompletedAuditCount(uncompleted.length);
        } else if (isManager) {
          const pendingReview = tasks.filter((t) => t.status === "submitted");
          setUncompletedAuditCount(pendingReview.length);
        } else {
          setUncompletedAuditCount(0);
        }
      } catch (err) {
        console.warn("Lỗi kiểm tra nhiệm vụ kiểm kho trong Sidebar:", err);
      }
    };

    checkUncompletedTasks();

    window.addEventListener("storage", checkUncompletedTasks);
    window.addEventListener("stocktake-updated", checkUncompletedTasks);
    window.addEventListener("inventory-audit-changed", checkUncompletedTasks);
    window.addEventListener("pb_notification_updated", checkUncompletedTasks);

    return () => {
      window.removeEventListener("storage", checkUncompletedTasks);
      window.removeEventListener("stocktake-updated", checkUncompletedTasks);
      window.removeEventListener("inventory-audit-changed", checkUncompletedTasks);
      window.removeEventListener("pb_notification_updated", checkUncompletedTasks);
    };
  }, [location.pathname]);

  // Đếm nhiệm vụ sửa chữa chưa hoàn thành để đánh dấu chấm đỏ
  const [uncompletedRepairCount, setUncompletedRepairCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const checkUncompletedRepairTasks = async () => {
      try {
        const currentUser = getCurrentUser();
        const currentRole = (currentUser?.role || currentUser?.roleCode || "").trim().toUpperCase();
        const currentUserId = currentUser?.userId || currentUser?.id;
        const isTechnician = ["REPAIR_TECHNICIAN", "TECHNICIAN", "KY_THUAT_VIEN"].includes(currentRole);
        const isManager = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "BUSINESS_OWNER", "OWNER"].includes(currentRole);

        if (isTechnician) {
          let workshopCount = 0;
          try {
            const params = currentUserId ? { technicianId: currentUserId } : {};
            const orders = await repairService.getOrders(params);
            if (Array.isArray(orders)) {
              workshopCount = orders.filter(
                (o) => o.status !== "COMPLETED" && o.status !== "CANCELLED"
              ).length;
            }
          } catch (e) {
            console.warn("Lỗi tải đơn sửa chữa trong Sidebar:", e);
          }

          let onSiteCount = 0;
          try {
            const dispatchData = await businessGet("dispatch-orders");
            if (Array.isArray(dispatchData)) {
              onSiteCount = dispatchData.filter((d) => {
                let repair = null;
                if (d.onSiteRepair) {
                  try {
                    repair = typeof d.onSiteRepair === "string" ? JSON.parse(d.onSiteRepair) : d.onSiteRepair;
                  } catch {}
                }
                if (!repair) return false;
                const matchStaff = !currentUserId || String(repair.staffId) === String(currentUserId);
                const isNotDone = repair.status !== "Approved" && repair.status !== "Cancelled" && repair.status !== "Completed";
                return matchStaff && isNotDone;
              }).length;
            }
          } catch (e) {
            // Optional
          }

          if (isMounted) {
            setUncompletedRepairCount(workshopCount + onSiteCount);
          }
        } else if (isManager) {
          try {
            const orders = await repairService.getOrders();
            if (Array.isArray(orders)) {
              const pendingCount = orders.filter(
                (o) => o.status === "PENDING_REVIEW" || o.status === "PENDING_QA"
              ).length;
              if (isMounted) setUncompletedRepairCount(pendingCount);
            }
          } catch (e) {
            // Optional
          }
        } else {
          if (isMounted) setUncompletedRepairCount(0);
        }
      } catch (err) {
        console.warn("Lỗi kiểm tra nhiệm vụ sửa chữa trong Sidebar:", err);
      }
    };

    checkUncompletedRepairTasks();

    window.addEventListener("storage", checkUncompletedRepairTasks);
    window.addEventListener("repair-task-updated", checkUncompletedRepairTasks);
    window.addEventListener("pb_notification_updated", checkUncompletedRepairTasks);
    const intervalId = setInterval(checkUncompletedRepairTasks, 30000);

    return () => {
      isMounted = false;
      window.removeEventListener("storage", checkUncompletedRepairTasks);
      window.removeEventListener("repair-task-updated", checkUncompletedRepairTasks);
      window.removeEventListener("pb_notification_updated", checkUncompletedRepairTasks);
      clearInterval(intervalId);
    };
  }, [location.pathname]);

  // Đếm nhiệm vụ xuất kho & bàn giao chưa hoàn thành
  const [uncompletedOutboundCount, setUncompletedOutboundCount] = useState(0);
  const [uncompletedHandoverCount, setUncompletedHandoverCount] = useState(0);
  const [uncompletedDispatchCount, setUncompletedDispatchCount] = useState(0);
  const [uncompletedTaskCount, setUncompletedTaskCount] = useState(0);
  const [uncompletedOrderCount, setUncompletedOrderCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const checkUncompletedOutbound = async () => {
      try {
        const currentUser = getCurrentUser();
        const currentRole = (currentUser?.role || currentUser?.roleCode || "").trim().toUpperCase();
        const currentUserId = currentUser?.userId || currentUser?.id;
        const isStaff = ["STAFF", "WAREHOUSE_STAFF"].includes(currentRole);
        const isTech = ["REPAIR_TECHNICIAN", "TECHNICIAN", "KY_THUAT_VIEN"].includes(currentRole);
        const isSale = ["SALE_STAFF", "SALE"].includes(currentRole);
        const isOwner = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "BUSINESS_OWNER", "OWNER"].includes(currentRole);

        if (isTech || isStaff) {
          const orders = await outboundOrderService.getOrders().catch(() => []);
          if (Array.isArray(orders) && isMounted) {
            const myTasks = orders.filter((o) => {
              const matchAssigned = !currentUserId || String(o.assignedTo) === String(currentUserId);
              const isNotDone = o.status !== "Completed" && o.status !== "Cancelled";
              return matchAssigned && isNotDone;
            });
            setUncompletedOutboundCount(myTasks.length);
          }
        } else if (isSale) {
          const [handovers, dispatchOrders] = await Promise.all([
            orderHandoverService.getAll().catch(() => []),
            businessGet('dispatch-orders').catch(() => [])
          ]);
          if (isMounted) {
            const myHandovers = Array.isArray(handovers) ? handovers.filter((h) => {
              const matchSale = !currentUserId || String(h.saleStaffId) === String(currentUserId);
              return matchSale && h.status === "PENDING";
            }) : [];
            const myDispatches = Array.isArray(dispatchOrders) ? dispatchOrders.filter((d) => {
              const matchSale = !currentUserId || String(d.handoverInfo?.saleStaffId) === String(currentUserId);
              return matchSale && (d.status === "PendingDispatch" || d.status === "Delivering");
            }) : [];
            setUncompletedHandoverCount(myHandovers.length);
            setUncompletedDispatchCount(myDispatches.length);
            setUncompletedOutboundCount(myHandovers.length + myDispatches.length);
          }
        } else if (isOwner) {
          const [orders, handovers, dispatchOrders] = await Promise.all([
            outboundOrderService.getOrders().catch(() => []),
            orderHandoverService.getAll().catch(() => []),
            businessGet('dispatch-orders').catch(() => [])
          ]);
          if (isMounted) {
            const pendingOrders = Array.isArray(orders)
              ? orders.filter((o) => o.status === "PendingReview" || o.status === "Inspected").length
              : 0;
            const pendingHandovers = Array.isArray(handovers)
              ? handovers.filter((h) => h.status === "PENDING").length
              : 0;
            const pendingDispatches = Array.isArray(dispatchOrders)
              ? dispatchOrders.filter((d) => d.status === "PendingDispatch" || d.status === "Delivering").length
              : 0;
            setUncompletedOrderCount(pendingOrders);
            setUncompletedHandoverCount(pendingHandovers);
            setUncompletedDispatchCount(pendingDispatches);
            setUncompletedOutboundCount(pendingOrders + pendingHandovers + pendingDispatches);
          }
        } else {
          if (isMounted) setUncompletedOutboundCount(0);
        }
      } catch (e) {
        console.warn("Lỗi kiểm tra đơn xuất kho trong Sidebar:", e);
      }
    };

    checkUncompletedOutbound();
    window.addEventListener("storage", checkUncompletedOutbound);
    window.addEventListener("outbound-order-updated", checkUncompletedOutbound);
    window.addEventListener("pb_notification_updated", checkUncompletedOutbound);
    const intervalId = setInterval(checkUncompletedOutbound, 30000);

    return () => {
      isMounted = false;
      window.removeEventListener("storage", checkUncompletedOutbound);
      window.removeEventListener("outbound-order-updated", checkUncompletedOutbound);
      window.removeEventListener("pb_notification_updated", checkUncompletedOutbound);
      clearInterval(intervalId);
    };
  }, [location.pathname]);

  // Đếm nhiệm vụ nhập kho chưa hoàn thành
  const [uncompletedReceivingCount, setUncompletedReceivingCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const checkUncompletedReceiving = async () => {
      try {
        const currentUser = getCurrentUser();
        const currentRole = (currentUser?.role || currentUser?.roleCode || "").trim().toUpperCase();
        const isStaff = ["STAFF", "WAREHOUSE_STAFF"].includes(currentRole);
        const isOwner = ["ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "BUSINESS_OWNER", "OWNER"].includes(currentRole);

        if (isStaff || isOwner) {
          const res = await receivingService.getAll().catch(() => []);
          const list = Array.isArray(res?.items) ? res.items : (Array.isArray(res) ? res : []);
          if (isMounted) {
            const pending = list.filter((r) => r.status === "Draft" || r.status === "Inspecting" || (isOwner && r.status === "PendingReview"));
            setUncompletedReceivingCount(pending.length);
          }
        } else {
          if (isMounted) setUncompletedReceivingCount(0);
        }
      } catch (e) {
        console.warn("Lỗi kiểm tra phiếu nhập kho trong Sidebar:", e);
      }
    };

    checkUncompletedReceiving();
    window.addEventListener("storage", checkUncompletedReceiving);
    window.addEventListener("receiving-updated", checkUncompletedReceiving);
    window.addEventListener("pb_notification_updated", checkUncompletedReceiving);
    const intervalId = setInterval(checkUncompletedReceiving, 30000);

    return () => {
      isMounted = false;
      window.removeEventListener("storage", checkUncompletedReceiving);
      window.removeEventListener("receiving-updated", checkUncompletedReceiving);
      window.removeEventListener("pb_notification_updated", checkUncompletedReceiving);
      clearInterval(intervalId);
    };
  }, [location.pathname]);

  // Đếm yêu cầu admin chưa hoàn thành
  const [uncompletedAdminCount, setUncompletedAdminCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const checkAdminTasks = async () => {
      try {
        const currentUser = getCurrentUser();
        const currentRole = (currentUser?.role || currentUser?.roleCode || "").trim().toUpperCase();
        const isAdmin = ["ADMIN", "BUSINESS_OWNER", "OWNER"].includes(currentRole);

        if (isAdmin) {
          const requests = await userService.getPasswordResetRequests().catch(() => []);
          const list = Array.isArray(requests) ? requests : (requests?.items || []);
          if (isMounted) {
            const pending = list.filter((r) => r.status === "PENDING" || r.status == null);
            setUncompletedAdminCount(pending.length);
          }
        } else {
          if (isMounted) setUncompletedAdminCount(0);
        }
      } catch (e) {
        console.warn("Lỗi kiểm tra yêu cầu admin trong Sidebar:", e);
      }
    };

    checkAdminTasks();
    window.addEventListener("storage", checkAdminTasks);
    window.addEventListener("password-reset-updated", checkAdminTasks);
    window.addEventListener("pb_notification_updated", checkAdminTasks);
    const intervalId = setInterval(checkAdminTasks, 30000);

    return () => {
      isMounted = false;
      window.removeEventListener("storage", checkAdminTasks);
      window.removeEventListener("password-reset-updated", checkAdminTasks);
      window.removeEventListener("pb_notification_updated", checkAdminTasks);
      clearInterval(intervalId);
    };
  }, [location.pathname]);

  useEffect(() => {
    const updateTransferCount = () => {
      try {
        const tasks = warehouseTransferService.getAll();
        const pending = tasks.filter((t) => t.status === "Pending");
        const currentUserId = user?.userId || user?.id;
        const currentUsername = user?.username;
        const myPending = isStaff
          ? pending.filter(
              (t) =>
                !t.assignedStaffId ||
                String(t.assignedStaffId) === String(currentUserId) ||
                (currentUsername && t.assignedStaffUsername === currentUsername)
            )
          : pending;
        setUncompletedTransferCount(myPending.length);
      } catch {
        setUncompletedTransferCount(0);
      }
    };

    updateTransferCount();
    const unsub = warehouseTransferService.subscribe(updateTransferCount);
    return () => unsub();
  }, [user, isStaff]);

  const getItemUncompletedCount = (path) => {
    if (path === "/staff/transfer-tasks") {
      return uncompletedTransferCount;
    }
    if (path === "/staff/inventory-stocktake" || path === "/manager/inventory-task-assignment") {
      return uncompletedAuditCount;
    }
    if (path === "/staff/repair-tasks" || path === "/repair") {
      return uncompletedRepairCount;
    }
    if (path === "/outbound-orders") {
      return uncompletedOutboundCount;
    }
    if (path === "/supplier-batch-management") {
      return uncompletedReceivingCount;
    }
    if (path === "/user-management") {
      return uncompletedAdminCount;
    }
    return 0;
  };

  const getChildUncompletedCount = (path) => {
    if (path.startsWith("/staff/transfer-tasks")) {
      return uncompletedTransferCount;
    }
    if (path.startsWith("/staff/inventory-stocktake") || path.startsWith("/manager/inventory-task-assignment")) {
      return uncompletedAuditCount;
    }
    if (path.startsWith("/staff/repair-tasks") || path.startsWith("/repair")) {
      return uncompletedRepairCount;
    }
    if (path.includes("/outbound-orders")) {
      if (path.includes("tab=handovers")) return uncompletedHandoverCount;
      if (path.includes("tab=dispatch")) return uncompletedDispatchCount;
      if (path.includes("tab=tasks")) return uncompletedTaskCount;
      if (path.includes("tab=orders")) return uncompletedOrderCount;
      return uncompletedOutboundCount;
    }
    if (path.includes("tab=receiving") || path.startsWith("/customer-returns")) {
      return uncompletedReceivingCount;
    }
    if (path.startsWith("/password-reset-requests")) {
      return uncompletedAdminCount;
    }
    return 0;
  };

  // Menu dành cho user hiện tại

  // Nếu role không hợp lệ thì không hiển thị menu
  const menuItems = menuByRole[role] || [];

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const toggleSidebar = () => {
    setIsCollapsed((collapsed) => !collapsed);
  };

  const handleLinkClick = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setIsCollapsed(true);
    }
  };

  return (
    <>
      {!isCollapsed && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setIsCollapsed(true)}
          aria-label="Đóng thanh điều hướng"
        />
      )}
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
                          if (typeof window !== "undefined") {
                            window.dispatchEvent(new CustomEvent("sbm-tab-switch", { detail: { path: item.defaultPath } }));
                          }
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
                        {getItemUncompletedCount(item.path) > 0 && (
                          <span
                            className="sidebar-unread-badge-dot"
                            title={`Có ${getItemUncompletedCount(item.path)} nhiệm vụ chưa hoàn thành`}
                          />
                        )}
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
                            : (requestedTab === "invoice-receiving" ? "invoices" : requestedTab);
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
                              const outboundDefaultTab = (role === 'SALE_STAFF' || role === 'SALE')
                                ? 'handovers'
                                : (['STAFF', 'WAREHOUSE_STAFF', 'REPAIR_TECHNICIAN'].includes(role) ? 'tasks' : 'orders');
                              const effectiveTab = requestedTab || outboundDefaultTab;
                              isChildActive = effectiveTab === targetTab;
                            } else if (location.pathname.startsWith("/outbound-orders/")) {
                              isChildActive = targetTab === "orders";
                            }
                          } else if (child.path.startsWith("/repair") || child.path.startsWith("/staff/repair-tasks")) {
                            isChildActive = location.pathname.startsWith(child.path);
                          } else if (child.path.startsWith("/staff/transfer-tasks")) {
                            isChildActive = location.pathname.startsWith("/staff/transfer-tasks");
                          } else if (child.path.startsWith("/warehouse-management")) {
                            isChildActive = location.pathname === child.path || (child.path === "/warehouse-management/locations" && location.pathname === "/warehouse-location");
                          } else {
                            isChildActive = location.pathname === child.path.split('?')[0];
                          }

                          const childUncompletedCount = getChildUncompletedCount(child.path);
                          const hasChildUncompleted = childUncompletedCount > 0;

                          return (
                            <NavLink
                              key={child.path}
                              to={child.path}
                              onClick={(e) => {
                                handleLinkClick();
                                if (child.path.startsWith("/supplier-batch-management")) {
                                  e.preventDefault();
                                  if (typeof window !== "undefined") {
                                    window.dispatchEvent(new CustomEvent("sbm-tab-switch", { detail: { path: child.path } }));
                                  }
                                  navigate(child.path);
                                }
                              }}
                              className={`sidebar-sub-link ${isChildActive ? "active" : ""}`}
                            >
                              <span className={`sidebar-sub-dot ${hasChildUncompleted ? "has-uncompleted" : ""}`} />
                              <span>{child.label}</span>
                              {hasChildUncompleted && (
                                <span
                                  className="sidebar-submenu-red-dot"
                                  title={`Có ${childUncompletedCount} nhiệm vụ chưa hoàn thành`}
                                />
                              )}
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
                  onClick={handleLinkClick}
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "active" : ""}`
                  }
                >
                  <span className="sidebar-link-label">
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.label}</span>
                    {getItemUncompletedCount(item.path) > 0 && (
                      <span
                        className="sidebar-unread-badge-dot"
                        title={`Có ${getItemUncompletedCount(item.path)} nhiệm vụ chưa hoàn thành`}
                      />
                    )}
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

