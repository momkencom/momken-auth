'use client';

import * as React from 'react';
import {
  TRANSLATIONS,
  type Direction,
  type Locale,
  type Translations,
} from '@/lib/i18n';

const STORAGE_KEY = 'momken_console_locale';

interface I18nContextValue {
  locale: Locale;
  dir: Direction;
  t: Translations;
  setLocale: (next: Locale) => void;
  toggleLocale: () => void;
}

const I18nContext = React.createContext<I18nContextValue>({
  locale: 'en',
  dir: 'ltr',
  t: TRANSLATIONS.en,
  setLocale: () => undefined,
  toggleLocale: () => undefined,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = React.useState<Locale>('en');

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'ar' || saved === 'en') {
        setLocaleState(saved);
      }
    } catch {
      // Ignore storage read errors in restricted environments
    }
  }, []);

  const dir: Direction = locale === 'ar' ? 'rtl' : 'ltr';

  React.useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  const setLocale = React.useCallback((next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const toggleLocale = React.useCallback(() => {
    setLocale(locale === 'ar' ? 'en' : 'ar');
  }, [locale, setLocale]);

  const value = React.useMemo<I18nContextValue>(
    () => ({
      locale,
      dir,
      t: TRANSLATIONS[locale],
      setLocale,
      toggleLocale,
    }),
    [locale, dir, setLocale, toggleLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return React.useContext(I18nContext);
}
