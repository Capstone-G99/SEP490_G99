import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAutomaticOcrPages,
  getOcrPages,
  hasScannedPdfContent,
  changeImportRow,
  importReviewIssue,
  markImportPage,
  mergeImportOcrPage,
  readImportPdf,
  withoutPdfReview,
} from './pdfImportReview.js';
import { editImportItem } from './importItemDraft.js';

test('OCR page retries preserve edits and deleted rows, keep page order and recalculate totals', () => {
  const item = { no: 1, usedInstrument: 'PIANO', serialNo: '001', quantity: 1, price: 2 };
  const result = {
    rows: [item, { ...item, no: 2, serialNo: '002' }].map((item) => ({
      item,
      cells: {},
      reviewFields: ['serialNo'],
    })),
  };
  const draft = {
    sellerName: 'Example seller',
    contractDate: '2026-12-14',
    currency: 'JPY',
    items: [item],
    pdfReview: {
      nextId: 2,
      pages: [
        { number: 1, status: 'pending' },
        { number: 2, status: 'read' },
      ],
      rows: [{ page: 2, id: 1, method: 'text' }],
    },
  };
  let next = mergeImportOcrPage(draft, 1, result);
  assert.equal(next.totalAmount, 6);
  const ids = next.pdfReview.rows.map((r) => r.id);
  next = editImportItem(next, 0, 'serialNo', '0001');
  next = editImportItem(next, 0, 'quantity', 3);
  next = changeImportRow(next, 1, 1);
  next = mergeImportOcrPage(next, 1, result);
  assert.deepEqual(
    next.items.map((i) => i.serialNo),
    ['0001', '001'],
  );
  assert.deepEqual(
    next.pdfReview.rows.map((r) => r.id),
    [ids[0], ids[2]],
  );
  assert.equal(next.totalAmount, 8);
  assert.match(importReviewIssue(next), /trang 1/);
  assert.equal(importReviewIssue(markImportPage(next, 1, 'reviewed')), '');
  assert.ok(!('pdfReview' in withoutPdfReview(next)));
  const failed = mergeImportOcrPage(next, 1, { rows: [], warning: 'Lỗi trang' });
  assert.deepEqual(failed.items, next.items);
  assert.equal(failed.pdfReview.pages[0].reason, 'Lỗi trang');
});

test('OCR fills missing text fields and matches a manually entered serial without duplicating it', () => {
  const item = { no: 1, usedInstrument: 'PIANO', serialNo: '001', quantity: null, price: 0 };
  let draft = {
    items: [item],
    pdfReview: {
      nextId: 2,
      pages: [{ number: 1, status: 'read' }],
      rows: [{ id: 1, page: 1, method: 'text' }],
    },
  };
  draft = changeImportRow(draft, 1);
  draft = editImportItem(draft, 1, 'serialNo', '002');
  draft = mergeImportOcrPage(draft, 1, {
    rows: [
      { item: { ...item, quantity: 1, price: 10 } },
      { item: { ...item, no: 2, serialNo: '002' } },
    ],
  });
  assert.equal(draft.items.length, 2);
  assert.equal(draft.items[0].price, 0);
  assert.equal(draft.items[0].quantity, 1);
  assert.equal(draft.pdfReview.rows[1].method, 'manual');
});

test('PDF saves require seller, document date and currency even with a native text layer', () => {
  const draft = {
    sellerName: 'Example',
    contractDate: '2026-12-14',
    currency: 'JPY',
    items: [{ usedInstrument: 'PIANO', quantity: 1, price: 0 }],
    pdfReview: { manualHeader: false, pages: [{ number: 1, status: 'read' }], rows: [{ page: 1 }] },
  };
  assert.equal(importReviewIssue(draft), '');
  for (const field of ['sellerName', 'contractDate', 'currency']) {
    assert.match(importReviewIssue({ ...draft, [field]: '' }), /Điền bên bán/);
  }
});

test('scan row controls stay available after OCR and page confirmation', () => {
  assert.equal(
    hasScannedPdfContent({
      pages: [{ classification: 'SCAN_NO_TEXT', status: 'reviewed' }],
      rows: [],
    }),
    true,
  );
  assert.equal(
    hasScannedPdfContent({
      pages: [{ classification: 'NATIVE_TEXT_USABLE', ocrAttempted: true, status: 'reviewed' }],
      rows: [],
    }),
    true,
  );
  assert.equal(
    hasScannedPdfContent({
      pages: [{ classification: 'NATIVE_TEXT_USABLE', status: 'read' }],
      rows: [{ method: 'ocr' }],
    }),
    true,
  );
  assert.equal(
    hasScannedPdfContent({
      pages: [{ classification: 'NATIVE_TEXT_USABLE', status: 'read' }],
      rows: [{ method: 'text' }],
    }),
    false,
  );
});

