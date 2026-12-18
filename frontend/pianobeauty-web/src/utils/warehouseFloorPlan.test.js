import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blankFloorPlan,
  floorCategory,
  warehouseRows,
  mergeFloorRows,
  findFloorLocationBounds,
  moveFloorRow,
  validateFloorPlan,
  referenceFloorPlan,
  isStorageFloorArea,
  compatibleFloorRow,
  findFloorRowPlacement,
  fitsFloorArea,
} from './warehouseFloorPlan.js';

test('condition labels never guess acoustic or electric; explicit tags take priority', () => {
  assert.equal(floorCategory({ zone: 'Đàn Mới' }), 'LEGACY');
  assert.equal(floorCategory({ zone: 'Đàn Cũ' }), 'LEGACY');
  assert.equal(floorCategory({ zone: 'Khu A', description: '[cat:ELECTRIC]' }), 'ELECTRIC');
  assert.equal(floorCategory({ zone: 'Khu vực Đàn cơ' }), 'ACOUSTIC');
  assert.equal(floorCategory({ locationType: 'SPARE_PART' }), 'SPARE_PART');
});
test('all existing locations are grouped into complete rows and stale map IDs are reconciled', () => {
  const locations = [
    { locationId: 1, zone: 'A', aisle: '1' },
    { locationId: 2, zone: 'A', aisle: '1' },
    { locationId: 3, zone: 'B', aisle: '1' },
  ];
  assert.equal(warehouseRows(locations).length, 2);
  const plan = {
    ...blankFloorPlan(),
    rows: [{ id: 'r', name: 'Old name', locationIds: [1], areaId: 'a' }],
  };
  const merged = mergeFloorRows(plan, locations);
  assert.deepEqual(merged.rows[0].locationIds, [1, 2]);
  assert.equal(merged.rows[0].id, 'r');
  assert.equal(merged.rows.length, 2);
});
test('separate open storage areas do not create duplicate unplaced Dãy chung rows', () => {
  const locations = [
    { locationId: 1, locationType: 'ACCESSORY', zone: 'Phụ kiện 1' },
    { locationId: 2, locationType: 'ACCESSORY', zone: 'Phụ kiện 2' },
    {
      locationId: 3,
      locationType: 'INSTRUMENT',
      zone: 'Thanh lý',
      description: '[cat:LIQUIDATION]',
    },
  ];
  const plan = mergeFloorRows(
    {
      ...blankFloorPlan(),
      areas: [
        {
          id: 'a',
          name: 'Phụ kiện 1',
          category: 'ACCESSORY',
          x: 20,
          y: 20,
          width: 100,
          height: 100,
        },
        {
          id: 'b',
          name: 'Phụ kiện 2',
          category: 'ACCESSORY',
          x: 160,
          y: 20,
          width: 100,
          height: 100,
        },
        {
          id: 'c',
          name: 'Thanh lý',
          category: 'LIQUIDATION',
          x: 300,
          y: 20,
          width: 100,
          height: 100,
        },
      ],
    },
    locations,
  );
  assert.deepEqual(plan.rows, []);
  assert.equal(validateFloorPlan(plan), '');
});
test('location pins follow saved cell coordinates when two aisles have the same cell number', () => {
  const locations = [
    { locationId: 1, locationCode: 'WL-A-003', zone: 'Acoustic', aisle: 'A', rack: '3' },
    {
      locationId: 2,
      locationCode: 'WL-B-003',
      zone: 'Acoustic',
      aisle: 'B',
      rack: '3',
      description: '[grid:0,1]',
    },
    {
      locationId: 3,
      locationCode: 'WL-B-001',
      zone: 'Acoustic',
      aisle: 'B',
      rack: '1',
      description: '[grid:0,0]',
    },
    { locationId: 4, locationCode: 'WL-C-003', zone: 'Acoustic', aisle: 'C', rack: '3' },
  ];
  const plan = mergeFloorRows(
    {
      ...blankFloorPlan(),
      areas: [{ id: 'acoustic', category: 'ACOUSTIC' }],
      rows: [
        { id: 'a', areaId: 'acoustic', locationIds: [1], x: 20, y: 20, width: 160, height: 80 },
        { id: 'b', areaId: 'acoustic', locationIds: [2, 3], x: 220, y: 20, width: 160, height: 80 },
      ],
    },
    locations,
  );

  const target = findFloorLocationBounds(plan, locations, { code: 'WL-B-003' });
  assert.deepEqual(target, findFloorLocationBounds(plan, locations, { id: '2' }));
  assert.ok(target.x > 220);
  assert.ok(target.y > findFloorLocationBounds(plan, locations, { id: 3 }).y);
  assert.equal(findFloorLocationBounds(plan, locations, { id: 4 }), null);
});
test('a container location ID pins its own rack inside the spare part aisle', () => {
  const locations = [1, 2].map((locationId) => ({
    locationId,
    locationType: 'SPARE_PART',
    zone: 'Parts',
    aisle: 'A',
    rack: String(locationId),
  }));
  const plan = mergeFloorRows(
    {
      ...blankFloorPlan(),
      areas: [{ id: 'parts', category: 'SPARE_PART' }],
      rows: [
        { id: 'a', areaId: 'parts', locationIds: [1, 2], x: 20, y: 20, width: 180, height: 70 },
      ],
    },
    locations,
  );
  const firstRack = findFloorLocationBounds(plan, locations, { id: 1 });
  const selectedRack = findFloorLocationBounds(plan, locations, { id: 2 });
  assert.equal(selectedRack.id, 2);
  assert.ok(selectedRack.x >= firstRack.x + firstRack.width);
});

