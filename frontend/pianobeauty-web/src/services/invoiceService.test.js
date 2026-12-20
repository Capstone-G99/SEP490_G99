import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import * as XLSX from 'xlsx';
import { extractSalesContractPdfLines, parseSalesContractPdfRow } from './salesContractPdfText.js';
import { removeImportedSerialQuantitySuffix } from './invoiceItemNormalization.js';
import { editImportItem, parseItemEdit } from './importItemDraft.js';
import {
  changeImportRow,
  importReviewIssue,
  markImportPage,
  readImportPdf,
  withoutPdfReview,
} from './pdfImportReview.js';
import {
  findActiveInvoice,
  getInvoiceReconciliationKind,
  invoiceMatchesContract,
} from './invoiceLifecycle.js';

// Isolate browser-only PDF worker/HTTP imports while exercising the real service.
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/\/(invoiceService|salesContractService)\.js$/.test(context.parentURL || '')) {
      let source;
      if (specifier === '../api/axiosClient.js')
        source = `export default {
        get: async () => globalThis.invoiceTestApiData,
        post: async (_, payload) => {
          if (globalThis.invoiceTestFailWrite) throw new Error("Network Error");
          globalThis.invoiceTestSavedPayload = payload;
          return { data: {} };
        },
        put: async () => {
          if (globalThis.invoiceTestFailWrite) throw new Error("Network Error");
          return { data: {} };
        },
      };`;
      if (specifier.includes('pdf.worker')) source = 'export default "";';
      if (specifier === 'pdfjs-dist')
        source = `
        export const GlobalWorkerOptions = {};
        export function getDocument({ data }) {
          const pages = JSON.parse(new TextDecoder().decode(data));
          return { promise: Promise.resolve({ numPages: pages.length,
            getPage: async (n) => ({ getTextContent: async () => ({ items: pages[n - 1] }) }) }) };
        }`;
      if (source)
        return { url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { invoiceService, getInvoiceReceivedQuantities } = await import('./invoiceService.js');
const { salesContractService } = await import('./salesContractService.js');
hooks.deregister();

const invoicePages = JSON.parse(
  readFileSync(new URL('./__fixtures__/invoiceEP261003.json', import.meta.url), 'utf8'),
);
const contractPages = JSON.parse(
  readFileSync(new URL('./__fixtures__/salesContractEP261003.json', import.meta.url), 'utf8'),
);
const contractItems = contractPages
  .flatMap(extractSalesContractPdfLines)
  .map(parseSalesContractPdfRow)
  .filter(Boolean);
const invoiceFile = {
  name: 'Commercial Invoice EP-261003.pdf',
  arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(invoicePages)),
};
const contract = { items: contractItems };

for (const [name, service, fixture] of [
  ['Invoice', invoiceService, invoicePages],
  ['Contract', salesContractService, contractPages],
]) {
  test(`${name} keeps text rows and requires a decision for an image-only page`, async () => {
    const file = {
      name: `${name === 'Invoice' ? 'Commercial Invoice' : 'Sales Contract'} EP-261003.pdf`,
      arrayBuffer: async () =>
        new TextEncoder().encode(JSON.stringify([fixture[0], [], ...fixture.slice(1)])),
    };
    const progress = [];
    const draft = await service.parsePdf(file, (n) => {
      progress.push(n);
    });
    assert.equal(progress.length, fixture.length + 1);
    assert.equal(draft.items.length, contractItems.length);
    assert.equal(draft.pdfReview.rows.length, draft.items.length);
    assert.equal(draft.pdfReview.pages[1].status, 'pending');
    // This fixture exercises page review. Supply the required header date when absent.
    if (name === 'Invoice' && !draft.invoiceDate) draft.invoiceDate = '2026-10-03';
    assert.match(importReviewIssue(draft), /trang.*2/i);
    const added = changeImportRow(draft, 2);
    const ix = added.pdfReview.rows.findIndex((row) => row.page === 2);
    assert.equal(added.items[ix].price, null);
    assert.match(importReviewIssue(added), /Trang 2, dòng/);
    let edited = editImportItem(added, ix, 'usedInstrument', 'DIGITAL PIANO');
    edited = editImportItem(edited, ix, 'maker', 'YAMAHA');
    edited = editImportItem(edited, ix, 'modelNo', 'CLP158');
    edited = editImportItem(edited, ix, 'condition', 'Used');
    edited = editImportItem(edited, ix, 'quantity', 1);
    edited = editImportItem(edited, ix, 'price', 0);
    edited = editImportItem(edited, ix, 'serialNo', '00102');
    assert.equal(edited.items[ix].serialNo, '00102');
    edited = markImportPage(edited, 2, 'reviewed');
    for (const page of edited.pdfReview.pages.filter((page) => page.status === 'pending')) {
      const hasItems = edited.pdfReview.rows.some((row) => row.page === page.number);
      edited = markImportPage(edited, page.number, hasItems ? 'reviewed' : 'empty');
    }
    assert.equal(importReviewIssue(edited), '');
    const removed = changeImportRow(edited, 2, ix);
    assert.deepEqual(removed.items, draft.items);
    assert.equal(importReviewIssue(markImportPage(removed, 2, 'empty')), '');
    assert.equal(withoutPdfReview(edited).pdfReview, undefined);
  });
  test(`${name} creates a reviewable blank scan draft and blocks empty saves`, async () => {
    const draft = await service.parsePdf({
      ...invoiceFile,
      arrayBuffer: async () => new TextEncoder().encode('[[]]'),
    });
    assert.deepEqual(draft.items, []);
    assert.equal(draft.sellerName, '');
    assert.equal(draft.bankDetails.accountNumber, '');
    assert.match(importReviewIssue(markImportPage(draft, 1, 'empty')), /ít nhất một dòng/);
  });
}

test('damaged and password-protected PDFs are distinguished and the loading task is released', async () => {
  for (const [name, expected] of [
    ['PasswordException', /mật khẩu/],
    ['InvalidPDFException', /bị hỏng/],
  ]) {
    let destroyed = false;
    const pdf = {
      getDocument: () => ({
        promise: Promise.reject(Object.assign(new Error(), { name })),
        destroy: async () => {
          destroyed = true;
        },
      }),
    };
    await assert.rejects(
      readImportPdf(pdf, invoiceFile, () => {}),
      expected,
    );
    assert.ok(destroyed);
  }
});
const legacyItems = contractItems.map((item) => ({
  ...item,
  modelNo: item.serialNo ? `${item.modelNo} ${item.serialNo} ${item.quantity}` : item.modelNo,
}));

test('Invoice PDF reads each column and matches the independently laid-out Contract', async () => {
  const invoice = await invoiceService.parsePdf(invoiceFile);
  assert.deepEqual(invoice.items, contractItems);
  const result = invoiceService.reconcile(invoice, contract);
  assert.equal(result.summary.status, 'MATCHED');
  assert.equal(result.summary.matchedCount, 10);
  assert.equal(result.summary.mismatchCount, 0);
});

test('previously imported model/serial/quantity concatenations no longer create false mismatches', () => {
  const result = invoiceService.reconcile({ items: legacyItems }, contract);
  assert.equal(result.summary.status, 'MATCHED');
  assert.equal(result.summary.matchedCount, 10);
  assert.equal(result.rows[0].invoiceItem.modelNo, 'CA93');
  assert.equal(
    legacyItems[0].modelNo,
    'CA93 E053570 1',
    'reconciliation must not mutate its input',
  );
});

test('invoice reads the buyer phone after MESSERS and stops the port before shipment date', () => {
  const invoice = invoiceService.parseExtractedPdfLines([
    'TEL:81-48-954-7577 FAX:81-48-954-7584',
    'MESSERS: Import Company',
    'ADDRESS: Hai Phong',
    'TEL: +84-123456789',
    'FROM: PORT KLANG DATE OF SHIPMENT: October , 2026',
  ]);
  assert.equal(invoice.buyerTel, '+84-123456789');
  assert.equal(invoice.portOfLoading, 'PORT KLANG');
});

test('missing buyer telephone stays blank even with seller and bank phones', () => {
  const invoice = invoiceService.parseExtractedPdfLines([
    'TEL:81-48-954-7577',
    'MESSERS: Import Company',
    'FROM: KOBE',
    'TEL:123456',
  ]);
  assert.equal(invoice.buyerTel, '');
  assert.equal(invoice.portOfLoading, 'KOBE');
});

test('text-only PDF fallback also returns a model without duplicated serial/quantity', () => {
  const invoice = invoiceService.parseExtractedPdfLines([
    'INVOICE NO: EP-261003',
    '1 DIGITAL UPRIGHT PIANO KAWAI CA93 E053570 1 E053570 IND ¥15,000',
    '2 ELECTRIC ORGAN YAMAHA EL500 27300 1 27300 JPN ¥5,000',
  ]);
  assert.equal(invoice.items[0].modelNo, 'CA93');
  assert.equal(invoice.items[1].modelNo, 'EL500');
  assert.equal(invoice.items[1].serialNo, '27300');
  assert.equal(invoice.totalUnits, 2);
  assert.equal(invoice.totalAmount, 20000);
});

test('uses the invoice date as printed, including when the date shares the invoice number line', () => {
  const invoice = invoiceService.parseExtractedPdfLines([
    'INVOICE NO: EP-261003 DATE: September 12, 2026',
    'FROM: FUKUOKA DATE OF SHIPMENT: October 13, 2026',
  ]);
  assert.equal(invoice.invoiceDate, '2026-09-12');
  assert.equal(invoice.portOfLoading, 'FUKUOKA');
  assert.equal(invoice.shipmentDate, 'October 13, 2026');
  assert.equal(
    invoiceService.parseExtractedPdfLines(['DATE OF SHIPMENT: October 13, 2026']).invoiceDate,
    '',
  );
  assert.equal(invoiceService.parseCsv('Invoice Date,12/09/2026').invoiceDate, '2026-09-12');
  assert.equal(invoiceService.parseCsv('Maker,Model,Serial').invoiceDate, '');
});

test('reads an Excel invoice date cell without adding it to the product list', async () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ['Invoice Date:', new Date('2026-09-12T00:00:00Z')],
    ['No.', 'Used Instrument', 'Maker', 'Model', 'Serial', 'Quantity'],
    [1, 'DIGITAL PIANO', 'KAWAI', 'CA93', 'A1', 1],
  ]);
  XLSX.utils.book_append_sheet(workbook, sheet, 'Invoice');
  const data = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const invoice = await invoiceService.parseExcel({
    name: 'Commercial Invoice EP-261003.xlsx',
    arrayBuffer: async () => data,
  });
  assert.equal(invoice.invoiceDate, '2026-09-12');
  assert.equal(invoice.items.length, 1);
});

