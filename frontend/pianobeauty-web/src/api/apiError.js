export function apiErrorMessage(error, fallback = 'Không thể tải dữ liệu. Vui lòng thử lại.') {
  const data = error?.response?.data;
  if (data?.errors && typeof data.errors === 'object') {
    const messages = Object.entries(data.errors)
      .flatMap(([field, msgs]) => Array.isArray(msgs) ? msgs : [msgs])
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join('. ');
    }
  }
  return data?.error?.message || data?.message || data?.title || error?.message || fallback;
}
