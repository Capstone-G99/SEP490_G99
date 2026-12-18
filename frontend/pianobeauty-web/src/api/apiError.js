export function apiErrorMessage(error, fallback = 'Không thể tải dữ liệu. Vui lòng thử lại.') {
  const data = error?.response?.data;
  if (typeof data === 'string' && data.trim()) {
    try {
      const parsed = JSON.parse(data);
      if (typeof parsed === 'string' && parsed.trim()) {
        return parsed;
      }
      if (parsed?.message || parsed?.title) {
        return parsed.message || parsed.title;
      }
    } catch {
      return data.trim();
    }
  }
  if (data?.errors && typeof data.errors === 'object') {
    const messages = Object.entries(data.errors)
      .flatMap(([field, msgs]) => (Array.isArray(msgs) ? msgs : [msgs]))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join('. ');
    }
  }
  // GlobalExceptionMiddleware intentionally uses a generic public message for
  // HTTP 500, but also returns `detailed` so the UI can identify the actual
  // failing database/business operation while running the admin application.
  if (data?.message === 'An internal server error occurred.' && data?.detailed) {
    return data.detailed;
  }
  return (
    data?.error?.message ||
    data?.message ||
    data?.detailed ||
    data?.title ||
    error?.message ||
    fallback
  );
}
