import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRepairCostSummary, materialAllocationsForPart } from './repairPickingHelper.js';

test('earlier round retains five received, three used and two returned after quantity changes', () => {
  const part = { repairPartId: 10, repairDetailId: 1, quantity: 3 };
  const result = materialAllocationsForPart(part, [
    { repairPartId: 10, repairDetailId: 1, quantity: 5, usedQuantity: 3, returnedQuantity: 2, unitCost: 120000 },
    { repairPartId: 11, repairDetailId: 2, quantity: 3, usedQuantity: 1, returnedQuantity: 2, unitCost: 120000 },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].pickedQty, 5);
  assert.equal(result[0].usedQuantity, 3);
  assert.equal(result[0].returnedQuantity, 2);
  assert.equal(result[0].usedQuantity * result[0].unitCost, 360000);
});

test('same name across rounds cannot mix quantities or returns', () => {
  const materials = [
    { repairPartId: 10, repairDetailId: 1, partName: 'Key', quantity: 5, usedQuantity: 3, returnedQuantity: 2 },
    { repairPartId: 11, repairDetailId: 2, partName: 'Key', quantity: 7, usedQuantity: 7, returnedQuantity: 0 },
  ];
  const [result] = materialAllocationsForPart({ repairPartId: '11', repairDetailId: '2' }, materials);
  assert.equal(result.pickedQty, 7);
  assert.equal(result.returnedQuantity, 0);
  assert.deepEqual(materialAllocationsForPart({ repairPartId: 10, repairDetailId: 2 }, materials), []);
});

test('multiple lots retain separate costs and full returns including zero actual usage', () => {
  const result = materialAllocationsForPart({ repairPartId: 10, repairDetailId: 1 }, [
    { repairPartId: 10, repairDetailId: 1, quantity: 2, usedQuantity: 0, returnedQuantity: 2, unitCost: 100 },
    { repairPartId: 10, repairDetailId: 1, quantity: 3, usedQuantity: 1, returnedQuantity: 2, unitCost: 200 },
  ]);
  assert.equal(result.reduce((sum, row) => sum + row.pickedQty, 0), 5);
  assert.equal(result.reduce((sum, row) => sum + row.returnedQuantity, 0), 4);
  assert.equal(result.reduce((sum, row) => sum + row.usedQuantity * row.unitCost, 0), 200);
  assert.equal(result[0].usedQuantity, 0);
  assert.deepEqual(materialAllocationsForPart({ repairPartId: 99, repairDetailId: 1 }, result), []);
});

test('order totals include earlier rounds and do not count booked usage twice', () => {
  const lines = [
    { isHistoricalPart: true, totalCost: 360000 },
    { isHistoricalPart: false, totalCost: 120000 },
    { isShortage: true, totalCost: 240000 },
  ];
  const materials = [{ usedQuantity: 3, unitCost: 120000 }, { usedQuantity: 1, unitCost: 120000 }];
  assert.deepEqual(calculateRepairCostSummary(lines, materials, { purchasePrice: 10000000, currentCostPrice: 10480000 }),
    { partsCost: 480000, costAfterRepair: 10480000 });
});

test('pending additional parts are estimated once alongside earlier actual usage', () => {
  const lines = [{ isHistoricalPart: true, totalCost: 360000 }, { totalCost: 240000 }];
  const materials = [{ usedQuantity: 3, unitCost: 120000 }, { usedQuantity: null, quantity: 2, unitCost: 120000 }];
  assert.deepEqual(calculateRepairCostSummary(lines, materials, { currentCostPrice: 10360000 }),
    { partsCost: 600000, costAfterRepair: 10600000 });
});

test('completed orders use server totals and preserve earlier repair costs', () => {
  const lines = [{ totalCost: 120000 }];
  assert.deepEqual(calculateRepairCostSummary(lines, [], { repairOrderPartsCost: 480000, currentCostPrice: 11000000 }, true),
    { partsCost: 480000, costAfterRepair: 11000000 });
});

test('fully returned and free parts add no cost; missing current valuation uses purchase price', () => {
  assert.deepEqual(calculateRepairCostSummary([{ totalCost: 0 }, { totalCost: 0 }], [], { purchasePrice: 10000000 }),
    { partsCost: 0, costAfterRepair: 10000000 });
  assert.deepEqual(calculateRepairCostSummary([], [], { purchasePrice: 10000000, repairOrderPartsCost: 480000 }),
    { partsCost: 480000, costAfterRepair: 10480000 });
});
