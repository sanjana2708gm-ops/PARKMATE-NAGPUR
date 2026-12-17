import { Clock } from 'lucide-react';
import Badge from '../ui/Badge';
import { formatISTShort } from '../../lib/datetime';
import { formatUpdateSource, getFreshnessInfo } from '../../lib/freshness';

const LEVEL_TONE = {
  recent: 'green',
  aging: 'amber',
  stale: 'red',
  unknown: 'charcoal',
};

export default function FreshnessBadge({ lastStatusAt, updateSource, showTimestamp = true }) {
  const freshness = getFreshnessInfo(lastStatusAt);
  const sourceLabel = formatUpdateSource(updateSource);

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs text-charcoal-600">
      <Badge tone={LEVEL_TONE[freshness.level]}>
        <Clock className="h-3 w-3" />
        {freshness.label}
      </Badge>
      {updateSource && updateSource !== 'none' && (
        <span className="font-medium text-charcoal-600">• {sourceLabel}</span>
      )}
      {showTimestamp && lastStatusAt && (
        <span className="text-charcoal-500">({formatISTShort(lastStatusAt)})</span>
      )}
    </div>
  );
}
