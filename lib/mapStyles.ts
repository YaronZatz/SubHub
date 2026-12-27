/**
 * Quiet basemap shared by every Google map (design/DESIGN.md, "Map"): sea, land
 * and park in the Sea mist colours, white streets, no business icons or transit.
 * Neighbourhood names are drawn by MapVisualizer itself, above the price pins,
 * so Google's own are turned off here.
 */
export const MAP_STYLES: google.maps.MapTypeStyle[] = [
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', stylers: [{ visibility: 'on' }] },
  { featureType: 'poi.park', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#DDE9DD' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#F3F5F2' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CFE3E9' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#5C6D74' }] },
  { featureType: 'water', elementType: 'labels.text.stroke', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#E3EAEA' }] },
  { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#F8ECDC' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#F0DCC2' }] },
  { featureType: 'road', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#7C8D94' }] },
  { featureType: 'road.local', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'road.arterial', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative', elementType: 'labels.text.fill', stylers: [{ color: '#5C6D74' }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ visibility: 'off' }] },
];

/** Around Tel Aviv: Google's town names off, MapVisualizer draws them clear of the pins. */
export const METRO_STYLES: google.maps.MapTypeStyle[] = [
  ...MAP_STYLES,
  { featureType: 'administrative.locality', elementType: 'labels', stylers: [{ visibility: 'off' }] },
];
