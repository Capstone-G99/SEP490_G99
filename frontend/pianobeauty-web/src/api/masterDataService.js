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

export const brandService = collection(API_ENDPOINTS.brands);
export const instrumentTypeService = collection(API_ENDPOINTS.instrumentTypes);
export const instrumentModelService = collection(API_ENDPOINTS.instrumentModels);
export const warehouseService = collection(API_ENDPOINTS.warehouses);
export const warehouseLocationService = {
  ...collection(API_ENDPOINTS.warehouseLocations),
  /** Lấy options kèm số lượng Instrument, sort tăng dần theo count. */
    async getOptions(warehouseId, product = {}) {
    const { data } = await axiosClient.get(
      `${API_ENDPOINTS.warehouseLocations}/options`,
        { params: { warehouseId, modelId: product.modelId || undefined, sparePartId: product.sparePartId || undefined } }
    );
    return data;
  },
};
