import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, Star, CheckCircle2 } from 'lucide-react';
import { customerApi } from '../../services/api';
import { formatKs, formatPercent } from '../../utils/money';
import MoneyText from '../../components/MoneyText';
import LuckyGiftBurst from '../../components/LuckyGiftBurst';
import ProductImage from '../../components/ProductImage';
import { useBranding } from '../../context/BrandingContext';
import { useI18n } from '../../context/I18nContext';
import { BusyLabel, PageSpinner } from '../../components/PageLoader';
import { readTaskCache, walletFromSummary, writeTaskCache } from '../../utils/taskCache';

const GALLERY = [
  'https://images.unsplash.com/photo-1521369909029-2afed882baee?w=800&h=600&fit=crop',
  'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=800&h=600&fit=crop',
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&h=600&fit=crop',
];

export default function OrderDetail() {
  const { branding } = useBranding();
  const { t } = useI18n();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(
    () => location.state?.summary || readTaskCache().summary
  );
  const [wallet, setWallet] = useState(() => readTaskCache().wallet);
  const [task, setTask] = useState(() => {
    const fromState = location.state?.task;
    if (fromState && String(fromState.id) === String(id)) return fromState;
    const s = location.state?.summary || readTaskCache().summary;
    if (s?.current_task && String(s.current_task.id) === String(id)) return s.current_task;
    return s?.history?.find((row) => String(row.id) === String(id)) || null;
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState(false);
  const [imgIdx, setImgIdx] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const [burst, setBurst] = useState(false);
  const [burstLabel, setBurstLabel] = useState('Lucky Gift');
  const [burstAmount, setBurstAmount] = useState('');
  const [burstHint, setBurstHint] = useState('');
  const pendingNav = useRef(false);

  async function load({ silent } = {}) {
    const today = await customerApi.tasksToday();
    const nextSummary = today.data;
    const nextWallet = walletFromSummary(nextSummary, wallet);
    setSummary(nextSummary);
    if (nextWallet) setWallet(nextWallet);
    writeTaskCache({ summary: nextSummary, wallet: nextWallet || wallet });
    const current = nextSummary.current_task;
    const keepGift = (row, prev) => {
      if (!row) return prev || null;
      if (String(row.id) !== String(id)) return prev || null;
      return {
        ...row,
        is_lucky_gift: Boolean(row.is_lucky_gift || prev?.is_lucky_gift || location.state?.celebrateGift),
        product_name: row.product_name || prev?.product_name,
        product_image: row.product_image || prev?.product_image,
        title: row.title || prev?.title,
      };
    };
    if (current && String(current.id) === String(id)) {
      setTask((prev) => keepGift(current, prev));
    } else if (nextSummary.history?.length) {
      const found = nextSummary.history.find((t) => String(t.id) === String(id));
      if (found) setTask((prev) => keepGift(found, prev));
    } else if (!silent && current && String(current.id) === String(id)) {
      setTask((prev) => keepGift(current, prev));
    }
  }

  useEffect(() => {
    pendingNav.current = false;
    const cached = readTaskCache();
    const fromState = location.state?.task;
    if (fromState && String(fromState.id) === String(id)) {
      setTask(fromState);
      if (location.state.summary) setSummary(location.state.summary);
      else if (cached.summary) setSummary(cached.summary);
      if (cached.wallet) setWallet(cached.wallet);
    } else if (cached.summary) {
      setSummary(cached.summary);
      if (cached.wallet) setWallet(cached.wallet);
      const current = cached.summary.current_task;
      const found = cached.summary.history?.find((t) => String(t.id) === String(id));
      if (current && String(current.id) === String(id)) setTask(current);
      else if (found) setTask(found);
    }
    setReviewed(false);
    setComment('');
    setRating(0);
    load({ silent: true }).catch((err) => {
      if (!fromState) setError(err.response?.data?.message || 'Failed to load order');
    });
  }, [id]);

  useEffect(() => {
    if (!task) return;
    const lucky =
      Boolean(task.is_lucky_gift) ||
      Boolean(summary?.gift_hold?.active) ||
      Boolean(location.state?.celebrateGift);
    if (!lucky || pendingNav.current) return;
    const key = `lucky-confetti:${task.id}`;
    if (sessionStorage.getItem(key)) return;
    setBurstLabel('Lucky Gift');
    setBurstHint(t('order.giftArrived'));
    const need = Number(
      summary?.gift_hold?.shortfall || location.state?.giftRequired || 0
    );
    setBurstAmount(need > 0 ? formatKs(need) : '');
    setBurst(true);
  }, [
    task,
    summary?.gift_hold?.active,
    summary?.gift_hold?.required_amount,
    location.state?.celebrateGift,
    location.state?.giftRequired,
  ]);

  function autoReview() {
    setRating(5);
    setComment('Great product quality and fast processing. Highly recommended!');
    setReviewed(true);
    setError('');
  }

  async function handleSubmit() {
    if (!task || task.status === 'completed') return;
    if (!reviewed) {
      setError('Please tap Automatic Review first, then Submit Order.');
      return;
    }
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const key = `complete-${task.id}-${Date.now()}`;
      const res = await customerApi.completeTask(task.id, key);
      const gift = res.data.is_lucky_gift
        ? ` · ${res.data.reward?.reward_name || 'Lucky Gift'}!`
        : '';
      setSuccess(`Commission earned: ${formatKs(res.data.commission.earned_amount)}${gift}`);
      const nextSummary = summary
        ? {
            ...summary,
            current_task: null,
            completed_count: Number(summary.completed_count || 0) + 1,
            remaining_count: Math.max(0, Number(summary.remaining_count || 0) - 1),
          }
        : null;
      if (nextSummary) writeTaskCache({ summary: nextSummary, wallet });
      if (res.data.is_lucky_gift) {
        pendingNav.current = true;
        setBurstLabel(res.data.reward?.reward_name || 'Lucky Gift');
        setBurstHint(t('order.giftDone'));
        setBurstAmount(formatKs(res.data.commission?.earned_amount || res.data.reward?.reward_amount || 0));
        setBurst(true);
      } else {
        navigate('/app/tasks', { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Cannot complete order');
    } finally {
      setBusy(false);
    }
  }

  if (!task && !error) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <PageSpinner />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="space-y-3">
        <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error || 'Order not found'}</div>
        <Link to="/app/tasks" className="block text-center text-sm font-semibold text-[var(--color-brand)]">
          Back to Order
        </Link>
      </div>
    );
  }

  const gallery = task.product_image ? [task.product_image] : GALLERY;
  const productTitle = task.product_name || task.title;
  const amount = Number(task.base_amount || task.order_amount || 0);
  const rate = Number(task.commission_rate || summary?.commission_rate || 0);
  const commission = Number(task.commission_amount || amount * rate);
  const completed = summary?.completed_count ?? 0;
  const limit = summary?.daily_limit ?? 30;
  const levelName = summary?.level?.name || 'Basic';
  const done = task.status === 'completed';
  const isLucky =
    Boolean(task.is_lucky_gift) || Boolean(summary?.gift_hold?.active) || Boolean(location.state?.celebrateGift);
  const balance = Number(wallet?.available_balance || 0);
  const giftNeed = Number(
    summary?.gift_hold?.required_amount || location.state?.giftRequired || amount
  );
  const shortfall = Math.max(
    0,
    Number(
      summary?.gift_hold?.shortfall ?? Math.round((giftNeed - balance) * 100) / 100
    )
  );
  const needNow = shortfall;
  const needDeposit = isLucky && !done && needNow > 0;

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-[#f5f6f8]">
      <LuckyGiftBurst
        active={burst}
        label={burstLabel}
        subtitle={burstHint}
        amount={burstAmount}
        onDone={() => {
          if (task?.id) sessionStorage.setItem(`lucky-confetti:${task.id}`, '1');
          setBurst(false);
          if (pendingNav.current) {
            pendingNav.current = false;
            navigate('/app/tasks');
          }
        }}
      />
      {/* Header */}
      <div className="flex shrink-0 items-center gap-2 border-b border-black/5 bg-white px-2 py-2">
        <button
          type="button"
          onClick={() => navigate('/app/tasks')}
          className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-[#f3f4f6]"
          aria-label="Back"
        >
          <ArrowLeft size={20} />
        </button>
        <h1 className="flex-1 text-center text-[16px] font-extrabold text-[#111827]">Order Detail</h1>
        <span className="w-11" />
      </div>

      {/* Scrollable content only */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {error && <div className="rounded-xl bg-[#fde8e8] px-3 py-2 text-sm text-[#9b1c1c]">{error}</div>}
        {success && <div className="rounded-xl bg-[#e5f7ed] px-3 py-2 text-sm text-[#0f6b3c]">{success}</div>}

        {needDeposit && (
          <section className="rounded-2xl border border-[#f59e0b]/40 bg-[#fffbeb] p-4">
            <p className="text-[13px] font-extrabold text-[#92400e]">{t('order.giftTitle')}</p>
            <p className="mt-1 text-[12px] text-[#a16207]">
              {t('order.giftBody', { amount: formatKs(needNow), balance: formatKs(balance) })}
            </p>
            <Link
              to="/app/deposit"
              className="mt-3 block rounded-xl bg-[var(--color-brand)] py-2.5 text-center text-[13px] font-bold text-white"
            >
              Go to Deposit
            </Link>
          </section>
        )}

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-[12px] text-[#6b7280]">
            <span>{branding.app_name} Market</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#f59e0b]">
              <Star size={12} fill="currentColor" /> 4.8
            </span>
          </div>
          <h2 className="mt-1 text-[18px] font-extrabold text-[#111827]">{task.title}</h2>
          {isLucky && (
            <span className="mt-2 inline-flex rounded-full bg-[#fef3c7] px-2.5 py-1 text-[11px] font-bold text-[#b45309]">
              Lucky Gift Task
            </span>
          )}
          <p className="mt-2">
            <MoneyText value={amount} size="md" className="text-[var(--color-brand)]" />
          </p>
          <p className="text-[11px] text-[#9ca3af]">(Task amount for this order)</p>
          <div className="mt-2 flex items-center gap-3 text-[12px]">
            <span className="text-[#6b7280]">Delivery Fee USD 0.00</span>
            <span className="inline-flex items-center gap-1 font-semibold text-[#16a34a]">
              <CheckCircle2 size={14} /> We Have Stock Now
            </span>
          </div>
        </section>

        {/* Commission always visible near top */}
        <div className="flex items-center justify-between rounded-xl bg-[var(--color-brand)] px-4 py-3 text-white">
          <span className="font-extrabold">{levelName} Level</span>
          <span className="text-sm font-semibold">
            Order Quantity: {completed}/{limit}
          </span>
        </div>

        <section className="grid grid-cols-3 gap-2 rounded-2xl bg-white p-3 text-center shadow-sm">
          <div>
            <p className="text-[10px] text-[#9ca3af]">Total Amount</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={amount} size="sm" />
            </p>
          </div>
          <div>
            <p className="text-[10px] text-[#9ca3af]">Commission</p>
            <p className="mt-1 text-[13px] font-extrabold">{formatPercent(rate)}</p>
          </div>
          <div>
            <p className="text-[10px] text-[#9ca3af]">Revenue</p>
            <p className="mt-1 leading-tight">
              <MoneyText value={commission} size="sm" className="text-[var(--color-brand)]" />
            </p>
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl bg-white shadow-sm">
          <ProductImage
            src={gallery[imgIdx % gallery.length]}
            alt={productTitle}
            className="h-44 w-full"
            imgClassName="h-44 w-full object-cover"
          />
          {gallery.length > 1 && (
            <>
              <button
                type="button"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-1.5 text-white"
                onClick={() => setImgIdx((i) => (i - 1 + gallery.length) % gallery.length)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/35 p-1.5 text-white"
                onClick={() => setImgIdx((i) => (i + 1) % gallery.length)}
              >
                <ChevronRight size={18} />
              </button>
            </>
          )}
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h3 className="text-[14px] font-extrabold text-[#111827]">Commodity Information</h3>
          <ul className="mt-2 space-y-1.5 text-[12px] text-[#4b5563]">
            <li>• Product ID: {task.order_code || `ORD-${task.order_id || task.id}`}</li>
            <li>• Task No: #{String(task.task_no || completed + 1).padStart(3, '0')}</li>
            <li>• Description: {task.description || 'Process and confirm this order task.'}</li>
          </ul>
        </section>

        {!done && (
          <section className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-[13px] font-bold text-[#111827]">Review</p>
            <div className="mt-2 flex gap-1 text-[#f59e0b]">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={18} fill={i < rating ? 'currentColor' : 'none'} className={i < rating ? '' : 'text-[#d1d5db]'} />
              ))}
            </div>
            {comment && <p className="mt-2 text-[12px] text-[#6b7280]">{comment}</p>}
            {reviewed && (
              <p className="mt-2 text-[12px] font-semibold text-[#16a34a]">✓ Automatic Review completed</p>
            )}
          </section>
        )}

        <p className="pb-2 text-center text-[11px] text-[#9ca3af]">
          NO: {task.id} · {new Date(task.created_at).toLocaleString()}
        </p>
      </div>

      {/* Always-visible action bar — no scroll needed */}
      <div className="shrink-0 border-t border-black/5 bg-white px-3 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        {done ? (
          <button
            type="button"
            onClick={() => navigate('/app/tasks')}
            className="w-full rounded-2xl bg-[#16a34a] py-3.5 text-[15px] font-extrabold text-white"
          >
            Order Completed · Back
          </button>
        ) : needDeposit ? (
          <button
            type="button"
            onClick={() => navigate('/app/deposit')}
            className="w-full rounded-2xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white"
          >
            Deposit {formatKs(needNow)} to Submit
          </button>
        ) : !reviewed ? (
          <button
            type="button"
            onClick={autoReview}
            className="w-full rounded-2xl bg-[#fbbf24] py-3.5 text-[15px] font-extrabold text-[#78350f]"
          >
            Automatic Review
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleSubmit}
            className="w-full rounded-2xl bg-[var(--color-brand)] py-3.5 text-[15px] font-extrabold text-white disabled:opacity-60"
          >
            <BusyLabel busy={busy} idle="Submit Order" busyText="Submitting..." />
          </button>
        )}
        {!done && (
          <p className="mt-1.5 text-center text-[10px] text-[#9ca3af]">
            {needDeposit
              ? 'Lucky Gift — deposit required amount first'
              : !reviewed
                ? '1) Automatic Review  →  2) Submit Order'
                : 'Review done — tap Submit Order'}
          </p>
        )}
      </div>
    </div>
  );
}
