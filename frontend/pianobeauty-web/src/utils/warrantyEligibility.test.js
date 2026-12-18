import test from 'node:test';
import assert from 'node:assert/strict';
import { currentWarrantyDate, isWarrantyEligible } from './warrantyEligibility.js';

test('includes the expiration date and excludes returned, expired and missing warranties', () => {
  const today = '2026-12-03';
  assert.equal(isWarrantyEligible({ warrantyExpirationDate: today }, today), true);
  assert.equal(isWarrantyEligible({ warrantyExpirationDate: '2026-12-02' }, today), false);
  assert.equal(
    isWarrantyEligible({ warrantyExpirationDate: '2028-12-03', returnedToWarehouse: true }, today),
    false,
  );
  assert.equal(isWarrantyEligible({}, today), false);
});

test('uses the Vietnamese calendar date across the UTC day boundary', () => {
  assert.equal(currentWarrantyDate(new Date('2026-12-02T18:00:00Z')), '2026-12-03');
});
