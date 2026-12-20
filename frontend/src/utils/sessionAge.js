import { useEffect, useState } from 'react';

export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function formatDuration(ms) {
  const total = Math.max(0, Math.floor(Number(ms || 0) / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${String(s).padStart(2, '0')}s`;
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

export const ADMIN_SESSION_MS = 24 * 60 * 60 * 1000;

export function sessionStartedAt(user) {
  if (user?.session_started_at) return new Date(user.session_started_at).getTime();
  if (user?.last_login_at) return new Date(user.last_login_at).getTime();
  return 0;
}

export function isAdminSessionExpired(user) {
  const started = sessionStartedAt(user);
  if (!started) return false;
  return Date.now() - started >= ADMIN_SESSION_MS;
}

export function shortDevice(ua) {
  const s = String(ua || '');
  if (!s) return 'Unknown device';
  const browser = /Edg\//.test(s)
    ? 'Edge'
    : /Chrome\//.test(s)
      ? 'Chrome'
      : /Firefox\//.test(s)
        ? 'Firefox'
        : /Safari\//.test(s)
          ? 'Safari'
          : 'Browser';
  const os = /Windows/.test(s)
    ? 'Windows'
    : /Android/.test(s)
      ? 'Android'
      : /iPhone|iPad|iOS/.test(s)
        ? 'iOS'
        : /Mac OS/.test(s)
          ? 'Mac'
          : /Linux/.test(s)
            ? 'Linux'
            : 'device';
  return `${browser} · ${os}`;
}