test('repair workspace locations point to the matching area without creating storage rows', () => {
  const electric = {
    id: 'electric',
    category: 'WORK_ELECTRIC',
    x: 20,
    y: 20,
    width: 180,
    height: 70,
  };
  const acoustic = {
    id: 'acoustic',
    category: 'WORK_ACOUSTIC',
    x: 240,
    y: 20,
    width: 180,
    height: 70,
  };
  const locations = [
    { locationId: 1, locationCode: 'WORK_ELECTRIC', locationType: 'REPAIR_WORKSPACE' },
  ];
  const plan = mergeFloorRows({ ...blankFloorPlan(), areas: [electric, acoustic] }, locations);
  assert.deepEqual(plan.rows, []);
  assert.deepEqual(findFloorLocationBounds(plan, locations, { id: 1 }), electric);
  assert.deepEqual(findFloorLocationBounds(plan, [], { code: 'WORK_ACOUSTIC' }), acoustic);
});

test('picking workspace maps to its floor area and is not a storage row', () => {
  const picking = {
    id: 'picking',
    name: 'Khu vực soạn hàng',
    category: 'WORK_PICKING',
    x: 20,
    y: 20,
    width: 180,
    height: 100,
  };
  const locations = [
    { locationId: 9, locationCode: 'WORK_PICKING', locationType: 'PICKING_WORKSPACE' },
  ];
  const plan = mergeFloorRows({ ...blankFloorPlan(), areas: [picking] }, locations);
  assert.deepEqual(plan.rows, []);
  assert.deepEqual(findFloorLocationBounds(plan, locations, { id: 9 }), picking);
  assert.equal(isStorageFloorArea(picking), false);
});

