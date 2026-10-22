import instrumentService from './instrumentService';
import { warehouseLocationService } from './masterDataService';
import sparePartService from './sparePartService';
import userService from './userService';
import { getCurrentUser } from './authStorage';

export const AUDIT_TASKS_KEY = 'pb_inventory_audit_tasks_v2';
export const AUDIT_REPORTS_KEY = 'pb_inventory_audit_reports_v2';

// Helper: read storage safely
function readStorage(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

// Helper: write storage safely and notify listeners
function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event('stocktake-updated'));
    window.dispatchEvent(new CustomEvent('inventory-audit-changed', { detail: { key } }));
  } catch (e) {
    console.error('Lỗi khi ghi dữ liệu kiểm kho vào storage:', e);
  }
}

// Migrate legacy tasks from older keys if any
function migrateLegacyTasksIfNeeded() {
  const current = readStorage(AUDIT_TASKS_KEY, []);
  if (current.length > 0) return current;

  // Try reading older stocktakeTasks
  const legacy = readStorage('stocktakeTasks', []);
  if (legacy.length > 0) {
    const migrated = legacy.map((t) => ({
      ...t,
      status: t.status === 'completed' ? 'approved' : t.status,
      locations: t.locations || [
        {
          locationId: t.shelf || t.location || 'LOC-01',
          locationCode: t.shelf || t.location || 'Kệ A-01',
          locationName: `${t.location || 'Kho A'} - ${t.shelf || 'Kệ A-01'}`,
          locationType: 'INSTRUMENT',
        },
      ],
    }));
    writeStorage(AUDIT_TASKS_KEY, migrated);
    return migrated;
  }

  return [];
}

