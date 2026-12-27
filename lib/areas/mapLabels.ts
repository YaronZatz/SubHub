// Generated from lib/areas/data/tel-aviv-neighborhoods.json (area-weighted centre of each
// browse area's official neighbourhoods). Used to draw area names on the map above the
// price pins, so pins never hide where a place is. Seven well-spread areas, as in the
// design (design/screens/Map.html); nearby cities keep Google's own labels.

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
