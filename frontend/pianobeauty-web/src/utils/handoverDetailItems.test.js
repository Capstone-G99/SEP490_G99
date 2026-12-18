import test from 'node:test';
import assert from 'node:assert/strict';
import { handoverDetailAccessories } from './handoverDetailItems.js';

test('uses linked handover accessory rows and parses their picking result', () => {
  const result = handoverDetailAccessories(
    [{ accessoryId: 2, quantity: 2 }],
    [
      { instrumentId: 1, itemType: 'INSTRUMENT' },
      {
        orderHandoverItemId: 3,
        accessoryId: 2,
        accessoryName: 'Ghế',
        quantity: 2,
        notes: '[OUTBOUND_PICKING:status=missing;available=1]\nThiếu',
      },
    ],
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].accessoryName, 'Ghế');
  assert.deepEqual(result[0].accessoryInspection, {
    status: 'missing',
    availableQuantity: 1,
    reason: 'Thiếu',
  });
});

test('falls back to outbound accessories and resolves names from the catalog', () => {
  const result = handoverDetailAccessories(
    [{ accessoryId: 5, quantity: 2 }],
    [],
    [{ accessoryId: 5, accessoryName: 'Khăn', unit: 'bộ' }],
  );
  assert.equal(result[0].accessoryName, 'Khăn');
  assert.equal(result[0].unit, 'bộ');
  assert.equal(result[0].quantity, 2);
  assert.equal(result[0].accessoryInspection, null);
});
