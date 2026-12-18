import test from 'node:test';
import assert from 'node:assert/strict';
import { changeInvoiceDraftRow } from './invoiceDraftRows.js';
import { editImportItem } from './importItemDraft.js';
import { mergeImportOcrPage } from './pdfImportReview.js';

test('Invoice additions follow the last goods page and deletions retain source and OCR retry metadata', () => {
  const item = { usedInstrument: 'PIANO', serialNo: '001', quantity: 2, price: 100 };
  const draft = {
    items: [item, { ...item, serialNo: '002', quantity: 1 }],
    pdfReview: {
      nextId: 3,
      pages: [
        { number: 1, status: 'reviewed' },
        { number: 2, status: 'reviewed' },
        { number: 3, nonGoods: true },
      ],
      rows: [
        { id: 1, page: 1, method: 'ocr' },
        { id: 2, page: 2, method: 'ocr' },
      ],
    },
  };
  let next = changeInvoiceDraftRow(draft);
  assert.equal(next.items.length, 3);
  assert.equal(next.pdfReview.rows[2].page, 2);
  assert.equal(next.items[2].quantity, null);
  next = editImportItem(next, 2, 'quantity', 3);
  next = editImportItem(next, 2, 'price', 50);
  assert.equal(next.totalAmount, 450);
  next = changeInvoiceDraftRow(next, 0);
  assert.equal(next.totalAmount, 250);
  assert.equal(next.pdfReview.pages[0].removedRows[0].serial, '001');
  next = mergeImportOcrPage(next, 1, { rows: [{ item, cells: {}, reviewFields: [] }] });
  assert.equal(next.items.length, 2);
  assert.equal(draft.items.length, 2);
});

test('Invoice drafts without PDF metadata support adding and deleting rows', () => {
  const draft = { items: [{ usedInstrument: 'PIANO', quantity: 2, price: 100 }] };
  const added = changeInvoiceDraftRow(draft);
  assert.equal(added.items.length, 2);
  assert.equal(added.items[1].manuallyReviewed, true);
  const removed = changeInvoiceDraftRow(added, 0);
  assert.equal(removed.items.length, 1);
  assert.equal(removed.totalAmount, 0);
  assert.equal(removed.pdfReview, undefined);
});
