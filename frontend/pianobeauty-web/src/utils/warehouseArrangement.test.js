import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planManualArrangement, planSmartArrangement } from './warehouseArrangement.js';

const cell = (id, occupied = false, options = {}) => ({
  locationId: id,
  locationCode: `ROW-${id}`,
  rack: String(id),
  zone: 'A',
  aisle: '1',
  instrument: occupied ? { instrumentId: id + 10 } : null,
  ...options,
});
const pairs = (moves) => moves.map(({ from, to }) => [from.locationId, to.locationId]);

test('smart arrangement processes occupied slots from the start using the closest original vacancy', () => {
  const cells = [cell(5), cell(4, true), cell(2, true), cell(1, true), cell(3)];
  assert.deepEqual(pairs(planSmartArrangement(cells)), [
    [1, 3],
    [2, 5],
  ]);
});

test('smart arrangement skips held cells and breaks equal-distance ties by slot order', () => {
  const cells = [
    cell(1),
    cell(2, true),
    cell(3),
    cell(4, true, { blocked: true }),
    cell(5, false, { blocked: true }),
  ];
  assert.deepEqual(pairs(planSmartArrangement(cells)), [[2, 1]]);
});

test('manual arrangement moves to vacant slots or produces both sides of a same-aisle swap', () => {
  assert.deepEqual(pairs(planManualArrangement(cell(1, true), cell(2))), [[1, 2]]);
  assert.deepEqual(pairs(planManualArrangement(cell(1, true), cell(2, true))), [
    [1, 2],
    [2, 1],
  ]);
  assert.deepEqual(pairs(planManualArrangement(cell(1, true), cell(2, true, { aisle: '2' }))), []);
  assert.deepEqual(
    pairs(planManualArrangement(cell(1, true), cell(2, false, { blocked: true }))),
    [],
  );
});
