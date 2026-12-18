import axiosClient from './axiosClient';
import { getAccessToken } from './authStorage';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.outboundOrders;

const outboundOrderService = {
  async getOrders(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },

  async create(payload, selectionSession) {
    const { data } = await axiosClient.post(url, payload, { params: { selectionSession } });
    return data;
  },
  async refreshSelection(session) {
    const { data } = await axiosClient.post(`${url}/selection/${session}`);
    return data;
  },
  async holdInstrument(session, instrumentId) {
    await axiosClient.put(`${url}/selection/${session}/${instrumentId}`);
  },
  async releaseSelection(session, instrumentId) {
    const path = `${url}/selection/${session}`;
    await axiosClient.delete(instrumentId == null ? path : `${path}/${instrumentId}`);
  },
  releaseOnExit(session) {
    const token = getAccessToken();
    if (!token) {
      return;
    }
    const endpoint = axiosClient.getUri({ url: `${url}/selection/${session}` });
    void fetch(endpoint, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
      keepalive: true,
    }).catch(() => {});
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
  async finalize(id) {
    const { data } = await axiosClient.post(`${url}/${id}/finalize`);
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
