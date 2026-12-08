'use client';

import { createContext, useContext, useState, ReactNode } from 'react';
import { Language, TranslationKeys, translations } from '@/translations';
import { pickBrowserLanguage } from '@/lib/i18n/browser-language';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKeys) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = 'selectedLanguage';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    // A stored choice first, then the browser's languages, then the operator default, then English
    if (typeof window !== 'undefined') {
      const supported = Object.keys(translations);
      let stored: string | null = null;
      try {
        stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      } catch {
        stored = null;
      }
      if (stored && supported.includes(stored)) {
        return stored as Language;
      }
      const browser = pickBrowserLanguage(
        navigator.languages?.length ? navigator.languages : [navigator.language ?? ''],
        supported,
      );
      if (browser) return browser as Language;
    }
    return (process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE as Language) || 'en';
  });

  // Function to set language and save to localStorage
  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  };

  // Translation function
  const t = (key: TranslationKeys): string => {
    const dictionary: Partial<Record<TranslationKeys, unknown>> = translations[language];
    const localized = dictionary[key];
    if (typeof localized === 'string' && localized) return localized;
    const fallback = translations.en[key];
    return typeof fallback === 'string' && fallback ? fallback : key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
} 