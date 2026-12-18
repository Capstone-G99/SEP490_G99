import instrumentService from './instrumentService';
import axiosClient from './axiosClient';
import { notificationService } from '../services/notificationService';
import { getCurrentUser } from './authStorage';

export const AUDIT_TASKS_KEY = 'pb_inventory_audit_tasks_v2';
export const AUDIT_REPORTS_KEY = 'pb_inventory_audit_reports_v2';
const URL = '/api/v1/inventory-audit-tasks';
let syncing = null;
let cacheRevision = 0;
const accountKey = () => String(getCurrentUser()?.userId ?? getCurrentUser()?.id ?? '');
const cacheKey = (key) => key + ':' + accountKey();
const normalizeInstrumentResults = (results = {}) =>
  Object.fromEntries(
    Object.entries(results || {}).map(([key, result]) => [
      key,
      result?.conditionStatus === 'lost'
        ? { ...result, conditionStatus: 'wrong_location' }
        : result,
    ]),
  );
const isOwner = () =>
  ['BUSINESS_OWNER', 'OWNER', 'ADMIN'].includes(
    String(getCurrentUser()?.roleCode || getCurrentUser()?.role || '').toUpperCase(),
  );
export const isAuditTaskAssignedToUser = (task, user) => {
  const id = user?.userId ?? user?.id;
  return id != null && task.staffId != null && String(task.staffId) === String(id);
};

function saveServerData(tasks, reports) {
  const taskJson = JSON.stringify(tasks);
  const reportJson = JSON.stringify(reports);
  if (
    localStorage.getItem(cacheKey(AUDIT_TASKS_KEY)) === taskJson &&
    localStorage.getItem(cacheKey(AUDIT_REPORTS_KEY)) === reportJson
  ) {
    return;
  }
  localStorage.setItem(cacheKey(AUDIT_TASKS_KEY), taskJson);
  localStorage.setItem(cacheKey(AUDIT_REPORTS_KEY), reportJson);
  localStorage.setItem(AUDIT_TASKS_KEY, taskJson);
  localStorage.setItem(AUDIT_REPORTS_KEY, reportJson);
  window.dispatchEvent(new Event('stocktake-updated'));
  window.dispatchEvent(new CustomEvent('inventory-audit-changed'));
  window.dispatchEvent(
    new CustomEvent('pb_notification_updated', { detail: notificationService.getAll() }),
  );
}

