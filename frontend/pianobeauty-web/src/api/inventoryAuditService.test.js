import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { notificationKey } from '../services/notificationRules.js';

const serviceSource = fs
  .readFileSync(new URL('./inventoryAuditService.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace(/export const /g, 'const ')
  .replace('export default inventoryAuditService;', 'inventoryAuditService;');
const notificationSource = fs
  .readFileSync(new URL('../services/notificationService.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export const notificationService', 'const notificationService');
const owner = { userId: 1, role: 'BUSINESS_OWNER' };
const staff = { userId: 7, role: 'WAREHOUSE_STAFF', fullName: 'Staff' };
const other = { userId: 8, role: 'WAREHOUSE_STAFF', fullName: 'Staff' };
const key = 'pb_inventory_audit_tasks_v2';
const assignment = {
  title: 'Kiểm kê A1',
  staffId: 7,
  deadline: '2026-10-30',
  selectedLocations: [{ locationId: 21 }],
  items: [],
};

function server() {
  const tasks = [],
    reports = [];
  let sequence = 0;
  return {
    tasks,
    reports,
    client(getUser) {
      return {
        async get() {
          const user = getUser();
          const visible = tasks.filter(
            (t) => user.role === 'BUSINESS_OWNER' || String(t.staffId) === String(user.userId),
          );
          return {
            data: structuredClone({
              tasks: visible,
              reports: reports.filter((r) => visible.some((t) => t.id === r.taskId)),
            }),
          };
        },
        async post(url, input) {
          const user = getUser();
          if (url.endsWith('/report')) {
            const task = tasks.find((t) => url.includes(t.id));
            if (task.staffId !== user.userId) throw Error('Forbidden');
            const report = { ...input, id: 'RP-' + ++sequence };
            const index = reports.findIndex((r) => r.taskId === task.id);
            if (index >= 0) reports.splice(index, 1);
            reports.push(report);
            Object.assign(task, {
              status: 'submitted',
              reportId: report.id,
              submittedAt: new Date().toISOString(),
            });
            return { data: structuredClone(report) };
          }
          if (user.role !== 'BUSINESS_OWNER') throw Error('Forbidden');
          if (url.endsWith('/import')) {
            for (const task of input.tasks) {
              if (tasks.some((t) => t.id === task.id)) continue;
              tasks.push({ ...task, serverBacked: true });
              reports.push(...input.reports.filter((r) => r.taskId === task.id));
            }
            return { data: {} };
          }
          const task = {
            ...input,
            id: 'KK-' + ++sequence,
            locations: input.selectedLocations,
            locationCount: input.selectedLocations.length,
            staffName: 'Staff',
            createdById: 1,
            status: 'pending',
            serverBacked: true,
            createdAt: new Date().toISOString(),
          };
          tasks.push(task);
          return { data: structuredClone(task) };
        },
        async patch(url, changes) {
          const task = tasks.find((t) => url.endsWith(t.id));
          if (getUser().role !== 'BUSINESS_OWNER' && task.staffId !== getUser().userId)
            throw Error('Forbidden');
          Object.assign(task, changes, { updatedAt: new Date().toISOString() });
          return { data: structuredClone(task) };
        },
        async delete(url) {
          tasks.splice(
            tasks.findIndex((t) => url.endsWith(t.id)),
            1,
          );
          return { data: {} };
        },
      };
    },
  };
}

function browser(api, initialUser, storage = new Map()) {
  let user = initialUser;
  const events = [];
  const context = vm.createContext({
    console,
    notificationKey,
    getCurrentUser: () => user,
    axiosClient: api.client(() => user),
    instrumentService: {},
    localStorage: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
    window: { dispatchEvent: (event) => events.push(event.type) },
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        this.detail = options?.detail;
      }
    },
  });
  context.notificationService = vm.runInContext(
    notificationSource + ';notificationService;',
    context,
  );
  return {
    storage,
    events,
    context,
    service: vm.runInContext(serviceSource, context),
    notifications: () => context.notificationService.getAll(),
    setUser: (next) => {
      user = next;
    },
  };
}

test('extension request saves draft and rejection synchronizes the automatic report to both accounts', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff);
  const task = await a.service.createTask(assignment);
  await b.service.syncWithBackend();
  const draft = {
    instrumentResults: { 20: { conditionStatus: 'normal', note: 'Đã kiểm' } },
    generalNote: 'Còn các mục khác',
  };
  b.context.axiosClient.post = async (url, payload) => {
    assert.equal(url, `/api/v1/inventory-audit-tasks/${task.id}/extension-request`);
    assert.equal(payload.reason, 'Cần thêm thời gian');
    assert.equal(payload.draft.instrumentResults[20].conditionStatus, 'normal');
    api.tasks[0].extensionRequest = {
      id: 'request-1',
      status: 'pending',
      reason: payload.reason,
      draft: payload.draft,
      requestedBy: 'Staff',
      requestedAt: new Date().toISOString(),
    };
    return { data: structuredClone(api.tasks[0]) };
  };
  await b.service.requestDeadlineExtension(task.id, '  Cần thêm thời gian  ', draft);
  assert.equal(b.service.getTasks()[0].extensionRequest.status, 'pending');
  await a.service.syncWithBackend();
  assert.equal(
    a.notifications().filter((n) => n.type === 'INVENTORY_TASK_EXTENSION_REQUESTED').length,
    1,
  );
  a.context.axiosClient.post = async (url) => {
    assert.equal(url, `/api/v1/inventory-audit-tasks/${task.id}/extension-request/reject`);
    Object.assign(api.tasks[0], { status: 'submitted', reportId: 'RP-EXTENSION' });
    Object.assign(api.tasks[0].extensionRequest, {
      status: 'rejected',
      resolvedAt: new Date().toISOString(),
    });
    const report = { ...draft, id: 'RP-EXTENSION', taskId: task.id, isPartial: true };
    api.reports.push(report);
    return { data: structuredClone({ task: api.tasks[0], report }) };
  };
  await a.service.rejectDeadlineExtension(task.id);
  assert.equal(a.service.getTasks()[0].status, 'submitted');
  assert.equal(a.service.getReports()[0].instrumentResults[20].note, 'Đã kiểm');
  await b.service.syncWithBackend();
  assert.equal(b.service.getTasks()[0].extensionRequest.status, 'rejected');
  assert.equal(b.service.getReports()[0].isPartial, true);
  assert.equal(
    b.notifications().filter((n) => n.type === 'INVENTORY_TASK_EXTENSION_REJECTED').length,
    1,
  );
});