test('receipt line indexes distinguish identical invoice products and exclude extras', () => {
  const piano = { usedInstrument: 'PIANO', maker: 'KAWAI', modelNo: 'CA93', quantity: 1 };
  const invoice = {
    status: 'Completed',
    items: [piano, { ...piano }, { usedInstrument: 'PIANO BENCH', quantity: 60 }],
  };
  assert.deepEqual(
    getInvoiceReceivedQuantities({
      ...invoice,
      receivingRecordJson: JSON.stringify({
        receivedInvoiceLineIndexes: [1, 2],
        items: [piano, piano],
      }),
    }),
    [0, 1, 60],
  );
});

test('legacy receipt matches serials first and consumes only the saved accessory quantity', () => {
  const piano = { usedInstrument: 'PIANO', maker: 'KAWAI', modelNo: 'CA93', quantity: 1 };
  const bench = { usedInstrument: 'PIANO BENCH', quantity: 10 };
  const invoice = {
    status: 'Completed',
    items: [
      piano,
      { ...piano, serialNo: 'Ａ1' },
      { ...piano, serialNo: 'A2' },
      bench,
      { ...bench },
    ],
  };
  const receipt = {
    status: 'Completed',
    items: [
      { ...piano, serialNo: 'a1' },
      { ...piano, serialNo: 'A2', isExtra: true },
      { ...bench, quantity: 15 },
    ],
  };
  assert.deepEqual(getInvoiceReceivedQuantities(invoice, receipt), [0, 1, 0, 10, 5]);
  assert.equal(
    getInvoiceReceivedQuantities(
      { ...invoice, status: 'AwaitingReceiving' },
      { ...receipt, status: 'Draft' },
    ),
    null,
  );
  assert.equal(getInvoiceReceivedQuantities(invoice), null);
});

