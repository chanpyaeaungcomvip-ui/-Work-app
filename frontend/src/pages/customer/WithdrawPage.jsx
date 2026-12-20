import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Landmark, Lock, Eye, EyeOff } from 'lucide-react';
import { customerApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import StatusBadge from '../../components/StatusBadge';
import PageLoader, { BusyLabel } from '../../components/PageLoader';

const MIN_WITHDRAW = 8;

export default function WithdrawPage() {
  const { t } = useI18n();
  const [bank, setBank] = useState(null);
  const [list, setList] = useState([]);
  const [wallet, setWallet] = useState(null);
  const [amount, setAmount] = useState('');
  const [txPassword, setTxPassword] = useState('');
  const [showTx, setShowTx] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const fee = 0;

  async function load() {
    const [b, w, listRes] = await Promise.all([
      customerApi.banks(),
      customerApi.wallet(),
      customerApi.withdrawals(),
    ]);
    const banks = b.data.data || [];
    setBank(banks.find((x) => x.status === 'verified') || banks[0] || null);
    setWallet(w.data);
    setList(listRes.data.data);
  }

  useEffect(() => {
    load()
      .catch((e) => setError(e.response?.data?.message || t('withdraw.failLoad')))
      .finally(() => setReady(true));
  }, []);

  const amt = Number(amount || 0);
  const net = Math.max(0, amt - fee);
  const gate = wallet?.withdraw_gate;
  const blocked = gate && !gate.allowed;
  const pendingWd = list.find((w) => w.status === 'pending');
  const visible = list.filter((w) => w.status !== 'approved');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setOk('');
    if (!bank) {
      setError(t('withdraw.needBank'));
      return;
    }
    if (pendingWd) {
      setError(t('withdraw.pendingBlock'));
      return;
    }
    if (blocked) {
      setError(gate.message || t('withdraw.needTasks'));
      return;
    }
    if (amt < MIN_WITHDRAW) {
      setError(t('withdraw.minHint', { amount: formatKs(MIN_WITHDRAW) }));
      return;
    }
    if (!txPassword || txPassword.length < 4) {
      setError(t('withdraw.needTxn'));
      return;
    }
    setBusy(true);
    try {
      await customerApi.createWithdrawal({
        amount: amt,
        fee,
        transaction_password: txPassword,
      });
      setOk(t('withdraw.requested'));
      setAmount('');
      setTxPassword('');
      await load();
    } catch (err) {
      setError(err.response?.data?.message || t('withdraw.failSubmit'));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-extrabold text-[#111827]">{t('withdraw.title')}</h1>
        <PageLoader label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#111827]">{t('withdraw.title')}</h1>
        <p className="mt-1 text-sm text-[#6b7280]">
          {t('withdraw.availableLine', { amount: wallet ? formatKs(wallet.available_balance) : '—' })}
        </p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      {pendingWd && (
        <div className="rounded-xl border border-[#fbbf24]/40 bg-[#fffbeb] px-4 py-3 text-sm text-[#92400e]">
          {t('withdraw.pendingBlock')} ({formatKs(pendingWd.amount)})
        </div>
      )}

      {blocked && (
        <div className="rounded-2xl border border-[var(--color-brand)]/25 bg-[#fff7f5] p-4 text-sm text-[#7f1d1d]">
          <p className="font-extrabold text-[#9b1c1c]">{t('withdraw.needTasksTitle')}</p>
          <p className="mt-1 leading-relaxed">
            {t('withdraw.needTasksBody', { required: gate.required, done: gate.completed })}
          </p>
          <Link
            to="/app/tasks"
            className="mt-3 block rounded-xl bg-[var(--color-brand)] py-2.5 text-center text-[13px] font-bold text-white"
          >
            {t('withdraw.goTasks')}
          </Link>
        </div>
      )}

      {!bank && (
        <div className="rounded-2xl bg-white p-5 text-sm shadow-sm">
          {t('withdraw.needBankLink')}{' '}
          <Link to="/app/banks" className="font-bold text-[var(--color-brand)]">
            {t('withdraw.linkBank')}
          </Link>
        </div>
      )}

      {bank && !pendingWd && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <div className="rounded-xl border border-[var(--color-brand)]/20 bg-[#fff1f0] p-3">
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold text-[var(--color-brand)]">
              <Lock size={12} />
              {t('withdraw.linkedBank')}
            </div>
            <div className="flex items-start gap-2">
              <Landmark size={18} className="mt-0.5 text-[var(--color-brand)]" />
              <div>
                <p className="font-extrabold text-[#111827]">{bank.bank_name}</p>
                {bank.branch_name && (
                  <p className="text-[12px] text-[#6b7280]">{t('banks.branch')}: {bank.branch_name}</p>
                )}
                <p className="text-sm text-[#374151]">{bank.account_holder}</p>
                <p className="text-sm font-semibold tracking-wider text-[#6b7280]">{bank.account_number_masked}</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-[#9ca3af]">{t('withdraw.bankFixed')}</p>
          </div>

          <label className="block text-sm">
            <span className="font-semibold">{t('withdraw.amount')}</span>
            <input
              required
              type="number"
              min={MIN_WITHDRAW}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={blocked}
              className="customer-input mt-1 w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 outline-none focus:border-[var(--color-brand)] disabled:opacity-50"
              placeholder={t('withdraw.amountPh')}
            />
            <p className="mt-1 text-[11px] text-[#9ca3af]">
              {t('withdraw.minHint', { amount: formatKs(MIN_WITHDRAW) })}
            </p>
          </label>

          <label className="block text-sm">
            <span className="font-semibold">{t('withdraw.txn')}</span>
            <div className="relative mt-1">
              <input
                required
                minLength={4}
                type={showTx ? 'text' : 'password'}
                value={txPassword}
                onChange={(e) => setTxPassword(e.target.value)}
                disabled={blocked}
                autoComplete="off"
                className="customer-input w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 pr-12 outline-none focus:border-[var(--color-brand)] disabled:opacity-50"
                placeholder={t('withdraw.txnPh')}
              />
              <button
                type="button"
                onClick={() => setShowTx((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9ca3af]"
                aria-label={showTx ? 'Hide password' : 'Show password'}
              >
                {showTx ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-[#9ca3af]">{t('withdraw.txnHint')}</p>
          </label>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[#f5f6f8] p-3">
              <p className="text-[10px] text-[#9ca3af]">{t('withdraw.fee')}</p>
              <p className="font-bold">{formatKs(fee)}</p>
            </div>
            <div className="rounded-xl bg-[#fff1f0] p-3">
              <p className="text-[10px] text-[var(--color-brand)]">{t('withdraw.net')}</p>
              <p className="font-bold text-[var(--color-brand)]">{formatKs(net)}</p>
            </div>
          </div>

          <button
            type="submit"
            disabled={blocked || busy}
            className="w-full rounded-2xl bg-[#0f172a] py-3.5 font-extrabold text-white disabled:opacity-50"
          >
            <BusyLabel
              busy={busy}
              busyText={t('withdraw.submitting')}
              idle={
                blocked
                  ? t('withdraw.needN', { required: gate.required })
                  : t('withdraw.submit')
              }
            />
          </button>
        </form>
      )}

      <div className="space-y-2">
        <p className="text-sm font-extrabold text-[#111827]">{t('withdraw.history')}</p>
        {visible.map((w) => (
          <div key={w.id} className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 shadow-sm">
            <div>
              <p className="font-bold">{formatKs(w.amount)}</p>
              <p className="text-xs text-[#9ca3af]">
                Net {formatKs(w.net_amount)} · {w.bank_name} {w.account_number_masked}
              </p>
            </div>
            <StatusBadge status={w.status === 'rejected' ? 'cancelled' : 'pending'} />
          </div>
        ))}
        {visible.length === 0 && <p className="text-sm text-[#9ca3af]">{t('withdraw.empty')}</p>}
      </div>
    </div>
  );
}
