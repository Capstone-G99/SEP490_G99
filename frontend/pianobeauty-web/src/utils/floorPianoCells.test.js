import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getFloorPianoCells,
  getFloorPianoFrame,
  layoutFloorPianoCells,
} from './floorPianoCells.js';
import { getInstrumentGridRows } from './instrumentGrid.js';

const row = { x: 20, y: 30, width: 180, height: 80, count: 6, locationIds: [1, 2, 3, 4, 5, 6] };
const locations = Array.from({ length: 6 }, (_, i) => ({
  locationId: i + 1,
  rack: String(i + 1),
  isActive: true,
}));

test('six piano cells form two lanes with occupancy resolved by location ID, not array order', () => {
  const cells = getFloorPianoCells(row, [...locations].reverse(), { 2: 1, 5: 2, 99: 1 });
  assert.equal(cells.length, 6);
  assert.deepEqual(
    cells.map((c) => [c.number, c.position, c.lane, c.occupied]),
    [
      [1, 0, 0, false],
      [2, 0, 1, true],
      [3, 1, 0, false],
      [4, 1, 1, false],
      [5, 2, 0, true],
      [6, 2, 1, false],
    ],
  );
  const layout = layoutFloorPianoCells(row, cells);
  assert.equal(new Set(layout.map((c) => c.y)).size, 2);
  assert.equal(new Set(layout.map((c) => c.x)).size, 3);
});

test('an inserted right-side cell keeps the missing left slot rather than shifting the other cells', () => {
  const actual = [
    { locationId: 7, rack: '7', description: '[grid:0,1]' },
    ...locations.map((loc, i) => ({
      ...loc,
      description: `[grid:${Math.floor(i / 2) + 1},${i % 2}]`,
    })),
  ];
  const cells = getFloorPianoCells({ ...row, locationIds: [...row.locationIds, 7] }, actual, {
    7: 1,
  });
  assert.deepEqual(cells[0], {
    id: 7,
    number: 7,
    position: 0,
    lane: 1,
    occupied: true,
    preview: false,
  });
  assert.deepEqual(cells.find((c) => c.id === 1).position, 1);
  const layout = layoutFloorPianoCells({ ...row, width: 80, height: 280 }, cells);
  assert.equal(new Set(layout.map((c) => c.x)).size, 2);
  assert.equal(new Set(layout.map((c) => c.y)).size, 4);
  assert.ok(layout.find((c) => c.id === 7).y < layout.find((c) => c.id === 1).y);
});

test('new editor rows preview their planned cell count without creating real locations', () => {
  const cells = getFloorPianoCells({ ...row, count: 5, locationIds: [] }, locations, { 1: 1 });
  assert.equal(cells.length, 5);
  assert.ok(cells.every((c) => c.preview && !c.occupied));
  assert.equal(new Set(cells.map((c) => c.lane)).size, 2);
});

test('inactive locations, placeholders and locations belonging to other rows never appear as empty cells', () => {
  const actual = [
    ...locations,
    { locationId: 7, description: '__INSTRUMENT_ROW_PLACEHOLDER__' },
    { locationId: 8, isActive: false },
    { locationId: 9 },
  ];
  assert.equal(
    getFloorPianoCells({ ...row, locationIds: [1, 2, 3, 4, 5, 6, 7, 8] }, actual).length,
    6,
  );
  assert.equal(getFloorPianoCells({ ...row, locationIds: [999] }, actual).length, 0);
});

test('square cells fit narrow, rotated and dense rows without changing stored dimensions', () => {
  const cells = getFloorPianoCells({ ...row, count: 200, locationIds: [] }, []);
  for (const [width, height] of [
    [40, 40],
    [160, 80],
    [80, 300],
    [300, 40],
  ]) {
    const footprint = { ...row, width, height };
    for (const cell of layoutFloorPianoCells(footprint, cells)) {
      assert.ok(cell.size > 0);
      assert.ok(cell.x >= footprint.x && cell.y >= footprint.y);
      assert.ok(cell.x + cell.size <= footprint.x + width + 0.0001);
      assert.ok(cell.y + cell.size <= footprint.y + height + 0.0001);
    }
    assert.deepEqual([footprint.width, footprint.height], [width, height]);
  }
});

