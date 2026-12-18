import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';

const repairService = {
  async getOrders(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairOrders, { params });
    return data;
  },

  async getOrderById(repairOrderId) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.repairOrders}/${repairOrderId}`);
    return data;
  },

  async getHistory(repairOrderId) {
    const { data } = await axiosClient.get(
      `${API_ENDPOINTS.repairOrders}/${repairOrderId}/history`,
    );
    return data;
  },

  async getAssignmentHistory(assignmentId) {
    const { data } = await axiosClient.get(
      `${API_ENDPOINTS.repairOrders}/assignments/${assignmentId}/history`,
    );
    return data;
  },

  async createOrder(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.repairOrders, payload);
    return data;
  },

  async createAssignment(payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.repairOrders}/assignments`, payload);
    return data;
  },

  async cancelAssignment(assignmentId, reason, repairOrderId = null) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.repairOrders}/assignments/${assignmentId}/cancel`,
      { reason, repairOrderId },
    );
    return data;
  },

  async requestOverdue(assignmentId, reason) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.repairOrders}/assignments/${assignmentId}/overdue-request`,
      { reason },
    );
    return data;
  },

  async resolveOverdue(assignmentId, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.repairOrders}/assignments/${assignmentId}/overdue-resolution`,
      payload,
    );
    return data;
  },

  async updateOrder(repairOrderId, payload) {
    const { data } = await axiosClient.put(
      `${API_ENDPOINTS.repairOrders}/${repairOrderId}`,
      payload,
    );
    return data;
  },

  async completeOrder(repairOrderId, payload = {}) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.repairOrders}/${repairOrderId}/complete`,
      payload,
    );
    return data;
  },

  async submitRepairableReport(repairOrderId, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.repairOrders}/${repairOrderId}/repairable-report`,
      payload,
    );
    return data;
  },

  async getDetails(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairDetails, { params });
    return data;
  },

  async createDetail(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.repairDetails, payload);
    return data;
  },

  async getParts(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.repairParts, { params });
    return data;
  },

  async createPart(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.repairParts, payload);
    return data;
  },

  async getCostByInstrument(instrumentId) {
    const { data } = await axiosClient.get(
      `${API_ENDPOINTS.repairCosts}/instruments/${instrumentId}`,
    );
    return data;
  },

  async getCostByOrder(repairOrderId) {
    const { data } = await axiosClient.get(
      `${API_ENDPOINTS.repairCosts}/repair-orders/${repairOrderId}`,
    );
    return data;
  },
};

export default repairService;
