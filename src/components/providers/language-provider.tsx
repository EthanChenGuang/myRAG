'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Language, TranslationKeys, translations } from '@/translations';
import { resolveInitialLanguage } from '@/translations/resolve';

interface LanguageContextType {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKeys) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = 'selectedLanguage';

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    if (typeof window === 'undefined') return resolveInitialLanguage(null, process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE);
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    } catch {
      stored = null;
    }
    const browser = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
    return resolveInitialLanguage(stored, process.env.NEXT_PUBLIC_DEFAULT_LANGUAGE, browser);
  });

  // N6: assistive technology reads the page with the UI language's rules
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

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