const TOKEN_KEY = 'token';
const USER_KEY = 'user';
export const AUTH_USER_CHANGED_EVENT = 'auth-user-changed';

export function saveSession(
  accessToken,
  user,
  remember = localStorage.getItem(TOKEN_KEY) !== null,
) {
  const storage = remember ? localStorage : sessionStorage;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  storage.setItem(TOKEN_KEY, accessToken);
  storage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent(AUTH_USER_CHANGED_EVENT, { detail: user }));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  window.dispatchEvent(new CustomEvent(AUTH_USER_CHANGED_EVENT, { detail: null }));
}

export function getAccessToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY) || 'null');
  } catch {
    clearSession();
    return null;
  }
}

export function hasSession() {
  return Boolean(getAccessToken() && getCurrentUser());
}
