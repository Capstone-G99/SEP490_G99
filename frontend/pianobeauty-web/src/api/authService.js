import axiosClient from './axiosClient';
import { API_ENDPOINTS } from './endpoints';
import { clearSession, getAccessToken, getCurrentUser, saveSession } from './authStorage';

export { getAccessToken, getCurrentUser, hasSession } from './authStorage';

export const login = async (identifier, password, remember = false) => {
  try {
    const response = await axiosClient.post(`${API_ENDPOINTS.auth}/login`, {
      email: identifier.trim(),
      password: password,
    });

    const { accessToken, user } = response.data;
    if (!accessToken || !user) {
      throw new Error('Phản hồi đăng nhập không hợp lệ.');
    }

    saveSession(accessToken, user, remember);

    // Return the user object so the auth context can set it
    return user;
  } catch (error) {
    throw new Error(
      error.response?.data?.error?.message ||
        error.response?.data?.message ||
        error.message ||
        'Đăng nhập thất bại.',
    );
  }
};

export const logout = () => {
  clearSession();
};

export const requestPasswordReset = async (email) => {
  const response = await axiosClient.post(`${API_ENDPOINTS.auth}/forgot-password`, {
    email: email.trim(),
  });
  return response.data;
};

export const resetPasswordWithToken = async (token, newPassword) => {
  const { data } = await axiosClient.post(`${API_ENDPOINTS.auth}/reset-password`, {
    token,
    newPassword,
  });
  return data;
};

export const getMyProfile = async () => {
  const { data } = await axiosClient.get(`${API_ENDPOINTS.auth}/me`);
  return data;
};

export const updateMyProfile = async (payload) => {
  const { data } = await axiosClient.put(`${API_ENDPOINTS.auth}/me`, payload);
  const current = getCurrentUser() || {};
  const sessionUser = {
    ...current,
    id: data.userId ?? current.id,
    username: data.username,
    email: data.email,
    fullName: data.fullName,
    phone: data.phone,
    role: data.roleCode || data.roleName || current.role,
  };
  saveSession(getAccessToken(), sessionUser);
  return sessionUser;
};

export const changeMyPassword = async (currentPassword, newPassword) => {
  const { data } = await axiosClient.post(`${API_ENDPOINTS.auth}/change-password`, {
    currentPassword,
    newPassword,
  });
  return data;
};
