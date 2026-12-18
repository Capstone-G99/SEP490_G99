import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePurchasePreview } from './sparePartPurchasePreview.js';
const line = (key, id, quantity, purchasePrice) => ({
  key,
  sparePartId: id,
  boxes: [{ quantity, purchasePrice }],
});
test('100 existing units at 1000 plus 100 at 2000 gives 1500', () => {
  const result = calculatePurchasePreview([line('A', 1, 100, 200000)], 0, [
    { sparePartId: 1, stockQuantity: 100, unitPrice: 1000 },
  ]);
  assert.equal(result.groups[0].averageUnitCost, 1500);
});
test('shipping split by distinct types rather than quantity, boxes or duplicate lines', () => {
  const result = calculatePurchasePreview(
    [line('A', 1, 50, 100000), line('B', 1, 50, 100000), line('C', 2, 10, 50000)],
    30000,
    [
      { sparePartId: 1, stockQuantity: 100, unitPrice: 1000 },
      { sparePartId: 2, stockQuantity: 0, unitPrice: 0 },
    ],
  );
  assert.equal(result.groups.length, 2);
  assert.equal(result.groups[0].allocatedShipping, 15000);
  assert.equal(result.groups[0].averageUnitCost, 1575);
  assert.equal(result.groups[1].receivedUnitCost, 6500);
});
test('new name matching an existing part uses same stock and identity', () => {
  const existing = {
    sparePartId: 1,
    partName: 'Phím đàn',
    category: 'Phím',
    unit: 'Cái',
    stockQuantity: 100,
    unitPrice: 1000,
  };
  const input = {
    ...line('new', '', 100, 200000),
    partName: ' phím đàn ',
    category: 'Phím',
    unit: 'Cái',
  };
  assert.equal(calculatePurchasePreview([input], 0, [existing]).groups[0].averageUnitCost, 1500);
});
test('shipping rounding preserves the full paid amount', () => {
  const result = calculatePurchasePreview(
    [line('A', 1, 1, 1), line('B', 2, 1, 1), line('C', 3, 1, 1)],
    1,
    [],
  );
  assert.equal(
    result.groups.reduce((sum, g) => sum + g.allocatedShipping, 0),
    1,
  );
});
