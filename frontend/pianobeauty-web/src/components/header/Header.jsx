import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentUser } from '../../api/authService';
import { AUTH_USER_CHANGED_EVENT } from '../../api/authStorage';
import { notificationService } from '../../services/notificationService';
import { invoiceService } from '../../services/invoiceService';
import warehouseTransferService from '../../services/warehouseTransferService';
import inventoryAuditService from '../../api/inventoryAuditService';
import repairService from '../../api/repairService';
import outboundOrderService from '../../api/outboundOrderService';
import { businessGet } from '../../api/businessService';
import {
  buildHandoverCancelledForOwnerNotification,
  buildHandoverCancelledNotification,
  buildHandoverSubmittedForOwnerNotification,
  buildHandoverUpdatedForOwnerNotification,
  buildOutboundReadyForDispatchNotification,
} from '../../services/handoverNotificationRules';
import {
  buildRepairNotFoundNotification,
  buildRepairReworkNotification,
} from '../../services/repairNotificationRules';
import { Ship, X, ArrowRight } from 'lucide-react';
import NotificationCenter from './NotificationCenter';
import { notificationKey, visibleNotificationsFor } from '../../services/notificationRules';
import {
  deleteReadNotifications,
  deletedNotificationStorageKey,
  readDeletedNotificationKeys,
} from '../../services/deletedNotifications';
import { subscribeNotificationChanges } from '../../services/notificationRealtime';
import { buildSalePickingCompletedNotification } from '../../services/outboundPickingNotification';
import { buildCustomerReceivedNotification } from '../../services/dispatchNotificationRules';
import { createWarrantyNotificationSync } from '../../services/warrantyNotificationSync';
import './Header.css';

