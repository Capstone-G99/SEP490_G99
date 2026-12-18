import test from 'node:test';
import assert from 'node:assert/strict';
import {
  autoAllocateContainers,
  calculateRepairCostSummary,
  materialAllocationsForPart,
} from './repairPickingHelper.js';
import { getRepairPickLimit, getRepairPickPlan } from './repairPickSelection.js';

test('manual picking can redistribute stock but cannot overbook the same box across report lines', () => {
  const parts = [10, 11].map((repairPartId) => ({
    repairPartId,
    sparePartId: 1,
    partName: 'Key',
    quantity: 3,
  }));
  const locations = [
    {
      locationId: 7,
      locationType: 'SPARE_PART',
      partStock: [
        {
          sparePartId: 1,
          sparePartLotId: 12,
          remainingQuantity: 3,
          containerName: 'A',
          unitCost: 0,
        },
        { sparePartId: 1, remainingQuantity: 3, containerName: 'B', unitCost: 5 },
      ],
    },
  ];
  const suggested = autoAllocateContainers(
    parts,
    [{ sparePartId: 1, partName: 'Key' }],
    locations,
    { allowRedistribution: true },
  );
  const defaultPlan = getRepairPickPlan(suggested, null);
  assert.equal(defaultPlan.ready, true);
  assert.equal(defaultPlan.requiresOverrideReason, false);
  assert.deepEqual(
    defaultPlan.lines.map((line) =>
      line.boxes.filter((box) => box.isSelected).map((box) => box.boxId),
    ),
    [['lot-12'], ['legacy-1-7']],
  );
  assert.equal(
    getRepairPickPlan(suggested, { 10: { 'lot-12': 3, 'legacy-1-7': '' }, 11: { 'legacy-1-7': 3 } })
      .requiresOverrideReason,
    false,
  );
  assert.equal(
    getRepairPickPlan(suggested, { 10: { 'lot-12': 3 }, 11: { 'lot-12': 3 } }).ready,
    false,
  );
  const result = getRepairPickPlan(suggested, { 10: { 'legacy-1-7': 3 }, 11: { 'lot-12': 3 } });
  assert.equal(result.ready, true);
  assert.equal(result.requiresOverrideReason, true);
  assert.deepEqual(result.picks, [
    { repairPartId: 10, sparePartLotId: null, legacySparePartId: 1, locationId: 7, quantity: 3 },
    { repairPartId: 11, sparePartLotId: 12, locationId: 7, quantity: 3 },
  ]);
});

test('redistributing quantities among the same suggested boxes requires a reason', () => {
  const suggested = [
    {
      repairPartId: 10,
      requiredQty: 5,
      allocations: [
        { boxId: 'lot-12', pickedQty: 3 },
        { boxId: 'lot-13', pickedQty: 2 },
      ],
      candidateOptions: [12, 13].map((sparePartLotId) => ({
        boxId: `lot-${sparePartLotId}`,
        sparePartLotId,
        locationId: 7,
        quantity: 4,
      })),
    },
  ];
  const changed = getRepairPickPlan(suggested, { 10: { 'lot-12': '2', 'lot-13': '3' } });
  assert.equal(changed.ready, true);
  assert.equal(changed.requiresOverrideReason, true);
  assert.equal(
    getRepairPickPlan(suggested, { 10: { 'lot-12': '3', 'lot-13': '2' } }).requiresOverrideReason,
    false,
  );
});

test('the picking limit accounts for the rest of the report and stock selected on another line', () => {
  const candidates = [12, 13, 14].map((sparePartLotId) => ({
    boxId: `lot-${sparePartLotId}`,
    sparePartLotId,
    locationId: 7,
    quantity: 5,
  }));
  const { lines, quantitiesByBox, ready } = getRepairPickPlan(
    [
      { repairPartId: 10, requiredQty: 5, candidateOptions: candidates, allocations: [] },
      { repairPartId: 11, requiredQty: 3, candidateOptions: candidates, allocations: [] },
    ],
    { 10: { 'lot-12': 2, 'lot-13': 2 }, 11: { 'lot-12': 3 } },
  );
  const [line] = lines;
  const [shared, second, unused] = line.boxes;

  assert.equal(ready, false);
  assert.equal(lines[1].isComplete, true);
  assert.equal(getRepairPickLimit(line, shared, quantitiesByBox), 2);
  assert.equal(getRepairPickLimit(line, second, quantitiesByBox), 3);
  assert.equal(getRepairPickLimit(line, unused, quantitiesByBox), 1);
  assert.equal(getRepairPickLimit(line, unused, quantitiesByBox, second), 3);
});

