let heldUtterances = [];
let audioCtx = null;
let resumeTimer = null;
let speakGen = 0;

const PREFERRED = [
  /google uk english female/i,
  /microsoft zira/i,
  /microsoft aria/i,
  /microsoft jenny/i,
  /microsoft hazel/i,
  /microsoft susan/i,
  /samantha/i,
  /karen/i,
  /moira/i,
  /tessa/i,
  /salli/i,
  /joanna/i,
  /ivy/i,
  /amy/i,
  /emma/i,
  /sonia/i,
  /female/i,
  /google us english/i,
  /neural/i,
  /natural/i,
];
const FEMALE =
  /aria|jenny|zira|samantha|susan|hazel|karen|moira|tessa|victoria|salli|ivy|joanna|kendra|kimberly|amy|emma|sonia|natasha|linda|heera|eva|catherine|michelle|female|woman|girl/i;
const MALE =
  /david|mark|guy|ryan|andrew|brian|james|george|daniel|ravi|richard|thomas|fred|male|man|boy/i;

function scoreVoice(v) {
  const name = `${v.name || ''} ${v.voiceURI || ''}`;
  const lang = String(v.lang || '');
  let n = 0;
  if (/^en-US/i.test(lang)) n += 12;
  else if (/^en[-_]/i.test(lang)) n += 8;
  else if (/^en/i.test(lang)) n += 4;
  PREFERRED.forEach((re, i) => {
    if (re.test(name)) n += 50 - i;
  });
  if (FEMALE.test(name)) n += 28;
  if (MALE.test(name)) n -= 80;
  if (/online|natural|neural|premium/i.test(name)) n += 10;
  return n;
}

function pickEnglishVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  const english = voices.filter((v) => /^en/i.test(v.lang || '') || /english/i.test(v.name || ''));
  const pool = english.length ? english : voices;
  let best = null;
  let bestScore = -Infinity;
  for (const v of pool) {
    const s = scoreVoice(v);
    if (s > bestScore) {
      bestScore = s;
      best = v;
    }
  }
  if (best && !MALE.test(`${best.name} ${best.voiceURI}`)) return best;
  const female = pool.find((v) => FEMALE.test(`${v.name} ${v.voiceURI}`));
  return female || best || voices[0] || null;
}

function isFemaleVoice(voice) {
  if (!voice) return false;
  return FEMALE.test(`${voice.name || ''} ${voice.voiceURI || ''}`);
}

function ensureAudioCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

export function alertAudioReady() {
  return Boolean(audioCtx && audioCtx.state === 'running');
}

function tone(ctx, freq, when, dur) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(0.22, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

const FEMALE_CLIPS = {
  deposit: '/admin-voice/deposit.wav',
  withdrawal: '/admin-voice/withdrawal.wav',
  chat: '/admin-voice/chat.wav',
};
const clipAudio = {};

function clipFor(kind) {
  const url = FEMALE_CLIPS[kind] || FEMALE_CLIPS.deposit;
  if (!clipAudio[url]) {
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    clipAudio[url] = audio;
  }
  return clipAudio[url];
}

/** Prime the clips during a tap so Android allows them later. */
export function primeFemaleVoice(exceptKind) {
  Object.keys(FEMALE_CLIPS).forEach((kind) => {
    if (kind === exceptKind) return;
    const audio = clipFor(kind);
    audio.volume = 0.01;
    const started = audio.play();
    if (started && started.then) {
      started
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.volume = 1;
        })
        .catch(() => {
          audio.volume = 1;
        });
    }
  });
}

/** Microsoft Zira, the same female voice used on desktop. Played 3 times. */
export function playFemaleVoice(kind) {
  const audio = clipFor(kind);
  audio.volume = 1;
  let left = 3;
  audio.onended = () => {
    left -= 1;
    if (left <= 0) {
      audio.onended = null;
      return;
    }
    audio.currentTime = 0;
    audio.play().catch(() => {});
  };
  audio.currentTime = 0;
  const started = audio.play();
  if (started && started.catch) started.catch(() => playKindAlert(kind));
}

