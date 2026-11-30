import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type LanguageCode = 'en' | 'ig' | 'yo' | 'ha';

export interface Language {
  code: LanguageCode;
  /** picker button label */
  short: string;
  /** native name, shown in the menu */
  name: string;
  /**
   * false = shows "Soon" and can't be picked, so nobody chooses Hausa and gets English.
   * Flip once the copy exists.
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
    // can be blocked in private mode / some webviews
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
    // screen reader pronunciation + hyphenation
    document.documentElement.lang = code;
    try {
      window.localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // fine, just won't be remembered next visit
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
