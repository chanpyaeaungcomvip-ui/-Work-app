import { useEffect, useRef, useState } from 'react';
import { usePageParam } from '../../hooks/usePageParam';
import { MessageCircle, SendHorizonal, ImagePlus, X, Search, ArrowLeft, Trash2, Plus } from 'lucide-react';
import { adminOpsApi } from '../../services/api';
import { AdminPager } from '../../components/admin/AdminListShell';
import { useAdminI18n } from '../../context/AdminI18nContext';

const QUICK_KEY = 'ts_admin_chat_quick_replies';
const DEFAULT_QUICK = [
  'Hello, how can I help you?',
  'Please wait a moment.',
  'Please send your payment screenshot.',
  'Your deposit is under review.',
  'Your deposit was approved.',
  'Your deposit was rejected. Please check and send again.',
  'Please complete today’s Order Tasks first.',
  'Please finish the extra VIP round before withdrawing.',
  'Your withdrawal is being processed.',
  'Your withdrawal was approved.',
  'Minimum withdrawal is 8 USD.',
  'Please link a verified bank account first.',
  'Lucky Gift: please deposit the full amount, then submit.',
  'Please enter your transaction password.',
  'Thank you.',
  'မင်္ဂလာပါ၊ ဘာကူညီပေးရမလဲ။',
  'ခဏလေး စောင့်ပေးပါ။',
  'ငွေလွှဲ ပြေစာ ပို့ပေးပါ။',
  'သင့်ငွေသွင်းကို စစ်နေပါသည်။',
  'ငွေသွင်း အတည်ပြုပြီးပါပြီ။',
  'ငွေသွင်း ငြင်းလိုက်ပါသည်။ ပြန်စစ်ပြီး ပို့ပါ။',
  'ယနေ့ Order Task ပြည့်အောင် အရင်လုပ်ပါ။',
  'VIP အပိုအကြိမ် ပြည့်မှ ငွေထုတ်နိုင်ပါသည်။',
  'သင့်ငွေထုတ်ကို လုပ်ဆောင်နေပါသည်။',
  'ငွေထုတ် အတည်ပြုပြီးပါပြီ။',
  'အနည်းဆုံး ငွေထုတ် 8 USD ဖြစ်ပါသည်။',
  'အတည်ပြုပြီး ဘဏ်အကောင့် အရင်ချိတ်ပါ။',
  'Lucky Gift အတွက် သတ်မှတ်ပမာဏ အပြည့်သွင်းပြီးမှ တင်ပါ။',
  'Transaction password ထည့်ပေးပါ။',
  'ကျေးဇူးတင်ပါတယ်။',
];

function loadQuickReplies() {
  let saved = [];
  try {
    const raw = JSON.parse(localStorage.getItem(QUICK_KEY) || 'null');
    if (Array.isArray(raw) && raw.every((s) => typeof s === 'string')) {
      saved = raw.map((s) => s.trim()).filter(Boolean);
    }
  } catch {
    saved = [];
  }
  const have = new Set(saved.map((s) => s.toLowerCase()));
  const merged = [...saved];
  for (const phrase of DEFAULT_QUICK) {
    if (!have.has(phrase.toLowerCase())) {
      merged.push(phrase);
      have.add(phrase.toLowerCase());
    }
  }
  return merged.slice(0, 80);
}

function saveQuickReplies(list) {
  localStorage.setItem(QUICK_KEY, JSON.stringify(list.slice(0, 80)));
}

function initials(name) {
  const s = String(name || '?').trim();
  return (s.charAt(0) || '?').toUpperCase();
}

function timeLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function AdminLiveChat() {
  const { t } = useAdminI18n();
  const [threads, setThreads] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [thread, setThread] = useState(null);
  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [error, setError] = useState('');
  const [previewSrc, setPreviewSrc] = useState(null);
  const [query, setQuery] = useState('');
  const [threadPage, setThreadPage] = usePageParam();
  const [threadTotal, setThreadTotal] = useState(0);
  const [view, setView] = useState('open');
  const threadLimit = 30;
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [quickReplies, setQuickReplies] = useState(loadQuickReplies);
  const fileRef = useRef(null);
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const textRef = useRef(null);

  async function loadThreads() {
    const res = await adminOpsApi.chatThreads({
      page: threadPage,
      limit: threadLimit,
      search: query.trim() || undefined,
      view,
    });
    setThreads(res.data.data || []);
    setThreadTotal(res.data.total || 0);
  }

  async function openThread(id) {
    setActiveId(id);
    setMobileShowChat(true);
    const res = await adminOpsApi.chatThread(id);
    setThread(res.data.thread);
    setMessages(res.data.data || []);
  }

  useEffect(() => {
    loadThreads().catch((e) => setError(e.response?.data?.message || 'Failed to load'));
    const id = setInterval(() => {
      loadThreads().catch(() => {});
      if (activeId) openThread(activeId).catch(() => {});
    }, 8000);
    return () => clearInterval(id);
  }, [activeId, threadPage, query, view]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, pendingImage]);

  const filtered = threads;

  function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => setPendingImage(String(reader.result || ''));
    reader.readAsDataURL(file);
  }

  async function send(e, bodyOverride) {
    e?.preventDefault?.();
    const body = (bodyOverride ?? text).trim();
    if (!activeId || (!body && !pendingImage)) return;
    setError('');
    try {
      await adminOpsApi.chatReply(activeId, {
        body: body || null,
        image_url: pendingImage || null,
      });
      setText('');
      setPendingImage(null);
      await openThread(activeId);
      await loadThreads();
    } catch (err) {
      setError(err.response?.data?.message || 'Reply failed');
    }
  }

  function insertQuick(phrase) {
    setText((prev) => {
      const cur = String(prev || '');
      if (!cur.trim()) return phrase;
      const sep = cur.endsWith(' ') || cur.endsWith('\n') ? '' : ' ';
      return `${cur}${sep}${phrase}`;
    });
    requestAnimationFrame(() => textRef.current?.focus());
  }

  function addQuickFromDraft() {
    const phrase = text.trim();
    if (phrase.length < 2) return;
    setQuickReplies((list) => {
      if (list.some((s) => s.toLowerCase() === phrase.toLowerCase())) return list;
      const next = [phrase, ...list].slice(0, 80);
      saveQuickReplies(next);
      return next;
    });
  }

  function removeQuick(phrase) {
    setQuickReplies((list) => {
      const next = list.filter((s) => s !== phrase);
      saveQuickReplies(next.length ? next : DEFAULT_QUICK);
      return next.length ? next : DEFAULT_QUICK;
    });
  }

  async function deleteMessage(messageId) {
    if (!activeId) return;
    setError('');
    try {
      await adminOpsApi.chatDeleteMessage(activeId, messageId);
      setConfirmDelete(null);
      await openThread(activeId);
      await loadThreads();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  }

  async function deleteThread() {
    if (!activeId) return;
    setError('');
    try {
      await adminOpsApi.chatDeleteThread(activeId);
      setConfirmDelete(null);
      setActiveId(null);
      setThread(null);
      setMessages([]);
      setMobileShowChat(false);
      await loadThreads();
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed');
    }
  }

  return (
    <div className="-mx-3 -my-4 flex h-[calc(100dvh-4.75rem-env(safe-area-inset-top))] flex-col sm:-mx-5 sm:-my-4 lg:-mx-6 lg:-my-5 lg:h-[calc(100dvh-4.25rem)]">
      {error && (
        <div className="mx-3 mt-2 shrink-0 rounded-lg bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c] sm:mx-5 lg:mx-6">
          {error}
        </div>
      )}

      <div className="mt-2 flex min-h-0 flex-1 overflow-hidden border-y border-[#e5e7eb] bg-white shadow-sm sm:mx-5 sm:mt-3 sm:rounded-2xl sm:border lg:mx-6">
        {/* Thread list */}
        <aside
          className={`flex w-full min-w-0 flex-col border-r border-[#e5e7eb] bg-[#fafafa] lg:w-[320px] lg:shrink-0 ${
            mobileShowChat ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="shrink-0 border-b border-[#e5e7eb] bg-white px-4 py-3">
            <div className="mb-2 flex items-center justify-between">
              <h1 className="text-base font-bold text-[#111827]">{t('chat.title')}</h1>
              <span className="rounded-full bg-[#fff1f0] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-brand)]">
                {view === 'closed'
                  ? `${threadTotal} closed`
                  : `${threads.reduce((n, t) => n + (t.unread_from_customer || 0), 0) || threads.length} ${
                      threads.some((t) => t.unread_from_customer > 0) ? 'unread' : 'threads'
                    }`}
              </span>
            </div>
            <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#f3f4f6] p-1">
              <button
                type="button"
                onClick={() => {
                  setView('open');
                  setThreadPage(1);
                  setActiveId(null);
                  setThread(null);
                  setMessages([]);
                }}
                className={`rounded-lg py-1.5 text-[12px] font-bold ${
                  view === 'open' ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6b7280]'
                }`}
              >
                {t('chat.open')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setView('closed');
                  setThreadPage(1);
                  setActiveId(null);
                  setThread(null);
                  setMessages([]);
                }}
                className={`rounded-lg py-1.5 text-[12px] font-bold ${
                  view === 'closed' ? 'bg-white text-[#111827] shadow-sm' : 'text-[#6b7280]'
                }`}
              >
                {t('chat.closed')}
              </button>
            </div>
            <div className="relative">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9ca3af]" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setThreadPage(1);
                }}
                placeholder="Search customer…"
                className="w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] py-2 pl-8 pr-3 text-[13px] outline-none focus:border-[var(--color-brand)]"
              />
            </div>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto">
            {filtered.length === 0 && (
              <div className="px-4 py-10 text-center text-[13px] text-[#9ca3af]">
                {view === 'closed' ? 'No closed chats in the last 3 days' : 'No chat threads yet'}
              </div>
            )}
            {filtered.map((t) => {
              const active = activeId === t.id;
              const unread = Number(t.unread_from_customer || 0);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openThread(t.id)}
                  className={`flex w-full items-start gap-3 border-b border-[#f3f4f6] px-4 py-3 text-left transition-colors ${
                    active ? 'bg-[#fff1f0]' : 'bg-white hover:bg-[#f9fafb]'
                  }`}
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand)] text-sm font-bold text-white">
                    {initials(t.customer_name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`truncate text-[13px] ${unread ? 'font-extrabold text-[#111827]' : 'font-semibold text-[#111827]'}`}>
                        {t.customer_name}
                        {t.customer_status === 'guest' && (
                          <span className="ml-1 rounded bg-[#fef3c7] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#92400e]">
                            Guest
                          </span>
                        )}
                        {t.status === 'closed' && (
                          <span className="ml-1 rounded bg-[#e5e7eb] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#4b5563]">
                            Closed
                          </span>
                        )}
                      </p>
                      <span className="shrink-0 text-[10px] text-[#9ca3af]">{timeLabel(t.last_message_at)}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-[#9ca3af]">{t.customer_email}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <p className={`min-w-0 flex-1 truncate text-[12px] ${unread ? 'font-semibold text-[#4b5563]' : 'text-[#9ca3af]'}`}>
                        {t.last_body || '—'}
                      </p>
                      {unread > 0 && (
                        <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand)] px-1.5 text-[10px] font-bold text-white">
                          {unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="shrink-0 bg-white">
            <AdminPager page={threadPage} total={threadTotal} limit={threadLimit} onPage={setThreadPage} />
          </div>
        </aside>

        <section
          className={`min-w-0 flex-1 flex-col bg-[#f3f4f6] ${mobileShowChat ? 'flex' : 'hidden lg:flex'}`}
        >
          {!activeId ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-[#9ca3af]">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
                <MessageCircle size={28} className="text-[#d1d5db]" />
              </div>
              <p className="text-sm font-medium">Select a customer thread</p>
              <p className="text-[12px]">Replies appear here</p>
            </div>
          ) : (
            <>
              <header className="flex shrink-0 items-center gap-3 border-b border-[#e5e7eb] bg-white px-3 py-3 sm:px-4">
                <button
                  type="button"
                  className="rounded-lg p-1.5 text-[#6b7280] hover:bg-[#f3f4f6] lg:hidden"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back"
                >
                  <ArrowLeft size={18} />
                </button>
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand)] text-sm font-bold text-white">
                  {initials(thread?.customer_name)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold text-[#111827]">{thread?.customer_name}</p>
                  <p className="truncate text-[11px] text-[#9ca3af]">{thread?.customer_email}</p>
                </div>
                {thread?.status !== 'closed' && (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete({ type: 'thread' })}
                    className="shrink-0 rounded-lg p-2 text-[#9ca3af] hover:bg-[#fde8e8] hover:text-[#9b1c1c]"
                    title="Close conversation"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </header>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5">
                {messages.length === 0 && (
                  <p className="py-8 text-center text-[13px] text-[#9ca3af]">No messages yet</p>
                )}
                {messages.map((m) => {
                  const mine = m.sender_role === 'admin' || m.sender_role === 'staff';
                  const seen = Boolean(m.read_at);
                  const closed = thread?.status === 'closed';
                  return (
                    <div key={m.id} className={`group flex items-end gap-1 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {!mine && !closed && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'message', id: m.id })}
                          className="mb-1 shrink-0 rounded-full p-1.5 text-[#9ca3af] opacity-70 hover:bg-white hover:text-[#9b1c1c] lg:opacity-0 lg:group-hover:opacity-100"
                          title="Delete message"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                      <div
                        className={`max-w-[min(85%,28rem)] overflow-hidden rounded-2xl text-[13px] shadow-sm ${
                          mine
                            ? 'rounded-br-md bg-[var(--color-brand)] text-white'
                            : 'rounded-bl-md border border-[#e5e7eb] bg-white text-[#111827]'
                        }`}
                      >
                        {m.image_url && (
                          <button
                            type="button"
                            onClick={() => setPreviewSrc(m.image_url)}
                            className="block w-full"
                          >
                            <img src={m.image_url} alt="" className="max-h-52 w-full object-cover" />
                          </button>
                        )}
                        {m.body && <p className="whitespace-pre-wrap px-3.5 py-2.5 leading-relaxed">{m.body}</p>}
                        <p className={`px-3.5 pb-2 text-[10px] ${mine ? 'text-white/70' : 'text-[#9ca3af]'}`}>
                          {mine ? 'You' : m.sender_name} · {timeLabel(m.created_at)}
                          {mine ? (seen ? ' · Seen' : ' · Sent') : ''}
                        </p>
                      </div>
                      {mine && !closed && (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete({ type: 'message', id: m.id })}
                          className="mb-1 shrink-0 rounded-full p-1.5 text-[#9ca3af] opacity-70 hover:bg-white hover:text-[#9b1c1c] lg:opacity-0 lg:group-hover:opacity-100"
                          title="Delete message"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              {thread?.status === 'closed' && (
                <div className="shrink-0 border-t border-[#e5e7eb] bg-[#f9fafb] px-4 py-3 text-[12px] text-[#6b7280]">
                  Closed chat. Available to review until{' '}
                  <span className="font-semibold text-[#111827]">
                    {thread.closed_at
                      ? new Date(new Date(thread.closed_at).getTime() + 3 * 24 * 60 * 60 * 1000).toLocaleString()
                      : '3 days after close'}
                  </span>
                  . Reply is disabled.
                </div>
              )}

              {thread?.status !== 'closed' && pendingImage && (
                <div className="flex shrink-0 items-center gap-2 border-t border-[#e5e7eb] bg-white px-3 py-2">
                  <img src={pendingImage} alt="" className="h-14 w-14 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => setPendingImage(null)}
                    className="rounded-full bg-[#f3f4f6] p-1.5 text-[#6b7280]"
                  >
                    <X size={14} />
                  </button>
                </div>
              )}

              {thread?.status !== 'closed' && (
              <div className="shrink-0 border-t border-[#e5e7eb] bg-white px-3 pt-2 sm:px-4">
                <div className="flex items-center gap-2">
                  <p className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-[#9ca3af]">Quick</p>
                  <button
                    type="button"
                    onClick={addQuickFromDraft}
                    disabled={text.trim().length < 2}
                    className="inline-flex items-center gap-0.5 rounded-full bg-[#fff1f0] px-2 py-0.5 text-[10px] font-bold text-[var(--color-brand)] disabled:opacity-40"
                    title="Save the text in the box as a quick reply"
                  >
                    <Plus size={11} /> {t('chat.saveQuick')}
                  </button>
                </div>
                <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-2">
                  {quickReplies.map((phrase) => (
                    <span key={phrase} className="inline-flex shrink-0 items-center rounded-full bg-[#f3f4f6]">
                      <button
                        type="button"
                        onClick={() => insertQuick(phrase)}
                        onDoubleClick={() => send(null, phrase)}
                        className="max-w-[220px] truncate px-2.5 py-1 text-left text-[11px] font-semibold text-[#374151] hover:text-[var(--color-brand)]"
                        title={`${phrase}\nClick to insert · Double-click to send`}
                      >
                        {phrase}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeQuick(phrase)}
                        className="pr-1.5 text-[#9ca3af] hover:text-[#9b1c1c]"
                        title="Remove"
                        aria-label={`Remove ${phrase}`}
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
              )}

              {thread?.status !== 'closed' && (
              <form
                onSubmit={send}
                className="flex shrink-0 items-end gap-2 border-t border-[#e5e7eb] bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
              >
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="mb-0.5 shrink-0 rounded-xl bg-[#fff1f0] p-2.5 text-[var(--color-brand)] hover:bg-[#ffe4e0]"
                  title="Attach image"
                >
                  <ImagePlus size={18} />
                </button>
                <textarea
                  ref={textRef}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      send(e);
                    }
                  }}
                  rows={1}
                  placeholder="Type a reply… (Enter to send)"
                  className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3.5 py-2.5 text-[13px] outline-none focus:border-[var(--color-brand)]"
                />
                <button
                  type="submit"
                  disabled={!text.trim() && !pendingImage}
                  className="mb-0.5 shrink-0 rounded-xl bg-[var(--color-brand)] p-2.5 text-white disabled:opacity-40"
                  aria-label="Send"
                >
                  <SendHorizonal size={18} />
                </button>
              </form>
              )}
            </>
          )}
        </section>
      </div>

      {previewSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setPreviewSrc(null)}
        >
          <img src={previewSrc} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <p className="text-[15px] font-bold text-[#111827]">
              {confirmDelete.type === 'thread' ? 'Close this chat?' : 'Delete this message?'}
            </p>
            <p className="mt-1 text-[13px] text-[#6b7280]">
              {confirmDelete.type === 'thread'
                ? 'It moves to Closed. You can review it for 3 days, then it is removed.'
                : 'This message will be removed for you and the customer.'}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-xl px-3 py-2 text-[13px] font-medium text-[#4b5563] hover:bg-[#f3f4f6]"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() =>
                  confirmDelete.type === 'thread' ? deleteThread() : deleteMessage(confirmDelete.id)
                }
                className="rounded-xl bg-[var(--color-brand)] px-3 py-2 text-[13px] font-semibold text-white"
              >
                {confirmDelete.type === 'thread' ? t('chat.closeChat') : t('chat.deleteMsg')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
