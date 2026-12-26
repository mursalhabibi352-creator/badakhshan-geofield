import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  getInitialLocale,
  LOCALE_STORAGE_KEY,
  TRANSLATIONS,
  type Locale,
  type TranslationDict,
} from './translations';

interface LanguageContextValue {
  locale: Locale;
  isRtl: boolean;
  t: TranslationDict;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(getInitialLocale);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => {
      const next: Locale = prev === 'en' ? 'fa' : 'en';
      try {
        window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const isRtl = locale === 'fa';
    document.documentElement.lang = locale;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.title = TRANSLATIONS[locale].pageTitle;
  }, [locale]);

  const value: LanguageContextValue = {
    locale,
    isRtl: locale === 'fa',
    t: TRANSLATIONS[locale],
    setLocale,
    toggleLocale,
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      locale: 'en',
      isRtl: false,
      t: TRANSLATIONS.en,
      setLocale: () => {},
      toggleLocale: () => {},
    };
  }
  return ctx;
}
