import type { Sublet, ParsedAmenities } from '@/types';
import { localizedCity, localizedNeighborhood } from '@/lib/locationUtils';
import { displayBedrooms } from '@/lib/listingDisplay';
import { propertyTypeOf } from '@/lib/propertyType';
import { normalizeAmenities } from '@/utils/amenityHelpers';

// A short, calm name for a listing, built from public facts only, without AI:
// the one or two most appealing features the data really states, plus the
// area. "A balcony and a yard in Givatayim", "A bright studio in Florentin",
// "A two-bedroom near the beach in Bat Yam". Never claims what the data
// doesn't say: a feature is used only when the parsed post says yes, or the
// public summary says it plainly (and not after "no" or "without").
// Parking is used only when there is nothing better.

type Feature =
  | 'rooftop' | 'garden' | 'yard' | 'seaView' | 'balcony' | 'terrace'
  | 'pool' | 'beach' | 'park' | 'workspace' | 'gym' | 'parking';

/** Most appealing first. Pets, furnished and the rest go in "Good to know". */
const FEATURES: Feature[] = [
  'balcony', 'yard', 'garden', 'rooftop', 'seaView', 'terrace', 'beach', 'park', 'pool', 'workspace', 'gym', 'parking',
];

/** "Near the beach", "near a park": said after the rest, never as a noun. */
const NEAR: ReadonlySet<Feature> = new Set(['beach', 'park']);

// Summary phrases. Lowercase on purpose: "Kew Gardens" or "Wembley Park" are places, not features.
const SUMMARY: Partial<Record<Feature, RegExp>> = {
  rooftop: /\b(rooftop|roof terrace|roof balcony|private roof)\b/,
  garden: /\bgarden\b/,
  yard: /\b(back)?yard\b/,
  seaView: /\b(sea|ocean) views?\b|\bviews? of the (sea|ocean)\b/,
  terrace: /\bterrace\b/,
  beach: /\b(steps|minutes|a short walk|walking distance) (from|to) the (beach|sea)\b|\b(near|close to|next to|by) the beach\b/,
  park: /\b(steps|minutes|a short walk|walking distance) (from|to) (the |a )?park\b|\b(near|close to|next to|overlooking) (the |a )?park\b/,
};
const LIGHT = /\b(bright|sunny|sunlit|sun-filled|light-filled|full of (natural )?light|lots of (natural )?light|plenty of (natural )?light)\b/i;
const NEGATION = /\b(no|not|without|lacks?|isn't|doesn't)\b[^.,;]{0,24}$/i;

/** The summary is English. Anything else isn't read for features. */
function englishSummary(s: Sublet): string | null {
  const t = s.ai_summary?.trim();
  if (!t) return null;
  const latin = (t.match(/[A-Za-z]/g) ?? []).length;
  return latin > t.length * 0.5 ? t : null;
}

function says(text: string, re: RegExp): boolean {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
  for (const m of text.matchAll(g)) {
    const before = text.slice(Math.max(0, m.index - 40), m.index);
    if (!NEGATION.test(before)) return true;
  }
  return false;
}

interface Facts {
  features: Feature[];
  bright: boolean;
}

const AMENITY_FEATURES: ReadonlySet<Feature> = new Set(['rooftop', 'pool', 'workspace', 'gym', 'parking', 'balcony']);

function factsOf(s: Sublet): Facts {
  const a: ParsedAmenities = normalizeAmenities(s);
  const text = englishSummary(s);
  const area = localizedNeighborhood(s, 'en') ?? '';
  const has = (f: Feature): boolean => {
    if (AMENITY_FEATURES.has(f) && a[f as keyof ParsedAmenities] === true) return true;
    if (f === 'balcony' && s.apartment_details?.has_balcony === true) return true;
    if (f === 'beach' && /\bbeach\b/i.test(area)) return false; // the area already says it
    const re = SUMMARY[f];
    return !!(text && re && says(text, re));
  };
  let found = FEATURES.filter(has);
  if (found.includes('balcony')) found = found.filter(f => f !== 'terrace');
  if (found.includes('seaView')) found = found.filter(f => f !== 'beach');
  if (found.some(f => f !== 'parking')) found = found.filter(f => f !== 'parking');
  // At most two, and at most one "near".
  const out: Feature[] = [];
  for (const f of found) {
    if (out.length === 2) break;
    if (NEAR.has(f) && out.some(x => NEAR.has(x))) continue;
    out.push(f);
  }
  return { features: out, bright: !!(text && says(text, LIGHT)) };
}

