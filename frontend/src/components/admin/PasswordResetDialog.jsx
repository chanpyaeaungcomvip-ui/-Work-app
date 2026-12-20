import { useEffect, useId, useState } from 'react';
import { Eye, EyeOff, KeyRound } from 'lucide-react';
import Modal from '../Modal';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function PasswordResetDialog({ open, account, roleLabel, onClose, onSave }) {
  const { t } = useAdminI18n();
  const fieldId = useId();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirm('');
    setShow(false);
    setError('');
    setSaving(false);
  }, [open, account?.id]);

  const longEnough = password.length >= 6;
  const matches = password.length > 0 && password === confirm;
  const ready = longEnough && matches && !saving;

  async function submit(e) {
    e.preventDefault();
    if (!longEnough) {
      setError(t('pwReset.short'));
      return;
    }
    if (password !== confirm) {
      setError(t('pwReset.mismatch'));
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(password);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || t('pwReset.failed'));
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !saving && onClose()}
      title={t('pwReset.title')}
      subtitle={roleLabel}
    >
      <form onSubmit={submit} className="space-y-4" autoComplete="off">
        <div className="flex items-center gap-3 rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fff1f0] text-[var(--color-brand)]">
            <KeyRound size={18} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-[#111827]">{account?.name || '—'}</p>
            <p className="truncate text-[12px] text-[#6b7280]">
              {[account?.username, account?.email].filter(Boolean).join(' · ') || '—'}
            </p>
          </div>
        </div>

        <p className="text-[12px] leading-relaxed text-[#6b7280]">{t('pwReset.hint')}</p>
        {error && <p className="rounded-xl bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c]">{error}</p>}

        <label className="block text-sm" htmlFor={`${fieldId}-new`}>
          <span className="font-semibold text-[#111827]">{t('pwReset.new')}</span>
          <div className="relative mt-1">
            <input
              id={`${fieldId}-new`}
              required
              minLength={6}
              type={show ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input w-full pr-10"
            />
            <button
              type="button"
              onClick={() => setShow((value) => !value)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#6b7280] hover:bg-[#f3f4f6]"
              aria-label={show ? t('pwReset.hide') : t('pwReset.show')}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        <label className="block text-sm" htmlFor={`${fieldId}-confirm`}>
          <span className="font-semibold text-[#111827]">{t('pwReset.confirm')}</span>
          <input
            id={`${fieldId}-confirm`}
            required
            minLength={6}
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="input mt-1 w-full"
          />
        </label>

        <ul className="space-y-1 text-[12px]">
          <li className={longEnough ? 'font-semibold text-[#0f6b3c]' : 'text-[#6b7280]'}>{t('pwReset.ruleLength')}</li>
          <li className={confirm.length > 0 && matches ? 'font-semibold text-[#0f6b3c]' : 'text-[#6b7280]'}>
            {t('pwReset.ruleMatch')}
          </li>
        </ul>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#f3f4f6] disabled:opacity-50"
          >
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            disabled={!ready}
            className="rounded-xl bg-[var(--color-brand)] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
          >
            {saving ? t('common.saving') : t('pwReset.save')}
          </button>
        </div>
      </form>
    </Modal>
  );
}
