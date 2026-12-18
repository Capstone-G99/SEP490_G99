import axiosClient from './axiosClient';

export default {
  search: async (query, signal) =>
    (await axiosClient.get('/api/v1/addresses/search', { params: { query }, signal })).data,
  reverse: async (latitude, longitude, signal) =>
    (
      await axiosClient.get('/api/v1/addresses/reverse', {
        params: { latitude, longitude },
        signal,
      })
    ).data,
};
