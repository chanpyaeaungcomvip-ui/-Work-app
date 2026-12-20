import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FileText, Info } from 'lucide-react';
import { customerApi } from '../../services/api';
import { formatKs, formatPercent } from '../../utils/money';
import { useBranding } from '../../context/BrandingContext';
import { useI18n } from '../../context/I18nContext';
import MoneyText from '../../components/MoneyText';
import { BusyLabel } from '../../components/PageLoader';
import { readTaskCache, walletFromSummary, writeTaskCache } from '../../utils/taskCache';

function openTask(navigate, task, summary, extra = {}) {
  navigate(`/app/tasks/${task.id}`, {
    state: {
      task,
      summary,
      celebrateGift: extra.celebrateGift,
      giftRequired: extra.giftRequired,
    },
  });
}

export default function OrderTask() {
  const { branding } = useBranding();
  const { t } = useI18n();
  const navigate = useNavigate();
  const cached = readTaskCache();
  const [data, setData] = useState(cached.summary);
  const [wallet, setWallet] = useState(cached.wallet);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    const today = await customerApi.tasksToday();
    const summary = today.data;
    const nextWallet = walletFromSummary(summary, wallet);
    setData(summary);
    if (nextWallet) setWallet(nextWallet);
    writeTaskCache({ summary, wallet: nextWallet || wallet });
    customerApi
      .wallet()
      .then((w) => {
        setWallet(w.data);
        writeTaskCache({ wallet: w.data });
      })
      .catch(() => {});
  }

  useEffect(() => {
    load().catch((err) => setError(err.response?.data?.message || 'Failed to load'));
  }, []);

  function handleStart() {
    setError('');
    const existing = data?.current_task;
    const celebrateGift = Boolean(existing?.is_lucky_gift);
    const giftRequired = Number(data?.gift_hold?.required_amount || 0);
    if (existing?.id) {
      openTask(navigate, existing, data, { celebrateGift, giftRequired });
      return;
    }
    setBusy(true);
    customerApi
      .startTask()
      .then((res) => {
        const task = res.data.task;
        const summary = {
          ...(data || {}),
          current_task: task,
          gift_hold: res.data.gift_hold || data?.gift_hold,
        };
        writeTaskCache({ summary, wallet });
        openTask(navigate, task, summary, {
          celebrateGift: Boolean(res.data.is_lucky_gift || celebrateGift),
          giftRequired: Number(res.data.gift_hold?.required_amount || giftRequired),
        });
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Cannot start order');
        setBusy(false);
      });
  }

  const completed = data?.completed_count ?? 0;
  const limit = data?.daily_limit ?? 30;
  const remaining = data?.remaining_count ?? 0;
  const rate = data?.commission_rate ?? 0;
  const levelName = data?.level?.name || 'Basic';

  const giftHold = data?.gift_hold;
  const giftBlocked = Boolean(giftHold?.active);
  const gate = data?.balance_gate;
  const balanceBlocked = Boolean(gate?.blocked) && !data?.current_task;
  const pending = data?.pending_upgrade;

  return (
    <div className="animate-fade-up space-y-3">
      {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}

      {balanceBlocked && (
        <section className="rounded-2xl border border-[var(--color-brand)]/30 bg-[#fff7f5] p-4 shadow-sm">
          <p className="text-[13px] font-extrabold text-[#9b1c1c]">{t('order.needBalance')}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-[#7f1d1d]">
            {gate.level_name || 'Basic Level'} target is{' '}
            <strong>{formatKs(gate.required_amount)}</strong>. Your available balance is{' '}
            <strong>{formatKs(gate.available_balance)}</strong>
            {gate.shortfall > 0 && (
              <>
                {' '}
                · need <strong>{formatKs(gate.shortfall)}</strong> more
              </>
            )}
            . Deposit first, then you can start Order Tasks.
          </p>
          <Link
            to="/app/deposit"
            className="mt-3 block rounded-xl bg-[var(--color-brand)] py-2.5 text-center text-[13px] font-bold text-white"
          >
            {t('order.depositNow')}
          </Link>
        </section>
      )}

      {giftBlocked && (
        <section className="rounded-2xl border border-[#f59e0b]/40 bg-[#fffbeb] p-4 shadow-sm">
          <p className="text-[13px] font-extrabold text-[#92400e]">{t('order.giftTitle')}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-[#a16207]">
            Need to deposit <strong>{formatKs(giftHold.shortfall || giftHold.fill_amount || 0)}</strong>
            . Top up first, complete the gift order, then next tasks unlock.
          </p>
          <div className="mt-3 flex gap-2">
            <Link
              to="/app/deposit"
              className="flex-1 rounded-xl bg-[var(--color-brand)] py-2.5 text-center text-[13px] font-bold text-white"
            >
              {t('order.depositNow')}
            </Link>
            {data?.current_task && (
              <Link
                to={`/app/tasks/${data.current_task.id}`}
                className="flex-1 rounded-xl border border-[#f59e0b]/50 bg-white py-2.5 text-center text-[13px] font-bold text-[#92400e]"
              >
                {t('order.openGift')}
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Wallet Account */}
      <section className="overflow-hidden rounded-2xl bg-[#152033] p-4 text-white shadow-lg">
        <p className="text-[12px] text-white/60">{t('me.walletAccount')}</p>
        <p className="mt-2">
          <MoneyText value={wallet?.available_balance} size="lg" />
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
          <div>
            <p className="text-[10px] text-white/45">{t('me.orderRevenue')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={wallet?.total_commission} size="sm" className="text-[#93c5fd]" />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-white/45">{t('wallet.frozen')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={wallet?.frozen_balance} size="sm" className="text-[#93c5fd]" />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-white/45">{t('me.totalEarnings')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={data?.today_commission} size="sm" className="text-[#fbbf24]" />
            </p>
          </div>
        </div>
      </section>

      {/* Info links */}
      <div className="grid grid-cols-2 gap-2">
        <Link
          to="/app/rules"
          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-white py-3 text-[13px] font-semibold text-[#374151]"
        >
          <FileText size={15} className="text-[#9ca3af]" />
          {t('order.desc')}
        </Link>
        <Link
          to="/app/rules"
          className="flex items-center justify-center gap-2 rounded-xl border border-[#e5e7eb] bg-white py-3 text-[13px] font-semibold text-[#374151]"
        >
          <Info size={15} className="text-[#9ca3af]" />
          {t('order.pleaseNote')}
        </Link>
      </div>

      {/* Level bar */}
      <div className="flex items-center justify-between rounded-xl bg-[var(--color-brand)] px-4 py-3 text-white shadow-md shadow-[var(--color-brand)]/20">
        <span className="text-[15px] font-extrabold">{t('order.level', { name: levelName })}</span>
        <span className="text-[13px] font-semibold">{t('order.comm', { rate: formatPercent(rate) })}</span>
      </div>

      {/* Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#1a0a00] via-[#7c2d12] to-[var(--color-brand)] px-5 py-10 text-center shadow-lg">
        <div className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background:
              'radial-gradient(circle at 30% 40%, #fbbf24 0%, transparent 45%), radial-gradient(circle at 80% 20%, #fb923c 0%, transparent 35%)',
          }}
        />
        <div className="relative">
          <p className="font-display text-[28px] font-extrabold tracking-wide text-[#fde68a] drop-shadow">
            {branding.app_name || 'HipVan'}
          </p>
          <p className="mt-1 text-[18px] font-bold tracking-[0.2em] text-white">MARKET</p>
          <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.25em] text-white/85">
            Orders & Tasks
          </p>
          <p className="mt-2 text-[11px] text-white/70">Start · Complete · Earn</p>
        </div>
      </section>

      {/* Start button — can continue current gift task; new tasks blocked by API if hold active */}
      <button
        type="button"
        disabled={
          busy ||
          !data ||
          remaining <= 0 ||
          (giftBlocked && !data?.current_task) ||
          balanceBlocked
        }
        onClick={handleStart}
        className="w-full rounded-2xl bg-[var(--color-brand)] py-4 text-[16px] font-extrabold text-white shadow-lg shadow-[var(--color-brand)]/30 disabled:opacity-50"
      >
        <BusyLabel
          busy={busy}
          busyText={t('common.loading')}
          idle={
            !data
              ? t('common.loading')
              : remaining <= 0
                ? t('order.limitReached', { limit })
                : balanceBlocked
                  ? t('order.needAmount', { amount: formatKs(gate.required_amount) })
                  : giftBlocked && !data?.current_task
                    ? t('order.giftNext')
                    : data?.current_task
                      ? t('order.continue', { done: completed, limit })
                      : t('order.start', { done: completed, limit })
          }
        />
      </button>

      {pending && !pending.bonus_granted && (
        <section className="rounded-2xl border border-[#0d9488]/30 bg-[#f0fdfa] p-4 shadow-sm">
          <p className="text-[13px] font-extrabold text-[#0f766e]">
            {pending.to_level?.name} ready after first {pending.opening_limit} tasks
          </p>
          <p className="mt-1 text-[12px] leading-relaxed text-[#115e59]">
            Deposit already qualifies for <strong>{pending.to_level?.name}</strong>. Finish this round (
            {pending.completed}/{pending.opening_limit}) first. Then level upgrades once and you get{' '}
            <strong>{pending.extra_tasks}</strong> more tasks today — even if you qualify for VIP3/4/5.
          </p>
        </section>
      )}
    </div>
  );
}
