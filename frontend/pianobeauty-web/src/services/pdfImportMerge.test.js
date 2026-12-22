import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getAutomaticOcrPages,
  getOcrPages,
  hasScannedPdfContent,
  changeImportRow,
  confirmImportChanges,
  getImportRowNumbers,
  hasUnconfirmedImportChanges,
  importReviewIssue,
  invalidImportFields,
  mergeImportOcrPage,
  needsPageReview,
  readImportPdf,
  withoutPdfReview,
} from './pdfImportReview.js';
import { contractCondition, editImportItem } from './importItemDraft.js';

test('invoice offers separate piano and accessory rows with category-specific validation', () => {
  let draft = {
    invoiceNo: 'INV-1', invoiceDate: '2026-12-22', sellerName: 'Seller', currency: 'JPY',
    items: [], pdfReview: { nextId: 1, pages: [{ number: 1 }], rows: [] },
  };
  draft = changeImportRow(draft, 1, undefined, 'PIANO');
  draft = changeImportRow(draft, 1, undefined, 'ACCESSORY');
  assert.deepEqual(draft.items.map(item => item.category), ['PIANO', 'ACCESSORY']);
  assert.equal(editImportItem(draft, 0, 'quantity', 3), draft);
  assert.equal(draft.items[0].quantity, 1);
  for (const [field, value] of Object.entries({
    usedInstrument: 'Piano', condition: 'Used', maker: 'Yamaha', modelNo: 'U1', serialNo: '123', price: 100,
  })) draft = editImportItem(draft, 0, field, value);
  draft = editImportItem(draft, 1, 'usedInstrument', 'Pedal');
  draft = editImportItem(draft, 1, 'quantity', 4);
  draft = editImportItem(draft, 1, 'price', -1);
  assert.equal(confirmImportChanges(draft), draft);
  draft = editImportItem(draft, 1, 'price', 0);
  const confirmed = confirmImportChanges(draft);
  assert.equal(importReviewIssue(confirmed), '');
  assert.equal(withoutPdfReview(confirmed).items[1].quantity, 4);
});

test('contract changes require every added piano and accessory to be valid', () => {
  let draft = {
    contractNo: 'SC-1', contractDate: '2026-12-22', sellerName: 'Seller', currency: 'JPY',
    items: [], pdfReview: { nextId: 1, pages: [{ number: 1 }], rows: [] },
  };
  draft = changeImportRow(draft, 1, undefined, 'PIANO');
  draft = changeImportRow(draft, 1, undefined, 'ACCESSORY');
  for (const [field, value] of Object.entries({
    maker: 'Yamaha', modelNo: 'U1', usedInstrument: 'Piano', serialNo: '123', price: 100,
  })) draft = editImportItem(draft, 0, field, value);
  assert.deepEqual(invalidImportFields(draft.items[0], draft.pdfReview.rows[0]), ['condition']);
  assert.equal(confirmImportChanges(draft), draft);
  draft = editImportItem(draft, 0, 'condition', 'Used');
  draft = editImportItem(draft, 1, 'usedInstrument', 'Pedal');
  assert.equal(confirmImportChanges(draft), draft);
  draft = editImportItem(draft, 1, 'price', 0);
  assert.equal(importReviewIssue(confirmImportChanges(draft)), '');
});

for (const dateField of ['contractDate', 'invoiceDate']) {
  test(`explicit row type controls edits independently of condition (${dateField})`, () => {
    let draft = { [dateField]: '2026-12-22', items: [],
      pdfReview: { nextId: 1, pages: [{ number: 1 }], rows: [] } };
    draft = changeImportRow(draft, 1, undefined, 'PIANO');
    for (const status of ['', 'New', 'Used', '']) {
      draft = editImportItem(draft, 0, 'condition', status);
      draft = editImportItem(draft, 0, 'quantity', 60);
      assert.equal(draft.items[0].quantity, 1);
    }
    draft = changeImportRow(draft, 1, undefined, 'ACCESSORY');
    for (const field of ['maker', 'modelNo', 'condition', 'serialNo', 'year', 'origin']) {
      assert.equal(editImportItem(draft, 1, field, 'Used'), draft);
    }
    draft = editImportItem(draft, 1, 'usedInstrument', 'Pedal');
    draft = editImportItem(draft, 1, 'quantity', 60);
    draft = editImportItem(draft, 1, 'price', 10);
    assert.equal(draft.totalAmount, 600);
    assert.deepEqual(invalidImportFields(draft.items[1], draft.pdfReview.rows[1]), []);
    assert.equal(draft.totalUnits, 1);
    assert.equal(withoutPdfReview(draft).items[1].category, 'ACCESSORY');
  });
}

