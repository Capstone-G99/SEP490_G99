import { apiErrorMessage } from '../api/apiError.js';

const normalizeName = (value) =>
  String(value || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi');
const unwrap = (result) => result?.data ?? result;
const requireList = (result) => {
  const data = unwrap(result);
  if (Array.isArray(data)) {
    return data;
  }
  if (Array.isArray(data?.items)) {
    return data.items;
  }
  throw new Error('API trả về danh mục không hợp lệ.');
};

// Resolve every item before creating warehouse instruments. Never substitute
// arbitrary IDs when a catalog is empty, stale, or could not be loaded.
export async function resolveReceivingMasterData(
  items,
  { brandService, instrumentTypeService, instrumentModelService },
) {
  let brands, types, models;
  try {
    [brands, types, models] = await Promise.all([
      brandService.getAll(),
      instrumentTypeService.getAll(),
      instrumentModelService.getAll(),
    ]).then((results) => results.map(requireList));
  } catch (error) {
    throw new Error(`Không thể tải danh mục để nhập kho: ${apiErrorMessage(error)}`);
  }

  const catalogs = {
    brands: { list: brands, service: brandService, id: 'brandId' },
    types: { list: types, service: instrumentTypeService, id: 'instrumentTypeId' },
    models: { list: models, service: instrumentModelService, id: 'modelId' },
  };

  const ensure = async (key, matches, payload, label) => {
    const catalog = catalogs[key];
    let record = catalog.list.find(matches);
    if (!record) {
      try {
        record = unwrap(await catalog.service.create(payload));
        if (!(Number(record?.[catalog.id]) > 0) || !matches(record)) {
          throw new Error(`API không trả về ${label} hợp lệ.`);
        }
        catalog.list.push(record);
      } catch (error) {
        // Another session may have created the same record after our read.
        if (error?.response?.status === 409) {
          catalog.list = requireList(await catalog.service.getAll());
          record = catalog.list.find(matches);
        }
        if (!record) {
          throw new Error(`Không thể tạo ${label}: ${apiErrorMessage(error)}`);
        }
        if (error?.response?.status !== 409) {
          throw error;
        }
      }
    }
    if (!(Number(record[catalog.id]) > 0) || record.isActive === false) {
      throw new Error(`${label} không hợp lệ hoặc đã ngừng sử dụng.`);
    }
    return record;
  };

  const resolvedItems = [];
  for (const item of items) {
    const makerName = String(item.maker || '').trim();
    const modelName = String(item.modelNo || '').trim();
    const typeName = String(item.usedInstrument || '').trim();
    const itemName =
      [makerName, modelName].filter(Boolean).join(' ') || item.serialNo || 'chưa rõ tên';
    try {
      if (!makerName || !modelName) {
        throw new Error('Cần bổ sung thương hiệu và model trên hóa đơn.');
      }
      const brand = await ensure(
        'brands',
        (entry) => normalizeName(entry.brandName) === normalizeName(makerName),
        { brandName: makerName },
        `thương hiệu "${makerName}"`,
      );
      const matchesModel = (entry) =>
        Number(entry.brandId) === Number(brand.brandId) &&
        normalizeName(entry.modelName) === normalizeName(modelName);
      const existingModel = catalogs.models.list.find(matchesModel);
      let type;
      if (existingModel) {
        // A model belongs to one type; reuse that relationship, not a fuzzy
        // match against the first type containing the word "piano".
        type = catalogs.types.list.find(
          (entry) => Number(entry.instrumentTypeId) === Number(existingModel.instrumentTypeId),
        );
        if (!type || type.isActive === false) {
          throw new Error(
            `Loại nhạc cụ của model "${modelName}" không tồn tại hoặc đã ngừng sử dụng.`,
          );
        }
      } else {
        if (!typeName) {
          throw new Error('Cần bổ sung loại nhạc cụ trên hóa đơn.');
        }
        type = await ensure(
          'types',
          (entry) => normalizeName(entry.typeName) === normalizeName(typeName),
          { typeName },
          `loại nhạc cụ "${typeName}"`,
        );
      }
      const model = await ensure(
        'models',
        matchesModel,
        {
          brandId: Number(brand.brandId),
          instrumentTypeId: Number(type.instrumentTypeId),
          modelName,
        },
        `model "${makerName} ${modelName}"`,
      );
      const modelType = catalogs.types.list.find(
        (entry) => Number(entry.instrumentTypeId) === Number(model.instrumentTypeId),
      );
      if (!modelType || modelType.isActive === false) {
        throw new Error(`Loại nhạc cụ của model "${modelName}" không hợp lệ.`);
      }
      resolvedItems.push({
        item,
        modelId: Number(model.modelId),
        instrumentTypeId: Number(modelType.instrumentTypeId),
      });
    } catch (error) {
      throw new Error(
        `Không thể chuẩn bị danh mục cho đàn "${itemName}": ${apiErrorMessage(error)}`,
      );
    }
  }

  return {
    items: resolvedItems,
    brands: catalogs.brands.list,
    types: catalogs.types.list,
    models: catalogs.models.list,
  };
}
