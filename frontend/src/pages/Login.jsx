import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Smartphone, Lock, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import useMediaSrc from '../hooks/useMediaSrc';
import { useI18n } from '../context/I18nContext';
import PageLoader, { BusyLabel } from '../components/PageLoader';

export default function Login() {
  const { customerUser, customerLoading, loginPortal } = useAuth();
  const { branding } = useBranding();
  const logoSrc = useMediaSrc(branding.logo_url);
  const { t, openPicker } = useI18n();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ login: '', password: '' });
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [banned, setBanned] = useState(() => {
    try {
      return searchParams.get('banned') === '1' || sessionStorage.getItem('ts_customer_banned') === '1';
    } catch {
      return searchParams.get('banned') === '1';
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `${branding.app_name} · User login`;
  }, [branding.app_name]);

  useEffect(() => {
    let flagged = searchParams.get('banned') === '1';
    try {
      flagged = flagged || sessionStorage.getItem('ts_customer_banned') === '1';
    } catch {
      /* ignore */
    }
    if (flagged) {
      setBanned(true);
      setError(t('login.banned'));
    }
  }, [customerLoading, searchParams, t]);

  if (customerLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f3f4f6]">
        <PageLoader fill={false} />
      </div>
    );
  }
  if (customerUser) return <Navigate to="/app" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginPortal('customer', form.login, form.password);
      navigate('/app');
    } catch (err) {
      if (err.code === 'WRONG_PORTAL') {
        setError('This account cannot sign in here.');
      } else if (err.response?.data?.code === 'ACCOUNT_BANNED') {
        try {
          sessionStorage.setItem('ts_customer_banned', '1');
        } catch {
          /* ignore */
        }
        setBanned(true);
        setError(t('login.banned'));
      } else {
        setError(err.response?.data?.message || err.message || 'Login failed');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-white px-4 py-8 sm:py-10">
      <div className="relative w-full max-w-[430px] overflow-hidden rounded-[28px] bg-white shadow-[0_28px_80px_rgba(0,0,0,0.35)]">
        <header className="relative overflow-hidden bg-[var(--color-brand)] px-6 pb-7 pt-5 text-white">
          <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-20 h-48 w-48 rounded-full border-[24px] border-white/10" />
          <div className="relative flex items-center justify-between">
            <button
              type="button"
              className="rounded-full bg-white/15 p-2.5 text-white ring-1 ring-white/20 transition hover:bg-white/25"
              aria-label="Language"
              onClick={openPicker}
            >
              文A
            </button>
            <Link
              to="/forgot-password"
              className="rounded-full bg-white/15 p-2.5 text-white ring-1 ring-white/20 transition hover:bg-white/25"
              aria-label="Customer Service"
            >
              <MessageCircle size={19} />
            </Link>
          </div>
          <div className="relative mt-5 flex flex-col items-center text-center">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-[20px] bg-white p-1.5 shadow-lg ring-1 ring-white/30">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={`${branding.app_name} logo`}
                  className="h-full w-full rounded-[15px] object-cover"
                />
              ) : (
                <Lock size={29} strokeWidth={2.2} className="text-[var(--color-brand)]" />
              )}
            </div>
            <h1 className="mt-3 font-display text-[25px] font-extrabold tracking-wide">{branding.app_name}</h1>
            {branding.tagline ? (
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/80">
                {branding.tagline}
              </p>
            ) : null}
            <p className="mt-1 text-sm text-white/80">{t('login.signIn')}</p>
          </div>
        </header>

        <div className="px-6 sm:px-8">
          <nav className="grid grid-cols-2 border-b border-[#e5e7eb]" aria-label="Authentication">
            <Link
              to="/login"
              aria-current="page"
              className="border-b-[3px] border-[var(--color-brand)] py-4 text-center text-sm font-extrabold text-[var(--color-brand)]"
            >
              {t('login.button')}
            </Link>
            <Link
              to="/register"
              className="border-b-[3px] border-transparent py-4 text-center text-sm font-bold text-[#64748b] transition hover:text-[var(--color-brand)]"
            >
              {t('register.button')}
            </Link>
          </nav>

          <form onSubmit={handleSubmit} className="space-y-5 pb-7 pt-6">
            {(banned || error) && (
              <div className="space-y-3 rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">
                <p>{banned ? t('login.banned') : error}</p>
                {banned && (
                  <Link
                    to="/forgot-password"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[var(--color-brand)] py-2.5 text-[13px] font-extrabold text-white"
                  >
                    <MessageCircle size={15} />
                    {t('login.contactCs')}
                  </Link>
                )}
              </div>
            )}

            <label className="block space-y-2 text-sm">
              <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#475569]">
                {t('login.userPhone')}
              </span>
              <div className="relative">
                <Smartphone size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  required
                  value={form.login}
                  onChange={(e) => setForm({ ...form, login: e.target.value })}
                  className="customer-input w-full rounded-xl border border-[#dbe3eb] bg-[#f8fafc] py-3.5 pl-11 pr-4 outline-none transition focus:border-[var(--color-brand)] focus:bg-white focus:ring-4 focus:ring-[var(--color-brand)]/10"
                  placeholder={t('login.userPhonePh')}
                  autoComplete="username"
                />
              </div>
            </label>

            <label className="block space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#475569]">
                  {t('login.password')}
                </span>
                <Link to="/forgot-password" className="text-[12px] font-bold text-[var(--color-brand)] hover:underline">
                  {t('login.forgot')}
                </Link>
              </div>
              <div className="relative">
                <Lock size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                <input
                  required
                  type={showPass ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="customer-input w-full rounded-xl border border-[#dbe3eb] bg-[#f8fafc] py-3.5 pl-11 pr-12 outline-none transition focus:border-[var(--color-brand)] focus:bg-white focus:ring-4 focus:ring-[var(--color-brand)]/10"
                  placeholder={t('login.passwordPh')}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#94a3b8] transition hover:text-[#475569]"
                  aria-label="Toggle password"
                >
                  {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[var(--color-brand)]/25 transition hover:brightness-95 active:scale-[0.99] disabled:opacity-60"
            >
              <BusyLabel busy={loading} idle={t('login.button')} busyText={t('login.signing')} />
            </button>

            <p className="text-center text-sm text-[#64748b]">
              {t('login.create')}{' '}
              <Link to="/register" className="font-extrabold text-[var(--color-brand)] hover:underline">
                {t('register.button')}
              </Link>
            </p>

            <Link
              to="/download"
              className="flex items-center gap-3 rounded-xl border border-[var(--color-brand)]/25 bg-[#f0fdfa] px-3 py-2.5 transition hover:bg-[#ccfbf1]"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--color-brand)] text-white">
                <Smartphone size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-extrabold text-[#111827]">{t('download.title')}</span>
                <span className="block truncate text-[11px] font-semibold text-[#0f766e]">{t('download.android')}</span>
              </span>
            </Link>

            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-3 border-t border-[#edf0f3] pt-4">
              <Link to="/terms" className="text-[11px] text-[#94a3b8] hover:text-[#475569]">{t('login.terms')}</Link>
              <Link to="/privacy" className="text-[11px] text-[#94a3b8] hover:text-[#475569]">{t('login.privacy')}</Link>
            </div>
            <p className="text-center text-[10px] text-[#a0aab7]">
              © {new Date().getFullYear()} {branding.app_name}
              {branding.tagline ? ` ${branding.tagline}` : ''}. All rights reserved.
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
