import { createContext, useContext, useEffect, useState } from 'react';
import { platformApi } from '../services/api';
import { assetUrl } from '../utils/assetUrl';

export const DEFAULT_BRANDING = {
  app_name: 'HipVan',
  tagline: 'MarketPlate',
  logo_url: null,
  primary_color: '#00bdb3',
};

const CACHE_KEY = 'ts_branding_cache';
const LOGO_MAX = 1.8 * 1024 * 1024;

function parseHex(hex) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return { r: 0, g: 189, b: 179 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function toHex({ r, g, b }) {
  return `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;
}

function readCachedBranding() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const app_name = String(parsed.app_name || '').trim();
    if (!app_name) return null;
    const logo = parsed.logo_data || parsed.logo_url || null;
    return {
      app_name,
      tagline: parsed.tagline || '',
      primary_color: parsed.primary_color || DEFAULT_BRANDING.primary_color,
      logo_url: logo,
      logo_remote: parsed.logo_url || null,
    };
  } catch {
    return null;
  }
}

function writeCachedBranding(b, logoData) {
  try {
    const remote =
      b.logo_remote ||
      (b.logo_url && !String(b.logo_url).startsWith('data:') && !String(b.logo_url).startsWith('blob:')
        ? b.logo_url
        : null);
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        app_name: b.app_name,
        tagline: b.tagline || '',
        primary_color: b.primary_color,
        logo_url: remote,
        logo_data: logoData || (String(b.logo_url || '').startsWith('data:') ? b.logo_url : null),
      })
    );
  } catch {
    /* quota / private mode */
  }
}

async function logoToDataUrl(url) {
  if (!url) return null;
  if (/^data:/i.test(url)) return url;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.size || blob.size > LOGO_MAX) return null;
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '') || null);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export function applyBranding(branding) {
  const b = { ...DEFAULT_BRANDING, ...(branding || {}) };
  const color = /^#[0-9a-fA-F]{6}$/.test(b.primary_color) ? b.primary_color : '#00bdb3';
  const rgb = parseHex(color);
  const dark = toHex({ r: rgb.r * 0.85, g: rgb.g * 0.85, b: rgb.b * 0.85 });
  const soft = toHex({
    r: rgb.r + (255 - rgb.r) * 0.92,
    g: rgb.g + (255 - rgb.g) * 0.92,
    b: rgb.b + (255 - rgb.b) * 0.92,
  });
  const root = document.documentElement;
  root.style.setProperty('--color-brand', color);
  root.style.setProperty('--brand', color);
  root.style.setProperty('--color-brand-dark', dark);
  root.style.setProperty('--color-soft', soft);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', color);
  const withAssets = {
    ...b,
    primary_color: color,
    logo_url: b.logo_url ? assetUrl(b.logo_url) : b.logo_url,
  };
  setDocumentIcon(withAssets.logo_url, withAssets.app_name, color);
  return withAssets;
}

function setDocumentIcon(logoUrl, appName, color) {
  const href = logoUrl || letterFavicon((appName || 'S').trim().charAt(0) || 'S', color);
  for (const rel of ['icon', 'shortcut icon', 'apple-touch-icon']) {
    let link = document.querySelector(`link[rel="${rel}"]`);
    if (!link) {
      link = document.createElement('link');
      link.rel = rel;
      document.head.appendChild(link);
    }
    link.href = href;
  }
}

function letterFavicon(letter, color) {
  const safe = String(letter || 'S')
    .slice(0, 1)
    .replace(/[<>&'"]/g, '');
  const fill = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#00bdb3';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${fill}"/><text x="16" y="22" text-anchor="middle" font-size="16" font-family="Arial,sans-serif" font-weight="700" fill="#fff">${safe}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const DEFAULT_MAINTENANCE = { enabled: false, kind: 'update', message: '' };

const BrandingContext = createContext({
  branding: DEFAULT_BRANDING,
  maintenance: DEFAULT_MAINTENANCE,
  policies: {},
  reload: () => {},
});

function initialBranding() {
  const cached = readCachedBranding();
  return cached ? applyBranding(cached) : applyBranding(DEFAULT_BRANDING);
}

export function BrandingProvider({ children }) {
  const [branding, setBranding] = useState(initialBranding);
  const [maintenance, setMaintenance] = useState(DEFAULT_MAINTENANCE);
  const [policies, setPolicies] = useState({});

  async function persistLogo(next) {
    const remote = next.logo_url;
    if (!remote || String(remote).startsWith('data:')) {
      writeCachedBranding(next, String(remote || '').startsWith('data:') ? remote : null);
      return;
    }
    writeCachedBranding(next, null);
    const data = await logoToDataUrl(remote);
    if (!data) return;
    writeCachedBranding(next, data);
    setBranding(applyBranding({ ...next, logo_url: data, logo_remote: remote }));
  }

  async function reload() {
    try {
      const res = await platformApi.info();
      const next = applyBranding(res.data?.branding);
      setBranding(next);
      const m = res.data?.maintenance;
      setMaintenance({
        enabled: Boolean(m?.enabled),
        kind: m?.kind === 'repair' ? 'repair' : 'update',
        message: String(m?.message || ''),
      });
      setPolicies(res.data?.policies && typeof res.data.policies === 'object' ? res.data.policies : {});
      await persistLogo(next);
    } catch {
      const cached = readCachedBranding();
      if (cached) setBranding(applyBranding(cached));
    }
  }

  useEffect(() => {
    reload();
    const id = setInterval(reload, 15000);
    function onUpdated() {
      reload();
    }
    function onOnline() {
      reload();
    }
    window.addEventListener('branding-updated', onUpdated);
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(id);
      window.removeEventListener('branding-updated', onUpdated);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, maintenance, policies, reload }}>{children}</BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
