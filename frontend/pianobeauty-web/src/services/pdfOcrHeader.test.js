import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOcrHeader } from './pdfOcrHeader.js';
import { importRecognitionError, mergeImportOcrPage, requireRecognizedImport } from './pdfImportReview.js';

test('header reads seller, wrapped buyer, document date and currency from image text', () => {
  const result = parseOcrHeader([
    'EXAMPLE INC.',
    'SALES CONTRACT',
    'NO: EP-123 DATE: September 15, 2026',
    'MESSERS: BUYER TRADING',
    'LIMITED COMPANY',
    'ADDRESS: Tokyo',
    'Mã số thuế: 0202185970',
    'DATE OF SHIPMENT: October 2026',
    'PRICE (JP YEN)',
  ]);
  assert.equal(result.number, 'EP-123');
  assert.equal(result.sellerName, 'EXAMPLE INC.');
  assert.equal(result.buyerName, 'BUYER TRADING LIMITED COMPANY');
  assert.equal(result.buyerTaxCode, '0202185970');
  assert.equal(result.date, '2026-09-15');
  assert.equal(result.currency, 'JPY');
  assert.equal(parseOcrHeader(['DATE: February 30, 2026']).date, '');
  assert.equal(parseOcrHeader(['DATE OF SHIPMENT: September 15, 2026']).date, '');
  assert.equal(parseOcrHeader(['PRICE JPY USD']).currency, '');
  assert.equal(parseOcrHeader(['Ngày ký: 15/09/2026']).date, '2026-09-15');
  assert.equal(parseOcrHeader(['BUYER:', 'NO. INSTRUMENT MAKER', '1 PIANO']).buyerName, '');
  assert.equal(parseOcrHeader([]).sellerName, '');
});

test('document import rejects only when the whole header or the goods list is missing', async () => {
  const draft = {
    contractNo: 'EP-123',
    contractDate: '2026-09-15',
    sellerName: 'Default seller',
    currency: 'JPY',
    items: [],
    pdfReview: { headerTextFields: {} },
  };
  await assert.rejects(
    requireRecognizedImport(draft),
    /toàn bộ thông tin phần đầu.*số hợp đồng.*ngày ký.*bên bán.*tiền tệ.*bên mua.*mã số thuế.*danh sách hàng hóa.*Sales Contract/,
  );

  const recognizedHeader = { number: 'EP-123', date: '2026-09-15', sellerName: 'Seller Inc.', currency: 'JPY' };
  const errorForMissingItems =
    'Chưa nhận dạng được danh sách hàng hóa. Vui lòng kiểm tra lại file Sales Contract.';
  assert.equal(
    importRecognitionError({
      ...draft,
      sellerName: '',
      currency: '',
      pdfReview: { headerTextFields: recognizedHeader },
    }),
    errorForMissingItems,
  );
  draft.pdfReview.headerOcr = recognizedHeader;
  await assert.rejects(requireRecognizedImport(draft), /danh sách hàng hóa.*Sales Contract/);
  draft.items = [
    { usedInstrument: 'UPRIGHT PIANO', condition: 'Used', quantity: 4, price: 10 },
    { usedInstrument: 'PIANO BENCH', condition: 'Used', quantity: 8, price: 1 },
  ];
  const accessoryDraft = await requireRecognizedImport(draft);
  assert.deepEqual(accessoryDraft.items.map((item) => [item.category, item.quantity]), [
    ['ACCESSORY', 4], ['ACCESSORY', 8],
  ]);
  draft.pdfReview.defaultItemCondition = 'Used';
  const recognizedDraft = await requireRecognizedImport(draft);
  assert.deepEqual(recognizedDraft.items.map((item) => [item.category, item.quantity]), [
    ['PIANO', 1], ['ACCESSORY', 8],
  ]);
  assert.equal(recognizedDraft.totalAmount, 18);
  for (const [number, type] of [['contractNo', 'Sales Contract'], ['invoiceNo', 'Commercial Invoice']]) {
    const headerless = { [number]: 'EP-123', items: draft.items, pdfReview: { headerTextFields: {} } };
    assert.ok(importRecognitionError(headerless).includes(`kiểm tra lại file ${type}`));
    for (const headerTextFields of [
      { number: 'EP-123' },
      { date: '2026-09-15' },
      { sellerName: 'Seller Inc.' },
      { currency: 'JPY' },
      { buyerName: 'Buyer Inc.' },
      { buyerTaxCode: '0202185970' },
      { number: 'EP-123', buyerName: 'Buyer Inc.', buyerTaxCode: '0202185970' },
    ]) {
      assert.equal(importRecognitionError({ ...headerless, pdfReview: { headerTextFields } }), '');
    }
  }
  const tabular = { invoiceNo: 'EP-123', importSourceNumber: '', items: draft.items };
  assert.match(importRecognitionError(tabular), /toàn bộ thông tin phần đầu/);
  assert.equal(importRecognitionError({ ...tabular, importSourceNumber: 'EP-123' }), '');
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
    buyerTaxCode: '0202185970',
    currency: 'JPY',
  };
  const next = mergeImportOcrPage(draft, 1, { rows: [], header });
  assert.equal(next.invoiceDate, '2026-09-15');
  assert.equal(next.sellerName, 'Native seller');
  assert.equal(next.buyerName, '');
  assert.equal(next.buyerTaxCode, '0202185970');
  assert.equal(next.currency, 'JPY');
  assert.equal(next.pdfReview.headerOcr, header);
  assert.equal(draft.invoiceDate, '');
});
