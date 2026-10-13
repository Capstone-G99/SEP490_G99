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
export const batchService = {
  ...collection(API_ENDPOINTS.batches),
  async exportExcel(id, fileName = `purchase-order-${id}.xls`) {
    const response = await axiosClient.get(`${API_ENDPOINTS.batches}/${id}/export`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  },
};

export const receivingService = {
  async getAll(params = {}) {
    const { data } = await axiosClient.get(API_ENDPOINTS.receivingRecords, { params });
    return data;
  },
  async getById(id) {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.receivingRecords}/${id}`);
    return data;
  },
  async getRepairTechnicians() {
    const { data } = await axiosClient.get(`${API_ENDPOINTS.receivingRecords}/repair-technicians`);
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
  async addQuantityEntry(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries`, payload);
    return data;
  },
  async updateQuantityEntry(id, entryId, payload) {
    const { data } = await axiosClient.put(`${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries/${entryId}`, payload);
    return data;
  },
  async deleteQuantityEntry(id, entryId) {
    const { data } = await axiosClient.delete(`${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries/${entryId}`);
    return data;
  },
  async confirmQuantity(id) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/confirm-quantity`);
    return data;
  },
  async confirmSpareParts(id) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/confirm-spare-parts`);
    return data;
  },
  async assignRepairTechnician(id, technicianId) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/repair-technician`, { technicianId });
    return data;
  },
  async assessRepair(id, instrumentId, isRepairable, notes = null) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/instruments/${instrumentId}/repair-assessment`, { isRepairable, notes });
    return data;
  },
  async inspect(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/inspect`, payload);
    return data;
  },
  async reportQuantityDiscrepancy(id, notes) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/quantity-discrepancy`, { notes });
    return data;
  },
  async validateSerials(id, payload) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/validate-serials`, payload);
    return data;
  },
};

export const discrepancyService = {
  async getAll() {
    const { data } = await axiosClient.get(API_ENDPOINTS.receivingDiscrepancies);
    return data;
  },
  async decide(id, decision, notes = null) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingDiscrepancies}/${id}/decision`, { decision, notes });
    return data;
  },
};
