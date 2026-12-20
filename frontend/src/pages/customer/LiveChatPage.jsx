import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, SendHorizonal, Headset, ImagePlus, X, Check, CheckCheck } from 'lucide-react';
import { customerApi } from '../../services/api';
import { useBranding } from '../../context/BrandingContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../context/I18nContext';
import { assetUrl } from '../../utils/assetUrl';
import PageLoader, { PageSpinner } from '../../components/PageLoader';

const MAX_BYTES = 2 * 1024 * 1024;

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxW = 960;
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to read image'));
    };
    img.src = url;
  });
}

function timeLabel(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export default function LiveChatPage() {
  const { branding } = useBranding();
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const isGuest = Boolean(user?.is_guest);
  const bottomRef = useRef(null);
  const listRef = useRef(null);
  const fileRef = useRef(null);
  const lastIdRef = useRef(null);
  const [text, setText] = useState('');
  const [pendingImage, setPendingImage] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  function scrollToBottom(smooth = true) {
    requestAnimationFrame(() => {
      bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'end' });
    });
  }

  async function load({ silent } = {}) {
    const res = await customerApi.chatMessages();
    const next = res.data.data || [];
    const lastId = next[next.length - 1]?.id;
    const isNew = lastId && lastId !== lastIdRef.current;
    lastIdRef.current = lastId;
    setMessages(next);
    if (!silent || isNew) scrollToBottom(!silent);
  }

  useEffect(() => {
    load()
      .catch((e) => setError(e.response?.data?.message || 'Failed to load chat'))
      .finally(() => setLoading(false));
    const id = setInterval(() => load({ silent: true }).catch(() => {}), 6000);
    return () => clearInterval(id);
  }, []);

  async function onPickFile(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > MAX_BYTES) {
      setError('Image must be JPG/PNG under 2MB');
      return;
    }
    try {
      setPendingImage({ dataUrl: await compressImage(file), name: file.name });
      setError('');
    } catch {
      setError('Failed to load image');
    }
  }

  async function send(e) {
    e?.preventDefault?.();
    const body = text.trim();
    if ((!body && !pendingImage) || sending) return;
    setError('');
    setSending(true);
    try {
      await customerApi.chatSend({
        body: body || null,
        image_url: pendingImage?.dataUrl || null,
      });
      setText('');
      setPendingImage(null);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Send failed');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#efeae2]">
      <header className="flex shrink-0 items-center gap-2 bg-[var(--color-brand)] px-2 py-2.5 text-white shadow-md">
        <button
          type="button"
          onClick={() => {
            if (isGuest) {
              logout();
              navigate('/login', { replace: true });
              return;
            }
            navigate(-1);
          }}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15"
          aria-label="Back"
        >
          <ArrowLeft size={22} />
        </button>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20">
          <Headset size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[16px] font-extrabold leading-tight">Live Chat</p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-white/90">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
            {isGuest ? t('chat.guestHint') : t('chat.online')}
          </p>
        </div>
      </header>

      <div ref={listRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {loading && <PageLoader fill={false} label={t('common.loading')} />}
        {!loading && messages.length === 0 && (
          <div className="mx-auto max-w-[85%] rounded-2xl rounded-bl-md bg-white px-3.5 py-3 text-[14px] leading-relaxed text-[#374151] shadow-sm">
            {isGuest
              ? t('chat.guestHint')
              : `Hello! Welcome to ${branding.app_name} Live Chat. Send a message and our team will reply shortly.`}
          </div>
        )}
        {messages.map((msg) => {
          const mine = msg.sender_role === 'customer';
          const seen = Boolean(msg.read_at);
          return (
            <div key={msg.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] overflow-hidden rounded-2xl shadow-sm ${
                  mine ? 'rounded-br-sm bg-[var(--color-brand)] text-white' : 'rounded-bl-sm bg-white text-[#111827]'
                }`}
              >
                {msg.image_url && (
                  <button type="button" onClick={() => setPreviewSrc(assetUrl(msg.image_url))} className="block w-full text-left">
                    <img src={assetUrl(msg.image_url)} alt="Attachment" className="max-h-52 w-full object-cover" />
                  </button>
                )}
                {msg.body && (
                  <p className="whitespace-pre-wrap break-words px-3 py-2 text-[15px] leading-snug">{msg.body}</p>
                )}
                <p
                  className={`flex items-center justify-end gap-1 px-3 pb-1.5 text-[10px] ${
                    mine ? 'text-white/75' : 'text-[#9ca3af]'
                  }`}
                >
                  <span>{timeLabel(msg.created_at)}</span>
                  {mine && (
                    <span className="inline-flex items-center gap-0.5" title={seen ? 'Seen' : 'Sent'}>
                      {seen ? <CheckCheck size={13} /> : <Check size={13} />}
                      <span>{seen ? 'Seen' : 'Sent'}</span>
                    </span>
                  )}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {error && <div className="mx-3 mb-1 rounded-lg bg-[#fde8e8] px-3 py-2 text-[12px] text-[#9b1c1c]">{error}</div>}

      {pendingImage && (
        <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white p-2">
          <img src={pendingImage.dataUrl} alt="Preview" className="h-14 w-14 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-semibold">{pendingImage.name}</p>
            <p className="text-[11px] text-[#9ca3af]">Ready to send</p>
          </div>
          <button
            type="button"
            onClick={() => setPendingImage(null)}
            className="flex h-10 w-10 items-center justify-center rounded-full"
            aria-label="Remove"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {previewSrc && (
        <div className="absolute inset-0 z-[60] flex flex-col bg-black/92" role="dialog">
          <div className="flex justify-end px-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
            <button
              type="button"
              onClick={() => setPreviewSrc(null)}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white"
            >
              <X size={22} />
            </button>
          </div>
          <button
            type="button"
            className="flex flex-1 items-center justify-center px-3 pb-6"
            onClick={() => setPreviewSrc(null)}
          >
            <img
              src={previewSrc}
              alt="Full size"
              className="max-h-full max-w-full rounded-lg object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </button>
        </div>
      )}

      <form
        onSubmit={send}
        className="flex shrink-0 items-end gap-1.5 border-t border-black/5 bg-[#f0f2f5] px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onPickFile} />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--color-brand)]"
          aria-label="Upload image"
        >
          <ImagePlus size={22} />
        </button>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(e);
            }
          }}
          rows={1}
          enterKeyHint="send"
          placeholder="Message"
          className="customer-input max-h-28 min-h-[44px] flex-1 resize-none rounded-[22px] border-0 bg-white px-4 py-2.5 leading-snug text-[#111827] outline-none"
        />
        <button
          type="submit"
          disabled={sending || (!text.trim() && !pendingImage)}
          className="mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand)] text-white disabled:opacity-40"
          aria-label="Send"
        >
          {sending ? <PageSpinner light className="h-5 w-5 border-2" /> : <SendHorizonal size={18} />}
        </button>
      </form>
    </div>
  );
}
