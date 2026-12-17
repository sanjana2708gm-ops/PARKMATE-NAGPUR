import { useEffect, useState } from 'react';
import { Minus, Plus, UserCheck, Lock } from 'lucide-react';
import { useAuth } from '../App';
import AvailabilityBadge from '../components/parking/AvailabilityBadge';
import FreshnessBadge from '../components/parking/FreshnessBadge';
import { LegalStatusBadge } from '../components/parking/LegalStatusBadge';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import EmptyState from '../components/ui/EmptyState';
import Input from '../components/ui/Input';
import StatusBanner from '../components/ui/StatusBanner';
import { signInWithPassword } from '../services/authService';
import { fetchAttendantLogsForAttendant } from '../services/auditService';
import { formatISTDateTime } from '../lib/datetime';
import {
  attendantUpdateZoneStatus,
  fetchAssignedZonesForAttendant,
} from '../services/parkingService';

export default function AttendantDashboardPage() {
  const { user, profile, authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  const [assignedZones, setAssignedZones] = useState([]);
  const [recentLogs, setRecentLogs] = useState([]);
  const [loadingZones, setLoadingZones] = useState(false);
  const [noteByZone, setNoteByZone] = useState({});
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');
  const [updatingZoneId, setUpdatingZoneId] = useState('');

  const isStaff = profile?.role === 'attendant' || profile?.role === 'admin';

  const loadAssigned = async () => {
    if (!user || !isStaff) return;
    setLoadingZones(true);
    try {
      const [zonesData, logsData] = await Promise.all([
        fetchAssignedZonesForAttendant(user.id),
        fetchAttendantLogsForAttendant(user.id, 15),
      ]);
      setAssignedZones(zonesData);
      setRecentLogs(logsData);
    } catch (err) {
      setActionError(err.message || 'Could not load assigned zones.');
    } finally {
      setLoadingZones(false);
    }
  };

  useEffect(() => {
    loadAssigned();
  }, [user, profile?.role]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSigningIn(true);
    try {
      await signInWithPassword(email, password);
    } catch (err) {
      setAuthError(err.message || 'Sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleUpdate = async (zoneId, params) => {
    setActionError('');
    setActionSuccess('');
    setUpdatingZoneId(zoneId);
    try {
      const updated = await attendantUpdateZoneStatus({
        zoneId,
        note: noteByZone[zoneId] || null,
        ...params,
      });
      setAssignedZones((prev) => prev.map((z) => (z.id === zoneId ? updated : z)));
      setNoteByZone((prev) => ({ ...prev, [zoneId]: '' }));
      setActionSuccess(`Updated "${updated.name}" and recorded audit log.`);
      const logsData = await fetchAttendantLogsForAttendant(user.id, 15);
      setRecentLogs(logsData);
    } catch (err) {
      setActionError(err.message || 'Update failed.');
    } finally {
      setUpdatingZoneId('');
    }
  };

  if (authLoading) {
    return <Card className="py-10 text-center text-sm text-charcoal-500">Checking session...</Card>;
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <Card className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-charcoal-900">Attendant Sign In</h1>
              <p className="text-xs text-charcoal-600">Sign in to update your assigned Nagpur parking zones.</p>
            </div>
          </div>
          {authError && <StatusBanner tone="error">{authError}</StatusBanner>}
          <form onSubmit={handleSignIn} className="space-y-3">
            <Input
              id="attendant-email"
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              id="attendant-password"
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button type="submit" disabled={signingIn} className="w-full">
              {signingIn ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <EmptyState
        icon={Lock}
        title="Attendant Role Required"
        description={`Your account (${profile?.role || 'driver'}) does not have attendant permissions. Ask an administrator to assign you as an attendant and link your zones.`}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-charcoal-900">Attendant Dashboard</h1>
        <p className="text-xs text-charcoal-600">
          Updates run atomically via secure RPC and record timestamped entries in <code>attendant_logs</code>.
        </p>
      </div>

      {actionError && <StatusBanner tone="error">{actionError}</StatusBanner>}
      {actionSuccess && <StatusBanner tone="success">{actionSuccess}</StatusBanner>}

      {loadingZones ? (
        <Card className="py-10 text-center text-sm text-charcoal-500">Loading assigned zones...</Card>
      ) : assignedZones.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No Zones Assigned Yet"
          description="You are signed in as staff, but no active parking zone assignments exist for your account."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {assignedZones.map((zone) => {
            const busy = updatingZoneId === zone.id;
            const hasCapacity = zone.total_capacity !== null && zone.total_capacity !== undefined;

            return (
              <Card key={zone.id} className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-charcoal-900">{zone.name}</h2>
                    <p className="text-xs text-charcoal-600">{zone.area_landmark}</p>
                  </div>
                  <LegalStatusBadge legalStatus={zone.legal_status} />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AvailabilityBadge
                    status={zone.availability_status}
                    availableSpaces={zone.available_spaces}
                    totalCapacity={zone.total_capacity}
                  />
                  <FreshnessBadge lastStatusAt={zone.last_status_at} updateSource={zone.update_source} />
                </div>

                {hasCapacity && (
                  <div className="flex items-center justify-between rounded-xl bg-charcoal-50 p-3">
                    <div>
                      <p className="text-xs font-semibold text-charcoal-700">Verified Space Count</p>
                      <p className="text-sm font-extrabold text-charcoal-900">
                        {zone.available_spaces ?? '—'} / {zone.total_capacity} available
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => handleUpdate(zone.id, { spaceDelta: -1 })}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busy}
                        onClick={() => handleUpdate(zone.id, { spaceDelta: 1 })}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-charcoal-600">
                    Quick Availability Update
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      size="sm"
                      variant={zone.availability_status === 'plenty' ? 'primary' : 'secondary'}
                      disabled={busy}
                      onClick={() => handleUpdate(zone.id, { availabilityStatus: 'plenty' })}
                    >
                      Plenty
                    </Button>
                    <Button
                      size="sm"
                      variant={zone.availability_status === 'few' ? 'dark' : 'secondary'}
                      disabled={busy}
                      onClick={() => handleUpdate(zone.id, { availabilityStatus: 'few' })}
                    >
                      Few
                    </Button>
                    <Button
                      size="sm"
                      variant={zone.availability_status === 'full' ? 'danger' : 'secondary'}
                      disabled={busy}
                      onClick={() => handleUpdate(zone.id, { availabilityStatus: 'full' })}
                    >
                      Full
                    </Button>
                  </div>
                </div>

                <Input
                  id={`note-${zone.id}`}
                  label="Optional Log Note"
                  value={noteByZone[zone.id] || ''}
                  onChange={(e) => setNoteByZone((prev) => ({ ...prev, [zone.id]: e.target.value }))}
                  placeholder="e.g., Gate B cleared, 2-wheeler bay filling fast"
                />

                <div className="flex items-center justify-between border-t border-charcoal-100 pt-3">
                  <span className="text-xs font-medium text-charcoal-600">
                    Status: {zone.is_temporarily_closed ? 'Temporarily Closed' : 'Operational'}
                  </span>
                  <Button
                    size="sm"
                    variant={zone.is_temporarily_closed ? 'primary' : 'danger'}
                    disabled={busy}
                    onClick={() =>
                      handleUpdate(zone.id, {
                        isTemporarilyClosed: !zone.is_temporarily_closed,
                        closureReason: !zone.is_temporarily_closed
                          ? noteByZone[zone.id] || 'Temporarily closed by attendant'
                          : null,
                      })
                    }
                  >
                    {zone.is_temporarily_closed ? 'Reopen Zone' : 'Mark Temp Closed'}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="space-y-3">
        <h2 className="text-base font-bold text-charcoal-900">Your Recent Update History (IST)</h2>
        {recentLogs.length === 0 ? (
          <p className="text-xs text-charcoal-500">No attendant updates recorded by your account yet.</p>
        ) : (
          <div className="divide-y divide-charcoal-100">
            {recentLogs.map((log) => (
              <div key={log.id} className="flex flex-col gap-1 py-2 text-xs sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <span className="font-bold capitalize text-charcoal-900">
                    {log.previous_availability || 'unknown'} → {log.new_availability}
                  </span>
                  {log.new_spaces !== null && (
                    <span className="ml-1.5 text-charcoal-600">({log.new_spaces} spaces)</span>
                  )}
                  {log.note && <p className="mt-0.5 text-charcoal-600">{log.note}</p>}
                </div>
                <span className="text-[11px] text-charcoal-500">{formatISTDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
