import { AlertOctagon, Clock, Home, ShieldAlert } from 'lucide-react';
import Badge from '../ui/Badge';

export default function RestrictionBadges({ zone }) {
  if (!zone) return null;

  const hoursLabel = zone.operating_hours?.is_24h
    ? '24 Hours'
    : zone.operating_hours?.open && zone.operating_hours?.close
    ? `${zone.operating_hours.open}–${zone.operating_hours.close} IST`
    : null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {zone.is_temporarily_closed && (
        <Badge tone="red">
          <AlertOctagon className="h-3.5 w-3.5" />
          Temporarily Closed
        </Badge>
      )}
      {zone.is_emergency_restricted && (
        <Badge tone="red">
          <ShieldAlert className="h-3.5 w-3.5" />
          Emergency Access Restricted
        </Badge>
      )}
      {zone.is_resident_only && (
        <Badge tone="amber">
          <Home className="h-3.5 w-3.5" />
          Resident Access Only
        </Badge>
      )}
      {hoursLabel && (
        <Badge tone="charcoal">
          <Clock className="h-3 w-3" />
          {hoursLabel}
        </Badge>
      )}
    </div>
  );
}