test('earlier round retains five received, three used and two returned after quantity changes', () => {
  const part = { repairPartId: 10, repairDetailId: 1, quantity: 3 };
  const result = materialAllocationsForPart(part, [
    {
      repairPartId: 10,
      repairDetailId: 1,
      quantity: 5,
      usedQuantity: 3,
      returnedQuantity: 2,
      unitCost: 120000,
    },
    {
      repairPartId: 11,
      repairDetailId: 2,
      quantity: 3,
      usedQuantity: 1,
      returnedQuantity: 2,
      unitCost: 120000,
    },
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].pickedQty, 5);
  assert.equal(result[0].usedQuantity, 3);
  assert.equal(result[0].returnedQuantity, 2);
  assert.equal(result[0].usedQuantity * result[0].unitCost, 360000);
});

test('same name across rounds cannot mix quantities or returns', () => {
  const materials = [
    {
      repairPartId: 10,
      repairDetailId: 1,
      partName: 'Key',
      quantity: 5,
      usedQuantity: 3,
      returnedQuantity: 2,
    },
    {
      repairPartId: 11,
      repairDetailId: 2,
      partName: 'Key',
      quantity: 7,
      usedQuantity: 7,
      returnedQuantity: 0,
    },
  ];
  const [result] = materialAllocationsForPart(
    { repairPartId: '11', repairDetailId: '2' },
    materials,
  );
  assert.equal(result.pickedQty, 7);
  assert.equal(result.returnedQuantity, 0);
  assert.deepEqual(
    materialAllocationsForPart({ repairPartId: 10, repairDetailId: 2 }, materials),
    [],
  );
});

test('multiple lots retain separate costs and full returns including zero actual usage', () => {
  const result = materialAllocationsForPart({ repairPartId: 10, repairDetailId: 1 }, [
    {
      repairPartId: 10,
      repairDetailId: 1,
      quantity: 2,
      usedQuantity: 0,
      returnedQuantity: 2,
      unitCost: 100,
    },
    {
      repairPartId: 10,
      repairDetailId: 1,
      quantity: 3,
      usedQuantity: 1,
      returnedQuantity: 2,
      unitCost: 200,
    },
  ]);
  assert.equal(
    result.reduce((sum, row) => sum + row.pickedQty, 0),
    5,
  );
  assert.equal(
    result.reduce((sum, row) => sum + row.returnedQuantity, 0),
    4,
  );
  assert.equal(
    result.reduce((sum, row) => sum + row.usedQuantity * row.unitCost, 0),
    200,
  );
  assert.equal(result[0].usedQuantity, 0);
  assert.deepEqual(materialAllocationsForPart({ repairPartId: 99, repairDetailId: 1 }, result), []);
});

test('order totals include earlier rounds and do not count booked usage twice', () => {
  const lines = [
    { isHistoricalPart: true, totalCost: 360000 },
    { isHistoricalPart: false, totalCost: 120000 },
    { isShortage: true, totalCost: 240000 },
  ];
  const materials = [
    { usedQuantity: 3, unitCost: 120000 },
    { usedQuantity: 1, unitCost: 120000 },
  ];
  assert.deepEqual(
    calculateRepairCostSummary(lines, materials, {
      purchasePrice: 10000000,
      currentCostPrice: 10480000,
    }),
    { partsCost: 480000, costAfterRepair: 10480000 },
  );
});

test('pending additional parts are estimated once alongside earlier actual usage', () => {
  const lines = [{ isHistoricalPart: true, totalCost: 360000 }, { totalCost: 240000 }];
  const materials = [
    { usedQuantity: 3, unitCost: 120000 },
    { usedQuantity: null, quantity: 2, unitCost: 120000 },
  ];
  assert.deepEqual(calculateRepairCostSummary(lines, materials, { currentCostPrice: 10360000 }), {
    partsCost: 600000,
    costAfterRepair: 10600000,
  });
});

test('completed orders use server totals and preserve earlier repair costs', () => {
  const lines = [{ totalCost: 120000 }];
  assert.deepEqual(
    calculateRepairCostSummary(
      lines,
      [],
      { repairOrderPartsCost: 480000, currentCostPrice: 11000000 },
      true,
    ),
    { partsCost: 480000, costAfterRepair: 11000000 },
  );
});

test('fully returned and free parts add no cost; missing current valuation uses purchase price', () => {
  assert.deepEqual(
    calculateRepairCostSummary([{ totalCost: 0 }, { totalCost: 0 }], [], {
      purchasePrice: 10000000,
    }),
    { partsCost: 0, costAfterRepair: 10000000 },
  );
  assert.deepEqual(
    calculateRepairCostSummary([], [], { purchasePrice: 10000000, repairOrderPartsCost: 480000 }),
    { partsCost: 480000, costAfterRepair: 10480000 },
  );
});
