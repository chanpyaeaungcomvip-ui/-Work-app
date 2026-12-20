import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  MessageCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  Crown,
  Users,
  Image,
  Settings,
  Bell,
  CheckCircle2,
  Wallet,
  TrendingUp,
  UserPlus,
  ListTodo,
  ScrollText,
} from 'lucide-react';
import { dashboardApi, adminOpsApi } from '../services/api';
import { formatKs } from '../utils/money';
import LiveClock from '../components/LiveClock';
import { useAuth } from '../context/AuthContext';
import { firstAllowedAdminPath, hasPerm, isDeveloper } from '../utils/staffPermissions';
import { useAdminI18n } from '../context/AdminI18nContext';

const shortcuts = [
  { to: '/admin/analytics', labelKey: 'dash.sc.analytics', descKey: 'dash.sc.analyticsD', icon: TrendingUp, perm: 'analytics' },
  { to: '/admin/chat', labelKey: 'dash.sc.chat', descKey: 'dash.sc.chatD', icon: MessageCircle, perm: 'chat' },
  { to: '/admin/notifications', labelKey: 'dash.sc.notif', descKey: 'dash.sc.notifD', icon: Bell, perm: 'notifications.send' },
  { to: '/admin/customers', labelKey: 'dash.sc.users', descKey: 'dash.sc.usersD', icon: Users, perm: 'users.view' },
  { to: '/admin/deposits', labelKey: 'dash.sc.deposits', descKey: 'dash.sc.depositsD', icon: ArrowDownToLine, perm: 'deposits.view' },
  { to: '/admin/withdrawals', labelKey: 'dash.sc.withdrawals', descKey: 'dash.sc.withdrawalsD', icon: ArrowUpFromLine, perm: 'withdrawals.view' },
  { to: '/admin/levels', labelKey: 'dash.sc.levels', descKey: 'dash.sc.levelsD', icon: Crown, perm: 'levels' },
  { to: '/admin/banners', labelKey: 'dash.sc.banners', descKey: 'dash.sc.bannersD', icon: Image, perm: 'banners' },
  { to: '/admin/settings', labelKey: 'dash.sc.settings', descKey: 'dash.sc.settingsD', icon: Settings, perm: 'settings' },
  { to: '/admin/logs', labelKey: 'dash.sc.logs', descKey: 'dash.sc.logsD', icon: ScrollText, perm: 'logs' },
];

