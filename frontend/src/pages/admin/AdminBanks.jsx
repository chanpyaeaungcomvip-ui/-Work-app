import { useEffect, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { adminFinanceApi } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

export default function AdminBanks() {
  const { t } = useAdminI18n();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [page, setPage] = usePageParam();
  const [total, setTotal] = useState(0);
  const pageSize = 20;

  async function load() {
    const res = await adminFinanceApi.banks({ page, limit: pageSize });
    setRows(res.data.data);
    setTotal(res.data.total || 0);
  }

  useEffect(() => {
    load().catch((e) => setError(e.response?.data?.message || 'Failed'));
  }, [page]);

  async function review(id, status) {
    try {
      await adminFinanceApi.reviewBank(id, { status });
      await load();
    } catch (e) {
      setError(e.response?.data?.message || 'Failed');
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold">{t('banks.title')}</h1>
      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      <div className="space-y-3">
        {rows.map((b) => (
          <div key={b.id} className="glass-panel rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold">{b.customer_name}</p>
                <p className="text-sm">{b.bank_name}{b.branch_name ? ` · ${b.branch_name}` : ''} · {b.account_holder}</p>
                <p className="font-mono text-sm font-bold tracking-wide text-[#111827]">
                  {b.account_number || b.account_number_masked || '—'}
                </p>
              </div>
              <StatusBadge status={b.status === 'verified' ? 'completed' : b.status === 'rejected' ? 'cancelled' : 'pending'} />
            </div>
            {b.status === 'pending' && (
              <div className="mt-3 flex gap-2">
                <button type="button" onClick={() => review(b.id, 'verified')} className="rounded-xl bg-[var(--color-brand)] px-3 py-2 text-xs font-bold text-white">
                  {t('common.verify')}
                </button>
                <button type="button" onClick={() => review(b.id, 'rejected')} className="rounded-xl bg-[#fde8e8] px-3 py-2 text-xs font-bold text-[#9b1c1c]">
                  {t('common.reject')}
                </button>
              </div>
            )}
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-[#9ca3af]">No bank accounts</p>}
        <AdminPager page={page} total={total} limit={pageSize} onPage={setPage} />
      </div>
    </div>
  );
}
