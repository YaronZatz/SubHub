// Affiliate placements (relocation services, movers). Empty until a real
// partner is signed: the slot renders nothing rather than a placeholder ad.
// Rules: always labelled "Partner", never styled like a listing, never on the
// map or inside the feed's time groups, and the disclosure says SubHub may earn a fee.

export interface Partner {
  id: string;
  /** Copy per UI language; the slot hides itself when the current language is missing. */
  copy: Partial<Record<string, { title: string; body: string; cta: string }>>;
  href: string;
  /** City names (lowercase, English) where this partner is shown; empty = everywhere. */
  cities: string[];
}

export const PARTNERS: Partner[] = [];

export function partnerFor(city: string | undefined, language: string): Partner | null {
  const c = (city ?? '').trim().toLowerCase();
  return PARTNERS.find(p => p.copy[language] && (p.cities.length === 0 || p.cities.includes(c))) ?? null;
}
