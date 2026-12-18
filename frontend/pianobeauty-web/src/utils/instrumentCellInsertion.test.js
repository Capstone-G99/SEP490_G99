import test from 'node:test';
import assert from 'node:assert/strict';
import { planInstrumentCellInsertion } from './instrumentCellInsertion.js';

const cell = (locationId) => ({ locationId });
const screenshotRows = () => [
  { rowIndex: 0, left: null, right: cell(7) },
  { rowIndex: 1, left: cell(1), right: cell(2) },
  { rowIndex: 2, left: cell(3), right: cell(4) },
  { rowIndex: 3, left: cell(5), right: cell(6) },
];

test('above cell 1 fills the left slot beside cell 7 without moving any existing row', () => {
  const rows = screenshotRows();
  const before = structuredClone(rows);
  const result = planInstrumentCellInsertion(rows, 1, 'ABOVE');
  assert.deepEqual([result.rowIndex, result.col, result.reuseRow], [0, 0, true]);
  assert.deepEqual(result.rows, before);
  assert.deepEqual(rows, before);
  const filled = result.rows.map((row) =>
    row.rowIndex === result.rowIndex ? { ...row, left: cell(8) } : row,
  );
  assert.equal(filled.length, 4);
  assert.equal(filled[0].right.locationId, 7);
  const next = planInstrumentCellInsertion(filled, 1, 'ABOVE');
  assert.equal(next.reuseRow, false);
  assert.equal(next.rowIndex, 1);
});

test('an existing empty location above still requires a new row, preserving its paired cell', () => {
  const rows = screenshotRows(); // Above cell 2, cell 7 already exists.
  const result = planInstrumentCellInsertion(rows, 2, 'ABOVE');
  assert.deepEqual([result.rowIndex, result.col, result.reuseRow], [1, 1, false]);
  assert.deepEqual(
    result.rows.map((row) => row.rowIndex),
    [0, 2, 3, 4],
  );
  assert.equal(result.rows[1].left.locationId, 1);
  assert.equal(result.rows[1].right.locationId, 2);
});

test('right-side gaps and below insertion use the same neighboring-slot rule', () => {
  const rows = [
    { rowIndex: 0, left: cell(7), right: null },
    { rowIndex: 1, left: cell(1), right: cell(2) },
    { rowIndex: 2, left: null, right: cell(9) },
  ];
  const above = planInstrumentCellInsertion(rows, 2, 'ABOVE');
  assert.deepEqual([above.rowIndex, above.col, above.reuseRow], [0, 1, true]);
  const below = planInstrumentCellInsertion(rows, 1, 'BELOW');
  assert.deepEqual([below.rowIndex, below.col, below.reuseRow], [2, 0, true]);
  assert.deepEqual(below.rows, rows);
});

test('first/last row insertions create one row and shift only the necessary rows', () => {
  const rows = [{ rowIndex: 0, left: cell(1), right: cell(2) }];
  const above = planInstrumentCellInsertion(rows, 1, 'ABOVE');
  assert.deepEqual([above.rowIndex, above.col, above.reuseRow], [0, 0, false]);
  assert.equal(above.rows[0].rowIndex, 1);
  const below = planInstrumentCellInsertion(rows, 2, 'BELOW');
  assert.deepEqual([below.rowIndex, below.col, below.reuseRow], [1, 1, false]);
  assert.equal(below.rows[0].rowIndex, 0);
});

test('only the immediately neighboring displayed row can be reused, even with index gaps', () => {
  const rows = [
    { rowIndex: 9, left: cell(1), right: cell(2) },
    { rowIndex: 2, left: null, right: cell(7) },
  ];
  const result = planInstrumentCellInsertion(rows, '1', 'ABOVE');
  assert.equal(result.rowIndex, 2);
  assert.equal(result.reuseRow, true);
  const blocked = [...screenshotRows()];
  blocked[1] = { ...blocked[1], left: cell(8) };
  assert.equal(planInstrumentCellInsertion(blocked, 3, 'ABOVE').reuseRow, false);
});

test('stale targets and invalid directions do not produce an insertion', () => {
  assert.equal(planInstrumentCellInsertion(screenshotRows(), 999, 'ABOVE'), null);
  assert.equal(planInstrumentCellInsertion(screenshotRows(), 1, 'SIDE'), null);
  assert.equal(planInstrumentCellInsertion([], 1, 'ABOVE'), null);
});
