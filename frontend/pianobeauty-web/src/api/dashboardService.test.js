import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./dashboardService.js', import.meta.url), 'utf8')
  .replace(/^import .*;\r?\n/gm, '')
  .replace('export default dashboardService;', 'dashboardService;');

function createService(overrides = {}) {
  const collection = { getAll: async () => [] };
  const context = {
    instrumentService: { getEveryItem: async () => [{ instrumentId: 1 }, { instrumentId: 2 }] },
    brandService: collection,
    instrumentModelService: collection,
    instrumentTypeService: collection,
    receivingService: { getAll: async () => ({ items: [{ receivingRecordId: 1 }], total: 42 }) },
    ...overrides,
  };
  return vm.runInNewContext(source, context);
}

test('statistics use the receipt total rather than the size of its one-row page', async () => {
  const result = await createService().getStatistics();
  assert.equal(result.receiving.total, 42);
  assert.equal(result.receiving.items.length, 1);
  assert.equal(result.instruments.length, 2);
});

test('a failed receipt request cannot silently become a zero total', async () => {
  const failure = new Error('Receipt API unavailable');
  await assert.rejects(createService({ receivingService: { getAll: async () => { throw failure; } } }).getStatistics(),
    error => error === failure);
});

test('empty data is successful but failure of any required source remains an error', async () => {
  const empty = await createService({ instrumentService: { getEveryItem: async () => [] },
    receivingService: { getAll: async () => ({ items: [], total: 0 }) } }).getStatistics();
  assert.equal(empty.instruments.length, 0);
  assert.equal(empty.receiving.total, 0);
  for (const name of ['brandService', 'instrumentModelService', 'instrumentTypeService']) {
    await assert.rejects(createService({ [name]: { getAll: async () => { throw new Error(name); } } }).getStatistics(),
      { message: name });
  }
  await assert.rejects(createService({ instrumentService: { getEveryItem: async () => { throw new Error('Inventory unavailable'); } } }).getStatistics(),
    { message: 'Inventory unavailable' });
});
