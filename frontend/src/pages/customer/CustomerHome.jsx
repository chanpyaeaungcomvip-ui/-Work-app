import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays,
  ArrowUpFromLine,
  ArrowDownToLine,
  Headset,
  Ticket,
  Radio,
  CircleHelp,
  Building2,
  Star,
} from 'lucide-react';
import { catalogApi, customerApi } from '../../services/api';
import { formatKs, formatPercent } from '../../utils/money';
import MoneyText from '../../components/MoneyText';
import ProductImage from '../../components/ProductImage';
import { useBranding } from '../../context/BrandingContext';
import { useI18n } from '../../context/I18nContext';
import useMediaSrc from '../../hooks/useMediaSrc';
import { HomeSkeleton } from '../../components/PageLoader';
import { seedTaskCacheFromDashboard } from '../../utils/taskCache';

const actions = [
  { labelKey: 'home.bonus', icon: CalendarDays, to: '/app/tasks' },
  { labelKey: 'home.withdraw', icon: ArrowUpFromLine, to: '/app/withdraw' },
  { labelKey: 'home.deposit', icon: ArrowDownToLine, to: '/app/deposit' },
  { labelKey: 'home.service', icon: Headset, to: '/app/chat' },
  { labelKey: 'home.vip', icon: Ticket, to: '/app/level' },
  { labelKey: 'home.guide', icon: Radio, to: '/app/rules' },
  { labelKey: 'home.faq', icon: CircleHelp, to: '/app/rules' },
  { labelKey: 'home.company', icon: Building2, to: '/app/rules' },
];

const defaultBanners = [
  {
    id: 'welcome',
    title: 'Welcome Bonus',
    image_url: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=800&h=360&fit=crop',
    link_url: '/app/deposit',
  },
  {
    id: 'tasks',
    title: 'Daily Tasks',
    image_url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&h=360&fit=crop',
    link_url: '/app/tasks',
  },
  {
    id: 'vip',
    title: 'VIP Upgrade',
    image_url: 'https://images.unsplash.com/photo-1556740758-90de374c12ad?w=800&h=360&fit=crop',
    link_url: '/app/level',
  },
];

const demoProducts = [
  {
    title: 'Artisan Clay Mug',
    price: '15.99',
    sold: 13,
    rating: 4.5,
    img: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=200&h=200&fit=crop',
  },
  {
    title: 'Urban Travel Pack',
    price: '48.00',
    sold: 27,
    rating: 4.8,
    img: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=200&h=200&fit=crop',
  },
  {
    title: 'Wireless Earbuds',
    price: '29.50',
    sold: 84,
    rating: 4.6,
    img: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=200&h=200&fit=crop',
  },
  {
    title: 'Sports Cap',
    price: '12.00',
    sold: 41,
    rating: 4.3,
    img: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=200&h=200&fit=crop',
  },
  {
    title: 'Leather Wallet',
    price: '22.40',
    sold: 56,
    rating: 4.7,
    img: 'https://images.unsplash.com/photo-1627123424574-724758594e93?w=200&h=200&fit=crop',
  },
  {
    title: 'Desk Lamp',
    price: '34.90',
    sold: 19,
    rating: 4.4,
    img: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=200&h=200&fit=crop',
  },
];

function formatCompactK(n) {
  const v = Number(n) / 1000;
  return `${v.toFixed(3)}k`;
}

function useLivePlatformStats(userCompleted, dailyLimit) {
  const [online, setOnline] = useState(3611);
  const [orders, setOrders] = useState(6703);
  const [growth, setGrowth] = useState(65);
  const [chartPts, setChartPts] = useState([18, 22, 14, 26, 12, 28, 16, 24, 10, 20]);

  const completionPct = useMemo(() => {
    if (!dailyLimit) return 89;
    const personal = Math.round((Number(userCompleted || 0) / dailyLimit) * 100);
    return Math.min(99, Math.max(72, Math.round(89 * 0.85 + personal * 0.15)));
  }, [userCompleted, dailyLimit]);

  useEffect(() => {
    const id = setInterval(() => {
      setOnline((n) => Math.max(2800, n + Math.floor(Math.random() * 9) - 3));
      setOrders((n) => n + Math.floor(Math.random() * 5) + 1);
      setGrowth((g) => Math.min(99, Math.max(48, g + (Math.random() > 0.5 ? 1 : -1))));
      setChartPts((pts) => {
        const next = [...pts.slice(1), 8 + Math.floor(Math.random() * 22)];
        return next;
      });
    }, 2200);
    return () => clearInterval(id);
  }, []);

  return { online, orders, growth, completionPct, chartPts };
}

