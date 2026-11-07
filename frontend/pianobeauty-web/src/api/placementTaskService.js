import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

// UC-58A — Phiếu xếp kho (warehouse placement task).
// Toàn bộ state của phiếu xếp kho nằm ở server; frontend KHÔNG dùng
// localStorage cho dữ liệu này.
const url = API_ENDPOINTS.placementTasks;

const placementTaskService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
    return data;
  },
  async create(receivingRecordId, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${receivingRecordId}/placement-tasks`,
      payload,
    );
    return data;
  },
  async start(id) {
    const { data } = await axiosClient.post(`${url}/${id}/start`);
    return data;
  },
  async completeItem(id, itemId, note = null) {
    const { data } = await axiosClient.put(`${url}/${id}/items/${itemId}/complete`, { note });
    return data;
  },
  async complete(id) {
    const { data } = await axiosClient.post(`${url}/${id}/complete`);
    return data;
  },
};

export default placementTaskService;
