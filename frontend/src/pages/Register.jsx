import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ChevronDown, Eye, EyeOff, User, Phone, Lock, Ticket, X, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';
import useMediaSrc from '../hooks/useMediaSrc';
import { useI18n } from '../context/I18nContext';
import { authApi } from '../services/api';
import { BusyLabel } from '../components/PageLoader';

export default function Register() {
  const { customerUser, setSession } = useAuth();
  const { branding } = useBranding();
  const logoSrc = useMediaSrc(branding.logo_url);
  const { t, openPicker } = useI18n();
  const navigate = useNavigate();
  const [ageOk, setAgeOk] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [showTx, setShowTx] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    username: '',
    dial: '',
    phone: '',
    transaction_password: '',
    password: '',
    confirm_password: '',
    invite_code: '',
    agree: false,
  });

  useEffect(() => {
    document.title = `${branding.app_name} · Create account`;
  }, [branding.app_name]);

  if (customerUser) return <Navigate to="/app" replace />;

  function setField(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.agree) {
      setError('Please agree to the Terms of Service');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match');
      return;
    }
    const national = String(form.phone || '').replace(/\D/g, '').replace(/^0+/, '');
    if (!form.dial) {
      setError('Select a country code');
      return;
    }
    if (national.length < 6) {
      setError('Valid phone number is required');
      return;
    }
    const invite = String(form.invite_code || '').trim();
    if (!/^\d{6}$/.test(invite)) {
      setError('A valid 6-digit invite code is required');
      return;
    }
    setLoading(true);
    try {
      const res = await authApi.register({
        username: form.username,
        name: form.username,
        phone: `${form.dial}${national}`,
        password: form.password,
        confirm_password: form.confirm_password,
        transaction_password: form.transaction_password,
        invite_code: invite,
      });
      setSession(res.data.user, res.data.token);
      navigate('/app');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-x-hidden bg-white px-4 py-8 sm:py-10">
      {!ageOk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-6">
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="absolute right-3 top-3 rounded-full p-1 text-[#9ca3af]"
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <p className="px-2 pt-2 text-[16px] font-extrabold leading-snug text-[#111827]">
              {t('register.ageTitle')}
            </p>
            <button
              type="button"
              onClick={() => setAgeOk(true)}
              className="mt-6 w-full rounded-xl bg-[var(--color-brand)] py-3.5 text-sm font-extrabold text-white"
            >
              {t('register.ageOk')}
            </button>
          </div>
        </div>
      )}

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
            <p className="mt-1 text-sm text-white/80">{t('register.title')}</p>
          </div>
        </header>

        <div className="px-6 sm:px-8">
          <nav className="grid grid-cols-2 border-b border-[#e5e7eb]" aria-label="Authentication">
            <Link
              to="/login"
              className="border-b-[3px] border-transparent py-4 text-center text-sm font-bold text-[#64748b] transition hover:text-[var(--color-brand)]"
            >
              {t('login.button')}
            </Link>
            <Link
              to="/register"
              aria-current="page"
              className="border-b-[3px] border-[var(--color-brand)] py-4 text-center text-sm font-extrabold text-[var(--color-brand)]"
            >
              {t('register.button')}
            </Link>
          </nav>

          <form onSubmit={handleSubmit} className="space-y-5 pb-7 pt-6">
            {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

            <Field label={t('register.username')} icon={<User size={17} />}>
              <input
                required
                minLength={3}
                value={form.username}
                onChange={(e) => setField('username', e.target.value)}
                placeholder={t('register.usernamePh')}
                className="field-input"
                autoComplete="username"
              />
            </Field>

            <DialCodeField
              label={t('register.phone')}
              icon={<Phone size={17} />}
              dial={form.dial}
              national={form.phone}
              codePlaceholder={t('register.codePh')}
              placeholder={t('register.phonePh')}
              onDial={(dial) => setField('dial', dial)}
              onNational={(phone) => setField('phone', phone)}
            />

            <Field
              label={t('register.txPassword')}
              icon={<Lock size={17} />}
              trailing={
                <ToggleEye show={showTx} onClick={() => setShowTx((v) => !v)} />
              }
            >
              <input
                required
                minLength={4}
                type={showTx ? 'text' : 'password'}
                value={form.transaction_password}
                onChange={(e) => setField('transaction_password', e.target.value)}
                placeholder={t('register.txPh')}
                className="field-input"
              />
            </Field>

            <Field
              label={t('register.password')}
              icon={<Lock size={17} />}
              trailing={<ToggleEye show={showPass} onClick={() => setShowPass((v) => !v)} />}
            >
              <input
                required
                minLength={6}
                type={showPass ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setField('password', e.target.value)}
                placeholder={t('register.passwordPh')}
                className="field-input"
                autoComplete="new-password"
              />
            </Field>

            <Field
              label={t('register.confirm')}
              icon={<Lock size={17} />}
              trailing={
                <ToggleEye show={showConfirm} onClick={() => setShowConfirm((v) => !v)} />
              }
            >
              <input
                required
                minLength={6}
                type={showConfirm ? 'text' : 'password'}
                value={form.confirm_password}
                onChange={(e) => setField('confirm_password', e.target.value)}
                placeholder={t('register.confirmPh')}
                className="field-input"
                autoComplete="new-password"
              />
            </Field>

            <Field label={t('register.invite')} icon={<Ticket size={17} />}>
              <input
                required
                value={form.invite_code}
                onChange={(e) => setField('invite_code', e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder={t('register.invitePh')}
                inputMode="numeric"
                minLength={6}
                maxLength={6}
                pattern="[0-9]{6}"
                className="field-input"
              />
            </Field>

            <label className="flex items-start gap-2 text-[12px] text-[#64748b]">
              <input
                type="checkbox"
                checked={form.agree}
                onChange={(e) => setField('agree', e.target.checked)}
                className="mt-0.5 accent-[var(--color-brand)]"
              />
              <span>{t('register.agree')}</span>
            </label>

            <button
              type="submit"
              disabled={loading || !ageOk}
              className="w-full rounded-xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white shadow-lg shadow-[var(--color-brand)]/25 transition hover:brightness-95 active:scale-[0.99] disabled:opacity-60"
            >
              <BusyLabel busy={loading} idle={t('register.button')} busyText={t('register.creating')} />
            </button>

            <p className="text-center text-sm text-[#64748b]">
              {t('register.haveAccount')}{' '}
              <Link to="/login" className="font-extrabold text-[var(--color-brand)] hover:underline">
                {t('register.signIn')}
              </Link>
            </p>
          </form>

        </div>
      </div>

      <style>{`
        .field-input {
          width: 100%;
          background: transparent;
          border: 0;
          outline: none;
          font-size: 14px;
          padding: 0;
        }
      `}</style>
    </main>
  );
}

const DIAL_CODES = [
  { name: 'Myanmar', code: '+95' },
  { name: 'Thailand', code: '+66' },
  { name: 'China', code: '+86' },
  { name: 'Malaysia', code: '+60' },
  { name: 'Singapore', code: '+65' },
  { name: 'Indonesia', code: '+62' },
  { name: 'Vietnam', code: '+84' },
  { name: 'Philippines', code: '+63' },
  { name: 'Cambodia', code: '+855' },
  { name: 'Laos', code: '+856' },
  { name: 'India', code: '+91' },
  { name: 'Bangladesh', code: '+880' },
  { name: 'Japan', code: '+81' },
  { name: 'South Korea', code: '+82' },
  { name: 'Hong Kong', code: '+852' },
  { name: 'Taiwan', code: '+886' },
  { name: 'United States', code: '+1' },
  { name: 'United Kingdom', code: '+44' },
  { name: 'Australia', code: '+61' },
  { name: 'United Arab Emirates', code: '+971' },
];

function DialCodeField({ label, icon, dial, national, codePlaceholder, placeholder, onDial, onNational }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    function onDoc(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const q = query.trim().toLowerCase();
  const options = DIAL_CODES.filter(
    (item) => !q || item.name.toLowerCase().includes(q) || item.code.includes(q.replace(/\s/g, ''))
  );

  return (
    <div ref={rootRef} className="relative space-y-1.5 text-sm">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#475569]">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-[#dbe3eb] bg-[#f8fafc] px-3.5 py-3.5 transition focus-within:border-[var(--color-brand)] focus-within:bg-white focus-within:ring-4 focus-within:ring-[var(--color-brand)]/10">
        <span className="text-[#9ca3af]">{icon}</span>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className={`inline-flex shrink-0 items-center gap-0.5 text-sm ${
            dial ? 'font-semibold text-[#111827]' : 'font-medium text-[#9ca3af]'
          }`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label="Country code"
        >
          {dial || codePlaceholder}
          <ChevronDown size={14} className="text-[#9ca3af]" />
        </button>
        <input
          required
          value={national}
          onChange={(e) => onNational(e.target.value.replace(/[^\d]/g, ''))}
          placeholder={placeholder}
          className="field-input"
          inputMode="tel"
          autoComplete="tel-national"
        />
      </div>
      {open && (
        <div className="absolute left-0 right-0 z-30 mt-1 overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-lg">
          <div className="border-b border-[#f3f4f6] p-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search country"
              className="w-full rounded-lg bg-[#f3f4f6] px-3 py-2 text-sm outline-none"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1" role="listbox">
            {options.map((item) => (
              <li key={item.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={item.code === dial}
                  className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${
                    item.code === dial ? 'bg-[#f3f4f6] font-semibold text-[#111827]' : 'text-[#374151]'
                  }`}
                  onClick={() => {
                    onDial(item.code);
                    setOpen(false);
                    setQuery('');
                  }}
                >
                  <span>{item.name}</span>
                  <span className="text-[#6b7280]">{item.code}</span>
                </button>
              </li>
            ))}
            {!options.length && <li className="px-3 py-2 text-sm text-[#9ca3af]">No match</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

function Field({ label, icon, trailing, children }) {
  return (
    <label className="block space-y-1.5 text-sm">
      <span className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#475569]">{label}</span>
      <div className="flex items-center gap-2 rounded-xl border border-[#dbe3eb] bg-[#f8fafc] px-3.5 py-3.5 transition focus-within:border-[var(--color-brand)] focus-within:bg-white focus-within:ring-4 focus-within:ring-[var(--color-brand)]/10">
        <span className="text-[#9ca3af]">{icon}</span>
        <div className="min-w-0 flex-1">{children}</div>
        {trailing}
      </div>
    </label>
  );
}

function ToggleEye({ show, onClick }) {
  return (
    <button type="button" onClick={onClick} className="text-[#9ca3af]" aria-label="Toggle visibility">
      {show ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  );
}
