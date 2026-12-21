import test from 'node:test';
import assert from 'node:assert/strict';
import { documentDate, parseOcrHeader } from './pdfOcrHeader.js';
import { mergeImportOcrPage } from './pdfImportReview.js';

test('contract date picker preserves the calendar day', () => {
  for (const input of ['September 4, 2026', '2026-09-04', '2026-09-04T00:00:00+07:00']) {
    assert.equal(documentDate(input), '2026-09-04');
  }
  assert.equal(documentDate('February 30, 2026'), '');
});

test('contract 200007 ignores OCR strokes between month and day', () => {
  const header = parseOcrHeader([
    'JRA NO: ses 200007 io eapestiace 11 DATE: | September I 11 15, 2026',
    'FROM: YOKOHAMA DATE OF SHIPMENT: October 2026',
  ]);
  assert.equal(header.date, '2026-09-15');
  assert.equal(parseOcrHeader(['DATE: September 11, 2026']).date, '2026-09-11');
  assert.equal(parseOcrHeader(['DATE: September I 11 31, 2026']).date, '');
});

test('header reads seller, wrapped buyer, document date and currency from image text', () => {
  const result = parseOcrHeader([
    'EXAMPLE INC.',
    'SALES CONTRACT',
    'NO: EP-123 DATE: September 15, 2026',
    'MESSERS: BUYER TRADING',
    'LIMITED COMPANY',
    'ADDRESS: Tokyo',
    'DATE OF SHIPMENT: October 2026',
    'PRICE (JP YEN)',
  ]);
  assert.equal(result.sellerName, 'EXAMPLE INC.');
  assert.equal(result.buyerName, 'BUYER TRADING LIMITED COMPANY');
  assert.equal(result.date, '2026-09-15');
  assert.equal(result.currency, 'JPY');
  assert.equal(parseOcrHeader(['DATE: February 30, 2026']).date, '');
  assert.equal(parseOcrHeader(['DATE OF SHIPMENT: September 15, 2026']).date, '');
  assert.equal(parseOcrHeader(['PRICE JPY USD']).currency, '');
  assert.equal(parseOcrHeader([]).sellerName, '');
});

test('OCR header fills blank fields and preserves native values and manual edits on retry', () => {
  const draft = {
    invoiceDate: '',
    sellerName: 'Native seller',
    buyerName: '',
    currency: '',
    items: [],
    pdfReview: {
      pages: [{ number: 1, status: 'pending' }],
      rows: [],
      nextId: 1,
      headerEdited: { buyerName: true },
    },
  };
  const header = {
    date: '2026-09-15',
    sellerName: 'OCR seller',
    buyerName: 'OCR buyer',
    currency: 'JPY',
  };
  const next = mergeImportOcrPage(draft, 1, { rows: [], header });
  assert.equal(next.invoiceDate, '2026-09-15');
  assert.equal(next.sellerName, 'Native seller');
  assert.equal(next.buyerName, '');
  assert.equal(next.currency, 'JPY');
  assert.equal(next.pdfReview.headerOcr, header);
  assert.equal(draft.invoiceDate, '');
});
