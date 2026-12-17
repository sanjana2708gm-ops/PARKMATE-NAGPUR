import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink, MapPin, PlusCircle } from 'lucide-react';
import AvailabilityBadge from '../components/parking/AvailabilityBadge';
import FreshnessBadge from '../components/parking/FreshnessBadge';
import { InfoVerifiedBadge, LegalStatusBadge } from '../components/parking/LegalStatusBadge';
import ParkingMapView from '../components/parking/ParkingMapView';
import RestrictionBadges from '../components/parking/RestrictionBadges';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import StatusBanner from '../components/ui/StatusBanner';
import { formatISTDateTime } from '../lib/datetime';
import { fetchAttendantLogsForZone } from '../services/auditService';
import { fetchParkingZoneById } from '../services/parkingService';

export default function ParkingDetailsPage() {
  const { id } = useParams();
  const [zone, setZone] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const z = await fetchParkingZoneById(id);
        if (!active) return;
        setZone(z);
        if (z) {
          const l = await fetchAttendantLogsForZone(z.id);
          if (active) setLogs(l);
        }
      } catch (err) {
        if (active) setError(err.message || 'Could not load parking zone details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <Card className="py-12 text-center text-sm text-charcoal-500">
        Loading parking zone details...
      </Card>
    );
  }

  if (error) {
    return <StatusBanner tone="error">{error}</StatusBanner>;
  }

  if (!zone) {
    return (
      <EmptyState
        icon={MapPin}
        title="Parking Zone Not Found or Not Publicly Approved"
        description="This zone either does not exist or is awaiting official legal confirmation and is restricted from public view."
        action={
          <Link to="/map">
            <Button>Back to Parking Map</Button>
          </Link>
        }
      />
    );
  }

  const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${zone.latitude},${zone.longitude}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/map"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-charcoal-700 hover:text-charcoal-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Map
        </Link>
        <div className="flex gap-2">
          <Link to={`/report?zoneId=${zone.id}`}>
            <Button variant="secondary" size="sm">
              <PlusCircle className="h-4 w-4" />
              Report Status
            </Button>
          </Link>
          <a href={googleMapsUrl} target="_blank" rel="noreferrer">
            <Button size="sm">
              Open in Google Maps
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
        </div>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold text-charcoal-900">{zone.name}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-charcoal-600">
              <MapPin className="h-4 w-4 text-brand-600" />
              {zone.area_landmark}
            </p>
            <p className="mt-0.5 text-xs text-charcoal-500">
              Coordinates: {zone.latitude.toFixed(5)}, {zone.longitude.toFixed(5)}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <LegalStatusBadge legalStatus={zone.legal_status} />
            <InfoVerifiedBadge isVerified={zone.is_info_verified} />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <AvailabilityBadge
            status={zone.availability_status}
            availableSpaces={zone.available_spaces}
            totalCapacity={zone.total_capacity}
          />
          <FreshnessBadge lastStatusAt={zone.last_status_at} updateSource={zone.update_source} />
        </div>

        <RestrictionBadges zone={zone} />

        {zone.is_temporarily_closed && zone.closure_reason && (
          <StatusBanner tone="error" title="Temporary Closure Notice">
            {zone.closure_reason}
          </StatusBanner>
        )}

        <div className="grid grid-cols-1 gap-4 border-t border-charcoal-100 pt-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-charcoal-500">Fee Structure</p>
            <p className="mt-1 font-semibold capitalize text-charcoal-900">
              {zone.fee_type} {zone.fee_details ? `— ${zone.fee_details}` : ''}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-charcoal-500">Allowed Vehicles</p>
            <p className="mt-1 font-semibold capitalize text-charcoal-900">
              {(zone.vehicle_types || []).join(', ')}
            </p>
            {zone.vehicle_restrictions && (
              <p className="mt-0.5 text-xs text-charcoal-600">{zone.vehicle_restrictions}</p>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold uppercase text-charcoal-500">Legal Approval Record</p>
            <p className="mt-1 text-xs font-medium text-charcoal-800">
              {zone.legal_approval_source || 'Not recorded'}
            </p>
            {zone.legal_approved_at && (
              <p className="text-[11px] text-charcoal-500">
                Approved: {formatISTDateTime(zone.legal_approved_at)}
              </p>
            )}
          </div>
        </div>

        {zone.notes && (
          <div className="rounded-xl bg-charcoal-50 p-3 text-xs text-charcoal-700">
            <span className="font-semibold">Notes:</span> {zone.notes}
          </div>
        )}
      </Card>

      <ParkingMapView
        zones={[zone]}
        center={{ lat: zone.latitude, lng: zone.longitude }}
        zoom={16}
        heightClass="h-64 sm:h-80"
      />

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-charcoal-900">Recent Attendant Update Logs (IST)</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-charcoal-500">No attendant logs recorded for this zone yet.</p>
        ) : (
          <div className="divide-y divide-charcoal-100">
            {logs.map((log) => (
              <div key={log.id} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-xs">
                  <span className="font-bold capitalize text-charcoal-900">{log.new_availability}</span>
                  {log.new_spaces !== null && (
                    <span className="ml-1.5 text-charcoal-600">({log.new_spaces} spaces)</span>
                  )}
                  {log.note && <p className="mt-0.5 text-charcoal-600">{log.note}</p>}
                </div>
                <span className="text-[11px] font-medium text-charcoal-500">
                  {formatISTDateTime(log.created_at)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
