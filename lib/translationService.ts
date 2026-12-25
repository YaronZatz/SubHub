const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  he: 'Hebrew',
  es: 'Spanish',
  fr: 'French',
  it: 'Italian',
  ru: 'Russian',
  uk: 'Ukrainian',
  pt: 'Portuguese',
  de: 'German',
  zh: 'Chinese',
};

/**
 * Translation of one of a listing's public texts, by listing ID. The server reads the
 * text from the listing itself (see app/api/translate/route.ts); null when unavailable.
 */
export async function translateListing(
  listingId: string,
  targetLanguage: string,
  field: 'summary' | 'original' = 'summary',
): Promise<string | null> {
  if (!listingId) return null;

  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ listingId, targetLanguage, field }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.translation ?? null;
  } catch {
    return null;
  }
}

export { LANGUAGE_NAMES };
