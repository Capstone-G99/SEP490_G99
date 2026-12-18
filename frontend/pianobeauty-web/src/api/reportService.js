import axiosClient from './axiosClient';

const reportService = {
  async getInventorySummary(from, to, groupBy = 'day') {
    const { data } = await axiosClient.get('/api/v1/reports/inventory-summary', {
      params: { from, to, groupBy },
    });
    return data;
  },
};

export default reportService;
