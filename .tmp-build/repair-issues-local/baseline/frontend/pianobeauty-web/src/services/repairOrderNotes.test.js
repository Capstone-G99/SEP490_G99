import test from 'node:test';
import assert from 'node:assert/strict';
import { getRepairRequestNotes } from './repairOrderNotes.js';

test('keeps only the user-entered repair request note', () => {
  const notes = 'Kiểm tra tiếng rè\n\n<!--PICKING_SLIP_JSON:{"items":[1,2]}-->';
  assert.equal(getRepairRequestNotes(notes), 'Kiểm tra tiếng rè');
});

test('hides generated workflow history from the request-note column', () => {
  assert.equal(getRepairRequestNotes('[Owner đã duyệt]: chuyển trạng thái'), '');
  assert.equal(getRepairRequestNotes('Kiểm tra pedal\n[Owner từ chối]: làm lại'), 'Kiểm tra pedal');
});
