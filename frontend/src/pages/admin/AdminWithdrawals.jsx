import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { Copy, Search } from 'lucide-react';
import { adminFinanceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPerm } from '../../utils/staffPermissions';
import { formatKs } from '../../utils/money';
import { displayUid } from '../../utils/uid';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminWithdrawals() {
  const { user } = useAuth();
  const { t } = useAdminI18n();
  const canReview = hasPerm(user, 'withdrawals.review');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  async function load() {
    const params = { page, limit: pageSize };
    if (filter) params.status = filter;
    if (search.trim()) params.search = search.trim();
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    const res = await adminFinanceApi.withdrawals(params);
    setRows(res.data.data || []);
    setTotal(res.data.total || 0);
  }

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const params = { page, limit: pageSize };
        if (filter) params.status = filter;
        if (search.trim()) params.search = search.trim();
        if (dateFrom) params.date_from = dateFrom;
        if (dateTo) params.date_to = dateTo;
        const res = await adminFinanceApi.withdrawals(params);
        if (!cancelled) {
          setRows(res.data.data || []);
          setTotal(res.data.total || 0);
        }
      } catch (e) {
        if (!cancelled) setError(e.response?.data?.message || 'Failed');
      }
    }
    const t = setTimeout(run, 200);
    const i = setInterval(run, 4000);
    return () => {
      cancelled = true;
      clearTimeout(t);
      clearInterval(i);
    };
  }, [filter, search, dateFrom, dateTo, page]);

  async function review(id, status) {
    try {
      await adminFinanceApi.reviewWithdrawal(id, { status });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Review failed');
    }
  }

  return (
    <AdminListShell
      title={t('withdrawals.title')}
      description={t('withdrawals.desc')}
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
              placeholder={t('withdrawals.search')}
              className="w-full rounded-md border border-[#e5e7eb] bg-white py-1.5 pl-7 pr-2 text-[12px] outline-none focus:border-[var(--color-brand)]"
            />
          </div>
          <label className="flex items-center gap-1.5 text-[11px] font-semibold text-[#6b7280]">
            {t('common.from')}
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
            {t('common.to')}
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
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-black/10 bg-[#f8f9fb] px-2.5 py-2 text-[13px]"
          >
            <option value="">{t('dash.all')}</option>
            <option value="pending">{t('status.pending')}</option>
            <option value="approved">{t('status.approved')}</option>
            <option value="rejected">{t('status.rejected')}</option>
          </select>
        </>
      }
      alert={error && <div className="rounded-md bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c]">{error}</div>}
    >
      <AdminTable
        minWidth="900px"
        gridLines
        cards={
          rows.length === 0 ? (
            <p className="px-3 py-10 text-center text-sm text-[#9ca3af]">No withdrawal requests</p>
          ) : (
            rows.map((w) => (
              <article key={w.id} className="rounded-xl border border-[#eef0f3] bg-[#fafbfc] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <UserCell row={w} />
                  </div>
                  <StatusChip status={w.status} />
                </div>
                <p className="font-amount mt-2 text-[20px] font-extrabold text-[var(--color-brand)]">{formatKs(w.amount)}</p>
                <p className="text-[11px] text-[#9ca3af]">Net {formatKs(w.net_amount)}</p>
                <BankPayout bank={w} />
                <p className="mt-1 text-[11px] text-[#9ca3af]">
                  {w.created_at ? new Date(w.created_at).toLocaleString() : '—'}
                </p>
                {w.status === 'pending' && canReview ? (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => review(w.id, 'approved')}
                      className="h-11 rounded-lg bg-[var(--color-brand)] text-[13px] font-bold text-white"
                    >
                      {t('common.approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => review(w.id, 'rejected')}
                      className="h-11 rounded-lg bg-[#fde8e8] text-[13px] font-bold text-[#9b1c1c]"
                    >
                      {t('common.reject')}
                    </button>
                  </div>
                ) : null}
              </article>
            ))
          )
        }
      >
        <thead>
          <tr>
            <AdminTh>{t('users.uid')}</AdminTh>
            <AdminTh>{t('users.user')}</AdminTh>
            <AdminTh>{t('withdrawals.amount')}</AdminTh>
            <AdminTh>{t('withdrawals.bank')}</AdminTh>
            <AdminTh>{t('deposits.status')}</AdminTh>
            <AdminTh>{t('deposits.date')}</AdminTh>
            <AdminTh className="text-right">{t('common.actions')}</AdminTh>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr key={w.id} className="hover:bg-[#fafbfc]">
              <AdminTd nowrap>
                <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#111827]">
                  {displayUid(w)}
                </span>
              </AdminTd>
              <AdminTd>
                <UserCell row={w} />
              </AdminTd>
              <AdminTd nowrap>
                <p className="font-extrabold tabular-nums text-[var(--color-brand)]">{formatKs(w.amount)}</p>
                <p className="text-[10px] text-[#9ca3af]">Net {formatKs(w.net_amount)}</p>
              </AdminTd>
              <AdminTd>
                <BankPayout bank={w} />
              </AdminTd>
              <AdminTd nowrap>
                <StatusChip status={w.status} />
              </AdminTd>
              <AdminTd nowrap>
                <span className="text-[12px] text-[#9ca3af]">
                  {w.created_at ? new Date(w.created_at).toLocaleString() : '—'}
                </span>
              </AdminTd>
              <AdminTd className="text-right" nowrap>
                {w.status === 'pending' && canReview ? (
                  <div className="inline-flex gap-1">
                    <button
                      type="button"
                      onClick={() => review(w.id, 'approved')}
                      className="rounded-md bg-[var(--color-brand)] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {t('common.approve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => review(w.id, 'rejected')}
                      className="rounded-md bg-[#fde8e8] px-2.5 py-1 text-[11px] font-bold text-[#9b1c1c]"
                    >
                      {t('common.reject')}
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-[#9ca3af]">—</span>
                )}
              </AdminTd>
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-12 text-center text-sm text-[#9ca3af]">
                No withdrawal requests
              </td>
            </tr>
          )}
        </tbody>
      </AdminTable>
      <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
    </AdminListShell>
  );
}