test('imported contract rows allow bulk quantities only with empty condition', () => {
  for (const usedInstrument of ['PIANO BENCH', 'DIGITAL PIANO']) {
    let draft = {
      contractDate: '2026-12-22', items: [{ usedInstrument, condition: 'Used', quantity: 1, price: 10 }],
      pdfReview: { rows: [{ method: 'text', page: 1 }], pages: [{ number: 1 }] },
    };
    const edit = (field, value) => { draft = editImportItem(draft, 0, field, value); };
    if (usedInstrument === 'PIANO BENCH') assert.equal(contractCondition(draft.items[0], draft.pdfReview.rows[0]), '');
    for (const condition of ['Used', 'New']) {
      edit('condition', '');
      edit('quantity', 60);
      assert.equal(draft.totalAmount, 600);
      edit('condition', condition);
      assert.equal(contractCondition(draft.items[0], draft.pdfReview.rows[0]), condition);
      assert.equal(draft.items[0].quantity, 1);
      edit('quantity', 60);
      assert.equal(draft.totalAmount, 10);
    }
  }
});

test('manual contract quantities follow condition selection and benches keep bulk quantities', () => {
  let draft = changeImportRow({
    contractDate: '2026-12-21', items: [],
    pdfReview: { nextId: 1, pages: [{ number: 1 }], rows: [] },
  }, 1);
  const edit = (field, value) => { draft = editImportItem(draft, 0, field, value); };
  const errors = () => invalidImportFields(draft.items[0], draft.pdfReview.rows[0]);
  assert.deepEqual(errors(), ['usedInstrument', 'price']);
  edit('condition', 'New');
  assert.ok(errors().includes('serialNo'));
  edit('condition', '');
  assert.deepEqual(errors(), ['usedInstrument', 'price']);
  edit('usedInstrument', 'PIANO');
  edit('price', 10);
  edit('quantity', 6);
  assert.equal(draft.totalAmount, 60);
  for (const condition of ['New', 'Used']) {
    edit('condition', condition);
    assert.equal(draft.items[0].quantity, 1);
    assert.equal(draft.totalAmount, 10);
    edit('condition', '');
    edit('quantity', 6);
    assert.equal(draft.items[0].quantity, 6);
  }
  edit('usedInstrument', 'PIANO BENCH');
  edit('quantity', 60);
  assert.equal(draft.items[0].condition, '');
  assert.equal(draft.totalAmount, 600);
  assert.deepEqual(invalidImportFields(draft.items[0], draft.pdfReview.rows[0]), []);
});

test('a new invoice row requires valid fields and page confirmation even when totals differ', () => {
  const draft = {
    sellerName: 'Example seller',
    invoiceNo: 'INV-1',
    invoiceDate: '2026-09-15',
    currency: 'JPY',
    items: [{ usedInstrument: 'PIANO', quantity: 1, price: 154000 }],
    pdfReview: {
      printedAmount: 154000,
      nextId: 2,
      pages: [{ number: 1, status: 'reviewed' }],
      rows: [{ id: 1, page: 1, method: 'text' }],
    },
  };
  let next = changeImportRow(draft, 1);
  assert.equal(confirmImportChanges(next), next);
  const row = next.pdfReview.rows[1];
  assert.deepEqual(getImportRowNumbers(next), [undefined, 2]);
  assert.deepEqual(invalidImportFields(next.items[1], row), [
    'maker', 'modelNo', 'usedInstrument', 'condition', 'serialNo', 'quantity', 'price',
  ]);
  assert.match(importReviewIssue(next), /Trang 1, dòng 2.*hãng, model, loại đàn, tình trạng, serial/);
  next = editImportItem(next, 1, 'usedInstrument', 'BENCH');
  next = editImportItem(next, 1, 'maker', 'YAMAHA');
  next = editImportItem(next, 1, 'modelNo', 'BC-108');
  next = editImportItem(next, 1, 'condition', 'Used');
  next = editImportItem(next, 1, 'serialNo', '00102');
  assert.deepEqual(invalidImportFields(next.items[1], row), ['quantity', 'price']);
  next = editImportItem(next, 1, 'quantity', 1);
  assert.match(importReviewIssue(next), /kiểm tra đơn giá/);
  next = editImportItem(next, 1, 'price', 0);
  assert.match(importReviewIssue(next), /rà soát trang 1/);
  next = editImportItem(next, 1, 'price', 12);
  assert.equal(next.totalAmount, 154012);
  assert.match(importReviewIssue(next), /rà soát trang 1/);
  next = confirmImportChanges(next);
  assert.equal(importReviewIssue(next), '');
  assert.equal(withoutPdfReview(next).items[1].no, 2);
});

test('editing a reviewed document requires confirmation again, including completed OCR pages', () => {
  const draft = {
    contractDate: '2026-12-14',
    sellerName: 'Example seller',
    currency: 'JPY',
    items: [{ usedInstrument: 'PIANO', quantity: 1, price: 100 }],
    pdfReview: {
      confirmOnSave: true,
      pages: [{ number: 1, status: 'reviewed', ocrComplete: true }],
      rows: [{ id: 1, page: 1, method: 'ocr' }],
    },
  };
  const changed = editImportItem(draft, 0, 'price', 120);
  assert.equal(hasUnconfirmedImportChanges(changed), true);
  assert.match(importReviewIssue(changed), /rà soát trang 1/);
  const confirmed = confirmImportChanges(changed);
  assert.equal(hasUnconfirmedImportChanges(confirmed), false);
  assert.equal(importReviewIssue(confirmed), '');
  assert.equal(confirmed.pdfReview.pages[0].status, 'reviewed');
  assert.equal(confirmed.totalAmount, 120);
  assert.equal('importChangesPending' in withoutPdfReview(changed), false);
});