test('new reports record wrong piano locations separately and normalize old draft lost selections', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff);
  const task = await a.service.createTask({
    ...assignment,
    items: [{ type: 'INSTRUMENT', instrumentId: 20, condition: 'Used' }],
  });
  await b.service.syncWithBackend();
  const report = await b.service.submitReport({
    taskId: task.id,
    instrumentResults: { 20: { conditionStatus: 'lost', note: 'Ở vị trí khác' } },
    containerResults: {},
  });
  assert.equal(report.instrumentResults[20].conditionStatus, 'wrong_location');
  assert.equal(report.findings.wrongLocationCount, 1);
  assert.equal(report.findings.lostCount, 0);
  assert.equal(report.findings.lostInstruments.length, 0);
  await a.service.syncWithBackend();
  await a.service.approveReport(task.id);
  assert.equal(a.service.getTaskById(task.id).status, 'approved');
});

test('assignment reaches assigned staff in a separate empty browser with exactly one notification', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff),
    c = browser(api, other);
  const task = await a.service.createTask(assignment);
  assert.equal(b.service.getTasks().length, 0);
  await b.service.syncWithBackend();
  await c.service.syncWithBackend();
  assert.equal(b.service.getTasks()[0].id, task.id);
  assert.equal(c.service.getTasks().length, 0);
  assert.equal(b.notifications().filter((n) => n.type === 'INVENTORY_TASK_ASSIGNED').length, 1);
  assert.equal(c.notifications().filter((n) => n.type === 'INVENTORY_TASK_ASSIGNED').length, 0);
  assert.ok(b.events.includes('stocktake-updated'));
  b.context.notificationService.markAsRead('notif_audit_assigned_' + task.id);
  await b.service.syncWithBackend();
  assert.equal(b.notifications().filter((n) => n.type === 'INVENTORY_TASK_ASSIGNED').length, 1);
  assert.equal(b.notifications().find((n) => n.type === 'INVENTORY_TASK_ASSIGNED').isRead, true);
});

test('database reset clears cached tasks and reports without reimporting legacy data', async () => {
  const api = server(),
    storage = new Map(),
    a = browser(api, owner, storage);
  const oldTask = { ...assignment, id: 'KK-LEGACY', createdById: 1, status: 'pending' };
  storage.set(key, JSON.stringify([oldTask]));
  storage.set(key + ':1', JSON.stringify([{ ...oldTask, serverBacked: true }]));
  storage.set('pb_inventory_audit_pending_migration', JSON.stringify([oldTask]));
  storage.set(
    'pb_inventory_audit_reports_v2',
    JSON.stringify([{ id: 'RP-OLD', taskId: oldTask.id }]),
  );
  let imports = 0;
  const originalPost = a.context.axiosClient.post;
  a.context.axiosClient.post = (...args) => {
    imports++;
    return originalPost(...args);
  };
  await a.service.syncWithBackend();
  assert.equal(imports, 0);
  assert.equal(api.tasks.length, 0);
  assert.equal(a.service.getTasks().length, 0);
  assert.equal(a.service.getReports().length, 0);
  await a.service.syncWithBackend();
  assert.equal(a.service.getTasks().length, 0);
});

