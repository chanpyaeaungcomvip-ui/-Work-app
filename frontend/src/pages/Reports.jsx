import { useEffect, useState } from 'react';
import { dashboardApi } from '../services/api';

export default function Reports() {
  const [period, setPeriod] = useState('daily');
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboardApi
      .reports({ period })
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load reports'));
  }, [period]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Reports</h1>
          <p className="mt-1 text-sm text-[#0f1c1a]/55">Daily and monthly order / task summary</p>
        </div>
        <div className="flex rounded-xl bg-white/80 p-1 border border-[#0f1c1a]/8">
          {['daily', 'monthly'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize ${
                period === p ? 'bg-[#1f6f5b] text-white' : 'text-[#0f1c1a]/60'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}

      {!data && !error && <p className="text-[#0f1c1a]/55">Loading reports...</p>}

      {data && (
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-xl font-bold">Orders Summary</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[#0f1c1a]/55">
                  <tr>
                    <th className="py-2 font-medium">Period</th>
                    <th className="py-2 font-medium">Total</th>
                    <th className="py-2 font-medium">Completed</th>
                    <th className="py-2 font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {data.orders.map((row) => (
                    <tr key={row.period} className="border-t border-[#0f1c1a]/6">
                      <td className="py-2.5">{String(row.period).slice(0, 10)}</td>
                      <td className="py-2.5">{row.total}</td>
                      <td className="py-2.5">{row.completed}</td>
                      <td className="py-2.5">{Number(row.amount).toLocaleString()}</td>
                    </tr>
                  ))}
                  {data.orders.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-[#0f1c1a]/45">
                        No order data
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-5">
            <h2 className="font-display text-xl font-bold">Tasks Summary</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[#0f1c1a]/55">
                  <tr>
                    <th className="py-2 font-medium">Period</th>
                    <th className="py-2 font-medium">Total</th>
                    <th className="py-2 font-medium">Pending</th>
                    <th className="py-2 font-medium">Completed</th>
                  </tr>
                </thead>
                <tbody>
                  {data.tasks.map((row) => (
                    <tr key={row.period} className="border-t border-[#0f1c1a]/6">
                      <td className="py-2.5">{String(row.period).slice(0, 10)}</td>
                      <td className="py-2.5">{row.total}</td>
                      <td className="py-2.5">{row.pending}</td>
                      <td className="py-2.5">{row.completed}</td>
                    </tr>
                  ))}
                  {data.tasks.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-6 text-[#0f1c1a]/45">
                        No task data
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
