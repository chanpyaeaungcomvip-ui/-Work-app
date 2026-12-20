import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { customerApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import ProductImage from '../../components/ProductImage';
import { ListSkeleton } from '../../components/PageLoader';

const tabs = [
  { key: '', labelKey: 'records.all' },
  { key: 'in_progress', labelKey: 'records.pending' },
  { key: 'completed', labelKey: 'records.completed' },
];

function statusLabel(status, t) {
  if (status === 'in_progress' || status === 'pending') return t('records.pending');
  if (status === 'completed') return t('records.completed');
  if (status === 'cancelled') return t('records.cancelled');
  return status;
}

export default function TaskHistoryPage() {
  const { t } = useI18n();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    customerApi
      .taskHistory({ status })
      .then((res) => setRows(res.data.data))
      .catch((e) => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setLoading(false));
  }, [status]);

  return (
    <div className="animate-fade-up space-y-3">
      <div className="flex gap-2 rounded-full bg-white p-1 shadow-sm">
        {tabs.map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => setStatus(tab.key)}
            className={`flex-1 rounded-full py-2 text-[13px] font-bold transition ${
              status === tab.key ? 'bg-[var(--color-brand)] text-white shadow' : 'text-[#6b7280]'
            }`}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}
      {loading && <ListSkeleton rows={5} />}

      {!loading && rows.length === 0 && (
        <div className="rounded-2xl bg-white px-4 py-12 text-center text-sm text-[#9ca3af] shadow-sm">
          {t('records.empty')}
        </div>
      )}

      <div className="space-y-3">
        {!loading && rows.map((row) => (
          <article key={row.id} className="rounded-2xl bg-white p-3 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-[11px] text-[#9ca3af]">
                {new Date(row.completed_at || row.created_at).toLocaleString()}
              </p>
              <span
                className={`rounded-md px-2.5 py-1 text-[11px] font-bold ${
                  row.status === 'completed'
                    ? 'bg-[var(--color-brand)] text-white'
                    : row.status === 'cancelled'
                      ? 'bg-[#fee2e2] text-[#b91c1c]'
                      : 'bg-[#fff7ed] text-[#c2410c]'
                }`}
              >
                {statusLabel(row.status, t)}
              </span>
            </div>

            <div className="flex gap-3">
              <ProductImage
                src={row.product_image}
                alt={row.product_name || row.title || ''}
                className="h-16 w-16 rounded-xl"
                imgClassName="h-16 w-16 object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold text-[#111827]">
                  {row.title || row.order_code || 'Order Task'}
                </p>
                <div className="mt-1 flex gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      size={12}
                      fill={row.status === 'completed' ? 'currentColor' : 'none'}
                      className={row.status === 'completed' ? 'text-[#f59e0b]' : 'text-[#d1d5db]'}
                    />
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-[#9ca3af]">{row.order_code || `ORD-${row.order_id || row.id}`}</p>
              </div>
            </div>

            <div className="mt-3 flex items-end justify-between border-t border-[#f3f4f6] pt-3">
              <div>
                <p className="text-[11px] text-[#9ca3af]">{t('records.total')}</p>
                <p className="text-[15px] font-extrabold text-[#111827]">
                  {formatKs(row.base_amount || 0)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#9ca3af]">{t('records.commission')}</p>
                <p className="text-[15px] font-extrabold text-[var(--color-brand)]">
                  {formatKs(row.commission_amount || 0)}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