/** The features a title uses, most appealing first. */
export function nameFeatures(s: Sublet): Feature[] {
  return factsOf(s).features;
}

type Subject = 'studio' | 'room' | 'shared' | 'beds' | 'home' | null;

function subjectOf(s: Sublet): { kind: Subject; beds: number | null } {
  const t = propertyTypeOf(s);
  if (t === 'studio') return { kind: 'studio', beds: null };
  if (t === 'private_room') return { kind: 'room', beds: null };
  if (t === 'shared_room') return { kind: 'shared', beds: null };
  const beds = displayBedrooms(s);
  if (t === 'entire') return beds && beds <= 5 ? { kind: 'beds', beds } : { kind: 'home', beds: null };
  return { kind: null, beds: null };
}

/** Neighbourhood values that aren't a place name: "Central", or a phrase like "between Noga and Florentin". */
const VAGUE_AREA = /^(central|center|centre|north|south|east|west|downtown|city cent(er|re))$/i;

/** The listing's area in the page language: a real neighbourhood name, else the city. */
export function areaName(s: Sublet, lang: string): string | null {
  // "Flea Market (Shuk Hapishpeshim)": the name in brackets is a second spelling, not needed in a title.
  const nb = localizedNeighborhood(s, lang)?.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
  if (nb && /\p{L}{2}/u.test(nb) && !VAGUE_AREA.test(nb) && !/^[a-z]/.test(nb)) return nb;
  return localizedCity(s, lang)?.trim() || null;
}

/** What the title says, so the card's next line can leave it out. */
export interface NameParts {
  /** The title names the kind of place and its size (studio, room, two-bedroom). */
  saysKind: boolean;
  /** The title names a neighbourhood rather than the city. */
  areaIsNeighbourhood: boolean;
}

export function nameParts(s: Sublet, lang: string): NameParts {
  const nouns = factsOf(s).features.filter(f => !NEAR.has(f));
  const { kind } = subjectOf(s);
  const area = areaName(s, lang);
  const city = localizedCity(s, lang)?.trim() || null;
  // Russian always starts with the kind; the others drop it when two features lead.
  const kindShown = lang === 'ru' || nouns.length < 2;
  return {
    saysKind: kindShown && (kind === 'studio' || kind === 'room' || kind === 'shared' || (kind === 'beds' && lang !== 'he' && lang !== 'ru')),
    areaIsNeighbourhood: !!area && area !== city,
  };
}

const cap = (t: string) => t.charAt(0).toLocaleUpperCase() + t.slice(1);

/** "Head, then near, then where", the same way in every language. */
function compose(
  facts: Facts,
  subject: string | null,
  word: Record<Feature, string>,
  join: (a: string, b: string) => string,
  withWord: string,
  fallback: string,
): string {
  const nouns = facts.features.filter(f => !NEAR.has(f)).map(f => word[f]);
  const nearF = facts.features.find(f => NEAR.has(f));
  let head: string;
  if (nouns.length === 2) head = cap(join(nouns[0], nouns[1]));
  else if (nouns.length === 1) head = subject ? `${subject} ${withWord} ${nouns[0]}` : cap(nouns[0]);
  else head = subject ?? fallback;
  return nearF ? `${head} ${word[nearF]}` : head;
}

// ─── English ─────────────────────────────────────────────────────────────────

const EN_FEATURE: Record<Feature, string> = {
  rooftop: 'a rooftop', garden: 'a garden', yard: 'a yard', seaView: 'a sea view', balcony: 'a balcony', terrace: 'a terrace',
  pool: 'a pool', beach: 'near the beach', park: 'near a park', workspace: 'a workspace', gym: 'a gym', parking: 'parking',
};
const EN_NUM = ['', 'one', 'two', 'three', 'four', 'five'];

function en(s: Sublet): string {
  const facts = factsOf(s);
  const { kind, beds } = subjectOf(s);
  const b = facts.bright ? 'bright ' : '';
  const subject =
    kind === 'studio' ? `A ${b}studio` : kind === 'room' ? `A ${b}room` : kind === 'shared' ? 'A shared room'
    : kind === 'beds' ? `A ${b}${EN_NUM[beds!]}-bedroom` : kind === 'home' ? `A ${b}home` : null;
  const a = areaName(s, 'en');
  const where = a ? (/\bbeach\b/i.test(a) ? ` by ${a}` : ` in ${a}`) : '';
  return `${compose(facts, subject, EN_FEATURE, (x, y) => `${x} and ${y}`, 'with', 'A place')}${where}`;
}

