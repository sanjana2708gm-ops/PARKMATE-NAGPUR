import { FRESHNESS_THRESHOLDS } from '../config/parkingConfig';

/**
 * Computes information freshness separately from availability.
 * @param {string|null} lastStatusAt - timestamptz ISO string
 * @returns {{ level: 'recent'|'aging'|'stale'|'unknown', label: string, ageMinutes: number|null, isReliable: boolean }}
 */
export function getFreshnessInfo(lastStatusAt) {
  if (!lastStatusAt) {
    return {
      level: 'unknown',
      label: 'No updates yet',
      ageMinutes: null,
      isReliable: false,
    };
  }

  const ts = new Date(lastStatusAt).getTime();
  if (Number.isNaN(ts)) {
    return {
      level: 'unknown',
      label: 'Unknown timestamp',
      ageMinutes: null,
      isReliable: false,
    };
  }

  const diffMs = Math.max(0, Date.now() - ts);
  const ageMinutes = Math.floor(diffMs / 60000);

  if (ageMinutes <= FRESHNESS_THRESHOLDS.recentMaxMinutes) {
    return {
      level: 'recent',
      label: ageMinutes <= 1 ? 'Updated just now' : `Recent (${ageMinutes}m ago)`,
      ageMinutes,
      isReliable: true,
    };
  }

  if (ageMinutes <= FRESHNESS_THRESHOLDS.agingMaxMinutes) {
    return {
      level: 'aging',
      label: `Aging (${ageMinutes}m ago)`,
      ageMinutes,
      isReliable: true,
    };
  }

  const hours = Math.floor(ageMinutes / 60);
  const label = hours >= 1 ? `Stale (${hours}h ago)` : `Stale (${ageMinutes}m ago)`;
  return {
    level: 'stale',
    label,
    ageMinutes,
    isReliable: false,
  };
}

export function formatUpdateSource(source) {
  if (source === 'attendant_updated') return 'Attendant-updated';
  if (source === 'community_reported') return 'Community-reported';
  return 'Unconfirmed source';
}
