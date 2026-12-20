import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, Shield } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import BrandMark from '../components/BrandMark';
import { AdminLangSwitch, useAdminI18n } from '../context/AdminI18nContext';

const REMEMBER_KEY = 'ts_admin_remember_email';
const CURRENT_YEAR = new Date().getFullYear();

function readRememberedEmail() {
  try {
    return String(localStorage.getItem(REMEMBER_KEY) || '').trim();
  } catch {
    return '';
  }
}

export default function AdminLogin() {
  const { adminUser, adminLoading, loginPortal } = useAuth();
  const { branding } = useBranding();
  const { t } = useAdminI18n();
  const navigate = useNavigate();
  const savedEmail = readRememberedEmail();
  const [form, setForm] = useState({ email: savedEmail, password: '' });
  const [remember, setRemember] = useState(Boolean(savedEmail));
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    document.title = `${branding.app_name} · Admin login`;
  }, [branding.app_name]);

  if (adminLoading) {
    return (
      <div className="admin-login-bg flex min-h-screen items-center justify-center text-white/70">
        <AdminLoginBackdrop />
        <span className="relative z-10">{t('login.loading')}</span>
      </div>
    );
  }
  if (adminUser) return <Navigate to="/admin" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginPortal('admin', form.email, form.password);
      const email = String(form.email || '').trim();
      if (remember && email) localStorage.setItem(REMEMBER_KEY, email);
      else localStorage.removeItem(REMEMBER_KEY);
      navigate('/admin');
    } catch (err) {
      if (err.code === 'WRONG_PORTAL') {
        setError(t('login.wrongPortal'));
      } else {
        setError(err.response?.data?.message || err.message || t('login.failed'));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-login-bg relative flex min-h-dvh items-center justify-center overflow-x-hidden px-3 py-4 sm:px-6 sm:py-8">
      <AdminLoginBackdrop />

      <main className="relative z-10 grid w-full max-w-[1040px] overflow-hidden rounded-[30px] border border-white/15 bg-white shadow-[0_32px_100px_rgba(3,8,24,0.42)] md:min-h-[650px] md:grid-cols-[0.92fr_1.08fr]">
        <section className="relative hidden overflow-hidden bg-[#0c1425] p-10 text-white md:flex md:flex-col md:justify-between lg:p-12">
          <div aria-hidden="true" className="pointer-events-none absolute -right-28 top-[18%] h-80 w-80 rounded-full bg-[var(--color-brand)]/15 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-20 h-80 w-80 rounded-full bg-[#7050d8]/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/15">
              <BrandMark size={32} showName={false} />
            </div>
            <div>
              <p className="font-display text-xl font-extrabold tracking-tight">{branding.app_name}</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/55">
                {t('login.staffPortal')}
              </p>
            </div>
          </div>

          <div className="relative my-12">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/75">
              <Shield size={13} className="text-[var(--color-brand)]" />
              {t('login.staffPortal')}
            </div>
            <h2 className="mt-6 max-w-sm font-display text-4xl font-extrabold leading-[1.12] tracking-tight">
              {t('login.subtitle')}
            </h2>
            {branding.tagline ? (
              <p className="mt-4 max-w-xs text-sm leading-6 text-white/55">{branding.tagline}</p>
            ) : null}
          </div>

          <p className="relative text-xs font-medium text-white/40">
            © {CURRENT_YEAR} {branding.app_name}
          </p>
        </section>

        <section className="relative flex items-center justify-center bg-[#f8fafc] px-5 pb-9 pt-16 sm:px-10 sm:py-12 md:px-12">
          <div className="absolute right-4 top-4 z-10 sm:right-6 sm:top-6">
            <AdminLangSwitch />
          </div>
          <div className="w-full max-w-[390px]">
            <div className="mb-8 flex items-center gap-3 md:hidden">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0f172a] shadow-md">
                <BrandMark size={32} showName={false} />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-extrabold text-[#111827]">
                  {branding.app_name} {t('login.admin')}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#64748b]">
                  {t('login.staffPortal')}
                </p>
              </div>
            </div>

            <div className="mb-7">
              <p className="mb-2 hidden items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.16em] text-[var(--color-brand)] md:inline-flex">
                <Shield size={14} /> {t('login.staffPortal')}
              </p>
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#111827]">
                {t('login.button')}
              </h1>
              <p className="mt-2 text-sm leading-6 text-[#64748b]">{t('login.subtitle')}</p>
            </div>

            {error && (
              <div role="alert" className="mb-5 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-sm text-[#b91c1c]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <label className="block space-y-2 text-sm">
                <span className="font-bold text-[#1f2937]">{t('login.email')}</span>
                <div className="relative">
                  <Mail size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="h-12 w-full rounded-xl border border-[#dbe2ea] bg-white pl-11 pr-4 text-sm text-[#111827] outline-none transition placeholder:text-[#9ca3af] focus:border-[var(--color-brand)] focus:ring-4 focus:ring-[var(--color-brand)]/15"
                    placeholder={t('login.email')}
                  />
                </div>
              </label>

              <label className="block space-y-2 text-sm">
                <span className="font-bold text-[#1f2937]">{t('login.password')}</span>
                <div className="relative">
                  <Lock size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="h-12 w-full rounded-xl border border-[#dbe2ea] bg-white pl-11 pr-12 text-sm text-[#111827] outline-none transition placeholder:text-[#9ca3af] focus:border-[var(--color-brand)] focus:ring-4 focus:ring-[var(--color-brand)]/15"
                    placeholder={t('login.passwordPh')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-[#94a3b8] transition hover:bg-[#f1f5f9] hover:text-[#475569] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]"
                    aria-label="Toggle password"
                    aria-pressed={showPass}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>

              <label className="flex cursor-pointer select-none items-center gap-2.5 pt-1">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded border-[#cbd5e1] accent-[var(--color-brand)] focus-visible:ring-2 focus-visible:ring-[var(--color-brand)]"
                />
                <span className="text-sm font-semibold text-[#475569]">{t('login.remember')}</span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white shadow-[0_10px_24px_color-mix(in_srgb,var(--color-brand)_28%,transparent)] transition hover:brightness-95 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--color-brand)]/25 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? t('login.signing') : t('login.button')}
              </button>
            </form>

            <p className="mt-7 border-t border-[#e5eaf0] pt-5 text-center text-sm text-[#64748b]">
              {t('login.customerQ')}{' '}
              <a
                href="/login"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[var(--color-brand)] hover:underline"
              >
                {t('login.openUser')}
              </a>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

function AdminLoginBackdrop() {
  return (
    <>
      <style>{`
        .admin-login-bg {
          background:
            radial-gradient(900px 600px at 0% 5%, rgba(104, 70, 211, 0.24), transparent 60%),
            radial-gradient(850px 600px at 100% 100%, rgba(0, 189, 179, 0.18), transparent 58%),
            linear-gradient(135deg, #080d18 0%, #111a2b 54%, #101527 100%);
        }
        .admin-login-grid {
          background-image:
            linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
          background-size: 48px 48px;
          mask-image: radial-gradient(ellipse at center, black 10%, transparent 78%);
        }
      `}</style>
      <div aria-hidden="true" className="admin-login-grid pointer-events-none absolute inset-0 opacity-60" />
    </>
  );
}