test('reconciliation compares every displayed item field', () => {
  for (const [field, value, expected] of [
    ['modelNo', 'CA99', 'MISMATCH_MODEL'],
    ['serialNo', 'E999999', 'MISMATCH_SERIAL'],
    ['price', 16000, 'MISMATCH_PRICE'],
    ['maker', 'YAMAHA', 'MISMATCH_MODEL'],
    ['condition', 'New', 'MISMATCH_DETAILS'],
    ['usedInstrument', 'UPRIGHT PIANO', 'MISMATCH_DETAILS'],
    ['year', 2000, 'MISMATCH_DETAILS'],
    ['origin', 'VN', 'MISMATCH_DETAILS'],
    ['quantity', 2, 'EXCESS'],
  ]) {
    const invoice = { items: [{ ...contractItems[0], [field]: value }] };
    const result = invoiceService.reconcile(invoice, { items: [contractItems[0]] });
    assert.equal(result.summary.status, 'DISCREPANCY');
    assert.equal(result.rows[0].status, expected);
    assert.deepEqual(result.rows[0].differentFields, [field]);
  }
});

test('reconciliation reports multiple differing cells in the same pair', () => {
  const original = contractItems[0];
  const invoice = {
    items: [{ ...original, modelNo: 'CA99', origin: '', quantity: 3, price: 16000 }],
  };
  const result = invoiceService.reconcile(invoice, { items: [original] });
  assert.deepEqual(result.rows[0].differentFields, ['modelNo', 'origin', 'quantity', 'price']);
  assert.equal(result.summary.matchedCount, 0);
  assert.deepEqual(result.mismatchRows, result.rows);
});

