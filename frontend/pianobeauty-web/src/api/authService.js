import axiosClient from './axiosClient';

export const login = async (identifier, password) => {
  try {
    // Assuming identifier is an email for now based on backend DTO
    const response = await axiosClient.post('/api/v1/auth/login', {
      email: identifier,
      password: password
    });

    const { accessToken, user } = response.data;
    
    // Save token to localStorage
    localStorage.setItem('token', accessToken);

    // Return the user object so the auth context can set it
    return user;
  } catch (error) {
    if (error.response && error.response.data && error.response.data.error) {
      throw new Error(error.response.data.error.message);
    }
    throw new Error('Đăng nhập thất bại. Vui lòng thử lại sau.');
  }
};

export const logout = () => {
  localStorage.removeItem('token');
};