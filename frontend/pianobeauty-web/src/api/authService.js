import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';
import { clearSession, saveSession } from './authStorage';

export { getAccessToken, getCurrentUser, hasSession } from './authStorage';

export const login = async (identifier, password) => {
  try {
    const response = await axiosClient.post(`${API_ENDPOINTS.auth}/login`, {
      email: identifier.trim(),
      password: password
    });

    const { accessToken, user } = response.data;
    if (!accessToken || !user) throw new Error('Phản hồi đăng nhập không hợp lệ.');
    
    saveSession(accessToken, user);

    // Return the user object so the auth context can set it
    return user;
  } catch (error) {
    throw new Error(error.response?.data?.error?.message || error.response?.data?.message || error.message || 'Đăng nhập thất bại.');
  }
};

export const logout = () => {
  clearSession();
};

export const requestPasswordReset = async (email) => {
  const response = await axiosClient.post(`${API_ENDPOINTS.auth}/forgot-password`, { email: email.trim() });
  return response.data;
};