test('missing serials are distinct from discrepancies and discrepancies take precedence', () => {
  const original = contractItems[0];
  const missingSerial = { ...original, serialNo: '' };
  const reconcile = (items) => invoiceService.reconcile({ items }, { items: [original] });
  const missingOnly = reconcile([missingSerial]);
  assert.equal(getInvoiceReconciliationKind(missingOnly.summary), 'missing-info');
  assert.match(missingOnly.summary.statusText, /^Thiếu thông tin/);

  const differentPrice = reconcile([{ ...missingSerial, price: Number(original.price) + 1 }]);
  assert.equal(differentPrice.rows[0].status, 'MISMATCH_PRICE');
  const differentQuantity = reconcile([
    { ...missingSerial, quantity: Number(original.quantity) + 1 },
  ]);
  assert.equal(differentQuantity.rows[0].status, 'EXCESS');

  const both = reconcile([missingSerial, contractItems[1]]);
  assert.equal(both.summary.missingInfoCount, 1);
  assert.equal(both.summary.excessCount, 1);
  assert.equal(getInvoiceReconciliationKind(both.summary), 'discrepancy');
});

test('legacy cleanup only removes the exact row serial and quantity suffix', () => {
  assert.equal(
    removeImportedSerialQuantitySuffix({ modelNo: 'Model SN.1 2', serialNo: 'SN.1', quantity: 2 }),
    'Model',
  );
  assert.equal(
    removeImportedSerialQuantitySuffix({ modelNo: 'Stage 1', serialNo: '10100', quantity: 1 }),
    'Stage 1',
  );
  assert.equal(
    removeImportedSerialQuantitySuffix({ modelNo: 'Model SNX1 2', serialNo: 'SN.1', quantity: 2 }),
    'Model SNX1 2',
  );
  assert.equal(
    removeImportedSerialQuantitySuffix({ modelNo: 'Model SN.1 3', serialNo: 'SN.1', quantity: 2 }),
    'Model SN.1 3',
  );
  assert.equal(
    removeImportedSerialQuantitySuffix({ modelNo: 'Model 1', serialNo: '', quantity: 1 }),
    'Model 1',
  );
});

