import { BadgeCheck, Clock, Ban, ShieldAlert } from 'lucide-react';
import Badge from '../ui/Badge';

export function LegalStatusBadge({ legalStatus }) {
  if (legalStatus === 'approved') {
    return (
      <Badge tone="green">
        <BadgeCheck className="h-3.5 w-3.5" />
        Legally Approved
      </Badge>
    );
  }
  if (legalStatus === 'not_permitted') {
    return (
      <Badge tone="red">
        <Ban className="h-3.5 w-3.5" />
        Not Permitted
      </Badge>
    );
  }
  return (
    <Badge tone="amber">
      <Clock className="h-3.5 w-3.5" />
      Awaiting Official Confirmation
    </Badge>
  );
}

export function InfoVerifiedBadge({ isVerified }) {
  if (isVerified) {
    return (
      <Badge tone="charcoal">
        Info Verified
      </Badge>
    );
  }
  return (
    <Badge tone="amber">
      <ShieldAlert className="h-3.5 w-3.5" />
      Info Unverified
    </Badge>
  );
}
