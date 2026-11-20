import test from 'node:test';
import assert from 'node:assert/strict';
import { accessoriesForInstrumentCount } from './handoverAccessories.js';

test('selects every accessory and tracks adding and removing instruments', () => {
  const catalog = [
    { accessoryId: 1, unitPrice: 10, stockQuantity: 5 },
    { accessoryId: 2, unitPrice: 20, stockQuantity: 0 },
  ];
  let selection = accessoriesForInstrumentCount(catalog, new Map(), 2);
  assert.deepEqual([...selection.values()].map(item => item.quantity), [2, 2]);
  selection = accessoriesForInstrumentCount(catalog, selection, 3);
  assert.deepEqual([...selection.values()].map(item => item.quantity), [3, 3]);
  selection = accessoriesForInstrumentCount(catalog, selection, 1);
  assert.deepEqual([...selection.values()].map(item => item.quantity), [1, 1]);
  assert.equal(accessoriesForInstrumentCount(catalog, selection, 0).size, 0);
});

test('preserves an existing accessory price and notes', () => {
  const accessory = { accessoryId: 1, unitPrice: 50 };
  const selected = new Map([[1, { accessory, quantity: 1, salePrice: 0, notes: 'note' }]]);
  const entry = accessoriesForInstrumentCount([accessory], selected, 2).get(1);
  assert.equal(entry.salePrice, 0);
  assert.equal(entry.notes, 'note');
});
