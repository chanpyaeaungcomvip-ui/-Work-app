import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { dashboardApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import { useAuth } from '../../context/AuthContext';
import { hasPerm } from '../../utils/staffPermissions';
import AdminListShell, { AdminTable, AdminTh, AdminTd } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

function Mini({ label, value, sub }) {
  return (
    <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
      <p className="text-[11px] font-bold uppercase tracking-wide text-[#9ca3af]">{label}</p>
      <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#111827]">{value}</p>
      {sub != null && <p className="mt-0.5 text-[12px] text-[#6b7280]">{sub}</p>}
    </div>
  );
}

function DayBars({ rows, field, color = 'var(--color-brand)' }) {
  const max = Math.max(1, ...rows.map((r) => Number(r[field] || 0)));
  return (
    <div className="flex h-28 items-end gap-1">
      {rows.map((r) => {
        const v = Number(r[field] || 0);
        const h = Math.max(4, (v / max) * 100);
        const d = String(r.day).slice(5, 10);
        return (
          <div key={String(r.day)} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-20 w-full items-end">
              <div
                className="w-full rounded-t"
                style={{ height: `${h}%`, background: color }}
                title={`${d}: ${v}`}
              />
            </div>
            <span className="text-[9px] text-[#9ca3af]">{d.slice(3)}</span>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminTeamAnalytics() {
  const { t: at } = useAdminI18n();
  const { staffId } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    dashboardApi
      .teamAnalytics(staffId ? { staff_id: staffId } : {})
      .then((res) => {
        if (alive) setData(res.data);
      })
      .catch((err) => {
        if (alive) setError(err.response?.data?.message || 'Failed to load analytics');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [staffId]);

  const u = data?.users || {};
  const w = data?.wallets || {};
  const d = data?.deposits || {};
  const wd = data?.withdrawals || {};
  const t = data?.tasks || {};
  const c = data?.commissions || {};
  const daily = data?.daily || [];
  const titleName = data?.staff?.name || (user?.role === 'admin' && !staffId ? 'All users' : 'Your team');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-brand)]">{at('analytics.title')}</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#111827]">
            {titleName}
          </h1>
          <p className="mt-1 text-sm text-[#6b7280]">
            {data?.staff?.invite_code
              ? `Invite ${data.staff.invite_code} · ${data.team_size || 0} users`
              : `${data?.team_size || 0} users in scope`}
          </p>
        </div>
        {hasPerm(user, 'users.view') && (
          <Link
            to="/admin/customers"
            className="rounded-full border border-black/5 bg-white px-3 py-1.5 text-[12px] font-semibold text-[#374151]"
          >
            Open user list
          </Link>
        )}
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {loading && !data && <p className="text-sm text-[#9ca3af]">Loading analytics…</p>}

      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Mini label="Team users" value={u.customers ?? 0} sub={`${u.active ?? 0} active · ${u.new_today ?? 0} today`} />
            <Mini label="Available balance" value={formatKs(w.available)} sub={`Frozen ${formatKs(w.frozen)}`} />
            <Mini label="Commission paid" value={formatKs(c.total)} sub={`Today ${formatKs(c.today)}`} />
            <Mini label="Tasks completed" value={t.completed ?? 0} sub={`${t.completed_today ?? 0} today`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Mini
              label="Deposits"
              value={formatKs(d.approved_amount)}
              sub={`Pending ${d.pending ?? 0} · ${formatKs(d.pending_amount)}`}
            />
            <Mini
              label="Withdrawals"
              value={formatKs(wd.approved_amount)}
              sub={`Pending ${wd.pending ?? 0} · ${formatKs(wd.pending_amount)}`}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
              <p className="text-[12px] font-bold text-[#111827]">New users · 14 days</p>
              <DayBars rows={daily} field="new_users" color="#2563eb" />
            </div>
            <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
              <p className="text-[12px] font-bold text-[#111827]">Approved deposits · 14 days</p>
              <DayBars rows={daily} field="deposits" color="#0f766e" />
            </div>
            <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
              <p className="text-[12px] font-bold text-[#111827]">Completed tasks · 14 days</p>
              <DayBars rows={daily} field="tasks" color="var(--color-brand)" />
            </div>
            <div className="rounded-2xl border border-black/5 bg-white p-4 shadow-sm">
              <p className="text-[12px] font-bold text-[#111827]">Commission · 14 days</p>
              <DayBars rows={daily} field="commission" color="#7c3aed" />
            </div>
          </div>

          <AdminListShell title="Top users" description="by available balance" count={(data.top_users || []).length}>
            <AdminTable minWidth="720px">
              <thead>
                <tr>
                  <AdminTh>User</AdminTh>
                  <AdminTh>Level</AdminTh>
                  <AdminTh>Orders</AdminTh>
                  <AdminTh>Balance</AdminTh>
                  <AdminTh>Commission</AdminTh>
                  <AdminTh>Status</AdminTh>
                </tr>
              </thead>
              <tbody>
                {(data.top_users || []).map((row) => (
                  <tr key={row.id} className="hover:bg-[#f9fafb]">
                    <AdminTd>
                      <p className="font-semibold">{row.username || row.name}</p>
                      <p className="text-[11px] text-[#9ca3af]">{row.phone || '—'}</p>
                    </AdminTd>
                    <AdminTd nowrap>{row.level_name || '—'}</AdminTd>
                    <AdminTd nowrap>{row.order_count ?? 0}</AdminTd>
                    <AdminTd nowrap>
                      <span className="font-semibold tabular-nums">{formatKs(row.available_balance)}</span>
                    </AdminTd>
                    <AdminTd nowrap>{formatKs(row.total_commission)}</AdminTd>
                    <AdminTd nowrap>{row.account_status}</AdminTd>
                  </tr>
                ))}
                {!(data.top_users || []).length && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#9ca3af]">
                      No users in this team yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </AdminTable>
          </AdminListShell>
        </>
      )}
    </div>
  );
}
