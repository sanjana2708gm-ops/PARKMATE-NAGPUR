import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, AlertCircle } from 'lucide-react';
import Card from '../ui/Card';
import Badge from '../ui/Badge';
import AvailabilityBadge from './AvailabilityBadge';
import FreshnessBadge from './FreshnessBadge';
import { LegalStatusBadge, InfoVerifiedBadge } from './LegalStatusBadge';
import RestrictionBadges from './RestrictionBadges';
import { getFreshnessInfo } from '../../lib/freshness';

export default function ParkingCard({
  zone,
  distanceKm = null,
  showAdminStatus = false,
  recommendationReason = null,
}) {
  const freshness = getFreshnessInfo(zone.last_status_at);
  const uncertainAvailability = zone.availability_status === 'unknown' || !freshness.isReliable;

  return (
    <Card className="transition-shadow hover:shadow-md">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-charcoal-900">{zone.name}</h3>
            <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-charcoal-600">
              <MapPin className="h-3.5 w-3.5 text-brand-600" />
              {zone.area_landmark}
              {distanceKm !== null && (
                <span className="ml-1 text-charcoal-400">• {distanceKm.toFixed(1)} km away</span>
              )}
            </p>
          </div>
          <Badge tone={zone.fee_type === 'free' ? 'green' : 'charcoal'} className="capitalize shrink-0">
            {zone.fee_type || 'Unknown fee'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <LegalStatusBadge legalStatus={zone.legal_status} />
          {showAdminStatus && <InfoVerifiedBadge isVerified={zone.is_info_verified} />}
          <AvailabilityBadge
            status={zone.availability_status}
            availableSpaces={zone.available_spaces}
            totalCapacity={zone.total_capacity}
          />
        </div>

        <FreshnessBadge lastStatusAt={zone.last_status_at} updateSource={zone.update_source} />

        {recommendationReason && (
          <p className="rounded-xl bg-brand-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-brand-900">
            Why recommended: {recommendationReason}
          </p>
        )}

        {uncertainAvailability && (
          <p className="flex items-center gap-1.5 rounded-xl bg-charcoal-50 px-2.5 py-1.5 text-[11px] font-medium text-charcoal-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
            Availability unconfirmed or stale — treat as an estimate, not live sensor data.
          </p>
        )}

        <RestrictionBadges zone={zone} />

        <div className="flex items-center justify-between border-t border-charcoal-100 pt-2.5">
          <div className="flex flex-wrap gap-1">
            {(zone.vehicle_types || []).map((vt) => (
              <span
                key={vt}
                className="rounded-md bg-charcoal-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-charcoal-700"
              >
                {vt}
              </span>
            ))}
          </div>

          <Link
            to={`/parking/${zone.id}`}
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800"
          >
            View Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </Card>
  );
}
