import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getCurrentUser } from "../../api/authService";
import { AUTH_USER_CHANGED_EVENT } from "../../api/authStorage";
import { notificationService } from "../../services/notificationService";
import { invoiceService } from "../../services/invoiceService";
import warehouseTransferService from "../../services/warehouseTransferService";
import inventoryAuditService from "../../api/inventoryAuditService";
import repairService from "../../api/repairService";
import orderHandoverService from "../../api/orderHandoverService";
import outboundOrderService from "../../api/outboundOrderService";
import { businessGet } from "../../api/businessService";
import {
  buildHandoverCancelledForOwnerNotification,
  buildHandoverCancelledNotification,
  buildHandoverSubmittedForOwnerNotification,
  buildHandoverUpdatedForOwnerNotification,
} from "../../services/handoverNotificationRules";
import { buildRepairNotFoundNotification, buildRepairReworkNotification } from "../../services/repairNotificationRules";
import { Ship, X, ArrowRight, ClipboardList, PackageCheck, Wrench, Send, Truck } from "lucide-react";
import "./Header.css";

export function Header() {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);
  const [user, setUser] = useState(() => getCurrentUser());
  const [notifications, setNotifications] = useState(() => notificationService.getAll());
  const [portModalAlert, setPortModalAlert] = useState(null);

  useEffect(() => {
    if (!user) return;
    const refreshTasks = async () => {
      const role = String(user?.role || user?.roleCode || user?.roleName || "").trim().toUpperCase();
      const userId = user?.userId ?? user?.id;
      const isRepairTechnicianAccount = ["REPAIR_TECHNICIAN", "TECHNICIAN", "KY_THUAT_VIEN"].includes(role);
      const isWarehouseStaffAccount = ["WAREHOUSE_STAFF", "STAFF"].includes(role)
        || role.includes("WAREHOUSE") || role.includes("KHO");
      const isOwnerAccount = ["BUSINESS_OWNER", "OWNER"].includes(role);

      // Assignment notifications must be reconstructed from server-backed orders.
      // notificationService uses browser-local storage, so a notification created
      // in the Owner's browser cannot by itself reach the assignee's browser.
      const syncOutboundAssignments = async () => {
        if (!isWarehouseStaffAccount || userId == null) return;
        const orders = await outboundOrderService.getOrders();
        for (const order of Array.isArray(orders) ? orders : []) {
          if (String(order.assignedTo) !== String(userId)) continue;
          if (!["Assigned", "Picking", "Inspected"].includes(String(order.status || ""))) continue;
          const orderId = order.outboundOrderId;
          if (orderId == null) continue;
          notificationService.add({
            // Assigned và Picking là hai thông báo khác nhau: được phân công
            // trước, sau đó mới được báo sẵn sàng nhặt khi KTV hoàn tất.
            dedupKey: `outbound_assigned_${orderId}_${userId}_${order.status}`,
            type: "OUTBOUND_ORDER_ASSIGNED",
            role: "WAREHOUSE_STAFF",
            targetUserId: userId,
            targetUsername: user?.username || null,
            title: order.status === "Picking"
              ? "Đơn đã sẵn sàng để nhặt hàng"
              : "Bạn được phân công đơn xuất kho mới",
            desc: order.status === "Picking"
              ? `Toàn bộ đàn cần kiểm định/sửa chữa của đơn #${order.orderCode} đã hoàn tất. Vui lòng tiến hành nhặt ${order.itemCount || 0} sản phẩm.`
              : `Bạn được phân công phụ trách đơn xuất kho #${order.orderCode} (${order.itemCount || 0} sản phẩm). Hãy chờ thông báo sẵn sàng nhặt hàng nếu đơn có đàn cần sửa chữa.`,
            time: "Vừa xong",
            createdAt: order.updatedAt || order.createdAt || new Date().toISOString(),
            data: {
              outboundOrderId: orderId,
              orderCode: order.orderCode,
              assignedTo: Number(userId),
              assignedStaffName: order.assignedStaffName,
              itemCount: order.itemCount || 0,
              assignmentScope: "WAREHOUSE_PICKING",
            },
          });
        }
      };

      const syncRepairOrders = async () => {
        if (!isRepairTechnicianAccount && !isOwnerAccount) return;
        if (isRepairTechnicianAccount && userId == null) return;

        const orders = await repairService.getOrders(
          isRepairTechnicianAccount ? { technicianId: userId } : {}
        );
        for (const order of Array.isArray(orders) ? orders : []) {
          const orderId = order.repairOrderId ?? order.id;
          if (orderId == null) continue;

          if (isOwnerAccount) {
            const notFoundNotification = buildRepairNotFoundNotification(order);
            if (notFoundNotification) {
              notificationService.add(notFoundNotification);
              continue;
            }
            if (String(order.status || "").toUpperCase() !== "PENDING_REVIEW") continue;
            const isUnrepairable = String(order.notes || "").toUpperCase().includes("KHÔNG THỂ SỬA CHỮA");
            const technicianName = order.technicianUsername || "Kỹ thuật viên";
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            notificationService.add({
              dedupKey: `repair_order_submitted_${orderId}_${order.updatedAt || "latest"}`,
              type: "REPAIR_ORDER_SUBMITTED",
              role: "OWNER",
              title: "Báo cáo kiểm định mới cần duyệt",
              desc: `${technicianName} đã gửi báo cáo kiểm định cho phiếu #${orderId} (Serial: ${serial})${isUnrepairable ? " - Kết luận không thể sửa chữa" : ""}. Vui lòng xem xét duyệt.`,
              time: "Vừa xong",
              createdAt: order.updatedAt || new Date().toISOString(),
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: order.technicianId,
                serialNumber: serial,
              },
            });
            continue;
          }

          if (String(order.status || "").toUpperCase() === "CANCELLED") {
            const reasonMatch = String(order.notes || "").match(/\[Lý do hủy đơn\]:\s*([^\r\n]+)/i);
            const reasonText = reasonMatch?.[1]?.trim();
            notificationService.add({
              dedupKey: `repair_order_cancelled_${orderId}`,
              type: "REPAIR_ORDER_CANCELLED",
              role: "REPAIR_TECHNICIAN",
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: "Phiếu kiểm định đã bị hủy",
              desc: `Phiếu kiểm định #${orderId} đã bị Owner hủy${reasonText ? `. Lý do: ${reasonText}` : "."}`,
              time: "Vừa xong",
              createdAt: order.updatedAt || order.createdAt || new Date().toISOString(),
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: userId,
              },
            });
            continue;
          }

          const reworkNotification = buildRepairReworkNotification(order, user);
          if (reworkNotification) {
            notificationService.add(reworkNotification);
            continue;
          }

          const reinspectionMarker = "[Owner từ chối báo cáo không thể sửa]";
          if (
            String(order.status || "").toUpperCase() === "INSPECTING"
            && String(order.notes || "").includes(reinspectionMarker)
          ) {
            const rejectionVersion = order.updatedAt || order.createdAt || "latest";
            const reason = String(order.notes || "")
              .split(reinspectionMarker)
              .pop()
              ?.replace(/^:\s*/, "")
              .split(/\r?\n/)[0]
              .trim();
            notificationService.add({
              dedupKey: `repair_order_reinspection_${orderId}_${rejectionVersion}`,
              type: "REPAIR_ORDER_REINSPECTION_REQUIRED",
              role: "REPAIR_TECHNICIAN",
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: "Yêu cầu kiểm định lại",
              desc: `Owner đã từ chối báo cáo của phiếu #${orderId}${reason ? `. Lý do: ${reason}` : "."}`,
              time: "Vừa xong",
              createdAt: rejectionVersion,
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: userId,
                reason: reason || null,
              },
            });
            continue;
          }

          if (String(order.status || "").toUpperCase() === "COMPLETED") {
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            const completedAt = order.completionDate || order.updatedAt || order.createdAt || "latest";
            const alreadyNotified = notificationService.getAll().some((notification) =>
              notification.type === "REPAIR_ORDER_COMPLETED"
              && String(notification.data?.repairOrderId) === String(orderId)
              && String(notification.targetUserId ?? userId) === String(userId)
            );
            if (alreadyNotified) continue;
            notificationService.add({
              dedupKey: `repair_order_completed_${orderId}_${completedAt}`,
              type: "REPAIR_ORDER_COMPLETED",
              role: "REPAIR_TECHNICIAN",
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: "Đơn sửa chữa đã được duyệt hoàn thành",
              desc: `Owner đã duyệt báo cáo chất lượng và xác nhận hoàn thành đơn sửa chữa #${orderId} cho đàn Serial: ${serial}.`,
              time: "Vừa xong",
              createdAt: completedAt === "latest" ? new Date().toISOString() : completedAt,
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: userId,
                serialNumber: serial,
              },
            });
            continue;
          }

          const orderNotes = String(order.notes || "");
          // The slip marker is persisted by the backend in Notes, so the assigned
          // technician still receives this notification when logging in after the
          // order has already moved from APPROVED to IN_PROGRESS.
          const approvedWithParts = orderNotes.includes("PICKING_SLIP_JSON");
          if (approvedWithParts) {
            const slipCode = orderNotes.match(/"slipCode"\s*:\s*"([^"]+)"/)?.[1] || null;
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            notificationService.add({
              dedupKey: `repair_order_approved_${orderId}_${slipCode || order.updatedAt || "latest"}`,
              type: "REPAIR_ORDER_APPROVED",
              role: "REPAIR_TECHNICIAN",
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: "Báo cáo kiểm định đã được duyệt",
              desc: `Owner đã duyệt phiếu #${orderId} và tạo phiếu xuất kho linh kiện${slipCode ? ` ${slipCode}` : ""} cho đàn Serial: ${serial}. Vui lòng kiểm tra và tiến hành sửa chữa.`,
              time: "Vừa xong",
              createdAt: order.updatedAt || new Date().toISOString(),
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: userId,
                slipCode,
              },
            });
            continue;
          }

          notificationService.add({
            dedupKey: `repair_order_assigned_${orderId}`,
            type: "REPAIR_ORDER_ASSIGNED",
            role: "REPAIR_TECHNICIAN",
            targetUserId: userId,
            targetUsername: user?.username || null,
            title: "Phân công kiểm định đàn mới",
            desc: `Bạn được giao phiếu kiểm định${order.instrumentSerialNumber || order.serialNumber ? ` cho đàn Serial: ${order.instrumentSerialNumber || order.serialNumber}` : ""} (Mã đơn: #${orderId}).`,
            time: "Vừa xong",
            createdAt: order.createdAt || new Date().toISOString(),
            data: {
              repairOrderId: orderId,
              instrumentId: order.instrumentId,
              technicianId: userId,
            },
          });
        }
      };

      const syncOrderHandovers = async () => {
        const isSaleAccount = ["SALE_STAFF", "SALE"].includes(role);
        if (!isOwnerAccount && !isSaleAccount && !isWarehouseStaffAccount) return;
        const handovers = await orderHandoverService.getAll();
        const outboundById = isWarehouseStaffAccount
          ? new Map((await outboundOrderService.getOrders()).map((order) => [String(order.outboundOrderId), order]))
          : new Map();
        for (const handover of Array.isArray(handovers) ? handovers : []) {
          if (isWarehouseStaffAccount) {
            const outbound = outboundById.get(String(handover.outboundOrderId));
            if (!outbound || String(outbound.assignedTo) !== String(userId)) continue;
            const createdAt = new Date(handover.createdAt || 0).getTime();
            const updatedAt = new Date(handover.updatedAt || 0).getTime();
            if (!Number.isFinite(updatedAt) || updatedAt <= createdAt + 1000) continue;
            if (String(handover.status || '').toUpperCase() === 'CANCELLED') continue;
            notificationService.add({
              dedupKey: `outbound_handover_updated_${handover.orderHandoverId}_${handover.updatedAt}`,
              type: 'OUTBOUND_ORDER_UPDATED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Đơn xuất hàng được Sale Staff cập nhật',
              desc: `Đơn #${outbound.orderCode || handover.handoverCode} vừa được cập nhật sản phẩm. Vui lòng kiểm tra lại danh sách soạn hàng và xử lý hàng cần hoàn kho.`,
              time: 'Vừa xong',
              createdAt: handover.updatedAt,
              data: { outboundOrderId: outbound.outboundOrderId, handoverId: handover.orderHandoverId },
            });
            continue;
          }
          if (isSaleAccount) {
            if (String(handover.saleStaffId) !== String(userId)) continue;
            const cancelledNotification = buildHandoverCancelledNotification(handover);
            if (cancelledNotification) notificationService.add(cancelledNotification);
            continue;
          }
          const cancelledNotification = buildHandoverCancelledForOwnerNotification(
            handover,
            handover.saleStaffName || "Sale Staff"
          );
          if (cancelledNotification) notificationService.add(cancelledNotification);
          const updatedNotification = buildHandoverUpdatedForOwnerNotification(handover);
          if (updatedNotification) notificationService.add(updatedNotification);
          const submittedNotification = buildHandoverSubmittedForOwnerNotification(handover);
          if (submittedNotification) notificationService.add(submittedNotification);
        }
      };

      const syncAfterSales = async () => {
        if (!isOwnerAccount && !isWarehouseStaffAccount && !isRepairTechnicianAccount) return;
        const parse = value => { try { return typeof value === 'string' ? JSON.parse(value) : value; } catch { return null; } };
        const orders = await businessGet('dispatch-orders');
        for (const order of Array.isArray(orders) ? orders : []) {
          const returned = parse(order.directReturn); const repair = parse(order.onSiteRepair);
          const ownerRequest = isOwnerAccount && (returned?.status === 'ArrivedAtWarehouse' || repair?.status === 'Requested');
          const storageTask = isWarehouseStaffAccount && returned?.status === 'RepairAssigned' && Number(returned.warehouseStaffId) === Number(userId);
          const onsiteTask = isRepairTechnicianAccount && repair?.status === 'Assigned' && Number(repair.staffId) === Number(userId);
          if (!ownerRequest && !storageTask && !onsiteTask) continue;
          notificationService.add({ dedupKey: `after_sales_${order.dispatchOrderId}_${orderRequestKey(returned, repair)}_${userId}`,
            type: 'AFTER_SALES_TASK', role, targetUserId: userId,
            title: ownerRequest ? 'Yêu cầu sau bán hàng chờ phân công' : storageTask ? 'Nhiệm vụ cất hàng hoàn sau sửa' : 'Nhiệm vụ sửa tại nhà khách',
            desc: `Đơn ${order.orderCode}: ${ownerRequest ? 'Owner cần phân công người phụ trách.' : storageTask ? 'Chờ KTV sửa xong để xác nhận cất hàng.' : 'Owner đã phân công bạn sửa chữa.'}`,
            data: { url: onsiteTask ? '/staff/repair-tasks?type=onsite' : storageTask ? '/staff/return-storage' : '/after-sales' } });
        }
      };
      const orderRequestKey = (returned, repair) => `${returned?.status || ''}_${repair?.status || ''}`;
      const results = await Promise.allSettled([
        warehouseTransferService.syncWithBackend(),
        inventoryAuditService.syncWithBackend(),
        syncRepairOrders(),
        syncOrderHandovers(),
        syncOutboundAssignments(),
        syncAfterSales(),
      ]);
      results.forEach(result => { if (result.status === "rejected") console.warn("Không thể đồng bộ nhiệm vụ kho:", result.reason); });
    };
    refreshTasks();
    const interval = setInterval(refreshTasks, 15000);
    window.addEventListener("focus", refreshTasks);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refreshTasks);
    };
  }, [user?.userId, user?.id, user?.role, user?.roleCode, user?.roleName, user?.username]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    const syncCurrentUser = (event) => {
      setUser(event.type === AUTH_USER_CHANGED_EVENT ? event.detail : getCurrentUser());
      setNotifications(notificationService.getAll());
    };

    const handleFocus = () => {
      setUser(getCurrentUser());
      setNotifications(notificationService.getAll());
    };

    window.addEventListener(AUTH_USER_CHANGED_EVENT, syncCurrentUser);
    window.addEventListener("storage", syncCurrentUser);
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener(AUTH_USER_CHANGED_EVENT, syncCurrentUser);
      window.removeEventListener("storage", syncCurrentUser);
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  // Listen to centralized notifications and port modal alert
  useEffect(() => {
    const unsubscribeNotifs = notificationService.subscribe((updatedList) => {
      setNotifications(updatedList);
    });

    const unsubscribePortModal = notificationService.subscribePortModal((alertData) => {
      setPortModalAlert(alertData);
    });

    // Check active invoices port arrival schedules on mount
    try {
      const invoices = invoiceService.getAll();
      notificationService.checkPortArrivalSchedules(invoices);
    } catch {
      // Ignored
    }

    return () => {
      unsubscribeNotifs();
      unsubscribePortModal();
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
    notificationService.markAllAsRead();
  };

  const userRole = (user?.role || user?.roleCode || user?.roleName || "").trim().toUpperCase().replace(/\s+/g, "_");
  const isWarehouseStaff = ["WAREHOUSE_STAFF", "STAFF"].includes(userRole) || userRole.includes("WAREHOUSE") || userRole.includes("KHO");
  const isOwner = (!userRole && !user) || ["BUSINESS_OWNER", "OWNER", "ADMIN", "ADMINISTRATOR", "WAREHOUSE_MANAGER", "MANAGER"].includes(userRole) || userRole.includes("OWNER") || userRole.includes("ADMIN") || userRole.includes("QUAN_LY") || userRole.includes("QUẢN_LÝ");
  const isTechnician = ["REPAIR_TECHNICIAN", "TECHNICIAN", "KY_THUAT_VIEN"].includes(userRole) || userRole.includes("TECH") || userRole.includes("THUAT");
  const isSaleStaff = ["SALE_STAFF", "SALE"].includes(userRole) || userRole.includes("SALE");
  const currentUserId = String(user?.userId || user?.id || "");
  const currentUsername = String(user?.username || "").toLowerCase();

  const handleNotificationClick = (n) => {
    if (n.type === 'AFTER_SALES_TASK' || n.type === 'AFTER_SALES_ASSIGNED' || n.type === 'RETURN_ARRIVED' || n.type === 'AFTER_SALES_REPAIR_REQUESTED') {
      notificationService.markAsRead(n.id);
      setShowNotifications(false);
      navigate(n.data?.url || '/after-sales');
      return;
    }
    notificationService.markAsRead(n.id);
    if (n.id === 1 || n.title?.includes("Lô hàng") || n.type === "BATCH_ARRIVED" || n.type === "BATCH_CREATED") {
      setShowNotifications(false);
      navigate("/admin/supplier-batches?tab=receivings");
      return;
    }
    if (n.type === "PORT_ARRIVAL_3DAYS" || n.type === "PORT_ARRIVAL_1DAY") {
      setShowNotifications(false);
      setPortModalAlert({
        invoice: n.data,
        data: n.data,
        milestone: n.data?.remainingDays || (n.type === "PORT_ARRIVAL_1DAY" ? 1 : 3),
        remainingDays: n.data?.remainingDays || (n.type === "PORT_ARRIVAL_1DAY" ? 1 : 3),
        expectedArrivalDate: n.data?.expectedArrivalDate,
      });
      return;
    }
    if (n.type?.startsWith("INVENTORY_TASK_")) {
      setShowNotifications(false);
      const taskId = n.data?.taskId || n.taskId;
      if (isWarehouseStaff) {
        navigate(taskId ? `/staff/inventory-stocktake?taskId=${taskId}` : "/staff/inventory-stocktake", {
          state: { taskId },
        });
      } else {
        navigate(taskId ? `/manager/inventory-task-assignment?taskId=${taskId}` : "/manager/inventory-task-assignment", {
          state: { taskId },
        });
      }
      return;
    }
    if (n.type?.startsWith("REPAIR_ORDER_")) {
      setShowNotifications(false);
      const orderId = n.data?.repairOrderId || n.repairOrderId;
      if (isTechnician) {
        navigate(orderId ? `/staff/repair-tasks?repairOrderId=${orderId}` : "/staff/repair-tasks", {
          state: { repairOrderId: orderId },
        });
      } else {
        navigate(orderId ? `/repair/${orderId}` : "/repair", {
          state: { repairOrderId: orderId },
        });
      }
      return;
    }
    if (n.type === "ORDER_HANDOVER_SUBMITTED" || n.type === "ORDER_HANDOVER_UPDATED" || n.type === "ORDER_HANDOVER_CANCELLED" || n.type === "HANDOVER_ORDER_CREATED") {
      setShowNotifications(false);
      const handoverId = n.data?.orderHandoverId || n.orderHandoverId;
      const outboundOrderId = n.data?.outboundOrderId || n.outboundOrderId;
      navigate(
        handoverId
          ? `/outbound-orders?tab=handovers&handoverId=${handoverId}`
          : (outboundOrderId ? `/outbound-orders?tab=orders&highlight=${outboundOrderId}` : "/outbound-orders?tab=handovers"),
        { state: { handoverId, outboundOrderId } }
      );
      return;
    }
    if (n.type?.startsWith("OUTBOUND_ORDER_") || n.type === "OUTBOUND_TASK_ASSIGNED") {
      setShowNotifications(false);
      const orderId = n.data?.outboundOrderId || n.outboundOrderId;
      if (isSaleStaff) {
        navigate("/outbound-orders?tab=handovers", {
          state: { outboundOrderId: orderId },
        });
      } else if (isTechnician || isWarehouseStaff) {
        navigate(orderId ? `/outbound-orders?tab=tasks&orderId=${orderId}` : "/outbound-orders?tab=tasks", {
          state: { outboundOrderId: orderId },
        });
      } else {
        navigate(orderId ? `/outbound-orders/${orderId}` : "/outbound-orders", {
          state: { outboundOrderId: orderId },
        });
      }
      return;
    }
    if (n.type?.startsWith("TRANSFER_TASK_") || n.type?.startsWith("LIQUIDATION_TRANSFER_")) {
      setShowNotifications(false);
      if (isWarehouseStaff) {
        navigate("/staff/transfer-tasks");
      } else {
        navigate("/warehouse-management/instruments");
      }
      return;
    }
    if (n.type === "WAREHOUSE_PLACEMENT_COMPLETED") {
      setShowNotifications(false);
      const receivingRecordId = n.data?.receivingRecordId;
      navigate(
        receivingRecordId
          ? `/supplier-batch-management/receiving/${receivingRecordId}`
          : "/supplier-batch-management?tab=receiving",
        { state: { receivingRecordId } },
      );
      return;
    }
    if (n.type?.startsWith("DISPATCH_")) {
      setShowNotifications(false);
      if (isTechnician) {
        navigate("/staff/repair-tasks");
      } else {
        navigate("/outbound-orders?tab=dispatch");
      }
      return;
    }
  };

  // Filter notifications visible to user role
  const visibleNotifications = notifications.filter((n) => {
    if (!n.role || n.role === "ALL") return true;

    // Nếu thông báo có targetUserId cụ thể hoặc targetUsername cụ thể
    if (n.targetUserId != null || n.assignedToStaffId != null || n.targetUsername != null) {
      const targetId = n.targetUserId ?? n.assignedToStaffId;
      const matchId = currentUserId && String(targetId) === currentUserId;
      const matchName = targetId == null && currentUsername && n.targetUsername && String(n.targetUsername).toLowerCase() === currentUsername;
      if (matchId || matchName) return true;
      return false;
    }

    // Thông báo theo Role (không có targetUserId cụ thể)
    if (isOwner && n.role === "OWNER") return true;
    if (isWarehouseStaff && (n.role === "WAREHOUSE_STAFF" || n.role === "STAFF")) return true;
    if (isTechnician && (n.role === "REPAIR_TECHNICIAN" || n.role === "TECHNICIAN" || n.role === "KY_THUAT_VIEN")) return true;
    if (isSaleStaff && (n.role === "SALE_STAFF" || n.role === "SALE")) return true;

    return false;
  });

  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  return (
    <>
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
                onClick={() => {
                  setNotifications(notificationService.getAll());
                  setShowNotifications((prev) => !prev);
                }}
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
                    {unreadCount > 0 && (
                      <button onClick={markAllAsRead}>Đánh dấu đã đọc</button>
                    )}
                  </div>
                  <div className="notification-list">
                    {visibleNotifications.length === 0 ? (
                      <div style={{ padding: "20px", textAlign: "center", color: "#94a3b8", fontSize: "13px" }}>
                        Không có thông báo mới nào.
                      </div>
                    ) : (
                      visibleNotifications.map((n) => (
                        <div
                          key={n.id}
                          className={`notification-item ${n.isRead ? "" : "unread"}`}
                          onClick={() => handleNotificationClick(n)}
                          style={{ cursor: "pointer" }}
                        >
                          <div className="notification-title" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {n.type?.includes("PORT") && <Ship size={14} color="#0284c7" />}
                            {(n.id === 1 || n.title?.includes("Lô hàng") || n.type === "BATCH_ARRIVED") && <Truck size={14} color="#0284c7" />}
                            {n.type === "INVENTORY_TASK_ASSIGNED" && <ClipboardList size={14} color="#2563eb" />}
                            {n.type === "INVENTORY_TASK_SUBMITTED" && <PackageCheck size={14} color="#16a34a" />}
                            {n.type === "TRANSFER_TASK_CANCELLED" && <X size={14} color="#dc2626" />}
                            {n.type === "TRANSFER_TASK_COMPLETED" && <PackageCheck size={14} color="#16a34a" />}
                            {n.type?.startsWith("TRANSFER_TASK_") && n.type !== "TRANSFER_TASK_CANCELLED" && n.type !== "TRANSFER_TASK_COMPLETED" && <ArrowRight size={14} color="#2563eb" />}
                            {n.type?.startsWith("REPAIR_ORDER_") && <Wrench size={14} color="#7c3aed" />}
                            {(n.type === "ORDER_HANDOVER_SUBMITTED" || n.type === "HANDOVER_ORDER_CREATED") && <Send size={14} color="#ea580c" />}
                            {(n.type === "OUTBOUND_ORDER_ASSIGNED" || n.type === "OUTBOUND_TASK_ASSIGNED") && <Truck size={14} color="#2563eb" />}
                            {n.type === "OUTBOUND_ORDER_APPROVED" && <PackageCheck size={14} color="#16a34a" />}
                            <span>{n.title}</span>
                          </div>
                          <div className="notification-desc">{n.desc}</div>
                          <div className="notification-time">{n.time}</div>
                        </div>
                      ))
                    )}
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

      {/* ================= MODAL THÔNG BÁO TÀU SẮP ĐẾN CẢNG (DỰ KIẾN CÒN 3 NGÀY / 1 NGÀY CHO OWNER) ================= */}
      {portModalAlert && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 99999,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setPortModalAlert(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: "16px",
              maxWidth: "520px",
              width: "100%",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)",
              overflow: "hidden",
              border: portModalAlert.milestone === 1 ? "2px solid #ea580c" : "2px solid #0284c7",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: "18px 22px",
                background:
                  portModalAlert.milestone === 1
                    ? "linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)"
                    : "linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "12px",
                    background: portModalAlert.milestone === 1 ? "#ea580c" : "#0284c7",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                  }}
                >
                  <Ship size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "16.5px", fontWeight: 700, color: "#0f172a" }}>
                    {portModalAlert.milestone === 1 ? "Cảnh Báo: Tàu Sắp Đến Cảng!" : "Thông Báo: Tàu Sắp Đến Cảng"}
                  </h3>
                  <span
                    style={{
                      display: "inline-block",
                      marginTop: "2px",
                      fontSize: "12px",
                      fontWeight: 700,
                      color: portModalAlert.milestone === 1 ? "#c2410c" : "#0369a1",
                    }}
                  >
                    Dự kiến còn {portModalAlert.milestone} ngày nữa Tàu sẽ đến cảng
                  </span>
                </div>
              </div>
              <button
                type="button"
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "#64748b",
                  padding: "4px",
                  borderRadius: "6px",
                }}
                onClick={() => setPortModalAlert(null)}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "20px 22px" }}>
              <p style={{ margin: "0 0 16px 0", fontSize: "13.5px", color: "#334155", lineHeight: "1.5" }}>
                {portModalAlert.milestone === 1 ? (
                  <span>
                    <b>Cảnh báo gấp cho Owner:</b> Tàu chở lô hàng theo Commercial Invoice{" "}
                    <strong style={{ color: "#ea580c" }}>{portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}</strong> dự kiến{" "}
                    <b>chỉ còn 1 ngày</b> nữa sẽ cập cảng Việt Nam! Vui lòng sẵn sàng kho bãi, nhân lực và các thủ tục nhận container.
                  </span>
                ) : (
                  <span>
                    <b>Thông báo cho Owner:</b> Tàu chở lô hàng theo Commercial Invoice{" "}
                    <strong style={{ color: "#0284c7" }}>{portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}</strong> dự kiến{" "}
                    <b>còn 3 ngày</b> nữa sẽ cập cảng Việt Nam. Vui lòng rà soát lại diện tích kho và kế hoạch tiếp nhận.
                  </span>
                )}
              </p>

              {/* Detail Box */}
              <div
                style={{
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  padding: "14px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                  fontSize: "13px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Commercial Invoice:</span>
                  <strong style={{ color: "#7c3aed", fontFamily: "monospace", fontSize: "13.5px" }}>
                    {portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}
                  </strong>
                </div>
                {(portModalAlert.invoice?.contractNo || portModalAlert.data?.contractNo) && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748b" }}>Hợp đồng ngoại thương:</span>
                    <strong style={{ color: "#1e293b", fontFamily: "monospace" }}>
                      {portModalAlert.invoice?.contractNo || portModalAlert.data?.contractNo}
                    </strong>
                  </div>
                )}
                {(portModalAlert.invoice?.sellerName || portModalAlert.data?.sellerName) && (
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ color: "#64748b" }}>Nhà cung cấp:</span>
                    <span style={{ color: "#0f172a", fontWeight: 600 }}>
                      {portModalAlert.invoice?.sellerName || portModalAlert.data?.sellerName}
                    </span>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Tuyến vận chuyển:</span>
                  <span style={{ color: "#0f172a", fontWeight: 600 }}>
                    {(portModalAlert.invoice?.portOfLoading || portModalAlert.data?.portOfLoading || "YOKOHAMA")} ➔ {(portModalAlert.invoice?.portOfDischarge || portModalAlert.data?.portOfDischarge || "CAT LAI")}
                  </span>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "#64748b" }}>Thời gian dự kiến còn lại:</span>
                  <span
                    style={{
                      color: portModalAlert.milestone === 1 ? "#c2410c" : "#0369a1",
                      background: portModalAlert.milestone === 1 ? "#fff7ed" : "#f0f9ff",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      fontWeight: 700,
                    }}
                  >
                    Còn {portModalAlert.milestone} ngày
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: "14px 22px",
                background: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                type="button"
                style={{
                  padding: "8px 16px",
                  fontSize: "13px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "1px solid #cbd5e1",
                  background: "#ffffff",
                  color: "#475569",
                  cursor: "pointer",
                }}
                onClick={() => setPortModalAlert(null)}
              >
                Đã hiểu
              </button>
              <button
                type="button"
                style={{
                  padding: "8px 18px",
                  fontSize: "13px",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "none",
                  background: portModalAlert.milestone === 1 ? "#ea580c" : "#0284c7",
                  color: "#ffffff",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                }}
                onClick={() => {
                  setPortModalAlert(null);
                  navigate("/admin/supplier-batches?tab=invoices");
                }}
              >
                <span>Xem Commercial Invoice</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
