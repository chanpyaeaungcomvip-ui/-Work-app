import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { BusyLabel } from '../components/PageLoader';

export default function ForgotPassword() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { customerUser, loginGuest } = useAuth();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function openGuestChat() {
    if (customerUser && !customerUser.is_guest) {
      navigate('/app/chat', { replace: true });
      return;
    }
    setBusy(true);
    setError('');
    try {
      await loginGuest();
      navigate('/app/chat', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to open chat');
      setBusy(false);
    }
  }

  useEffect(() => {
    openGuestChat();
    // open once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f3f4f6] px-4 py-8">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
        <Link to="/login" className="inline-flex items-center gap-1 text-sm font-semibold text-[#374151]">
          <ArrowLeft size={18} /> {t('common.back')}
        </Link>
        <h1 className="mt-6 font-display text-2xl font-extrabold text-[#111827]">{t('forgot.title')}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">{t('forgot.body')}</p>
        {error && <div className="mt-4 rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
        <button
          type="button"
          onClick={openGuestChat}
          disabled={busy}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--color-brand)] py-3.5 text-sm font-extrabold text-white disabled:opacity-60"
        >
          <BusyLabel
            busy={busy}
            idle={
              <>
                <MessageCircle size={16} /> {t('forgot.button')}
              </>
            }
            busyText={t('forgot.connecting')}
          />
        </button>
        <p className="mt-4 text-center text-sm text-[#6b7280]">
          {t('forgot.remembered')}{' '}
          <Link to="/login" className="font-bold text-[var(--color-brand)]">
            {t('register.signIn')}
          </Link>
        </p>
      </div>
    </div>
  );
}