export default function Dashboard() {
  const { user } = useAuth();
  const { t: at } = useAdminI18n();
  const isSuper = user?.role === 'admin' || isDeveloper(user);
  const visibleShortcuts = shortcuts.filter((s) => !s.perm || hasPerm(user, s.perm));
  const [data, setData] = useState(null);
  const [host, setHost] = useState(null);
  const [unreadChat, setUnreadChat] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const hostStarted = performance.now();
        const [s, c, h] = await Promise.all([
          dashboardApi.stats().catch(() => ({ data: null })),
          hasPerm(user, 'chat')
            ? adminOpsApi.chatThreads().catch(() => ({ data: { data: [] } }))
            : Promise.resolve({ data: { data: [] } }),
          dashboardApi.host().catch(() => ({ data: { ok: false } })),
        ]);
        if (!alive) return;
        setData(s.data);
        if (h.data?.ok) {
          const elapsed = Math.round(performance.now() - hostStarted);
          const sample = Number(h.data.sample_ms || 0);
          setHost({ ...h.data, reply_ms: Math.max(0, elapsed - sample) });
        } else {
          setHost(null);
        }
        const fromApi = Number(s.data?.chat?.unread || 0);
        const fromThreads = (c.data.data || []).reduce(
          (n, t) => n + Number(t.unread_from_customer || 0),
          0
        );
        setUnreadChat(Math.max(fromApi, fromThreads));
      } catch (err) {
        if (alive) setError(err.response?.data?.message || at('dash.fail'));
      } finally {
        if (alive) setLoading(false);
      }
    }
    load();
    const t = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  if (!hasPerm(user, 'overview')) {
    const next = firstAllowedAdminPath(user);
    if (next !== '/admin') return <Navigate to={next} replace />;
  }

  if (error) {
    return <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-[#9b1c1c]">{error}</div>;
  }

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-48 animate-pulse rounded-lg bg-black/5" />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      </div>
    );
  }

  const u = data.users || {};
  const w = data.wallets || {};
  const d = data.deposits || {};
  const wd = data.withdrawals || {};
  const t = data.tasks || {};
  const c = data.commissions || {};
  const maxLevelUsers = Math.max(1, ...(data.levels || []).map((l) => Number(l.users || 0)));

  return (
    <div className="space-y-4 sm:space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-brand)]">{at('dash.kicker')}</p>
          <h1 className="mt-1 font-display text-[22px] font-extrabold tracking-tight text-[#111827] sm:text-3xl">
            {isSuper ? at('dash.titleSuper') : at('dash.titleTeam')}
          </h1>
          <p className="mt-1 text-sm text-[#6b7280]">
            {isSuper
              ? at('dash.subSuper')
              : at('dash.subTeam', { code: user?.invite_code || '—' })}
          </p>
        </div>
        <p className="rounded-full border border-black/5 bg-white px-3 py-1.5 text-[11px] font-semibold tabular-nums text-[#6b7280]">
          <LiveClock />
        </p>
      </div>

      {host?.ok ? (
        <section className="rounded-2xl border border-black/[0.05] bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[14px] font-extrabold text-[#111827]">{at('dash.server')}</h2>
            <p className="text-[12px] font-semibold text-[#6b7280]">{host.hostname}</p>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#6b7280]">{at('dash.ram')}</span>
              <span className="font-bold tabular-nums text-[#111827]">
                {host.ram_used_mb} / {host.ram_total_mb} MB
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#f3f4f6]">
              <div
                className="h-full rounded-full bg-[var(--color-brand)]"
                style={{ width: `${Math.min(100, Number(host.ram_pct) || 0)}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-[#9ca3af]">{at('dash.freeMb', { n: host.ram_free_mb })}</p>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <MiniStat label={at('dash.cpu')} value={`${host.cpu_pct}%`} />
            <MiniStat label={at('dash.load')} value={host.load_1m} />
            <MiniStat label={at('dash.reply')} value={`${host.reply_ms} ms`} />
          </div>
        </section>
      ) : null}

      {/* Priority alerts */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AlertCard
          to="/admin/chat"
          label={at('dash.unreadChats')}
          value={unreadChat}
          tone="orange"
          icon={MessageCircle}
        />
        <AlertCard
          to="/admin/deposits"
          label={at('dash.pendingDeposits')}
          value={d.pending ?? 0}
          sub={formatKs(d.pending_amount)}
          tone="teal"
          icon={ArrowDownToLine}
        />
        <AlertCard
          to="/admin/withdrawals"
          label={at('dash.pendingWithdrawals')}
          value={wd.pending ?? 0}
          sub={formatKs(wd.pending_amount)}
          tone="blue"
          icon={ArrowUpFromLine}
        />
        <AlertCard
          to="/admin/customers"
          label={at('dash.newUsersToday')}
          value={u.new_today ?? 0}
          sub={at('dash.activeCount', { n: u.active_customers ?? 0 })}
          tone="dark"
          icon={UserPlus}
        />
      </div>

      {/* Users + Wallet */}
      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title={at('dash.users')} className="xl:col-span-1" action={{ to: '/admin/customers', label: at('nav.users') }}>
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label={at('dash.customers')} value={u.customers ?? 0} />
            <MiniStat label={at('dash.active')} value={u.active_customers ?? 0} />
            <MiniStat label={at('dash.frozen')} value={u.frozen_customers ?? 0} />
            <MiniStat label={at('dash.banned')} value={u.banned_customers ?? 0} />
          </div>
          <div className="mt-4 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">{at('dash.byVip')}</p>
            {(data.levels || []).map((lvl) => (
              <div key={lvl.code} className="flex items-center gap-2">
                <span className="w-16 shrink-0 truncate text-[12px] font-semibold text-[#374151]">{lvl.name}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#f3f4f6]">
                  <div
                    className="h-full rounded-full bg-[var(--color-brand)]"
                    style={{ width: `${(Number(lvl.users) / maxLevelUsers) * 100}%` }}
                  />
                </div>
                <span className="w-8 text-right text-[12px] font-bold text-[#111827]">{lvl.users}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={at('dash.wallet')} className="xl:col-span-1" action={{ to: '/admin/settings', label: at('nav.settings') }}>
          <div className="space-y-3">
            <BigMoney label={at('dash.available')} value={w.total_available} icon={Wallet} />
            <BigMoney label={at('dash.frozenBal')} value={w.total_frozen} icon={Wallet} muted />
            <BigMoney label={at('dash.commissionPaid')} value={w.total_commission} icon={TrendingUp} accent />
          </div>
        </Panel>

        <Panel title={at('dash.today')} className="xl:col-span-1">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label={at('dash.tasksDone')} value={t.completed_today ?? 0} />
            <MiniStat label={at('dash.commissionRecords')} value={c.records_today ?? 0} />
            <MiniStat label={at('dash.earnedToday')} value={formatKs(c.earned_today)} wide />
            <MiniStat label={at('dash.depositsApproved')} value={formatKs(d.approved_today)} wide />
            <MiniStat label={at('dash.withdrawalsOut')} value={formatKs(wd.approved_today)} wide />
            <MiniStat label={at('dash.inProgress')} value={t.in_progress_tasks ?? 0} />
          </div>
        </Panel>
      </div>

      {/* Cashflow + Tasks */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title={at('dash.cashflow')} action={{ to: '/admin/deposits', label: at('nav.deposits') }}>
          <div className="grid grid-cols-2 gap-3">
            <CashBox
              title={at('nav.deposits')}
              pendingLabel={at('dash.pending')}
              approvedLabel={at('dash.completed')}
              pending={d.pending}
              pendingAmt={d.pending_amount}
              approved={d.approved}
              approvedAmt={d.approved_amount}
              to="/admin/deposits"
            />
            <CashBox
              title={at('nav.withdrawals')}
              pendingLabel={at('dash.pending')}
              approvedLabel={at('dash.completed')}
              pending={wd.pending}
              pendingAmt={wd.pending_amount}
              approved={wd.approved}
              approvedAmt={wd.approved_amount}
              to="/admin/withdrawals"
            />
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#f9fafb] px-3 py-2 text-[12px] text-[#6b7280]">
            <CheckCircle2 size={14} className="text-[#0d9488]" />
            {at('dash.lifetimeComm')} <strong className="text-[#111827]">{formatKs(c.total_earned)}</strong>
          </div>
        </Panel>

        <Panel title={at('dash.tasks')} action={{ to: '/admin/levels', label: at('dash.levels') }}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label={at('dash.total')} value={t.total_tasks ?? 0} />
            <MiniStat label={at('dash.pending')} value={t.pending_tasks ?? 0} />
            <MiniStat label={at('dash.active')} value={t.in_progress_tasks ?? 0} />
            <MiniStat label={at('dash.completed')} value={t.completed_tasks ?? 0} />
          </div>
          <div className="mt-4 space-y-2">
            {(data.recentTasks || []).slice(0, 5).map((row) => (
              <div
                key={row.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-black/[0.04] bg-[#fafafa] px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-semibold text-[#111827]">{row.title}</p>
                  <p className="truncate text-[11px] text-[#9ca3af]">
                    {row.username || row.customer_name || '—'} · {row.status}
                  </p>
                </div>
                <p className="shrink-0 text-[12px] font-bold text-[var(--color-brand)]">
                  {row.commission_amount != null ? formatKs(row.commission_amount) : '—'}
                </p>
              </div>
            ))}
            {(data.recentTasks || []).length === 0 && (
              <p className="text-sm text-[#9ca3af]">{at('dash.noTasks')}</p>
            )}
          </div>
        </Panel>
      </div>

      {/* Recent activity tables */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title={at('dash.newUsers')} action={{ to: '/admin/customers', label: at('dash.all') }} className="lg:col-span-1">
          <ActivityList
            rows={data.recentUsers || []}
            empty={at('dash.noUsers')}
            render={(row) => (
              <>
                <p className="truncate text-[13px] font-semibold">{row.username || row.name}</p>
                <p className="text-[11px] text-[#9ca3af]">
                  {row.account_status || 'active'} · {fmtDate(row.created_at)}
                </p>
              </>
            )}
          />
        </Panel>
        <Panel title={at('dash.recentDeposits')} action={{ to: '/admin/deposits', label: at('dash.all') }}>
          <ActivityList
            rows={data.recentDeposits || []}
            empty={at('dash.noDeposits')}
            render={(row) => (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-semibold">{row.username || row.name || '—'}</p>
                  <StatusDot status={row.status} />
                </div>
                <p className="text-[11px] text-[#9ca3af]">
                  {formatKs(row.amount)} · {fmtDate(row.created_at)}
                </p>
              </>
            )}
          />
        </Panel>
        <Panel title={at('dash.recentWithdrawals')} action={{ to: '/admin/withdrawals', label: at('dash.all') }}>
          <ActivityList
            rows={data.recentWithdrawals || []}
            empty={at('dash.noWithdrawals')}
            render={(row) => (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-[13px] font-semibold">{row.username || row.name || '—'}</p>
                  <StatusDot status={row.status} />
                </div>
                <p className="text-[11px] text-[#9ca3af]">
                  {formatKs(row.amount)} · {fmtDate(row.created_at)}
                </p>
              </>
            )}
          />
        </Panel>
      </div>

      {/* Monthly bar */}
      {(data.monthly || []).length > 0 && (
        <Panel title={at('dash.ordersMonth')}>
          <div className="flex h-36 items-end gap-2">
            {data.monthly.map((m) => {
              const max = Math.max(...data.monthly.map((x) => Number(x.orders || 0)), 1);
              const h = Math.max(8, (Number(m.orders) / max) * 100);
              return (
                <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-bold text-[#6b7280]">{m.orders}</span>
                  <div
                    className="w-full max-w-[40px] rounded-t-md bg-gradient-to-t from-[var(--color-brand)] to-[#ff7a59]"
                    style={{ height: `${h}%` }}
                    title={`${m.month}: ${m.orders} orders · ${formatKs(m.amount)}`}
                  />
                  <span className="text-[10px] text-[#9ca3af]">{String(m.month).slice(5)}</span>
                </div>
              );
            })}
          </div>
        </Panel>
      )}

      {/* Shortcuts */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <ListTodo size={16} className="text-[var(--color-brand)]" />
          <h2 className="text-[15px] font-extrabold text-[#111827]">{at('dash.quick')}</h2>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {visibleShortcuts.map(({ to, labelKey, descKey, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex items-center gap-3 rounded-2xl border border-black/[0.05] bg-white px-3.5 py-3 transition hover:border-[var(--color-brand)]/35 hover:shadow-sm"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1f0] text-[var(--color-brand)]">
                <Icon size={18} />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#111827]">{at(labelKey)}</p>
                <p className="truncate text-[11px] text-[#9ca3af]">{at(descKey)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

function Panel({ title, children, action, className = '' }) {
  return (
    <section className={`rounded-2xl border border-black/[0.05] bg-white p-4 shadow-sm ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-extrabold text-[#111827]">{title}</h2>
        {action && (
          <Link to={action.to} className="text-[11px] font-bold text-[var(--color-brand)] hover:underline">
            {action.label} →
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

function AlertCard({ to, label, value, sub, tone, icon: Icon }) {
  const tones = {
    orange: 'bg-[var(--color-brand)] text-white',
    teal: 'bg-white text-[#111827] border border-black/5',
    blue: 'bg-white text-[#111827] border border-black/5',
    dark: 'bg-[#152033] text-white',
  };
  const iconTone = {
    orange: 'bg-white/20',
    teal: 'bg-[#ecfdf5] text-[#0d9488]',
    blue: 'bg-[#eff6ff] text-[#2563eb]',
    dark: 'bg-white/10',
  };
  return (
    <Link to={to} className={`rounded-2xl p-4 shadow-sm transition hover:brightness-[0.98] ${tones[tone]}`}>
      <div className="flex items-start justify-between">
        <p className={`text-[11px] font-semibold ${tone === 'orange' || tone === 'dark' ? 'text-white/75' : 'text-[#9ca3af]'}`}>
          {label}
        </p>
        <span className={`rounded-lg p-1.5 ${iconTone[tone]}`}>
          <Icon size={14} />
        </span>
      </div>
      <p className="font-amount mt-2 text-3xl font-extrabold">{value}</p>
      {sub && (
        <p className={`mt-1 text-[11px] ${tone === 'orange' || tone === 'dark' ? 'text-white/70' : 'text-[#6b7280]'}`}>
          {sub}
        </p>
      )}
    </Link>
  );
}

function MiniStat({ label, value, wide }) {
  return (
    <div className={`rounded-xl bg-[#f9fafb] px-3 py-2.5 ${wide ? 'col-span-2' : ''}`}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">{label}</p>
      <p className="mt-0.5 truncate text-[15px] font-extrabold tabular-nums text-[#111827]">{value}</p>
    </div>
  );
}

function BigMoney({ label, value, icon: Icon, accent, muted }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-black/[0.04] px-3 py-3">
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-xl ${
          accent ? 'bg-[#fff1f0] text-[var(--color-brand)]' : muted ? 'bg-[#f3f4f6] text-[#6b7280]' : 'bg-[#ecfdf5] text-[#0d9488]'
        }`}
      >
        <Icon size={18} />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] text-[#9ca3af]">{label}</p>
        <p className={`truncate text-[16px] font-extrabold tabular-nums ${accent ? 'text-[var(--color-brand)]' : 'text-[#111827]'}`}>
          {formatKs(value)}
        </p>
      </div>
    </div>
  );
}

function CashBox({ title, pending, pendingAmt, approved, approvedAmt, to, pendingLabel, approvedLabel }) {
  return (
    <Link to={to} className="rounded-xl border border-black/[0.05] p-3 transition hover:border-[var(--color-brand)]/30">
      <p className="text-[12px] font-bold text-[#111827]">{title}</p>
      <p className="mt-2 text-[11px] text-[#9ca3af]">
        {pendingLabel} <strong className="text-[#b45309]">{pending}</strong> · {formatKs(pendingAmt)}
      </p>
      <p className="mt-1 text-[11px] text-[#9ca3af]">
        {approvedLabel} <strong className="text-[#0f6b3c]">{approved}</strong> · {formatKs(approvedAmt)}
      </p>
    </Link>
  );
}

function ActivityList({ rows, empty, render }) {
  if (!rows.length) return <p className="text-sm text-[#9ca3af]">{empty}</p>;
  return (
    <ul className="space-y-2">
      {rows.map((row) => (
        <li key={row.id} className="rounded-xl bg-[#f9fafb] px-3 py-2">
          {render(row)}
        </li>
      ))}
    </ul>
  );
}

function StatusDot({ status }) {
  const { t: at } = useAdminI18n();
  const map = {
    pending: 'bg-[#fff4e5] text-[#9a5b00]',
    approved: 'bg-[#e5f7ed] text-[#0f6b3c]',
    rejected: 'bg-[#fde8e8] text-[#9b1c1c]',
  };
  const label = at(`status.${status}`);
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${map[status] || 'bg-gray-100 text-gray-600'}`}>
      {label && !label.startsWith('status.') ? label : status}
    </span>
  );
}

function fmtDate(v) {
  if (!v) return '—';
  return new Date(v).toLocaleDateString();
}