test('matching names never expose another Staff task or report from the shared cache', () => {
  const b = browser(server(), other);
  b.storage.set(key, JSON.stringify([{ id: 'PRIVATE', staffId: 7, staffName: 'Staff' }]));
  b.storage.set('pb_inventory_audit_reports_v2', JSON.stringify([{ taskId: 'PRIVATE' }]));
  assert.equal(b.service.getTasks().length, 0);
  assert.equal(b.service.getReports().length, 0);
});

test('submitted reports, recheck requests, and approvals synchronize between browsers', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff);
  const task = await a.service.createTask(assignment);
  await b.service.syncWithBackend();
  await b.service.startTask(task.id);
  await b.service.submitReport({ taskId: task.id, instrumentResults: {}, containerResults: {} });
  await a.service.syncWithBackend();
  assert.equal(a.service.getReports().length, 1);
  assert.equal(a.notifications().filter((n) => n.type === 'INVENTORY_TASK_SUBMITTED').length, 1);
  const recheckDeadline = new Date(Date.now() + 3600000).toISOString();
  await a.service.rejectReport(task.id, 'Kiểm lại', recheckDeadline);
  await b.service.syncWithBackend();
  assert.equal(b.service.getTaskById(task.id).status, 'rejected');
  assert.equal(b.service.getTaskById(task.id).deadline, recheckDeadline);
  assert.equal(b.notifications().filter((n) => n.type === 'INVENTORY_TASK_REJECTED').length, 1);
  await b.service.submitReport({ taskId: task.id, instrumentResults: {}, containerResults: {} });
  await a.service.syncWithBackend();
  await a.service.approveReport(task.id);
  await b.service.syncWithBackend();
  assert.equal(b.service.getTaskById(task.id).status, 'approved');
  assert.equal(b.notifications().filter((n) => n.type === 'INVENTORY_TASK_APPROVED').length, 1);
});

test('a failed server assignment never publishes a local task or notification', async () => {
  const b = browser(server(), staff);
  await assert.rejects(b.service.createTask(assignment), /Forbidden/);
  assert.equal(b.service.getTasks().length, 0);
  assert.equal(b.notifications().filter((n) => n.type === 'INVENTORY_TASK_ASSIGNED').length, 0);
});

test('a response for the previous login cannot overwrite the new account cache', async () => {
  const api = server(),
    b = browser(api, staff);
  let release;
  b.context.axiosClient.get = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  const pending = b.service.syncWithBackend();
  b.setUser(other);
  release({ data: { tasks: [{ id: 'PRIVATE', staffId: 7 }], reports: [] } });
  await pending;
  assert.equal(b.storage.has(key), false);
});

test('a poll started before assignment cannot erase the newly created task', async () => {
  const a = browser(server(), owner);
  let release;
  a.context.axiosClient.get = () =>
    new Promise((resolve) => {
      release = resolve;
    });
  const pending = a.service.syncWithBackend();
  const task = await a.service.createTask(assignment);
  release({ data: { tasks: [], reports: [] } });
  await pending;
  assert.equal(a.service.getTasks()[0].id, task.id);
});

test('Owner and Staff tabs sharing storage keep separate task lists', async () => {
  const api = server(),
    storage = new Map(),
    a = browser(api, owner, storage),
    b = browser(api, staff, storage);
  await a.service.createTask(assignment);
  await a.service.createTask({ ...assignment, staffId: 8 });
  await b.service.syncWithBackend();
  assert.equal(a.service.getTasks().length, 2);
  assert.equal(b.service.getTasks().length, 1);
});

test('Owner and Staff both show empty server after reset despite old shared cache', async () => {
  const api = server(),
    storage = new Map(),
    b = browser(api, staff, storage);
  storage.set(
    key,
    JSON.stringify([{ ...assignment, id: 'KK-OLD', createdById: 1, status: 'pending' }]),
  );
  await b.service.syncWithBackend();
  const a = browser(api, owner, storage);
  await a.service.syncWithBackend();
  assert.equal(a.service.getTasks().length, 0);
  assert.equal(b.service.getTasks().length, 0);
  assert.equal(api.tasks.length, 0);
});
