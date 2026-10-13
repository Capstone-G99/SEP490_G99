import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.instruments;

const instrumentService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },
  async getEveryItem(params = {}) {
    const items = [];
    let page = 1;
    while (true) {
      const result = await this.getAll({ ...params, page, pageSize: 100 });
      items.push(...(result.items || []));
      if (!result.hasNextPage || !result.items?.length) return items;
      page += 1;
    }
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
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
  async remove(id) {
    await axiosClient.delete(`${url}/${id}`);
  },
};

export default instrumentService;
