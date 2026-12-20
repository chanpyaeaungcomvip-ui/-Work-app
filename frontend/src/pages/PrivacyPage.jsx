import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getPolicy } from '../i18n/policies';
import { useI18n } from '../context/I18nContext';
import { useBranding } from '../context/BrandingContext';

export default function PrivacyPage() {
  const { lang } = useI18n();
  const { policies } = useBranding();
  const policy = getPolicy(lang, policies);

  return (
    <div className="min-h-screen bg-[#f3f4f6] px-4 py-6">
      <div className="mx-auto max-w-md rounded-3xl bg-white p-6 shadow-sm">
        <Link to="/login" className="inline-flex items-center gap-1 text-sm font-semibold text-[#374151]">
          <ArrowLeft size={18} /> {policy.back}
        </Link>
        <h1 className="mt-4 font-display text-2xl font-extrabold">{policy.privacyTitle}</h1>
        <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#4b5563]">
          {policy.privacy.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
