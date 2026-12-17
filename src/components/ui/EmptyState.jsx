import Card from './Card';

export default function EmptyState({ icon: Icon, title, description, action = null }) {
  return (
    <Card className="text-center py-10 px-6">
      {Icon && (
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-bold text-charcoal-900">{title}</h3>
      {description && <p className="mx-auto mt-1.5 max-w-md text-sm text-charcoal-600">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </Card>
  );
}
