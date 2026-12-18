import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const orderHandoverService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.orderHandovers, { params });
    return data;
  },

  async getById(id) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.orderHandovers}/${id}`);
    return data;
  },

  async create(payload, selectionSession) {
    const { data } = await axiosClient.post(API_ENDPOINTS.orderHandovers, payload, {
      params: { selectionSession },
    });
    return data;
  },

  async refreshSelection(session) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.orderHandovers}/selection/${session}`);
    return data;
  },

  async holdInstrument(session, instrumentId) {
    await axiosClient.put(`${API_ENDPOINTS.orderHandovers}/selection/${session}/${instrumentId}`);
  },

  async releaseSelection(session, instrumentId) {
    const path = `${API_ENDPOINTS.orderHandovers}/selection/${session}`;
    await axiosClient.delete(instrumentId == null ? path : `${path}/${instrumentId}`);
  },

  async update(id, payload) {
    const { data } = await axiosClient.put(`${API_ENDPOINTS.orderHandovers}/${id}`, payload);
    return data;
  },

  async cancel(id, reason = '') {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.orderHandovers}/${id}/cancel`, {
      reason,
    });
    return data;
  },

  async finalize(id) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.orderHandovers}/${id}/finalize`);
    return data;
  },
};

export default orderHandoverService;
