export default function Card({ children, className = '', padding = 'p-4 sm:p-5' }) {
  return (
    <div
      className={`rounded-2xl border border-charcoal-200/80 bg-white shadow-sm ${padding} ${className}`}
    >
      {children}
    </div>
  );
}
