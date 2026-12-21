import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { UI_STRINGS, type UiKey } from './ui';
import type { Lang } from './types';

export type { Lang };

export interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  isEn: boolean;
  t: (key: UiKey, params?: Record<string, string | number>) => string;
}

const STORAGE_KEY = 'dance-atlas-lang';

const DOC_TITLE: Record<Lang, string> = {
  zh: 'Dance Atlas · 街头、俱乐部与拉丁舞蹈谱系博物馆',
  en: 'Dance Atlas · Interactive Street, Club & Afro-Latin Dance Museum',
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLang(): Lang {
  if (typeof window === 'undefined') return 'zh';
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'zh';
  } catch {
    return 'zh';
  }
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  );
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Lang>(readInitialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'zh' ? 'en' : 'zh'));
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors in private mode
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
      document.title = DOC_TITLE[lang];
    }
  }, [lang]);

  const t = useCallback(
    (key: UiKey, params?: Record<string, string | number>): string => {
      const entry = UI_STRINGS[key];
      const template = entry[lang];
      return interpolate(template, params);
    },
    [lang],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      isEn: lang === 'en',
      t,
    }),
    [lang, setLang, toggleLang, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
