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

const LOCATE_ERRORS: Record<number, string> = {
  1: 'Location access is blocked. Allow it for this site in your browser, then try again.',
  2: 'Your location is not available right now.',
  3: 'Finding your location took too long. Try again.',
};

/** The device's position from the browser, which asks the user for permission the first time */
export function locateUser(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('This browser cannot share your location.'));
    } else if (globalThis.isSecureContext === false) {
      // Browsers only share location with HTTPS pages (and localhost)
      reject(new Error('Your location can only be shared over a secure (HTTPS) connection.'));
    } else {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) =>
          resolve({
            // 6 decimals ≈ 10 cm, as when picking on the map
            latitude: Number(coords.latitude.toFixed(6)),
            longitude: Number(coords.longitude.toFixed(6)),
          }),
        (error) => reject(new Error(LOCATE_ERRORS[error.code] ?? 'Could not find your location.')),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
      );
    }
  });
}
