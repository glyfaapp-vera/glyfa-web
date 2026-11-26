import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type LanguageCode = 'en' | 'ig' | 'yo' | 'ha';

export interface Language {
  code: LanguageCode;
  /** Short label on the picker button, e.g. "EN". */
  short: string;
  /** Name in the language itself, shown in the menu. */
  name: string;
  /**
   * Whether translations exist yet. Languages without them show "Soon" in the menu and
   * can't be picked, so nobody chooses Hausa and still sees English. Set to true once
   * that language's copy is added.
   */
  available: boolean;
}

export const LANGUAGES: readonly Language[] = [
  { code: 'en', short: 'EN', name: 'English', available: true },
  { code: 'ig', short: 'IG', name: 'Igbo', available: false },
  { code: 'yo', short: 'YO', name: 'Yorùbá', available: false },
  { code: 'ha', short: 'HA', name: 'Hausa', available: false },
];

const STORAGE_KEY = 'glyfa.language';

function readSavedLanguage(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    const match = LANGUAGES.find((language) => language.code === saved && language.available);
    return match?.code ?? 'en';
  } catch {
    // Storage can be blocked (private mode, some embedded browsers).
    return 'en';
  }
}

interface LanguageContextValue {
  language: Language;
  setLanguage: (code: LanguageCode) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useState<LanguageCode>(readSavedLanguage);

  useEffect(() => {
    // Lets screen readers and the browser pronounce and hyphenate correctly.
    document.documentElement.lang = code;
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // Not critical: the choice just won't be remembered next visit.
    }
  }, [code]);

  const language = LANGUAGES.find((item) => item.code === code) ?? LANGUAGES[0]!;

  return (
    <LanguageContext.Provider value={{ language, setLanguage: setCode }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useLanguage must be used inside <LanguageProvider>');
  return value;
}
