import { notificationKey } from './notificationRules.js';

// Shared notification cache and read-state service used by business screens.
// Cross-browser delivery uses Socket.IO via notificationRealtime.js; these
// CustomEvents and storage listeners keep the current browser's tabs in sync.

const NOTIFICATIONS_STORAGE_KEY = 'pb_notifications';
const NOTIFICATION_EVENT = 'pb_notification_updated';
const PORT_MODAL_EVENT = 'pb_port_modal_alert';

const DEFAULT_NOTIFICATIONS = [];

const isLegacyDemoNotification = (item) =>
  String(item.id) === '1' ||
  (String(item.id) === '2' &&
    item.title === 'Đơn sửa chữa hoàn tất' &&
    item.desc === 'Đàn Korg LP-380 đã được sửa xong.') ||
  (String(item.id) === '3' &&
    item.title === 'Phân công kiểm kho' &&
    item.desc === 'Bạn có nhiệm vụ kiểm kho khu vực A1.');

export const notificationService = {
  getAll() {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      let list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) {
        list = DEFAULT_NOTIFICATIONS;
      }

      // Remove demo notifications already cached by older versions.
      const filteredList = list.filter((item) => !isLegacyDemoNotification(item));
      let changed = filteredList.length !== list.length;
      list = filteredList;

      // Remove the retired handover-approval notification from existing caches.
      const withoutRetiredHandoverApprovals = list.filter(
        (item) => !String(item.dedupKey || '').startsWith('order_handover_approved_'),
      );
      if (withoutRetiredHandoverApprovals.length !== list.length) {
        changed = true;
      }
      list = withoutRetiredHandoverApprovals;

      if (list.some((item) => item.type === 'TRANSFER_TASK_CREATED')) {
        list = list.filter((item) => item.type !== 'TRANSFER_TASK_CREATED');
        changed = true;
      }
      // Đồng bộ thông báo cho các nhiệm vụ điều chuyển kho đang Pending
      try {
        const rawTasks = localStorage.getItem('pb_warehouse_transfer_tasks');
        if (rawTasks) {
          const transferTasks = JSON.parse(rawTasks);
          if (Array.isArray(transferTasks)) {
            transferTasks.forEach((t) => {
              if (t.status === 'Pending') {
                const dedup = `transfer_assign_${t.taskId}`;
                const hasNotif = list.some(
                  (n) =>
                    n.dedupKey === dedup ||
                    (n.data?.taskId === t.taskId && n.type === 'TRANSFER_TASK_ASSIGNED'),
                );
                if (!hasNotif) {
                  list.unshift({
                    id: `notif_tf_${t.taskId}`,
                    dedupKey: dedup,
                    type: 'TRANSFER_TASK_ASSIGNED',
                    role: 'WAREHOUSE_STAFF',
                    targetUserId: t.assignedStaffId,
                    targetUsername: t.assignedStaffUsername,
                    title: 'Nhiệm vụ điều chuyển mới',
                    desc:
                      t.type === 'WAREHOUSE_ARRANGEMENT'
                        ? `Bạn được giao sắp xếp ${t.moves?.length || 0} đàn. Mở nhiệm vụ để xem ô đi, ô đến và hạn hoàn thành.`
                        : `Bạn nhận được nhiệm vụ điều chuyển đàn [${t.instrumentName || 'Piano'} - Serial: ${t.serialNumber || '—'}] từ [${t.fromLocationLabel || 'Chưa xác định'}] sang vị trí thanh lý [${t.toLocationLabel || 'TL-3'}].`,
                    time: 'Vừa xong',
                    isRead: false,
                    createdAt: t.assignedAt || new Date().toISOString(),
                    data: {
                      taskId: t.taskId,
                      instrumentId: t.instrumentId,
                      serial: t.serialNumber,
                    },
                  });
                  changed = true;
                }
              } else if (t.status === 'Cancelled') {
                const dedup = `transfer_cancelled_${t.taskId}`;
                const hasNotif = list.some(
                  (n) =>
                    n.dedupKey === dedup ||
                    (n.data?.taskId === t.taskId && n.type === 'TRANSFER_TASK_CANCELLED'),
                );
                if (!hasNotif) {
                  list.unshift({
                    id: `notif_tf_cancel_${t.taskId}`,
                    dedupKey: dedup,
                    type: 'TRANSFER_TASK_CANCELLED',
                    role: 'WAREHOUSE_STAFF',
                    targetUserId: t.assignedStaffId,
                    targetUsername: t.assignedStaffUsername,
                    title: 'Nhiệm vụ điều chuyển đã bị hủy',
                    desc:
                      t.type === 'WAREHOUSE_ARRANGEMENT'
                        ? 'Nhiệm vụ sắp xếp kho đã được hủy.'
                        : `Nhiệm vụ điều chuyển đàn [${t.instrumentName || 'Piano'} - Serial: ${t.serialNumber || '—'}] đến [${t.toLocationLabel || 'Khu vực Thanh Lý'}] đã được hủy. Bạn không cần thực hiện nhiệm vụ này.`,
                    time: 'Vừa xong',
                    isRead: false,
                    createdAt: t.cancelledAt || new Date().toISOString(),
                    data: {
                      taskId: t.taskId,
                      instrumentId: t.instrumentId,
                      serial: t.serialNumber,
                    },
                  });
                  changed = true;
                }
              } else if (t.status === 'Completed') {
                const dedup = `transfer_completed_${t.taskId}`;
                const hasNotif = list.some(
                  (n) =>
                    n.dedupKey === dedup ||
                    (n.data?.taskId === t.taskId && n.type === 'TRANSFER_TASK_COMPLETED'),
                );
                if (!hasNotif) {
                  list.unshift({
                    id: `notif_tf_comp_${t.taskId}`,
                    dedupKey: dedup,
                    type: 'TRANSFER_TASK_COMPLETED',
                    role: 'OWNER',
                    title: 'Nhiệm vụ điều chuyển hoàn thành',
                    desc: `Nhân viên [${t.completedBy || 'Nhân viên kho'}] đã hoàn thành điều chuyển đàn [${t.instrumentName || 'Piano'} - Serial: ${t.serialNumber || '—'}] đến [${t.toLocationLabel || 'Khu vực Thanh Lý'}]. Trạng thái đàn hiện là CHỜ THANH LÝ.`,
                    time: 'Vừa xong',
                    isRead: false,
                    createdAt: t.completedAt || new Date().toISOString(),
                    data: {
                      taskId: t.taskId,
                      instrumentId: t.instrumentId,
                      serial: t.serialNumber,
                    },
                  });
                  changed = true;
                }
              }
            });
          }
        }
      } catch (syncErr) {
        console.warn('Lỗi khi sync notification từ transfer tasks:', syncErr);
      }

      // Server-backed audit tasks are shared across accounts and browsers.
      // Build each account's notifications from the latest task state, retaining read flags.
      try {
        const tasks = JSON.parse(localStorage.getItem('pb_inventory_audit_tasks_v2') || '[]');
        for (const task of Array.isArray(tasks) ? tasks : []) {
          if (!task.serverBacked) {
            continue;
          }
          const events = [
            {
              key: `audit_assigned_${task.id}`,
              type: 'INVENTORY_TASK_ASSIGNED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Nhiệm vụ kiểm kê mới',
              desc: `Bạn được giao nhiệm vụ "${task.title}" (${task.locationCount || 0} vị trí). Hạn hoàn thành: ${task.deadline || '—'}.`,
              createdAt: task.createdAt,
            },
          ];
          if (task.status === 'in_progress') {
            events.push({
              key: `audit_started_${task.id}`,
              type: 'INVENTORY_TASK_IN_PROGRESS',
              role: 'OWNER',
              targetUserId: task.createdById,
              title: 'Bắt đầu thực hiện kiểm kê',
              desc: `${task.staffName} đã bắt đầu nhiệm vụ "${task.title}".`,
              createdAt: task.updatedAt,
            });
          }
          if (task.status === 'submitted') {
            events.push({
              key: `audit_submitted_${task.id}_${task.reportId}`,
              type: 'INVENTORY_TASK_SUBMITTED',
              role: 'OWNER',
              targetUserId: task.createdById,
              title: 'Báo cáo kiểm kê kho mới',
              desc: `${task.staffName} đã gửi kết quả nhiệm vụ "${task.title}". Vui lòng xem và phê duyệt.`,
              createdAt: task.submittedAt,
            });
          }
          if (task.status === 'rejected') {
            events.push({
              key: `audit_rejected_${task.id}_${task.rejectedAt}`,
              type: 'INVENTORY_TASK_REJECTED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Yêu cầu kiểm tra lại kho',
              desc: `Nhiệm vụ "${task.title}": ${task.rejectionReason || 'Vui lòng kiểm tra lại số liệu.'}`,
              createdAt: task.rejectedAt,
            });
          }
          if (task.status === 'approved' || task.status === 'completed') {
            events.push({
              key: `audit_approved_${task.id}_${task.approvedAt}`,
              type: 'INVENTORY_TASK_APPROVED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Nhiệm vụ kiểm kê đã được duyệt',
              desc: `Kết quả nhiệm vụ "${task.title}" đã được phê duyệt và hoàn tất.`,
              createdAt: task.approvedAt,
            });
          }
          const terminalStatuses = ['approved', 'completed', 'cancelled', 'canceled'];
          const deadline =
            task.deadline &&
            new Date(
              /^\d{4}-\d{2}-\d{2}$/.test(task.deadline)
                ? `${task.deadline}T23:59:59.999+07:00`
                : task.deadline,
            );
          const overdue =
            deadline && deadline < new Date() && !terminalStatuses.includes(task.status);
          if (overdue && task.status !== 'submitted') {
            events.push({
              key: `audit_overdue_staff_${task.id}_${task.deadline}`,
              type: 'INVENTORY_TASK_OVERDUE',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Nhiệm vụ kiểm kê đã quá hạn',
              desc: `Nhiệm vụ "${task.title}" đã quá hạn. Vui lòng gửi lý do xin gia hạn cho Owner trước khi gửi kết quả.`,
              createdAt: new Date().toISOString(),
            });
          }
          if (overdue) {
            events.push({
              key: `audit_overdue_owner_${task.id}_${task.deadline}`,
              type: 'INVENTORY_TASK_OVERDUE',
              role: 'OWNER',
              targetUserId: task.createdById,
              title:
                task.status === 'submitted'
                  ? 'Báo cáo quá hạn đang chờ xác nhận'
                  : 'Nhiệm vụ kiểm kê đã quá hạn',
              desc:
                task.status === 'submitted'
                  ? `${task.staffName} đã gửi kết quả nhiệm vụ "${task.title}". Vui lòng xác nhận kết quả.`
                  : `Nhiệm vụ "${task.title}" của ${task.staffName} đã quá hạn ${task.deadline}. Vui lòng theo dõi hoặc gia hạn.`,
              createdAt: new Date().toISOString(),
            });
          }
          const latestExtension = task.deadlineExtensions?.[task.deadlineExtensions.length - 1];
          const extensionRequest = task.extensionRequest;
          if (extensionRequest?.status === 'pending') {
            events.push({
              key: `audit_extension_requested_${task.id}_${extensionRequest.id}`,
              type: 'INVENTORY_TASK_EXTENSION_REQUESTED',
              role: 'OWNER',
              targetUserId: task.createdById,
              title: 'Nhân viên xin gia hạn kiểm kê',
              desc: `${extensionRequest.requestedBy || task.staffName} xin gia hạn nhiệm vụ "${task.title}". Lý do: ${extensionRequest.reason}`,
              createdAt: extensionRequest.requestedAt,
            });
          }
          if (extensionRequest?.status === 'rejected') {
            events.push({
              key: `audit_extension_rejected_${task.id}_${extensionRequest.id}`,
              type: 'INVENTORY_TASK_EXTENSION_REJECTED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Yêu cầu gia hạn đã bị từ chối',
              desc: `Owner đã từ chối gia hạn nhiệm vụ "${task.title}". Các kết quả kiểm kê đã có được tự động gửi để xem xét.`,
              createdAt: extensionRequest.resolvedAt,
            });
          }
          if (latestExtension) {
            events.push({
              key: `audit_extended_${task.id}_${latestExtension.id || latestExtension.extendedAt}`,
              type: 'INVENTORY_TASK_EXTENDED',
              role: 'WAREHOUSE_STAFF',
              targetUserId: task.staffId,
              title: 'Nhiệm vụ kiểm kê đã được gia hạn',
              desc: `Nhiệm vụ "${task.title}" được gia hạn đến ${latestExtension.newDeadline}. Lý do: ${latestExtension.reason}.`,
              createdAt: latestExtension.extendedAt,
            });
          }
          for (const event of events) {
            if (event.targetUserId == null || list.some((n) => n.dedupKey === event.key)) {
              continue;
            }
            list.unshift({
              ...event,
              id: `notif_${event.key}`,
              dedupKey: event.key,
              isRead: false,
              time: 'Vừa xong',
              data: { taskId: task.id, reportId: task.reportId },
            });
            changed = true;
          }
        }
      } catch (error) {
        console.warn('Không thể đồng bộ thông báo kiểm kê:', error);
      }

      if (changed) {
        localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
      }
      return list;
    } catch {
      return DEFAULT_NOTIFICATIONS;
    }
  },

  saveAll(list) {
    try {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
      localStorage.setItem('pb_notification_last_update', String(Date.now()));
      window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT, { detail: list }));
      try {
        const channel = new BroadcastChannel('pb_notification_channel');
        channel.postMessage({ type: 'NOTIFICATION_UPDATED', timestamp: Date.now() });
        channel.close();
      } catch {}
    } catch (e) {
      console.warn('Failed to save notifications:', e);
    }
  },

  add(notification) {
    const list = this.getAll();
    const newNotif = {
      id: notification.id || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: notification.title,
      desc: notification.desc,
      time: notification.time || 'Vừa xong',
      isRead: false,
      createdAt: new Date().toISOString(),
      type: notification.type || 'general',
      role: notification.role || 'ALL',
      data: notification.data || null,
      ...notification,
    };

    const existing = list.find((n) => notificationKey(n) === notificationKey(newNotif));
    if (existing) {
      return existing;
    }

    const updated = [newNotif, ...list];
    this.saveAll(updated);
    return newNotif;
  },

  markAsRead(id, userId) {
    const list = this.getAll();
    const selected = list.find((n) => String(n.id) === String(id));
    if (!selected) {
      return;
    }
    const updated = list.map((n) =>
      notificationKey(n) === notificationKey(selected)
        ? userId != null && String(userId)
          ? { ...n, readBy: { ...n.readBy, [String(userId)]: true } }
          : { ...n, isRead: true }
        : n,
    );
    this.saveAll(updated);
  },

  markAllAsRead(ids, userId) {
    const list = this.getAll();
    const keys = ids && new Set(list.filter((n) => ids.includes(n.id)).map(notificationKey));
    const updated = list.map((n) =>
      !keys || keys.has(notificationKey(n))
        ? userId != null && String(userId)
          ? { ...n, readBy: { ...n.readBy, [String(userId)]: true } }
          : { ...n, isRead: true }
        : n,
    );
    this.saveAll(updated);
  },

  triggerPortModal(alertData) {
    window.dispatchEvent(new CustomEvent(PORT_MODAL_EVENT, { detail: alertData }));
  },

  subscribe(callback) {
    const notifHandler = (e) => callback(e.detail || this.getAll());
    const storageHandler = (e) => {
      if (
        e.key === NOTIFICATIONS_STORAGE_KEY ||
        e.key === 'pb_notification_last_update' ||
        e.key === 'pb_warehouse_transfer_tasks' ||
        e.key === 'pb_inventory_audit_tasks_v2' ||
        e.key === 'pb_warehouse_transfer_last_update'
      ) {
        callback(this.getAll());
      }
    };
    window.addEventListener(NOTIFICATION_EVENT, notifHandler);
    window.addEventListener('storage', storageHandler);

    let channel = null;
    try {
      channel = new BroadcastChannel('pb_notification_channel');
      channel.onmessage = () => {
        callback(this.getAll());
      };
    } catch {}

    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, notifHandler);
      window.removeEventListener('storage', storageHandler);
      if (channel) {
        try {
          channel.close();
        } catch {}
      }
    };
  },

  subscribePortModal(callback) {
    const handler = (e) => callback(e.detail);
    window.addEventListener(PORT_MODAL_EVENT, handler);
    return () => {
      window.removeEventListener(PORT_MODAL_EVENT, handler);
    };
  },

  /**
   * Helper to dispatch 3-day or 1-day port arrival alert notification + modal
   */
  sendPortArrivalAlert(inv, milestoneDays, forceModal = false) {
    const invoiceKey = inv.invoiceNo || inv.invoiceId;
    const dedupKey = `port_arrival_${milestoneDays}d_${invoiceKey}`;
    const notifs = this.getAll();
    const alreadyNotified = notifs.some((n) => n.dedupKey === dedupKey);

    if (!alreadyNotified || forceModal) {
      if (!alreadyNotified) {
        this.add({
          dedupKey,
          type: milestoneDays === 1 ? 'PORT_ARRIVAL_1DAY' : 'PORT_ARRIVAL_3DAYS',
          role: 'OWNER',
          title: `Tàu sắp đến cảng (Còn ${milestoneDays} ngày)`,
          desc:
            milestoneDays === 1
              ? `Dự kiến còn 1 ngày Tàu sẽ đến cảng đối với Commercial Invoice [${inv.invoiceNo}] (HĐ: ${inv.contractNo || 'Ngoại thương'}). Vui lòng chuẩn bị sẵn sàng kho bãi.`
              : `Dự kiến còn 3 ngày Tàu sẽ đến cảng đối với Commercial Invoice [${inv.invoiceNo}] (HĐ: ${inv.contractNo || 'Ngoại thương'}).`,
          time: 'Vừa xong',
          data: {
            invoiceNo: inv.invoiceNo,
            contractNo: inv.contractNo,
            remainingDays: milestoneDays,
            expectedArrivalDate: inv.expectedArrivalDate,
            sellerName: inv.sellerName,
            portOfLoading: inv.portOfLoading,
            portOfDischarge: inv.portOfDischarge,
          },
        });
      }

      this.triggerPortModal({
        invoice: inv,
        data: inv,
        milestone: milestoneDays,
        remainingDays: milestoneDays,
        expectedArrivalDate: inv.expectedArrivalDate,
      });
    }
  },

  /**
   * Check all invoices for 7-day port arrival schedule milestones (3 days and 1 day remaining)
   * Dispatches notifications to Header and triggers the in-app Modal alert for Owner
   */
  checkPortArrivalSchedules(invoices = []) {
    if (!Array.isArray(invoices) || invoices.length === 0) {
      return;
    }

    invoices.forEach((inv) => {
      if (!inv.expectedArrivalDate) {
        return;
      }
      if (inv.status === 'Cancelled' || inv.status === 'Completed') {
        return;
      }

      const now = Date.now();
      const expectedTime = new Date(inv.expectedArrivalDate).getTime();
      const remainingMs = expectedTime - now;
      const remainingDays = Math.ceil(remainingMs / (24 * 60 * 60 * 1000));

      // Milestone 1: remaining <= 3 days and > 1 day
      if (remainingDays <= 3 && remainingDays > 1) {
        this.sendPortArrivalAlert(inv, 3, false);
      }

      // Milestone 2: remaining <= 1 day and >= 0 days
      if (remainingDays <= 1 && remainingDays >= 0) {
        this.sendPortArrivalAlert(inv, 1, false);
      }
    });
  },
};
