import { useEffect, useState } from 'react';
import { notificationsApi } from '../services/api';
import { ListSkeleton } from '../components/PageLoader';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await notificationsApi.list();
    setItems(res.data.data);
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err.response?.data?.message || 'Failed to load notifications'))
      .finally(() => setLoading(false));
  }, []);

  async function markAll() {
    await notificationsApi.markAllRead();
    await load();
  }

  async function markOne(id) {
    await notificationsApi.markRead(id);
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[22px] font-bold">Notifications</h1>
          <p className="mt-0.5 text-[13px] text-[#0f1c1a]/55">Deposit, withdraw, gift and level alerts</p>
        </div>
        <button
          type="button"
          onClick={markAll}
          className="shrink-0 rounded-xl border border-[#0f1c1a]/12 px-3 py-2 text-[12px] font-semibold hover:bg-white"
        >
          Mark all
        </button>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {loading && <ListSkeleton rows={5} />}

      <div className="space-y-3">
        {!loading && items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => !item.is_read && markOne(item.id)}
            className={`glass-panel w-full rounded-2xl p-4 text-left ${item.is_read ? 'opacity-70' : ''}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{item.title}</p>
                <p className="mt-1 text-sm text-[#0f1c1a]/60">{item.message}</p>
              </div>
              {!item.is_read && <span className="mt-1 h-2.5 w-2.5 rounded-full bg-[#1f6f5b]" />}
            </div>
            <p className="mt-2 text-xs text-[#0f1c1a]/45">{new Date(item.created_at).toLocaleString()}</p>
          </button>
        ))}
        {!loading && items.length === 0 && (
          <p className="text-sm text-[#0f1c1a]/45">No notifications</p>
        )}
      </div>
    </div>
  );
}
