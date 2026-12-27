import type { ParsedAmenities } from '@/types';
import { intlLocale } from '@/lib/languages';

// "Good to know" lists the home's amenities as one line of text, no icons.
// Furnished, pets and bills have rows of their own, so they aren't repeated here.

type Key = Exclude<keyof ParsedAmenities, 'furnished' | 'petFriendly' | 'utilitiesIncluded' | 'smokingAllowed' | 'other'>;
const ORDER: Key[] = ['wifi', 'ac', 'heating', 'washer', 'dryer', 'dishwasher', 'kitchen', 'balcony', 'rooftop', 'elevator', 'parking', 'workspace', 'privateBathroom', 'storage', 'gym', 'pool'];

const WORDS: Record<string, { label: string; words: Record<Key, string> }> = {
  en: {
    label: 'In the home',
    words: {
      wifi: 'Wi-Fi', ac: 'air conditioning', heating: 'heating', washer: 'washing machine', dryer: 'dryer', dishwasher: 'dishwasher',
      kitchen: 'kitchen', balcony: 'balcony', rooftop: 'rooftop', elevator: 'elevator', parking: 'parking', workspace: 'workspace',
      privateBathroom: 'private bathroom', storage: 'storage', gym: 'gym', pool: 'pool',
    },
  },
  he: {
    label: 'בבית',
    words: {
      wifi: 'Wi-Fi', ac: 'מזגן', heating: 'חימום', washer: 'מכונת כביסה', dryer: 'מייבש כביסה', dishwasher: 'מדיח כלים',
      kitchen: 'מטבח', balcony: 'מרפסת', rooftop: 'גג', elevator: 'מעלית', parking: 'חניה', workspace: 'פינת עבודה',
      privateBathroom: 'חדר רחצה פרטי', storage: 'מחסן', gym: 'חדר כושר', pool: 'בריכה',
    },
  },
  fr: {
    label: 'Sur place',
    words: {
      wifi: 'Wi-Fi', ac: 'climatisation', heating: 'chauffage', washer: 'lave-linge', dryer: 'sèche-linge', dishwasher: 'lave-vaisselle',
      kitchen: 'cuisine', balcony: 'balcon', rooftop: 'toit-terrasse', elevator: 'ascenseur', parking: 'parking', workspace: 'coin bureau',
      privateBathroom: 'salle de bain privée', storage: 'rangement', gym: 'salle de sport', pool: 'piscine',
    },
  },
  ru: {
    label: 'Есть',
    words: {
      wifi: 'Wi-Fi', ac: 'кондиционер', heating: 'отопление', washer: 'стиральная машина', dryer: 'сушилка', dishwasher: 'посудомоечная машина',
      kitchen: 'кухня', balcony: 'балкон', rooftop: 'терраса на крыше', elevator: 'лифт', parking: 'парковка', workspace: 'рабочее место',
      privateBathroom: 'отдельная ванная', storage: 'кладовка', gym: 'спортзал', pool: 'бассейн',
    },
  },
};

/** { label: 'In the home', value: 'Wi-Fi, air conditioning, balcony and parking.' } or null. */
export function amenityLine(a: Partial<ParsedAmenities>, lang: string): { label: string; value: string } | null {
  const w = WORDS[lang] ?? WORDS.en;
  const items = ORDER.filter(k => a[k] === true).map(k => w.words[k]);
  if (!items.length) return null;
  // en-GB: "balcony and parking", no serial comma, as in the rest of the copy.
  const text = new Intl.ListFormat(lang === 'en' ? 'en-GB' : intlLocale(lang), { style: 'long', type: 'conjunction' }).format(items);
  return { label: w.label, value: `${text.charAt(0).toLocaleUpperCase(intlLocale(lang))}${text.slice(1)}.` };
}