function ProductCard({ p }) {
  const [sold, setSold] = useState(p.sold);
  const [rating, setRating] = useState(p.rating);

  useEffect(() => {
    const id = setInterval(() => {
      if (Math.random() > 0.55) setSold((s) => Number(s || 0) + 1);
      if (Math.random() > 0.7) {
        setRating((r) => Math.min(5, Math.max(4, Number((Number(r || 4.5) + (Math.random() - 0.5) * 0.05).toFixed(1)))));
      }
    }, 3200 + Math.random() * 2000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-full w-[128px] shrink-0 flex-col rounded-2xl border border-[#e8e8e8] bg-white p-2">
      <ProductImage
        src={p.img}
        alt={p.title}
        className="h-[84px] w-full rounded-xl"
        imgClassName="h-[84px] w-full object-cover"
      />
      <p className="mt-2 text-[12px] font-bold leading-none text-[#111827]">USD {p.price}</p>
      <div className="mt-1 flex items-center gap-0.5 text-[#f59e0b]">
        <Star size={10} fill="currentColor" />
        <span className="text-[10px] font-semibold live-value">{rating}</span>
      </div>
      <p className="mt-1 line-clamp-1 text-[11px] font-medium text-[#6b7280]">{p.title}</p>
      <p className="mt-auto pt-1 text-[10px]">
        <span className="font-semibold text-[var(--color-brand)]">{sold}</span>
        <span className="text-[#9ca3af]"> sold</span>
      </p>
    </div>
  );
}

function HomeBanners({ banners }) {
  const [idx, setIdx] = useState(0);
  const current = banners?.[idx] || banners?.[0];
  const bannerSrc = useMediaSrc(current?.image_url);

  useEffect(() => {
    if (!banners?.length) return undefined;
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % banners.length);
    }, 4000);
    return () => clearInterval(id);
  }, [banners]);

  if (!banners?.length) return null;
  const inner = (
    <img
      src={bannerSrc}
      alt={current.title || 'Banner'}
      className="h-[120px] w-full rounded-2xl object-cover"
    />
  );

  return (
    <section className="space-y-2">
      {current.link_url ? (
        current.link_url.startsWith('/') ? (
          <Link to={current.link_url} className="block overflow-hidden rounded-2xl">
            {inner}
          </Link>
        ) : (
          <a href={current.link_url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl">
            {inner}
          </a>
        )
      ) : (
        <div className="overflow-hidden rounded-2xl">{inner}</div>
      )}
      {banners.length > 1 && (
        <div className="flex items-center justify-center gap-1.5">
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={`Banner ${i + 1}`}
              onClick={() => setIdx(i)}
              className={`h-1.5 rounded-full transition-all ${
                i === idx ? 'w-4 bg-[var(--color-brand)]' : 'w-1.5 bg-[#d1d5db]'
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function CustomerHome() {
  const { branding } = useBranding();
  const { t } = useI18n();
  const [data, setData] = useState(null);
  const [banners, setBanners] = useState([]);
  const [hotProducts, setHotProducts] = useState([]);
  const [error, setError] = useState('');
  const [liveToday, setLiveToday] = useState(0);

  // Refresh dashboard every 12s for live commission/balance
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [dash, ban, hot] = await Promise.all([
          customerApi.dashboard(),
          customerApi.banners().catch(() => ({ data: { data: [] } })),
          catalogApi.hot().catch(() => ({ data: { data: [] } })),
        ]);
        if (!alive) return;
        setData(dash.data);
        seedTaskCacheFromDashboard(dash.data);
        setLiveToday(Number(dash.data.today_commission || 0));
        const loadedBanners = ban.data?.data || [];
        setBanners(loadedBanners.length ? loadedBanners : defaultBanners);
        setHotProducts(hot.data?.data || []);
        setError('');
      } catch (err) {
        if (alive) setError(err.response?.data?.message || 'Failed to load');
      }
    }
    load();
    const id = setInterval(load, 12000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);

  const baseRate = Number(data?.level?.current?.commission_rate || 0);
  const displayRate = baseRate;
  const tick = 0;

  useEffect(() => {
    if (!data) return;
    const id = setInterval(() => {
      setLiveToday(() => {
        const real = Number(data.today_commission || 0);
        const jitter = Math.round((Math.random() - 0.4) * 50);
        return Math.max(real, real + Math.max(0, jitter));
      });
    }, 2500);
    return () => clearInterval(id);
  }, [data]);

  const levelName = data?.level?.current?.name || 'Basic';
  const available = data?.wallet?.available_balance ?? 0;
  const frozen = data?.wallet?.frozen_balance ?? 0;
  const totalCommission = data?.wallet?.total_commission ?? 0;
  const completed = data?.tasks?.completed_count ?? 0;
  const limit = data?.tasks?.daily_limit ?? 30;
  const { online, orders, growth, completionPct, chartPts } = useLivePlatformStats(completed, limit);

  const chartPolyline = useMemo(() => {
    const w = 100;
    const h = 28;
    return chartPts
      .map((y, i) => {
        const x = (i / (chartPts.length - 1)) * w;
        return `${x},${h - Math.min(y, h - 2)}`;
      })
      .join(' ');
  }, [chartPts]);

  const chartArea = useMemo(() => {
    const w = 100;
    const h = 28;
    const line = chartPts
      .map((y, i) => {
        const x = (i / (chartPts.length - 1)) * w;
        return `${x},${h - Math.min(y, h - 2)}`;
      })
      .join(' ');
    return `0,${h} ${line} ${w},${h}`;
  }, [chartPts]);

  const liveRates = useMemo(() => {
    const configured = (data?.level?.levels || []).map((l) => ({
      label: l.name,
      rate: Number(l.commission_rate || 0),
    }));
    if (!configured.length) {
      return [{ label: 'Your Rate', rate: displayRate }];
    }
    return [...configured, { label: 'Your Rate', rate: Number(data?.level?.current?.commission_rate || displayRate) }];
  }, [data, displayRate]);

  if (!data && !error) {
    return <HomeSkeleton />;
  }

  const catalogCards = (hotProducts.length ? hotProducts : demoProducts).map((p, idx) => ({
    title: p.title || p.name,
    price: p.price != null ? Number(p.price).toFixed(2) : '8.00',
    sold: p.sold || 12 + (idx % 40),
    rating: p.rating || 4.5,
    img: p.img || p.image_url,
  }));
  const loopProducts = [...catalogCards, ...catalogCards];

  return (
    <div className="animate-fade-up space-y-4">
      {/* Announcement ticker — Home only */}
      <div className="-mx-3 -mt-3 ticker rounded-none bg-[var(--color-brand)] px-3 py-2 text-[12px] font-semibold text-white">
        <span className="ticker-track">
          {branding.app_name} · {t('home.ticker')} ·
        </span>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}

      {/* Live rates strip */}
      <div className="overflow-hidden rounded-xl bg-[#0f172a] px-2 py-2">
        <div className="marquee-track" style={{ animationDuration: '16s' }}>
          {[...liveRates, ...liveRates, ...liveRates].map((r, i) => (
            <span
              key={`${r.label}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white"
            >
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#4ade80]" />
              {r.label}
              <span className="text-[#fb923c] live-value">{formatPercent(r.rate)}</span>
              <span className="text-white/40">LIVE</span>
            </span>
          ))}
        </div>
      </div>

      {/* Balance card */}
      <section className="relative overflow-hidden rounded-2xl bg-[#0f172a] p-3.5 text-white">
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[var(--color-brand)]/20 blur-2xl" />
        <div className="relative">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] text-white/55">{t('wallet.available')}</p>
              <p className="mt-1.5 live-value">
                <MoneyText value={data ? available : null} size="md" />
              </p>
            </div>
            <Link
              to="/app/wallet"
              className="mt-1 shrink-0 rounded-full bg-[var(--color-brand)] px-3 py-1.5 text-[11px] font-semibold"
            >
              {t('wallet.title')}
            </Link>
          </div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold">
            <span className="live-dot h-2 w-2 shrink-0 rounded-full bg-[#4ade80]" />
            Live · {formatPercent(displayRate)}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/10 pt-3 text-center">
            <div className="rounded-xl bg-white/5 px-2 py-2">
              <p className="text-[10px] text-white/50">{t('wallet.frozen')}</p>
              <p className="mt-0.5 leading-tight">
                <MoneyText value={data ? frozen : null} size="sm" className="text-[#fbbf24]" />
              </p>
            </div>
            <div className="rounded-xl bg-white/5 px-2 py-2">
              <p className="text-[10px] text-white/50">Today's Tasks</p>
              <p className="mt-0.5 text-[12px] font-bold">
                {completed}/{limit}
              </p>
            </div>
            <div className="rounded-xl bg-white/5 px-2 py-2">
              <p className="text-[10px] text-white/50">{t('wallet.commission')}</p>
              <p className="mt-0.5 leading-tight live-value">
                <MoneyText value={data ? totalCommission : null} size="sm" />
              </p>
            </div>
            <div className="rounded-xl bg-white/5 px-2 py-2">
              <p className="text-[10px] text-white/50">Today Commission</p>
              <p key={tick} className="mt-0.5 leading-tight live-value">
                <MoneyText value={data ? liveToday : null} size="sm" className="text-[#fb923c]" />
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Action grid */}
      <section className="grid grid-cols-4 gap-1">
        {actions.map(({ labelKey, icon: Icon, to }) => (
          <Link key={labelKey} to={to} className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff1f0] text-[var(--color-brand)]">
              <Icon size={20} />
            </span>
            <span className="text-[11px] font-semibold leading-tight text-[#374151]">{t(labelKey)}</span>
          </Link>
        ))}
      </section>

      {/* Live stats + Hot Products */}
      <section className="grid h-[220px] grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] gap-2">
        <div className="flex h-full min-h-0 flex-col gap-2.5">
          <div className="flex flex-1 flex-col justify-center rounded-2xl border border-[#e5e7eb] bg-white px-3 py-2.5">
            <p className="text-[10px] leading-none text-[#9ca3af]">Online Users</p>
            <p className="mt-1.5 font-display text-[22px] font-extrabold leading-none tracking-tight text-[#1f2937] live-value">
              {formatCompactK(online)}
            </p>
            <p className="mt-2 text-[10px] leading-none">
              <span className="font-semibold text-[#16a34a]">+{growth}%</span>
              <span className="text-[#9ca3af]"> From Last Month</span>
            </p>
          </div>
          <div className="flex flex-1 flex-col rounded-2xl border border-[#e5e7eb] bg-white px-3 py-2.5">
            <p className="text-[10px] leading-none text-[#9ca3af]">Order Completion</p>
            <p className="mt-1.5 font-display text-[22px] font-extrabold leading-none tracking-tight text-[#1f2937] live-value">
              {formatCompactK(orders)}
            </p>
            <span className="mt-1.5 inline-flex w-fit items-center gap-0.5 rounded-full bg-[#111827] px-2 py-0.5 text-[9px] font-bold text-white">
              {completionPct}% ↑
            </span>
            <svg viewBox="0 0 100 28" className="mt-auto h-7 w-full" preserveAspectRatio="none">
              <defs>
                <linearGradient id="orderFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-brand)" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="var(--color-brand)" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <polygon fill="url(#orderFill)" points={chartArea} />
              <polyline
                fill="none"
                stroke="var(--color-brand)"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={chartPolyline}
              />
            </svg>
          </div>
        </div>

        <div className="flex h-full min-h-0 flex-col overflow-hidden">
          <div className="mb-2 flex shrink-0 items-center justify-between px-0.5">
            <p className="text-[12px] font-bold text-[#6b7280]">Hot Products</p>
            <span className="inline-flex items-center gap-1 text-[9px] font-bold text-[var(--color-brand)]">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-[var(--color-brand)]" />
              AUTO
            </span>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden">
            <div className="marquee-track h-full items-stretch gap-2" style={{ animationDuration: '26s' }}>
              {loopProducts.map((p, i) => (
                <ProductCard key={`${p.title}-${i}`} p={p} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* VIP */}
      <section>
        <h3 className="mb-2 text-[15px] font-extrabold text-[#111827]">{t('home.vip')}</h3>
        <Link
          to="/app/level"
          className="flex items-center justify-between rounded-2xl bg-[var(--color-brand)] px-4 py-3.5 text-white shadow-md shadow-[var(--color-brand)]/25"
        >
          <span className="font-bold">
            {levelName} · {formatPercent(data?.level?.current?.commission_rate || displayRate)}
          </span>
          <span className="text-sm font-semibold opacity-90">Enter &gt;</span>
        </Link>
        {data?.level?.levels?.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            {data.level.levels.map((lvl) => {
              const active = lvl.id === data?.level?.current?.id;
              return (
                <Link
                  key={lvl.id}
                  to="/app/level"
                  className={`rounded-xl border bg-white px-3 py-2 ${
                    active ? 'border-[var(--color-brand)] ring-1 ring-[var(--color-brand)]/30' : 'border-[#e5e7eb]'
                  }`}
                >
                  <p className="truncate text-[11px] font-semibold text-[#6b7280]">{lvl.name}</p>
                  <p className="text-[13px] font-extrabold text-[var(--color-brand)]">{formatPercent(lvl.commission_rate)}</p>
                  <p className="text-[10px] text-[#9ca3af]">{lvl.daily_task_limit} tasks/day</p>
                </Link>
              );
            })}
          </div>
        )}
        {data && (
          <p className="mt-2 text-center text-[11px] text-[#6b7280]">
            Today commission {formatKs(data.today_commission)} · Total {formatKs(data.wallet.total_commission)}
          </p>
        )}
      </section>

      <HomeBanners banners={banners} />
    </div>
  );
}
