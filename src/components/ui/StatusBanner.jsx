import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

const STYLES = {
  info: {
    wrap: 'border-brand-200 bg-brand-50/70 text-brand-900',
    icon: Info,
  },
  warning: {
    wrap: 'border-amber-200 bg-amber-50 text-amber-900',
    icon: AlertTriangle,
  },
  success: {
    wrap: 'border-brand-300 bg-brand-50 text-brand-900',
    icon: CheckCircle2,
  },
  error: {
    wrap: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: AlertTriangle,
  },
};

export default function StatusBanner({ tone = 'info', title, children, className = '' }) {
  const cfg = STYLES[tone] || STYLES.info;
  const Icon = cfg.icon;

  return (
    <div className={`flex items-start gap-3 rounded-2xl border p-3.5 text-sm ${cfg.wrap} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="text-xs leading-relaxed opacity-90">{children}</div>}
      </div>
    </div>
  );
}