test('three OCR pages form one ordered document and retain source ownership on retry and deletion', () => {
  let draft = {
    sellerName: 'Example',
    contractDate: '2026-12-14',
    currency: 'JPY',
    items: [],
    pdfReview: {
      nextId: 1,
      pages: [1, 2, 3].map((number) => ({
        number,
        status: 'pending',
        classification: 'SCAN_NO_TEXT',
      })),
      rows: [],
    },
  };
  const counts = { 1: 19, 2: 21, 3: 15 };
  const result = (number) => ({
    rows: Array.from({ length: counts[number] }, (_, i) => ({
      item: {
        no: i + 1,
        serialNo: `page${number}-row${i + 1}`,
        usedInstrument: 'PIANO',
        quantity: 1,
        price: 100,
      },
      cells: {},
      reviewFields: [],
    })),
  });
  for (const number of [3, 1, 2]) draft = mergeImportOcrPage(draft, number, result(number));
  assert.equal(draft.items.length, 55);
  assert.deepEqual(
    draft.pdfReview.rows.map((row) => row.page),
    [...Array(19).fill(1), ...Array(21).fill(2), ...Array(15).fill(3)],
  );
  assert.equal(draft.items[19].serialNo, 'page2-row1');
  assert.equal(draft.items[40].serialNo, 'page3-row1');
  draft = editImportItem(draft, 20, 'modelNo', 'CORRECTED');
  draft = mergeImportOcrPage(draft, 2, result(2));
  assert.equal(draft.items.length, 55);
  assert.equal(draft.items[20].modelNo, 'CORRECTED');
  draft = changeImportRow(draft, draft.pdfReview.rows[19].page, 19);
  assert.equal(draft.items.length, 54);
  assert.equal(draft.items[19].serialNo, 'page2-row2');
  assert.equal(draft.pdfReview.pages[1].removedRows.length, 1);
  assert.equal(draft.pdfReview.pages[2].removedRows, undefined);
});

test('automatic OCR selects only pages without a text layer and skips text pages even when fields are missing', () => {
  const complete = {
    usedInstrument: 'PIANO',
    maker: 'YAMAHA',
    modelNo: 'U1',
    serialNo: '001',
    year: 2000,
    origin: 'JPN',
    quantity: 1,
    price: 100,
  };
  const draft = {
    sellerName: 'Example',
    contractDate: '2026-12-14',
    currency: 'JPY',
    items: [complete, { ...complete, price: null }],
    pdfReview: {
      rows: [{ page: 1 }, { page: 3 }],
      pages: [
        { number: 1, classification: 'NATIVE_TEXT_USABLE' },
        { number: 2, classification: 'SCAN_NO_TEXT' },
        { number: 3, classification: 'NATIVE_TEXT_USABLE' },
        { number: 4, classification: 'TEXT_LAYER_INCOMPLETE', nonGoods: true },
        { number: 5, classification: 'SCAN_NO_TEXT', ocrAttempted: true },
      ],
    },
  };
  assert.deepEqual(getAutomaticOcrPages(draft), [2]);
  for (const field of ['maker', 'modelNo', 'serialNo', 'year', 'origin', 'quantity', 'price']) {
    assert.deepEqual(
      getAutomaticOcrPages({ ...draft, items: [{ ...complete, [field]: null }, draft.items[1]] }),
      [2],
    );
  }
  assert.deepEqual(getAutomaticOcrPages({ ...draft, contractDate: '' }), [2]);
  assert.deepEqual(
    getAutomaticOcrPages({
      ...draft,
      pdfReview: {
        ...draft.pdfReview,
        pages: draft.pdfReview.pages.map((page) => ({ ...page, ocrAttempted: true })),
      },
    }),
    [],
  );
});

test('PDF analysis distinguishes raster scans from blank and native-text pages', async () => {
  const imageOperator = 85;
  const text = [{ str: '1 PIANO ¥100', transform: [1, 0, 0, 1, 20, 600] }];
  const pages = [
    [text, [imageOperator]],
    [[], [imageOperator]],
    [[], []],
  ];
  const pdfjs = {
    OPS: { paintImageXObject: imageOperator },
    getDocument: () => ({
      promise: Promise.resolve({
        numPages: pages.length,
        getPage(number) {
          const [items, fnArray] = pages[number - 1];
          return {
            getTextContent: async () => ({ items }),
            getViewport: () => ({ height: 800, convertToViewportPoint: (x, y) => [x, 800 - y] }),
            getOperatorList: async () => ({ fnArray }),
          };
        },
      }),
    }),
  };
  const draft = await readImportPdf(pdfjs, new Blob(), (lines, { onItem }) => {
    assert.deepEqual(lines, ['1 PIANO ¥100']);
    const item = { usedInstrument: 'PIANO', quantity: 1, price: 100 };
    onItem(0, item);
    return { items: [item] };
  });
  assert.equal(draft.pdfReview.rows[0].sourcePosition, 0.25);
  assert.equal(draft.pdfReview.pages[2].classification, 'NO_TEXT');
  assert.deepEqual(
    getOcrPages(draft).map((page) => page.number),
    [2],
  );
  assert.deepEqual(getAutomaticOcrPages(draft), [2]);
});
