export const NAGPUR_CENTER = {
  lat: 21.1458,
  lng: 79.0882,
  zoom: 13,
};

// Approximate bounding box for Nagpur Metro Region validation hints
export const NAGPUR_BOUNDS = {
  minLat: 20.95,
  maxLat: 21.35,
  minLng: 78.85,
  maxLng: 79.3,
};

// Configurable freshness thresholds in minutes (env-overridable)
const recentMax = Number(import.meta.env.VITE_FRESHNESS_RECENT_MINUTES) || 10;
const agingMax = Number(import.meta.env.VITE_FRESHNESS_AGING_MINUTES) || 30;

export const FRESHNESS_THRESHOLDS = {
  recentMaxMinutes: recentMax,
  agingMaxMinutes: agingMax,
};

export const VEHICLE_TYPE_OPTIONS = [
  { value: '2-wheeler', label: '2-Wheeler' },
  { value: '4-wheeler', label: '4-Wheeler' },
  { value: 'ev', label: 'EV Charging' },
  { value: 'bicycle', label: 'Bicycle' },
];

export const FEE_TYPE_OPTIONS = [
  { value: 'free', label: 'Free' },
  { value: 'paid', label: 'Paid' },
  { value: 'unknown', label: 'Unknown' },
];

export const AVAILABILITY_OPTIONS = [
  { value: 'plenty', label: 'Plenty' },
  { value: 'few', label: 'Few' },
  { value: 'full', label: 'Full' },
  { value: 'unknown', label: 'Unknown' },
];

export const REPORT_CLIENT_COOLDOWN_MS = 60 * 1000; // 1 minute client-side guard
export const DUPLICATE_RADIUS_METERS = 80;
