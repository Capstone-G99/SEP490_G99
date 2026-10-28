// Centralized notification service supporting localStorage persistence,
// cross-tab synchronization, and reactive CustomEvents.

const NOTIFICATIONS_STORAGE_KEY = "pb_notifications";
const NOTIFICATION_EVENT = "pb_notification_updated";
const PORT_MODAL_EVENT = "pb_port_modal_alert";

const DEFAULT_NOTIFICATIONS = [
  { id: 1, title: 'Lô hàng mới', desc: 'Lô đàn Piano Yamaha U3H vừa về kho.', time: '5 phút trước', isRead: false },
  { id: 2, title: 'Đơn sửa chữa hoàn tất', desc: 'Đàn Korg LP-380 đã được sửa xong.', time: '2 giờ trước', isRead: false },
  { id: 3, title: 'Phân công kiểm kho', desc: 'Bạn có nhiệm vụ kiểm kho khu vực A1.', time: '1 ngày trước', isRead: true },
];

export const notificationService = {
  getAll() {
    try {
      const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(DEFAULT_NOTIFICATIONS));
        return DEFAULT_NOTIFICATIONS;
      }
      return JSON.parse(raw);
    } catch {
      return DEFAULT_NOTIFICATIONS;
    }
  },

  saveAll(list) {
    try {
      localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent(NOTIFICATION_EVENT, { detail: list }));
    } catch (e) {
      console.warn("Failed to save notifications:", e);
    }
  },

  add(notification) {
    const list = this.getAll();
    const newNotif = {
      id: notification.id || `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: notification.title,
      desc: notification.desc,
      time: notification.time || "Vừa xong",
      isRead: false,
      createdAt: new Date().toISOString(),
      type: notification.type || "general",
      role: notification.role || "ALL",
      data: notification.data || null,
      ...notification,
    };

    // Avoid duplicate notifications with same dedupKey
    if (notification.dedupKey) {
      const exists = list.some((n) => n.dedupKey === notification.dedupKey);
      if (exists) return newNotif;
    }

    const updated = [newNotif, ...list];
    this.saveAll(updated);
    return newNotif;
  },

  markAsRead(id) {
    const list = this.getAll();
    const updated = list.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    this.saveAll(updated);
  },

  markAllAsRead() {
    const list = this.getAll();
    const updated = list.map((n) => ({ ...n, isRead: true }));
    this.saveAll(updated);
  },

  triggerPortModal(alertData) {
    window.dispatchEvent(new CustomEvent(PORT_MODAL_EVENT, { detail: alertData }));
  },

  subscribe(callback) {
    const handler = (e) => callback(e.detail || this.getAll());
    window.addEventListener(NOTIFICATION_EVENT, handler);
    window.addEventListener("storage", (e) => {
      if (e.key === NOTIFICATIONS_STORAGE_KEY) callback(this.getAll());
    });
    return () => {
      window.removeEventListener(NOTIFICATION_EVENT, handler);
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
          type: milestoneDays === 1 ? "PORT_ARRIVAL_1DAY" : "PORT_ARRIVAL_3DAYS",
          role: "OWNER",
          title: `Tàu sắp đến cảng (Còn ${milestoneDays} ngày)`,
          desc: milestoneDays === 1
            ? `Dự kiến còn 1 ngày Tàu sẽ đến cảng đối với Commercial Invoice [${inv.invoiceNo}] (HĐ: ${inv.contractNo || "Ngoại thương"}). Vui lòng chuẩn bị sẵn sàng kho bãi.`
            : `Dự kiến còn 3 ngày Tàu sẽ đến cảng đối với Commercial Invoice [${inv.invoiceNo}] (HĐ: ${inv.contractNo || "Ngoại thương"}).`,
          time: "Vừa xong",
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
    if (!Array.isArray(invoices) || invoices.length === 0) return;

    invoices.forEach((inv) => {
      if (!inv.expectedArrivalDate) return;
      if (inv.status === "Cancelled" || inv.status === "Completed") return;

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

