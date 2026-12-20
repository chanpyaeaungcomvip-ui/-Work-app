export function apiBase() {
  const raw = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');
  return raw;
}

import { Capacitor } from '@capacitor/core';

export function isNativeApp() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function rewriteHost(url, base) {
  if (!base) return url;
  return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, base);
}

export function assetUrl(src) {
  const url = String(src || '').trim();
  if (!url) return url;
  if (/^(data:|blob:)/i.test(url)) return url;
  const base = apiBase();
  if (/^https?:\/\//i.test(url)) return rewriteHost(url, base);
  if (base && url.startsWith('/')) return `${base}${url}`;
  return url;
}
