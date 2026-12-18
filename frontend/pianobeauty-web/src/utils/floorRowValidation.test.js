import test from 'node:test';
import assert from 'node:assert/strict';
import { floorRowError, positiveInteger } from './floorRowValidation.js';
import { blankFloorPlan, validateFloorPlan } from './warehouseFloorPlan.js';
const row = {
  id: 'r',
  name: 'Dãy A1',
  areaId: 'a',
  x: 40,
  y: 40,
  width: 100,
  height: 60,
  count: 6,
  capacity: 10,
  locationIds: [],
};
const plan = {
  ...blankFloorPlan(),
  areas: [{ id: 'a', name: 'Đàn cơ', category: 'ACOUSTIC', x: 20, y: 20, width: 600, height: 400 }],
  rows: [row],
};

test('row names are unique across areas and unplaced rows, ignoring case, surrounding whitespace and Unicode composition', () => {
  for (const other of [
    { ...row, id: 'other', name: '  DÃY A1  ', areaId: 'different' },
    { ...row, id: 'other', name: row.name.normalize('NFD'), areaId: null, locationIds: [1] },
  ]) {
    assert.match(floorRowError(row, [other]), /đã tồn tại/);
    assert.match(validateFloorPlan({ ...plan, rows: [row, other] }), /đã tồn tại/);
  }
  assert.equal(floorRowError(row, [row]), '');
  assert.equal(floorRowError({ ...row, name: 'Dãy A2' }, [row]), '');
});

test('zero, negative, fractional, missing and nonfinite counts or capacities are rejected before save', () => {
  for (const field of ['count', 'capacity'])
    for (const value of [0, -1, 1.5, NaN, Infinity, undefined, null, '2']) {
      const invalid = { ...row, [field]: value };
      assert.match(floorRowError(invalid), /số nguyên/);
      assert.match(validateFloorPlan({ ...plan, rows: [invalid] }), /số nguyên/);
    }
  assert.equal(positiveInteger(Number('')), false);
});

test('count and capacity bounds are enforced; existing aisles may have more than 200 saved positions', () => {
  for (const count of [1, 200]) assert.equal(floorRowError({ ...row, count }), '');
  for (const capacity of [1, 1000]) assert.equal(floorRowError({ ...row, capacity }), '');
  assert.match(floorRowError({ ...row, count: 201 }), /200/);
  assert.match(floorRowError({ ...row, capacity: 1001 }), /1000/);
  assert.equal(floorRowError({ ...row, count: 201, locationIds: [1] }), '');
  assert.match(floorRowError({ ...row, count: 0, locationIds: [1] }), /số nguyên/);
  assert.equal(validateFloorPlan(plan), '');
});
