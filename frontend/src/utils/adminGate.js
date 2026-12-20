const FALLBACK = '/admin/ran/dashboard/login';

function normalizePath(raw) {
  let p = String(raw || '').trim();
  if (!p) p = FALLBACK;
  if (!p.startsWith('/')) p = `/${p}`;
  p = p.replace(/\/+/g, '/');
  if (p.length > 1) p = p.replace(/\/$/, '');
  return p;
}

export const ADMIN_LOGIN_PATH = normalizePath(
  typeof import.meta !== 'undefined' ? import.meta.env?.VITE_ADMIN_LOGIN_PATH : FALLBACK
);

export function isAdminLoginPath(pathname = window.location.pathname) {
  const p = String(pathname || '').replace(/\/+$/, '') || '/';
  return p === ADMIN_LOGIN_PATH;
}
