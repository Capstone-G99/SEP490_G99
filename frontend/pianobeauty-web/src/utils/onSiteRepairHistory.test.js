import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onSiteRepairRequests, onSiteRepairTasks } from './onSiteRepairHistory.js';

test('includes archived requests and the current request in order', () => {
  const history = [{ issueDescription: 'Yêu cầu cũ', status: 'Approved' }];
  const requests = onSiteRepairRequests({
    onSiteRepairHistory: history,
    onSiteRepair: '{"issueDescription":"Yêu cầu mới","status":"Assigned"}',
  });
  assert.deepEqual(
    requests.map((request) => request.issueDescription),
    ['Yêu cầu cũ', 'Yêu cầu mới'],
  );
  assert.equal(history.length, 1);
});

test('keeps archived requests when the current request is invalid or absent', () => {
  const history = [{ status: 'Approved' }];
  assert.deepEqual(
    onSiteRepairRequests({ onSiteRepairHistory: history, onSiteRepair: '{' }),
    history,
  );
  assert.deepEqual(onSiteRepairRequests({}), []);
});

test('creates separately selectable current and historical technician tasks', () => {
  const tasks = onSiteRepairTasks({
    dispatchOrderId: 40,
    items: [{ instrumentId: 1 }, { instrumentId: 2 }],
    onSiteRepair: JSON.stringify({ status: 'Assigned', instrumentIds: [2] }),
    onSiteRepairHistory: [{ status: 'Approved', instrumentIds: [1] }],
  });
  assert.deepEqual(
    tasks.map((task) => task.onSiteTaskKey),
    ['40:current', '40:history-0'],
  );
  assert.deepEqual(
    tasks.map((task) => task.items[0].instrumentId),
    [2, 1],
  );
  assert.deepEqual(
    tasks.map((task) => task.isHistorical),
    [false, true],
  );
});
