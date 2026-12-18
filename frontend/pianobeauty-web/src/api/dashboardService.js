import axiosClient from './axiosClient';
import instrumentService from './instrumentService';
import { brandService, instrumentModelService, instrumentTypeService, warehouseLocationService, warehouseService } from './masterDataService';
import { receivingService } from './supplyService';
import sparePartPurchaseService from './sparePartPurchaseService';
import outboundOrderService from './outboundOrderService';
import { API_ENDPOINTS } from './endpoints';

const dashboardService = {
  async getStatistics() {
    // Inventory is the only source needed to render the dashboard. Reference
    // data and counters are independent: one unavailable endpoint must not
    // discard inventory data that was loaded successfully.
    const optional = (promise, fallback) =>
      promise
        .then((value) => ({ value, available: true }))
        .catch(() => ({ value: fallback, available: false }));
    const [
      instruments,
      brandsResult,
      modelsResult,
      typesResult,
      receivingResult,
      sparePartResult,
      outboundResult,
    ] = await Promise.all([
      instrumentService.getEveryItem(),
      optional(brandService.getAll(), []),
      optional(instrumentModelService.getAll(), []),
      optional(instrumentTypeService.getAll(), []),
      optional(receivingService.getAll({ page: 1, pageSize: 1 }), { total: 0 }),
      optional(sparePartPurchaseService.getCount(), 0),
      optional(outboundOrderService.getOrders(), []),
    ]);
    const receivingAvailable = receivingResult.available && sparePartResult.available;
    const receivingCount = Number(receivingResult.value?.total);
    const sparePartCount = Number(sparePartResult.value);
    return {
      instruments: Array.isArray(instruments) ? instruments : [],
      brands: Array.isArray(brandsResult.value) ? brandsResult.value : [],
      models: Array.isArray(modelsResult.value) ? modelsResult.value : [],
      types: Array.isArray(typesResult.value) ? typesResult.value : [],
      receivingTotal:
        receivingAvailable && Number.isFinite(receivingCount) && Number.isFinite(sparePartCount)
          ? receivingCount + sparePartCount
          : null,
      receivingTotalAvailable: receivingAvailable,
      outboundOrders:
        outboundResult.available && Array.isArray(outboundResult.value)
          ? outboundResult.value
          : null,
      outboundOrdersAvailable: outboundResult.available,
    };
  },
  async getOverview() {
    const [instruments, brands, models, types, warehouses, locations, repairOrders, receiving] =
      await Promise.all([
        instrumentService.getEveryItem(),
        brandService.getAll(),
        instrumentModelService.getAll(),
        instrumentTypeService.getAll(),
        warehouseService.getAll(),
        warehouseLocationService.getAll(),
        axiosClient
          .get(API_ENDPOINTS.repairOrders)
          .then(({ data }) => data)
          .catch(() => []),
        receivingService.getAll({ page: 1, pageSize: 1 }).catch(() => ({ items: [], total: 0 })),
      ]);
    return { instruments, brands, models, types, warehouses, locations, repairOrders, receiving };
  },
};

export default dashboardService;
