import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archivedCellsInActiveRows,
  isAvailableLiquidationLocation,
  pianoMechanism,
  storageLocationLabel,
} from './storageLocations.js';

test('receiving separates digital and acoustic upright pianos without forcing unknown models', () => {
  for (const name of ['DIGITAL PIANO', 'Digital Upright Piano', 'ELECTRIC ORGAN', 'Đàn điện'])
    assert.equal(pianoMechanism(name), 'ELECTRIC', name);
  for (const name of ['UPRIGHT PIANO', 'Acoustic piano', 'Đàn cơ'])
    assert.equal(pianoMechanism(name), 'ACOUSTIC', name);
  assert.equal(pianoMechanism('CA93'), null);
});

test('shows location names without technical codes', () => {
  assert.equal(
    storageLocationLabel({
      zone: 'Khu vực Phụ kiện',
      locationCode: 'PK-123',
      locationName: 'PK-123',
    }),
    'Khu vực Phụ kiện',
  );
  assert.equal(
    storageLocationLabel({ zone: 'Kho đàn', aisle: 'A1', rack: '2', locationCode: 'INS-123' }),
    'Kho đàn / A1 / 2',
  );
  assert.equal(storageLocationLabel({ locationCode: 'PK-123' }), 'Vị trí lưu kho');
});

test('allows shared liquidation areas with instruments while protecting occupied or reserved cells', () => {
  const area = {
    locationType: 'INSTRUMENT',
    locationCode: 'TL-1',
    rack: null,
    isActive: true,
    instrumentCount: 3,
  };
  assert.equal(isAvailableLiquidationLocation(area), true);
  assert.equal(isAvailableLiquidationLocation({ ...area, rack: '1' }), false);
  assert.equal(isAvailableLiquidationLocation({ ...area, rack: '1', instrumentCount: 0 }), true);
  assert.equal(
    isAvailableLiquidationLocation({ ...area, instrumentHold: { instrumentId: 7 } }),
    false,
  );
  assert.equal(isAvailableLiquidationLocation({ ...area, isActive: false }), false);
  assert.equal(isAvailableLiquidationLocation({ ...area, locationType: 'ACCESSORY' }), false);
});

test('keeps only archived instrument cells belonging to an active row', () => {
  const active = [{ locationId: 1, locationType: 'INSTRUMENT', zone: 'A', aisle: 'A1', rack: '1' }];
  const archived = [
    { locationId: 2, locationType: 'INSTRUMENT', zone: 'A', aisle: 'A1', rack: '2' },
    { locationId: 3, locationType: 'INSTRUMENT', zone: 'B', aisle: 'B1', rack: '1' },
    { locationId: 4, locationType: 'ACCESSORY', zone: 'Phụ kiện', aisle: null, rack: null },
  ];
  assert.deepEqual(
    archivedCellsInActiveRows(active, archived, (loc) => loc.zone).map((loc) => loc.locationId),
    [2],
  );
  assert.deepEqual(
    archivedCellsInActiveRows([], archived, (loc) => loc.zone),
    [],
  );
});
