"use strict";
// Pure geography helpers (no react-native / expo imports) so the Node test
// harness can compile and exercise this file directly.
Object.defineProperty(exports, "__esModule", { value: true });
exports.haversineKm = haversineKm;
exports.formatDistance = formatDistance;
exports.sortByDistance = sortByDistance;
const EARTH_RADIUS_KM = 6371;
function toRad(deg) {
    return (deg * Math.PI) / 180;
}
/** Great-circle distance in kilometres between two points (haversine). */
function haversineKm(a, b) {
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}
/**
 * Human-readable Vietnamese distance:
 * under 1 km -> metres rounded to the nearest 10 ("350 m"),
 * under 10 km -> one decimal with a comma ("1,2 km"),
 * otherwise -> whole kilometres ("12 km").
 */
function formatDistance(km) {
    if (km < 1) {
        const m = Math.round(km * 100) * 10;
        return `${m} m`;
    }
    if (km < 10) {
        return `${km.toFixed(1).replace('.', ',')} km`;
    }
    return `${Math.round(km)} km`;
}
/**
 * Attach the distance from `from` to every item and sort nearest-first.
 * Items whose coords lookup returns null/undefined keep their original
 * relative order and go last, with distanceKm = null.
 */
function sortByDistance(items, from, coordsOf) {
    const wrapped = items.map((item, index) => {
        const coords = coordsOf(item);
        return {
            item,
            index,
            distanceKm: coords ? haversineKm(from, coords) : null,
        };
    });
    wrapped.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null)
            return a.index - b.index;
        if (a.distanceKm === null)
            return 1;
        if (b.distanceKm === null)
            return -1;
        if (a.distanceKm !== b.distanceKm)
            return a.distanceKm - b.distanceKm;
        return a.index - b.index;
    });
    return wrapped.map(({ item, distanceKm }) => ({ item, distanceKm }));
}