test('shared grid logic preserves explicit positions and appends unpositioned legacy cells', () => {
  const grid = getInstrumentGridRows([
    { locationId: 1, description: '[grid:2,1]' },
    { locationId: 2, rack: '2' },
    { locationId: 3, rack: '3' },
  ]);
  assert.deepEqual(
    grid.map((r) => [r.rowIndex, r.left?.locationId || null, r.right?.locationId || null]),
    [
      [2, null, 1],
      [3, 2, 3],
    ],
  );
});

test('vertical rows distribute cell centers equally from top to bottom instead of clustering in the middle', () => {
  const footprint = { ...row, width: 80, height: 280 };
  const layout = layoutFloorPianoCells(footprint, getFloorPianoCells(row, locations));
  const left = layout.filter((c) => c.lane === 0);
  const center = (c) => c.y + c.size / 2;
  const start = footprint.y + 26,
    end = footprint.y + footprint.height - 8;
  const spacing = (end - start) / 3;
  assert.ok(Math.abs(center(left[1]) - center(left[0]) - spacing) < 1e-8);
  assert.ok(Math.abs(center(left[2]) - center(left[1]) - spacing) < 1e-8);
  assert.ok(Math.abs(center(left[0]) - start - spacing / 2) < 1e-8);
  assert.ok(Math.abs(end - center(left[2]) - spacing / 2) < 1e-8);
  assert.ok(left[0].size > 22);
});

test('horizontal rows use the full length, including very short footprints', () => {
  for (const height of [40, 80, 130]) {
    const footprint = { ...row, width: 360, height };
    const layout = layoutFloorPianoCells(footprint, getFloorPianoCells(row, locations));
    const frame = getFloorPianoFrame(footprint);
    const top = layout.filter((c) => c.lane === 0),
      center = (c) => c.x + c.size / 2;
    const spacing = frame.width / 3;
    assert.ok(Math.abs(center(top[1]) - center(top[0]) - spacing) < 1e-8);
    assert.ok(Math.abs(center(top[0]) - frame.left - spacing / 2) < 1e-8);
    assert.equal(new Set(layout.map((c) => c.y)).size, 2);
    assert.ok(layout.every((c) => c.y >= frame.top && c.y + c.size <= frame.top + frame.height));
  }
});

test('short horizontal aisles reserve the left for a label and use the full height for two readable lanes', () => {
  for (const width of [160, 200, 360]) {
    const footprint = { ...row, width, height: 40 };
    const frame = getFloorPianoFrame(footprint);
    const cells = layoutFloorPianoCells(footprint, getFloorPianoCells(row, locations));
    assert.equal(frame.sideLabel, true);
    assert.ok(cells.every((c) => c.x >= frame.left && c.x + c.size <= footprint.x + width - 8));
    assert.ok(
      cells.every(
        (c) => c.size >= 13 && c.y >= footprint.y + 4 && c.y + c.size <= footprint.y + 36,
      ),
    );
    assert.equal(new Set(cells.map((c) => c.y)).size, 2);
  }
  assert.equal(getFloorPianoFrame({ ...row, width: 80, height: 280 }).sideLabel, false);
  assert.equal(getFloorPianoFrame({ ...row, width: 360, height: 130 }).sideLabel, false);
});

test('a missing left cell reserves an entire equal slot when the row is resized', () => {
  const actual = [
    { locationId: 7, rack: '7', description: '[grid:0,1]' },
    ...locations.map((loc, i) => ({
      ...loc,
      description: `[grid:${Math.floor(i / 2) + 1},${i % 2}]`,
    })),
  ];
  const cells = getFloorPianoCells({ ...row, locationIds: [1, 2, 3, 4, 5, 6, 7] }, actual);
  for (const height of [280, 500]) {
    const layout = layoutFloorPianoCells({ ...row, width: 80, height }, cells);
    const seven = layout.find((c) => c.id === 7),
      one = layout.find((c) => c.id === 1),
      two = layout.find((c) => c.id === 2);
    assert.equal(one.y, two.y);
    assert.ok(Math.abs(one.y - seven.y - (height - 34) / 4) < 1e-8);
    assert.ok(seven.x > one.x);
  }
});
