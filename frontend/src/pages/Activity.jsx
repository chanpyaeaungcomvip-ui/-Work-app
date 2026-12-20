import { useEffect, useState } from 'react';
import { ordersApi } from '../services/api';
import StatusBadge from '../components/StatusBadge';

export default function Activity() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    ordersApi
      .history()
      .then((res) => setRows(res.data.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load activity'));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Activity History</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">Order status changes across the system</p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

      <div className="glass-panel overflow-x-auto rounded-2xl">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-[#0f1c1a]/8 text-[#0f1c1a]/55">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Order</th>
              <th className="px-4 py-3 font-medium">Change</th>
              <th className="px-4 py-3 font-medium">By</th>
              <th className="px-4 py-3 font-medium">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-[#0f1c1a]/5 last:border-0">
                <td className="px-4 py-3 whitespace-nowrap">{new Date(row.created_at).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <p className="font-semibold">{row.order_code}</p>
                  <p className="text-xs text-[#0f1c1a]/45">{row.title}</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {row.old_status && <StatusBadge status={row.old_status} />}
                    <span className="text-[#0f1c1a]/40">→</span>
                    <StatusBadge status={row.new_status} />
                  </div>
                </td>
                <td className="px-4 py-3">{row.changed_by_name || '—'}</td>
                <td className="px-4 py-3 text-[#0f1c1a]/60">{row.note || '—'}</td>
              </tr>
            ))}
            {rows.length === 0 && !error && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-[#0f1c1a]/45">
                  No activity yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
