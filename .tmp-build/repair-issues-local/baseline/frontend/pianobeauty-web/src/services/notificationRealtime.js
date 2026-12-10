import axiosClient from '../api/axiosClient';
import { getAccessToken } from '../api/authStorage';
import { connectNotificationSocket } from './notificationSocket';

export function subscribeNotificationChanges(onChange) {
  const endpoint = new URL(axiosClient.defaults.baseURL, window.location.origin);
  endpoint.port = '5001';
  return connectNotificationSocket({
    url: import.meta.env.VITE_SOCKET_IO_URL || endpoint.origin,
    path: import.meta.env.VITE_SOCKET_IO_PATH || '/socket.io',
    readToken: getAccessToken,
    onChange,
  });
}
