import test from 'node:test';
import assert from 'node:assert/strict';
import { getHandoverCancellationReason, getHandoverSaleNotes } from './handoverCancellation.js';

test('sale cancellation displays the reason without exposing the actor marker as a sale note', () => {
  for (const separator of ['\n', '\r\n', '\r', ' ']) {
    const handover = { notes: `[CANCELLED_BY_USER_ID:11]${separator}Lý do hủy: khách đổi ý` };
    assert.equal(getHandoverCancellationReason(handover), 'khách đổi ý');
    assert.equal(getHandoverSaleNotes(handover), '');
  }
});

test('original sale notes and multiline cancellation reasons stay separate', () => {
  const handover = { notes: 'Giao buổi sáng\n[cancelled_by_user_id: 11]\n  Lý do hủy: khách đổi ý\nĐặt lại sau' };
  assert.equal(getHandoverSaleNotes(handover), 'Giao buổi sáng');
  assert.equal(getHandoverCancellationReason(handover), 'khách đổi ý\nĐặt lại sau');
  assert.equal(getHandoverSaleNotes({ notes: '[CANCELLED_BY_USER_ID:11]' }), '');
  assert.equal(getHandoverCancellationReason(null), '');
});