test('discarding an unconfirmed addition restores the draft without requiring confirmation', () => {
  const draft = {
    invoiceNo: 'INV-1',
    invoiceDate: '2026-12-14',
    sellerName: 'Example seller',
    currency: 'JPY',
    condition: 'Used',
    totalUnits: 1,
    totalAmount: 100,
    items: [{ usedInstrument: 'PIANO', condition: 'Used', quantity: 1, price: 100 }],
    pdfReview: {
      nextId: 2,
      pages: [{ number: 1, status: 'reviewed' }],
      rows: [{ id: 1, page: 1, method: 'text' }],
    },
  };
  let withAddition = changeImportRow(draft, 1);
  assert.equal(hasUnconfirmedImportChanges(withAddition), true);
  withAddition = editImportItem(withAddition, 1, 'condition', 'New');
  withAddition = editImportItem(withAddition, 1, 'quantity', 2);
  withAddition = editImportItem(withAddition, 1, 'price', 50);
  const discarded = changeImportRow(withAddition, 1, 1);
  assert.equal(hasUnconfirmedImportChanges(discarded), false);
  assert.equal(importReviewIssue(discarded), '');
  assert.deepEqual(withoutPdfReview(discarded), withoutPdfReview(draft));
  assert.deepEqual(discarded.pdfReview.pages, draft.pdfReview.pages);
  assert.deepEqual(discarded.pdfReview.rows, draft.pdfReview.rows);
  const withEdit = editImportItem(withAddition, 0, 'price', 120);
  assert.match(importReviewIssue(changeImportRow(withEdit, 1, 1)), /rà soát trang 1/);
});

test('manual numbers follow the last printed number without changing OCR row identities', () => {
  const draft = {
    items: [{ no: 7 }, { no: 10 }],
    pdfReview: {
      nextId: 3,
      pages: [{ number: 1 }, { number: 2 }],
      rows: [{ page: 1, id: 1, method: 'text' }, { page: 2, id: 2, method: 'text' }],
    },
  };
  const next = changeImportRow(changeImportRow(draft, 1), 2);
  assert.deepEqual(getImportRowNumbers(next), [7, 11, 10, 12]);
  assert.deepEqual(next.items.map((item) => item.no), [7, undefined, 10, undefined]);
  assert.deepEqual(withoutPdfReview(next).items.map((item) => item.no), [7, 11, 10, 12]);
});

test('invalid quantities and prices are flagged and pending page checks respect OCR settings', () => {
  const item = { usedInstrument: 'PIANO', quantity: 1, price: 0 };
  assert.deepEqual(invalidImportFields(item), []);
  for (const quantity of [0, -1, 1.5, '', null]) {
    assert.deepEqual(invalidImportFields({ ...item, quantity }), ['quantity']);
  }
  for (const price of [-1, ' ', null, Infinity]) {
    assert.deepEqual(invalidImportFields({ ...item, price }), ['price']);
  }
  const page = { status: 'pending', ocrComplete: true };
  assert.equal(needsPageReview(page, { confirmOnSave: true }), false);
  assert.equal(needsPageReview(page, { confirmOnSave: false }), true);
});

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
  assert.equal(importReviewIssue(confirmImportChanges(next)), '');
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

test('OCR piano quantities are fixed at one and accessory quantities remain editable on both documents', () => {
  for (const date of ['contractDate', 'invoiceDate']) {
    const draft = { [date]: '2026-12-22', items: [], pdfReview: { pages: [{ number: 1 }], rows: [], nextId: 1 } };
    const rows = ['UPRIGHT PIANO', 'PIANO BENCH'].map((usedInstrument, index) => ({
      item: { no: index + 1, usedInstrument, maker: 'Yamaha', condition: 'Used', quantity: 4, price: 10 },
    }));
    const read = mergeImportOcrPage(draft, 1, { rows });
    assert.deepEqual(read.items.map(item => item.quantity), [1, 4]);
    assert.equal(editImportItem(read, 0, 'quantity', 7), read);
    const changed = editImportItem(read, 1, 'quantity', 7);
    assert.equal(changed.items[1].quantity, 7);
    assert.equal(changed.totalAmount, 80);
  }
});

test('invoice review allows missing header and blank manual fields while validating numbers', () => {
  for (const category of ['PIANO', 'ACCESSORY']) {
    const draft = changeImportRow({
      invoiceDate: '', invoiceNo: '', items: [],
      pdfReview: { nextId: 1, pages: [{ number: 1 }], rows: [] },
    }, 1, undefined, category);
    assert.equal(importReviewIssue(confirmImportChanges(draft)), '');
    assert.deepEqual(invalidImportFields({ quantity: 0, price: -1 }, draft.pdfReview.rows[0]), ['quantity', 'price']);
  }
});
