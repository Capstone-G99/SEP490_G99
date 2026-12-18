import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeInspectionStatus,
  changeInspectionQuantity,
  isInspectionResultValid,
  groupInspectionLocations,
  getInspectionUnit,
  getInspectionInstrumentDetails,
} from './inventoryInspectionRules.js';

test('container quantity changes derive good, lost, shortage and surplus', () => {
  for (const previous of ['good', 'lost', 'shortage', 'surplus', 'damaged', 'damaged_box']) {
    for (const [qty, status] of [
      [10, 'good'],
      [0, 'lost'],
      [4, 'shortage'],
      [12, 'surplus'],
    ]) {
      const next = changeInspectionQuantity({ status: previous, note: 'Keep' }, String(qty), 10);
      assert.deepEqual(next, { actualQuantity: qty, status, note: 'Keep' });
      assert.equal(isInspectionResultValid(next, 10), true);
    }
  }
  assert.equal(changeInspectionQuantity({}, 0, 0).status, 'good');
  for (const value of ['', -1, 'invalid']) {
    const result = changeInspectionQuantity({ status: 'good' }, value, 10);
    assert.equal(result.status, '');
    assert.equal(isInspectionResultValid(result, 10), false);
  }
});

test('accessories only use good, shortage and surplus, including zero counted stock', () => {
  for (const [quantity, status] of [
    [0, 'shortage'],
    [4, 'shortage'],
    [10, 'good'],
    [12, 'surplus'],
  ]) {
    const result = changeInspectionQuantity({ status: 'lost', note: 'Keep' }, quantity, 10, true);
    assert.equal(result.status, status);
    assert.equal(result.note, 'Keep');
    assert.equal(isInspectionResultValid(result, 10, true), true);
  }
  assert.equal(changeInspectionQuantity({}, 0, 0, true).status, 'good');
  assert.equal(
    changeInspectionStatus({ actualQuantity: 0 }, 'shortage', 1, true).actualQuantity,
    0,
  );
  assert.equal(isInspectionResultValid({ status: 'shortage', actualQuantity: 0 }, 0, true), false);
  for (const status of ['lost', 'damaged', 'damaged_box']) {
    const current = { status: 'good', actualQuantity: 1 };
    assert.equal(changeInspectionStatus(current, status, 1, true), current);
    assert.equal(
      isInspectionResultValid({ status, actualQuantity: status === 'lost' ? 0 : 1 }, 1, true),
      false,
    );
  }
  assert.equal(changeInspectionQuantity({}, 0, 10).status, 'lost');
});

test('status selection keeps compatible counts and clears incompatible discrepancies', () => {
  assert.equal(changeInspectionStatus({ actualQuantity: 10 }, 'shortage', 10).actualQuantity, '');
  assert.equal(changeInspectionStatus({ actualQuantity: 0 }, 'shortage', 10).actualQuantity, '');
  assert.equal(changeInspectionStatus({ actualQuantity: 4 }, 'shortage', 10).actualQuantity, 4);
  assert.equal(changeInspectionStatus({ actualQuantity: 10 }, 'surplus', 10).actualQuantity, '');
  assert.equal(changeInspectionStatus({ actualQuantity: 12 }, 'surplus', 10).actualQuantity, 12);
  assert.equal(changeInspectionStatus({ actualQuantity: 12 }, 'good', 10).actualQuantity, 10);
  assert.equal(changeInspectionStatus({ actualQuantity: 12 }, 'lost', 10).actualQuantity, 0);
  for (const status of ['damaged', 'damaged_box']) {
    assert.equal(changeInspectionStatus({ actualQuantity: 0 }, status, 10).actualQuantity, 10);
    assert.equal(changeInspectionStatus({ actualQuantity: 4 }, status, 10).actualQuantity, 4);
  }
});

test('inconsistent or unknown submitted results are rejected', () => {
  for (const [status, actualQuantity] of [
    ['good', 4],
    ['lost', 1],
    ['shortage', 10],
    ['shortage', 12],
    ['surplus', 10],
    ['surplus', 4],
    ['damaged', 0],
    ['unknown', 10],
    ['shortage', ''],
  ]) {
    assert.equal(isInspectionResultValid({ status, actualQuantity }, 10), false);
  }
});

