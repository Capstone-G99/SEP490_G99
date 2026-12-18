import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const inventoryService = {
  async transferInstrument(payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.inventory}/transfer`, payload);
    return data;
  },
  async previewSmartArrangement() {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.inventory}/smart-arrangement/preview`);
    return data;
  },
  async applySmartArrangement(planId) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.inventory}/smart-arrangement/apply`, {
      planId,
    });
    return data;
  },
};

export default inventoryService;
