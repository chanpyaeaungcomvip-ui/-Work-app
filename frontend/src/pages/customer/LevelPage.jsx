import { useEffect, useState } from 'react';
import { customerApi } from '../../services/api';
import { formatKs, formatPercent } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import PageLoader from '../../components/PageLoader';

function depositRange(lvl) {
  const min = formatKs(lvl.min_deposit_amount || 0);
  const max =
    lvl.max_deposit_amount == null || lvl.max_deposit_amount === ''
      ? '∞'
      : formatKs(lvl.max_deposit_amount);
  return `${min} – ${max}`;
}

export default function LevelPage() {
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await customerApi.levels();
        if (alive) {
          setData(res.data);
          setError('');
        }
      } catch (e) {
        if (alive) setError(e.response?.data?.message || 'Failed to load levels');
      }
    }
    load();
    const id = setInterval(load, 8000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    return () => {
      alive = false;
      clearInterval(id);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  if (error) return <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-[#9b1c1c]">{error}</div>;
  if (!data) return <PageLoader label={t('level.loading')} />;

  const { current, next, stats, requirements, levels } = data;
  const baseLimit = stats.base_daily_limit || 30;
  const rulePoints = [
    t('level.rule1'),
    t('level.rule2'),
    t('level.rule3', { limit: baseLimit }),
    t('level.rule4'),
    t('level.rule5'),
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('level.title')}</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">{t('level.sub')}</p>
      </div>

      <div className="rounded-2xl bg-[#0f1c1a] p-5 text-white">
        <p className="text-sm text-white/60">{t('level.current')}</p>
        <p className="font-display text-3xl font-bold">{current?.name}</p>
        <p className="mt-1 text-[#d7ebe4]">{t('level.commission', { rate: formatPercent(current?.commission_rate) })}</p>
        <p className="mt-3 text-sm text-white/70">
          {t('level.depositTasks', { amount: formatKs(stats.total_deposit) })}{' '}
          <span className="font-bold">
            {stats.completed_today || 0}/{stats.daily_task_limit || stats.base_daily_limit}
          </span>
        </p>
        {next && requirements && (
          <p className="mt-2 text-sm text-white/80">
            {t('level.nextNeed', {
              name: next.name,
              amount: formatKs(requirements.deposit_needed),
              min: formatKs(requirements.next_min_deposit),
            })}
          </p>
        )}
      </div>

      <section className="rounded-2xl border border-[var(--color-brand)]/20 bg-[#fff7f5] p-4">
        <h2 className="text-[15px] font-extrabold text-[#111827]">{t('level.benefits')}</h2>
        <ul className="mt-3 space-y-2 text-[13px] leading-relaxed text-[#374151]">
          {rulePoints.map((p) => (
            <li key={p} className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-brand)]" />
              <span>{p}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 rounded-xl bg-white/80 px-3 py-3 text-[12px] text-[#6b7280]">
          <p className="font-semibold text-[#111827]">{t('level.upgradeTitle')}</p>
          <p className="mt-1">{t('level.upgradeBody', { limit: baseLimit })}</p>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2">
        {levels.map((lvl) => {
          const active = lvl.id === current?.id;
          return (
            <div
              key={lvl.id}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${
                active ? 'border-[var(--color-brand)] ring-2 ring-[var(--color-brand)]/25' : 'border-[#e5e7eb]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-display text-xl font-bold text-[#111827]">{lvl.name}</p>
                {active && (
                  <span className="rounded-full bg-[var(--color-brand)] px-2 py-0.5 text-[10px] font-bold text-white">
                    {t('level.currentBadge')}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm font-bold text-[var(--color-brand)]">
                {t('level.commission', { rate: formatPercent(lvl.commission_rate) })}
              </p>
              <p className="mt-2 text-[12px] text-[#6b7280]">
                {t('level.depositRange')}{' '}
                <span className="font-semibold text-[#111827]">{depositRange(lvl)}</span>
              </p>
              <p className="mt-1 text-[12px] text-[#6b7280]">
                {t('level.dailyTasks', { count: lvl.daily_task_limit || 30 })}
              </p>
              <p className="mt-1 text-[12px] text-[#6b7280]">
                {t('level.target')}{' '}
                <span className="font-semibold text-[#111827]">{formatKs(lvl.target_amount || 0)}</span>
              </p>
              {lvl.benefits_text && (
                <p className="mt-3 rounded-xl bg-[#f9fafb] px-3 py-2 text-[12px] leading-relaxed text-[#374151]">
                  {lvl.benefits_text}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