test('location hierarchy keeps identically named aisles in separate zones and sorts positions naturally', () => {
  const groups = groupInspectionLocations(
    [
      { locationId: 1, zone: 'Đàn', aisle: 'Dãy A', rack: '10', locationType: 'INSTRUMENT' },
      {
        locationId: 2,
        zone: 'Đàn',
        instrumentItems: [{ aisle: 'Dãy A' }],
        locationType: 'INSTRUMENT',
      },
      {
        locationId: 3,
        zone: 'Linh kiện',
        aisle: 'Dãy A',
        rack: 'Kệ 1',
        locationType: 'SPARE_PART',
      },
    ],
    [{ locationId: 2, rack: '2' }],
  );
  assert.equal(groups.length, 2);
  assert.deepEqual(
    groups[0].aisles[0].locations.map((loc) => loc.positionLabel),
    ['Ô 2', 'Ô 10'],
  );
  assert.equal(groups[1].aisles[0].locations[0].positionLabel, 'Kệ 1');
});

test('units use snapshot or matching catalog data instead of a hard-coded unit', () => {
  assert.equal(
    getInspectionUnit({ unit: 'Bộ', sparePartId: 1 }, [{ sparePartId: 1, unit: 'Cái' }]),
    'Bộ',
  );
  assert.equal(getInspectionUnit({ rawItem: { unit: 'Chiếc' } }), 'Chiếc');
  assert.equal(getInspectionUnit({ sparePartId: 1 }, [{ sparePartId: 1, unit: 'Mét' }]), 'Mét');
  assert.equal(getInspectionUnit({}, [{ unit: 'Cái' }]), 'Chưa có đơn vị');
});

test('location options only include assigned task locations despite a larger warehouse catalog', () => {
  const groups = groupInspectionLocations(
    [
      {
        locationId: 1,
        zone: 'Khu vực Linh kiện',
        aisle: 'Dãy Linh Kiện 1',
        rack: '5',
        locationType: 'SPARE_PART',
      },
      { locationId: 3, locationType: 'INSTRUMENT' },
    ],
    [
      { locationId: 1, zone: 'Khu vực Linh kiện', aisle: 'Dãy Linh Kiện 1', rack: '5' },
      { locationId: 2, zone: 'Khu vực Linh kiện', aisle: 'Dãy Linh Kiện 2', rack: '6' },
      { locationId: 3, zone: 'Khu vực Đàn cơ', aisle: 'Dãy Model 1', rack: '5' },
      { locationId: 4, zone: 'Khu vực Đàn điện', aisle: 'Dãy Model 2', rack: '1' },
    ],
  );
  assert.deepEqual(
    groups.map((group) => group.zone),
    ['Khu vực Đàn cơ', 'Khu vực Linh kiện'],
  );
  assert.deepEqual(
    groups.flatMap((group) => group.aisles.map((aisle) => aisle.aisle)),
    ['Dãy Model 1', 'Dãy Linh Kiện 1'],
  );
  assert.deepEqual(
    groups.flatMap((group) =>
      group.aisles.flatMap((aisle) => aisle.locations.map((loc) => loc.locationId)),
    ),
    [3, 1],
  );
  assert.deepEqual(
    groups.flatMap((group) =>
      group.aisles.flatMap((aisle) => aisle.locations.map((loc) => loc.positionLabel)),
    ),
    ['Ô 5', 'Kệ 5'],
  );
});

test('instrument identity supports existing raw snapshots, including liquidation pianos', () => {
  assert.deepEqual(
    getInspectionInstrumentDetails({
      serialNumber: '123',
      rawItem: { modelName: 'U3', brandName: 'Yamaha' },
    }),
    { model: 'U3', serial: '123', maker: 'Yamaha' },
  );
  assert.equal(getInspectionInstrumentDetails({ name: 'U1 - 123' }).model, 'U1');
});
