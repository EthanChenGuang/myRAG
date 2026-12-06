'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { initialThemePreference, resolveTheme } from '@/lib/theme-default';

type Theme = 'dark' | 'light' | 'system';

type ThemeProviderProps = {
  children: React.ReactNode;
  defaultTheme?: Theme;
  storageKey?: string;
};

type ThemeProviderState = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: 'dark' | 'light';
};

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
  resolvedTheme: 'dark',
};

const ThemeProviderContext = createContext<ThemeProviderState>(initialState);

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  storageKey = 'ui-theme',
  ...props
}: ThemeProviderProps) {
  const getInitialTheme = (): Theme => {
    if (typeof window === 'undefined') {
      return defaultTheme;
    }
    let saved: string | null = null;
    try { saved = window.localStorage.getItem(storageKey); } catch { saved = null; }
    return initialThemePreference(saved, defaultTheme);
  };

  const [theme, setTheme] = useState<Theme>(getInitialTheme);
  const [resolvedTheme, setResolvedTheme] = useState<'dark' | 'light'>(() =>
    typeof window === 'undefined' ? 'dark' : resolveTheme(getInitialTheme(), window.matchMedia('(prefers-color-scheme: dark)').matches)
  );

  // Handle system theme detection and changes
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const updateResolvedTheme = () => {
      setResolvedTheme(resolveTheme(theme, mediaQuery.matches));
    };

    updateResolvedTheme();
    mediaQuery.addEventListener('change', updateResolvedTheme);
    return () => mediaQuery.removeEventListener('change', updateResolvedTheme);
  }, [theme]);

  // When theme changes, update the document class. It is computed from the live media query, not from resolvedTheme
  // state, which still holds its initial value during the first commit and would flash the wrong theme.
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = resolveTheme(theme, mediaQuery.matches);
      const root = window.document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(resolved);
      root.style.setProperty('--bg-color', resolved === 'light' ? '#FFF1E5' : '#1A1A1A');
    };
    apply();
    mediaQuery.addEventListener('change', apply);
    return () => mediaQuery.removeEventListener('change', apply);
  }, [theme]);

  // Consumers style on `theme === 'dark'`; they get the theme on screen. The stored preference ('system' included)
  // stays internal.
  const value = {
    theme: resolvedTheme as Theme,
    setTheme: (next: Theme) => {
      // Only an explicit choice is stored; the deployment default is never written for the visitor.
      try { window.localStorage.setItem(storageKey, next); } catch { /* storage blocked: keep the in-memory choice */ }
      setTheme(next);
    },
    resolvedTheme,
  };

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  );
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext);

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider');

  return context;
};
