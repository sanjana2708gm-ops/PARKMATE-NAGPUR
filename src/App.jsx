import { createContext, useContext, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { getCurrentSessionAndProfile, signOut } from './services/authService';
import HomePage from './pages/HomePage';
import ParkingMapPage from './pages/ParkingMapPage';
import ParkingDetailsPage from './pages/ParkingDetailsPage';
import ReportParkingPage from './pages/ReportParkingPage';
import AttendantDashboardPage from './pages/AttendantDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';

const AuthContext = createContext({
  user: null,
  profile: null,
  authLoading: true,
  refreshAuth: async () => {},
  handleSignOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refreshAuth = async () => {
    setAuthLoading(true);
    try {
      const { user: u, profile: p } = await getCurrentSessionAndProfile();
      setUser(u);
      setProfile(p);
    } catch {
      setUser(null);
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    refreshAuth();
    if (!isSupabaseConfigured) return;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      refreshAuth();
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await signOut();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider value={{ user, profile, authLoading, refreshAuth, handleSignOut }}>
      <AppShell>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/map" element={<ParkingMapPage />} />
          <Route path="/parking/:id" element={<ParkingDetailsPage />} />
          <Route path="/report" element={<ReportParkingPage />} />
          <Route path="/attendant" element={<AttendantDashboardPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
        </Routes>
      </AppShell>
    </AuthContext.Provider>
  );
}
