import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAuditDateTimeInputValue,
  parseAuditDeadlineInput,
  isTaskOverdue,
} from './inventoryAuditDeadline.js';

test('selected Vietnam hour and minute round-trip through a UTC API timestamp', () => {
  const date = parseAuditDeadlineInput('2026-11-12T01:35');
  assert.equal(date.toISOString(), '2026-11-11T18:35:00.000Z');
  assert.equal(getAuditDateTimeInputValue(date), '2026-11-12T01:35');
});

test('invalid or incomplete date/time inputs are rejected', () => {
  for (const value of [
    '',
    '2026-11-12',
    '2026-02-30T09:00',
    '2026-11-12T24:30',
    '2026-11-12T09:65',
  ]) {
    assert.equal(parseAuditDeadlineInput(value), null, value);
  }
  assert.ok(parseAuditDeadlineInput('2028-02-29T09:00'));
});

test('overdue status changes at the selected minute, including within the same day', () => {
  const task = { deadline: '2026-11-11T10:30:00.000Z', status: 'pending' };
  assert.equal(isTaskOverdue(task, new Date('2026-11-11T10:29:00Z')), false);
  assert.equal(isTaskOverdue(task, new Date('2026-11-11T10:31:00Z')), true);
});

test('legacy day-only deadlines last through that day in Vietnam', () => {
  const task = { deadline: '2026-11-11', status: 'in_progress' };
  assert.equal(isTaskOverdue(task, new Date('2026-11-11T16:59:59Z')), false);
  assert.equal(isTaskOverdue(task, new Date('2026-11-11T17:00:00Z')), true);
});

test('finished tasks and missing deadlines are not overdue', () => {
  for (const status of ['approved', 'completed', 'cancelled', 'canceled']) {
    assert.equal(isTaskOverdue({ deadline: '2000-01-01T00:00:00Z', status }), false);
  }
  assert.equal(isTaskOverdue({ status: 'pending' }), false);
});
