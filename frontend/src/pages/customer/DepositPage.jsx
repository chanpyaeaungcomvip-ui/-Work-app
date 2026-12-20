import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CloudUpload, Info } from 'lucide-react';
import { customerApi, platformApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import StatusBadge from '../../components/StatusBadge';
import PageLoader, { BusyLabel } from '../../components/PageLoader';

const QUICK_AMOUNTS = [10, 50, 100, 500];
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const ACCEPT = 'image/jpeg,image/png,application/pdf';

export default function DepositPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const fileRef = useRef(null);
  const [list, setList] = useState([]);
  const [amount, setAmount] = useState('');
  const [proofName, setProofName] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ready, setReady] = useState(false);
  const [requiredAmount, setRequiredAmount] = useState(0);
  const pending = list.find((d) => d.status === 'pending');
  const visible = list.filter((d) => d.status !== 'approved');
  const required =
    Number.isFinite(Number(requiredAmount)) && Number(requiredAmount) > 0
      ? Math.round(Number(requiredAmount) * 100) / 100
      : 0;
  const amountOk =
    !required || Math.round(Number(amount) * 100) === Math.round(required * 100);

  async function load() {
    const [depRes, infoRes] = await Promise.all([
      customerApi.deposits(),
      platformApi.info().catch(() => ({ data: {} })),
    ]);
    setList(depRes.data.data);
    const need = Number(infoRes.data?.deposit?.required_amount);
    setRequiredAmount(Number.isFinite(need) && need > 0 ? need : 0);
  }

  useEffect(() => {
    load()
      .catch((e) => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setReady(true));
  }, []);

  function onAmountChange(raw) {
    const cleaned = raw.replace(/[^\d.]/g, '');
    const parts = cleaned.split('.');
    const next =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    setAmount(next);
  }

  function pickQuick(v) {
    setAmount(String(v));
  }

  function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (required && !amountOk) {
      setError(t('deposit.mustMatch', { amount: formatKs(required) }));
      return;
    }
    setError('');

    const okType =
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'application/pdf';
    if (!okType) {
      setError('Proof must be JPG, PNG or PDF');
      return;
    }
    if (file.size > MAX_PROOF_BYTES) {
      setError('Proof file must be 5MB or smaller');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setProofName(file.name);
      setReceiptUrl(String(reader.result || ''));
    };
    reader.onerror = () => setError('Failed to read proof file');
    reader.readAsDataURL(file);
  }

  async function submit(e) {
    e.preventDefault();
    setError('');
    setOk('');
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError(required ? t('deposit.mustMatch', { amount: formatKs(required) }) : 'Enter a valid deposit amount');
      return;
    }
    if (required && Math.round(amt * 100) !== Math.round(required * 100)) {
      setError(t('deposit.mustMatch', { amount: formatKs(required) }));
      return;
    }
    if (pending) {
      setError('You already have a pending deposit. Wait until it is accepted or rejected.');
      return;
    }
    if (!receiptUrl) {
      setError('Please upload transfer proof before confirming');
      return;
    }

    setSubmitting(true);
    try {
      await customerApi.createDeposit({
        amount: amt,
        payment_method: 'Bank Transfer',
        transaction_reference: proofName || null,
        receipt_url: receiptUrl,
      });
      setOk('Deposit request submitted. Waiting for admin approval.');
      setAmount('');
      setProofName('');
      setReceiptUrl('');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Submit failed');
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <div className="mx-auto max-w-xl space-y-5 pb-4">
        <h1 className="text-center text-[17px] font-extrabold text-[#111827]">{t('deposit.title')}</h1>
        <PageLoader label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5 pb-4">
      <div className="relative flex items-center justify-center">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="absolute left-0 rounded-full p-1.5 text-[#111827] hover:bg-black/5"
          aria-label="Back"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-[17px] font-extrabold text-[#111827]">{t('deposit.title')}</h1>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      {pending && (
        <div className="rounded-xl border border-[#fbbf24]/40 bg-[#fffbeb] px-4 py-3 text-sm text-[#92400e]">
          {t('deposit.pendingBlock')} ({formatKs(pending.amount)})
        </div>
      )}

      <form onSubmit={submit} className={`space-y-5 ${pending ? 'pointer-events-none opacity-55' : ''}`}>
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9ca3af]">
            {t('deposit.amount')}
          </p>
          <div className="flex items-center rounded-xl border border-[#e5e7eb] bg-white px-4 py-3.5 shadow-sm">
            <span className="mr-2 text-lg font-bold text-[#111827]">$</span>
            <input
              required
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => onAmountChange(e.target.value)}
              className="w-full bg-transparent text-lg font-semibold text-[#111827] outline-none placeholder:text-[#d1d5db]"
            />
          </div>
          {required > 0 && (
            <p className="mt-2 text-[12px] font-medium text-[#b45309]">
              {t('deposit.mustMatch', { amount: formatKs(required) })}
            </p>
          )}
          <div className="mt-3 grid grid-cols-4 gap-2">
            {(required > 0 ? [required] : QUICK_AMOUNTS).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => pickQuick(v)}
                className={`rounded-lg border py-2.5 text-sm font-semibold transition ${
                  Math.round(Number(amount) * 100) === Math.round(Number(v) * 100)
                    ? 'border-[#2563eb] bg-[#eff6ff] text-[#2563eb]'
                    : 'border-[#e5e7eb] bg-white text-[#374151]'
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9ca3af]">
            {t('deposit.proof')}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={onPickFile}
          />
          <button
            type="button"
            onClick={() => {
              if (required && !amountOk) {
                setError(t('deposit.mustMatch', { amount: formatKs(required) }));
                return;
              }
              fileRef.current?.click();
            }}
            className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#d1d5db] bg-white px-4 py-10 text-center ${
              required && !amountOk ? 'opacity-55' : ''
            }`}
          >
            {receiptUrl && !receiptUrl.startsWith('data:application/pdf') ? (
              <img src={receiptUrl} alt="Proof" className="max-h-40 rounded-lg object-contain" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f3f4f6] text-[#6b7280]">
                <CloudUpload size={22} />
              </span>
            )}
            <span className="text-sm font-bold text-[#111827]">
              {proofName || t('deposit.upload')}
            </span>
            <span className="text-[11px] text-[#9ca3af]">JPG, PNG or PDF (Max 5MB)</span>
          </button>
        </div>

        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[#9ca3af]">
            {t('deposit.note')}
          </p>
          <div className="flex gap-2.5 rounded-xl bg-[#fef3c7]/70 px-3.5 py-3 text-[12px] leading-relaxed text-[#78716c]">
            <Info size={16} className="mt-0.5 shrink-0 text-[#d97706]" />
            <p>
              {t('deposit.noteBody')}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || Boolean(pending) || (required > 0 && !amountOk)}
          className="w-full rounded-xl bg-[#2563eb] py-3.5 text-[15px] font-extrabold uppercase tracking-wide text-white shadow-md shadow-blue-500/25 disabled:opacity-60"
        >
          <BusyLabel busy={submitting} idle={t('deposit.confirm')} busyText={t('deposit.submitting')} />
        </button>
      </form>

      {visible.length > 0 && (
        <div className="space-y-2 pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#9ca3af]">
            {t('deposit.recent')}
          </p>
          {visible.map((d) => (
            <div
              key={d.id}
              className="rounded-2xl border border-[#e5e7eb] bg-white px-4 py-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#111827]">{formatKs(d.amount)}</p>
                  <p className="text-xs text-[#9ca3af]">{t('deposit.requested')}</p>
                </div>
                <StatusBadge status={d.status === 'rejected' ? 'cancelled' : 'pending'} />
              </div>
              {d.admin_note && (
                <p className="mt-2 rounded-lg bg-[#f8f9fb] px-2.5 py-1.5 text-[12px] text-[#4b5563]">
                  {d.admin_note}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