/** Short tones. Used only if the voice clip cannot start. */
export function playKindAlert(kind) {
  const ctx = ensureAudioCtx();
  if (!ctx) return;
  const play = () => {
    if (ctx.state === 'suspended') return;
    const notes = {
      deposit: [784, 988],
      withdrawal: [494, 370],
      chat: [660, 660, 880],
    }[kind] || [784];
    const t0 = ctx.currentTime + 0.03;
    for (let round = 0; round < 3; round += 1) {
      const base = t0 + round * 1.05;
      notes.forEach((freq, i) => tone(ctx, freq, base + i * 0.18, 0.14));
    }
  };
  if (ctx.state === 'suspended') {
    ctx.resume().then(play).catch(() => {});
    return;
  }
  play();
}

export function playAlertBeep() {
  playKindAlert('deposit');
}

export function unlockEnglishVoice() {
  const ctx = ensureAudioCtx();
  if (ctx) {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    try {
      src.start(0);
    } catch {
      /* ignore */
    }
  }
  const synth = window.speechSynthesis;
  if (!synth) return;
  synth.getVoices();
  if (synth.paused) synth.resume();
  const warm = new SpeechSynthesisUtterance(' ');
  warm.volume = 0;
  warm.lang = 'en-US';
  const voice = pickEnglishVoice();
  if (voice) warm.voice = voice;
  heldUtterances.push(warm);
  try {
    synth.speak(warm);
  } catch {
    /* ignore */
  }
}

function keepSpeaking() {
  const synth = window.speechSynthesis;
  if (!synth) return;
  if (resumeTimer) clearInterval(resumeTimer);
  resumeTimer = setInterval(() => {
    if (!synth.speaking && !synth.pending) {
      clearInterval(resumeTimer);
      resumeTimer = null;
      return;
    }
    if (synth.paused) synth.resume();
  }, 200);
}

function speakOnce(text, gen) {
  return new Promise((resolve) => {
    const synth = window.speechSynthesis;
    if (!synth || gen !== speakGen) {
      resolve();
      return;
    }
    const utter = new SpeechSynthesisUtterance(String(text));
    const voice = pickEnglishVoice();
    utter.lang = voice?.lang || 'en-US';
    if (voice) utter.voice = voice;
    utter.rate = 0.92;
    utter.pitch = isFemaleVoice(voice) ? 1.18 : 1.48;
    utter.volume = 1;
    heldUtterances.push(utter);
    if (heldUtterances.length > 16) heldUtterances.shift();
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      heldUtterances = heldUtterances.filter((u) => u !== utter);
      resolve();
    };
    utter.onend = finish;
    utter.onerror = finish;
    setTimeout(finish, 4200);
    try {
      if (synth.paused) synth.resume();
      synth.speak(utter);
      keepSpeaking();
    } catch {
      finish();
    }
  });
}

export function speakEnglish(text, { times = 3 } = {}) {
  if (!text) return;
  const synth = window.speechSynthesis;
  if (!synth) return;

  const repeats = Math.max(1, Number(times) || 3);
  const gen = ++speakGen;

  const run = async () => {
    if (gen !== speakGen) return;
    const android = /Android/i.test(navigator.userAgent || '');
    if (!android) {
      try {
        synth.cancel();
      } catch {
        /* ignore */
      }
    }
    await new Promise((r) => setTimeout(r, 80));
    if (synth.paused) synth.resume();
    for (let i = 0; i < repeats; i += 1) {
      if (gen !== speakGen) return;
      await speakOnce(text, gen);
      if (i < repeats - 1) await new Promise((r) => setTimeout(r, 260));
    }
  };

  const voices = synth.getVoices();
  if (!voices.length) {
    const once = () => {
      synth.removeEventListener('voiceschanged', once);
      run();
    };
    synth.addEventListener('voiceschanged', once);
    synth.getVoices();
    setTimeout(run, 400);
    return;
  }
  run();
}

if (typeof window !== 'undefined' && window.speechSynthesis) {
  window.speechSynthesis.getVoices();
}
