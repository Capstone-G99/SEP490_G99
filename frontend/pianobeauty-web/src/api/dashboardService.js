import axiosClient from './axiosClient';
import instrumentService from './instrumentService';
import { brandService, instrumentModelService, instrumentTypeService, warehouseLocationService, warehouseService } from './masterDataService';
import { receivingService } from './supplyService';
import { API_ENDPOINTS } from './endpoints';

const dashboardService = {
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