// Helper: read storage safely
function readStorage(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export const inventoryAuditService = {
  // Get all stocktake tasks
  getTasks() {
    return readStorage(cacheKey(AUDIT_TASKS_KEY), readStorage(AUDIT_TASKS_KEY)).filter(
      (t) => isOwner() || isAuditTaskAssignedToUser(t, getCurrentUser()),
    );
  },

  async syncWithBackend() {
    const account = accountKey();
    if (!account) {
      return { tasks: [], reports: [] };
    }
    if (syncing?.account === account) {
      return syncing.promise;
    }
    const promise = (async () => {
      const revision = cacheRevision;
      const { data } = await axiosClient.get(URL);
      if (accountKey() !== account) {
        return { tasks: [], reports: [] };
      }
      if (cacheRevision !== revision) {
        return { tasks: this.getTasks(), reports: this.getReports() };
      }
      saveServerData(data.tasks, data.reports);
      return data;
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

  // Get task by ID
  getTaskById(id) {
    const tasks = this.getTasks();
    return tasks.find((t) => t.id === id) || null;
  },

  // Get all submitted reports
  getReports() {
    const ids = new Set(this.getTasks().map((t) => t.id));
    return readStorage(cacheKey(AUDIT_REPORTS_KEY), readStorage(AUDIT_REPORTS_KEY)).filter((r) =>
      ids.has(r.taskId),
    );
  },

  // Get report by Task ID
  getReportByTaskId(taskId) {
    const reports = this.getReports();
    return reports.find((r) => r.taskId === taskId) || null;
  },

  async getItemHistory(taskId, itemKey) {
    const { data } = await axiosClient.get(
      `${URL}/${encodeURIComponent(taskId)}/items/${encodeURIComponent(itemKey)}/history`,
    );
    return data;
  },

  // Create new task (Manager assigns to staff with multiple locations)
  async createTask(input) {
    const account = accountKey();
    const { data } = await axiosClient.post(URL, input);
    if (accountKey() === account) {
      cacheRevision++;
      saveServerData([data, ...this.getTasks().filter((t) => t.id !== data.id)], this.getReports());
    }
    return data;
  },

  // Update existing task
  async updateTask(taskId, updates) {
    const account = accountKey();
    const { data } = await axiosClient.patch(URL + '/' + encodeURIComponent(taskId), updates);
    if (accountKey() === account) {
      cacheRevision++;
      saveServerData(
        this.getTasks().map((t) => (t.id === taskId ? data : t)),
        this.getReports(),
      );
    }
    return data;
  },

  async requestDeadlineExtension(taskId, reason, draft = {}) {
    const account = accountKey();
    const { data } = await axiosClient.post(
      `${URL}/${encodeURIComponent(taskId)}/extension-request`,
      {
        reason: reason.trim(),
        draft: { ...draft, instrumentResults: normalizeInstrumentResults(draft.instrumentResults) },
      },
    );
    if (accountKey() === account) {
      cacheRevision++;
      saveServerData(
        this.getTasks().map((task) => (task.id === taskId ? data : task)),
        this.getReports(),
      );
    }
    return data;
  },

  async rejectDeadlineExtension(taskId) {
    const account = accountKey();
    const { data } = await axiosClient.post(
      `${URL}/${encodeURIComponent(taskId)}/extension-request/reject`,
    );
    if (accountKey() === account) {
      cacheRevision++;
      saveServerData(
        this.getTasks().map((task) => (task.id === taskId ? data.task : task)),
        [data.report, ...this.getReports().filter((report) => report.taskId !== taskId)],
      );
    }
    return data.task;
  },

  // Start task by staff
  async startTask(taskId) {
    const task = this.getTaskById(taskId);
    if (!task) {
      return;
    }
    if (task.status === 'pending') {
      await this.updateTask(taskId, { status: 'in_progress' });
    }
  },

  // Delete task (if pending or rejected)
  async deleteTask(taskId) {
    const account = accountKey();
    await axiosClient.delete(URL + '/' + encodeURIComponent(taskId));
    if (accountKey() === account) {
      cacheRevision++;
      saveServerData(
        this.getTasks().filter((t) => t.id !== taskId),
        this.getReports().filter((r) => r.taskId !== taskId),
      );
    }
  },

  // Staff submits audit report to Manager
  async submitReport({
    taskId,
    staffName,
    generalNote,
    instrumentResults,
    containerResults,
    locationSummaries,
  }) {
    const task = this.getTaskById(taskId);
    if (!task) {
      throw new Error('Không tìm thấy nhiệm vụ kiểm kê');
    }

    const currentUser = getCurrentUser();
    const submitter =
      staffName ||
      currentUser?.fullName ||
      currentUser?.username ||
      task.staffName ||
      'Nhân viên kiểm kho';

    // Analyze findings
    const damagedInstruments = [];
    const lostInstruments = [];
    const normalInstruments = [];
    const misplacedInstruments = [];
    const foundElsewhereInstruments = [];
    const normalizedInstrumentResults = normalizeInstrumentResults(instrumentResults);

    Object.entries(normalizedInstrumentResults).forEach(([instId, res]) => {
      const originalItem = (task.items || []).find(
        (it) => String(it.instrumentId || it.id) === String(instId),
      );
      const isNew =
        String(originalItem?.condition || '').toLowerCase() === 'new' ||
        String(originalItem?.condition || '')
          .toLowerCase()
          .includes('mới');
      const isMisplaced = res.conditionStatus === 'wrong_location';
      // Đàn cũ không có trường hợp bị hỏng
      const isDamaged = isNew && res.conditionStatus === 'damaged';
      const safeConditionStatus = isMisplaced ? 'wrong_location' : isDamaged ? 'damaged' : 'normal';

      const itemDetail = {
        instrumentId: instId,
        inventoryNumber: originalItem?.inventoryNumber || originalItem?.id || '',
        serialNumber: originalItem?.serialNumber || originalItem?.serial || '',
        name: originalItem?.name || originalItem?.modelName || 'Đàn piano',
        originalCondition: originalItem?.condition || 'New',
        originalStatus: originalItem?.status || 'Available',
        conditionStatus: safeConditionStatus,
        isNewDamaged: isDamaged && isNew,
        isLost: false,
        note: res.note || '',
        locationCode: originalItem?.locationCode || '',
        rawItem: originalItem,
      };

      if (isMisplaced && res.locationTrace?.enabled && res.locationTrace.outcome === 'found') {
        foundElsewhereInstruments.push(itemDetail);
      } else if (
        isMisplaced &&
        !(res.locationTrace?.enabled && res.locationTrace.outcome === 'pending')
      ) {
        misplacedInstruments.push(itemDetail);
      } else if (isDamaged) {
        damagedInstruments.push(itemDetail);
      } else {
        normalInstruments.push(itemDetail);
      }
    });

    const reportId = `RP-${taskId}-${Date.now().toString().slice(-4)}`;
    const report = {
      id: reportId,
      taskId: task.id,
      taskTitle: task.title,
      submittedBy: submitter,
      submittedAt: new Date().toISOString(),
      generalNote: (generalNote || '').trim(),
      instrumentResults: normalizedInstrumentResults,
      containerResults,
      locationSummaries,
      findings: {
        damagedCount: damagedInstruments.length,
        newDamagedCount: damagedInstruments.filter((d) => d.isNewDamaged).length,
        lostCount: lostInstruments.length,
        wrongLocationCount: misplacedInstruments.length,
        wrongLocationInstruments: misplacedInstruments,
        foundElsewhereCount: foundElsewhereInstruments.length,
        foundElsewhereInstruments,
        damagedInstruments,
        lostInstruments,
      },
    };

    const { data } = await axiosClient.post(
      URL + '/' + encodeURIComponent(taskId) + '/report',
      report,
    );
    cacheRevision++;
    if (syncing) {
      await syncing.promise;
    }
    await this.syncWithBackend();
    return data;
  },

  // Manager approves report -> Automatically updates DB for damaged new pianos & lost pianos
  async approveReport(taskId, managerNotes = '') {
    const task = this.getTaskById(taskId);
    if (!task) {
      throw new Error('Không tìm thấy nhiệm vụ kiểm kê');
    }

    const report = this.getReportByTaskId(taskId);
    if (!report) {
      throw new Error('Không tìm thấy báo cáo kiểm kê');
    }

    const currentUser = getCurrentUser();
    const managerName = currentUser?.fullName || currentUser?.username || 'Quản lý kho';

    const findings = report.findings || {};
    const damagedList = findings.damagedInstruments || [];
    const lostList = findings.lostInstruments || [];

    const updatedPianos = [];
    const updateErrors = [];
    const affectedIds = new Set(
      [...damagedList, ...lostList].map((item) => Number(item.instrumentId)),
    );
    const instrumentResult = await instrumentService
      .getAll({ page: 1, pageSize: 500 })
      .catch(() => ({ items: [] }));
    const instrumentsById = new Map(
      (instrumentResult?.items || instrumentResult || [])
        .filter((instrument) => affectedIds.has(Number(instrument.instrumentId)))
        .map((instrument) => [Number(instrument.instrumentId), instrument]),
    );

    // 1. Process damaged instruments:
    // If original condition was "New" (đàn mới), switch to "Used" (đàn cũ) and status "Chưa sửa chữa"
    for (const item of damagedList) {
      const instId = item.instrumentId;
      try {
        const currentInst = instrumentsById.get(Number(instId)) || item.rawItem;

        if (currentInst) {
          const isOrigNew =
            String(currentInst.condition || '').toLowerCase() === 'new' ||
            String(currentInst.condition || '')
              .toLowerCase()
              .includes('mới') ||
            item.isNewDamaged;

          const updatedCondition = isOrigNew ? 'Used' : currentInst.condition || 'Used';
          const updatedStatus = 'Chưa sửa chữa'; // hoặc 'Out-for-repair'

          const auditNote = `[Kiểm kho ${new Date().toLocaleDateString('vi-VN')}] Đàn mới bị hỏng khi kiểm kê: ${item.note || 'Hư hỏng vật lý'}`;
          const combinedNotes = currentInst.notes
            ? `${currentInst.notes}\n${auditNote}`
            : auditNote;

          const payload = {
            instrumentTypeId: currentInst.instrumentTypeId,
            modelId: currentInst.modelId,
            serialNumber: currentInst.serialNumber || '',
            color: currentInst.color || 'Black',
            size: currentInst.size || 'Standard',
            condition: updatedCondition,
            purchasePrice: currentInst.purchasePrice || 0,
            currentCostPrice: currentInst.currentCostPrice || 0,
            status: updatedStatus,
            locationId: currentInst.locationId,
            notes: combinedNotes,
          };

          await instrumentService.update(instId, payload);
          updatedPianos.push({
            id: instId,
            inventoryNumber: item.inventoryNumber,
            type: 'damaged',
            newCondition: 'Đàn cũ (Used)',
            newStatus: 'Chưa sửa chữa',
          });
        }
      } catch (err) {
        console.error(`Không thể cập nhật nhạc cụ hỏng ID ${instId}:`, err);
        updateErrors.push({ id: instId, error: err.message });
      }
    }

    // 2. Process lost instruments:
    // Switch status to "Bị mất"
    for (const item of lostList) {
      const instId = item.instrumentId;
      try {
        const currentInst = instrumentsById.get(Number(instId)) || item.rawItem;

        if (currentInst) {
          const updatedStatus = 'Bị mất';
          const auditNote = `[Kiểm kho ${new Date().toLocaleDateString('vi-VN')}] Báo mất khi kiểm kê: ${item.note || 'Không tìm thấy đàn tại vị trí'}`;
          const combinedNotes = currentInst.notes
            ? `${currentInst.notes}\n${auditNote}`
            : auditNote;

          const payload = {
            instrumentTypeId: currentInst.instrumentTypeId,
            modelId: currentInst.modelId,
            serialNumber: currentInst.serialNumber || '',
            color: currentInst.color || 'Black',
            size: currentInst.size || 'Standard',
            condition: currentInst.condition || 'Used',
            purchasePrice: currentInst.purchasePrice || 0,
            currentCostPrice: currentInst.currentCostPrice || 0,
            status: updatedStatus,
            locationId: currentInst.locationId,
            notes: combinedNotes,
          };

          await instrumentService.update(instId, payload);
          updatedPianos.push({
            id: instId,
            inventoryNumber: item.inventoryNumber,
            type: 'lost',
            newStatus: 'Bị mất',
          });
        }
      } catch (err) {
        console.error(`Không thể cập nhật nhạc cụ mất ID ${instId}:`, err);
        updateErrors.push({ id: instId, error: err.message });
      }
    }

    // Mark task as approved & completed
    const approvedTask = await this.updateTask(taskId, {
      status: 'approved',
      completedAt: new Date().toISOString(),
      approvedBy: managerName,
      approvedAt: new Date().toISOString(),
      managerNotes: managerNotes.trim(),
      appliedUpdates: updatedPianos,
    });

    // Reload stock views only after the server has committed the approved counts.
    localStorage.setItem('pb_inventory_stock_revision', `${taskId}:${Date.now()}`);
    window.dispatchEvent(new Event('inventory-stock-updated'));

    return {
      success: true,
      updatedPianos,
      updateErrors,
      stockChanges: approvedTask.stockChanges || [],
    };
  },

  // Manager requests recheck / rejects report
  async rejectReport(taskId, reason = '', deadline) {
    const currentUser = getCurrentUser();
    const managerName = currentUser?.fullName || currentUser?.username || 'Quản lý kho';

    await this.updateTask(taskId, {
      status: 'rejected',
      deadline,
      rejectedAt: new Date().toISOString(),
      rejectedBy: managerName,
      rejectionReason: (reason || '').trim() || 'Quản lý yêu cầu kiểm tra lại số liệu.',
    });
  },
};

export default inventoryAuditService;
