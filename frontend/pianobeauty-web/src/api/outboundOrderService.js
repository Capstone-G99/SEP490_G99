import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.outboundOrders;

const outboundOrderService = {
  async getOrders(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },

  async create(payload) {
    const { data } = await axiosClient.post(url, payload);
    return data;
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
    return data;
  },
  async update(id, payload) {
    const { data } = await axiosClient.put(`${url}/${id}`, payload);
    return data;
  },
  async swapItem(id, payload) {
    const { data } = await axiosClient.post(`${url}/${id}/swap`, payload);
    return data;
  },
  async confirmRestock(id) {
    const { data } = await axiosClient.post(`${url}/${id}/confirm-restock`);
    return data;
  },
  async remove(id) {
    await axiosClient.delete(`${url}/${id}`);
  },
  async cancelMissing(id, reason) {
    await axiosClient.post(`${url}/${id}/cancel-missing`, { reason });
  },
};

export default outboundOrderService;
