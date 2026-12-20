import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { LANGUAGES, LANG_KEY } from '../i18n/languages';
import { translations } from '../i18n/translations';

const I18nContext = createContext(null);

function readLang() {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved && translations[saved]) return saved;
  const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
  if (translations[nav]) return nav;
  if (nav === 'zh') return 'zh';
  return 'en';
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(readLang);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  function setLang(code) {
    if (!translations[code]) return;
    localStorage.setItem(LANG_KEY, code);
    setLangState(code);
    document.documentElement.lang = code;
    setOpen(false);
  }

  const t = useMemo(() => {
    const table = translations[lang] || translations.en;
    return (key, vars) => {
      let s = table[key] || translations.en[key] || key;
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          s = s.replaceAll(`{${k}}`, String(v));
        });
      }
      return s;
    };
  }, [lang]);

  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  return (
    <I18nContext.Provider value={{ lang, setLang, t, current, openPicker: () => setOpen(true) }}>
      {children}
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div className="relative mb-0 w-full max-w-md overflow-hidden rounded-t-3xl bg-white shadow-xl sm:mb-0 sm:rounded-3xl">
            <div className="border-b border-[#f3f4f6] px-5 py-4">
              <p className="text-[17px] font-extrabold text-[#111827]">{t('lang.title')}</p>
              <p className="mt-0.5 text-[12px] text-[#9ca3af]">{t('lang.choose')}</p>
            </div>
            <div className="max-h-[70vh] overflow-y-auto py-1">
              {LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLang(item.code)}
                  className={`flex w-full items-center justify-between px-5 py-3.5 text-left ${
                    item.code === lang ? 'bg-[#fff7f5]' : 'hover:bg-[#f9fafb]'
                  }`}
                >
                  <span>
                    <span className="block text-[15px] font-bold text-[#111827]">{item.native}</span>
                    <span className="text-[12px] text-[#9ca3af]">{item.name}</span>
                  </span>
                  {item.code === lang && (
                    <span className="text-[13px] font-extrabold text-[var(--color-brand)]">✓</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
