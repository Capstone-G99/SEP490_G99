import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areaPoints,
  polygonBounds,
  polygonError,
  polygonContainsBox,
  polygonsOverlap,
  polygonLabelPosition,
  pointInPolygon,
  transformFloorArea,
} from './floorGeometry.js';
import {
  blankFloorPlan,
  resizeFloorRow,
  resizeFloorArea,
  moveFloorRow,
  validateFloorPlan,
} from './warehouseFloorPlan.js';
const pts = (values) => values.map(([x, y]) => ({ x, y }));
const lShape = pts([
  [20, 20],
  [420, 20],
  [420, 120],
  [120, 120],
  [120, 420],
  [20, 420],
]);
const area = {
  id: 'a',
  name: 'Đàn cơ',
  category: 'ACOUSTIC',
  ...polygonBounds(lShape),
  points: lShape,
};
const plan = { ...blankFloorPlan(), areas: [area] };
const row = {
  id: 'r',
  name: 'A1',
  areaId: 'a',
  x: 40,
  y: 40,
  width: 120,
  height: 60,
  locationIds: [],
  count: 6,
  capacity: 10,
};

test('valid concave polygon and both windings are accepted; crossings and doubled edges are rejected', () => {
  assert.equal(polygonError(lShape), '');
  assert.equal(polygonError([...lShape].reverse()), '');
  assert.ok(
    polygonError(
      pts([
        [0, 0],
        [300, 300],
        [0, 300],
        [300, 0],
      ]),
    ),
  );
  assert.ok(
    polygonError(
      pts([
        [0, 0],
        [300, 0],
        [100, 0],
        [300, 300],
        [0, 300],
      ]),
    ),
  );
});
test('legacy rectangles are readable, but a row cannot occupy the missing part of a concave polygon', () => {
  assert.equal(areaPoints({ x: 20, y: 20, width: 400, height: 300 }).length, 4);
  assert.equal(polygonContainsBox(lShape, { x: 40, y: 40, width: 200, height: 60 }), true);
  assert.equal(polygonContainsBox(lShape, { x: 200, y: 200, width: 80, height: 80 }), false);
  const uShape = pts([
    [0, 0],
    [400, 0],
    [400, 400],
    [300, 400],
    [300, 100],
    [100, 100],
    [100, 400],
    [0, 400],
  ]);
  assert.equal(polygonContainsBox(uShape, { x: 50, y: 200, width: 300, height: 50 }), false);
  const triangle = pts([
    [300, 0],
    [600, 400],
    [0, 400],
  ]);
  assert.equal(pointInPolygon(polygonLabelPosition(triangle), triangle), true);
});
test('overlap checks use polygon interiors, allowing adjacent regions and interlocking bounding boxes', () => {
  const gap = pts([
    [140, 140],
    [400, 140],
    [400, 400],
    [140, 400],
  ]);
  assert.equal(polygonsOverlap(lShape, gap), false);
  assert.equal(polygonsOverlap(lShape, lShape), true);
  assert.equal(polygonsOverlap(lShape, [...lShape].reverse()), true);
  assert.equal(
    polygonsOverlap(
      pts([
        [0, 0],
        [100, 0],
        [100, 100],
        [0, 100],
      ]),
      pts([
        [100, 0],
        [200, 0],
        [200, 100],
        [100, 100],
      ]),
    ),
    false,
  );
  assert.equal(
    polygonsOverlap(
      lShape,
      pts([
        [100, 40],
        [200, 40],
        [200, 80],
        [100, 80],
      ]),
    ),
    true,
  );
});
test('moving and scaling an area preserves all polygon vertices', () => {
  const moved = transformFloorArea(area, { x: 120, y: 120, width: 800 });
  assert.deepEqual(moved.points[0], { x: 120, y: 120 });
  assert.deepEqual(moved.points[1], { x: 920, y: 120 });
  assert.equal(polygonError(moved.points), '');
});
test('resizing an area keeps its opposite corner and protects contained rows and obstacles', () => {
  const withRow = { ...plan, rows: [row] };
  const expanded = resizeFloorArea(area, 'se', 100, 100, withRow);
  assert.equal(expanded.x, area.x);
  assert.equal(expanded.width, area.width + 100);
  assert.equal(expanded.points.length, area.points.length);
  assert.equal(resizeFloorArea(area, 'nw', 200, 200, withRow), area);
  const neighbor = { ...area, id: 'b', x: 500, points: area.points.map((p) => ({ ...p, x: p.x + 480 })) };
  assert.equal(resizeFloorArea(area, 'se', 200, 0, { ...plan, areas: [area, neighbor] }), area);
});
test('resizing edges/corners anchors the opposite side, respects minimum size and does not change cell count', () => {
  let next = resizeFloorRow(row, 'e', 40, 0, plan);
  assert.equal(next.x, row.x);
  assert.equal(next.width, 160);
  assert.equal(next.count, 6);
  next = resizeFloorRow(row, 'w', 40, 0, plan);
  assert.equal(next.x, 80);
  assert.equal(next.x + next.width, row.x + row.width);
  next = resizeFloorRow(row, 'nw', 500, 500, plan);
  assert.equal(next.width, 40);
  assert.equal(next.height, 40);
});
test('a resize stops at the concave boundary and remains valid when saved', () => {
  const next = resizeFloorRow(row, 's', 0, 300, plan);
  assert.ok(next.y + next.height <= 120.001);
  assert.equal(polygonContainsBox(lShape, next), true);
  assert.equal(validateFloorPlan({ ...plan, rows: [next] }), '');
});
test('grid snapping can be disabled independently of grid visibility', () => {
  const snapped = moveFloorRow(row, 43, 43, plan);
  assert.equal(snapped.x, 40);
  assert.equal(snapped.y, 40);
  const free = moveFloorRow(row, 43, 43, { ...plan, snapToGrid: false, showGrid: false });
  assert.equal(free.x, 43);
  assert.equal(free.y, 43);
  assert.equal(resizeFloorRow(row, 'e', 7, 0, { ...plan, snapToGrid: false }).width, 127);
});
