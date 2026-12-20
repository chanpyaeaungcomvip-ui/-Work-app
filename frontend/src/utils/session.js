export function getPortalFromPath(pathname = window.location.pathname) {
  return pathname.startsWith('/admin') ? 'admin' : 'customer';
}

export function tokenKey(portal) {
  return portal === 'admin' ? 'ts_admin_token' : 'ts_customer_token';
}

export function userKey(portal) {
  return portal === 'admin' ? 'ts_admin_user' : 'ts_customer_user';
}

export function readUser(portal) {
  try {
    const raw = localStorage.getItem(userKey(portal));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function readToken(portal) {
  return localStorage.getItem(tokenKey(portal));
}

export function writeSession(portal, user, token) {
  localStorage.setItem(tokenKey(portal), token);
  localStorage.setItem(userKey(portal), JSON.stringify(user));
}

export function clearSession(portal) {
  localStorage.removeItem(tokenKey(portal));
  localStorage.removeItem(userKey(portal));
}

/** One-time migrate legacy single-session keys into portal buckets */
export function migrateLegacySession() {
  const legacyToken = localStorage.getItem('token');
  const legacyUserRaw = localStorage.getItem('user');
  if (!legacyToken || !legacyUserRaw) return;

  try {
    const legacyUser = JSON.parse(legacyUserRaw);
    const portal =
      legacyUser.role === 'admin' || legacyUser.role === 'staff' ? 'admin' : 'customer';
    if (!readToken(portal)) {
      writeSession(portal, legacyUser, legacyToken);
    }
  } catch {
    /* ignore */
  }

  localStorage.removeItem('token');
  localStorage.removeItem('user');
}
