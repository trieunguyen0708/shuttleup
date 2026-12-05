import * as Location from 'expo-location';
import { useCallback, useState } from 'react';

import type { GeoPoint } from './geo';

export type LocationStatus = 'idle' | 'requesting' | 'ready' | 'denied' | 'error';

// Shared in-memory geocode cache (address -> point, null = looked up, not
// found) so courts and shops with the same address geocode only once.
const geocodeCache = new Map<string, GeoPoint | null>();

/**
 * Resolve a free-text address to coordinates via the platform geocoder.
 * Returns null on any failure (no result, no geocoder, offline…) — callers
 * simply show no distance for that entry. Results are cached in memory.
 */
export async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  const key = address.trim();
  if (!key) return null;
  const cached = geocodeCache.get(key);
  if (cached !== undefined) return cached;
  let point: GeoPoint | null = null;
  try {
    const results = await Location.geocodeAsync(key);
    if (results.length > 0) {
      point = { lat: results[0].latitude, lng: results[0].longitude };
    }
  } catch {
    point = null;
  }
  geocodeCache.set(key, point);
  return point;
}

export interface UseLocation {
  status: LocationStatus;
  position: GeoPoint | null;
  /** Ask for permission (if needed) and read the current position. */
  requestAndGetPosition: () => Promise<GeoPoint | null>;
  geocodeAddress: (address: string) => Promise<GeoPoint | null>;
}

/**
 * Foreground-location hook. Every failure lands in `status`
 * ('denied' | 'error') instead of throwing, so the UI can degrade to the
 * normal, un-sorted lists.
 */
export function useLocation(): UseLocation {
  const [status, setStatus] = useState<LocationStatus>('idle');
  const [position, setPosition] = useState<GeoPoint | null>(null);

  const requestAndGetPosition = useCallback(async (): Promise<GeoPoint | null> => {
    setStatus('requesting');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus('denied');
        return null;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const point: GeoPoint = { lat: loc.coords.latitude, lng: loc.coords.longitude };
      setPosition(point);
      setStatus('ready');
      return point;
    } catch {
      setStatus('error');
      return null;
    }
  }, []);

  return { status, position, requestAndGetPosition, geocodeAddress };
}
