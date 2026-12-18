import axiosClient from './axiosClient';
export const warehouseFloorPlanService = {
  async get() {
    return (await axiosClient.get('/api/v1/warehouse-floor-plan')).data;
  },
  async save(document) {
    return (await axiosClient.put('/api/v1/warehouse-floor-plan', document)).data;
  },
};
