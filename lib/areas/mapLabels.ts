// Generated from lib/areas/data/tel-aviv-neighborhoods.json (area-weighted centre of each
// browse area's official neighbourhoods). Used to draw area names on the map above the
// price pins, so pins never hide where a place is. Seven well-spread areas, as in the
// design (design/screens/Map.html). Town names follow below.

export interface AreaLabel { slug: string; he: string; en: string; lat: number; lng: number }

export const MAP_AREA_LABELS: AreaLabel[] = [
  { slug: 'old-north', he: 'הצפון הישן', en: 'Old North', lat: 32.08503, lng: 34.77564 },
  { slug: 'lev-tel-aviv', he: 'לב תל אביב', en: 'Lev Tel Aviv', lat: 32.06864, lng: 34.77385 },
  { slug: 'florentin', he: 'פלורנטין', en: 'Florentin', lat: 32.05755, lng: 34.76927 },
  { slug: 'montefiore', he: 'מונטיפיורי', en: 'Montefiore', lat: 32.06801, lng: 34.78867 },
  { slug: 'jaffa', he: 'יפו', en: 'Jaffa', lat: 32.04319, lng: 34.75536 },
  { slug: 'yad-eliyahu', he: 'יד אליהו', en: 'Yad Eliyahu', lat: 32.05871, lng: 34.79341 },
  { slug: 'ramat-aviv', he: 'רמת אביב', en: 'Ramat Aviv', lat: 32.11818, lng: 34.79909 },
];

/**
 * Town names around Tel Aviv. Google's own town labels sit under the price pins,
 * so in this area the map turns them off (lib/mapStyles.ts METRO_STYLES) and
 * draws these instead, moved to a free spot or left out, never under a pin.
 */
export const MAP_CITY_LABELS: AreaLabel[] = [
  { slug: 'tel-aviv', he: 'תל אביב', en: 'Tel Aviv', lat: 32.0853, lng: 34.7818 },
  { slug: 'ramat-gan', he: 'רמת גן', en: 'Ramat Gan', lat: 32.0684, lng: 34.8248 },
  { slug: 'givatayim', he: 'גבעתיים', en: 'Givatayim', lat: 32.0714, lng: 34.8102 },
  { slug: 'bnei-brak', he: 'בני ברק', en: 'Bnei Brak', lat: 32.0840, lng: 34.8340 },
  { slug: 'holon', he: 'חולון', en: 'Holon', lat: 32.0158, lng: 34.7874 },
  { slug: 'bat-yam', he: 'בת ים', en: 'Bat Yam', lat: 32.0171, lng: 34.7500 },
  { slug: 'herzliya', he: 'הרצליה', en: 'Herzliya', lat: 32.1624, lng: 34.8447 },
  { slug: 'ramat-hasharon', he: 'רמת השרון', en: 'Ramat HaSharon', lat: 32.1460, lng: 34.8394 },
];

/** Where MAP_CITY_LABELS replace Google's town names. */
export const METRO_BOUNDS = { south: 31.95, north: 32.2, west: 34.7, east: 34.9 };
