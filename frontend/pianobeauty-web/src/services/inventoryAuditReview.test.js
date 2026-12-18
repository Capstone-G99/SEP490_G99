import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuditItemResult,
  getAuditLocation,
  getReportVersions,
  getItemAuditHistory,
  getTaskAuditHistory,
} from './inventoryAuditReview.js';

test('review resolves accessory IDs, preserves zero quantities and does not invent inspection results', () => {
  const item = { type: 'ACCESSORY', accessoryId: 7, id: 'ACC-7', expectedQuantity: 0 };
  assert.deepEqual(
    getAuditItemResult(item, {
      containerResults: { 7: { actualQuantity: 0, status: 'good', note: 'Đủ' } },
    }),
    { expected: 0, actual: 0, status: 'good', note: 'Đủ' },
  );
  const piano = { type: 'INSTRUMENT', instrumentId: 1 };
  assert.equal(getAuditItemResult(piano).actual, null);
  assert.equal(getAuditItemResult(piano).status, '');
  assert.equal(
    getAuditItemResult(piano, { instrumentResults: { 1: { conditionStatus: 'lost' } } }).actual,
    0,
  );
  assert.equal(
    getAuditItemResult(piano, { instrumentResults: { 1: { conditionStatus: 'normal' } } }).actual,
    1,
  );
});

test('location uses zone names and snapshot aisle instead of displaying the location code', () => {
  const result = getAuditLocation(
    { locationId: 3, type: 'INSTRUMENT', zone: 'NEW', aisle: 'Dãy 1' },
    [{ locationId: 3, rack: 'Ô 2' }],
    [{ locationId: 3, zone: 'USED', aisle: 'Dãy 9', rack: 'Ô 5' }],
  );
  assert.deepEqual(result, { name: 'Khu vực Đàn Mới', detail: 'Dãy 1 · Ô 2' });
});

test('historical reports use their original quantities and do not mix item types sharing numeric IDs', () => {
  const item = { type: 'ACCESSORY', accessoryId: 7, expectedQuantity: 10 };
  const old = {
    id: 'old',
    taskId: 'task',
    submittedAt: '2026-10-29T10:00:00Z',
    items: [{ ...item, expectedQuantity: 8 }],
    containerResults: { 7: { status: 'shortage', actualQuantity: 6 } },
  };
  const latest = {
    id: 'new',
    taskId: 'task',
    submittedAt: '2026-10-30T10:00:00Z',
    items: [item],
    containerResults: { 7: { status: 'good', actualQuantity: 10 } },
    previousReports: [old],
  };
  assert.deepEqual(
    getReportVersions(latest).map((report) => report.id),
    ['new', 'old'],
  );
  const entries = getItemAuditHistory(item, [], [latest]);
  assert.deepEqual(
    entries.map((entry) => [entry.expected, entry.actual]),
    [
      [10, 10],
      [8, 6],
    ],
  );
  assert.equal(
    getItemAuditHistory({ type: 'INSTRUMENT', instrumentId: 7 }, [], [latest]).length,
    0,
  );
});

test('task timeline keeps recheck reasons and adds available legacy milestones without duplicates', () => {
  const report = { id: 'RP', submittedAt: '2026-10-30T10:00:00Z' };
  const history = getTaskAuditHistory(
    {
      createdAt: '2026-10-29T10:00:00Z',
      status: 'rejected',
      rejectionReason: 'Kiểm lại',
      history: [{ id: 'submitted', action: 'submitted', reportId: 'RP', at: report.submittedAt }],
    },
    report,
  );
  assert.equal(history.filter((event) => event.action === 'submitted').length, 1);
  assert.equal(history.find((event) => event.action === 'rejected').note, 'Kiểm lại');
  assert.equal(history.find((event) => event.action === 'assigned').id, 'legacy-assigned');
});
