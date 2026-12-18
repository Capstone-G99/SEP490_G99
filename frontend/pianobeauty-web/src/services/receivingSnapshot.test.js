import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getReceivingCondition,
  getReceivingLocation,
  formatReceivingLocation,
  snapshotReceivingLocation,
} from './receivingSnapshot.js';

test('completed receipt keeps Used after the instrument is reclassified or liquidated', () => {
  const receipt = [{ instrumentId: 20, serialNo: 'S20', condition: 'Used' }];
  for (const condition of ['New', 'Unrepairable', 'Used']) {
    assert.equal(
      getReceivingCondition({ instrumentId: 20, serialNumber: 'S20', condition }, receipt),
      'Used',
    );
  }
});

test('final receipt condition takes precedence over the original invoice', () => {
  assert.equal(
    getReceivingCondition(
      { instrumentId: 20, serialNumber: 'S20', condition: 'New' },
      [{ instrumentId: 20, condition: 'Unrepairable' }],
      [{ serialNo: 'S20', condition: 'Used' }],
    ),
    'Unrepairable',
  );
});

test('generated serial still matches receipt by instrument ID or inventory number', () => {
  assert.equal(
    getReceivingCondition({ instrumentId: 20, serialNumber: 'GENERATED', condition: 'New' }, [
      { instrumentId: 20, serialNo: '', condition: 'Used' },
    ]),
    'Used',
  );
  assert.equal(
    getReceivingCondition(
      { inventoryNumber: 'INS-20', serialNumber: 'GENERATED', condition: 'New' },
      [{ inventoryNumber: 'INS-20', serialNo: '', condition: 'Used' }],
    ),
    'Used',
  );
});

test('legacy receipt falls back to invoice condition, ignoring live warehouse condition', () => {
  assert.equal(
    getReceivingCondition(
      { serialNumber: ' s20 ', condition: 'Unrepairable' },
      [],
      [{ serialNo: 'S20', condition: 'New' }],
    ),
    'New',
  );
});

test('missing historical condition is explicit and never borrows current or unrelated condition', () => {
  assert.equal(
    getReceivingCondition({ serialNumber: '—', condition: 'Unrepairable' }, [
      { serialNo: '—', condition: 'New' },
    ]),
    'Chưa ghi nhận',
  );
  assert.equal(
    getReceivingCondition({ instrumentId: 20, serialNumber: 'S20', condition: 'New' }, [
      { instrumentId: 21, serialNo: 'S21', condition: 'Used' },
    ]),
    'Chưa ghi nhận',
  );
});

test('receipt keeps its original location after a piano is moved to liquidation', () => {
  const receipt = [
    { instrumentId: 20, locationId: 11, locationLabelAtReceiving: 'Khu đàn cũ › Dãy A › Ô 01' },
  ];
  const original = getReceivingLocation({ instrumentId: 20, locationId: 21 }, receipt);
  assert.equal(original.locationId, 11);
  assert.equal(
    formatReceivingLocation(original, [{ locationId: 21, zone: 'Thanh lý' }]),
    receipt[0].locationLabelAtReceiving,
  );
});

test('snapshot label survives location renaming, archival and deletion', () => {
  const received = snapshotReceivingLocation({ instrumentId: 20, locationId: 11 }, [
    { locationId: 11, zone: 'Đàn cũ', aisle: 'Dãy A', rack: '01' },
  ]);
  const reloaded = JSON.parse(JSON.stringify(received));
  for (const locations of [
    [],
    [{ locationId: 11, zone: 'Đổi tên', aisle: 'Dãy B', rack: '02', isActive: false }],
  ]) {
    assert.equal(formatReceivingLocation(reloaded, locations), 'Đàn cũ › Dãy A › Ô 01');
  }
});

test('accessory uses its own receipt location rather than its current warehouse location', () => {
  const receipt = [
    { accessoryId: 5, locationId: 12 },
    { accessoryId: 6, locationId: 13 },
  ];
  assert.equal(getReceivingLocation({ accessoryId: 6, locationId: 99 }, receipt).locationId, 13);
});

test('accessory receipt labels only show the zone, including older saved labels', () => {
  const item = { category: 'ACCESSORY', locationId: 11 };
  const locations = [{ locationId: 11, zone: 'Khu phụ kiện A', aisle: 'Dãy 1' }];
  assert.equal(formatReceivingLocation(item, locations), 'Khu phụ kiện A');
  assert.equal(
    formatReceivingLocation({
      ...item,
      locationLabelAtReceiving: 'Khu phụ kiện B › Dãy 2 › Vị trí 1',
    }),
    'Khu phụ kiện B',
  );
});

test('legacy location falls back to invoice; missing history does not use the live location', () => {
  assert.equal(
    getReceivingLocation(
      { serialNumber: 'S20', locationId: 99 },
      [],
      [{ serialNo: 'S20', locationId: 11 }],
    ).locationId,
    11,
  );
  const unknown = getReceivingLocation({ serialNumber: 'S20', locationId: 99 });
  assert.equal(unknown.locationId, null);
  assert.equal(formatReceivingLocation(unknown), 'Chưa ghi nhận');
});

test('spare part box snapshots keep their location labels without mutating form data', () => {
  const input = { locationId: 11, boxes: [{ locationId: 12 }] };
  const snapshot = snapshotReceivingLocation(input, [
    { locationId: 12, zone: 'Linh kiện', aisle: 'A', rack: '1' },
  ]);
  assert.equal(snapshot.boxes[0].locationLabelAtReceiving, 'Linh kiện › A › Ô 1');
  assert.equal(input.boxes[0].locationLabelAtReceiving, undefined);
});
