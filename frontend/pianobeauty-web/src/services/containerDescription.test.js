import test from 'node:test';
import assert from 'node:assert/strict';
import { stripContainerTotal } from './containerDescription.js';

test('container description excludes monetary totals while preserving shipment details', () => {
  assert.equal(
    stripContainerTotal('40ftHQ CONTAINER 10 UNITS. C.I.F. TOTAL: ¥187,000'),
    '40ftHQ CONTAINER 10 UNITS. C.I.F.',
  );
  assert.equal(
    stripContainerTotal('1 x 40ftHQ CONTAINER TOTAL: USD 1,200.50'),
    '1 x 40ftHQ CONTAINER',
  );
  assert.equal(stripContainerTotal('40ftHQ CONTAINER 10 UNITS.'), '40ftHQ CONTAINER 10 UNITS.');
  assert.equal(stripContainerTotal(null), '');
});
