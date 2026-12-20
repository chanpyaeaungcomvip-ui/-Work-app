import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { Search } from 'lucide-react';
import { adminOpsApi } from '../../services/api';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

const TYPES = [
  { value: '', label: 'All types' },
  { value: 'user', label: 'User' },
  { value: 'deposit', label: 'Deposit' },
  { value: 'withdrawal', label: 'Withdrawal' },
  { value: 'task', label: 'Task' },
  { value: 'commission_rule', label: 'Commission' },
  { value: 'reward_rule', label: 'Reward' },
];

function metaText(meta) {
  if (meta == null) return '—';
  try {
    const obj = typeof meta === 'string' ? JSON.parse(meta) : meta;
    const s = JSON.stringify(obj);
    return s.length > 140 ? `${s.slice(0, 140)}…` : s;
  } catch {
    return String(meta);
  }
}

export default function AdminLogs() {
  const { t } = useAdminI18n();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 30;

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const params = { page, limit: pageSize };
        if (search.trim()) params.search = search.trim();
        if (type) params.entity_type = type;
        if (dateFrom) params.date_from = dateFrom;
        if (dateTo) params.date_to = dateTo;
        const res = await adminOpsApi.auditLogs(params);
        if (!cancelled) {
          setRows(res.data.data || []);
          setTotal(res.data.total || 0);
        }
      } catch (e) {
        if (!cancelled) setError(e.response?.data?.message || 'Failed to load logs');
      }
    }
    const t = setTimeout(run, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [search, type, dateFrom, dateTo, page]);

  return (
    <AdminListShell
      title={t('logs.title')}
      description="Who approved, rejected, edited balance, reset password, or changed a user"
      count={total}
      toolbar={
        <>
          <div className="relative min-w-[200px] flex-1">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search action, admin, details…"
              className="w-full rounded-md border border-[#e5e7eb] bg-white py-1.5 pl-7 pr-2 text-[12px] outline-none focus:border-[var(--color-brand)]"
            />
          </div>
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6b7280]">
            From
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] bg-white px-2 py-1.5 text-[12px] font-medium text-[#111827]"
            />
          </label>
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6b7280]">
            To
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="rounded-md border border-[#e5e7eb] bg-white px-2 py-1.5 text-[12px] font-medium text-[#111827]"
            />
          </label>
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-black/10 bg-[#f8f9fb] px-2.5 py-2 text-[13px]"
          >
            {TYPES.map((t) => (
              <option key={t.value || 'all'} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </>
      }
      alert={error && <div className="rounded-md bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c]">{error}</div>}
    >
      <AdminTable
        minWidth="860px"
        cards={
          rows.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-[#9ca3af]">No activity yet</p>
          ) : (
            rows.map((r) => (
              <article key={r.id} className="rounded-xl border border-[#eef0f3] bg-[#fafbfc] p-3">
                <p className="text-[11px] text-[#6b7280]">
                  {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                </p>
                <p className="mt-1 font-semibold text-[#111827]">{r.actor_name || r.actor_username || '—'}</p>
                <p className="text-[11px] text-[#9ca3af]">{r.actor_role || ''}</p>
                <p className="mt-2">
                  <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#374151]">
                    {r.action}
                  </span>
                  <span className="ml-2 text-[12px] text-[#6b7280]">
                    {r.entity_type || '—'}
                    {r.entity_id != null ? ` #${r.entity_id}` : ''}
                  </span>
                </p>
                <p className="mt-2 break-all font-mono text-[11px] text-[#6b7280]">{metaText(r.meta)}</p>
              </article>
            ))
          )
        }
      >
        <thead>
          <tr>
            <AdminTh>Time</AdminTh>
            <AdminTh>Admin</AdminTh>
            <AdminTh>Action</AdminTh>
            <AdminTh>Type</AdminTh>
            <AdminTh>Details</AdminTh>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="hover:bg-[#fafbfc]">
              <AdminTd nowrap>
                <span className="text-[12px] text-[#6b7280]">
                  {r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
                </span>
              </AdminTd>
              <AdminTd>
                <p className="font-semibold text-[#111827]">{r.actor_name || r.actor_username || '—'}</p>
                <p className="text-[11px] text-[#9ca3af]">{r.actor_role || ''}</p>
              </AdminTd>
              <AdminTd nowrap>
                <span className="rounded bg-[#f3f4f6] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#374151]">
                  {r.action}
                </span>
              </AdminTd>
              <AdminTd nowrap>
                <span className="text-[12px] text-[#6b7280]">
                  {r.entity_type || '—'}
                  {r.entity_id != null ? ` #${r.entity_id}` : ''}
                </span>
              </AdminTd>
              <AdminTd>
                <p className="max-w-md break-all font-mono text-[11px] text-[#6b7280]">{metaText(r.meta)}</p>
              </AdminTd>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="px-4 py-12 text-center text-sm text-[#9ca3af]">
                No activity yet
              </td>
            </tr>
          )}
        </tbody>
      </AdminTable>
      <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
    </AdminListShell>
  );
}
