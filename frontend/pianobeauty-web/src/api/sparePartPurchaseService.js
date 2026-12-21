import axiosClient from './axiosClient';

const url = '/api/v1/spare-part-purchases';
export default {
  async getAll() {
    return (await axiosClient.get(url)).data;
  },
  async getById(receiptId) {
    const { data } = await axiosClient.get(url, { params: { receiptId } });
    return data.find((receipt) => String(receipt.id) === String(receiptId));
  },
  async getCount() {
    return (await axiosClient.get(`${url}/count`)).data.total;
  },
  async getLots() {
    return (await axiosClient.get(`${url}/lots`)).data;
  },
  async receive(input) {
    return (await axiosClient.post(url, input)).data;
  },
};
