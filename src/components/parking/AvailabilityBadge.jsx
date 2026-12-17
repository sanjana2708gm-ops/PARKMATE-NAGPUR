import Badge from '../ui/Badge';

const CONFIG = {
  plenty: { label: 'Plenty of Spaces', tone: 'green' },
  few: { label: 'Few Spaces Left', tone: 'amber' },
  full: { label: 'Reported Full', tone: 'red' },
  unknown: { label: 'Availability Unknown', tone: 'charcoal' },
};

export default function AvailabilityBadge({ status = 'unknown', availableSpaces = null, totalCapacity = null }) {
  const cfg = CONFIG[status] || CONFIG.unknown;
  const hasCapacity = totalCapacity !== null && totalCapacity !== undefined && availableSpaces !== null && availableSpaces !== undefined;

  return (
    <Badge tone={cfg.tone}>
      <span>{cfg.label}</span>
      {hasCapacity && (
        <span className="ml-1 font-bold opacity-85">
          ({availableSpaces}/{totalCapacity})
        </span>
      )}
    </Badge>
  );
}
