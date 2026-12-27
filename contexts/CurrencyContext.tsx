"use client";
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { CurrencyCode } from '../types';
import { loadRates } from '../lib/currencyService';

interface CurrencyContextType {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

/**
 * Shekels by default in every language. The old header switched the currency
 * with the language and saved it under 'subhub_currency', so that value can't
 * tell a visitor's own choice from an automatic one: a new key starts everyone
 * on shekels once, and from then on only the visitor's own pick is kept.
 */
const STORAGE_KEY = 'subhub_currency_v2';

export const CurrencyProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // 1. אתחול עם ערך ברירת מחדל בטוח (ללא גישה ל-localStorage)
  const [currency, setCurrencyState] = useState<CurrencyCode>(CurrencyCode.ILS);

  // 2. טעינת הערך מהדפדפן רק לאחר שהרכיב עלה (Mount) + fetch live exchange rates
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setCurrencyState(saved as CurrencyCode);
      }
    } catch (error) {
      console.error('Failed to access localStorage:', error);
    }
    // Pre-load live exchange rates into module cache
    loadRates();
  }, []);

  const setCurrency = (code: CurrencyCode) => {
    setCurrencyState(code);
    // בדיקת הגנה ליתר ביטחון
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, code);
    }
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrency = () => {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error('useCurrency must be used within a CurrencyProvider');
  }
  return context;
};