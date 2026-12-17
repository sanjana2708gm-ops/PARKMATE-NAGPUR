import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { List, Map as MapIcon, MapPin, Search } from 'lucide-react';
import FilterBar from '../components/parking/FilterBar';
import ParkingCard from '../components/parking/ParkingCard';
import ParkingMapView from '../components/parking/ParkingMapView';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import { NAGPUR_CENTER } from '../config/parkingConfig';
import { getRecommendedZones, haversineDistanceKm, isZoneEligibleForRecommendation } from '../lib/recommendations';
import { fetchParkingZones } from '../services/parkingService';

export default function ParkingMapPage() {
  const [searchParams] = useSearchParams();
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mobileView, setMobileView] = useState('map');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [selectedZone, setSelectedZone] = useState(null);
  const [filters, setFilters] = useState({
    vehicleType: searchParams.get('vehicle') || 'all',
    feeType: 'all',
    availability: 'all',
    recommendedOnly: true,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await fetchParkingZones();
        if (active) setZones(data);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load parking map.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const filteredZones = useMemo(() => {
    const query = search.trim().toLowerCase();
    const base = zones.filter((zone) => {
      // Driver discovery map strictly shows only legally approved zones
      if (zone.legal_status !== 'approved') return false;
      if (query) {
        const matchesText =
          zone.name.toLowerCase().includes(query) ||
          zone.area_landmark.toLowerCase().includes(query);
        if (!matchesText) return false;
      }
      if (filters.vehicleType !== 'all' && !(zone.vehicle_types || []).includes(filters.vehicleType)) {
        return false;
      }
      if (filters.feeType !== 'all' && zone.fee_type !== filters.feeType) {
        return false;
      }
      if (filters.availability !== 'all' && zone.availability_status !== filters.availability) {
        return false;
      }
      if (
        filters.recommendedOnly &&
        !isZoneEligibleForRecommendation(zone, {
          vehicleType: filters.vehicleType === 'all' ? null : filters.vehicleType,
        })
      ) {
        return false;
      }
      return true;
    });

    if (filters.recommendedOnly) {
      return getRecommendedZones(base, {
        vehicleType: filters.vehicleType === 'all' ? null : filters.vehicleType,
      });
    }

    return base.map((z) => ({
      ...z,
      _distanceKm: haversineDistanceKm(NAGPUR_CENTER.lat, NAGPUR_CENTER.lng, z.latitude, z.longitude),
    }));
  }, [zones, search, filters]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-charcoal-900">Nagpur Parking Map</h1>
          <p className="text-xs text-charcoal-600">
            Drivers see only RLS-approved parking zones. Unapproved locations are hidden from public discovery.
          </p>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Button
            size="sm"
            variant={mobileView === 'map' ? 'primary' : 'secondary'}
            onClick={() => setMobileView('map')}
          >
            <MapIcon className="h-4 w-4" />
            Map
          </Button>
          <Button
            size="sm"
            variant={mobileView === 'list' ? 'primary' : 'secondary'}
            onClick={() => setMobileView('list')}
          >
            <List className="h-4 w-4" />
            List ({filteredZones.length})
          </Button>
        </div>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-charcoal-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by zone name or Nagpur landmark..."
          className="w-full rounded-xl border border-charcoal-200 bg-white py-2.5 pl-10 pr-4 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-brand-600 focus:outline-none"
        />
      </div>

      <FilterBar
        filters={filters}
        onChange={setFilters}
        onReset={() =>
          setFilters({
            vehicleType: 'all',
            feeType: 'all',
            availability: 'all',
            recommendedOnly: true,
          })
        }
      />

      {/* Availability Marker Legend */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-charcoal-200 bg-white px-3.5 py-2 text-xs text-charcoal-700">
        <span className="font-semibold text-charcoal-900">Marker Key (Reported Availability):</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-brand-500 ring-2 ring-brand-800" />
          Plenty
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-amber-800" />
          Few
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-rose-800" />
          Full / Closed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-charcoal-500 ring-2 ring-charcoal-800" />
          Unknown
        </span>
      </div>

      {error && <StatusBanner tone="error">{error}</StatusBanner>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`lg:col-span-7 ${mobileView === 'list' ? 'hidden lg:block' : 'block'}`}>
          <ParkingMapView
            zones={filteredZones}
            center={
              selectedZone
                ? { lat: selectedZone.latitude, lng: selectedZone.longitude }
                : NAGPUR_CENTER
            }
            zoom={selectedZone ? 15 : NAGPUR_CENTER.zoom}
            onSelectZone={setSelectedZone}
          />
          {selectedZone && (
            <div className="mt-3">
              <ParkingCard zone={selectedZone} distanceKm={selectedZone._distanceKm} />
            </div>
          )}
        </div>

        <div className={`space-y-3 lg:col-span-5 ${mobileView === 'map' ? 'hidden lg:block' : 'block'}`}>
          {loading ? (
            <div className="rounded-2xl border border-charcoal-200 bg-white p-8 text-center text-sm text-charcoal-500">
              Loading map zones...
            </div>
          ) : filteredZones.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="No Matching Zones"
              description="No approved parking zones match your active filters."
              action={
                <Link to="/report">
                  <Button size="sm">Report a Missing Spot</Button>
                </Link>
              }
            />
          ) : (
            <div className="max-h-[600px] space-y-3 overflow-y-auto pr-1">
              {filteredZones.map((zone) => (
                <ParkingCard
                  key={zone.id}
                  zone={zone}
                  distanceKm={zone._distanceKm}
                  recommendationReason={zone._recommendationReason}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
