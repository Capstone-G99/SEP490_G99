import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const permissionService = {
  async getRoles() {
    const { data } = await axiosClient.get(API_ENDPOINTS.roles);
    return data;
  },
  async getPermissions() {
    const { data } = await axiosClient.get(API_ENDPOINTS.permissions);
    return data;
  },
  async createRole(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.roles, payload);
    return data;
  },
  async updateRole(id, payload) {
    const { data } = await axiosClient.put(`${API_ENDPOINTS.roles}/${id}`, payload);
    return data;
  },
  async deleteRole(id) {
    await axiosClient.delete(`${API_ENDPOINTS.roles}/${id}`);
  },
  async updateRolePermissions(id, permissionIds) {
    const { data } = await axiosClient.patch(`${API_ENDPOINTS.roles}/${id}/permissions`, {
      permissionIds,
    });
    return data;
  },
  async assignPermissionGroup(groupCode, permissionIds) {
    await axiosClient.patch(`${API_ENDPOINTS.permissions}/groups/${groupCode}`, { permissionIds });
  },
  async getPermissionGroups() {
    const { data } = await axiosClient.get(API_ENDPOINTS.permissionGroups);
    return data;
  },
  async createPermissionGroup(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.permissionGroups, payload);
    return data;
  },
  async updatePermissionGroup(id, payload) {
    const { data } = await axiosClient.put(`${API_ENDPOINTS.permissionGroups}/${id}`, payload);
    return data;
  },
  async deletePermissionGroup(id) {
    await axiosClient.delete(`${API_ENDPOINTS.permissionGroups}/${id}`);
  },
};

export default permissionService;
