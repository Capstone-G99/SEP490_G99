import assert from 'node:assert/strict';
import test from 'node:test';
import { getPendingCompensation, matchCompensationItems } from './compensationMatching.js';
import { detectItemCategory } from './contractItemCategory.js';

const match = (shortage, incoming) =>
  matchCompensationItems(shortage, incoming, detectItemCategory, () => null);

test('matches piano model independently of serial, maker, year and condition', () => {
  const shortage = { modelNo: ' u3 ', serialNo: 'OLD', maker: 'A', year: 2001, condition: 'Used' };
  const replacement = { modelNo: 'U3', serialNo: 'NEW', maker: 'B', year: 2026, condition: 'New' };
  const otherModel = { modelNo: 'U3H', serialNo: 'OLD' };
  const blankModel = { serialNo: 'OLD' };
  const result = match([shortage], [otherModel, blankModel, replacement]);
  assert.equal(result.newToMissingMap.get(replacement), shortage);
  assert.equal(result.newToMissingMap.size, 1);
  assert.equal(replacement.serialNo, 'NEW');
});

test('counts quantities once and allocates free units before paid units', () => {
  const free = { modelNo: 'U3', quantity: 2, price: 0 };
  const paid = { modelNo: 'U3', quantity: 2, price: 100 };
  const result = match([{ modelNo: 'U3' }, { modelNo: 'U3', quantity: 2 }], [paid, free]);
  assert.equal(result.compensationByNew.get(free), 2);
  assert.equal(result.compensationByNew.get(paid), 1);
  assert.equal(result.remainingCount, 0);
});

test('uses the pending invoice once and excludes deducted, settled and other suppliers', () => {
  const pending = {
    sellerName: 'Piano Japan',
    contractNo: 'SC1',
    invoiceNo: 'INV1',
    receivingRecordId: 10,
    shortageResolution: 'compensation',
    pendingCompensationItems: [{ modelNo: 'U3', quantity: 2 }],
  };
  const invoices = [
    pending,
    { ...pending, invoiceNo: 'INV2', shortageResolution: 'deduct' },
    { ...pending, invoiceNo: 'INV3', compensationStatus: 'Settled' },
    { ...pending, invoiceNo: 'INV4', sellerName: 'Piano Japan 2' },
  ];
  const result = getPendingCompensation(
    { sellerName: ' piano  JAPAN ' },
    invoices,
    [pending],
    [pending],
  );
  assert.equal(result.totalMissingCount, 2);
  assert.equal(result.missingItems[0].sourceLabel, 'INV1');
  const partial = match(result.missingItems, [{ modelNo: 'U3', price: 100 }]);
  assert.equal(partial.chargedCount, 1);
  assert.equal(partial.remainingCount, 1);
});
