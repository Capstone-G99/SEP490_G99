import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.instruments;

const instrumentService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },
  async getSummary(params = {}) {
    const { data } = await axiosClient.get(`${url}/summary`, { params });
    return data;
  },
  async getAgeOptions() {
    const { data } = await axiosClient.get(`${url}/age-options`);
    return Array.isArray(data) ? data : [];
  },
  async getEveryItem() {
    const items = [];
    let page = 1;
    while (true) {
      const result = await this.getAll({ page, pageSize: 100 });
      items.push(...result.items);
      if (!result.hasNextPage) return items;
      page += 1;
    }
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
    return data;
  },
  async getStatusHistory(id) {
    const { data } = await axiosClient.get(`${url}/${id}/status-history`);
    return data;
  },
  async create(payload) {
    const { data } = await axiosClient.post(url, payload);
    return data;
  },
  async update(id, payload) {
    const { data } = await axiosClient.put(`${url}/${id}`, payload);
    return data;
  },
  async updateStatus(id, status) {
    const { data } = await axiosClient.patch(`${url}/${id}/status`, { status });
    return data;
  },
  async updateNotes(id, notes) {
    const { data } = await axiosClient.patch(`${url}/${id}/notes`, { notes });
    return data;
  },
  async remove(id) {
    await axiosClient.delete(`${url}/${id}`);
  },
};

export default instrumentService;
