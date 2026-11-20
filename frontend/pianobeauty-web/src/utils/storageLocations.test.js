import test from 'node:test';
import assert from 'node:assert/strict';
import { archivedCellsInActiveRows } from './storageLocations.js';

test('keeps only archived instrument cells belonging to an active row', () => {
  const active = [{ locationId: 1, locationType: 'INSTRUMENT', zone: 'A', aisle: 'A1', rack: '1' }];
  const archived = [
    { locationId: 2, locationType: 'INSTRUMENT', zone: 'A', aisle: 'A1', rack: '2' },
    { locationId: 3, locationType: 'INSTRUMENT', zone: 'B', aisle: 'B1', rack: '1' },
    { locationId: 4, locationType: 'ACCESSORY', zone: 'Phụ kiện', aisle: null, rack: null },
  ];
  assert.deepEqual(archivedCellsInActiveRows(active, archived, loc => loc.zone).map(loc => loc.locationId), [2]);
  assert.deepEqual(archivedCellsInActiveRows([], archived, loc => loc.zone), []);
});
