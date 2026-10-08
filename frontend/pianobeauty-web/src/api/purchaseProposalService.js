import axiosClient from "./axiosClient";
import { API_ENDPOINTS } from "./endpoints";

const purchaseProposalService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.purchaseProposals, { params });
    return data;
  },

  async create(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.purchaseProposals, payload);
    return data;
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.purchaseProposals}/${id}`);
    return data;
  },
  async approve(id) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.purchaseProposals}/${id}/approve`);
    return data;
  },
  async reject(id, reason) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.purchaseProposals}/${id}/reject`, { reason });
    return data;
  },
  async createPurchaseOrder(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.purchaseProposals}/${id}/purchase-order`, payload);
    return data;
  },
};

export default purchaseProposalService;