test('API, local cache and save all expose the corrected model', async () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  globalThis.invoiceTestApiData = {
    data: [{ invoiceId: 5, invoiceNo: 'EP-261003', itemsJson: JSON.stringify(legacyItems) }],
  };
  const invoices = await invoiceService.fetchAll();
  assert.equal(invoices[0].items[0].modelNo, 'CA93');
  assert.equal(invoiceService.getAll()[0].items[0].modelNo, 'CA93');
  await invoiceService.save({
    invoiceId: 5,
    invoiceNo: 'EP-261003',
    invoiceDate: 'September 12, 2026',
    items: legacyItems,
  });
  assert.equal(globalThis.invoiceTestSavedPayload.invoiceDate, '2026-09-12T00:00:00.000Z');
  assert.equal(JSON.parse(globalThis.invoiceTestSavedPayload.itemsJson)[0].modelNo, 'CA93');
  assert.equal(invoiceService.getAll()[0].items[0].modelNo, 'CA93');
});

test('cancelled/deleted invoices are excluded from active links and reconciliation', () => {
  const cancelled = {
    invoiceId: 5,
    contractNo: 'EP-261003',
    status: 'Cancelled',
    items: contractItems,
  };
  const deleted = { ...cancelled, status: 'Deleted' };
  assert.equal(findActiveInvoice(' ep-261003 ', [cancelled, deleted]), null);
  assert.equal(invoiceMatchesContract({ contractNo: 'OTHER' }, { contractNo: 'EP-261003' }), false);
  const active = { ...cancelled, invoiceId: 6, status: 'PendingConfirmation' };
  assert.equal(findActiveInvoice('EP-261003', [cancelled, active]), active);
  assert.equal(invoiceService.reconcile(cancelled, contract).summary.status, 'UNKNOWN');
  assert.deepEqual(invoiceService.reconcile(cancelled, contract).rows, []);
});

test('manual PDF corrections target the selected row, survive normalization and reach the invoice payload', async () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  };
  const items = [
    {
      maker: 'YAMAHA',
      usedInstrument: 'PIANO',
      modelNo: 'HP245D',
      serialNo: '00101',
      quantity: 1,
      price: 150,
    },
    {
      maker: 'YAMAHA',
      usedInstrument: 'PIANO',
      modelNo: 'HP245D',
      serialNo: '00102',
      quantity: 1,
      price: 150,
    },
  ];
  const source = {
    contractNo: 'REVIEW',
    invoiceNo: 'REVIEW',
    items,
    totalAmount: 300,
    totalUnits: 2,
  };
  assert.ok(parseItemEdit('quantity', '0').error);
  assert.ok(parseItemEdit('price', '-10').error);
  assert.equal(parseItemEdit('serialNo', '00102').value, '00102');
  let draft = editImportItem(source, 1, 'serialNo', '52413');
  draft = editImportItem(draft, 1, 'quantity', 2);
  assert.equal(draft.totalAmount, 450);
  assert.equal(draft.totalUnits, 3);
  assert.equal(draft.items[0], source.items[0]);
  assert.equal(source.items[1].serialNo, '00102');
  const result = invoiceService.reconcile(draft, source);
  assert.equal(result.summary.status, 'DISCREPANCY');
  assert.equal(
    result.rows.find((row) => row.invoiceItem?._origIdx === 1).invoiceItem.serialNo,
    '52413',
  );
  await invoiceService.save(draft, { requireSync: true });
  assert.equal(JSON.parse(globalThis.invoiceTestSavedPayload.itemsJson)[1].serialNo, '52413');
  assert.equal(invoiceService.getByContractNo('REVIEW')[0].items[1].serialNo, '52413');
});

