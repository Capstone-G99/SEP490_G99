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
  async deactivateMany(locationIds, areaName = null) {
    await axiosClient.post(`${API_ENDPOINTS.warehouseLocations}/deactivate`, {
      locationIds,
      areaName,
    });
  },
  async updateLabels(id, payload) {
    await axiosClient.put(`${API_ENDPOINTS.warehouseLocations}/${id}/labels`, payload);
  },
  /** Lấy options kèm số lượng Instrument, sort tăng dần theo count. */
  async getOptions(params = {}) {
    const queryParams =
      typeof params === 'object' && params !== null
        ? params
        : params
          ? { warehouseId: params }
          : {};
    const { data } = await axiosClient.get(`${API_ENDPOINTS.warehouseLocations}/options`, {
      params: queryParams,
    });
    return data;
  },
  async clearInventoryTestData() {
    const { data } = await axiosClient.delete(
      `${API_ENDPOINTS.warehouseLocations}/test-data/inventory`,
    );
    return data;
  },
};
export const supplierService = collection(API_ENDPOINTS.suppliers);
