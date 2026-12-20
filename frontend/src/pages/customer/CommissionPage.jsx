import { useEffect, useState } from 'react';
import { customerApi } from '../../services/api';
import { formatKs, formatPercent } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import { ListSkeleton } from '../../components/PageLoader';

export default function CommissionPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    customerApi
      .commissions()
      .then((res) => setRows(res.data.data))
      .catch((e) => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{t('commission.title')}</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">{t('commission.sub')}</p>
      </div>
      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {loading && <ListSkeleton rows={4} />}
      <div className="space-y-2">
        {!loading && rows.map((r) => (
          <div key={r.id} className="glass-panel rounded-2xl px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold">{r.task_title || r.order_code || `Task #${r.task_id}`}</p>
                <p className="text-xs text-[#0f1c1a]/50">
                  Base {formatKs(r.base_amount)} × {formatPercent(r.commission_rate)}
                </p>
              </div>
              <p className="text-lg font-bold text-[#1f6f5b]">{formatKs(r.earned_amount)}</p>
            </div>
            <p className="mt-1 text-xs text-[#0f1c1a]/45">{new Date(r.created_at).toLocaleString()}</p>
          </div>
        ))}
        {!loading && rows.length === 0 && !error && (
          <p className="text-sm text-[#0f1c1a]/45">{t('commission.empty')}</p>
        )}
      </div>
    </div>
  );
}
