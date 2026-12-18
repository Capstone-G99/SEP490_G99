import test from 'node:test';
import assert from 'node:assert/strict';
import { readableWorkflowNotes } from './workflowNotes.js';

test('keeps handover text and removes machine-readable workflow JSON', () => {
  const notes =
    '[Bàn giao #BG-01 từ Sale: An]\nKhách hàng: Bình - SĐT: 0901\n' +
    '[DELIVERY_INFO:{"recipientName":"Bình","addressDetails":null}:DELIVERY_INFO]\n' +
    '[EXPECTED_DELIVERY_DATE:null:EXPECTED_DELIVERY_DATE]';

  assert.equal(
    readableWorkflowNotes(notes),
    '[Bàn giao #BG-01 từ Sale: An]\nKhách hàng: Bình - SĐT: 0901',
  );
});

test('supports persisted literal newline escapes and fallback text', () => {
  assert.equal(readableWorkflowNotes('Dòng 1\\nDòng 2'), 'Dòng 1\nDòng 2');
  assert.equal(
    readableWorkflowNotes('[DELIVERY_INFO:{}:DELIVERY_INFO]', 'Giao dịch kho'),
    'Giao dịch kho',
  );
});
