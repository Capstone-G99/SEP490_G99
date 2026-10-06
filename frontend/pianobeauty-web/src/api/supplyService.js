import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const collection = (url) => ({
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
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
});

export const supplierService = collection(API_ENDPOINTS.suppliers);
export const batchService = collection(API_ENDPOINTS.batches);

export const receivingService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.receivingRecords, { params });
    return data;
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.receivingRecords}/${id}`);
    return data;
  },
  async create(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.receivingRecords, payload);
    return data;
  },
  async addInstrument(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/instruments`, payload);
    return data;
  },
  async inspect(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/inspect`, payload);
    return data;
  },
};
