import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Gift } from 'lucide-react';

const COLORS = ['var(--color-brand)', '#f59e0b', '#fbbf24', '#fde68a', '#fb7185', '#f472b6', '#34d399', '#38bdf8', '#ffffff'];

function piece(x, y, angle, speed, extra = {}) {
  const shapeRoll = Math.random();
  let shape = 'rect';
  if (shapeRoll > 0.82) shape = 'star';
  else if (shapeRoll > 0.62) shape = 'circle';
  else if (shapeRoll > 0.38) shape = 'ribbon';
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    rot: Math.random() * 360,
    vr: (Math.random() - 0.5) * 16,
    w: shape === 'ribbon' ? 3 + Math.random() * 3 : 6 + Math.random() * 7,
    h: shape === 'ribbon' ? 16 + Math.random() * 22 : 7 + Math.random() * 10,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    shape,
    flutter: Math.random() * Math.PI * 2,
    ...extra,
  };
}

function spawn(w, h) {
  const pieces = [];
  const cx = w / 2;
  const cy = h * 0.42;

  const cannon = (ox, oy, dir) => {
    for (let i = 0; i < 42; i += 1) {
      const angle = -Math.PI / 2 + dir * (0.25 + Math.random() * 1.05);
      const speed = 7 + Math.random() * 10;
      pieces.push(piece(ox, oy, angle, speed));
    }
  };
  cannon(w * 0.08, h * 0.18, 1);
  cannon(w * 0.92, h * 0.18, -1);

  for (let i = 0; i < 55; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3.5 + Math.random() * 8;
    pieces.push(piece(cx, cy, angle, speed, { vy: Math.sin(angle) * speed - 3 }));
  }
  return pieces;
}

function drawStar(ctx, r) {
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
}

export default function LuckyGiftBurst({
  active,
  label = 'Lucky Gift',
  subtitle = 'Congratulations',
  amount = '',
  onDone,
}) {
  const canvasRef = useRef(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!active) return undefined;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduce) return undefined;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const parent = canvas.parentElement;

    const size = () => {
      const r = parent?.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(r?.width || window.innerWidth));
      const h = Math.max(1, Math.floor(r?.height || window.innerHeight));
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    };

    let { w, h } = size();
    let pieces = spawn(w, h);
    let frame;
    const start = performance.now();
    const duration = 4200;
    let secondWave = false;

    function tick(now) {
      const elapsed = now - start;
      if (!secondWave && elapsed > 480) {
        secondWave = true;
        const extra = spawn(w, h).slice(0, 36);
        extra.forEach((p) => {
          p.vy -= 2;
        });
        pieces = pieces.concat(extra);
      }

      ctx.clearRect(0, 0, w, h);
      const fade = elapsed > duration - 700 ? Math.max(0, (duration - elapsed) / 700) : 1;

      pieces.forEach((p) => {
        p.flutter += 0.12;
        p.vy += p.shape === 'ribbon' ? 0.09 : 0.16;
        p.vx += Math.sin(p.flutter) * (p.shape === 'ribbon' ? 0.22 : 0.05);
        p.vx *= 0.994;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'star') {
          drawStar(ctx, p.w * 0.72);
        } else {
          const rr = 1.2;
          ctx.beginPath();
          ctx.roundRect?.(-p.w / 2, -p.h / 2, p.w, p.h, rr);
          if (ctx.roundRect) ctx.fill();
          else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      });
      ctx.globalAlpha = 1;

      if (elapsed < duration) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);

    const onResize = () => {
      const s = size();
      w = s.w;
      h = s.h;
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
    };
  }, [active]);

  if (!active) return null;
  const host = document.querySelector('.customer-shell') || document.body;

  return createPortal(
    <div className="lucky-burst-root absolute inset-0 z-[80] flex items-center justify-center px-5">
      <div className="absolute inset-0 bg-[#0f172a]/55 backdrop-blur-[3px]" />
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      <div className="lucky-burst-card relative z-[1] w-full max-w-[340px] overflow-hidden rounded-[28px] bg-white px-5 pb-5 pt-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.28)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#fbbf24]/25 blur-2xl" />
        <div className="pointer-events-none absolute -left-8 bottom-0 h-24 w-24 rounded-full bg-[var(--color-brand)]/15 blur-2xl" />
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#fbbf24] to-[var(--color-brand)] text-white shadow-lg shadow-[var(--color-brand)]/30">
          <Gift size={30} strokeWidth={2.2} />
        </div>
        <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.22em] text-[var(--color-brand)]">
          Congratulations
        </p>
        <h2 className="font-display mt-1 text-[26px] font-extrabold leading-tight text-[#111827]">{label}</h2>
        <p className="mt-2 text-[14px] font-semibold text-[#6b7280]">{subtitle}</p>
        {amount ? (
          <p className="mt-3 font-display text-[22px] font-extrabold text-[var(--color-brand)]">{amount}</p>
        ) : null}
        <button
          type="button"
          onClick={() => doneRef.current?.()}
          className="mt-5 w-full rounded-2xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white shadow-md shadow-[var(--color-brand)]/25"
        >
          Continue
        </button>
      </div>
    </div>,
    host
  );
}