// ─── Hebrew ──────────────────────────────────────────────────────────────────

const HE_FEATURE: Record<Feature, string> = {
  rooftop: 'גג', garden: 'גינה', yard: 'חצר', seaView: 'נוף לים', balcony: 'מרפסת', terrace: 'מרפסת',
  pool: 'בריכה', beach: 'ליד הים', park: 'ליד פארק', workspace: 'פינת עבודה', gym: 'חדר כושר', parking: 'חניה',
};

function he(s: Sublet): string {
  const facts = factsOf(s);
  const { kind } = subjectOf(s);
  const b = facts.bright;
  const subject =
    kind === 'studio' ? `סטודיו${b ? ' מואר' : ''}` : kind === 'room' ? `חדר${b ? ' מואר' : ''}` : kind === 'shared' ? 'חדר משותף'
    : kind ? `דירה${b ? ' מוארת' : ''}` : null;
  const a = areaName(s, 'he');
  // The Hebrew "in" is a prefix; a name that doesn't start with a Hebrew letter gets a maqaf.
  const where = a ? (a.includes('חוף') ? ` ליד ${a}` : ` ${/^[\u05D0-\u05EA]/.test(a) ? 'ב' : 'ב־'}${a}`) : '';
  return `${compose(facts, subject, HE_FEATURE, (x, y) => `${x} ו${y}`, 'עם', 'דירה')}${where}`;
}

// ─── French ──────────────────────────────────────────────────────────────────

const FR_FEATURE: Record<Feature, string> = {
  rooftop: 'un toit-terrasse', garden: 'un jardin', yard: 'une cour', seaView: 'une vue sur la mer', balcony: 'un balcon',
  terrace: 'une terrasse', pool: 'une piscine', beach: 'près de la plage', park: 'près d’un parc', workspace: 'un coin bureau',
  gym: 'une salle de sport', parking: 'un parking',
};
/** French counts rooms, not bedrooms: one bedroom is a deux-pièces. */
const FR_PIECES = ['', 'deux', 'trois', 'quatre', 'cinq', 'six'];

function fr(s: Sublet): string {
  const facts = factsOf(s);
  const { kind, beds } = subjectOf(s);
  const m = facts.bright ? ' lumineux' : '';
  const subject =
    kind === 'studio' ? `Un studio${m}` : kind === 'room' ? `Une chambre${facts.bright ? ' lumineuse' : ''}` : kind === 'shared' ? 'Une chambre partagée'
    : kind === 'beds' ? `Un ${FR_PIECES[beds!]}-pièces${m}` : kind === 'home' ? `Un logement${m}` : null;
  const a = areaName(s, 'fr');
  const where = a ? ` à ${a}` : '';
  return `${compose(facts, subject, FR_FEATURE, (x, y) => `${x} et ${y}`, 'avec', 'Un logement')}${where}`;
}

// ─── Russian ─────────────────────────────────────────────────────────────────
// Place names can't be declined reliably, so the area follows a comma.

const RU_FEATURE: Record<Feature, string> = {
  rooftop: 'террасой на крыше', garden: 'садом', yard: 'двором', seaView: 'видом на море', balcony: 'балконом', terrace: 'террасой',
  pool: 'бассейном', beach: 'у моря', park: 'рядом с парком', workspace: 'рабочим местом', gym: 'спортзалом', parking: 'парковкой',
};

function ru(s: Sublet): string {
  const facts = factsOf(s);
  const { kind } = subjectOf(s);
  const b = facts.bright;
  const subject =
    kind === 'studio' ? (b ? 'Светлая студия' : 'Студия') : kind === 'room' ? (b ? 'Светлая комната' : 'Комната')
    : kind === 'shared' ? 'Общая комната' : b ? 'Светлая квартира' : 'Квартира';
  const nouns = facts.features.filter(f => !NEAR.has(f)).map(f => RU_FEATURE[f]);
  const nearF = facts.features.find(f => NEAR.has(f));
  let head = nouns.length ? `${subject} с ${nouns.join(' и ')}` : subject;
  if (nearF) head = `${head} ${RU_FEATURE[nearF]}`;
  const a = areaName(s, 'ru');
  return a ? `${head}, ${a}` : head;
}

/** The listing's name in the page language. */
export function listingName(s: Sublet, lang: string): string {
  switch (lang) {
    case 'he': return he(s);
    case 'fr': return fr(s);
    case 'ru': return ru(s);
    default: return en(s);
  }
}
