import { getPolicy } from '../../i18n/policies';
import { useI18n } from '../../context/I18nContext';
import { useBranding } from '../../context/BrandingContext';

export default function RulesPage() {
  const { lang } = useI18n();
  const { policies } = useBranding();
  const policy = getPolicy(lang, policies);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold">{policy.rulesTitle}</h1>
        <p className="mt-1 text-sm text-[#0f1c1a]/55">{policy.rulesSub}</p>
      </div>
      <div className="space-y-3">
        {policy.rules.map((r) => (
          <article key={r.slug} className="glass-panel rounded-2xl p-5">
            <p className="text-xs uppercase tracking-wide text-[#1f6f5b]">{r.category}</p>
            <h2 className="mt-1 font-display text-xl font-bold">{r.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#0f1c1a]/70">{r.body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
