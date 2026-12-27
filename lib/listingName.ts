import type { Sublet, ParsedAmenities } from '@/types';
import { localizedCity, localizedNeighborhood } from '@/lib/locationUtils';
import { displayBedrooms } from '@/lib/listingDisplay';
import { propertyTypeOf } from '@/lib/propertyType';
import { normalizeAmenities } from '@/utils/amenityHelpers';

// A short, calm name for a listing, built from public facts only, without AI:
// the one or two most appealing features the data really states, plus the
// area. "A balcony and a rooftop in Florentin", "A studio in Florentin",
// "Two bedrooms with parking in Givatayim". Never claims what the data doesn't
// say: a feature is used only when the parsed post says yes.

type Feature = 'rooftop' | 'pool' | 'balcony' | 'workspace' | 'parking' | 'gym';

/** Most appealing first. Pets, furnished and the rest go in "Good to know". */
const FEATURES: Feature[] = ['rooftop', 'pool', 'balcony', 'workspace', 'parking', 'gym'];

export function nameFeatures(s: Sublet): Feature[] {
  const a: ParsedAmenities = normalizeAmenities(s);
  const has = (f: Feature) => a[f] === true || (f === 'balcony' && s.apartment_details?.has_balcony === true);
  return FEATURES.filter(has).slice(0, 2);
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
  const nb = localizedNeighborhood(s, lang)?.trim();
  if (nb && !VAGUE_AREA.test(nb) && !/^[a-z]/.test(nb)) return nb;
  return localizedCity(s, lang)?.trim() || null;
}

const cap = (t: string) => t.charAt(0).toLocaleUpperCase() + t.slice(1);

// ─── English ─────────────────────────────────────────────────────────────────

const EN_FEATURE: Record<Feature, string> = {
  rooftop: 'a rooftop', pool: 'a pool', balcony: 'a balcony', workspace: 'a workspace', parking: 'parking', gym: 'a gym',
};
const EN_NUM = ['', 'one', 'two', 'three', 'four', 'five'];

function en(s: Sublet): string {
  const f = nameFeatures(s).map(x => EN_FEATURE[x]);
  const { kind, beds } = subjectOf(s);
  const subject =
    kind === 'studio' ? 'A studio' : kind === 'room' ? 'A room' : kind === 'shared' ? 'A shared room'
    : kind === 'beds' ? `A ${EN_NUM[beds!]}-bedroom` : kind === 'home' ? 'A home' : null;
  const a = areaName(s, 'en');
  const where = a ? (/\bbeach\b/i.test(a) ? ` by ${a}` : ` in ${a}`) : '';
  let head: string;
  if (f.length === 2) head = cap(`${f[0]} and ${f[1]}`);
  else if (f.length === 1) head = subject ? `${subject} with ${f[0]}` : cap(f[0]);
  else head = subject ?? 'A place';
  return `${head}${where}`;
}

// ─── Hebrew ──────────────────────────────────────────────────────────────────

const HE_FEATURE: Record<Feature, string> = {
  rooftop: 'גג', pool: 'בריכה', balcony: 'מרפסת', workspace: 'פינת עבודה', parking: 'חניה', gym: 'חדר כושר',
};

function he(s: Sublet): string {
  const f = nameFeatures(s).map(x => HE_FEATURE[x]);
  const { kind } = subjectOf(s);
  const subject = kind === 'studio' ? 'סטודיו' : kind === 'room' ? 'חדר' : kind === 'shared' ? 'חדר משותף' : kind ? 'דירה' : null;
  const a = areaName(s, 'he');
  // The Hebrew "in" is a prefix; a name that doesn't start with a Hebrew letter gets a maqaf.
  const where = a ? (a.includes('חוף') ? ` ליד ${a}` : ` ${/^[\u05D0-\u05EA]/.test(a) ? 'ב' : 'ב־'}${a}`) : '';
  let head: string;
  if (f.length === 2) head = `${f[0]} ו${f[1]}`;
  else if (f.length === 1) head = subject ? `${subject} עם ${f[0]}` : f[0];
  else head = subject ?? 'דירה';
  return `${head}${where}`;
}

// ─── French ──────────────────────────────────────────────────────────────────

const FR_FEATURE: Record<Feature, string> = {
  rooftop: 'un toit-terrasse', pool: 'une piscine', balcony: 'un balcon', workspace: 'un coin bureau', parking: 'un parking', gym: 'une salle de sport',
};
/** French counts rooms, not bedrooms: one bedroom is a deux-pièces. */
const FR_PIECES = ['', 'deux', 'trois', 'quatre', 'cinq', 'six'];

function fr(s: Sublet): string {
  const f = nameFeatures(s).map(x => FR_FEATURE[x]);
  const { kind, beds } = subjectOf(s);
  const subject =
    kind === 'studio' ? 'Un studio' : kind === 'room' ? 'Une chambre' : kind === 'shared' ? 'Une chambre partagée'
    : kind === 'beds' ? `Un ${FR_PIECES[beds!]}-pièces` : kind === 'home' ? 'Un logement' : null;
  const a = areaName(s, 'fr');
  const where = a ? ` à ${a}` : '';
  let head: string;
  if (f.length === 2) head = cap(`${f[0]} et ${f[1]}`);
  else if (f.length === 1) head = subject ? `${subject} avec ${f[0]}` : cap(f[0]);
  else head = subject ?? 'Un logement';
  return `${head}${where}`;
}

// ─── Russian ─────────────────────────────────────────────────────────────────
// Place names can't be declined reliably, so the area follows a comma.

const RU_FEATURE: Record<Feature, string> = {
  rooftop: 'террасой на крыше', pool: 'бассейном', balcony: 'балконом', workspace: 'рабочим местом', parking: 'парковкой', gym: 'спортзалом',
};

function ru(s: Sublet): string {
  const f = nameFeatures(s).map(x => RU_FEATURE[x]);
  const { kind } = subjectOf(s);
  const subject = kind === 'studio' ? 'Студия' : kind === 'room' ? 'Комната' : kind === 'shared' ? 'Общая комната' : 'Квартира';
  const a = areaName(s, 'ru');
  const head = f.length ? `${subject} с ${f.join(' и ')}` : subject;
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
