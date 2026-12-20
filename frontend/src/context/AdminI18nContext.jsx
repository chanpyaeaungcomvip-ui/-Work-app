import { createContext, useContext, useMemo, useState } from 'react';
import { ADMIN_LANGS, ADMIN_LANG_KEY, adminTranslations } from '../i18n/adminTranslations';

const AdminI18nContext = createContext(null);

function readAdminLang() {
  try {
    const saved = localStorage.getItem(ADMIN_LANG_KEY);
    if (saved && adminTranslations[saved]) return saved;
  } catch {
    /* ignore */
  }
  const nav = (navigator.language || 'en').toLowerCase();
  if (nav.startsWith('zh')) return 'zh';
  return 'en';
}

export function AdminI18nProvider({ children }) {
  const [lang, setLangState] = useState(readAdminLang);

  function setLang(code) {
    if (!adminTranslations[code]) return;
    try {
      localStorage.setItem(ADMIN_LANG_KEY, code);
    } catch {
      /* ignore */
    }
    setLangState(code);
  }

  const t = useMemo(() => {
    const table = adminTranslations[lang] || adminTranslations.en;
    return (key, vars) => {
      let s = table[key] || adminTranslations.en[key] || key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          s = s.replaceAll(`{${k}}`, String(v));
        });
      }
      return s;
    };
  }, [lang]);

  return <AdminI18nContext.Provider value={{ lang, setLang, t }}>{children}</AdminI18nContext.Provider>;
}

export function useAdminI18n() {
  const ctx = useContext(AdminI18nContext);
  if (!ctx) throw new Error('useAdminI18n must be used within AdminI18nProvider');
  return ctx;
}

export function AdminLangSwitch({ className = '' }) {
  const { lang, setLang } = useAdminI18n();
  return (
    <div
      className={`inline-flex overflow-hidden rounded-full border border-black/10 bg-white text-[11px] font-extrabold shadow-sm ${className}`}
      role="group"
      aria-label="Language"
    >
      {ADMIN_LANGS.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => setLang(item.code)}
          className={`px-2.5 py-1.5 ${
            lang === item.code ? 'bg-[#111827] text-white' : 'text-[#6b7280] hover:bg-[#f3f4f6]'
          }`}
        >
          {item.short}
        </button>
      ))}
    </div>
  );
}
