import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { extractSalesContractPdfLines, parseSalesContractPdfRow } from './salesContractPdfText.js';

// PDF.js text positions from representative rows on all three source pages.
const pages = JSON.parse(
  readFileSync(new URL('./__fixtures__/salesContractEP261003.json', import.meta.url), 'utf8'),
);
const parsePage = (items) =>
  extractSalesContractPdfLines(items).map(parseSalesContractPdfRow).filter(Boolean);

test('EP-261003 keeps model, serial and quantity separate when YEAR repeats serial', () => {
  const rows = pages.flatMap(parsePage);
  assert.deepEqual(
    rows.map((row) => row.no),
    [1, 2, 3, 6, 17, 29, 33, 64, 82, 83],
  );
  assert.deepEqual(rows[0], {
    no: 1,
    usedInstrument: 'DIGITAL UPRIGHT PIANO',
    condition: 'Used',
    maker: 'KAWAI',
    modelNo: 'CA93',
    serialNo: 'E053570',
    quantity: 1,
    year: null,
    origin: 'IND',
    price: 15000,
  });
  assert.deepEqual(rows[2], {
    no: 3,
    usedInstrument: 'DIGITAL UPRIGHT PIANO',
    condition: 'Used',
    maker: 'YAMAHA',
    modelNo: 'DUP7',
    serialNo: '44706',
    quantity: 1,
    year: null,
    origin: 'JPN',
    price: 13000,
  });
  assert.ok(rows.slice(0, -1).every((row) => row.quantity === 1 && row.year === null));
  assert.equal(rows.find((row) => row.no === 17).serialNo, '940ADC115111870ACC');
  assert.equal(rows.find((row) => row.no === 29).serialNo, '762');
  assert.equal(rows.find((row) => row.no === 64).serialNo, 'CLP-930');
});

test('bench row retains empty cells, actual quantity and zero price', () => {
  assert.deepEqual(parsePage(pages[2])[0], {
    no: 83,
    usedInstrument: 'PIANO BENCH',
    condition: 'Used',
    maker: '',
    modelNo: '',
    serialNo: '',
    quantity: 60,
    year: null,
    origin: '',
    price: 0,
  });
});

test('valid and blank years do not move numeric serials or multiword models', () => {
  const line = '1\tDIGITAL PIANO\tROLAND\tHP 245D\tZL 52413\t2\t2012\tJPN\t¥15,000';
  const row = parseSalesContractPdfRow(line);
  assert.equal(row.modelNo, 'HP 245D');
  assert.equal(row.serialNo, 'ZL 52413');
  assert.equal(row.quantity, 2);
  assert.equal(row.year, 2012);
  assert.equal(parseSalesContractPdfRow(line.replace('\t2012\t', '\t\t')).year, null);
  assert.equal(
    parseSalesContractPdfRow(line.replaceAll('ZL 52413', '1998').replace('2012', '1998')).year,
    null,
  );
});

test('column extraction preserves a blank YEAR cell', () => {
  const page = pages[0].filter((item) => !(item.str === 'E053570' && item.transform[4] > 400));
  assert.deepEqual(parsePage(page)[0], parsePage(pages[0])[0]);
});

test('page headers work at another scale and independent of PDF text stream order', () => {
  const page = [...pages[1]].reverse().map((item) => ({
    ...item,
    width: item.width * 1.5,
    transform: item.transform.map((value, index) => (index >= 4 ? value * 1.5 : value)),
  }));
  assert.deepEqual(parsePage(page), parsePage(pages[1]));
});

test('ordinary metadata stays readable and pages without table headers keep text lines', () => {
  const items = [
    { str: 'DATE OF SHIPMENT: October , 2026', width: 180, transform: [1, 0, 0, 1, 300, 100] },
    { str: 'FROM: FUKUOKA', width: 90, transform: [1, 0, 0, 1, 50, 100] },
    { type: 'markedContent' },
  ];
  assert.deepEqual(extractSalesContractPdfLines(items), [
    'FROM: FUKUOKA DATE OF SHIPMENT: October , 2026',
  ]);
  assert.equal(parseSalesContractPdfRow('1 DIGITAL PIANO KAWAI CN23 E044379 1 IND ¥10,000'), null);
});

test('unreadable quantity or price fails instead of silently inventing values', () => {
  const line = '1\tDIGITAL PIANO\tKAWAI\tCN23\tE044379\t1\t\tIND\t¥10,000';
  assert.throws(() => parseSalesContractPdfRow(line.replace('\t1\t', '\t\t')), /dòng 1/);
  assert.throws(() => parseSalesContractPdfRow(line.replace('¥10,000', '')), /dòng 1/);
  assert.throws(() => parseSalesContractPdfRow(line.replace('\t1\t', '\t0\t')), /dòng 1/);
});
