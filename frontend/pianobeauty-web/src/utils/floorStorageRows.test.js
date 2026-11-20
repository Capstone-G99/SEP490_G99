import test from 'node:test';
import assert from 'node:assert/strict';
import { floorObjectHasStock } from './floorStorageRows.js';

test('blocks removing the area and row containing a stocked rack', () => {
  const area = { id: 'area', name: 'Khu linh kiện' };
  const row = { id: 'row', areaId: 'area', locationIds: [1, 2] };
  const locations = [{ locationId: 1, zone: 'Khu linh kiện' }, { locationId: 2, zone: 'Khu linh kiện' }];
  const plan = { rows: [row] };
  assert.equal(floorObjectHasStock('areas', area, plan, locations, { 1: 1 }), true);
  assert.equal(floorObjectHasStock('rows', row, plan, locations, { 1: 1 }), true);
  assert.equal(floorObjectHasStock('areas', area, plan, locations, {}), false);
});

test('detects stock in an open area and reserved positions', () => {
  const area = { id: 'area', name: 'Phụ kiện' };
  const locations = [{ locationId: 3, zone: 'phụ kiện', instrumentHold: {} }];
  assert.equal(floorObjectHasStock('areas', area, { rows: [] }, locations, {}), true);
  assert.equal(floorObjectHasStock('tags', area, { rows: [] }, locations, { 3: 1 }), false);
});
