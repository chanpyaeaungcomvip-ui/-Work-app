import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Smartphone, ExternalLink, Copy, Check } from 'lucide-react';
import { useBranding } from '../../context/BrandingContext';
import { useI18n } from '../../context/I18nContext';
import BrandMark from '../../components/BrandMark';

function androidUrl() {
  return String(import.meta.env.VITE_ANDROID_DOWNLOAD_URL || '/downloads/HipVan.apk').trim();
}

function iosUrl() {
  return String(import.meta.env.VITE_IOS_DOWNLOAD_URL || '').trim();
}

function apkAbsolute() {
  const rel = androidUrl();
  if (/^https?:\/\//i.test(rel)) return rel;
  if (typeof window === 'undefined') return rel;
  try {
    return new URL(rel, window.location.origin).href;
  } catch {
    return rel;
  }
}

function detectEnv() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);
  const inApp =
    /FBAN|FBAV|FB_IAB|FBIOS|Instagram|Line\/|Telegram|MicroMessenger|TikTok|Bytedance|Twitter|Snapchat|WhatsApp|Pinterest|LinkedInApp|; wv\)|WebView/i.test(
      ua
    );
  return { isIOS, isAndroid, inApp };
}

function chromeIntent(absUrl) {
  try {
    const u = new URL(absUrl);
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(absUrl)};end`;
  } catch {
    return absUrl;
  }
}

export default function DownloadPage({ publicPage = false } = {}) {
  const { t } = useI18n();
  const { branding } = useBranding();
  const android = androidUrl();
  const ios = iosUrl();
  const env = useMemo(() => detectEnv(), []);
  const abs = useMemo(() => apkAbsolute(), []);
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(abs);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(t('download.copyLink'), abs);
    }
  }

  function onAndroidClick(e) {
    if (env.isIOS) {
      e.preventDefault();
      return;
    }
    if (env.inApp) {
      e.preventDefault();
      window.location.href = chromeIntent(abs);
    }
  }

  return (
    <div className={`${publicPage ? 'mx-auto min-h-screen max-w-md bg-[#f5f6f8] px-4 py-8' : ''} animate-fade-up space-y-4`}>
      {publicPage && (
        <div className="flex items-center justify-between">
          <BrandMark size={36} />
          <Link to="/login" className="text-[13px] font-bold text-[var(--color-brand)]">
            {t('login.signIn')}
          </Link>
        </div>
      )}

      <div className="rounded-2xl bg-white px-5 py-6 text-center shadow-sm">
        <div className="mx-auto flex justify-center">
          <BrandMark size={64} showName={false} />
        </div>
        <h1 className="mt-4 text-[18px] font-extrabold text-[#111827]">{t('download.title')}</h1>
        <p className="mt-1 text-[13px] leading-relaxed text-[#6b7280]">
          {t('download.sub', { name: branding.app_name })}
        </p>
      </div>

      {env.inApp && (
        <div className="rounded-2xl border border-amber-200 bg-[#fffbeb] px-4 py-3.5 text-sm text-[#92400e]">
          <p className="font-extrabold">{t('download.inAppTitle')}</p>
          <p className="mt-1 leading-relaxed">{t('download.inAppBody')}</p>
          <a
            href={chromeIntent(abs)}
            className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-[#111827] py-2.5 text-[13px] font-bold text-white"
          >
            <ExternalLink size={16} />
            {t('download.openChrome')}
          </a>
        </div>
      )}

      {env.isIOS && !ios && (
        <div className="rounded-2xl border border-[#e5e7eb] bg-white px-4 py-3.5 text-sm text-[#6b7280]">
          {t('download.iosBlock')}
        </div>
      )}

      {!env.isIOS && (
        <a
          href={abs}
          download="HipVan.apk"
          rel="noopener"
          onClick={onAndroidClick}
          className="flex items-center gap-3 rounded-2xl bg-[#111827] px-4 py-3.5 text-white shadow-sm"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10">
            <Smartphone size={22} />
          </span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-[11px] text-white/60">{t('download.androidHint')}</span>
            <span className="block text-[15px] font-extrabold">{t('download.android')}</span>
          </span>
        </a>
      )}

      <button
        type="button"
        onClick={copyLink}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-[13px] font-bold text-[#111827] shadow-sm"
      >
        {copied ? <Check size={16} /> : <Copy size={16} />}
        {copied ? t('common.copied') : t('download.copyLink')}
      </button>

      {ios ? (
        <a
          href={ios}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-2xl bg-[#f3f4f6] px-4 py-3.5 text-[#111827] shadow-sm"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white">
            <Smartphone size={22} />
          </span>
          <span className="min-w-0 flex-1 text-left">
            <span className="block text-[11px] text-[#9ca3af]">{t('download.iosHint')}</span>
            <span className="block text-[15px] font-extrabold">{t('download.ios')}</span>
          </span>
        </a>
      ) : !env.isIOS ? (
        <div className="rounded-2xl bg-white px-4 py-3.5 text-[13px] text-[#6b7280] shadow-sm">
          {t('download.iosSoon')}
        </div>
      ) : null}

      <p className="px-1 text-center text-[12px] text-[#9ca3af]">{t('download.installHint')}</p>
    </div>
  );
}
