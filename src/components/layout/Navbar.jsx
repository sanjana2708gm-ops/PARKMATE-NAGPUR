import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { MapPin, ShieldCheck, UserCheck, PlusCircle, Compass, User, X } from 'lucide-react';
import { useAuth } from '../../App';
import { formatISTDateTime } from '../../lib/datetime';
import AuthCard from '../auth/AuthCard';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Compass },
  { to: '/map', label: 'Parking Map', icon: MapPin },
  { to: '/report', label: 'Report Spot', icon: PlusCircle },
  { to: '/attendant', label: 'Attendant', icon: UserCheck },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
];

export default function Navbar() {
  const { user, profile, handleSignOut } = useAuth();
  const [showAccountModal, setShowAccountModal] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-charcoal-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
            <span className="text-base font-extrabold tracking-tight">P</span>
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-extrabold tracking-tight text-charcoal-900">
              PARKMATE <span className="text-brand-600">NAGPUR</span>
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-charcoal-500">
              Smart Parking Discovery
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-brand-50 text-brand-700'
                    : 'text-charcoal-600 hover:bg-charcoal-100 hover:text-charcoal-900'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAccountModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-charcoal-100 px-3 py-1.5 text-xs font-semibold text-charcoal-800 hover:bg-charcoal-200"
              >
                <User className="h-3.5 w-3.5 text-brand-700" />
                <span className="hidden max-w-[120px] truncate sm:inline">
                  {profile?.full_name || user.email}
                </span>
                <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] uppercase text-brand-700">
                  {profile?.role || 'driver'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-xl border border-charcoal-200 px-3 py-1.5 text-xs font-semibold text-charcoal-700 hover:bg-charcoal-50"
              >
                Sign out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowAccountModal(true)}
              className="rounded-xl bg-charcoal-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-charcoal-800"
            >
              Sign In / Register
            </button>
          )}
        </div>
      </div>
    </header>

    {showAccountModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/50 p-4 backdrop-blur-sm">
        <div className="relative w-full max-w-md">
          <button
            type="button"
            aria-label="Close account dialog"
            onClick={() => setShowAccountModal(false)}
            className="absolute right-3 top-3 z-10 rounded-lg p-1.5 text-charcoal-500 hover:bg-charcoal-100 hover:text-charcoal-900"
          >
            <X className="h-4 w-4" />
          </button>

          {user ? (
            <div className="rounded-2xl border border-charcoal-200 bg-white p-5 shadow-xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <User className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-charcoal-900">
                    {profile?.full_name || 'ParkMate User'}
                  </h2>
                  <p className="text-xs text-charcoal-600">{user.email}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-charcoal-50 p-3 text-xs">
                <div>
                  <p className="font-semibold uppercase text-charcoal-500">Account Role</p>
                  <p className="mt-0.5 font-bold capitalize text-charcoal-900">
                    {profile?.role || 'driver'}
                  </p>
                </div>
                <div>
                  <p className="font-semibold uppercase text-charcoal-500">Member Since</p>
                  <p className="mt-0.5 font-medium text-charcoal-800">
                    {profile?.created_at ? formatISTDateTime(profile.created_at) : '—'}
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAccountModal(false)}
                  className="rounded-xl border border-charcoal-200 px-3.5 py-2 text-xs font-semibold text-charcoal-700 hover:bg-charcoal-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleSignOut();
                    setShowAccountModal(false);
                  }}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Sign Out
                </button>
              </div>
            </div>
          ) : (
            <AuthCard
              title="Sign In to ParkMate Nagpur"
              subtitle="Drivers can register or sign in to submit parking reports."
              onSuccess={() => setShowAccountModal(false)}
            />
          )}
        </div>
      </div>
    )}
    </>
  );
}