test('row placement snaps, clamps, and only accepts the whole row in a compatible area', () => {
  const plan = {
    ...blankFloorPlan(),
    areas: [{ id: 'a', category: 'ACOUSTIC', x: 20, y: 20, width: 400, height: 300 }],
  };
  const row = {
    x: 0,
    y: 0,
    width: 160,
    height: 80,
    locationIds: [1],
    sourceType: 'INSTRUMENT',
    category: 'LEGACY',
  };
  assert.equal(moveFloorRow(row, 45, 58, plan).areaId, 'a');
  assert.equal(moveFloorRow(row, -100, 20, plan).areaId, null);
  assert.equal(moveFloorRow({ ...row, sourceType: 'SPARE_PART' }, 40, 60, plan).areaId, null);
});
test('new unplaced rows and overlapping rows cannot be saved', () => {
  const row = {
    id: 'r',
    name: 'A1',
    areaId: null,
    x: 40,
    y: 50,
    width: 100,
    height: 60,
    count: 6,
    capacity: 10,
    locationIds: [],
  };
  assert.ok(validateFloorPlan({ ...blankFloorPlan(), rows: [row] }));
  const plan = {
    ...blankFloorPlan(),
    areas: [
      { id: 'a', name: 'Đàn cơ', category: 'ACOUSTIC', x: 20, y: 20, width: 500, height: 300 },
    ],
    rows: [
      { ...row, areaId: 'a' },
      { ...row, id: 'r2', name: 'A2', areaId: 'a' },
    ],
  };
  assert.match(validateFloorPlan(plan), /chồng/);
});
test('reference drawing has walls, doors, mechanism areas and no inventory', () => {
  const plan = referenceFloorPlan();
  assert.ok(plan.walls.length);
  assert.ok(plan.tags.some((t) => t.kind === 'DOOR'));
  assert.deepEqual(
    plan.areas.map((a) => a.category),
    ['ACOUSTIC', 'ELECTRIC', 'WORK_ACOUSTIC', 'WORK_ELECTRIC'],
  );
  assert.deepEqual(plan.rows, []);
  assert.equal(validateFloorPlan(plan), '');
});
test('working areas are saved as empty polygons and never offered as storage', () => {
  for (const category of ['WORK_ACOUSTIC', 'WORK_ELECTRIC']) {
    const area = {
      id: 'work',
      name: 'Khu làm đàn',
      category,
      x: 20,
      y: 20,
      width: 500,
      height: 400,
    };
    assert.equal(isStorageFloorArea(area), false);
    assert.equal(validateFloorPlan({ ...blankFloorPlan(), areas: [area] }), '');
    for (const row of [
      { locationIds: [] },
      { locationIds: [1], sourceType: 'INSTRUMENT' },
      { locationIds: [1], sourceType: 'SPARE_PART' },
    ]) {
      assert.equal(compatibleFloorRow(row, area), false);
      assert.equal(
        moveFloorRow({ ...row, width: 100, height: 60 }, 40, 40, {
          ...blankFloorPlan(),
          areas: [area],
        }).areaId,
        null,
      );
    }
  }
});
test('a row already bound to a working area is rejected before save', () => {
  const plan = {
    ...blankFloorPlan(),
    areas: [
      {
        id: 'work',
        name: 'Khu làm đàn',
        category: 'WORK_ACOUSTIC',
        x: 20,
        y: 20,
        width: 500,
        height: 400,
      },
    ],
    rows: [
      {
        id: 'r',
        name: 'A1',
        areaId: 'work',
        x: 40,
        y: 40,
        width: 100,
        height: 60,
        count: 6,
        capacity: 10,
        locationIds: [],
      },
    ],
  };
  assert.match(validateFloorPlan(plan), /khu vực phù hợp/);
});
test('screenshot regression: a 120 × 160 spare-part area accepts a two-rack row on a 40-unit grid', () => {
  const area = {
    id: 'parts',
    name: 'Khu vực Linh kiện',
    category: 'SPARE_PART',
    x: 240,
    y: 280,
    width: 120,
    height: 160,
  };
  const row = {
    id: 'new',
    name: 'LK1',
    x: 0,
    y: 0,
    width: 160,
    height: 80,
    count: 2,
    capacity: 10,
    locationIds: [],
    areaId: null,
  };
  const plan = { ...blankFloorPlan(), gridSize: 40, areas: [area] };
  const placed = findFloorRowPlacement(row, 'parts', plan);
  assert.ok(placed);
  assert.ok(fitsFloorArea(placed, area));
  assert.equal(placed.count, 2);
  assert.equal(placed.capacity, 10);
  assert.equal(validateFloorPlan({ ...plan, rows: [placed] }), '');
  assert.equal(row.width, 160);
});
test('placement keeps the preferred footprint in a roomy area and never changes existing location IDs', () => {
  const area = { id: 'a', name: 'Cơ', category: 'ACOUSTIC', x: 20, y: 20, width: 500, height: 400 };
  const row = {
    id: 'r',
    name: 'A1',
    width: 160,
    height: 80,
    count: 6,
    capacity: 10,
    sourceType: 'INSTRUMENT',
    locationIds: [1, 2, 3, 4, 5, 6],
  };
  const placed = findFloorRowPlacement(row, 'a', { ...blankFloorPlan(), areas: [area] });
  assert.equal(placed.width, 160);
  assert.equal(placed.height, 80);
  assert.deepEqual(placed.locationIds, row.locationIds);
  assert.equal(placed.count, 6);
});
test('placement can shrink into free space without overlapping an existing row', () => {
  const area = { id: 'a', name: 'Cơ', category: 'ACOUSTIC', x: 0, y: 0, width: 200, height: 80 };
  const occupied = {
    id: 'old',
    name: 'A1',
    areaId: 'a',
    x: 0,
    y: 0,
    width: 160,
    height: 80,
    count: 6,
    capacity: 10,
    locationIds: [],
  };
  const row = {
    id: 'new',
    name: 'A2',
    width: 160,
    height: 80,
    count: 6,
    capacity: 10,
    locationIds: [],
  };
  const plan = { ...blankFloorPlan(), areas: [area], rows: [occupied] };
  const placed = findFloorRowPlacement(row, 'a', plan);
  assert.ok(placed);
  assert.equal(placed.x, 160);
  assert.equal(placed.width, 40);
  assert.equal(validateFloorPlan({ ...plan, rows: [occupied, placed] }), '');
});
test('boundary placement avoids false full errors when a coarse grid has no point inside a small area', () => {
  const area = {
    id: 'a',
    name: 'Phụ kiện',
    category: 'ACCESSORY',
    x: 15,
    y: 25,
    width: 40,
    height: 40,
  };
  const placed = findFloorRowPlacement(
    { id: 'r', name: 'PK1', width: 160, height: 80, count: 1, locationIds: [] },
    'a',
    { ...blankFloorPlan(), gridSize: 100, areas: [area] },
  );
  assert.ok(placed);
  assert.deepEqual([placed.x, placed.y, placed.width, placed.height], [15, 25, 40, 40]);
});
test('placement uses the actual polygon, including small triangular and concave regions', () => {
  for (const area of [
    {
      id: 'a',
      name: 'Tam giác',
      category: 'ACOUSTIC',
      x: 20,
      y: 20,
      width: 80,
      height: 80,
      points: [
        { x: 20, y: 20 },
        { x: 100, y: 20 },
        { x: 20, y: 100 },
      ],
    },
    {
      id: 'a',
      name: 'Chữ L',
      category: 'ACOUSTIC',
      x: 20,
      y: 20,
      width: 400,
      height: 400,
      points: [
        { x: 20, y: 20 },
        { x: 420, y: 20 },
        { x: 420, y: 120 },
        { x: 120, y: 120 },
        { x: 120, y: 420 },
        { x: 20, y: 420 },
      ],
    },
  ]) {
    const plan = { ...blankFloorPlan(), areas: [area] };
    const placed = findFloorRowPlacement(
      { id: 'r', name: 'A1', width: 160, height: 80, count: 6, capacity: 10, locationIds: [] },
      'a',
      plan,
    );
    assert.ok(placed);
    assert.equal(validateFloorPlan({ ...plan, rows: [placed] }), '');
  }
});
test('a genuinely full area still rejects placement, and working areas never accept rows', () => {
  const area = { id: 'a', name: 'Cơ', category: 'ACOUSTIC', x: 0, y: 0, width: 40, height: 40 };
  const row = { id: 'new', name: 'A2', width: 160, height: 80, locationIds: [] };
  const plan = {
    ...blankFloorPlan(),
    areas: [area],
    rows: [{ id: 'old', areaId: 'a', x: 0, y: 0, width: 40, height: 40 }],
  };
  assert.equal(findFloorRowPlacement(row, 'a', plan), null);
  assert.equal(
    findFloorRowPlacement(row, 'a', {
      ...plan,
      rows: [],
      areas: [{ ...area, category: 'WORK_ACOUSTIC' }],
    }),
    null,
  );
});
