import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Compass, MapPin, PlusCircle, ShieldCheck, Clock, Search } from 'lucide-react';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import ParkingCard from '../components/parking/ParkingCard';
import { VEHICLE_TYPE_OPTIONS } from '../config/parkingConfig';
import { getRecommendedZones } from '../lib/recommendations';
import { fetchParkingZones } from '../services/parkingService';

export default function HomePage() {
  const navigate = useNavigate();
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [vehicleType, setVehicleType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await fetchParkingZones();
        if (active) setZones(data);
      } catch (err) {
        if (active) setError(err.message || 'Could not load parking zones.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const recommended = useMemo(() => {
    return getRecommendedZones(zones, {
      vehicleType: vehicleType === 'all' ? null : vehicleType,
    }).slice(0, 6);
  }, [zones, vehicleType]);

  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    if (vehicleType !== 'all') params.set('vehicle', vehicleType);
    navigate(`/map?${params.toString()}`);
  };

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-charcoal-900 px-5 py-8 text-white shadow-lg sm:px-8 sm:py-12">
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/20 px-3 py-1 text-xs font-semibold text-brand-200 ring-1 ring-brand-500/40">
            <Compass className="h-3.5 w-3.5" />
            Smart-City Parking Discovery • Nagpur
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Find Legally Approved Parking Across <span className="text-brand-400">Nagpur</span>
          </h1>
          <p className="text-sm leading-relaxed text-charcoal-300 sm:text-base">
            Discover verified parking zones with transparent availability, freshness timestamps (IST), and
            clear restriction notices — powered by attendants and the Nagpur community.
          </p>

          <form onSubmit={handleQuickSearch} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-charcoal-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search area or landmark (e.g., Sitabuldi, Dharampeth)..."
                className="w-full rounded-xl border border-charcoal-700 bg-charcoal-800 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-charcoal-400 focus:border-brand-500 focus:outline-none"
              />
            </div>
            <Button type="submit" size="md">
              <MapPin className="h-4 w-4" />
              Explore Map
            </Button>
            <Link to="/report">
              <Button variant="secondary" size="md" className="w-full sm:w-auto">
                <PlusCircle className="h-4 w-4" />
                Report Spot
              </Button>
            </Link>
          </form>
        </div>
      </section>

      {/* Transparency / Honest Data Notice */}
      <StatusBanner tone="info" title="Transparent Availability & Legal Approval">
        Only <strong>legally approved</strong>, open, and accessible parking zones appear as driver
        recommendations. Availability is <strong>attendant-updated</strong> or{' '}
        <strong>community-reported</strong> with <strong>Asia/Kolkata (IST)</strong> freshness indicators —
        never presented as live sensor feeds.
      </StatusBanner>

      {/* How It Works */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal-900">1. Legal Approval Gate</h2>
              <p className="mt-1 text-xs leading-relaxed text-charcoal-600">
                Information verification and legal parking approval are strictly separate. Unconfirmed or
                restricted locations are never recommended.
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal-900">2. Availability vs. Freshness</h2>
              <p className="mt-1 text-xs leading-relaxed text-charcoal-600">
                Every zone separates occupancy (Plenty / Few / Full) from update age (Recent 0–10m,
                Aging 10–30m, Stale &gt;30m).
              </p>
            </div>
          </div>
        </Card>
        <Card>
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <PlusCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-charcoal-900">3. Community + Attendants</h2>
              <p className="mt-1 text-xs leading-relaxed text-charcoal-600">
                Drivers can report spots or closures (moderated by admins), while assigned attendants log
                audited zone updates.
              </p>
            </div>
          </div>
        </Card>
      </section>

      {/* Recommended Parking Zones */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-charcoal-900">Recommended Parking Zones</h2>
            <p className="text-xs text-charcoal-600">
              Filtered strictly to legally approved, open, unrestricted zones ranked by availability,
              freshness, and distance.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setVehicleType('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                vehicleType === 'all'
                  ? 'bg-charcoal-900 text-white'
                  : 'bg-white text-charcoal-700 border border-charcoal-200'
              }`}
            >
              All
            </button>
            {VEHICLE_TYPE_OPTIONS.map((vt) => (
              <button
                key={vt.value}
                type="button"
                onClick={() => setVehicleType(vt.value)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                  vehicleType === vt.value
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-charcoal-700 border border-charcoal-200'
                }`}
              >
                {vt.label}
              </button>
            ))}
          </div>
        </div>

        {error && <StatusBanner tone="error">{error}</StatusBanner>}

        {loading ? (
          <Card className="py-10 text-center text-sm text-charcoal-500">
            Loading approved Nagpur parking zones...
          </Card>
        ) : recommended.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No Approved Parking Zones Available Yet"
            description="No legally approved and unrestricted Nagpur parking zones match your current filter, or your Supabase database has not been populated yet."
            action={
              <Link to="/report">
                <Button>Submit a Parking Location</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {recommended.map((zone) => (
              <ParkingCard
                key={zone.id}
                zone={zone}
                distanceKm={zone._distanceKm}
                recommendationReason={zone._recommendationReason}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
