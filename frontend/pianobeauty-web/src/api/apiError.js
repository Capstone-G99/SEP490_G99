export function apiErrorMessage(error, fallback = 'Không thể tải dữ liệu. Vui lòng thử lại.') {
  return error.response?.data?.error?.message || error.response?.data?.message || error.message || fallback;
}
