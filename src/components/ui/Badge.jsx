const TONES = {
  green: 'bg-brand-50 text-brand-800 border-brand-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  red: 'bg-rose-50 text-rose-800 border-rose-200',
  charcoal: 'bg-charcoal-100 text-charcoal-800 border-charcoal-200',
  dark: 'bg-charcoal-900 text-white border-charcoal-800',
};

export default function Badge({ children, tone = 'charcoal', className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${
        TONES[tone] || TONES.charcoal
      } ${className}`}
    >
      {children}
    </span>
  );
}
