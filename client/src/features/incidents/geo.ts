import type { LatLngBounds } from 'leaflet';

// Leaflet longitudes keep growing past ±180 when the map is panned around the world
const wrapLng = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;

/** The API's bbox ("minLng,minLat,maxLng,maxLat"); minLng > maxLng crosses the antimeridian */
export function toBbox(
  bounds: Pick<LatLngBounds, 'getWest' | 'getEast' | 'getSouth' | 'getNorth'>,
): string {
  const west = bounds.getWest();
  const east = bounds.getEast();
  const whole = east - west >= 360;
  return [
    whole ? -180 : wrapLng(west),
    Math.max(-90, bounds.getSouth()),
    whole ? 180 : wrapLng(east),
    Math.min(90, bounds.getNorth()),
  ]
    .map((n) => n.toFixed(5))
    .join(',');
}
