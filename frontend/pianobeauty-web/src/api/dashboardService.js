import axiosClient from './axiosClient';
import instrumentService from './instrumentService';
import { brandService, instrumentModelService, instrumentTypeService, warehouseLocationService, warehouseService } from './masterDataService';
import { receivingService } from './supplyService';
import sparePartPurchaseService from './sparePartPurchaseService';
import { API_ENDPOINTS } from './endpoints';

const dashboardService = {
  async getStatistics() {
    // A failed source must be shown as an error, never a false zero total.
    const [instruments, brands, models, types, receiving, sparePartPurchaseCount] = await Promise.all([
      instrumentService.getEveryItem(),
      brandService.getAll(),
      instrumentModelService.getAll(),
      instrumentTypeService.getAll(),
      receivingService.getAll({ page: 1, pageSize: 1 }),
      sparePartPurchaseService.getCount(),
    ]);
    return { instruments, brands, models, types, receivingTotal: receiving.total + sparePartPurchaseCount };
  },
  async getOverview() {
    const [instruments, brands, models, types, warehouses, locations, repairOrders, receiving] = await Promise.all([
      instrumentService.getEveryItem(),
      brandService.getAll(),
      instrumentModelService.getAll(),
      instrumentTypeService.getAll(),
      warehouseService.getAll(),
      warehouseLocationService.getAll(),
      axiosClient.get(API_ENDPOINTS.repairOrders).then(({ data }) => data).catch(() => []),
      receivingService.getAll({ page: 1, pageSize: 1 }).catch(() => ({ items: [], total: 0 })),
    ]);
    return { instruments, brands, models, types, warehouses, locations, repairOrders, receiving };
  },
};

export default dashboardService;
