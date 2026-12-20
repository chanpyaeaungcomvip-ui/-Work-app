import { Wrench, RefreshCw } from 'lucide-react';
import { useBranding } from '../context/BrandingContext';
import { useI18n } from '../context/I18nContext';
import BrandMark from './BrandMark';

export default function MaintenanceScreen() {
  const { maintenance } = useBranding();
  const { t } = useI18n();
  if (!maintenance?.enabled) return null;

  const repair = maintenance.kind === 'repair';
  const title = repair ? t('maintenance.repairTitle') : t('maintenance.updateTitle');
  const body = maintenance.message || (repair ? t('maintenance.repairBody') : t('maintenance.updateBody'));
  const Icon = repair ? Wrench : RefreshCw;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#f5f6f8] px-6">
      <div className="w-full max-w-sm text-center">
        <div className="flex justify-center">
          <BrandMark />
        </div>
        <div className="mx-auto mt-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-soft)] text-[var(--color-brand)]">
          <Icon size={28} />
        </div>
        <h1 className="mt-5 font-display text-2xl font-extrabold text-[#111827]">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">{body}</p>
        <p className="mt-6 text-[12px] font-semibold text-[#9ca3af]">{t('maintenance.wait')}</p>
      </div>
    </div>
  );
}
