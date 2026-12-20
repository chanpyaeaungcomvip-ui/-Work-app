import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, Search, Send } from 'lucide-react';
import { notificationsApi, usersApi } from '../../services/api';
import { displayUid } from '../../utils/uid';
import AdminListShell, { AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';
import { usePageParam } from '../../hooks/usePageParam';

export default function AdminNotifications() {
  const { t } = useAdminI18n();
  const [params] = useSearchParams();
  const preselectId = params.get('user_id') || '';
  const preselectName = params.get('name') || '';

  const [audience, setAudience] = useState(preselectId ? 'one' : 'all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState(preselectName);
  const [picked, setPicked] = useState(
    preselectId ? { id: Number(preselectId), name: preselectName, username: preselectName } : null
  );
  const [matches, setMatches] = useState([]);
  const [sent, setSent] = useState([]);
  const [sentPage, setSentPage] = usePageParam('sent');
  const [sentTotal, setSentTotal] = useState(0);
  const sentLimit = 20;
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadSent(nextPage = sentPage) {
    const res = await notificationsApi.sent({ page: nextPage, limit: sentLimit });
    setSent(res.data.data || []);
    setSentTotal(res.data.total || 0);
    setSentPage(res.data.page || nextPage);
  }

  useEffect(() => {
    loadSent(sentPage).catch((e) => setError(e.response?.data?.message || 'Failed to load'));
  }, [sentPage]);

  useEffect(() => {
    if (audience !== 'one') return undefined;
    const q = search.trim();
    const t = setTimeout(() => {
      usersApi
        .list({ role: 'customer', search: q, limit: 12 })
        .then((res) => setMatches(res.data.data || []))
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(t);
  }, [search, audience]);

  const canSend = title.trim() && message.trim() && (audience === 'all' || picked?.id);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setOk('');
    if (!canSend) {
      setError(audience === 'all' ? 'Title and message are required' : 'Select a user, then add title and message');
      return;
    }
    setSaving(true);
    try {
      const res = await notificationsApi.send({
        audience,
        title: title.trim(),
        message: message.trim(),
        user_id: audience === 'one' ? picked.id : undefined,
      });
      setOk(res.data.message || 'Sent');
      setTitle('');
      setMessage('');
      await loadSent(1);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send');
    } finally {
      setSaving(false);
    }
  }

  const hint = useMemo(
    () =>
      audience === 'all'
        ? 'Sends to every customer you can manage'
        : picked
          ? `Will send only to ${picked.name || picked.username}`
          : 'Search and pick one customer',
    [audience, picked]
  );

  return (
    <AdminListShell
      title={t('notif.title')}
      description="Send to one user or everyone"
      alert={
        <>
          {error && <div className="rounded-lg bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}
          {ok && <div className="rounded-lg bg-[#e5f7ed] px-3 py-2 text-sm text-[#0f6b3c]">{ok}</div>}
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4 border-b border-[#e5e7eb] p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAudience('all')}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${
              audience === 'all' ? 'bg-[#152033] text-white' : 'bg-[#f3f4f6] text-[#374151]'
            }`}
          >
            All customers
          </button>
          <button
            type="button"
            onClick={() => setAudience('one')}
            className={`rounded-full px-3 py-1.5 text-[12px] font-bold ${
              audience === 'one' ? 'bg-[#152033] text-white' : 'bg-[#f3f4f6] text-[#374151]'
            }`}
          >
            One user
          </button>
        </div>
        <p className="text-[12px] text-[#6b7280]">{hint}</p>

        {audience === 'one' && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[#6b7280]">Find user</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPicked(null);
                }}
                placeholder="Name, username, phone, ID"
                className="w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[var(--color-brand)]"
              />
            </div>
            {picked && (
              <p className="mt-2 text-[12px] font-semibold text-[#0f6b3c]">
                Selected: {picked.name || picked.username} · UID {displayUid(picked)}
              </p>
            )}
            <div className="mt-2 max-h-48 overflow-y-auto rounded-xl border border-[#e5e7eb]">
              {matches.map((u) => (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => {
                    setPicked(u);
                    setSearch(u.username || u.name || '');
                  }}
                  className={`flex w-full items-center justify-between px-3 py-2 text-left text-[13px] hover:bg-[#f9fafb] ${
                    picked?.id === u.id ? 'bg-[#fff7f5]' : ''
                  }`}
                >
                  <span className="font-semibold text-[#111827]">{u.name || u.username}</span>
                  <span className="text-[11px] text-[#9ca3af]">
                    {u.username} · {displayUid(u)}
                  </span>
                </button>
              ))}
              {matches.length === 0 && (
                <p className="px-3 py-3 text-[12px] text-[#9ca3af]">No matching customers</p>
              )}
            </div>
          </div>
        )}

        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-[#6b7280]">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="Notification title"
            className="w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-sm outline-none focus:border-[var(--color-brand)]"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-[#6b7280]">Message</span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={2000}
            rows={4}
            placeholder="Write the message users will see"
            className="w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-2.5 text-sm outline-none focus:border-[var(--color-brand)]"
          />
        </label>
        <button
          type="submit"
          disabled={saving || !canSend}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-brand)] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          <Send size={15} />
          {saving ? t('common.sending') : audience === 'all' ? t('notif.sendAll') : t('notif.sendUser')}
        </button>
      </form>

      <div className="p-4">
        <p className="mb-3 flex items-center gap-2 text-[13px] font-bold text-[#111827]">
          <Bell size={15} /> Recent sends
        </p>
        <div className="space-y-2">
          {sent.map((row) => (
            <div key={`${row.sent_at}-${row.title}`} className="rounded-xl border border-[#e5e7eb] px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#111827]">{row.title}</p>
                <span className="shrink-0 text-[11px] font-bold text-[#6b7280]">
                  {row.sent_count > 1 ? `${row.sent_count} users` : row.sample_name || row.sample_username}
                </span>
              </div>
              <p className="mt-1 text-[13px] text-[#6b7280]">{row.message}</p>
              <p className="mt-1 text-[11px] text-[#9ca3af]">
                {row.sent_at ? new Date(row.sent_at).toLocaleString() : ''}
              </p>
            </div>
          ))}
          {sent.length === 0 && <p className="text-sm text-[#9ca3af]">No notifications sent yet</p>}
        </div>
        <AdminPager page={sentPage} total={sentTotal} limit={sentLimit} onPage={setSentPage} />
      </div>
    </AdminListShell>
  );
}
