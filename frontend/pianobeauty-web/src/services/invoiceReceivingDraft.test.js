import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoiceReceivingDraftRecord,
  readInvoiceReceivingDraftRecords,
  isInvoiceReceivingDraft,
  otherDraftPianoLocations,
  pianoReservationTimes,
} from './invoiceReceivingDraft.js';

const invoice = {
  invoiceId: 5,
  invoiceNo: 'EP-261003',
  contractNo: 'EP-261003',
  sellerName: 'EPCO',
  status: 'AwaitingReceiving',
};
const secondInvoice = { invoiceId: 6, invoiceNo: 'EP-261004' };
const detectCategory = (item) => item.category ?? 'PIANO';

test('another draft hides every selected piano cell, including the first row and extra pianos', () => {
  const ids = [200, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  const first = buildInvoiceReceivingDraftRecord(invoice, {
    items: ids.map((locationId) => ({ locationId: String(locationId), category: 'PIANO' })),
    extraItems: [
      { locationId: 21 },
      { locationId: 22, category: 'ACCESSORY' },
      { locationId: 23, category: 'SPARE_PART' },
    ],
    extraItemForm: { locationId: 24, category: 'PIANO' },
  });
  const held = otherDraftPianoLocations(secondInvoice, [first], [first], detectCategory);
  assert.deepEqual([...held.keys()], [...ids, 21]);
  assert.equal(held.get(200), invoice.invoiceNo);
  assert.equal(otherDraftPianoLocations(invoice, [first], [], detectCategory).size, 0);
  assert.equal(otherDraftPianoLocations(secondInvoice, [], [], detectCategory).size, 0);
  const receipt = { invoiceNo: invoice.invoiceNo, status: 'Completed' };
  assert.equal(otherDraftPianoLocations(secondInvoice, [first], [receipt], detectCategory).size, 0);
});

test('legacy duplicates prefer the earliest reservation and release a changed location', () => {
  const first = { items: [{ locationId: 200 }], extraItems: [], createdAt: '2026-12-18T01:00:00Z' };
  const later = { ...first, createdAt: '2026-12-18T02:00:00Z' };
  const updated = { ...first, updatedAt: '2026-12-18T03:00:00Z' };
  updated.pianoReservedAt = pianoReservationTimes(updated, first, detectCategory);
  const records = [
    buildInvoiceReceivingDraftRecord(secondInvoice, later),
    buildInvoiceReceivingDraftRecord(invoice, updated),
  ];
  assert.equal(otherDraftPianoLocations(invoice, records, [], detectCategory).size, 0);
  assert.equal(
    otherDraftPianoLocations(secondInvoice, records, [], detectCategory).get(200),
    invoice.invoiceNo,
  );
  const changed = { ...updated, items: [{ locationId: 11 }] };
  changed.pianoReservedAt = pianoReservationTimes(changed, updated, detectCategory);
  assert.deepEqual(changed.pianoReservedAt, { 11: changed.updatedAt });
  records[1] = buildInvoiceReceivingDraftRecord(invoice, changed);
  assert.deepEqual(
    [...otherDraftPianoLocations(secondInvoice, records, [], detectCategory).keys()],
    [11],
  );
});
const draft = {
  items: [{ id: 'piano-1', serialNo: '123', quantity: 1, category: 'PIANO', locationId: 8 }],
  extraItems: [
    {
      id: 'bench-1',
      usedInstrument: 'PIANO BENCH',
      quantity: 2,
      category: 'ACCESSORY',
      locationId: 9,
    },
  ],
  form: {
    receivedDate: '2026-11-07',
    containerName: 'CTN-TEST',
    notes: 'Giữ nguyên ghi chú',
    warehouseId: 'PianoBeauty',
  },
  extraItemForm: { modelNo: 'U1', serialNo: 'UNFINISHED', quantity: 1 },
  isAddingExtraItem: true,
  createdAt: '2026-11-07T01:00:00Z',
  updatedAt: '2026-11-07T02:00:00Z',
};
const storage = (entries) => {
  const data = new Map(entries);
  return {
    get length() {
      return data.size;
    },
    key: (index) => [...data.keys()][index],
    getItem: (key) => data.get(key) ?? null,
  };
};

test('a saved form appears as Draft with all products, quantities and notes', () => {
  const before = structuredClone(draft);
  const record = buildInvoiceReceivingDraftRecord(invoice, draft);
  assert.equal(record.status, 'Draft');
  assert.equal(record.isDraft, true);
  assert.equal(record.totalUnits, 3);
  assert.equal(record.allocatedCount, 2);
  assert.equal(record.notes, draft.form.notes);
  assert.equal(record.receivedDate, draft.form.receivedDate);
  assert.equal(record.createdAt, draft.createdAt);
  assert.deepEqual(record.items, [...draft.items, ...draft.extraItems]);
  assert.deepEqual(draft, before);
});

test('reloading saved drafts preserves form, locations and unfinished extra-item input', () => {
  const raw = JSON.stringify(draft);
  const saved = storage([['pb_invoice_receiving_draft_v1:EP-261003', raw]]);
  const records = readInvoiceReceivingDraftRecords([invoice], saved);
  assert.equal(records.length, 1);
  assert.equal(records[0].items[0].locationId, 8);
  assert.equal(records[0].status, 'Draft');
  assert.deepEqual(JSON.parse(saved.getItem('pb_invoice_receiving_draft_v1:EP-261003')), draft);
});

test('legacy keys using the invoice id are also loaded', () => {
  const records = readInvoiceReceivingDraftRecords(
    [invoice],
    storage([['pb_invoice_receiving_draft_v1:5', JSON.stringify(draft)]]),
  );
  assert.equal(records[0].invoiceNo, invoice.invoiceNo);
});

test('corrupt, orphaned, completed and cancelled drafts do not appear as active receipts', () => {
  const saved = storage([
    ['pb_invoice_receiving_draft_v1:bad', '{'],
    ['pb_invoice_receiving_draft_v1:OTHER', JSON.stringify(draft)],
    ['pb_invoice_receiving_draft_v1:EP-261003', JSON.stringify(draft)],
  ]);
  assert.equal(readInvoiceReceivingDraftRecords([invoice], saved).length, 1);
  for (const status of ['Completed', 'Cancelled'])
    assert.deepEqual(readInvoiceReceivingDraftRecords([{ ...invoice, status }], saved), []);
});

test('draft navigation recognizes new and legacy local drafts without treating server records as local drafts', () => {
  assert.equal(isInvoiceReceivingDraft(buildInvoiceReceivingDraftRecord(invoice, draft)), true);
  assert.equal(
    isInvoiceReceivingDraft({ receivingRecordId: 'DRAFT-EP-261003', status: 'Inspecting' }),
    true,
  );
  assert.equal(
    isInvoiceReceivingDraft({ receivingRecordId: 10, receivingCode: 'RCV-10', status: 'Draft' }),
    false,
  );
});
