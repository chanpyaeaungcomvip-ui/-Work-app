const LANGS = ['en', 'ja', 'ko', 'ms', 'th', 'zh', 'my'];

function clip(value, max) {
  return String(value || '')
    .replace(/\0/g, '')
    .slice(0, max);
}

function sanitizePack(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const terms = Array.isArray(raw.terms)
    ? raw.terms.map((t) => clip(t, 4000)).filter(Boolean).slice(0, 24)
    : [];
  const privacy = Array.isArray(raw.privacy)
    ? raw.privacy.map((t) => clip(t, 4000)).filter(Boolean).slice(0, 24)
    : [];
  const rules = Array.isArray(raw.rules)
    ? raw.rules
        .slice(0, 24)
        .map((r) => ({
          slug: clip(r?.slug || 'rule', 80)
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 80) || 'rule',
          category: clip(r?.category, 60) || 'General',
          title: clip(r?.title, 200) || 'Rule',
          body: clip(r?.body, 6000),
        }))
        .filter((r) => r.body)
    : [];
  if (!terms.length && !privacy.length && !rules.length) return null;
  return {
    rulesTitle: clip(raw.rulesTitle, 80) || 'Company Rules',
    rulesSub: clip(raw.rulesSub, 240),
    termsTitle: clip(raw.termsTitle, 80) || 'Terms and Conditions',
    privacyTitle: clip(raw.privacyTitle, 80) || 'Privacy Policy',
    terms,
    privacy,
    rules,
  };
}

function sanitizePolicies(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const out = {};
  for (const lang of LANGS) {
    const pack = sanitizePack(src[lang]);
    if (pack) out[lang] = pack;
  }
  return out;
}

module.exports = { LANGS, sanitizePolicies, sanitizePack };
