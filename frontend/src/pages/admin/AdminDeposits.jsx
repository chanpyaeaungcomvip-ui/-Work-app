import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { Search } from 'lucide-react';
import { adminFinanceApi } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { hasPerm } from '../../utils/staffPermissions';
import { formatKs } from '../../utils/money';
import { displayUid } from '../../utils/uid';
import Modal from '../../components/Modal';
import AdminListShell, { AdminTable, AdminTh, AdminTd, AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminDeposits() {
  const { user } = useAuth();
  const { t } = useAdminI18n();
  const canReview = hasPerm(user, 'deposits.review');
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;
  const [selected, setSelected] = useState(null);
  const [credited, setCredited] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [acceptAmt, setAcceptAmt] = useState({});

  async function load() {
    const params = { page, limit: pageSize };
    if (filter) params.status = filter;
    if (search.trim()) params.search = search.trim();
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    const res = await adminFinanceApi.deposits(params);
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
        const res = await adminFinanceApi.deposits(params);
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

  function openRow(d) {
    setSelected(d);
    setCredited(String(d.credited_amount || d.amount || ''));
    setNote(d.admin_note || '');
    setError('');
    setOk('');
  }

  async function review(status, row = selected) {
    if (!row) return;
    setSaving(true);
    setError('');
    try {
      await adminFinanceApi.reviewDeposit(row.id, {
        status,
        credited_amount:
          status === 'approved'
            ? Number(
                row === selected && selected
                  ? credited
                  : acceptAmt[row.id] != null && acceptAmt[row.id] !== ''
                    ? acceptAmt[row.id]
                    : row.amount
              )
            : undefined,
        admin_note: row === selected ? note : undefined,
      });
      setOk(status === 'approved' ? 'Deposit accepted' : 'Deposit rejected');
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Review failed');
    } finally {
      setSaving(false);
    }
  }

  async function saveNote() {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await adminFinanceApi.reviewDeposit(selected.id, { admin_note: note });
      setOk('Note saved');
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to save note');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <AdminListShell
        title={t('deposits.title')}
        description={t('deposits.desc')}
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
                placeholder={t('deposits.search')}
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
        alert={
          (error || ok) && (
            <div
              className={`rounded-md px-3 py-2 text-[12px] ${
                error ? 'bg-[#fde8e8] text-[#9b1c1c]' : 'bg-[#e5f7ed] text-[#0f6b3c]'
              }`}
            >
              {error || ok}
            </div>
          )
        }
      >
        <AdminTable
          minWidth="980px"
          gridLines
          cards={
            rows.length === 0 ? (
              <p className="px-3 py-10 text-center text-sm text-[#9ca3af]">No deposit requests</p>
            ) : (
              rows.map((d) => (
                <article key={d.id} className="rounded-xl border border-[#eef0f3] bg-[#fafbfc] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-[12px] font-extrabold tabular-nums text-[#111827]">
                        UID {displayUid(d)}
                      </p>
                      <p className="truncate font-bold text-[#111827]">{d.customer_name || d.username || '—'}</p>
                      <p className="text-[11px] text-[#9ca3af]">{d.email || '—'}</p>
                    </div>
                    <StatusChip status={d.status} />
                  </div>
                  <div className="mt-2 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">Requested</p>
                      <p className="font-amount text-[18px] font-extrabold text-[#111827]">{formatKs(d.amount)}</p>
                    </div>
                    <p className="text-[11px] text-[#9ca3af]">
                      {d.created_at ? new Date(d.created_at).toLocaleString() : '—'}
                    </p>
                  </div>
                  {d.status === 'pending' && canReview ? (
                    <div className="mt-3 space-y-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        inputMode="decimal"
                        value={acceptAmt[d.id] != null ? acceptAmt[d.id] : String(d.amount ?? '')}
                        onChange={(e) => setAcceptAmt((prev) => ({ ...prev, [d.id]: e.target.value }))}
                        className="h-11 w-full rounded-lg border border-[#e5e7eb] px-3 text-[15px] font-bold tabular-nums outline-none focus:border-[#0f766e]"
                        title="Accepted amount"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => review('approved', d)}
                          className="h-11 rounded-lg bg-[#0f766e] text-[13px] font-bold text-white disabled:opacity-60"
                        >
                          {t('common.accept')}
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => review('rejected', d)}
                          className="h-11 rounded-lg bg-[#fde8e8] text-[13px] font-bold text-[#9b1c1c] disabled:opacity-60"
                        >
                          {t('common.reject')}
                        </button>
                        <button
                          type="button"
                          onClick={() => openRow(d)}
                          className="h-11 rounded-lg bg-[#111827] text-[13px] font-bold text-white"
                        >
                          {t('common.detail')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openRow(d)}
                      className="mt-3 h-11 w-full rounded-lg bg-[#111827] text-[13px] font-bold text-white"
                    >
                      {t('common.open')}
                    </button>
                  )}
                </article>
              ))
            )
          }
        >
          <thead>
            <tr>
              <AdminTh>{t('users.uid')}</AdminTh>
              <AdminTh>{t('users.user')}</AdminTh>
              <AdminTh>{t('deposits.requested')}</AdminTh>
              <AdminTh>{t('deposits.accepted')}</AdminTh>
              <AdminTh>{t('deposits.receipt')}</AdminTh>
              <AdminTh>{t('deposits.status')}</AdminTh>
              <AdminTh>{t('deposits.date')}</AdminTh>
              <AdminTh className="text-right">{t('common.actions')}</AdminTh>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => (
              <tr key={d.id} className="hover:bg-[#fafbfc]">
                <AdminTd nowrap>
                  <span className="font-mono text-[13px] font-extrabold tabular-nums text-[#111827]">
                    {displayUid(d)}
                  </span>
                </AdminTd>
                <AdminTd>
                  <p className="font-bold text-[#111827]">{d.customer_name || d.username || '—'}</p>
                  <p className="text-[11px] text-[#9ca3af]">{d.email || '—'}</p>
                </AdminTd>
                <AdminTd nowrap>
                  <span className="font-extrabold tabular-nums text-[#111827]">{formatKs(d.amount)}</span>
                </AdminTd>
                <AdminTd nowrap>
                  {d.status === 'approved' && d.credited_amount != null ? (
                    <span className="font-extrabold tabular-nums text-[#0f6b3c]">{formatKs(d.credited_amount)}</span>
                  ) : (
                    <span className="text-[12px] text-[#9ca3af]">—</span>
                  )}
                </AdminTd>
                <AdminTd nowrap>
                  {d.receipt_url ? (
                    <button
                      type="button"
                      onClick={() => openRow(d)}
                      className="text-[12px] font-bold text-[#2563eb] hover:underline"
                    >
                      {t('common.view')}
                    </button>
                  ) : (
                    <span className="text-[12px] text-[#9ca3af]">None</span>
                  )}
                </AdminTd>
                <AdminTd nowrap>
                  <StatusChip status={d.status} />
                  {d.admin_note && (
                    <p className="mt-0.5 max-w-[140px] truncate text-[10px] text-[#9ca3af]" title={d.admin_note}>
                      {d.admin_note}
                    </p>
                  )}
                </AdminTd>
                <AdminTd nowrap>
                  <span className="text-[12px] text-[#9ca3af]">
                    {d.created_at ? new Date(d.created_at).toLocaleString() : '—'}
                  </span>
                </AdminTd>
                <AdminTd className="text-right" nowrap>
                  {d.status === 'pending' && canReview ? (
                    <div className="inline-flex items-center gap-1">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={acceptAmt[d.id] != null ? acceptAmt[d.id] : String(d.amount ?? '')}
                        onChange={(e) =>
                          setAcceptAmt((prev) => ({ ...prev, [d.id]: e.target.value }))
                        }
                        className="w-[96px] rounded-md border border-[#e5e7eb] px-1.5 py-1 text-right text-[11px] font-bold tabular-nums outline-none focus:border-[#0f766e]"
                        title="Accepted amount"
                      />
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => review('approved', d)}
                        className="rounded-md bg-[#0f766e] px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-60"
                      >
                        {t('common.accept')}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => review('rejected', d)}
                        className="rounded-md bg-[#fde8e8] px-2.5 py-1 text-[11px] font-bold text-[#9b1c1c] disabled:opacity-60"
                      >
                        {t('common.reject')}
                      </button>
                      <button
                        type="button"
                        onClick={() => openRow(d)}
                        className="rounded-md bg-[#111827] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        {t('common.detail')}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openRow(d)}
                      className="rounded-md bg-[#111827] px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {t('common.open')}
                    </button>
                  )}
                </AdminTd>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center text-sm text-[#9ca3af]">
                  No deposit requests
                </td>
              </tr>
            )}
          </tbody>
        </AdminTable>
        <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
      </AdminListShell>

      <Modal
        open={!!selected}
        wide
        title={selected?.status === 'pending' ? t('deposits.review') : t('deposits.detail')}
        subtitle={
          selected
            ? `${selected.customer_name || selected.username} · UID ${displayUid(selected)}`
            : ''
        }
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <ReceiptView url={selected.receipt_url} />

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#f8f9fb] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">
                  Requested amount
                </p>
                <p className="mt-0.5 text-[16px] font-extrabold tabular-nums text-[#111827]">
                  {formatKs(selected.amount)}
                </p>
              </div>
              <div className="rounded-xl bg-[#f8f9fb] px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9ca3af]">
                  Accepted amount
                </p>
                {selected.status === 'pending' && canReview ? (
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={credited}
                    onChange={(e) => setCredited(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#e5e7eb] bg-white px-2 py-1.5 text-[15px] font-extrabold tabular-nums outline-none focus:border-[var(--color-brand)]"
                  />
                ) : (
                  <p className="mt-0.5 text-[16px] font-extrabold tabular-nums text-[#0f6b3c]">
                    {selected.credited_amount != null ? formatKs(selected.credited_amount) : '—'}
                  </p>
                )}
              </div>
            </div>

            <p className="text-[12px] text-[#6b7280]">
              Method: <span className="font-semibold text-[#111827]">{selected.payment_method || '—'}</span>
              {selected.transaction_reference ? ` · ${selected.transaction_reference}` : ''}
            </p>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-bold text-[#111827]">Admin note</span>
              <textarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Received 98 USD after fee"
                className="w-full rounded-xl border border-[#e5e7eb] px-3 py-2 text-[13px] outline-none focus:border-[var(--color-brand)]"
                disabled={!canReview && selected.status === 'pending'}
              />
            </label>

            {selected.status === 'pending' && canReview ? (
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => review('rejected')}
                  className="rounded-lg bg-[#fde8e8] px-4 py-2 text-[13px] font-bold text-[#9b1c1c] disabled:opacity-60"
                >
                  {t('common.reject')}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => review('approved')}
                  className="rounded-lg bg-[var(--color-brand)] px-4 py-2 text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {saving ? t('common.saving') : t('common.accept')}
                </button>
              </div>
            ) : canReview ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveNote}
                  className="rounded-lg bg-[#111827] px-4 py-2 text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {saving ? t('common.saving') : t('deposits.saveNote')}
                </button>
              </div>
            ) : null}
          </div>
        )}
      </Modal>
    </>
  );
}

function ReceiptView({ url }) {
  if (!url) {
    return (
      <div className="rounded-xl border border-dashed border-[#e5e7eb] px-4 py-10 text-center text-sm text-[#9ca3af]">
        No receipt uploaded
      </div>
    );
  }
  const isPdf =
    url.toLowerCase().endsWith('.pdf') || url.startsWith('data:application/pdf');
  if (isPdf) {
    return (
      <div className="space-y-2">
        <iframe title="Receipt PDF" src={url} className="h-80 w-full rounded-xl border border-[#e5e7eb]" />
        <a href={url} target="_blank" rel="noreferrer" className="text-[12px] font-bold text-[#2563eb]">
          Open PDF
        </a>
      </div>
    );
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="block">
      <img
        src={url}
        alt="Deposit receipt"
        className="max-h-[380px] w-full rounded-xl border border-[#e5e7eb] bg-[#f8f9fb] object-contain"
      />
    </a>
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
