import { notificationService } from './notificationService';
import axiosClient from '../api/axiosClient';
import { getCurrentUser } from '../api/authStorage';

const STORAGE_KEY = 'pb_warehouse_transfer_tasks';
const EVENT_KEY = 'pb_transfer_tasks_updated';
const URL = '/api/v1/warehouse-transfer-tasks';
let syncing = null;
const userKey = () => String(getCurrentUser()?.userId ?? getCurrentUser()?.id ?? '');
const isOwner = () =>
  ['BUSINESS_OWNER', 'OWNER', 'ADMIN'].includes(
    String(getCurrentUser()?.roleCode || getCurrentUser()?.role || '').toUpperCase(),
  );
export const isArrangementTask = (task) => task.type === 'WAREHOUSE_ARRANGEMENT';
export const canManageArrangement = (role) =>
  ['BUSINESS_OWNER', 'OWNER', 'ADMIN', 'MANAGER', 'WAREHOUSE_MANAGER'].includes(role);
export const isTaskAssignedToUser = (task, user) => {
  const id = user?.userId ?? user?.id;
  if (task.assignedStaffId != null) {
    return id != null && String(task.assignedStaffId) === String(id);
  }
  return Boolean(
    task.assignedStaffUsername &&
    user?.username &&
    task.assignedStaffUsername.toLowerCase() === user.username.toLowerCase(),
  );
};
export const warehouseTransferService = {
  getAll() {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(list)) {
        return [];
      }
      const user = getCurrentUser();
      const role = String(user?.roleCode || user?.role || '').toUpperCase();
      return list
        .filter(
          (task) =>
            isOwner() ||
            (isArrangementTask(task) && canManageArrangement(role)) ||
            isTaskAssignedToUser(task, user),
        )
        .sort((a, b) => new Date(b.assignedAt || 0) - new Date(a.assignedAt || 0));
    } catch {
      return [];
    }
  },
  saveAll(list) {
    const next = JSON.stringify(list);
    if (localStorage.getItem(STORAGE_KEY) === next) {
      return;
    }
    localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new CustomEvent(EVENT_KEY, { detail: list }));
    window.dispatchEvent(
      new CustomEvent('pb_notification_updated', { detail: notificationService.getAll() }),
    );
    window.dispatchEvent(new Event('warehouse-transfer-updated'));
  },
  async syncWithBackend() {
    const account = userKey();
    if (!account) {
      return [];
    }
    if (syncing?.account === account) {
      return syncing.promise;
    }
    const promise = (async () => {
      // Publish legitimate pending tasks created by the previous local-only
      // implementation when their assigning owner next loads the application.
      if (isOwner()) {
        for (const task of this.getAll().filter((t) => t.status === 'Pending' && !t.serverBacked)) {
          try {
            await axiosClient.post(URL, task);
          } catch (error) {
            console.warn('Không thể đồng bộ nhiệm vụ cũ:', error);
          }
        }
      }
      const { data } = await axiosClient.get(URL);
      if (userKey() === account) {
        this.saveAll(data);
      }
      return userKey() === account ? data : [];
    })();
    syncing = { account, promise };
    try {
      return await promise;
    } finally {
      if (syncing?.promise === promise) {
        syncing = null;
      }
    }
  },
  getById(taskId) {
    return this.getAll().find((t) => t.taskId === taskId) || null;
  },
  async getArrangementOptions() {
    const { data } = await axiosClient.get(`${URL}/arrangement/options`);
    return data;
  },
  async assignArrangement(input) {
    const { data } = await axiosClient.post(`${URL}/arrangement`, input);
    this.saveAll([data, ...this.getAll().filter((task) => task.taskId !== data.taskId)]);
    return data;
  },
  getPendingTaskForInstrument(id) {
    return (
      this.getAll().find(
        (t) =>
          t.status === 'Pending' &&
          [t.instrumentId, t.inventoryNumber, t.serialNumber].some(
            (value) => value != null && String(value) === String(id),
          ),
      ) || null
    );
  },
  async createTask(input) {
    const { data } = await axiosClient.post(URL, input);
    this.saveAll([
      data,
      ...this.getAll().filter(
        (t) =>
          t.taskId !== data.taskId &&
          !(t.status === 'Pending' && Number(t.instrumentId) === Number(data.instrumentId)),
      ),
    ]);
    return data;
  },
  async completeTask(taskId, staffUser, notes = '') {
    const task = this.getById(taskId);
    if (!task || !isTaskAssignedToUser(task, staffUser)) {
      throw new Error('Chỉ nhân viên được giao nhiệm vụ mới được xác nhận.');
    }
    const { data } = await axiosClient.post(URL + '/' + encodeURIComponent(taskId) + '/complete', {
      notes,
    });
    this.saveAll(this.getAll().map((t) => (t.taskId === taskId ? data : t)));
    window.dispatchEvent(new Event('instruments-updated'));
    return data;
  },
  async cancelTaskForInstrument(instrumentId) {
    const task = this.getPendingTaskForInstrument(instrumentId);
    if (!task) {
      throw new Error('Không tìm thấy nhiệm vụ đang chờ thực hiện.');
    }
    return this.cancelTask(task.taskId);
  },
  async cancelTask(taskId) {
    const { data } = await axiosClient.post(URL + '/' + encodeURIComponent(taskId) + '/cancel');
    this.saveAll(this.getAll().map((t) => (t.taskId === taskId ? data : t)));
    window.dispatchEvent(new Event('instruments-updated'));
    return data;
  },
  subscribe(callback) {
    const handler = () => callback(this.getAll());
    const storageHandler = (event) => {
      if (event.key === STORAGE_KEY) {
        handler();
      }
    };
    window.addEventListener(EVENT_KEY, handler);
    window.addEventListener('storage', storageHandler);
    return () => {
      window.removeEventListener(EVENT_KEY, handler);
      window.removeEventListener('storage', storageHandler);
    };
  },
};
export default warehouseTransferService;
