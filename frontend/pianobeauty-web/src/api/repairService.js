import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const repairService = {
  async getOrders(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairOrders, { params });
    return data;
  },

  async getOrderById(repairOrderId) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.repairOrders}/${repairOrderId}`);
    return data;
  },

  async getDetails(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairDetails, { params });
    return data;
  },

  async getParts(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairParts, { params });
    return data;
  },

  async getCostByInstrument(instrumentId) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.repairCosts}/instruments/${instrumentId}`);
    return data;
  },

  async getCostByOrder(repairOrderId) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.repairCosts}/repair-orders/${repairOrderId}`);
    return data;
  },
};

export default repairService;