test('a failed import write leaves the local invoice and contract state available for retry', async () => {
  const existingContract = { contractNo: 'RETRY', contractId: 12, status: 'Confirmed', items: [] };
  const values = new Map([
    ['pb_sales_contracts', JSON.stringify([existingContract])],
    ['pb_commercial_invoices', '[]'],
  ]);
  globalThis.localStorage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
  };
  globalThis.invoiceTestFailWrite = true;
  try {
    await assert.rejects(
      invoiceService.save(
        { invoiceNo: 'RETRY', contractNo: 'RETRY', items: [] },
        { requireSync: true },
      ),
      /Network Error/,
    );
    await assert.rejects(
      salesContractService.updateStatus(
        12,
        'PendingConfirmation_Matched',
        {},
        { requireSync: true },
      ),
      /Network Error/,
    );
    assert.equal(values.get('pb_commercial_invoices'), '[]');
    assert.deepEqual(JSON.parse(values.get('pb_sales_contracts')), [existingContract]);
  } finally {
    delete globalThis.invoiceTestFailWrite;
  }
});

test('cancel -> overwrite Sales -> reimport Invoice requires a fresh active invoice and reuses the cancelled ID', async () => {
  const old = {
    invoiceId: 5,
    invoiceNo: 'EP-261003',
    contractNo: 'EP-261003',
    contractId: 5,
    status: 'Cancelled',
    items: legacyItems,
    finalTotalAmount: 999,
    paymentNoteJson: '{}',
    receivingRecordId: 9,
    receivingCode: 'OLD-RECEIPT',
    receivingRecordJson: '{}',
    compensationStatus: 'Pending',
    shortageCount: 2,
  };
  const storage = new Map([
    ['pb_commercial_invoices', JSON.stringify([old])],
    [
      'pb_sales_contracts',
      JSON.stringify([
        {
          contractId: 5,
          contractNo: 'EP-261003',
          status: 'Cancelled',
          items: contractItems,
          originalTotalAmount: 999,
          linkedInvoiceNo: old.invoiceNo,
          linkedInvoiceId: 5,
          linkedInvoiceData: old,
        },
      ]),
    ],
    ['payment_note_5', 'old payment'],
  ]);
  globalThis.localStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };

  await salesContractService.save({
    contractId: 5,
    contractNo: 'EP-261003',
    status: 'Confirmed',
    items: contractItems,
  });
  const replacedContract = salesContractService.getAll()[0];
  assert.equal(replacedContract.status, 'Confirmed');
  assert.equal(replacedContract.linkedInvoiceNo, undefined);
  assert.equal(replacedContract.linkedInvoiceData, undefined);
  assert.deepEqual(invoiceService.getByContractNo('EP-261003'), []);
  assert.equal(invoiceService.getByContractNo('EP-261003', { includeCancelled: true }).length, 1);
  await assert.rejects(invoiceService.updateStatus(5, 'WaitingDelivery'), /import lại Invoice/);
  await assert.rejects(
    invoiceService.update(5, { status: 'WaitingDelivery' }),
    /import lại Invoice/,
  );

  const fresh = await invoiceService.save({
    invoiceId: 'INV-NEW-IMPORT',
    invoiceNo: 'EP-261003',
    contractNo: 'EP-261003',
    contractId: 5,
    status: 'PendingConfirmation',
    reconciliationStatus: 'MATCHED',
    items: contractItems,
  });
  assert.equal(fresh.invoiceId, 5);
  assert.equal(invoiceService.getAll().length, 1);
  assert.equal(invoiceService.getByContractNo('EP-261003').length, 1);
  assert.equal(globalThis.invoiceTestSavedPayload.invoiceId, 5);
  assert.equal(fresh.status, 'PendingConfirmation');
  assert.equal(fresh.finalTotalAmount, null);
  assert.equal(fresh.receivingRecordId, null);
  assert.equal(fresh.paymentNoteJson, null);
  assert.equal(storage.has('payment_note_5'), false);
  assert.equal(invoiceService.reconcile(fresh, replacedContract).summary.status, 'MATCHED');
  const linkedContract = salesContractService.getAll()[0];
  assert.equal(linkedContract.linkedInvoiceId, 5);
  assert.equal(linkedContract.totalAmount, replacedContract.totalAmount);
});
