import Card from './Card';

export default function StatCard({ label, value, subtext, icon: Icon, tone = 'brand' }) {
  const iconTone =
    tone === 'dark'
      ? 'bg-charcoal-900 text-white'
      : tone === 'amber'
      ? 'bg-amber-50 text-amber-700'
      : 'bg-brand-50 text-brand-700';

  return (
    <Card padding="p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-500">{label}</p>
          <p className="mt-1 text-2xl font-extrabold text-charcoal-900">{value}</p>
          {subtext && <p className="mt-1 text-xs text-charcoal-500">{subtext}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconTone}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </Card>
  );
}
