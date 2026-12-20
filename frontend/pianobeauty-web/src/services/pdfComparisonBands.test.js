import test from 'node:test';
import assert from 'node:assert/strict';
import { getPdfComparisonBands } from './pdfComparisonBands.js';

test('keeps the original between unevenly spaced source rows and around the table', () => {
  const rows = [0.23, 0.25, 0.27, 0.39, 0.41].map((sourcePosition, index) => ({
    sourcePosition,
    index,
  }));
  const bands = getPdfComparisonBands(rows);
  assert.equal(bands[0].start, 0);
  assert.equal(bands.at(-1).end, 1);
  for (const [index, band] of bands.entries()) {
    assert.ok(band.start < band.end);
    if (index) assert.ok(Math.abs(bands[index - 1].end - band.start) < 1e-7);
    if (band.row) assert.ok(band.center > band.start && band.center < band.end);
  }
  assert.deepEqual(
    bands.flatMap((band) => (band.row ? [band.row] : [])),
    rows,
  );
  assert.ok(bands.some((band) => !band.row && band.start > 0.27 && band.end < 0.39));
});

test('an unlocated or duplicate row does not borrow a different line from the original', () => {
  const located = { sourcePosition: 0.5, index: 0 };
  const duplicate = { ...located, index: 1 };
  const manual = { index: 2 };
  const bands = getPdfComparisonBands([located, duplicate, manual]);
  assert.equal(bands.filter((band) => band.center != null).length, 1);
  assert.deepEqual(bands.slice(-2), [{ row: duplicate }, { row: manual }]);
  assert.deepEqual(getPdfComparisonBands([manual]), [{ start: 0, end: 1 }, { row: manual }]);
});

test('comparison follows the physical order of the source when OCR returns a different order', () => {
  const rows = [
    { sourcePosition: 0.71, index: 0 },
    { sourcePosition: 0.27, index: 1 },
  ];
  const indexes = getPdfComparisonBands(rows).flatMap((band) => (band.row ? [band.row.index] : []));
  assert.deepEqual(indexes, [1, 0]);
});

test('manual rows appear below the extracted rows and before the PDF footer', () => {
  const extracted = { id: 1, method: 'text', sourcePosition: 0.25 };
  const unlocated = { id: 2, method: 'text' };
  const older = { id: 3, method: 'manual' };
  const newest = { id: 4, method: 'manual' };
  const bands = getPdfComparisonBands([extracted, unlocated, older, newest]);
  assert.equal(bands[0].start, 0);
  assert.equal(bands[1].row, extracted);
  assert.deepEqual(bands.slice(2, -1), [{ row: unlocated }, { row: older }, { row: newest }]);
  assert.equal(bands.at(-1).end, 1);
});
