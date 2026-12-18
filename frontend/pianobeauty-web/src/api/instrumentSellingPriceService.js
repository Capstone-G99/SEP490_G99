import axiosClient from './axiosClient';

const url = '/api/v1/instrument-selling-prices';
export default {
  getInstrument: async (id) => (await axiosClient.get(`${url}/instruments/${id}`)).data,
  setInstrument: async (id, price) =>
    (await axiosClient.put(`${url}/instruments/${id}`, { price })).data,
  resetInstrument: async (id) => (await axiosClient.delete(`${url}/instruments/${id}`)).data,
};
