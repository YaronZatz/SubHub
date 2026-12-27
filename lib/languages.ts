import { Language } from '../types';

/**
 * Languages offered in the language pickers. The other languages stay in the code
 * (Language enum, translations.ts) but are hidden until all their copy exists.
 * To show one again, add it here and give it a version of every copy module
 * (homeCopy, accountCopy, howItWorksCopy, legalCopy).
 */
export const VISIBLE_LANGUAGES: readonly Language[] = [Language.EN, Language.HE, Language.FR, Language.RU];

export function isVisibleLanguage(value: string | null | undefined): value is Language {
  return !!value && (VISIBLE_LANGUAGES as readonly string[]).includes(value);
}

/** A saved or requested language, or English when it is hidden or unknown. */
export function visibleLanguageOr(value: string | null | undefined): Language {
  return isVisibleLanguage(value) ? value : Language.EN;
}

const INTL_LOCALE: Record<string, string> = { en: 'en-US', he: 'he-IL', fr: 'fr-FR', ru: 'ru-RU' };

/** Locale for Intl date, number and currency formatting, matching the page language. */
export function intlLocale(language: string | null | undefined): string {
  return INTL_LOCALE[visibleLanguageOr(language)];
}
