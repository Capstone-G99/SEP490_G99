import test from 'node:test';
import assert from 'node:assert/strict';
import { polygonBounds, segmentEntersPolygon } from './floorGeometry.js';
import { floorObstacleError } from './floorPlanValidation.js';
import {
  blankFloorPlan,
  compatibleFloorRow,
  findFloorLocationBounds,
  referenceFloorPlan,
  validateFloorPlan,
} from './warehouseFloorPlan.js';

const points = (coords) => coords.map(([x, y]) => ({ x, y }));
const region = (id, coords, category = 'ACOUSTIC') => ({
  id,
  name: id,
  category,
  points: points(coords),
  ...polygonBounds(points(coords)),
});
const box = region('Đàn cơ', [
  [100, 100],
  [300, 100],
  [300, 300],
  [100, 300],
]);
const wall = (x1, y1, x2, y2) => ({ id: 'wall', x1, y1, x2, y2 });

test('walls cannot start, end, pass through or join opposite vertices inside an existing area', () => {
  for (const line of [
    wall(150, 150, 200, 200),
    wall(0, 200, 200, 200),
    wall(200, 200, 400, 200),
    wall(0, 200, 400, 200),
    wall(100, 100, 300, 300),
  ]) {
    assert.match(floorObstacleError([box], [line]), /Đàn cơ/);
    assert.match(validateFloorPlan({ ...blankFloorPlan(), areas: [box], walls: [line] }), /Đàn cơ/);
  }
});

test('shared boundaries, corner touches and outside walls remain allowed', () => {
  for (const line of [
    wall(0, 100, 400, 100),
    wall(100, 100, 100, 300),
    wall(0, 200, 200, 0),
    wall(20, 20, 400, 20),
  ])
    assert.equal(floorObstacleError([box], [line]), '');
});

test('concave boundaries test every interval rather than a bounding box or the midpoint alone', () => {
  const u = points([
    [100, 100],
    [500, 100],
    [500, 500],
    [400, 500],
    [400, 200],
    [200, 200],
    [200, 500],
    [100, 500],
  ]);
  assert.equal(segmentEntersPolygon({ x: 220, y: 300 }, { x: 380, y: 300 }, u), false);
  assert.equal(segmentEntersPolygon({ x: 0, y: 300 }, { x: 600, y: 300 }, u), true);
  assert.equal(segmentEntersPolygon({ x: 200, y: 250 }, { x: 400, y: 250 }, u), false);
});

test('new polygons cannot overlap or surround existing regions, but can share an edge', () => {
  const overlap = region('Mới', [
    [250, 250],
    [400, 250],
    [400, 400],
    [250, 400],
  ]);
  const enclosing = region('Bao quanh', [
    [40, 40],
    [400, 40],
    [400, 400],
    [40, 400],
  ]);
  const adjacent = region('Liền kề', [
    [300, 100],
    [500, 100],
    [500, 300],
    [300, 300],
  ]);
  assert.match(floorObstacleError([box, overlap], []), /chồng/);
  assert.match(floorObstacleError([box, enclosing], []), /chồng/);
  assert.equal(floorObstacleError([box, adjacent], []), '');
});

test('the same checks protect work areas, edits and newly drawn regions around existing walls', () => {
  for (const category of [
    'WORK_ACOUSTIC',
    'WORK_ELECTRIC',
    'SPARE_PART',
    'ACCESSORY',
    'LIQUIDATION',
  ]) {
    const area = { ...box, category };
    assert.match(floorObstacleError([area], [wall(120, 120, 280, 280)]), /Đàn cơ/);
    assert.match(
      floorObstacleError([area, { ...box, id: 'moved', name: 'Di chuyển', x: 150 }], []),
      /chồng/,
    );
  }
  assert.equal(floorObstacleError([box], [wall(350, 120, 350, 280)]), '');
  const expanded = region('Mở rộng', [
    [100, 100],
    [400, 100],
    [400, 300],
    [100, 300],
  ]);
  assert.match(floorObstacleError([expanded], [wall(350, 120, 350, 280)]), /Mở rộng/);
});

test('the reference layout remains valid with boundary walls and work areas', () => {
  assert.equal(validateFloorPlan(referenceFloorPlan()), '');
});

test('accessory and liquidation locations are pinned to their whole zone', () => {
  for (const [category, name, zone] of [
    ['ACCESSORY', 'Khu vực Phụ Kiện', 'Phụ kiện'],
    ['LIQUIDATION', 'Khu vực Đàn Thanh Lý', 'Thanh lý'],
  ]) {
    const area = { ...box, name, category };
    const location = { locationId: 10, locationType: 'INSTRUMENT', zone, aisle: 'Dãy cũ' };
    const legacyRow = { locationIds: [10], areaId: area.id, category };
    const document = { ...blankFloorPlan(), areas: [area] };
    assert.equal(findFloorLocationBounds(document, [location], { id: 10 }), area);
    assert.equal(
      findFloorLocationBounds({ ...document, rows: [legacyRow] }, [location], { id: 10 }),
      area,
    );
    assert.equal(compatibleFloorRow({ locationIds: [] }, area), false);
    assert.equal(compatibleFloorRow(legacyRow, area), true);
  }
});