export const inventoryAuditService = {
  // Get all stocktake tasks
  getTasks() {
    return migrateLegacyTasksIfNeeded();
  },

  // Get task by ID
  getTaskById(id) {
    const tasks = this.getTasks();
    return tasks.find((t) => t.id === id) || null;
  },

  // Get all submitted reports
  getReports() {
    return readStorage(AUDIT_REPORTS_KEY, []);
  },

  // Get report by Task ID
  getReportByTaskId(taskId) {
    const reports = this.getReports();
    return reports.find((r) => r.taskId === taskId) || null;
  },

  // Create new task (Manager assigns to staff with multiple locations)
  createTask({ title, staffId, staffName, deadline, note, selectedLocations, items }) {
    const currentUser = getCurrentUser();
    const tasks = this.getTasks();

    const timestamp = Date.now();
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const taskId = `KK-${dateStr}-${rand}`;

    const newTask = {
      id: taskId,
      title: title?.trim() || `Kiểm kê kho hàng ${new Date().toLocaleDateString('vi-VN')}`,
      staffId,
      staffName,
      createdById: currentUser?.userId || null,
      createdByName: currentUser?.fullName || currentUser?.username || 'Quản lý kho',
      deadline: deadline || new Date().toISOString().slice(0, 10),
      note: (note || '').trim(),
      status: 'pending', // 'pending' | 'in_progress' | 'submitted' | 'approved' | 'rejected'
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      locations: selectedLocations || [],
      locationCount: (selectedLocations || []).length,
      items: items || [],
      itemCount: (items || []).length,
    };

    const nextTasks = [newTask, ...tasks];
    writeStorage(AUDIT_TASKS_KEY, nextTasks);
    return newTask;
  },

  // Update existing task
  updateTask(taskId, updates) {
    const tasks = this.getTasks();
    const nextTasks = tasks.map((t) => {
      if (t.id === taskId) {
        return {
          ...t,
          ...updates,
          updatedAt: new Date().toISOString(),
        };
      }
      return t;
    });
    writeStorage(AUDIT_TASKS_KEY, nextTasks);
  },

  // Start task by staff
  startTask(taskId) {
    const task = this.getTaskById(taskId);
    if (!task) return;
    if (task.status === 'pending') {
      this.updateTask(taskId, { status: 'in_progress' });
    }
  },

  // Delete task (if pending or rejected)
  deleteTask(taskId) {
    const tasks = this.getTasks();
    const nextTasks = tasks.filter((t) => t.id !== taskId);
    writeStorage(AUDIT_TASKS_KEY, nextTasks);

    const reports = this.getReports();
    const nextReports = reports.filter((r) => r.taskId !== taskId);
    writeStorage(AUDIT_REPORTS_KEY, nextReports);
  },

  // Staff submits audit report to Manager
  submitReport({ taskId, staffName, generalNote, instrumentResults, containerResults, locationSummaries }) {
    const task = this.getTaskById(taskId);
    if (!task) throw new Error('Không tìm thấy nhiệm vụ kiểm kê');

    const currentUser = getCurrentUser();
    const submitter = staffName || currentUser?.fullName || currentUser?.username || task.staffName || 'Nhân viên kiểm kho';

    // Analyze findings
    const damagedInstruments = [];
    const lostInstruments = [];
    const normalInstruments = [];

    Object.entries(instrumentResults || {}).forEach(([instId, res]) => {
      const originalItem = (task.items || []).find((it) => String(it.instrumentId || it.id) === String(instId));
      const isNew = String(originalItem?.condition || '').toLowerCase() === 'new' || 
                    String(originalItem?.condition || '').toLowerCase().includes('mới');
      const isLost = res.conditionStatus === 'lost';
      // Đàn cũ không có trường hợp bị hỏng
      const isDamaged = !isLost && isNew && res.conditionStatus === 'damaged';
      const safeConditionStatus = isLost ? 'lost' : (isDamaged ? 'damaged' : 'normal');

      const itemDetail = {
        instrumentId: instId,
        inventoryNumber: originalItem?.inventoryNumber || originalItem?.id || '',
        serialNumber: originalItem?.serialNumber || originalItem?.serial || '',
        name: originalItem?.name || originalItem?.modelName || 'Đàn piano',
        originalCondition: originalItem?.condition || 'New',
        originalStatus: originalItem?.status || 'Available',
        conditionStatus: safeConditionStatus,
        isNewDamaged: isDamaged && isNew,
        isLost,
        note: res.note || '',
        locationCode: originalItem?.locationCode || '',
        rawItem: originalItem,
      };

      if (isLost) {
        lostInstruments.push(itemDetail);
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
      instrumentResults,
      containerResults,
      locationSummaries,
      findings: {
        damagedCount: damagedInstruments.length,
        newDamagedCount: damagedInstruments.filter((d) => d.isNewDamaged).length,
        lostCount: lostInstruments.length,
        damagedInstruments,
        lostInstruments,
      },
    };

    // Save report
    const reports = this.getReports();
    const nextReports = [report, ...reports.filter((r) => r.taskId !== taskId)];
    writeStorage(AUDIT_REPORTS_KEY, nextReports);

    // Update task status to 'submitted'
    this.updateTask(taskId, {
      status: 'submitted',
      submittedAt: new Date().toISOString(),
      reportId,
      findingsSummary: {
        damagedCount: damagedInstruments.length,
        newDamagedCount: damagedInstruments.filter((d) => d.isNewDamaged).length,
        lostCount: lostInstruments.length,
      },
    });

    return report;
  },

  // Manager approves report -> Automatically updates DB for damaged new pianos & lost pianos
  async approveReport(taskId, managerNotes = '') {
    const task = this.getTaskById(taskId);
    if (!task) throw new Error('Không tìm thấy nhiệm vụ kiểm kê');

    const report = this.getReportByTaskId(taskId);
    if (!report) throw new Error('Không tìm thấy báo cáo kiểm kê');

    const currentUser = getCurrentUser();
    const managerName = currentUser?.fullName || currentUser?.username || 'Quản lý kho';

    const findings = report.findings || {};
    const damagedList = findings.damagedInstruments || [];
    const lostList = findings.lostInstruments || [];

    const updatedPianos = [];
    const updateErrors = [];

    // 1. Process damaged instruments:
    // If original condition was "New" (đàn mới), switch to "Used" (đàn cũ) and status "Chưa sửa chữa"
    for (const item of damagedList) {
      const instId = item.instrumentId;
      try {
        // Fetch current instrument from API or use snapshot
        let currentInst = null;
        try {
          currentInst = await instrumentService.getById(instId);
        } catch {
          currentInst = item.rawItem;
        }

        if (currentInst) {
          const isOrigNew = String(currentInst.condition || '').toLowerCase() === 'new' ||
                            String(currentInst.condition || '').toLowerCase().includes('mới') ||
                            item.isNewDamaged;

          const updatedCondition = isOrigNew ? 'Used' : (currentInst.condition || 'Used');
          const updatedStatus = 'Chưa sửa chữa'; // hoặc 'Out-for-repair'

          const auditNote = `[Kiểm kho ${new Date().toLocaleDateString('vi-VN')}] Đàn mới bị hỏng khi kiểm kê: ${item.note || 'Hư hỏng vật lý'}`;
          const combinedNotes = currentInst.notes ? `${currentInst.notes}\n${auditNote}` : auditNote;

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
        let currentInst = null;
        try {
          currentInst = await instrumentService.getById(instId);
        } catch {
          currentInst = item.rawItem;
        }

        if (currentInst) {
          const updatedStatus = 'Bị mất';
          const auditNote = `[Kiểm kho ${new Date().toLocaleDateString('vi-VN')}] Báo mất khi kiểm kê: ${item.note || 'Không tìm thấy đàn tại vị trí'}`;
          const combinedNotes = currentInst.notes ? `${currentInst.notes}\n${auditNote}` : auditNote;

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
    this.updateTask(taskId, {
      status: 'approved',
      completedAt: new Date().toISOString(),
      approvedBy: managerName,
      approvedAt: new Date().toISOString(),
      managerNotes: managerNotes.trim(),
      appliedUpdates: updatedPianos,
    });

    return {
      success: true,
      updatedPianos,
      updateErrors,
    };
  },

  // Manager requests recheck / rejects report
  rejectReport(taskId, reason = '') {
    const currentUser = getCurrentUser();
    const managerName = currentUser?.fullName || currentUser?.username || 'Quản lý kho';

    this.updateTask(taskId, {
      status: 'rejected',
      rejectedAt: new Date().toISOString(),
      rejectedBy: managerName,
      rejectionReason: (reason || '').trim() || 'Quản lý yêu cầu kiểm tra lại số liệu.',
    });
  },
};

export default inventoryAuditService;

