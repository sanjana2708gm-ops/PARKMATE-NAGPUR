import Navbar from './Navbar';
import MobileNav from './MobileNav';
import StatusBanner from '../ui/StatusBanner';
import { isSupabaseConfigured } from '../../lib/supabase';

export default function AppShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-charcoal-50 text-charcoal-900">
      <Navbar />
      {!isSupabaseConfigured && (
        <div className="mx-auto w-full max-w-7xl px-4 pt-3 sm:px-6">
          <StatusBanner tone="warning" title="Supabase Connection Not Configured">
            Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your <code>.env</code> file
            and run <code>supabase/schema.sql</code> to load verified Nagpur parking zones and submit reports.
          </StatusBanner>
        </div>
      )}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-24 pt-4 sm:px-6 md:pb-10">
        {children}
      </main>
      <footer className="hidden border-t border-charcoal-200 bg-white py-5 text-xs text-charcoal-500 md:block">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
          <span>PARKMATE NAGPUR — Smart-City Parking Discovery</span>
          <span>Statuses are community-reported or attendant-updated (Asia/Kolkata IST). Not live sensor feeds.</span>
        </div>
      </footer>
      <MobileNav />
    </div>
  );
}
