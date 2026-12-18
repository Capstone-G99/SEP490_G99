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
  async updateStatus(id, status) {
    const { data } = await axiosClient.patch(`${API_ENDPOINTS.batches}/${id}/status`, { status });
    return data;
  },
  async exportExcel(id, fileName = `purchase-order-${id}.xls`) {
    const response = await axiosClient.get(`${API_ENDPOINTS.batches}/${id}/export`, {
      responseType: 'blob',
    });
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
    if (!id) {
      return null;
    }
    // Client timestamp IDs (e.g. 1793244694232) are invoice receiving records, not legacy backend table records
    if (Number(id) > 1000000000000) {
      try {
        const raw = localStorage.getItem('pb_commercial_invoices');
        if (raw) {
          const invoices = JSON.parse(raw);
          const inv =
            Array.isArray(invoices) &&
            invoices.find(
              (i) =>
                String(i.receivingRecordId) === String(id) ||
                String(i.receivingCode) === String(id),
            );
          if (inv?.receivingRecordJson) {
            return typeof inv.receivingRecordJson === 'string'
              ? JSON.parse(inv.receivingRecordJson)
              : inv.receivingRecordJson;
          }
        }
      } catch {}
      return null;
    }

    try {
      const { data } = await axiosClient.get(`${API_ENDPOINTS.receivingRecords}/${id}`);
      return data;
    } catch (err) {
      if (err?.response?.status === 404) {
        try {
          const raw = localStorage.getItem('pb_commercial_invoices');
          if (raw) {
            const invoices = JSON.parse(raw);
            const inv =
              Array.isArray(invoices) &&
              invoices.find(
                (i) =>
                  String(i.receivingRecordId) === String(id) ||
                  String(i.receivingCode) === String(id),
              );
            if (inv?.receivingRecordJson) {
              return typeof inv.receivingRecordJson === 'string'
                ? JSON.parse(inv.receivingRecordJson)
                : inv.receivingRecordJson;
            }
          }
        } catch {}
        return null;
      }
      throw err;
    }
  },
  async getManyByIds(ids) {
    if (!ids.length) {
      return [];
    }
    const { data } = await axiosClient.get(`${API_ENDPOINTS.receivingRecords}/details`, {
      params: { ids },
      paramsSerializer: { indexes: null },
    });
    return Array.isArray(data) ? data : [];
  },
  async create(payload) {
    const { data } = await axiosClient.post(API_ENDPOINTS.receivingRecords, payload);
    return data;
  },
  async finalizeInvoice(payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/finalize-invoice`,
      payload,
    );
    return data;
  },
  async recoverInvoiceDeduction(id) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/finalize-invoice/${id}/recover-deduction`,
    );
    return data;
  },
  // Rollback một phiếu nhập đang ở trạng thái Draft (khi ghi nhận dòng nhập lỗi giữa chừng).
  async remove(id) {
    const { data } = await axiosClient.delete(`${API_ENDPOINTS.receivingRecords}/${id}`);
    return data;
  },
  async addInstrument(id, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/instruments`,
      payload,
    );
    return data;
  },
  async addQuantityEntry(id, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries`,
      payload,
    );
    return data;
  },
  async updateQuantityEntry(id, entryId, payload) {
    const { data } = await axiosClient.put(
      `${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries/${entryId}`,
      payload,
    );
    return data;
  },
  async deleteQuantityEntry(id, entryId) {
    const { data } = await axiosClient.delete(
      `${API_ENDPOINTS.receivingRecords}/${id}/quantity-entries/${entryId}`,
    );
    return data;
  },
  async complete(id) {
    const { data } = await axiosClient.post(`${API_ENDPOINTS.receivingRecords}/${id}/complete`);
    return data;
  },
  async confirmSpareParts(id) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/confirm-spare-parts`,
    );
    return data;
  },
  async inspect(id, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/inspect`,
      payload,
    );
    return data;
  },
  async reportQuantityDiscrepancy(id, notes) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/quantity-discrepancy`,
      { notes },
    );
    return data;
  },
  async validateSerials(id, payload) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingRecords}/${id}/validate-serials`,
      payload,
    );
    return data;
  },
  async assignTechnician(id, technicianId) {
    const { data } = await axiosClient.patch(`${API_ENDPOINTS.receivingRecords}/${id}/technician`, {
      technicianId,
    });
    return data;
  },
};

export const discrepancyService = {
  async getAll() {
    const { data } = await axiosClient.get(API_ENDPOINTS.receivingDiscrepancies);
    return data;
  },
  async decide(id, decision, notes = null) {
    const { data } = await axiosClient.post(
      `${API_ENDPOINTS.receivingDiscrepancies}/${id}/decision`,
      { decision, notes },
    );
    return data;
  },
};
