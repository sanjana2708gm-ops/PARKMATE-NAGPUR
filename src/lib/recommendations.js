import { NAGPUR_CENTER } from '../config/parkingConfig';
import { getCurrentISTClock } from './datetime';
import { getFreshnessInfo } from './freshness';

/**
 * Haversine distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/**
 * Checks whether a zone is currently open based on operating_hours jsonb in IST.
 * If operating_hours is null/unspecified, returns true (not known to be closed).
 */
export function isZoneWithinOperatingHours(operatingHours) {
  if (!operatingHours || operatingHours.is_24h) return true;
  const openMin = parseMinutes(operatingHours.open);
  const closeMin = parseMinutes(operatingHours.close);
  if (openMin === null || closeMin === null) return true;

  const { minutesOfDay } = getCurrentISTClock();
  if (openMin <= closeMin) {
    return minutesOfDay >= openMin && minutesOfDay <= closeMin;
  }
  // Overnight window (e.g., 18:00 to 06:00)
  return minutesOfDay >= openMin || minutesOfDay <= closeMin;
}

/**
 * Mandatory eligibility gate for driver recommendations.
 * Legal approval is a strict prerequisite — never a ranking score.
 */
export function isZoneEligibleForRecommendation(zone, options = {}) {
  if (!zone) return false;
  if (zone.legal_status !== 'approved') return false;
  if (zone.is_temporarily_closed) return false;
  if (zone.is_emergency_restricted) return false;
  if (zone.is_resident_only && !options.allowResidentOnly) return false;
  if (!isZoneWithinOperatingHours(zone.operating_hours)) return false;

  if (options.vehicleType && Array.isArray(zone.vehicle_types)) {
    if (!zone.vehicle_types.includes(options.vehicleType)) return false;
  }

  return true;
}

const AVAILABILITY_RANK = {
  plenty: 3,
  few: 2,
  unknown: 1,
  full: 0,
};

const FRESHNESS_RANK = {
  recent: 3,
  aging: 2,
  stale: 1,
  unknown: 0,
};

/**
 * Filters to strictly eligible zones and ranks them by availability, freshness, and distance.
 */
export function getRecommendedZones(zones = [], options = {}) {
  const originLat = options.lat ?? NAGPUR_CENTER.lat;
  const originLng = options.lng ?? NAGPUR_CENTER.lng;

  return zones
    .filter((zone) => isZoneEligibleForRecommendation(zone, options))
    .map((zone) => {
      const freshness = getFreshnessInfo(zone.last_status_at);
      const distanceKm = haversineDistanceKm(originLat, originLng, zone.latitude, zone.longitude);
      const hasReliableAvailability =
        zone.availability_status !== 'unknown' && freshness.isReliable;

      const availLabel =
        zone.availability_status === 'plenty'
          ? 'Plenty of spaces'
          : zone.availability_status === 'few'
          ? 'Few spaces left'
          : zone.availability_status === 'full'
          ? 'Currently reported full'
          : 'Availability unconfirmed';

      const reasonParts = ['Legally approved', availLabel, freshness.label, `${distanceKm.toFixed(1)} km away`];

      return {
        ...zone,
        _freshness: freshness,
        _distanceKm: distanceKm,
        _hasReliableAvailability: hasReliableAvailability,
        _recommendationReason: reasonParts.join(' • '),
      };
    })
    .sort((a, b) => {
      // 1. Availability rank (never put 'full' ahead of open/unknown)
      const availDiff =
        (AVAILABILITY_RANK[b.availability_status] ?? 0) -
        (AVAILABILITY_RANK[a.availability_status] ?? 0);
      if (availDiff !== 0) return availDiff;

      // 2. Freshness rank
      const freshDiff =
        (FRESHNESS_RANK[b._freshness.level] ?? 0) -
        (FRESHNESS_RANK[a._freshness.level] ?? 0);
      if (freshDiff !== 0) return freshDiff;

      // 3. Nearest distance
      return a._distanceKm - b._distanceKm;
    });
}
