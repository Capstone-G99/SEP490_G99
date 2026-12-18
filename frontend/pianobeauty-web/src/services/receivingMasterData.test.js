import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveReceivingMasterData } from './receivingMasterData.js';

const item = { maker: 'GERSHWIN', modelNo: '800', usedInstrument: 'UPRIGHT PIANO', locationId: 11 };
const apiError = (status, message) => ({ response: { status, data: { error: { message } } } });

function fixture(seed = {}) {
  const data = { brands: [], types: [], models: [], ...seed };
  const calls = [];
  const service = (key, idKey, firstId) => ({
    async getAll() {
      calls.push(['read', key]);
      return data[key].map((entry) => ({ ...entry }));
    },
    async create(payload) {
      calls.push(['create', key, payload]);
      if (key === 'models') {
        if (!data.brands.some((entry) => entry.brandId === payload.brandId))
          throw apiError(404, 'Không tìm thấy thương hiệu');
        if (!data.types.some((entry) => entry.instrumentTypeId === payload.instrumentTypeId))
          throw apiError(404, 'Không tìm thấy loại nhạc cụ');
      }
      const record = { ...payload, [idKey]: firstId + data[key].length, isActive: true };
      data[key].push(record);
      return record;
    },
  });
  return {
    data,
    calls,
    services: {
      brandService: service('brands', 'brandId', 10),
      instrumentTypeService: service('types', 'instrumentTypeId', 20),
      instrumentModelService: service('models', 'modelId', 30),
    },
  };
}

test('empty catalogs: creates the type before model using actual returned IDs', async () => {
  const { services, calls } = fixture();
  const result = await resolveReceivingMasterData([item], services);
  assert.deepEqual(
    calls.filter(([action]) => action === 'create').map(([, key]) => key),
    ['brands', 'types', 'models'],
  );
  assert.equal(result.items[0].modelId, 30);
  assert.equal(result.items[0].instrumentTypeId, 20);
  assert.deepEqual(result.models[0], {
    brandId: 10,
    instrumentTypeId: 20,
    modelName: '800',
    modelId: 30,
    isActive: true,
  });
});

test('reuses newly created catalog records for other items in the same invoice', async () => {
  const { services, calls } = fixture();
  const result = await resolveReceivingMasterData(
    [item, { ...item, serialNo: 'SECOND' }],
    services,
  );
  assert.equal(result.items.length, 2);
  assert.equal(calls.filter(([action]) => action === 'create').length, 3);
  assert.equal(result.items[0].modelId, result.items[1].modelId);
});

test('same model name from another brand must not be reused', async () => {
  const { services } = fixture({
    brands: [
      { brandId: 7, brandName: 'Yamaha' },
      { brandId: 8, brandName: 'Gershwin' },
    ],
    types: [{ instrumentTypeId: 9, typeName: 'Upright Piano' }],
    models: [{ modelId: 5, modelName: '800', brandId: 7, instrumentTypeId: 9 }],
  });
  const result = await resolveReceivingMasterData([item], services);
  assert.notEqual(result.items[0].modelId, 5);
  assert.equal(result.models.at(-1).brandId, 8);
});

test('existing model uses its actual type and freshly read IDs', async () => {
  const { services, calls } = fixture({
    brands: [{ brandId: 71, brandName: 'gershwin' }],
    types: [{ instrumentTypeId: 81, typeName: 'Digital Piano' }],
    models: [{ modelId: 91, modelName: '800', brandId: 71, instrumentTypeId: 81 }],
  });
  const result = await resolveReceivingMasterData([item], services);
  assert.equal(result.items[0].instrumentTypeId, 81);
  assert.equal(result.items[0].modelId, 91);
  assert.equal(calls.filter(([action]) => action === 'create').length, 0);
});

test('does not substitute a different piano type when the required type is missing', async () => {
  const { services } = fixture({ types: [{ instrumentTypeId: 2, typeName: 'Grand Piano' }] });
  const result = await resolveReceivingMasterData([item], services);
  assert.notEqual(result.items[0].instrumentTypeId, 2);
  assert.equal(result.types.at(-1).typeName, 'UPRIGHT PIANO');
});

test('catalog read failure aborts without creating guessed data', async () => {
  const { services, calls } = fixture();
  services.instrumentTypeService.getAll = async () => {
    throw apiError(503, 'Danh mục đang lỗi');
  };
  await assert.rejects(resolveReceivingMasterData([item], services), /Danh mục đang lỗi/);
  assert.equal(calls.filter(([action]) => action === 'create').length, 0);
});

test('failed type creation never proceeds to model creation', async () => {
  const { services, calls } = fixture();
  services.instrumentTypeService.create = async () => {
    throw apiError(403, 'Không có quyền tạo loại đàn');
  };
  await assert.rejects(
    resolveReceivingMasterData([item], services),
    /GERSHWIN 800.*Không có quyền tạo loại đàn/,
  );
  assert.equal(calls.filter(([action, key]) => action === 'create' && key === 'models').length, 0);
});

test('model creation failure is surfaced instead of returning model ID 1', async () => {
  const { services } = fixture();
  services.instrumentModelService.create = async () => {
    throw apiError(404, 'Không tìm thấy loại nhạc cụ');
  };
  await assert.rejects(
    resolveReceivingMasterData([item], services),
    /GERSHWIN 800.*Không tìm thấy loại nhạc cụ/,
  );
});

test('concurrent duplicate creation refreshes and reuses only the matching model', async () => {
  const { services, data } = fixture();
  services.instrumentModelService.create = async (payload) => {
    data.models.push({ ...payload, modelId: 123 });
    throw apiError(409, 'Model đã tồn tại');
  };
  const result = await resolveReceivingMasterData([item], services);
  assert.equal(result.items[0].modelId, 123);
});

test('invalid API creation response is not accepted as a catalog record', async () => {
  const { services, calls } = fixture();
  services.brandService.create = async () => ({ brandName: 'Gershwin' });
  await assert.rejects(resolveReceivingMasterData([item], services), /không trả về.*hợp lệ/);
  assert.equal(calls.filter(([action, key]) => action === 'create' && key === 'models').length, 0);
});

test('missing invoice metadata is reported instead of using Yamaha/Standard defaults', async () => {
  const { services, calls } = fixture();
  await assert.rejects(
    resolveReceivingMasterData([{ ...item, maker: '' }], services),
    /bổ sung thương hiệu và model/,
  );
  assert.equal(calls.filter(([action]) => action === 'create').length, 0);
});

test('inactive or orphaned catalog relationships are rejected', async () => {
  const { services } = fixture({
    brands: [{ brandId: 10, brandName: 'Gershwin' }],
    models: [{ modelId: 30, brandId: 10, instrumentTypeId: 999, modelName: '800' }],
  });
  await assert.rejects(
    resolveReceivingMasterData([item], services),
    /Loại nhạc cụ của model.*không tồn tại/,
  );
});
