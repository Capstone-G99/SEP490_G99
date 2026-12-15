import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.spareParts;

const sparePartService = {
  /**
   * List spare parts with optional filters.
   * @param {{search?: string, category?: string, belowThreshold?: boolean}} params
   * @returns {Promise<Array<SparePartDto>>}
   */
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },

  /**
   * Fetch a single spare part by id.
   * @param {number} id
   * @returns {Promise<SparePartDto>}
   */
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
    return data;
  },

  /**
   * Create a new spare part.
   * @param {CreateSparePartDto} payload
   * @returns {Promise<SparePartDto>}
   */
  async create(payload) {
    const { data } = await axiosClient.post(url, payload);
    return data;
  },

  /**
   * Update an existing spare part.
   * @param {number} id
   * @param {UpdateSparePartDto} payload
   * @returns {Promise<SparePartDto>}
   */
  async update(id, payload) {
    const { data } = await axiosClient.put(`${url}/${id}`, payload);
    return data;
  },

  /**
   * Soft-delete a spare part.
   * @param {number} id
   * @returns {Promise<void>}
   */
  async remove(id) {
    await axiosClient.delete(`${url}/${id}`);
  },

  /**
   * Convenience helper: only parts at or below their reorder threshold.
   * @returns {Promise<Array<SparePartDto>>}
   */
  async getBelowThreshold() {
    return this.getAll({ belowThreshold: true });
  },
};

export default sparePartService;
