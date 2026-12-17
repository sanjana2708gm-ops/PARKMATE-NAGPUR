import { NavLink } from 'react-router-dom';
import { Compass, MapPin, PlusCircle, ShieldCheck, UserCheck } from 'lucide-react';

const MOBILE_TABS = [
  { to: '/', label: 'Home', icon: Compass },
  { to: '/map', label: 'Map', icon: MapPin },
  { to: '/report', label: 'Report', icon: PlusCircle },
  { to: '/attendant', label: 'Attendant', icon: UserCheck },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
];

export default function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-charcoal-200 bg-white/95 backdrop-blur-md md:hidden"
    >
      <div className="grid grid-cols-5">
        {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                isActive ? 'text-brand-600' : 'text-charcoal-500 hover:text-charcoal-900'
              }`
            }
          >
            <Icon className="h-5 w-5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
