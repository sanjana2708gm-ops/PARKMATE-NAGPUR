export default function Input({ label, id, error, helper, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wide text-charcoal-700">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 ${
          error ? 'border-rose-400' : 'border-charcoal-200'
        } ${className}`}
        {...props}
      />
      {helper && !error && <p className="text-xs text-charcoal-500">{helper}</p>}
      {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