function UserCell({ row }) {
  return (
    <>
      <p className="truncate text-[13px] font-semibold text-[#111827]">{row.customer_name || row.username || '—'}</p>
      {row.username && row.customer_name ? (
        <p className="truncate text-[11px] text-[#9ca3af]">@{row.username}</p>
      ) : null}
      {row.phone ? <p className="truncate text-[11px] text-[#9ca3af]">{row.phone}</p> : null}
    </>
  );
}

function BankPayout({ bank }) {
  const { t } = useAdminI18n();
  const number = String(bank.account_number || bank.account_number_masked || '').trim();
  const [copied, setCopied] = useState(false);

  async function copyNumber() {
    if (!number) return;
    try {
      await navigator.clipboard.writeText(number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      window.prompt(t('withdrawals.accountNo'), number);
    }
  }

  return (
    <div className="min-w-[180px] space-y-1">
      <BankField label={t('withdrawals.bankName')} value={bank.bank_name || '—'} />
      {bank.branch_name ? <BankField label={t('withdrawals.branch')} value={bank.branch_name} /> : null}
      <BankField label={t('withdrawals.holder')} value={bank.account_holder || '—'} />
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">{t('withdrawals.accountNo')}</p>
        <p className="mt-0.5 flex items-center gap-1 font-mono text-[13px] font-extrabold tracking-wide text-[#111827]">
          <span>{number || '—'}</span>
          {number ? (
            <button
              type="button"
              onClick={copyNumber}
              className="rounded p-0.5 text-[#9ca3af] hover:bg-[#f3f4f6] hover:text-[#111827]"
              title={t('withdrawals.accountNo')}
            >
              <Copy size={12} />
            </button>
          ) : null}
          {copied ? <span className="text-[10px] font-semibold text-[#0f6b3c]">{t('withdrawals.copied')}</span> : null}
        </p>
      </div>
    </div>
  );
}

function BankField({ label, value }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">{label}</p>
      <p className="text-[12px] font-semibold text-[#111827]">{value}</p>
    </div>
  );
}

function StatusChip({ status }) {
  const map = {
    pending: 'bg-[#fff4e5] text-[#9a5b00]',
    approved: 'bg-[#e5f7ed] text-[#0f6b3c]',
    rejected: 'bg-[#fde8e8] text-[#9b1c1c]',
  };
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold capitalize ${map[status] || 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}
