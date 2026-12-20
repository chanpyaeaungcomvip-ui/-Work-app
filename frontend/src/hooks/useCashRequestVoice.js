import { useCallback, useEffect, useRef, useState } from 'react';
import { adminFinanceApi, adminOpsApi, notificationsApi } from '../services/api';
import { playFemaleVoice, primeFemaleVoice, speakEnglish, unlockEnglishVoice } from '../utils/speakEnglish';
import { apiBase } from '../utils/assetUrl';
import { readToken } from '../utils/session';

const SOUND_KEY = 'ts_admin_voice_on';

function maxId(rows) {
  return (rows || []).reduce((m, n) => Math.max(m, Number(n.id) || 0), 0);
}

function phraseFor(kind, name) {
  const who = String(name || '')
    .replace(/[^\p{L}\p{N} .'-]/gu, '')
    .trim()
    .slice(0, 24);
  if (kind === 'deposit') return 'New deposit request.';
  if (kind === 'withdrawal') return 'New withdrawal request.';
  if (kind === 'chat') {
    return who ? `New live chat message from ${who}.` : 'New live chat message.';
  }
  return '';
}

function parseSseChunk(chunk) {
  const lines = String(chunk || '')
    .replace(/\r/g, '')
    .split('\n');
  const event = (lines.find((l) => l.startsWith('event:')) || '').replace(/^event:\s*/i, '').trim();
  const data = (lines.find((l) => l.startsWith('data:')) || '').replace(/^data:\s*/i, '').trim();
  return { event, data };
}

function savedSoundOn() {
  try {
    return localStorage.getItem(SOUND_KEY) === '1';
  } catch {
    return false;
  }
}

export default function useCashRequestVoice(userId) {
  const [enabled, setEnabled] = useState(savedSoundOn);
  const lastNotifRef = useRef(0);
  const lastDepositRef = useRef(0);
  const lastWithdrawRef = useRef(0);
  const lastChatRef = useRef(0);
  const primedRef = useRef(false);
  const enabledRef = useRef(enabled);
  const lastSpeakRef = useRef({ deposit: 0, withdrawal: 0, chat: 0 });

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const speakKind = useCallback((kind, name) => {
    if (!enabledRef.current) return;
    const key = String(kind || '').toLowerCase().trim();
    const now = Date.now();
    if (now - (lastSpeakRef.current[key] || 0) < 8000) return;
    lastSpeakRef.current[key] = now;
    if (/Android/i.test(navigator.userAgent || '')) {
      playFemaleVoice(key);
      return;
    }
    const phrase = phraseFor(key, name);
    if (phrase) speakEnglish(phrase, { times: 3 });
  }, []);

  const enable = useCallback(() => {
    unlockEnglishVoice();
    localStorage.setItem(SOUND_KEY, '1');
    setEnabled(true);
    enabledRef.current = true;
    if (/Android/i.test(navigator.userAgent || '')) {
      primeFemaleVoice('deposit');
      playFemaleVoice('deposit');
      return;
    }
    speakEnglish('Sound is on. New deposit request.', { times: 3 });
  }, []);

  const disable = useCallback(() => {
    localStorage.setItem(SOUND_KEY, '0');
    setEnabled(false);
    enabledRef.current = false;
  }, []);

  const toggle = useCallback(() => {
    if (enabledRef.current) disable();
    else enable();
  }, [disable, enable]);

  useEffect(() => {
    if (!userId) return undefined;

    function onGesture() {
      if (!enabledRef.current) return;
      unlockEnglishVoice();
      if (/Android/i.test(navigator.userAgent || '')) primeFemaleVoice();
    }
    document.addEventListener('click', onGesture);
    document.addEventListener('keydown', onGesture);
    document.addEventListener('pointerdown', onGesture);

    let stopped = false;
    let pollTimer = 0;
    let retryTimer = 0;
    let abort = new AbortController();

    async function readSse() {
      const token = readToken('admin');
      if (!token) return;
      const base = apiBase();
      const url = `${base || ''}/api/admin/events`;
      const res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'text/event-stream',
        },
        cache: 'no-store',
        signal: abort.signal,
      });
      if (!res.ok || !res.body) throw new Error('events unavailable');
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (!stopped) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const chunks = buf.split('\n\n');
        buf = chunks.pop() || '';
        for (const chunk of chunks) {
          const { event, data } = parseSseChunk(chunk);
          if (event !== 'alert' || !data) continue;
          try {
            const payload = JSON.parse(data);
            speakKind(payload.kind, payload.name);
          } catch {
            /* ignore */
          }
        }
      }
    }

    function connectSse() {
      abort.abort();
      abort = new AbortController();
      readSse()
        .catch(() => {})
        .finally(() => {
          if (stopped) return;
          retryTimer = window.setTimeout(connectSse, 2000);
        });
    }

    async function tick() {
      try {
        const [notes, deps, wds, chats] = await Promise.all([
          notificationsApi.list('admin').catch(() => ({ data: { data: [] } })),
          adminFinanceApi.deposits({ status: 'pending' }).catch(() => ({ data: { data: [] } })),
          adminFinanceApi.withdrawals({ status: 'pending' }).catch(() => ({ data: { data: [] } })),
          adminOpsApi.chatThreads({ page: 1, limit: 50 }).catch(() => ({ data: { data: [] } })),
        ]);
        const notifRows = notes.data.data || [];
        const depRows = deps.data.data || [];
        const wdRows = wds.data.data || [];
        const chatRows = chats.data.data || [];
        const nMax = maxId(notifRows);
        const dMax = maxId(depRows);
        const wMax = maxId(wdRows);
        const cMax = chatRows.reduce(
          (m, t) => Math.max(m, Number(t.last_customer_message_id) || 0),
          0
        );

        if (!primedRef.current) {
          lastNotifRef.current = nMax;
          lastDepositRef.current = dMax;
          lastWithdrawRef.current = wMax;
          lastChatRef.current = cMax;
          primedRef.current = true;
          return;
        }

        const newNotes = notifRows.filter((n) => Number(n.id) > lastNotifRef.current);
        const newDep =
          dMax > lastDepositRef.current ||
          newNotes.some((n) => n.type === 'deposit' || n.related_type === 'deposit');
        const newWd =
          wMax > lastWithdrawRef.current ||
          newNotes.some((n) => n.type === 'withdrawal' || n.related_type === 'withdrawal');
        const newChats = chatRows.filter(
          (t) => Number(t.last_customer_message_id) > lastChatRef.current
        );

        lastNotifRef.current = Math.max(lastNotifRef.current, nMax);
        lastDepositRef.current = Math.max(lastDepositRef.current, dMax);
        lastWithdrawRef.current = Math.max(lastWithdrawRef.current, wMax);
        lastChatRef.current = Math.max(lastChatRef.current, cMax);

        if (newDep) speakKind('deposit');
        if (newWd) speakKind('withdrawal');
        if (newChats.length === 1) speakKind('chat', newChats[0].customer_name);
        else if (newChats.length > 1) speakKind('chat');
      } catch {
        /* ignore */
      }
    }

    connectSse();
    tick();
    pollTimer = window.setInterval(tick, 8000);

    return () => {
      stopped = true;
      abort.abort();
      clearInterval(pollTimer);
      clearTimeout(retryTimer);
      document.removeEventListener('click', onGesture);
      document.removeEventListener('keydown', onGesture);
      document.removeEventListener('pointerdown', onGesture);
    };
  }, [userId, speakKind]);

  return { enabled, toggle, enable, disable };
}
