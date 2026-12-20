import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { customerApi } from '../../services/api';
import { formatKs } from '../../utils/money';
import { useI18n } from '../../context/I18nContext';
import PageLoader from '../../components/PageLoader';

export default function WalletPage() {
  const { t } = useI18n();
  const [wallet, setWallet] = useState(null);
  const [txs, setTxs] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([customerApi.wallet(), customerApi.transactions()])
      .then(([w, t]) => {
        setWallet(w.data);
        const moneyOnly = (t.data.data || []).filter((tx) => {
          const type = String(tx.type || '').toLowerCase();
          if (type === 'team_commission') return true;
          return !type.includes('commission');
        });
        setTxs(moneyOnly);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load wallet'));
  }, []);

  if (error) return <div className="rounded-xl bg-[#fde8e8] px-4 py-3 text-[#9b1c1c]">{error}</div>;
  if (!wallet) return <PageLoader label={t('common.loading')} />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-[22px] font-bold">{t('wallet.title')}</h1>
        <p className="mt-0.5 text-[13px] text-[#0f1c1a]/55">{t('wallet.sub')}</p>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {[
          [t('wallet.available'), wallet.available_balance, 'text-[#155445]'],
          [t('wallet.frozen'), wallet.frozen_balance, 'text-[#9a5b00]'],
          [t('wallet.pendingDeposit'), wallet.pending_deposit, 'text-[#0b5cad]'],
          [t('wallet.pendingWithdraw'), wallet.pending_withdrawal, 'text-[#9b1c1c]'],
          [t('wallet.commission'), wallet.total_commission, 'text-[#1f6f5b]'],
        ].map(([label, value, tone]) => (
          <div key={label} className="glass-panel rounded-2xl p-3">
            <p className="text-[11px] text-[#0f1c1a]/50">{label}</p>
            <p className={`font-amount mt-1 truncate text-[16px] font-bold ${tone}`}>{formatKs(value)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Link to="/app/deposit" className="rounded-2xl bg-[var(--color-brand)] py-3 text-center text-[13px] font-bold text-white">{t('me.deposit')}</Link>
        <Link to="/app/withdraw" className="rounded-2xl bg-[#0f1c1a] py-3 text-center text-[13px] font-bold text-white">{t('me.withdraw')}</Link>
        <Link to="/app/banks" className="rounded-2xl border border-[#0f1c1a]/10 bg-white py-3 text-center text-[13px] font-semibold">{t('wallet.banks')}</Link>
        <Link to="/app/commissions" className="rounded-2xl border border-[#0f1c1a]/10 bg-white py-3 text-center text-[13px] font-semibold">{t('wallet.commission')}</Link>
      </div>

      <section className="glass-panel rounded-2xl p-5">
        <h2 className="font-display text-lg font-bold">{t('wallet.history')}</h2>
        <div className="mt-3 space-y-2">
          {txs.map((tx) => (
            <div key={tx.id} className="flex items-center justify-between gap-2 rounded-xl bg-white/70 px-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="truncate font-semibold capitalize">
                  {tx.type
                    .replaceAll('_', ' ')
                    .replace('deposit credit', 'Deposit')
                    .replace('team commission', 'Team commission')
                    .replace('withdrawal debit', 'Withdrawal')
                    .replace('withdrawal reserve', 'Withdraw Pending')
                    .replace('withdrawal release', 'Withdraw Released')}
                </p>
                <p className="text-xs text-[#0f1c1a]/45">{new Date(tx.created_at).toLocaleString()}</p>
              </div>
              <p className="font-bold">{formatKs(tx.amount)}</p>
            </div>
          ))}
          {txs.length === 0 && <p className="text-sm text-[#0f1c1a]/45">{t('wallet.empty')}</p>}
        </div>
      </section>
    </div>
  );
}
