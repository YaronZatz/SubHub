import type { Filters } from '@/types';
import type { AlertCriteria } from '@/services/alertsService';
import type { CityConfig } from '@/lib/areas/cities';
import { getArea } from '@/lib/areas/cities';
import { translations } from '@/translations';
import { homeCopy } from '@/lib/homeCopy';
import { PRICE_MAX_ILS, isPriceRangeActive, priceToDisplay } from '@/lib/listingFilters';
import { intlLocale } from '@/lib/languages';

/** The search the visitor is looking at, as stored on the alerts early list. */
export function alertCriteriaFrom(filters: Filters, city: CityConfig | null, searchQuery: string): AlertCriteria {
  const priceOn = isPriceRangeActive(filters);
  const query = searchQuery.trim().slice(0, 200);
  return {
    city: city?.slug ?? (filters.city?.trim() || null),
    area: city && filters.area ? filters.area : null,
    type: filters.type ?? null,
    minPrice: priceOn && filters.minPrice > 0 ? filters.minPrice : null,
    maxPrice: priceOn && filters.maxPrice < PRICE_MAX_ILS ? filters.maxPrice : null,
    startDate: filters.startDate || null,
    endDate: filters.endDate || null,
    minRooms: filters.minRooms ?? null,
    query: query || null,
  };
}

/** Short labels describing the search, in one language, for the alerts sheet. */
export function alertCriteriaChips(c: AlertCriteria, city: CityConfig | null, language: string, currency: string): string[] {
  const copy = homeCopy(language);
  const t = translations[language as keyof typeof translations] ?? translations.en;
  const he = language === 'he';
  const chips: string[] = [];

  if (city) {
    const area = c.area ? getArea(city, c.area) : null;
    chips.push(area ? (he ? area.he : area.en) : (he ? city.he : city.en));
  } else if (c.city) {
    chips.push(c.city);
  }
  if (c.type) chips.push((t.subletTypes as Record<string, string>)[c.type] ?? c.type);

  const date = (iso: string) => new Intl.DateTimeFormat(intlLocale(language), { month: 'short', day: 'numeric' })
    .format(new Date(`${iso}T12:00:00`));
  if (c.startDate && c.endDate) chips.push(copy.critDates(date(c.startDate), date(c.endDate)));
  else if (c.startDate) chips.push(copy.critDateFrom(date(c.startDate)));

  const money = (ils: number) => new Intl.NumberFormat(intlLocale(language), { style: 'currency', currency, maximumFractionDigits: 0 })
    .format(priceToDisplay(ils, currency));
  if (c.minPrice != null && c.maxPrice != null) chips.push(copy.priceBetween(money(c.minPrice), money(c.maxPrice)));
  else if (c.maxPrice != null) chips.push(copy.priceUpTo(money(c.maxPrice)));
  else if (c.minPrice != null) chips.push(copy.priceAndUp(money(c.minPrice)));

  if (c.minRooms) chips.push(copy.critBedrooms(c.minRooms));
  if (c.query && c.query !== chips[0]) chips.push(copy.critSearch(c.query));
  return chips;
}
