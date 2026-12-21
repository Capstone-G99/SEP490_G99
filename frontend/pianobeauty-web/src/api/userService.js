import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const url = API_ENDPOINTS.users;

const userService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(url, { params });
    return data;
  },
  async getEveryUser(filters = {}) {
    const items = [];
    let page = 1;
    while (true) {
      const result = await this.getAll({ ...filters, page, pageSize: 100 });
      items.push(...result.items);
      if (!result.hasNextPage) {
        return { ...result, items };
      }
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
  async deactivate(id) {
    await axiosClient.delete(`${url}/${id}`);
  },
  async unlock(id) {
    const { data } = await axiosClient.post(`${url}/${id}/unlock`);
    return data;
  },
  async assignRole(id, roleId) {
    const { data } = await axiosClient.post(`${url}/${id}/roles`, { roleId });
    return data;
  },
  async getRoles() {
    const { data } = await axiosClient.get(API_ENDPOINTS.roles);
    return data;
  },
  async resetPassword(id) {
    const { data } = await axiosClient.post(`${url}/${id}/reset-password`);
    return data;
  },
  async getPasswordResetRequests() {
    const { data } = await axiosClient.get(`${url}/password-reset-requests`);
    return data;
  },
  async approvePasswordResetRequest(id) {
    const { data } = await axiosClient.post(`${url}/password-reset-requests/${id}/approve`);
    return data;
  },
  async rejectPasswordResetRequest(id) {
    const { data } = await axiosClient.post(`${url}/password-reset-requests/${id}/reject`);
    return data;
  },
};

export default userService;
