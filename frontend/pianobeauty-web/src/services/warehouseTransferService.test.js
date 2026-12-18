import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { notificationKey } from './notificationRules.js';
const source = fs
  .readFileSync(new URL('./warehouseTransferService.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace(/export const /g, 'const ')
  .replace('export default warehouseTransferService;', 'warehouseTransferService;');
const ns = fs
  .readFileSync(new URL('./notificationService.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export const notificationService', 'const notificationService');
const owner = { id: 1, role: 'BUSINESS_OWNER' },
  staff = { id: 7, role: 'WAREHOUSE_STAFF', username: 'staff7' },
  other = { id: 8, role: 'WAREHOUSE_STAFF' };
function server() {
  const tasks = [],
    calls = [];
  return {
    tasks,
    calls,
    client(user) {
      return {
        async get() {
          return {
            data: structuredClone(
              tasks.filter((t) => user.role === 'BUSINESS_OWNER' || t.assignedStaffId === user.id),
            ),
          };
        },
        async post(url, input) {
          calls.push(url);
          if (url.endsWith('/complete')) {
            const t = tasks.find((t) => url.includes(t.taskId));
            if (t.assignedStaffId !== user.id) throw Error('Forbidden');
            t.status = 'Completed';
            return { data: structuredClone(t) };
          }
          if (user.role !== 'BUSINESS_OWNER') throw Error('Forbidden');
          if (url.endsWith('/cancel')) {
            const t = tasks.find((t) => url.includes(t.taskId));
            t.status = 'Cancelled';
            t.cancelledAt = new Date().toISOString();
            return { data: structuredClone(t) };
          }
          const t = {
            ...input,
            taskId: 'SERVER-TASK',
            status: 'Pending',
            serverBacked: true,
            assignedAt: new Date().toISOString(),
          };
          tasks.push(t);
          return { data: structuredClone(t) };
        },
      };
    },
  };
}
function browser(api, user) {
  const storage = new Map(),
    events = [];
  const c = {
    getCurrentUser: () => user,
    axiosClient: api.client(user),
    console,
    notificationKey,
    localStorage: { getItem: (k) => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
    window: { dispatchEvent: (e) => events.push(e.type) },
    Event: class {
      constructor(type) {
        this.type = type;
      }
    },
    CustomEvent: class {
      constructor(type, options) {
        this.type = type;
        this.detail = options.detail;
      }
    },
  };
  vm.createContext(c);
  c.notificationService = vm.runInContext(ns + ';notificationService;', c);
  c.notificationService.getAll();
  return {
    service: vm.runInContext(source, c),
    storage,
    events,
    notifications: () => c.notificationService.getAll(),
  };
}
const assignment = {
  instrumentId: 20,
  assignedStaffId: 7,
  assignedStaffUsername: 'staff7',
  toLocationId: 21,
};
test('separate Owner/Staff browsers receive the shared task and only the assigned staff gets notification', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff),
    c = browser(api, other);
  await a.service.createTask(assignment);
  assert.equal(b.service.getAll().length, 0);
  await b.service.syncWithBackend();
  await c.service.syncWithBackend();
  assert.equal(b.service.getAll().length, 1);
  assert.equal(c.service.getAll().length, 0);
  assert.equal(b.notifications().filter((n) => n.type === 'TRANSFER_TASK_ASSIGNED').length, 1);
  assert.equal(c.notifications().filter((n) => n.type === 'TRANSFER_TASK_ASSIGNED').length, 0);
  assert.ok(b.events.includes('pb_notification_updated'));
});
test('owner migrates a legacy pending task and staff receives it with empty local storage', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff);
  a.storage.set(
    'pb_warehouse_transfer_tasks',
    JSON.stringify([{ ...assignment, taskId: 'LOCAL', status: 'Pending' }]),
  );
  await a.service.syncWithBackend();
  await b.service.syncWithBackend();
  assert.equal(b.service.getAll()[0].taskId, 'SERVER-TASK');
  assert.equal(a.service.getAll()[0].serverBacked, true);
  await a.service.syncWithBackend();
  assert.equal(api.tasks.length, 1);
});
test('staff confirms through task API and owner sees completed state after sync', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff);
  await a.service.createTask(assignment);
  await b.service.syncWithBackend();
  await b.service.completeTask('SERVER-TASK', staff, 'Done');
  await a.service.syncWithBackend();
  assert.equal(a.service.getAll()[0].status, 'Completed');
  assert.ok(api.calls.includes('/api/v1/warehouse-transfer-tasks/SERVER-TASK/complete'));
  assert.equal(a.notifications().filter((n) => n.type === 'TRANSFER_TASK_COMPLETED').length, 1);
});
test('failed backend assignment creates no local task or notification', async () => {
  const api = server(),
    b = browser(api, staff);
  await assert.rejects(b.service.createTask(assignment), /Forbidden/);
  assert.equal(b.service.getAll().length, 0);
  assert.equal(b.notifications().filter((n) => n.type === 'TRANSFER_TASK_ASSIGNED').length, 0);
});

test('cancellation notifies the assignee in another browser exactly once', async () => {
  const api = server(),
    a = browser(api, owner),
    b = browser(api, staff),
    c = browser(api, other);
  await a.service.createTask(assignment);
  await b.service.syncWithBackend();
  await a.service.cancelTaskForInstrument(20);
  await b.service.syncWithBackend();
  await c.service.syncWithBackend();
  assert.equal(b.service.getAll()[0].status, 'Cancelled');
  const cancelled = b.notifications().filter((n) => n.type === 'TRANSFER_TASK_CANCELLED');
  assert.equal(cancelled.length, 1);
  assert.equal(cancelled[0].targetUserId, 7);
  assert.equal(cancelled[0].isRead, false);
  assert.equal(cancelled[0].data.taskId, 'SERVER-TASK');
  assert.equal(c.notifications().filter((n) => n.type === 'TRANSFER_TASK_CANCELLED').length, 0);
  await b.service.syncWithBackend();
  assert.equal(b.notifications().filter((n) => n.type === 'TRANSFER_TASK_CANCELLED').length, 1);
});

test('staff logging in after cancellation still receives the cancellation notification', async () => {
  const api = server(),
    a = browser(api, owner);
  await a.service.createTask(assignment);
  await a.service.cancelTaskForInstrument(20);
  const freshStaff = browser(api, staff);
  await freshStaff.service.syncWithBackend();
  assert.equal(
    freshStaff.notifications().filter((n) => n.type === 'TRANSFER_TASK_CANCELLED').length,
    1,
  );
});
