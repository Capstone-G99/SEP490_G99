import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs
  .readFileSync(new URL('./dashboardService.js', import.meta.url), 'utf8')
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
    sparePartPurchaseService: { getCount: async () => 203 },
    outboundOrderService: { getOrders: async () => [{ outboundOrderId: 1 }] },
    ...overrides,
  };
  return vm.runInNewContext(source, context);
}

test('statistics combine both receipt totals, including purchases beyond the list limit', async () => {
  const result = await createService().getStatistics();
  assert.equal(result.receivingTotal, 245);
  assert.equal(result.instruments.length, 2);
  assert.equal(result.outboundOrders.length, 1);
  assert.equal(result.outboundOrdersAvailable, true);
});

test('a failed outbound request does not hide the core statistics', async () => {
  const result = await createService({
    outboundOrderService: {
      getOrders: async () => {
        throw new Error('Outbound API unavailable');
      },
    },
  }).getStatistics();

  assert.equal(result.instruments.length, 2);
  assert.equal(result.receivingTotal, 245);
  assert.equal(result.outboundOrders, null);
  assert.equal(result.outboundOrdersAvailable, false);
});

test('a failed receipt counter does not hide inventory or silently become zero', async () => {
  const failure = new Error('Receipt API unavailable');
  for (const override of [
    {
      receivingService: {
        getAll: async () => {
          throw failure;
        },
      },
    },
    {
      sparePartPurchaseService: {
        getCount: async () => {
          throw failure;
        },
      },
    },
  ]) {
    const result = await createService(override).getStatistics();
    assert.equal(result.instruments.length, 2);
    assert.equal(result.receivingTotal, null);
    assert.equal(result.receivingTotalAvailable, false);
  }
});

test('empty data is successful and failed reference data falls back to empty collections', async () => {
  const empty = await createService({
    instrumentService: { getEveryItem: async () => [] },
    receivingService: { getAll: async () => ({ items: [], total: 0 }) },
    sparePartPurchaseService: { getCount: async () => 0 },
  }).getStatistics();
  assert.equal(empty.instruments.length, 0);
  assert.equal(empty.receivingTotal, 0);
  for (const name of ['brandService', 'instrumentModelService', 'instrumentTypeService']) {
    const result = await createService({
      [name]: {
        getAll: async () => {
          throw new Error(name);
        },
      },
    }).getStatistics();
    const property = {
      brandService: 'brands',
      instrumentModelService: 'models',
      instrumentTypeService: 'types',
    }[name];
    assert.equal(result.instruments.length, 2);
    assert.equal(result[property].length, 0);
  }
});

test('inventory failure remains a page-level error', async () => {
  await assert.rejects(
    createService({
      instrumentService: {
        getEveryItem: async () => {
          throw new Error('Inventory unavailable');
        },
      },
    }).getStatistics(),
    { message: 'Inventory unavailable' },
  );
});
