import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  UserRound,
  History,
  Globe,
  User,
  Landmark,
  Users,
  UserPlus,
  ChevronRight,
  Copy,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { customerApi } from '../../services/api';
import MoneyText from '../../components/MoneyText';
import { displayUid } from '../../utils/uid';
import { useI18n } from '../../context/I18nContext';

const menus = [
  { labelKey: 'me.balanceHistory', to: '/app/wallet', icon: History },
  { labelKey: 'me.deposit', to: '/app/deposit', icon: History },
  { labelKey: 'me.language', lang: true, icon: Globe },
  { labelKey: 'me.personal', to: '/app/profile', icon: User },
  { labelKey: 'me.funding', to: '/app/banks', icon: Landmark },
  { labelKey: 'me.team', to: '/app/commissions', icon: Users },
  { labelKey: 'me.invite', to: '/app/level', icon: UserPlus, valueKey: 'invite' },
];

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { t, current, openPicker } = useI18n();
  const navigate = useNavigate();
  const [dash, setDash] = useState(null);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    customerApi.dashboard().then((res) => setDash(res.data)).catch(() => {});
  }, []);

  const levelName = dash?.level?.current?.name || 'Basic';
  const available = Number(dash?.wallet?.available_balance || 0);
  const orderRevenue = Number(dash?.wallet?.total_commission || 0);
  const team = Number(dash?.wallet?.frozen_balance || 0);
  const totalEarnings = orderRevenue + Number(dash?.today_commission || 0);

  return (
    <div className="animate-fade-up space-y-4">
      {/* Profile — match shopmarkplate Settings */}
      <section className="flex items-start gap-3 px-1 pt-1">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#1f2937] text-white">
          <UserRound size={28} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-[18px] font-extrabold text-[#111827]">{user?.name}</h2>
            <span className="rounded-md bg-[#fbbf24] px-2 py-0.5 text-[10px] font-bold text-[#78350f]">
              {levelName}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6b7280]">
            <span>
              ID{' '}
              <strong className="font-mono font-bold tabular-nums text-[#111827]">{displayUid(user)}</strong>
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1"
              onClick={async () => {
                if (!user?.invite_code) return;
                try {
                  await navigator.clipboard.writeText(String(user.invite_code));
                  setCopied('invite');
                  setTimeout(() => setCopied(''), 1500);
                } catch {
                  setCopied('');
                }
              }}
            >
              {t('me.inviteLabel')}{' '}
              <strong className="font-mono font-bold tracking-wide text-[var(--color-brand)]">
                {user?.invite_code || '—'}
              </strong>
              {user?.invite_code && <Copy size={11} className="text-[#9ca3af]" />}
              {copied === 'invite' && <span className="text-[10px] font-semibold text-[#0f6b3c]">{t('common.copied')}</span>}
            </button>
          </div>
          <div className="mt-2">
            <div className="mb-1 flex items-center justify-between text-[11px] text-[#6b7280]">
              <span>{t('me.credit')}</span>
              <span className="font-bold text-[#111827]">100%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[#fef3c7]">
              <div className="h-full w-full rounded-full bg-[#fbbf24]" />
            </div>
          </div>
        </div>
      </section>

      {/* Wallet Account card */}
      <section className="rounded-2xl bg-[#152033] p-4 text-white shadow-lg">
        <p className="text-[12px] text-white/60">{t('me.walletAccount')}</p>
        <p className="mt-2">
          <MoneyText value={dash ? available : null} size="lg" />
        </p>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/10 pt-3 text-center">
          <div>
            <p className="text-[10px] text-white/45">{t('me.orderRevenue')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={dash ? orderRevenue : null} size="sm" />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-white/45">{t('me.teamShort')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={dash ? team : null} size="sm" />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-white/45">{t('me.totalEarnings')}</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={dash ? totalEarnings : null} size="sm" />
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/app/deposit"
          className="rounded-2xl bg-[#152033] py-3.5 text-center text-sm font-bold text-white"
        >
          {t('me.deposit')}
        </Link>
        <button
          type="button"
          onClick={() => navigate('/app/withdraw')}
          className="rounded-2xl bg-[#0d9488] py-3.5 text-sm font-bold text-white"
        >
          {t('me.withdraw')}
        </button>
      </div>

      <section className="overflow-hidden rounded-2xl bg-white shadow-sm">
        {menus.map(({ labelKey, valueKey, to, icon: Icon, lang }) => {
          const row = (
            <>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f3f4f6] text-[#374151]">
                <Icon size={16} />
              </span>
              <span className="flex-1 text-[14px] font-semibold text-[#111827]">{t(labelKey)}</span>
              {lang && (
                <span className="text-[12px] font-semibold text-[#6b7280]">{current.native}</span>
              )}
              {valueKey === 'invite' && (
                <span className="font-mono text-[12px] font-semibold text-[var(--color-brand)]">
                  {user?.invite_code || '—'}
                </span>
              )}
              <ChevronRight size={16} className="text-[#d1d5db]" />
            </>
          );
          if (lang) {
            return (
              <button
                key={labelKey}
                type="button"
                onClick={openPicker}
                className="flex w-full items-center gap-3 border-b border-[#f3f4f6] px-4 py-3.5 text-left"
              >
                {row}
              </button>
            );
          }
          return (
            <Link
              key={labelKey}
              to={to}
              className="flex items-center gap-3 border-b border-[#f3f4f6] px-4 py-3.5 last:border-0"
            >
              {row}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff1f0] text-[var(--color-brand)]">
            <User size={16} />
          </span>
          <span className="flex-1 text-[14px] font-semibold text-[var(--color-brand)]">{t('me.logout')}</span>
        </button>
      </section>
    </div>
  );
}
