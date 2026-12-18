import test from 'node:test';
import assert from 'node:assert/strict';
import { floorLayoutHasStock, floorObjectHasStock } from './floorStorageRows.js';

test('blocks removing the area and row containing a stocked rack', () => {
  const area = { id: 'area', name: 'Khu linh kiện' };
  const row = { id: 'row', areaId: 'area', locationIds: [1, 2] };
  const locations = [
    { locationId: 1, zone: 'Khu linh kiện' },
    { locationId: 2, zone: 'Khu linh kiện' },
  ];
  const plan = { rows: [row] };
  assert.equal(floorObjectHasStock('areas', area, plan, locations, { 1: 1 }), true);
  assert.equal(floorObjectHasStock('rows', row, plan, locations, { 1: 1 }), true);
  assert.equal(floorObjectHasStock('areas', area, plan, locations, {}), false);
});

test('blocks clearing the layout for stocked areas or reserved positions', () => {
  const plan = {
    areas: [
      { id: 'a', name: 'Phụ kiện' },
      { id: 'b', name: 'Linh kiện' },
    ],
    rows: [
      { areaId: 'b', locationIds: [2] },
      { areaId: null, locationIds: [3] },
    ],
  };
  const locations = [
    { locationId: 1, zone: 'Phụ kiện' },
    { locationId: 2, zone: 'Linh kiện' },
    { locationId: 3, zone: 'Chưa bố trí' },
  ];
  assert.equal(floorLayoutHasStock(plan, locations, { 1: 1 }), true);
  assert.equal(floorLayoutHasStock(plan, locations, { 2: 1 }), true);
  assert.equal(
    floorLayoutHasStock(
      plan,
      locations.map((loc) => (loc.locationId === 2 ? { ...loc, instrumentHold: {} } : loc)),
      {},
    ),
    true,
  );
  assert.equal(floorLayoutHasStock(plan, locations, { 3: 1 }), false);
  assert.equal(floorLayoutHasStock(plan, locations, {}), false);
});

test('detects stock in an open area and reserved positions', () => {
  const area = { id: 'area', name: 'Phụ kiện' };
  const locations = [{ locationId: 3, zone: 'phụ kiện', instrumentHold: {} }];
  assert.equal(floorObjectHasStock('areas', area, { rows: [] }, locations, {}), true);
  assert.equal(floorObjectHasStock('tags', area, { rows: [] }, locations, { 3: 1 }), false);
});
