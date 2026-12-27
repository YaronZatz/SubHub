"use client";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Language } from '../types';
import { isVisibleLanguage, visibleLanguageOr } from '../lib/languages';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(Language.EN);

  useEffect(() => {
    try {
      // A saved language that is hidden (or unknown) falls back to English.
      const saved = localStorage.getItem('subhub_lang');
      if (saved) {
        const lang = visibleLanguageOr(saved);
        if (lang !== saved) localStorage.setItem('subhub_lang', lang);
        setLanguageState(lang);
      }
    } catch {
      // localStorage unavailable
    }
  }, []);

  // Keep <html lang/dir> in sync with the language — including the one restored
  // from localStorage on load, so Hebrew pages are RTL after a reload too.
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === Language.HE ? 'rtl' : 'ltr';
  }, [language]);

  const setLanguage = (requested: Language) => {
    const lang = isVisibleLanguage(requested) ? requested : Language.EN;
    setLanguageState(lang);
    if (typeof window !== 'undefined') {
      try { localStorage.setItem('subhub_lang', lang); } catch { /* storage unavailable */ }
    }
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
