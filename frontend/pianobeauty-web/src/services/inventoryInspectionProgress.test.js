import test from 'node:test';
import assert from 'node:assert/strict';
import { getInventoryInspectionProgress } from './inventoryInspectionProgress.js';

const locations = [
  { locationId: 1, locationType: 'INSTRUMENT', instrumentItems: [{ instrumentId: 10 }] },
  {
    locationId: 2,
    locationType: 'ACCESSORY',
    accessoryItems: [{ accessoryId: 20, expectedQuantity: 5 }],
  },
  {
    locationId: 3,
    locationType: 'SPARE_PART',
    containerItems: [{ containerId: 'BOX', expectedQuantity: 5 }],
  },
];

test('zero accessories count as an inspected shortage and removed conditions need rechecking', () => {
  const progress = (status) =>
    getInventoryInspectionProgress(locations, {}, { 20: { status, actualQuantity: 0 } }, {})
      .byLocation['2'];
  assert.equal(progress('shortage').isComplete, true);
  assert.equal(progress('lost').isComplete, false);
  assert.equal(progress('damaged').isComplete, false);
});

test('progress includes pianos, accessories, container contents and the shelf container count', () => {
  const result = getInventoryInspectionProgress(locations, {}, {}, {});
  assert.equal(result.totalChecks, 4);
  assert.equal(result.completedChecks, 0);
  assert.equal(result.completedLocations, 0);
  assert.equal(result.instrumentCount, 1);
  assert.equal(result.accessoryCount, 1);
  assert.equal(result.containerCount, 1);
});

test('a chosen condition without a quantity remains incomplete and zero is a valid count', () => {
  const result = getInventoryInspectionProgress(
    locations,
    { 10: { conditionStatus: 'normal' } },
    { 20: { status: 'good', actualQuantity: '' }, BOX: { status: 'lost', actualQuantity: 0 } },
    { 3: { actualContainerCount: 0 } },
  );
  assert.equal(result.completedChecks, 3);
  assert.equal(result.percent, 75);
  assert.equal(result.byLocation['2'].isComplete, false);
  assert.equal(result.byLocation['3'].isComplete, true);
});

test('invalid quantities and missing statuses do not mark a location complete', () => {
  for (const actualQuantity of [null, undefined, '', -1, 'invalid']) {
    const result = getInventoryInspectionProgress(
      locations,
      {},
      { BOX: { status: 'good', actualQuantity } },
      {},
    );
    assert.equal(result.completedChecks, 0);
  }
  assert.equal(
    getInventoryInspectionProgress(locations, {}, { BOX: { actualQuantity: 5 } }, {})
      .completedChecks,
    0,
  );
});

test('recorded discrepancies count as inspected without requiring matching quantities', () => {
  const result = getInventoryInspectionProgress(
    locations,
    { 10: { conditionStatus: 'lost' } },
    {
      20: { status: 'shortage', actualQuantity: 3 },
      BOX: { status: 'damaged_box', actualQuantity: 4 },
    },
    { 3: { actualContainerCount: 1 } },
  );
  assert.equal(result.percent, 100);
  assert.equal(result.completedLocations, 3);
});

test('wrong piano location is a completed inspection result', () => {
  const result = getInventoryInspectionProgress(
    [locations[0]],
    { 10: { conditionStatus: 'wrong_location' } },
    {},
    {},
  );
  assert.equal(result.completedChecks, 1);
  assert.equal(result.byLocation['1'].isComplete, true);
});

test('an empty piano location needs no item entries, but an empty shelf requires its count', () => {
  const result = getInventoryInspectionProgress(
    [
      { locationId: 1, locationType: 'INSTRUMENT' },
      { locationId: 2, locationType: 'SPARE_PART' },
    ],
    {},
    {},
    {},
  );
  assert.equal(result.byLocation['1'].isComplete, true);
  assert.equal(result.byLocation['2'].isComplete, false);
  assert.equal(getInventoryInspectionProgress([], {}, {}, {}).percent, 0);
});
