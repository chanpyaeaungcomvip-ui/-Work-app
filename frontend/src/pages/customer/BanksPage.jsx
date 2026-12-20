import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { customerApi } from '../../services/api';
import StatusBadge from '../../components/StatusBadge';
import { useI18n } from '../../context/I18nContext';
import PageLoader from '../../components/PageLoader';

const emptyForm = {
  bank_name: '',
  branch_name: '',
  account_holder: '',
  account_number: '',
};

export default function BanksPage() {
  const { t } = useI18n();
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ ...emptyForm });
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [ready, setReady] = useState(false);

  async function load() {
    const res = await customerApi.banks();
    setList(res.data.data);
  }

  useEffect(() => {
    load()
      .catch((e) => setError(e.response?.data?.message || 'Failed to load'))
      .finally(() => setReady(true));
  }, []);

  const linked = list.find((b) => b.status === 'pending' || b.status === 'verified');
  const canLink = !linked;

  async function submit(e) {
    e.preventDefault();
    if (!canLink) return;
    setError('');
    setOk('');
    try {
      await customerApi.addBank({
        ...form,
        branch_name: form.branch_name.trim() || null,
      });
      setOk('Bank linked successfully. You can withdraw now.');
      setForm({ ...emptyForm });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed');
    }
  }

  if (!ready) {
    return (
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-extrabold text-[#111827]">{t('banks.title')}</h1>
        <PageLoader label={t('common.loading')} />
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-up">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-[#111827]">{t('banks.title')}</h1>
        <p className="mt-1 text-sm text-[#6b7280]">{t('banks.hint')}</p>
      </div>

      {error && <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-sm text-[#9b1c1c]">{error}</div>}
      {ok && <div className="rounded-xl bg-[#e5f7ed] px-4 py-3 text-sm text-[#0f6b3c]">{ok}</div>}

      {linked && (
        <div className="rounded-2xl border border-[var(--color-brand)]/20 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center gap-2 text-[var(--color-brand)]">
            <Lock size={16} />
            <span className="text-sm font-bold">{t('banks.linked')}</span>
          </div>
          <p className="text-lg font-extrabold text-[#111827]">{linked.bank_name}</p>
          {linked.branch_name && (
            <p className="mt-0.5 text-sm text-[#6b7280]">{t('banks.branch')}: {linked.branch_name}</p>
          )}
          <p className="mt-1 text-sm text-[#374151]">{linked.account_holder}</p>
          <p className="mt-1 text-sm font-semibold tracking-wider text-[#6b7280]">{linked.account_number_masked}</p>
          <div className="mt-3">
            <StatusBadge status={linked.status === 'verified' ? 'completed' : 'pending'} />
          </div>
          <p className="mt-3 text-[12px] text-[#9ca3af]">
            {t('banks.lockedNote')}
          </p>
          {linked.status === 'verified' && (
            <Link to="/app/withdraw" className="mt-3 inline-block text-sm font-bold text-[var(--color-brand)]">
              {t('banks.goWithdraw')}
            </Link>
          )}
        </div>
      )}

      {canLink && (
        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <label className="block text-sm">
            <span className="font-semibold">{t('banks.name')}</span>
            <input
              required
              value={form.bank_name}
              onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
              className="customer-input mt-1 w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 outline-none focus:border-[var(--color-brand)]"
              placeholder={t('banks.namePh')}
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">{t('banks.holder')}</span>
            <input
              required
              value={form.account_holder}
              onChange={(e) => setForm({ ...form, account_holder: e.target.value })}
              className="customer-input mt-1 w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 outline-none focus:border-[var(--color-brand)]"
              placeholder={t('banks.holderPh')}
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">{t('banks.number')}</span>
            <input
              required
              value={form.account_number}
              onChange={(e) => setForm({ ...form, account_number: e.target.value })}
              className="customer-input mt-1 w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 outline-none focus:border-[var(--color-brand)]"
              placeholder={t('banks.numberPh')}
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">{t('banks.branchOpt')}</span>
            <input
              value={form.branch_name}
              onChange={(e) => setForm({ ...form, branch_name: e.target.value })}
              className="customer-input mt-1 w-full rounded-xl border border-[#e5e7eb] bg-[#f9fafb] px-3 py-3 outline-none focus:border-[var(--color-brand)]"
              placeholder={t('banks.branchPh')}
            />
          </label>
          <button type="submit" className="w-full rounded-2xl bg-[var(--color-brand)] py-3.5 font-extrabold text-white">
            {t('banks.submit')}
          </button>
          <p className="text-center text-[11px] text-[#9ca3af]">
            {t('banks.footer')}
          </p>
        </form>
      )}
    </div>
  );
}
