import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.accessories;

const accessoryService = {
  /**
   * List accessories with optional filters.
   * @param {{search?: string, category?: string, locationId?: number}} params
   * @returns {Promise<Array>}
   */
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },

  /**
   * Fetch a single accessory by id.
   * @param {number} id
   * @returns {Promise<any>}
   */
  async getById(id) {
    const { data } = await axiosClient.get(`${url}/${id}`);
    return data;
  },

  /**
   * Create a new accessory.
   * @param {object} payload
   * @returns {Promise<any>}
   */
  async create(payload) {
    const { data } = await axiosClient.post(url, payload);
    return data;
  },

  /**
   * Update an existing accessory.
   * @param {number} id
   * @param {object} payload
   * @returns {Promise<any>}
   */
  async update(id, payload) {
    const { data } = await axiosClient.put(`${url}/${id}`, payload);
    return data;
  },

  /**
   * Delete an accessory.
   * @param {number} id
   * @returns {Promise<void>}
   */
  async remove(id) {
    await axiosClient.delete(`${url}/${id}`);
  },
};

export default accessoryService;