export function Header() {
  const navigate = useNavigate();
  const [isScrolled, setIsScrolled] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef(null);
  const [user, setUser] = useState(() => getCurrentUser());
  const [notifications, setNotifications] = useState(() => notificationService.getAll());
  const [notificationsReady, setNotificationsReady] = useState(false);
  const [, setDeletedVersion] = useState(0);
  const [portModalAlert, setPortModalAlert] = useState(null);

  useEffect(() => {
    if (!user) {
      return;
    }
    let disposed = false;
    let inFlight = false;
    let queued = false;
    let debounce;
    let lastRefreshAt = 0;
    const role = String(user?.role || user?.roleCode || user?.roleName || '')
      .trim()
      .toUpperCase();
    const userId = user?.userId ?? user?.id;
    const warrantySync = ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(role) && userId != null
      ? createWarrantyNotificationSync({
          userId,
          getOrders: () => businessGet('dispatch-orders', undefined, { cacheTtl: 0, deduplicate: false }),
          addNotification: (notification) => notificationService.add(notification),
          onError: (error) => console.warn('Không thể đồng bộ thông báo bảo hành:', error),
        })
      : null;
    setNotificationsReady(false);
    const loadTasks = async () => {
      const role = String(user?.role || user?.roleCode || user?.roleName || '')
        .trim()
        .toUpperCase();
      const userId = user?.userId ?? user?.id;
      const isRepairTechnicianAccount = [
        'REPAIR_TECHNICIAN',
        'TECHNICIAN',
        'KY_THUAT_VIEN',
      ].includes(role);
      const isWarehouseStaffAccount =
        ['WAREHOUSE_STAFF', 'STAFF'].includes(role) ||
        role.includes('WAREHOUSE') ||
        role.includes('KHO');
      const isOwnerAccount = [
        'BUSINESS_OWNER',
        'OWNER',
        'ADMIN',
        'MANAGER',
        'WAREHOUSE_MANAGER',
      ].includes(role);
      let outboundOrdersRequest;
      let dispatchOrdersRequest;
      const getOutboundOrdersOnce = () =>
        (outboundOrdersRequest ??= outboundOrderService.getOrders());
      const getDispatchOrdersOnce = () =>
        (dispatchOrdersRequest ??= businessGet('dispatch-orders', undefined, {
          cacheTtl: 0,
          deduplicate: false,
        }));

      // Assignment notifications must be reconstructed from server-backed orders.
      // notificationService uses browser-local storage, so a notification created
      // in the Owner's browser cannot by itself reach the assignee's browser.
      const syncOutboundAssignments = async () => {
        if (!isWarehouseStaffAccount || userId == null) {
          return;
        }
        const orders = await getOutboundOrdersOnce();
        for (const order of Array.isArray(orders) ? orders : []) {
          if (String(order.assignedTo) !== String(userId)) {
            continue;
          }
          if (!['Assigned', 'Picking'].includes(String(order.status || ''))) {
            continue;
          }
          const orderId = order.outboundOrderId;
          if (orderId == null) {
            continue;
          }
          notificationService.add({
            // Assigned và Picking là hai thông báo khác nhau: được phân công
            // trước, sau đó mới được báo sẵn sàng nhặt khi KTV hoàn tất.
            dedupKey: `outbound_assigned_${orderId}_${userId}_${order.status}`,
            type: 'OUTBOUND_ORDER_ASSIGNED',
            role: 'WAREHOUSE_STAFF',
            targetUserId: userId,
            targetUsername: user?.username || null,
            title:
              order.status === 'Picking'
                ? 'Đơn đã sẵn sàng để nhặt hàng'
                : 'Bạn được phân công đơn xuất kho mới',
            desc:
              order.status === 'Picking'
                ? `Toàn bộ đàn cần kiểm định/sửa chữa của đơn #${order.orderCode} đã hoàn tất. Vui lòng tiến hành nhặt ${order.itemCount || 0} sản phẩm.`
                : `Bạn được phân công phụ trách đơn xuất kho #${order.orderCode} (${order.itemCount || 0} sản phẩm). Hãy chờ thông báo sẵn sàng nhặt hàng nếu đơn có đàn cần sửa chữa.`,
            time: 'Vừa xong',
            createdAt: order.updatedAt || order.createdAt || new Date().toISOString(),
            data: {
              outboundOrderId: orderId,
              orderCode: order.orderCode,
              assignedTo: Number(userId),
              assignedStaffName: order.assignedStaffName,
              itemCount: order.itemCount || 0,
              assignmentScope: 'WAREHOUSE_PICKING',
            },
          });
        }
      };

      const syncRepairOrders = async () => {
        if (!isRepairTechnicianAccount && !isOwnerAccount) {
          return;
        }
        if (isRepairTechnicianAccount && userId == null) {
          return;
        }

        const [orders, issues] = await Promise.all([
          repairService.getOrders(isRepairTechnicianAccount ? { technicianId: userId } : {}),
          isRepairTechnicianAccount
            ? businessGet('business-inventory/spare-part-issues').catch(() => [])
            : [],
        ]);
        const slipsByOrder = new Map();
        for (const slip of issues || []) {
          if (
            slip.repairOrderId &&
            !slip.status?.startsWith('CANCELLED_') &&
            !slipsByOrder.has(slip.repairOrderId)
          ) {
            slipsByOrder.set(slip.repairOrderId, slip.orderCode);
          }
        }
        for (const order of Array.isArray(orders) ? orders : []) {
          const orderId = order.repairOrderId ?? order.id;
          if (orderId == null) {
            continue;
          }

          if (isOwnerAccount) {
            if (
              order.repairAssignmentId &&
              order.overdueRequestedAt &&
              !['COMPLETED', 'CANCELLED', 'REJECTED', 'UNREPAIRABLE'].includes(order.status)
            ) {
              notificationService.add({
                dedupKey: `repair_deadline_request_${order.repairAssignmentId}_${order.overdueRequestedAt}`,
                type: 'REPAIR_ORDER_OVERDUE',
                role: 'OWNER',
                title: 'Đơn sửa chữa quá hạn cần xử lý',
                desc: `${order.technicianName || order.technicianUsername || 'Kỹ thuật viên'} đã gửi lý do quá hạn cho đơn SC-${order.repairAssignmentId}.`,
                createdAt: order.overdueRequestedAt,
                data: { repairOrderId: orderId },
              });
            }
            const notFoundNotification = buildRepairNotFoundNotification(order);
            if (notFoundNotification) {
              notificationService.add(notFoundNotification);
              continue;
            }
            if (String(order.status || '').toUpperCase() !== 'PENDING_REVIEW') {
              continue;
            }
            const isUnrepairable = String(order.notes || '')
              .toUpperCase()
              .includes('KHÔNG THỂ SỬA CHỮA');
            const technicianName = order.technicianUsername || 'Kỹ thuật viên';
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            notificationService.add({
              dedupKey: `repair_order_submitted_${orderId}_${order.updatedAt || 'latest'}`,
              type: 'REPAIR_ORDER_SUBMITTED',
              role: 'OWNER',
              title: 'Báo cáo kiểm định mới cần duyệt',
              desc: `${technicianName} đã gửi báo cáo kiểm định cho phiếu #${orderId} (Serial: ${serial})${isUnrepairable ? ' - Kết luận không thể sửa chữa' : ''}. Vui lòng xem xét duyệt.`,
              time: 'Vừa xong',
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

          if (
            order.repairAssignmentId &&
            !['COMPLETED', 'CANCELLED', 'REJECTED', 'UNREPAIRABLE'].includes(order.status)
          ) {
            notificationService.add({
              dedupKey: `repair_assignment_${order.repairAssignmentId}_${userId}_${Date.parse(order.deadline)}`,
              type: 'REPAIR_ORDER_ASSIGNED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: userId,
              title: `Đơn sửa chữa SC-${order.repairAssignmentId}`,
              desc: 'Đơn thuộc danh sách công việc của bạn. Mở đơn để xem nhạc cụ và hạn hoàn thành.',
              createdAt: order.updatedAt || order.createdAt,
              data: { repairOrderId: orderId },
            });
          }

          if (String(order.status || '').toUpperCase() === 'CANCELLED') {
            const reasonMatch = String(order.notes || '').match(/\[Lý do hủy đơn\]:\s*([^\r\n]+)/i);
            const reasonText = reasonMatch?.[1]?.trim();
            notificationService.add({
              dedupKey: `repair_order_cancelled_${orderId}`,
              type: 'REPAIR_ORDER_CANCELLED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Phiếu kiểm định đã bị hủy',
              desc: `Phiếu kiểm định #${orderId} đã bị Owner hủy${reasonText ? `. Lý do: ${reasonText}` : '.'}`,
              time: 'Vừa xong',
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

          const reinspectionMarker = '[Owner từ chối báo cáo không thể sửa]';
          if (
            String(order.status || '').toUpperCase() === 'INSPECTING' &&
            String(order.notes || '').includes(reinspectionMarker)
          ) {
            const rejectionVersion = order.updatedAt || order.createdAt || 'latest';
            const reason = String(order.notes || '')
              .split(reinspectionMarker)
              .pop()
              ?.replace(/^:\s*/, '')
              .split(/\r?\n/)[0]
              .trim();
            notificationService.add({
              dedupKey: `repair_order_reinspection_${orderId}_${rejectionVersion}`,
              type: 'REPAIR_ORDER_REINSPECTION_REQUIRED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Yêu cầu kiểm định lại',
              desc: `Owner đã từ chối báo cáo của phiếu #${orderId}${reason ? `. Lý do: ${reason}` : '.'}`,
              time: 'Vừa xong',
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

          if (String(order.status || '').toUpperCase() === 'COMPLETED') {
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            const completedAt =
              order.completionDate || order.updatedAt || order.createdAt || 'latest';
            const alreadyNotified = notificationService
              .getAll()
              .some(
                (notification) =>
                  notification.type === 'REPAIR_ORDER_COMPLETED' &&
                  String(notification.data?.repairOrderId) === String(orderId) &&
                  String(notification.targetUserId ?? userId) === String(userId),
              );
            if (alreadyNotified) {
              continue;
            }
            notificationService.add({
              dedupKey: `repair_order_completed_${orderId}_${completedAt}`,
              type: 'REPAIR_ORDER_COMPLETED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Đơn sửa chữa đã được duyệt hoàn thành',
              desc: `Owner đã duyệt báo cáo chất lượng và xác nhận hoàn thành đơn sửa chữa #${orderId} cho đàn Serial: ${serial}.`,
              time: 'Vừa xong',
              createdAt: completedAt === 'latest' ? new Date().toISOString() : completedAt,
              data: {
                repairOrderId: orderId,
                instrumentId: order.instrumentId,
                technicianId: userId,
                serialNumber: serial,
              },
            });
            continue;
          }

          const slipCode = slipsByOrder.get(orderId);
          if (slipCode) {
            const serial = order.serialNumber || order.inventoryNumber || `#${order.instrumentId}`;
            notificationService.add({
              dedupKey: `repair_order_approved_${orderId}_${slipCode || order.updatedAt || 'latest'}`,
              type: 'REPAIR_ORDER_APPROVED',
              role: 'REPAIR_TECHNICIAN',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Báo cáo kiểm định đã được duyệt',
              desc: `Owner đã duyệt phiếu #${orderId} và tạo phiếu xuất kho linh kiện${slipCode ? ` ${slipCode}` : ''} cho đàn Serial: ${serial}. Vui lòng kiểm tra và tiến hành sửa chữa.`,
              time: 'Vừa xong',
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

          if (order.repairAssignmentId) {
            continue;
          }
          notificationService.add({
            dedupKey: `repair_order_assigned_${orderId}`,
            type: 'REPAIR_ORDER_ASSIGNED',
            role: 'REPAIR_TECHNICIAN',
            targetUserId: userId,
            targetUsername: user?.username || null,
            title: 'Phân công kiểm định đàn mới',
            desc: `Bạn được giao phiếu kiểm định${order.instrumentSerialNumber || order.serialNumber ? ` cho đàn Serial: ${order.instrumentSerialNumber || order.serialNumber}` : ''} (Mã đơn: #${orderId}).`,
            time: 'Vừa xong',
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
        const isSaleAccount = ['SALE_STAFF', 'SALE'].includes(role);
        if (!isOwnerAccount && !isSaleAccount && !isWarehouseStaffAccount) {
          return;
        }
        const outboundOrders = await getOutboundOrdersOnce();
        const outboundById = new Map(
          (Array.isArray(outboundOrders) ? outboundOrders : []).map((order) => [
            String(order.outboundOrderId),
            order,
          ]),
        );
        const handovers = (Array.isArray(outboundOrders) ? outboundOrders : []).map((order) => ({
          orderHandoverId: order.outboundOrderId,
          outboundOrderId: order.outboundOrderId,
          handoverCode: order.orderCode,
          orderCode: order.orderCode,
          saleStaffId: order.createdBy,
          saleStaffName: order.createdByName,
          status:
            order.status === 'Cancelled'
              ? 'CANCELLED'
              : order.status === 'PendingReview'
                ? 'PENDING'
                : String(order.status || '').toUpperCase(),
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        }));
        for (const handover of Array.isArray(handovers) ? handovers : []) {
          if (isWarehouseStaffAccount) {
            const outbound = outboundById.get(String(handover.outboundOrderId));
            if (!outbound || String(outbound.assignedTo) !== String(userId)) {
              continue;
            }
            const saleProductsUpdatedAt = outbound.saleProductsUpdatedAt;
            if (
              !saleProductsUpdatedAt ||
              !Number.isFinite(new Date(saleProductsUpdatedAt).getTime())
            ) {
              continue;
            }
            if (String(handover.status || '').toUpperCase() === 'CANCELLED') {
              continue;
            }
            notificationService.add({
              dedupKey: `outbound_handover_updated_${handover.orderHandoverId}_${saleProductsUpdatedAt}`,
              type: 'OUTBOUND_ORDER_UPDATED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: userId,
              targetUsername: user?.username || null,
              title: 'Đơn xuất hàng được Sale Staff cập nhật',
              desc: `Đơn #${outbound.orderCode || handover.handoverCode} vừa được cập nhật sản phẩm. Vui lòng kiểm tra lại danh sách soạn hàng và xử lý hàng cần hoàn kho.`,
              time: 'Vừa xong',
              createdAt: saleProductsUpdatedAt,
              data: {
                outboundOrderId: outbound.outboundOrderId,
                handoverId: handover.orderHandoverId,
              },
            });
            continue;
          }
          if (isSaleAccount) {
            if (String(handover.saleStaffId) !== String(userId)) {
              continue;
            }
            const pickingNotification = buildSalePickingCompletedNotification(
              outboundById.get(String(handover.outboundOrderId)),
            );
            if (pickingNotification) {
              notificationService.add(pickingNotification);
            }
            const cancelledNotification = buildHandoverCancelledNotification(handover);
            if (cancelledNotification) {
              notificationService.add(cancelledNotification);
            }
            continue;
          }
          const cancelledNotification = buildHandoverCancelledForOwnerNotification(
            handover,
            handover.saleStaffName || 'Sale Staff',
          );
          if (cancelledNotification) {
            notificationService.add(cancelledNotification);
          }
          const dispatchNotification = buildOutboundReadyForDispatchNotification(
            outboundById.get(String(handover.outboundOrderId)),
          );
          if (dispatchNotification) {
            notificationService.add(dispatchNotification);
          }
          const updatedNotification = buildHandoverUpdatedForOwnerNotification(handover);
          if (updatedNotification) {
            notificationService.add(updatedNotification);
          }
          const submittedNotification = buildHandoverSubmittedForOwnerNotification(handover);
          if (submittedNotification) {
            notificationService.add(submittedNotification);
          }
        }
      };

      const syncAfterSales = async () => {
        if (!isOwnerAccount && !isWarehouseStaffAccount && !isRepairTechnicianAccount) {
          return;
        }
        const parse = (value) => {
          try {
            return typeof value === 'string' ? JSON.parse(value) : value;
          } catch {
            return null;
          }
        };
        const orders = await getDispatchOrdersOnce();
        for (const order of Array.isArray(orders) ? orders : []) {
          if (isOwnerAccount) {
            const receivedNotification = buildCustomerReceivedNotification(order);
            if (receivedNotification) {
              notificationService.add(receivedNotification);
            }
          }
          const returned = parse(order.directReturn);
          const repair = parse(order.onSiteRepair);
          const ownerRequest = isOwnerAccount && returned?.status === 'ArrivedAtWarehouse';
          const storageTask =
            isWarehouseStaffAccount &&
            returned?.status === 'RepairAssigned' &&
            Number(returned.warehouseStaffId) === Number(userId);
          const onsiteTask =
            isRepairTechnicianAccount &&
            repair?.status === 'Assigned' &&
            Number(repair.staffId) === Number(userId);
          if (!ownerRequest && !storageTask && !onsiteTask) {
            continue;
          }
          notificationService.add({
            dedupKey: `after_sales_${order.dispatchOrderId}_${orderRequestKey(returned, repair)}_${userId}`,
            type: 'AFTER_SALES_TASK',
            role,
            targetUserId: userId,
            title: ownerRequest
              ? 'Yêu cầu sau xuất hàng chờ phân công'
              : storageTask
                ? 'Nhiệm vụ cất hàng hoàn sau sửa'
                : 'Nhiệm vụ sửa tại nhà khách',
            desc: `Đơn ${order.orderCode}: ${ownerRequest ? 'Owner cần phân công người phụ trách.' : storageTask ? 'Chờ KTV sửa xong để xác nhận cất hàng.' : 'Sales đã phân công bạn sửa chữa.'}`,
            data: {
              url: onsiteTask
                ? '/staff/repair-tasks?type=onsite'
                : storageTask
                  ? '/staff/return-storage'
                  : '/customer-returns',
            },
          });
          if (storageTask && returned.repairOrderIds?.length) {
            try {
              const tasks = await businessGet(
                `dispatch-orders/${order.dispatchOrderId}/return-tasks`,
              );
              if (
                Array.isArray(tasks) &&
                tasks.length === returned.repairOrderIds.length &&
                tasks.every((task) => ['COMPLETED', 'UNREPAIRABLE'].includes(task.status))
              ) {
                notificationService.add({
                  dedupKey: `after_sales_storage_ready_${order.dispatchOrderId}_${returned.assignedAt || ''}_${userId}`,
                  type: 'AFTER_SALES_TASK',
                  role,
                  targetUserId: userId,
                  title: 'Hàng hoàn đã sẵn sàng cất kho',
                  desc: `KTV đã xử lý xong đơn ${order.orderCode}. Hãy chọn vị trí và xác nhận cất hàng.`,
                  data: { url: `/staff/return-storage?orderId=${order.outboundOrderId}` },
                });
              }
            } catch (error) {
              console.warn('Không thể kiểm tra tiến độ hàng hoàn:', error);
            }
          }
        }
      };
      const orderRequestKey = (returned, repair) =>
        `${returned?.status || ''}_${repair?.status || ''}`;
      const results = await Promise.allSettled([
        isWarehouseStaffAccount || isOwnerAccount
          ? warehouseTransferService.syncWithBackend()
          : Promise.resolve(),
        isWarehouseStaffAccount || isOwnerAccount
          ? inventoryAuditService.syncWithBackend()
          : Promise.resolve(),
        syncRepairOrders(),
        syncOrderHandovers(),
        syncOutboundAssignments(),
        syncAfterSales(),
      ]);
      results.forEach((result) => {
        if (result.status === 'rejected') {
          console.warn('Không thể đồng bộ nhiệm vụ kho:', result.reason);
        }
      });
    };
    const refreshTasks = async () => {
      if (disposed) {
        return;
      }
      if (inFlight) {
        queued = true;
        return;
      }
      inFlight = true;
      try {
        await loadTasks();
        lastRefreshAt = Date.now();
      } finally {
        inFlight = false;
        if (!disposed) {
          setNotifications(notificationService.getAll());
          setNotificationsReady(true);
          if (queued) {
            queued = false;
            clearTimeout(debounce);
            debounce = setTimeout(refreshTasks, 250);
          }
        }
      }
    };
    const scheduleRefresh = () => {
      clearTimeout(debounce);
      debounce = setTimeout(refreshTasks, 250);
    };
    const refreshAfterFocus = () => {
      if (Date.now() - lastRefreshAt >= 30000) {
        warrantySync?.refresh();
        scheduleRefresh();
      }
    };
    const refreshFromRealtime = () => {
      warrantySync?.refresh();
      scheduleRefresh();
    };
    const unsubscribeRealtime = subscribeNotificationChanges(refreshFromRealtime);
    warrantySync?.refresh();
    refreshTasks();
    const interval = setInterval(() => {
      if (document.visibilityState !== 'hidden') {
        warrantySync?.refresh();
        refreshTasks();
      }
    }, 120000);
    window.addEventListener('focus', refreshAfterFocus);
    window.addEventListener('online', refreshFromRealtime);
    return () => {
      disposed = true;
      warrantySync?.dispose();
      unsubscribeRealtime();
      clearTimeout(debounce);
      clearInterval(interval);
      window.removeEventListener('focus', refreshAfterFocus);
      window.removeEventListener('online', refreshFromRealtime);
    };
  }, [user?.userId, user?.id, user?.role, user?.roleCode, user?.roleName, user?.username]);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 4);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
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
    window.addEventListener('storage', syncCurrentUser);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener(AUTH_USER_CHANGED_EVENT, syncCurrentUser);
      window.removeEventListener('storage', syncCurrentUser);
      window.removeEventListener('focus', handleFocus);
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
    const handleEscape = (event) => {
      if (event.key === 'Escape' && notificationRef.current?.querySelector('.nc-panel')) {
        setShowNotifications(false);
        notificationRef.current.querySelector('.header-action-button')?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const markAllAsRead = () => {
    notificationService.markAllAsRead(
      visibleNotifications.map((n) => n.id),
      user?.userId ?? user?.id,
    );
  };

  const userRole = (user?.role || user?.roleCode || user?.roleName || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  const isWarehouseStaff =
    ['WAREHOUSE_STAFF', 'STAFF'].includes(userRole) ||
    userRole.includes('WAREHOUSE') ||
    userRole.includes('KHO');
  const isTechnician =
    ['REPAIR_TECHNICIAN', 'TECHNICIAN', 'KY_THUAT_VIEN'].includes(userRole) ||
    userRole.includes('TECH') ||
    userRole.includes('THUAT');
  const isSaleStaff = ['SALE_STAFF', 'SALE'].includes(userRole) || userRole.includes('SALE');
  const currentUserId = String(user?.userId || user?.id || '');
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key === deletedNotificationStorageKey(currentUserId)) {
        setDeletedVersion((value) => value + 1);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [currentUserId]);

  const handleNotificationClick = (n) => {
    if (
      n.type === 'AFTER_SALES_TASK' ||
      n.type === 'AFTER_SALES_ASSIGNED' ||
      n.type === 'RETURN_ARRIVED' ||
      n.type === 'AFTER_SALES_REPAIR_REQUESTED'
    ) {
      notificationService.markAsRead(n.id, user?.userId ?? user?.id);
      setShowNotifications(false);
      navigate(n.data?.url || '/customer-returns');
      return;
    }
    notificationService.markAsRead(n.id, user?.userId ?? user?.id);
    if (
      n.id === 1 ||
      n.title?.includes('Lô hàng') ||
      n.type === 'BATCH_ARRIVED' ||
      n.type === 'BATCH_CREATED'
    ) {
      setShowNotifications(false);
      navigate('/supplier-batch-management?tab=receiving');
      return;
    }
    if (n.type === 'PORT_ARRIVAL_3DAYS' || n.type === 'PORT_ARRIVAL_1DAY') {
      setShowNotifications(false);
      setPortModalAlert({
        invoice: n.data,
        data: n.data,
        milestone: n.data?.remainingDays || (n.type === 'PORT_ARRIVAL_1DAY' ? 1 : 3),
        remainingDays: n.data?.remainingDays || (n.type === 'PORT_ARRIVAL_1DAY' ? 1 : 3),
        expectedArrivalDate: n.data?.expectedArrivalDate,
      });
      return;
    }
    if (n.type?.startsWith('INVENTORY_TASK_')) {
      setShowNotifications(false);
      const taskId = n.data?.taskId || n.taskId;
      if (isWarehouseStaff) {
        navigate(
          taskId ? `/staff/inventory-stocktake?taskId=${taskId}` : '/staff/inventory-stocktake',
          {
            state: { taskId },
          },
        );
      } else {
        navigate(
          taskId
            ? `/manager/inventory-task-assignment?taskId=${taskId}`
            : '/manager/inventory-task-assignment',
          {
            state: { taskId },
          },
        );
      }
      return;
    }
    if (n.type?.startsWith('REPAIR_ORDER_')) {
      setShowNotifications(false);
      const orderId = n.data?.repairOrderId || n.repairOrderId;
      if (isTechnician) {
        navigate(orderId ? `/staff/repair-tasks?repairOrderId=${orderId}` : '/staff/repair-tasks', {
          state: { repairOrderId: orderId },
        });
      } else {
        navigate(orderId ? `/repair/${orderId}` : '/repair', {
          state: { repairOrderId: orderId },
        });
      }
      return;
    }
    if (
      n.type === 'ORDER_HANDOVER_SUBMITTED' ||
      n.type === 'ORDER_HANDOVER_UPDATED' ||
      n.type === 'ORDER_HANDOVER_CANCELLED' ||
      n.type === 'HANDOVER_ORDER_CREATED'
    ) {
      setShowNotifications(false);
      const handoverId = n.data?.orderHandoverId || n.orderHandoverId;
      const outboundOrderId = n.data?.outboundOrderId || n.outboundOrderId;
      navigate(
        handoverId
          ? `/outbound-orders?tab=handovers&handoverId=${handoverId}`
          : outboundOrderId
            ? `/outbound-orders?tab=orders&highlight=${outboundOrderId}`
            : '/outbound-orders?tab=handovers',
        { state: { handoverId, outboundOrderId } },
      );
      return;
    }
    if (n.type?.startsWith('OUTBOUND_ORDER_') || n.type === 'OUTBOUND_TASK_ASSIGNED') {
      setShowNotifications(false);
      const orderId = n.data?.outboundOrderId || n.outboundOrderId;
      if (isSaleStaff) {
        navigate(
          orderId
            ? `/outbound-orders?tab=handovers&handoverId=${encodeURIComponent(orderId)}`
            : '/outbound-orders?tab=handovers',
          {
            state: { outboundOrderId: orderId },
          },
        );
      } else if (isTechnician || isWarehouseStaff) {
        navigate(
          orderId ? `/outbound-orders?tab=tasks&orderId=${orderId}` : '/outbound-orders?tab=tasks',
          {
            state: { outboundOrderId: orderId },
          },
        );
      } else {
        navigate(orderId ? `/outbound-orders/${orderId}` : '/outbound-orders', {
          state: { outboundOrderId: orderId },
        });
      }
      return;
    }
    if (n.type?.startsWith('TRANSFER_TASK_') || n.type?.startsWith('LIQUIDATION_TRANSFER_')) {
      setShowNotifications(false);
      if (isWarehouseStaff) {
        navigate('/staff/transfer-tasks');
      } else {
        navigate('/warehouse-management/instruments');
      }
      return;
    }
    if (n.type === 'WAREHOUSE_PLACEMENT_COMPLETED') {
      setShowNotifications(false);
      const receivingRecordId = n.data?.receivingRecordId;
      navigate(
        receivingRecordId
          ? `/supplier-batch-management/receiving/${receivingRecordId}`
          : '/supplier-batch-management?tab=receiving',
        { state: { receivingRecordId } },
      );
      return;
    }
    if (n.type?.startsWith('DISPATCH_')) {
      setShowNotifications(false);
      if (isTechnician) {
        navigate('/staff/repair-tasks');
      } else {
        navigate('/outbound-orders?tab=dispatch');
      }
      return;
    }
  };

  const deletedKeys = readDeletedNotificationKeys(localStorage, currentUserId);
  const visibleNotifications = visibleNotificationsFor(notifications, user).filter(
    (notification) => !deletedKeys.has(notificationKey(notification)),
  );
  const deleteNotifications = (items) => {
    if (deleteReadNotifications(localStorage, currentUserId, items)) {
      setDeletedVersion((value) => value + 1);
    }
  };

  const unreadCount = visibleNotifications.filter((n) => !n.isRead).length;

  return (
    <>
      <header className={`header ${isScrolled ? 'header-scrolled' : ''}`}>
        <div className="header-container">
          <div className="header-left">
            <button
              type="button"
              className="header-action-button header-sidebar-toggle"
              onClick={() => window.dispatchEvent(new Event('toggle-sidebar'))}
              aria-label="Đóng mở thanh điều hướng"
              title="Đóng / Mở thanh điều hướng"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line
                  x1="3"
                  y1="12"
                  x2="21"
                  y2="12"
                />
                <line
                  x1="3"
                  y1="6"
                  x2="21"
                  y2="6"
                />
                <line
                  x1="3"
                  y1="18"
                  x2="21"
                  y2="18"
                />
              </svg>
            </button>
          </div>
          <div className="header-right">
            <div
              className="header-notification-wrapper"
              ref={notificationRef}
              style={{ position: 'relative' }}
            >
              <button
                type="button"
                className="header-action-button"
                aria-label={unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo'}
                aria-expanded={showNotifications}
                aria-haspopup="dialog"
                onClick={() => {
                  setNotifications(notificationService.getAll());
                  setShowNotifications((prev) => !prev);
                }}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                  />
                </svg>
                {unreadCount > 0 && (
                  <span className="header-notification-dot">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              <NotificationCenter
                notifications={visibleNotifications}
                open={showNotifications}
                onClose={() => {
                  setShowNotifications(false);
                  notificationRef.current?.querySelector('.header-action-button')?.focus();
                }}
                onSelect={handleNotificationClick}
                onMarkAllRead={markAllAsRead}
                onDeleteRead={deleteNotifications}
                accountKey={currentUserId + ':' + userRole}
                liveReady={notificationsReady}
              />
            </div>

            <div className="header-divider" />

            <button
              type="button"
              className="header-user-profile"
              onClick={() => navigate('/profile-management')}
              aria-label="Mở trang quản lý hồ sơ"
              title="Quản lý hồ sơ"
            >
              <div className="header-user-info">
                <div className="header-user-name">
                  {user?.fullName?.trim() || user?.username || 'Người dùng'}
                </div>
                <div className="header-user-role">{user?.role || ''}</div>
              </div>
              <div className="header-user-avatar-wrapper">
                <div className="header-user-avatar">
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <span
                  className="header-user-active-dot"
                  title="Đang hoạt động"
                />
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* ================= MODAL THÔNG BÁO TÀU SẮP ĐẾN CẢNG (DỰ KIẾN CÒN 3 NGÀY / 1 NGÀY CHO OWNER) ================= */}
      {portModalAlert && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setPortModalAlert(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              maxWidth: '520px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              overflow: 'hidden',
              border: portModalAlert.milestone === 1 ? '2px solid #ea580c' : '2px solid #0284c7',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '18px 22px',
                background:
                  portModalAlert.milestone === 1
                    ? 'linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)'
                    : 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: portModalAlert.milestone === 1 ? '#ea580c' : '#0284c7',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                  }}
                >
                  <Ship size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16.5px', fontWeight: 700, color: '#0f172a' }}>
                    {portModalAlert.milestone === 1
                      ? 'Cảnh Báo: Tàu Sắp Đến Cảng!'
                      : 'Thông Báo: Tàu Sắp Đến Cảng'}
                  </h3>
                  <span
                    style={{
                      display: 'inline-block',
                      marginTop: '2px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: portModalAlert.milestone === 1 ? '#c2410c' : '#0369a1',
                    }}
                  >
                    Dự kiến còn {portModalAlert.milestone} ngày nữa Tàu sẽ đến cảng
                  </span>
                </div>
              </div>
              <button
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: '4px',
                  borderRadius: '6px',
                }}
                onClick={() => setPortModalAlert(null)}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px 22px' }}>
              <p
                style={{
                  margin: '0 0 16px 0',
                  fontSize: '13.5px',
                  color: '#334155',
                  lineHeight: '1.5',
                }}
              >
                {portModalAlert.milestone === 1 ? (
                  <span>
                    <b>Cảnh báo gấp cho Owner:</b> Tàu chở lô hàng theo Commercial Invoice{" "}
                    <strong style={{ color: '#ea580c' }}>
                      {portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}
                    </strong> dự kiến{" "}
                    <b>chỉ còn 1 ngày</b> nữa sẽ cập cảng Việt Nam! Vui lòng sẵn sàng kho
                    bãi, nhân lực và các thủ tục nhận container.
                  </span>
                ) : (
                  <span>
                    <b>Thông báo cho Owner:</b> Tàu chở lô hàng theo Commercial Invoice{" "}
                    <strong style={{ color: '#0284c7' }}>
                      {portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}
                    </strong> dự kiến{" "}
                    <b>còn 3 ngày</b> nữa sẽ cập cảng Việt Nam. Vui lòng rà soát lại diện
                    tích kho và kế hoạch tiếp nhận.
                  </span>
                )}
              </p>

              {/* Detail Box */}
              <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '10px',
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  fontSize: '13px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Commercial Invoice:</span>
                  <strong style={{ color: '#7c3aed', fontFamily: 'monospace', fontSize: '13.5px' }}>
                    {portModalAlert.invoice?.invoiceNo || portModalAlert.data?.invoiceNo}
                  </strong>
                </div>
                {(portModalAlert.invoice?.contractNo || portModalAlert.data?.contractNo) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Hợp đồng ngoại thương:</span>
                    <strong style={{ color: '#1e293b', fontFamily: 'monospace' }}>
                      {portModalAlert.invoice?.contractNo || portModalAlert.data?.contractNo}
                    </strong>
                  </div>
                )}
                {(portModalAlert.invoice?.sellerName || portModalAlert.data?.sellerName) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: '#64748b' }}>Nhà cung cấp:</span>
                    <span style={{ color: '#0f172a', fontWeight: 600 }}>
                      {portModalAlert.invoice?.sellerName || portModalAlert.data?.sellerName}
                    </span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Tuyến vận chuyển:</span>
                  <span style={{ color: '#0f172a', fontWeight: 600 }}>
                    {portModalAlert.invoice?.portOfLoading ||
                      portModalAlert.data?.portOfLoading ||
                      'YOKOHAMA'} ➔ {portModalAlert.invoice?.portOfDischarge ||
                      portModalAlert.data?.portOfDischarge ||
                      'CAT LAI'}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: '#64748b' }}>Thời gian dự kiến còn lại:</span>
                  <span
                    style={{
                      color: portModalAlert.milestone === 1 ? '#c2410c' : '#0369a1',
                      background: portModalAlert.milestone === 1 ? '#fff7ed' : '#f0f9ff',
                      padding: '2px 8px',
                      borderRadius: '6px',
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
                padding: '14px 22px',
                background: '#f8fafc',
                borderTop: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
              }}
            >
              <button
                type="button"
                style={{
                  padding: '8px 16px',
                  fontSize: '13px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#475569',
                  cursor: 'pointer',
                }}
                onClick={() => setPortModalAlert(null)}
              >
                Đã hiểu
              </button>
              <button
                type="button"
                style={{
                  padding: '8px 18px',
                  fontSize: '13px',
                  fontWeight: 600,
                  borderRadius: '8px',
                  border: 'none',
                  background: portModalAlert.milestone === 1 ? '#ea580c' : '#0284c7',
                  color: '#ffffff',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
                onClick={() => {
                  const invoice = portModalAlert.invoice || portModalAlert.data;
                  const invoiceKey = invoice?.invoiceNo || invoice?.invoiceId || invoice?.id;
                  setPortModalAlert(null);
                  navigate(
                    `/supplier-batch-management?tab=invoices${invoiceKey ? `&invoice=${encodeURIComponent(invoiceKey)}` : ''}`,
                  );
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
