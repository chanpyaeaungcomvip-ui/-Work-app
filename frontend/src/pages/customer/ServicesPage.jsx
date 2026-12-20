import { Link } from 'react-router-dom';
import { Headset, CircleHelp, Building2, Bell, MessageCircle } from 'lucide-react';
import { useI18n } from '../../context/I18nContext';

const items = [
  { titleKey: 'services.cs', descKey: 'services.csDesc', to: '/app/chat', icon: Headset },
  { titleKey: 'services.faq', descKey: 'services.faqDesc', to: '/app/rules', icon: CircleHelp },
  { titleKey: 'services.company', descKey: 'services.companyDesc', to: '/app/rules', icon: Building2 },
  { titleKey: 'services.notif', descKey: 'services.notifDesc', to: '/app/notifications', icon: Bell },
];

export default function ServicesPage() {
  const { t } = useI18n();
  return (
    <div className="animate-fade-up space-y-3">
      <div className="rounded-2xl bg-[#0f172a] p-4 text-white">
        <div className="flex items-center gap-2">
          <MessageCircle size={18} className="text-[var(--color-brand)]" />
          <h2 className="font-display text-lg font-extrabold">{t('services.title')}</h2>
        </div>
        <p className="mt-1 text-[12px] text-white/60">{t('services.sub')}</p>
      </div>
      {items.map(({ titleKey, descKey, to, icon: Icon }) => (
        <Link key={titleKey} to={to} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#fff1f0] text-[var(--color-brand)]">
            <Icon size={20} />
          </span>
          <div>
            <p className="text-[14px] font-bold text-[#111827]">{t(titleKey)}</p>
            <p className="text-[12px] text-[#9ca3af]">{t(descKey)}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
